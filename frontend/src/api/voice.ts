import { api, check, request } from "./client";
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

export function speechChunks(text: string) {
  const chars = Array.from(text.trim());
  const parts: string[] = [];
  for (let start = 0; start < chars.length;) {
    let end = Math.min(chars.length, start + 200);
    if (end < chars.length) {
      const boundary = chars.slice(start, end).lastIndexOf(" ");
      if (boundary > 0) end = start + boundary;
    }
    const part = chars.slice(start, end).join("").trim();
    if (part) parts.push(part);
    start = end;
    while (chars[start] === " ") start++;
  }
  return parts;
}

export async function speak(text: string, signal: AbortSignal) {
  const body: components["schemas"]["Speech"] = { text };
  const result = await check(
    await request(
      "/voice/speak",
      "POST",
      body,
      AbortSignal.any([signal, AbortSignal.timeout(30000)]),
    ),
  );
  return result.blob();
}
