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


def restriction(profile, dish) -> str | None:
    diet = profile["diet"]
    kind = dish["veg_type"]
    if kind not in DIETS.get(diet, ()) or (
        diet == "jain" and dish["jain_friendly"] is not True
    ):
        return "Not Jain-friendly" if diet == "jain" else "Outside your diet"
    try:
        allergens = set(normalize_allergens(dish["allergens"]))
        exclusions = normalize_allergens(profile["allergens"])
    except (ValueError, TypeError):
        return "Unverified allergen information"
    if kind == "egg":
        allergens.add("egg")
    conflicts = sorted(allergens.intersection(exclusions))
    if conflicts:
        return "Contains " + ", ".join(conflicts).replace("_", " ")
    if "shellfish" in allergens and diet != "nonveg":
        return "Contains shellfish"
    if "egg" in allergens and diet in {"veg", "jain"}:
        return "Contains egg"
    return None


def safe(profile, dish):
    return restriction(profile, dish) is None
