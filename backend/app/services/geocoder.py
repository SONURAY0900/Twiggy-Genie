"""Submit-only locality search for the single-process demo service."""

import os
from threading import Lock
from time import monotonic

import httpx
from fastapi import HTTPException
from pydantic import BaseModel, Field


class Place(BaseModel):
    label: str = Field(min_length=1, max_length=500)
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)


class Geocoder:
    def __init__(self):
        self.lock = Lock()
        self.cache: dict[str, tuple[float, list[Place]]] = {}
        self.next_call = 0.0

    def search(self, query: str) -> list[Place]:
        key = " ".join(query.split()).casefold()
        if len(key) < 3:
            raise HTTPException(422, "Enter at least three characters.")
        with self.lock:
            now = monotonic()
            cached = self.cache.get(key)
            if cached and cached[0] > now:
                return cached[1]
            if now < self.next_call:
                raise HTTPException(
                    429,
                    "Please wait a moment before searching again.",
                    headers={"Retry-After": "1"},
                )
            self.next_call = now + 1
            try:
                response = httpx.get(
                    os.getenv(
                        "GEOCODER_URL", "https://nominatim.openstreetmap.org/search"
                    ),
                    params={
                        "q": key,
                        "format": "jsonv2",
                        "countrycodes": "in",
                        "limit": 5,
                    },
                    headers={
                        "User-Agent": "TwiggyGenie/1.0 (+https://github.com/SONURAY0900/Twiggy-Genie)",
                        "Accept-Language": "en",
                    },
                    timeout=6,
                )
                if response.status_code == 429:
                    self.next_call = monotonic() + 60
                response.raise_for_status()
                results = [
                    Place(label=row["display_name"], lat=row["lat"], lng=row["lon"])
                    for row in response.json()[:5]
                ]
            except (httpx.HTTPError, TypeError, KeyError, ValueError):
                raise HTTPException(
                    503,
                    "Search is unavailable. Drop a pin on the map or try again later.",
                ) from None
            if len(self.cache) >= 512:
                self.cache.pop(next(iter(self.cache)))
            self.cache[key] = (now + 86400, results)
            return results


geocoder = Geocoder()
