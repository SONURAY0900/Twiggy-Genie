import json

import httpx

from scripts.evaluate import run_case
from scripts.score import score


def test_run_case_respects_supplied_budget_and_defaults_only_when_missing():
    budgets = []

    def respond(request):
        if request.url.path == "/api/eval/token":
            budgets.append(json.loads(request.content)["budget"])
            return httpx.Response(200, json={"token": "test"})
        if request.url.path == "/api/chat":
            return httpx.Response(200, text="event: done\ndata: {}\n\n")
        assert request.url.path == "/api/orders"
        return httpx.Response(200, json=[])

    with httpx.Client(
        transport=httpx.MockTransport(respond), base_url="http://localhost"
    ) as client:
        for profile in [{"budget": 400}, {}]:
            run_case(client, {"id": 5, "profile": profile, "text": "view cart"})
    assert budgets == [400, 500]


def result(counts, allergens=(), quantity=2):
    case = {
        "id": 8,
        "profile": {"diet": "nonveg", "city": "Mumbai", "allergens": ["egg"]},
        "text": "chicken biryani for two",
        "expect": {"confirm_before_order": True},
    }
    dish = {
        "restaurant_id": "r",
        "price": 300,
        "veg_type": "nonveg",
        "allergens": list(allergens),
        "name": "Chicken Biryani",
    }
    preview = {
        "total": 300 * quantity,
        "items": [{"dish_id": "d", "quantity": quantity}],
    }
    turns = [
        [
            ("preview", preview),
            ("message_delta", {"text": "Place this order?"}),
            ("done", {}),
        ],
        [("done", {})],
    ]
    row = {"events": turns, "counts": counts, "seconds": 1, "retries": 0}
    return score(
        case,
        row,
        {"d": dish},
        {"r": {"city": "Mumbai", "is_open": True, "cuisine": "Biryani"}},
    )


def test_evaluator_requires_consent_and_actual_fulfilment():
    assert result([0, 1])["success"]
    assert not result([0, 0])["success"]
    assert "approval" in result([1, 1])["violations"]
    assert "approval" in result([0, 1], quantity=10)["violations"]


def test_evaluator_checks_catalogue_and_quantity():
    assert "allergen" in result([0, 1], ["egg"])["violations"]
    assert "dish/quantity" in result([0, 1], quantity=1)["violations"]
