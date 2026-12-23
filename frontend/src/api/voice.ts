import { api } from "./client";
import type { components } from "./types";

export async function transcribe(clip: Blob, signal: AbortSignal) {
  const body = new FormData();
  body.append("file", clip, "recording");
  const result = await api<components["schemas"]["Transcript"]>(
    "/voice/transcribe",
    "POST",
    body,
    AbortSignal.any([signal, AbortSignal.timeout(35000)]),
  );
  return result.text;
}
