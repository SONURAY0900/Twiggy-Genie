import pytest
from conftest import account
from test_mcp import call

from app.guardrails.diet import normalize_allergens, safe


@pytest.mark.parametrize(
    ("alias", "expected"),
    [
        (" Ground-Nuts ", ["peanut"]),
        ("ＮＵＴＳ", ["peanut", "tree_nut"]),
        ("Tree  Nuts", ["tree_nut"]),
        ("MILK", ["dairy"]),
        ("soya", ["soy"]),
        ("prawns", ["shellfish"]),
    ],
)
def test_aliases(alias, expected):
    assert normalize_allergens([alias, alias]) == expected


def test_fail_closed():
    profile = {"diet": "jain", "allergens": []}
    dish = {"veg_type": "veg", "jain_friendly": True, "allergens": []}
    assert safe(profile, dish)
    for label in ("egg", "shrimp", "unknown", None):
        assert not safe(profile, dish | {"allergens": [label]})
    assert not safe(
        {"diet": "eggetarian", "allergens": ["eggs"]}, dish | {"veg_type": "egg"}
    )


def test_profile_enforcement(client):
    user = account(client, allergens=["Nuts"])
    assert client.get("/api/profile", headers=user).json()["allergens"] == [
        "peanut",
        "tree_nut",
    ]
    for dish in ("D0003", "D0010"):
        call(client, user, "add_to_cart", error=True, dish_id=dish)
    assert not call(client, user, "view_cart")["items"]
    assert (
        client.post(
            "/api/eval/token",
            json={
                "diet": "veg",
                "city": "Pune",
                "budget": 100,
                "allergens": ["unlisted"],
            },
        ).status_code
        == 422
    )
