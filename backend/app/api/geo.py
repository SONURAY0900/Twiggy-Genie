from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel

from app.api.auth import identity
from app.services.geo import service_city
from app.services.geocoder import Place, geocoder

router = APIRouter(
    prefix="/geo", tags=["Delivery area"], dependencies=[Depends(identity)]
)


class Coverage(BaseModel):
    city: str | None


@router.get("/serviceability")
def coverage(
    lat: float = Query(ge=-90, le=90), lng: float = Query(ge=-180, le=180)
) -> Coverage:
    return Coverage(city=service_city(lat, lng))


@router.get("/search")
def search(q: str = Query(min_length=3, max_length=160)) -> list[Place]:
    return geocoder.search(q)
