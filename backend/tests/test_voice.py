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
