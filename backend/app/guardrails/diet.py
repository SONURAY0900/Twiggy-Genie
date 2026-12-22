"""Canonicalize exclusions without silently discarding unsupported labels."""

import re
import unicodedata

GROUPS = {
    "peanut": (
        "peanuts",
        "groundnut",
        "groundnuts",
        "ground_nut",
        "ground_nuts",
        "moongfali",
    ),
    "tree_nut": (
        "tree_nuts",
        "treenut",
        "treenuts",
        "cashew",
        "cashews",
        "almond",
        "almonds",
        "walnut",
        "walnuts",
        "pistachio",
        "pistachios",
    ),
    "egg": ("eggs",),
    "dairy": ("milk", "milk_products", "lactose", "paneer"),
    "shellfish": (
        "shell_fish",
        "prawn",
        "prawns",
        "shrimp",
        "shrimps",
        "crab",
        "crabs",
        "lobster",
    ),
    "gluten": (),
    "soy": ("soya", "soybean", "soybeans", "soy_bean", "soy_beans"),
}
ALIASES = {alias: group for group, names in GROUPS.items() for alias in (group, *names)}
DIETS = {
    "jain": {"veg"},
    "veg": {"veg"},
    "eggetarian": {"veg", "egg"},
    "nonveg": {"veg", "egg", "nonveg"},
}


def normalize_allergens(labels):
    result = set()
    for raw in labels:
        if not isinstance(raw, str):
            raise TypeError("Invalid allergen")
        label = re.sub(
            r"[\s_-]+", "_", unicodedata.normalize("NFKC", raw).strip().casefold()
        )
        if label in {"nut", "nuts"}:
            result.update(("peanut", "tree_nut"))
        elif label in ALIASES:
            result.add(ALIASES[label])
        else:
            raise ValueError("Unsupported allergen. Check the available categories.")
    return sorted(result)


def safe(profile, dish):
    diet = profile["diet"]
    kind = dish["veg_type"]
    if kind not in DIETS.get(diet, ()) or (
        diet == "jain" and dish["jain_friendly"] is not True
    ):
        return False
    try:
        allergens = set(normalize_allergens(dish["allergens"]))
        exclusions = normalize_allergens(profile["allergens"])
    except (ValueError, TypeError):
        return False
    if kind == "egg":
        allergens.add("egg")
    if "shellfish" in allergens and diet != "nonveg":
        return False
    if "egg" in allergens and diet in {"veg", "jain"}:
        return False
    return allergens.isdisjoint(exclusions)
