from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from app.api.auth import Profile, ProfileResponse, User, profile_for, save
from app.core.db import DB, query
from app.services.geo import service_city

router = APIRouter(prefix="/addresses", tags=["Accounts"])


class Address(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    address: str = Field(min_length=1, max_length=500)
    city: str
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)


class SavedAddress(Address):
    id: UUID
    is_default: bool


def active(row, profile):
    return all(row[field] == profile[field] for field in Address.model_fields)


def get(db, uid, aid):
    row = query(
        db,
        "SELECT * FROM twiggy.addresses WHERE user_id=:uid AND id=:aid",
        uid=uid,
        aid=aid,
    ).first()
    if not row:
        raise HTTPException(404, "Address not found")
    return row


def select_address(db, uid, profile, body):
    return save(
        db,
        uid,
        Profile(
            **body.model_dump(),
            budget=profile["budget"],
            diet=profile["diet"],
            allergens=profile["allergens"],
        ),
    )


@router.get("", response_model=list[SavedAddress])
def addresses(uid: User, db: DB):
    return query(
        db,
        """SELECT a.id,a.city,a.address,a.lat,a.lng,
        (a.city,a.address,a.lat,a.lng)=(p.city,p.address,p.lat,p.lng) AS is_default
        FROM twiggy.addresses a JOIN twiggy.profiles p USING(user_id)
        WHERE a.user_id=:uid ORDER BY is_default DESC,created_at DESC""",
        uid=uid,
    ).all()


def store(db, uid, body, aid=None):
    profile = profile_for(db, uid, lock=True)
    if service_city(body.lat, body.lng) != body.city:
        raise HTTPException(
            422, "Select a serviceable delivery pin in the chosen city."
        )
    values = body.model_dump()
    if query(
        db,
        """SELECT id FROM twiggy.addresses WHERE user_id=:uid
        AND (city,address,lat,lng)=(:city,:address,:lat,:lng) AND id IS DISTINCT FROM :aid""",
        uid=uid,
        aid=aid,
        **values,
    ).first():
        raise HTTPException(409, "That address is already saved.")
    if aid:
        old = get(db, uid, aid)
        query(
            db,
            "UPDATE twiggy.addresses SET city=:city,address=:address,lat=:lat,lng=:lng WHERE id=:aid AND user_id=:uid",
            uid=uid,
            aid=aid,
            **values,
        )
        if active(old, profile):
            return select_address(db, uid, profile, body)
    else:
        query(
            db,
            "INSERT INTO twiggy.addresses(user_id,city,address,lat,lng) VALUES(:uid,:city,:address,:lat,:lng)",
            uid=uid,
            **values,
        )
    return profile


@router.post("", response_model=ProfileResponse)
def add(body: Address, uid: User, db: DB):
    return store(db, uid, body)


@router.put("/{aid}", response_model=ProfileResponse)
def edit(aid: UUID, body: Address, uid: User, db: DB):
    return store(db, uid, body, aid)


@router.post("/{aid}/default", response_model=ProfileResponse)
def choose(aid: UUID, uid: User, db: DB):
    profile = profile_for(db, uid, lock=True)
    row = get(db, uid, aid)
    return select_address(
        db, uid, profile, Address(**{k: row[k] for k in Address.model_fields})
    )


@router.delete("/{aid}", status_code=204)
def remove(aid: UUID, uid: User, db: DB):
    profile = profile_for(db, uid, lock=True)
    if active(get(db, uid, aid), profile):
        raise HTTPException(409, "Choose another default address first.")
    query(
        db,
        "DELETE FROM twiggy.addresses WHERE user_id=:uid AND id=:aid",
        uid=uid,
        aid=aid,
    )
