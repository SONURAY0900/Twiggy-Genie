from conftest import account


def rpc(client, user, method, params=None):
    response = client.post(
        "/mcp",
        headers={**user, "Accept": "application/json, text/event-stream"},
        json={"jsonrpc": "2.0", "id": 1, "method": method, "params": params or {}},
    )
    assert response.status_code == 200, response.text
    return response.json()["result"]


def call(client, user, name, error=False, **arguments):
    result = rpc(client, user, "tools/call", {"name": name, "arguments": arguments})
    assert result.get("isError", False) == error, result
    if not error:
        return result["structuredContent"]


def test_transport(client):
    for headers in ({}, {"Authorization": "Bearer invalid"}):
        for method in ["GET", "POST", "DELETE"]:
            response = client.request(method, "/mcp", headers=headers)
            assert response.status_code == 401
            assert response.headers["www-authenticate"] == "Bearer"
    user = account(client)
    result = rpc(
        client,
        user,
        "initialize",
        {
            "protocolVersion": "2025-06-18",
            "capabilities": {},
            "clientInfo": {"name": "test", "version": "1"},
        },
    )
    assert result["serverInfo"]["name"] == "Twiggy Genie"
    assert "tools" in rpc(client, user, "tools/list")
    assert (
        client.post(
            "/mcp", headers=user | {"Origin": "https://invalid.example"}, json={}
        ).status_code
        == 403
    )
