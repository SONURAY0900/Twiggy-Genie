from scripts.score import score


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
