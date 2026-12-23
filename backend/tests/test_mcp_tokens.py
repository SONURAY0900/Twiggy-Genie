from conftest import account
from test_mcp import call

from app.core.db import query


def test_token_lifecycle(client, connection):
    a, b = account(client), account(client)
    url = "/api/mcp-token"
    assert client.get(url, headers=a).json() is None
    issued = client.post(url, headers=a)
    assert issued.status_code == 201 and issued.headers["cache-control"] == "no-store"
    data = issued.json()
    token = data.pop("token")
    headers = {"Authorization": "Bearer " + token}
    assert client.get(url, headers=a).json() == data
    assert client.get(url, headers=b).json() is None
    assert client.post(url, headers=a).status_code == 409
    assert client.get("/api/profile", headers=headers).status_code == 401
    assert client.post(url, headers=headers).status_code == 401
    assert client.delete(url + "/" + data["id"], headers=b).status_code == 404
    client.post("/api/cart/items", headers=a, json={"dish_id": "D0001"})
    assert call(client, headers, "view_cart")["total"] == 343
    assert client.delete(url + "/" + data["id"], headers=a).status_code == 204
    assert client.post("/mcp", headers=headers, json={}).status_code == 401
    new = client.post(url, headers=a).json()
    assert new["token"] != token
    query(
        connection,
        "UPDATE twiggy.mcp_tokens SET expires_at=now()-interval '1 minute' WHERE id=:id",
        id=new["id"],
    )
    assert (
        client.post(
            "/mcp", headers={"Authorization": "Bearer " + new["token"]}, json={}
        ).status_code
        == 401
    )
    assert client.post(url, headers=a).status_code == 201
