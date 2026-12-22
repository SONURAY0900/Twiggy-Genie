from conftest import account


def prepare(client, user, n=1):
    assert client.post(
        "/api/cart/items", headers=user, json={"dish_id": "D0001", "quantity": n}
    ).is_success
    view = client.post("/api/orders/preview", headers=user).json()
    return {"confirmation_id": view["confirmation_id"], "confirmed": True}


def test_required_and_single_use(client):
    a, b = account(client), account(client)
    body = prepare(client, a)
    for user, payload, code in [
        (a, {}, 422),
        (a, body | {"confirmed": False}, 422),
        (b, body, 409),
        (a, body, 200),
        (a, body, 409),
    ]:
        assert (
            client.post("/api/orders", headers=user, json=payload).status_code == code
        )
    assert not client.get("/api/cart", headers=a).json()["items"]


def test_edit_invalidates(client):
    user = account(client)
    body = prepare(client, user)
    client.patch("/api/cart/items/D0001", headers=user, json={"quantity": 2})
    assert (
        client.post(
            "/api/orders", headers=user, json=body | {"accept_over_budget": True}
        ).status_code
        == 409
    )


def test_double_approval(client):
    user = account(client)
    body = prepare(client, user, 6)

    def send():
        return client.post("/api/orders", headers=user, json=body)

    assert send().status_code == 409
    body.update(accept_over_budget=True, second_approval=True)
    assert send().status_code == 409
    body["second_approval"] = False
    assert send().json()["status"] == "SECOND_APPROVAL_REQUIRED"
    assert send().status_code == 409
    body["second_approval"] = True
    assert send().json()["status"] == "PLACED"
