"""One LangGraph run per user message. Pending approvals cross turns only via server state."""

from typing import TypedDict

from langgraph.graph import END, START, StateGraph

from app.agent import intent as parser
from app.agent.client import ToolFailure
from app.agent.intent import Intent, explicit_reply
from app.guardrails.diet import safe


class Turn(TypedDict, total=False):
    message: str
    memory: dict
    intent: Intent
    route: str
    reply: str
    cart: dict
    target: dict
    choice: dict
    usage: dict


def lines(cart):
    return (
        ", ".join(f"{i['quantity']} × {i['name']}" for i in cart["items"])
        or "Empty cart"
    )


def compatible(dish, request):
    return safe({"diet": request.diet or "nonveg", "allergens": request.exclude}, dish)


def match_restaurants(restaurants, requested):
    query = " ".join(requested.casefold().split())
    exact = [
        r for r in restaurants if query in (r["name"].casefold(), r["id"].casefold())
    ]
    # A branch number or ID must never be interpreted as a prefix of another.
    if exact or any(c.isdigit() for c in query):
        return exact
    return [
        r for r in restaurants if query and f" {query} " in f" {r['name'].casefold()} "
    ]


def workflow(tools, emit):
    def finish(text, memory):
        return {"reply": text, "memory": memory, "route": END}

    async def understand(state):
        msg = state["message"]
        memo = state["memory"].copy()
        pending = memo.pop("pending", None)
        alternative = memo.pop("alternative_search", None)
        answer = explicit_reply(msg)
        if answer == "no":
            return finish("Stopped. No action taken.", memo)
        if answer == "yes":
            if alternative and not pending:
                # Consent to browse alternatives never authorizes a cart mutation.
                request = Intent.model_validate({**alternative, "action": "search"})
                return {"route": "inspect_cart", "intent": request, "memory": memo}
            if not pending:
                return finish(
                    "There is no pending approval. Would you like a cart preview?", memo
                )
            return {"route": "approve", "memory": memo, "target": pending}
        earlier = memo.pop("unresolved", "")
        req, usage = await parser.interpret(msg, earlier)
        emit("model_usage", usage)
        if req.action == "clarify":
            return finish(
                "What dish or cuisine would you like?", memo | {"unresolved": msg}
            )
        if req.action in ("track", "cancel"):
            oid = str(req.order_id or memo.get("order_id") or "")
            if not oid:
                return finish("Which order ID do you mean?", memo)
            if req.action == "cancel":
                order = await tools.call("track_order", order_id=oid)
                if order["status"] not in ("PLACED", "ACCEPTED"):
                    return finish("This order can no longer be cancelled.", memo)
                return finish(
                    f"Cancel order {oid} for ₹{order['total']:g}?",
                    memo | {"pending": {"cancel": oid}},
                )
            return {"route": "tracking", "target": {"order_id": oid}, "memory": memo}
        return {"intent": req, "usage": usage, "route": "inspect_cart", "memory": memo}

    async def inspect_cart(state):
        cart = await tools.call("view_cart")
        req = state["intent"]
        memo = state["memory"].copy()
        if not cart["items"]:
            memo.pop("constraints", None)
        if req.action == "cart":
            return finish(f"{lines(cart)} · ₹{cart['total']:g}", memo)
        old = memo.get("constraints", {})
        req.exclude = sorted(set(req.exclude + old.get("exclude", [])))
        if old.get("diet"):
            if req.diet and req.diet != old["diet"]:
                return finish(
                    "Your cart has a different diet restriction. Would you like to start a new cart?",
                    memo,
                )
            req.diet = old["diet"]
        if cart["max_total"]:
            req.max_total = int(
                min(req.max_total or cart["max_total"], cart["max_total"])
            )
        if old.get("max_eta"):
            req.max_eta = min(req.max_eta or old["max_eta"], old["max_eta"])
        target = {}
        if req.action in ("quantity", "swap", "remove"):
            possible = [
                i
                for i in cart["items"]
                if not req.dish
                or req.action == "swap"
                or req.dish.casefold() in i["name"].casefold()
            ]
            if len(possible) != 1 or (
                req.action == "quantity" and req.quantity is None
            ):
                return finish("Which dish and quantity do you mean?", memo)
            target = possible[0]
        if req.action == "preview" and not cart["items"]:
            return finish("Your cart is empty. What would you like to add?", memo)
        if req.action != "remove":
            for item in cart["items"]:
                if req.action == "swap" and item == target:
                    continue
                if not compatible(item, req):
                    return finish(
                        "An existing item conflicts with your restrictions. Which item should I remove?",
                        memo,
                    )
        route = {
            "order": "select_dish",
            "search": "select_dish",
            "swap": "select_dish",
            "preview": "preview",
        }.get(req.action, "edit")
        return {
            "route": route,
            "cart": cart,
            "target": target,
            "memory": memo,
            "intent": req,
        }

    async def select_dish(state):
        req, cart, memo = state["intent"], state["cart"], state["memory"]
        target = state["target"]
        quantity = req.quantity or target.get("quantity", 1)
        available = req.max_total
        if available is not None and req.action != "search":
            available -= cart["total"] - target.get("quantity", 0) * target.get(
                "price", 0
            )
            if available <= 0:
                return finish(
                    "That would exceed your spending limit. Would you like to change the cart?",
                    memo,
                )
        filters = {
            "q": req.dish,
            "min_spice": req.min_spice,
            "max_eta": req.max_eta or 100000,
        }
        if available is not None:
            filters["max_price"] = int(available // quantity)
        if req.diet in ("veg", "jain"):
            filters["veg"] = True
        results = await tools.call("search_restaurants", cuisine=req.cuisine, **filters)
        restaurants = results["restaurants"]
        if req.restaurant:
            restaurants = match_restaurants(restaurants, req.restaurant)
            if len(restaurants) != 1:
                options = restaurants or results["restaurants"]
                reason = (
                    "Several restaurants match."
                    if restaurants
                    else "I couldn't find that restaurant among the eligible open menus."
                )
                if options and not (req.exclude or req.diet or cart["items"]):
                    names = ", ".join(r["name"] for r in options[:3])
                    reason += f" Options in {options[0]['city']} include {names}."
                return finish(
                    f"{reason} Which restaurant should I check?",
                    memo,
                )
        if cart["items"] and req.action != "search":
            restaurants = [r for r in restaurants if r["id"] == cart["restaurant_id"]]
        for restaurant in restaurants:
            menu = await tools.call("get_menu", restaurant_id=restaurant["id"])
            dishes = menu["dishes"]
            original = next(
                (d for d in dishes if d["id"] == target.get("dish_id")), None
            )
            eligible = [
                d
                for d in dishes
                if compatible(d, req)
                and d["id"] != target.get("dish_id")
                and req.dish.casefold() in d["name"].casefold()
                and d["spice_level"] >= req.min_spice
                and d["eta_minutes"] <= filters["max_eta"]
                and (available is None or d["price"] * quantity <= available)
                and (
                    not req.less_spicy
                    or (original and d["spice_level"] < original["spice_level"])
                )
            ]
            if not eligible:
                continue
            if "light" in state["message"].casefold().split():
                # No calorie data is available. Prefer single portions to large meals.
                eligible.sort(key=lambda d: d["name"].endswith(("(Combo)", "(Large)")))
            if req.action == "search":
                picks = eligible[:3]
                emit(
                    "suggestions",
                    {
                        "restaurant": restaurant["name"],
                        "dishes": picks,
                        "quantity": quantity,
                    },
                )
                portions = f" for {quantity} portions" if quantity > 1 else ""
                return finish(
                    restaurant["name"]
                    + " — "
                    + ", ".join(
                        f"{d['name']} ₹{d['price'] * quantity:g}{portions} ({d['eta_minutes']} min)"
                        for d in picks
                    ),
                    memo,
                )
            return {"choice": eligible[0], "route": "edit"}
        if (
            req.action in ("order", "search")
            and not req.restaurant
            and not cart["items"]
        ):

            async def alternatives_exist(keyword):
                # Check the user's current profile via MCP and reapply this turn's
                # restrictions. Restaurant search can match a name, not a dish.
                query = filters | {"q": keyword}
                nearby = await tools.call("search_restaurants", **query)
                for place in nearby["restaurants"]:
                    menu = await tools.call(
                        "get_menu", restaurant_id=place["id"], **query
                    )
                    if any(
                        keyword in d["name"].casefold() and compatible(d, req)
                        for d in menu["dishes"]
                    ):
                        return True
                return False

            if req.cuisine.casefold() == "desserts" and not req.dish:
                ceiling = f" within ₹{req.max_total}" if req.max_total else ""
                if not await alternatives_exist(""):
                    return finish(
                        f"No eligible desserts found{ceiling}. Other open menus also have no options within these limits. "
                        "Your cart is unchanged.",
                        memo,
                    )
                alternative = req.model_dump() | {"action": "search", "cuisine": ""}
                return finish(
                    f"No eligible desserts found{ceiling} on open menus. "
                    "Should I check other foods with the same budget and dietary restrictions?",
                    memo | {"alternative_search": alternative},
                )
            words = req.dish.casefold().split()
            ingredient = next(
                (
                    word
                    for word in words
                    if word in {"paneer", "chicken", "mutton", "egg", "tofu"}
                ),
                None,
            )
            if ingredient and len(words) > 1 and await alternatives_exist(ingredient):
                alternative = req.model_dump() | {
                    "action": "search",
                    "dish": ingredient,
                    "cuisine": "",
                }
                return finish(
                    f"I couldn't find {req.dish} on an eligible open menu. "
                    f"Should I look for other {ingredient} dishes for {quantity} without changing your cart?",
                    memo | {"alternative_search": alternative},
                )
        return finish(
            "I couldn't find a matching dish within your restrictions. Would you like another option?",
            memo,
        )

    async def edit(state):
        req, target = state["intent"], state["target"]
        args = {
            "dish_id": state.get("choice", target)["id"]
            if "choice" in state
            else target["dish_id"],
            "quantity": req.quantity or target.get("quantity", 1),
            "action": {"quantity": "set", "remove": "remove"}.get(req.action, "add"),
        }
        if req.max_total:
            args["max_total"] = req.max_total
        if req.action == "swap":
            args["replace_dish_id"] = target["dish_id"]
        cart = await tools.call("add_to_cart", **args)
        if not cart["items"]:
            return finish("Your cart is now empty.", state["memory"])
        return {"cart": cart, "route": "preview"}

    async def preview(state):
        req = state["intent"]
        memo = state["memory"].copy()
        memo["constraints"] = req.model_dump(include={"diet", "exclude", "max_eta"})
        p = await tools.call("preview_order")
        if any(not compatible(item, req) for item in p["items"]):
            return finish(
                "Your cart conflicts with your restrictions. Which item should I remove?",
                memo,
            )
        if (req.max_total and p["total"] > req.max_total) or (
            req.max_eta and p["eta_minutes"] > req.max_eta
        ):
            return finish(
                "The cart exceeds your price or time limit. What should I change?", memo
            )
        if p["version"] != state["cart"]["version"]:
            return finish("Your cart changed. Would you like a fresh preview?", memo)
        emit("preview", {k: v for k, v in p.items() if k != "confirmation_id"})
        warning = " This exceeds your default budget." if p["over_budget"] else ""
        memo["pending"] = {
            "confirmation_id": p["confirmation_id"],
            "accept_over_budget": p["over_budget"],
            "second_approval": False,
        }
        return finish(
            f"{lines(p)} · ₹{p['total']:g} · {p['eta_minutes']} min · {p['address']}.{warning} Place this order? Reply yes or no.",
            memo,
        )

    async def approve(state):
        pending, memo = state["target"], state["memory"]
        if "cancel" in pending:
            order = await tools.call("cancel_order", order_id=pending["cancel"])
            emit("order", order)
            return finish("Order cancelled.", memo)
        order = await tools.call("place_order", confirmed=True, **pending)
        if order["status"] == "SECOND_APPROVAL_REQUIRED":
            return finish(
                f"₹{order['total']:g} exceeds ₹2,000. Confirm again to place this order?",
                memo | {"pending": pending | {"second_approval": True}},
            )
        emit("order", order)
        await tools.call("view_cart")
        return finish(
            f"Order {order['order_id']} placed for ₹{order['total']:g}.",
            {"order_id": order["order_id"]},
        )

    async def tracking(state):
        order = await tools.call("track_order", **state["target"])
        emit("order", order)
        return finish(
            f"Order {order['order_id']} · {order['status'].replace('_', ' ').lower()}.",
            state["memory"],
        )

    graph = StateGraph(Turn)
    graph.add_edge(START, "understand")
    for node in (
        understand,
        inspect_cart,
        select_dish,
        edit,
        preview,
        approve,
        tracking,
    ):
        graph.add_node(node.__name__, node)
        graph.add_conditional_edges(node.__name__, lambda state: state["route"])
    return graph.compile()


async def turn(tools, emit, message, memory):
    try:
        return await workflow(tools, emit).ainvoke(
            {"message": message, "memory": memory}
        )
    except ToolFailure as exc:
        return {
            "memory": {k: v for k, v in memory.items() if k != "pending"},
            "reply": f"Could not complete {exc.args[0]}. Check your cart or order status before trying again.",
        }
