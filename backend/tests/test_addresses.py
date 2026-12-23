from conftest import account


def test_addresses(client):
    a, b = account(client), account(client)
    path = "/api/addresses"

    def addresses():
        return client.get(path, headers=a).json()

    original = addresses()[0]
    assert original["is_default"]
    data = {"city": "Delhi", "address": "Work\n12\nExample", "lat": 28.61, "lng": 77.21}
    assert client.post(path, headers=a, json=data | {"lat": 0}).status_code == 422
    assert client.post(path, headers=a, json=data).is_success
    assert client.post(path, headers=a, json=data).status_code == 409
    aid = path + "/" + addresses()[1]["id"]
    for method, suffix in [("post", "/default"), ("put", ""), ("delete", "")]:
        assert (
            client.request(method, aid + suffix, headers=b, json=data).status_code
            == 404
        )
    assert client.post(
        "/api/cart/items", headers=a, json={"dish_id": "D0001"}
    ).is_success
    assert client.post(aid + "/default", headers=a).json()["city"] == "Delhi"
    assert not client.get("/api/cart", headers=a).json()["items"]
    assert client.delete(aid, headers=a).status_code == 409
    assert (
        client.put(aid, headers=a, json=data | {"address": "New street"}).json()[
            "address"
        ]
        == "New street"
    )
    assert client.delete(path + "/" + original["id"], headers=a).status_code == 204
    assert len(addresses()) == 1 and addresses()[0]["is_default"]
