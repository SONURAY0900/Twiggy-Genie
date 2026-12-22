from scripts.seed import load_catalogue


def test_catalogue():
    restaurants, dishes = load_catalogue()
    assert len({r["city"] for r in restaurants}) == 6
    assert sum(not r["is_open"] for r in restaurants) == 9
    assert dishes[0]["price_paise"] == 34300
    assert dishes[0]["restaurant_id"] == "R001"
    assert dishes[0]["id"] == "D0001"
