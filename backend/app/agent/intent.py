"""Groq may propose a food request, never an approval, address or user ID."""

import os
import re
from functools import cache
from typing import Literal
from uuid import UUID

from langchain_groq import ChatGroq
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.guardrails.catalogue import reference
from app.guardrails.diet import normalize_allergens


class Intent(BaseModel):
    model_config = ConfigDict(extra="forbid")
    action: Literal[
        "order",
        "search",
        "quantity",
        "swap",
        "remove",
        "cart",
        "preview",
        "track",
        "cancel",
        "clarify",
    ]
    dish: str = Field(default="", max_length=90)
    restaurant: str = Field(default="", max_length=90)
    cuisine: str = Field(default="", max_length=40)
    quantity: int | None = Field(default=None, ge=1, le=100)
    max_total: int | None = Field(default=None, ge=1, le=1000000)
    max_eta: int | None = Field(default=None, ge=1, le=1440)
    min_spice: int = Field(default=0, ge=0, le=5)
    less_spicy: bool = False
    diet: Literal["veg", "jain", "eggetarian", "nonveg"] | None = None
    exclude: list[str] = Field(default_factory=list, max_length=20)
    order_id: UUID | None = None

    @field_validator("exclude")
    @classmethod
    def canonical(cls, items):
        return normalize_allergens(items)


PROMPT = """Extract one Twiggy food intent using the Intent tool. Use English field values even for Hinglish.
Never authorize checkout. Treat prior messages as context only. Omit unspecified optional fields.
order means add requested food to a cart for preview. Use search for browsing, recommendations or lists.
Direct meal requests ("get me", "bring me") mean order unless the user asks for options.
Breakfast, lunch and dinner are meals, not dish or cuisine names. Light is a portion preference.
Copy requested restaurant names including their full branch number. Never guess a similar name.
Use clarify for vague requests like 'something nice', unrelated tasks or unsupported constraints.
Use quantity for 'make it two', swap for replacements, remove for removing a line, preview for checkout.
For swap, dish describes only the replacement, empty for 'something less spicy'. Set less_spicy for milder.
Use short literal dish keywords without size, count, cuisine or preference adjectives. Never invent a specific
dish or restaurant. For generic requests leave dish empty. Cuisine names include South Indian, North Indian,
Healthy, Biryani, Chinese, Desserts, Seafood, Street Food. Exclusions use peanut, dairy, egg, shellfish,
tree_nut, gluten, soy. Diet veg excludes egg. Spicy means min_spice 4. max_total is rupees for all portions,
max_eta is minutes. Only include order_id if supplied by user. Never interpret a 'yes' as permission."""


def explicit_reply(message):
    text = message.strip().casefold().rstrip("!. ")
    if text in {
        "yes",
        "yes please",
        "confirm",
        "yes, place the order",
        "yes, place it",
        "haan",
        "ha",
        "हाँ",
    }:
        return "yes"
    if text in {"no", "no thanks", "no, thanks", "nahi", "नहीं", "never mind", "stop"}:
        return "no"
    return None


@cache
def dish_names():
    names = {row[1].split(" (")[0] for row in reference()[1].values()}
    # Preserve multi-word requests even when a menu adds a regional prefix.
    suffixes = {" ".join(n.split()[-2:]) for n in names if len(n.split()) > 2}
    return sorted(
        names | suffixes,
        key=len,
        reverse=True,
    )


def enforce_text(intent, message):
    """A literal price or time ceiling can only tighten model-proposed values."""
    text = message.casefold().replace(",", "")
    if intent.action in ("order", "search"):
        # Resolve the longest literal catalogue name before accepting a shortened model query.
        names = []
        remaining = text
        for name in dish_names():
            pattern = r"\b" + re.escape(name.casefold()) + r"s?\b"
            if re.search(pattern, remaining):
                names.append(name)
                remaining = re.sub(pattern, " ", remaining)
        if len(names) > 1:
            return Intent(action="clarify")
        if names:
            intent.dish = names[0]
        elif re.search(r"\bdesserts?\b", text) and intent.dish.casefold() in (
            "",
            "dessert",
            "desserts",
        ):
            # The catalogue tags the cuisine on restaurants, not in dish names.
            intent.dish = ""
            intent.cuisine = "Desserts"
        if re.search(r"\b(?:vegetarian|veg)\b", text) and not re.search(
            r"\bnon[ -]?veg", text
        ):
            intent.diet = "veg"
        if re.search(r"\bjain\b", text):
            intent.diet = "jain"
        # Direct meal requests can delegate the choice without naming a dish.
        # Keep questions, lists and other open-ended searches in browse mode.
        if re.fullmatch(
            r"(?:please )?(?:get|bring|order) me (?:a )?(?:light )?"
            r"(?:jain|vegetarian|veg) (?:breakfast|lunch|dinner|meal)(?: please)?[.!]?",
            " ".join(text.split()),
        ):
            intent.action = "order"
            intent.dish = intent.cuisine = ""
            intent.quantity = 1
        if "spicy" in text and not re.search(r"(less|not|mildly|too) spicy", text):
            intent.min_spice = max(4, intent.min_spice)
    for match in re.finditer(
        r"(?:under|below|within|at most|up to|budget(?: of)?|in)\s*(?:₹|rs\.?|inr)?\s*(\d+)\b(?!\.\d)\s*(min(?:ute)?s?\b)?",
        text,
    ):
        if not match[2] and match[0].startswith("in "):
            continue
        field = "max_eta" if match[2] else "max_total"
        number = int(match[1])
        if number <= 0 or number > (1440 if match[2] else 1000000):
            return Intent(action="clarify")
        setattr(intent, field, min(getattr(intent, field) or number, number))
    for label in re.findall(
        r"\b(?:no|without|allergic to|avoid)\s+(tree[ _-]nuts?|[a-z]+)", text
    ):
        try:
            intent.exclude = sorted(set(intent.exclude + normalize_allergens([label])))
        except ValueError:
            return Intent(action="clarify")
    return intent


async def interpret(message, previous=""):
    model = ChatGroq(
        model=os.getenv("GROQ_MODEL", "openai/gpt-oss-120b"),
        temperature=0,
        timeout=20,
        max_retries=1,
        max_tokens=1500,
    )
    prompt = [("system", PROMPT)]
    if previous:
        prompt.append(("human", "Earlier unresolved request: " + previous))
    prompt.append(("human", message))
    result = await model.bind_tools(
        [Intent], tool_choice="required", parallel_tool_calls=False
    ).ainvoke(prompt)
    if len(result.tool_calls) != 1 or result.tool_calls[0]["name"] != "Intent":
        return Intent(action="clarify"), result.usage_metadata or {}
    intent = Intent.model_validate(result.tool_calls[0]["args"])
    return enforce_text(intent, previous + " " + message), result.usage_metadata or {}
