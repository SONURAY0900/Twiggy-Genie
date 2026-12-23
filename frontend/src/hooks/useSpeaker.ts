import { useEffect, useRef, useState } from "react";
import { speak, speechChunks } from "@/api/voice";

function play(blob: Blob, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const audio = new Audio();
    const url = URL.createObjectURL(blob);
    function finish() {
      signal.removeEventListener("abort", finish);
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      URL.revokeObjectURL(url);
      resolve();
    }
    function fail() {
      reject(Error("Audio playback failed"));
      finish();
    }
    signal.addEventListener("abort", finish, { once: true });
    audio.onended = finish;
    audio.onerror = fail;
    audio.src = url;
    void audio.play().catch(fail);
  });
}

function localSpeech(text: string, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-IN";
    function cancel() {
      speechSynthesis.cancel();
      resolve();
    }
    signal.addEventListener("abort", cancel, { once: true });
    utterance.onend = () => {
      signal.removeEventListener("abort", cancel);
      resolve();
    };
    utterance.onerror = () => {
      signal.removeEventListener("abort", cancel);
      reject(Error("Speech unavailable"));
    };
    speechSynthesis.speak(utterance);
  });
}

export function useSpeaker() {
  const [enabled, setEnabled] = useState(false);
  const [notice, setNotice] = useState("");
  const active = useRef<AbortController | null>(null);
  const allowed = useRef(false);
  useEffect(
    () => () => {
      allowed.current = false;
      active.current?.abort();
    },
    [],
  );
  function stop() {
    active.current?.abort();
    setNotice("");
  }
  function toggle() {
    stop();
    allowed.current = !allowed.current;
    setEnabled(allowed.current);
  }
  async function read(text: string) {
    if (!allowed.current || !text.trim()) return;
    stop();
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    let fallback = false;
    for (const part of speechChunks(text)) {
      if (signal.aborted) return;
      if (!fallback) {
        try {
          const blob = await speak(part, signal);
          if (signal.aborted) return;
          await play(blob, signal);
          continue;
        } catch {
          if (signal.aborted) return;
          fallback = true;
        }
      }
      try {
        await localSpeech(part, signal);
      } catch {
        if (!signal.aborted)
          setNotice("Audio unavailable. Read the reply in chat.");
        return;
      }
    }
  }
  return { enabled, toggle, stop, read, notice };
}
