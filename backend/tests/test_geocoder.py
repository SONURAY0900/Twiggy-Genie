import httpx
import pytest
from conftest import account
from fastapi import HTTPException

from app.services import geocoder


def test_search_requires_login_and_caches(client, monkeypatch):
    calls = []

    def fetch(url, **kwargs):
        calls.append(kwargs)
        return httpx.Response(
            200,
            request=httpx.Request("GET", url),
            json=[{"display_name": "Delhi, India", "lat": "28.61", "lon": "77.21"}],
        )

    monkeypatch.setattr(httpx, "get", fetch)
    monkeypatch.setattr(geocoder, "monotonic", lambda: 100)
    monkeypatch.setattr(geocoder.geocoder, "cache", {})
    monkeypatch.setattr(geocoder.geocoder, "next_call", 0)
    url = "/api/geo/search?q="
    assert client.get(url + "Delhi").status_code == 401
    headers = account(client)
    for term in ["Delhi", "  DELHI  "]:
        assert client.get(url + term, headers=headers).json() == [
            {"label": "Delhi, India", "lat": 28.61, "lng": 77.21}
        ]
    assert len(calls) == 1
    assert calls[0]["params"]["countrycodes"] == "in"
    assert "TwiggyGenie" in calls[0]["headers"]["User-Agent"]
    assert client.get(url + "Mumbai", headers=headers).status_code == 429


def test_failed_search(monkeypatch):
    def fail(*args, **kwargs):
        raise httpx.ReadTimeout("Timeout")

    monkeypatch.setattr(httpx, "get", fail)
    with pytest.raises(HTTPException) as err:
        geocoder.Geocoder().search("Delhi")
    assert err.value.status_code == 503
