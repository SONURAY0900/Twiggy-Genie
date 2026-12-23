import httpx
from conftest import account

from app.api import voice


def test_transcription(client, monkeypatch):
    url = "/api/voice/transcribe"
    headers = account(client)

    def clip(data=b"clip", mime="audio/webm;codecs=opus"):
        return {"file": ("personal-name.webm", data, mime)}

    assert client.post(url, files=clip()).status_code == 401
    for files, status in [
        (clip(b""), 422),
        (clip(mime="text/plain"), 415),
        (clip(b"x" * (voice.LIMIT + 1)), 413),
    ]:
        assert client.post(url, headers=headers, files=files).status_code == status

    async def respond(self, url, **kwargs):
        assert url.endswith("/audio/transcriptions")
        assert kwargs["files"]["file"] == ("clip.webm", b"clip", "audio/webm")
        return httpx.Response(200, json={"text": " Order dosa "})

    monkeypatch.setenv("GROQ_API_KEY", "test-only")
    monkeypatch.setattr(httpx.AsyncClient, "post", respond)
    assert client.post(url, headers=headers, files=clip()).json() == {
        "text": "Order dosa"
    }


def test_speech(client, monkeypatch):
    url = "/api/voice/speak"
    headers = account(client)
    body = {"text": "One dosa"}
    assert client.post(url, json=body).status_code == 401
    for text in ["   ", "a" * 201]:
        assert client.post(url, headers=headers, json={"text": text}).status_code == 422
    responses = iter(
        [
            httpx.Response(200, content=b"RIFF1234WAVE"),
            httpx.Response(429, text="private"),
            httpx.Response(200, content=b"invalid"),
        ]
    )

    async def respond(self, url, **kwargs):
        assert url.endswith("/audio/speech")
        assert kwargs["json"]["input"] == "One dosa"
        return next(responses)

    monkeypatch.setenv("GROQ_API_KEY", "test-only")
    monkeypatch.setattr(httpx.AsyncClient, "post", respond)
    result = client.post(url, headers=headers, json=body)
    assert result.headers["content-type"] == "audio/wav"
    assert result.headers["cache-control"] == "no-store"
    limited = client.post(url, headers=headers, json=body)
    assert limited.status_code == 429 and "private" not in limited.text
    assert client.post(url, headers=headers, json=body).status_code == 502
