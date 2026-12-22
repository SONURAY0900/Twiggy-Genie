"""Groq may propose a food request, never an approval, address or user ID."""

import os
import re
from typing import Literal
from uuid import UUID

from langchain_groq import ChatGroq
from pydantic import BaseModel, ConfigDict, Field, field_validator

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


def enforce_text(intent, message):
    """A literal price or time ceiling can only tighten model-proposed values."""
    text = message.casefold().replace(",", "")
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
