import os
import time
from typing import Annotated, Literal
from uuid import UUID

import httpx
import jwt
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict, Field, SecretStr, field_validator

from app.core.db import DB, query
from app.guardrails.diet import normalize_allergens
from app.services.geo import CENTERS, service_city

load_dotenv()
router = APIRouter(tags=["Accounts"])


class Credentials(BaseModel):
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=254)
    password: SecretStr = Field(min_length=6, max_length=256)


class Registration(Credentials):
    # Optional for clients using the original email-only signup contract.
    name: str | None = Field(default=None, min_length=2, max_length=100)
    phone: str | None = Field(default=None, pattern=r"^\+?[1-9]\d{9,14}$")

    @field_validator("name", mode="before")
    @classmethod
    def trim_name(cls, value):
        return value.strip() if isinstance(value, str) else value


class SessionTokens(BaseModel):
    access_token: str
    refresh_token: str | None = None
    expires_in: int | None = None
    token_type: str | None = None


class VerifyEmail(BaseModel):
    confirmation_required: Literal[True]


def supabase(path, credentials=None, token=None):
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_PUBLISHABLE_KEY")
    if not url or not key:
        raise HTTPException(503, "Auth unavailable")
    headers = {"apikey": key}
    if token:
        headers["Authorization"] = "Bearer " + token
    payload = None
    if credentials:
        payload = {
            "email": credentials.email,
            "password": credentials.password.get_secret_value(),
        }
        if isinstance(credentials, Registration):
            metadata = credentials.model_dump(
                include={"name", "phone"}, exclude_none=True
            )
            if metadata:
                payload["data"] = metadata
    try:
        r = httpx.request(
            "POST" if credentials else "GET",
            url + "/auth/v1/" + path,
            headers=headers,
            json=payload,
            timeout=10,
        )
    except httpx.HTTPError:
        raise HTTPException(503, "Auth unavailable")
    if r.status_code == 429:
        raise HTTPException(429, "Try again later")
    if r.status_code >= 500:
        raise HTTPException(503, "Auth unavailable")
    if not r.is_success:
        raise HTTPException(401, "Authentication failed")
    return r.json()


def session(data, response):
    response.headers["Cache-Control"] = "no-store"
    return {
        k: data[k]
        for k in ("access_token", "refresh_token", "expires_in", "token_type")
        if k in data
    }


@router.post(
    "/auth/signup",
    response_model=SessionTokens | VerifyEmail,
    response_model_exclude_none=True,
)
def signup(body: Registration, response: Response):
    result = supabase("signup", body)
    return (
        session(result, response)
        if result.get("access_token")
        else {"confirmation_required": True}
    )


@router.post(
    "/auth/login", response_model=SessionTokens, response_model_exclude_none=True
)
def login(body: Credentials, response: Response):
    return session(supabase("token?grant_type=password", body), response)


class EvalProfile(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    diet: Literal["veg", "jain", "eggetarian", "nonveg"]
    allergens: list[str] = Field(max_length=32)
    budget: int = Field(gt=0, le=1000000, strict=True)
    city: str

    @field_validator("city")
    @classmethod
    def city_name(cls, value):
        if value.title() not in CENTERS:
            raise ValueError("Unsupported city")
        return value.title()

    @field_validator("allergens")
    @classmethod
    def normalize(cls, values):
        return normalize_allergens(values)


class Profile(EvalProfile):
    address: str = Field(min_length=1, max_length=500)
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)


class ProfileResponse(Profile):
    model_config = ConfigDict(extra="allow")
    user_id: UUID


def save(db, uid, profile):
    city = service_city(profile.lat, profile.lng)
    if not city:
        raise HTTPException(422, "Not serviceable yet")
    if city != profile.city:
        raise HTTPException(422, "The delivery pin does not match your city.")
    old = query(
        db, "SELECT city FROM twiggy.profiles WHERE user_id=:uid FOR UPDATE", uid=uid
    ).first()
    if old and old["city"] != city:
        query(
            db,
            "DELETE FROM twiggy.cart_items WHERE cart_id IN (SELECT id FROM twiggy.carts WHERE user_id=:uid)",
            uid=uid,
        )
        query(
            db,
            "UPDATE twiggy.carts SET version=version+1, restaurant_id=NULL,max_total_paise=NULL WHERE user_id=:uid",
            uid=uid,
        )
    saved = query(
        db,
        """INSERT INTO twiggy.profiles AS p(user_id,city,address,lat,lng,diet,allergens,budget_paise)
        VALUES (:uid,:city,:address,:lat,:lng,:diet,:allergens,:budget*100)
        ON CONFLICT(user_id) DO UPDATE SET city=:city,address=:address,lat=:lat,lng=:lng,diet=:diet,
        allergens=:allergens,budget_paise=:budget*100,version=p.version+1
        RETURNING *,budget_paise/100 AS budget""",
        uid=uid,
        **profile.model_dump(),
    ).one()
    query(
        db,
        """INSERT INTO twiggy.addresses(user_id,city,address,lat,lng)
        VALUES(:uid,:city,:address,:lat,:lng) ON CONFLICT DO NOTHING""",
        uid=uid,
        **profile.model_dump(),
    )
    return saved


def secret():
    key = os.getenv("JWT_SECRET", "")
    if len(key) < 32:
        raise HTTPException(503, "Evaluation tokens unavailable")
    return key


@router.post("/eval/token")
def issue(body: EvalProfile, db: DB, response: Response):
    key = secret()
    uid = query(
        db, "INSERT INTO twiggy.users(is_eval) VALUES(true) RETURNING id"
    ).one()["id"]
    lat, lng = CENTERS[body.city]
    save(
        db,
        uid,
        Profile(
            **body.model_dump(), lat=lat, lng=lng, address=body.city + " city centre"
        ),
    )
    response.headers["Cache-Control"] = "no-store"
    return {
        "token": jwt.encode(
            {
                "sub": str(uid),
                "iss": "twiggy-eval",
                "aud": "twiggy",
                "exp": int(time.time()) + 86400,
            },
            key,
            algorithm="HS256",
        )
    }


def identity(auth: Annotated[HTTPAuthorizationCredentials, Depends(HTTPBearer())]):
    token = auth.credentials
    try:
        header = jwt.get_unverified_header(token)
        if (
            header.get("alg") == "HS256"
            and jwt.decode(token, options={"verify_signature": False}).get("iss")
            == "twiggy-eval"
        ):
            claims = jwt.decode(
                token,
                secret(),
                algorithms=["HS256"],
                issuer="twiggy-eval",
                audience="twiggy",
                options={"require": ["exp", "sub"]},
            )
            return UUID(claims["sub"]), True
        return UUID(supabase("user", token=token)["id"]), False
    except (jwt.InvalidTokenError, ValueError, KeyError, TypeError):
        raise HTTPException(401, "Invalid token")


def current_user(subject: Annotated[tuple, Depends(identity)], db: DB):
    sub, evaluation = subject
    if evaluation:
        row = query(
            db, "SELECT id FROM twiggy.users WHERE id=:sub AND is_eval", sub=sub
        ).first()
        if not row:
            raise HTTPException(401, "Invalid token")
    else:
        row = query(
            db, "SELECT id FROM twiggy.users WHERE auth_user_id=:sub", sub=sub
        ).first()
        if not row:
            row = query(
                db,
                """INSERT INTO twiggy.users(auth_user_id) VALUES(:sub)
                ON CONFLICT(auth_user_id) DO UPDATE SET auth_user_id=excluded.auth_user_id RETURNING id""",
                sub=sub,
            ).one()
    return row["id"]


User = Annotated[UUID, Depends(current_user)]


def profile_for(db, uid, lock=False):
    sql = "SELECT *,budget_paise/100 AS budget FROM twiggy.profiles WHERE user_id=:uid"
    row = query(db, sql + (" FOR UPDATE" if lock else ""), uid=uid).first()
    if not row:
        raise HTTPException(409, "Complete your delivery profile first")
    if (
        row["lat"] is None
        or row["lng"] is None
        or service_city(row["lat"], row["lng"]) != row["city"]
    ):
        raise HTTPException(409, "Select a serviceable delivery address")
    return row


@router.get("/profile", response_model=ProfileResponse)
def get_profile(uid: User, db: DB):
    return profile_for(db, uid)


@router.put("/profile", response_model=ProfileResponse)
def put_profile(body: Profile, uid: User, db: DB):
    return save(db, uid, body)
