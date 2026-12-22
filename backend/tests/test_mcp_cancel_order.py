from conftest import account
from test_mcp import call
from test_mcp_track_order import purchase


def test_cancel(client):
    a, b = account(client), account(client)
    oid = purchase(client, a)
    call(client, b, "cancel_order", error=True, order_id=oid)
    assert call(client, a, "cancel_order", order_id=oid)["status"] == "CANCELLED"
    assert call(client, a, "track_order", order_id=oid)["status"] == "CANCELLED"
    call(client, a, "cancel_order", error=True, order_id=oid)
