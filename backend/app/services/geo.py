"""Service boundaries and the distance calculation used by delivery estimates."""

from math import asin, cos, radians, sin, sqrt

CENTERS = {
    "Bengaluru": (12.9716, 77.5946),
    "Mumbai": (19.076, 72.8777),
    "Delhi": (28.6139, 77.209),
    "Chennai": (13.0827, 80.2707),
    "Pune": (18.5204, 73.8567),
    "Hyderabad": (17.385, 78.4867),
}
SERVICE_RADIUS_KM = 30


def distance_km(lat, lng, other_lat, other_lng):
    lat1, lat2 = map(radians, (lat, other_lat))
    delta = radians(other_lng - lng)
    a = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin(delta / 2) ** 2
    return 12742 * asin(sqrt(min(1, a)))


def service_city(lat: float, lng: float) -> str | None:
    km, city = min(
        (distance_km(lat, lng, *point), name) for name, point in CENTERS.items()
    )
    return city if km <= SERVICE_RADIUS_KM else None
