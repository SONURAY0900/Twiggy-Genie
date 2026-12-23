"""Authenticated, transient audio processing for Genie."""

import os

import httpx
from fastapi import APIRouter, HTTPException, Response, UploadFile
from pydantic import BaseModel, ConfigDict, Field

from app.api.auth import User

router = APIRouter(prefix="/voice", tags=["Voice"])
LIMIT = 5 * 1024 * 1024
FORMATS = {
    "audio/webm": "webm",
    "audio/mp4": "mp4",
    "audio/wav": "wav",
    "audio/mpeg": "mp3",
    "audio/ogg": "ogg",
}


class Transcript(BaseModel):
    text: str


async def audio(path: str, **body) -> httpx.Response:
    key = os.getenv("GROQ_API_KEY")
    if not key:
        raise HTTPException(503, "Voice service is unavailable. Please use text.")
    try:
        async with httpx.AsyncClient(timeout=25) as client:
            result = await client.post(
                "https://api.groq.com/openai/v1/audio/" + path,
                headers={"Authorization": "Bearer " + key},
                **body,
            )
    except httpx.HTTPError:
        raise HTTPException(
            503, "Voice service could not connect. Try again."
        ) from None
    if result.status_code == 429:
        raise HTTPException(429, "Voice service is busy. Try again in a minute.")
    if not result.is_success:
        raise HTTPException(502, "Voice processing failed. Try again or use text.")
    return result


@router.post("/transcribe")
async def transcribe(uid: User, file: UploadFile) -> Transcript:
    mime = (file.content_type or "").partition(";")[0].lower()
    if mime not in FORMATS:
        raise HTTPException(415, "Unsupported recording format.")
    clip = await file.read(LIMIT + 1)
    if len(clip) > LIMIT:
        raise HTTPException(413, "Recording exceeds 5 MB. Try a shorter message.")
    if not clip:
        raise HTTPException(422, "Empty recording. Try again.")
    response = await audio(
        "transcriptions",
        files={"file": ("clip." + FORMATS[mime], clip, mime)},
        data={"model": "whisper-large-v3-turbo", "temperature": "0"},
    )
    try:
        text = response.json()["text"].strip()
    except (ValueError, KeyError, TypeError, AttributeError):
        raise HTTPException(502, "Could not read the transcript. Try again.") from None
    if not text:
        raise HTTPException(422, "No speech detected. Please record again.")
    return Transcript(text=text)


class Speech(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    text: str = Field(min_length=1, max_length=200)


@router.post(
    "/speak",
    response_class=Response,
    responses={
        200: {
            "content": {"audio/wav": {"schema": {"type": "string", "format": "binary"}}}
        }
    },
)
async def speak(uid: User, body: Speech) -> Response:
    result = await audio(
        "speech",
        json={
            "model": "canopylabs/orpheus-v1-english",
            "voice": "troy",
            "input": body.text,
            "response_format": "wav",
        },
    )
    if result.content[:4] != b"RIFF" or result.content[8:12] != b"WAVE":
        raise HTTPException(502, "No playable audio received.")
    return Response(
        result.content, media_type="audio/wav", headers={"Cache-Control": "no-store"}
    )
