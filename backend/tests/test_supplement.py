import json

import pytest
from conftest import account

from app.guardrails.catalogue import reference
from scripts.seed import DATA
from scripts.supplement import insert_extra, load_extra


def fixture_files(path, **changes):
    # Use the first supplied venue and dish under isolated test IDs.
    restaurant = json.loads((DATA / "restaurants.json").read_text(encoding="utf8"))[0]
    dish = json.loads((DATA / "dishes.json").read_text(encoding="utf8"))[0]
    restaurant.update(id="R1000")
    dish.update(id="D25000", restaurant_id=restaurant["id"])
    dish.update(changes)
    (path / "restaurants.json").write_text(json.dumps([restaurant]))
    (path / "dishes.json").write_text(json.dumps([dish]))


@pytest.mark.parametrize(
    "changes",
    [
        {"id": "D1000"},
        {"allergens": ["unverified"]},
        {"restaurant_id": "R999"},
        {"price": 0},
        {"veg_type": "nonveg", "jain_friendly": True},
    ],
)
def test_reject_bad_menu(tmp_path, changes):
    fixture_files(tmp_path, **changes)
    with pytest.raises(ValueError):
        load_extra(tmp_path)


def test_optional_catalogue_is_scoped(client, connection, tmp_path, monkeypatch):
    fixture_files(tmp_path)
    insert_extra(connection, load_extra(tmp_path))
    headers = account(client)
    url = "/api/restaurants/R1000/menu"
    assert client.get(url, headers=headers).status_code == 404
    monkeypatch.setenv("TWIGGY_EXTRA_CATALOGUE", str(tmp_path))
    reference.cache_clear()
    try:
        response = client.get(url, headers=headers)
        assert response.status_code == 200
        dish = response.json()["dishes"][0]
        assert dish["id"] == "D25000"
        assert dish["price"] == 343
    finally:
        reference.cache_clear()
