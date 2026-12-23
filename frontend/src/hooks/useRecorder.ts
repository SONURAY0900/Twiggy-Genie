import { useEffect, useRef, useState } from "react";
import { transcribe } from "@/api/voice";
import { problem } from "@/api/client";

const formats = [
  "audio/webm;codecs=opus",
  "audio/mp4",
  "audio/webm",
  "audio/ogg;codecs=opus",
];
type Phase = "idle" | "requesting" | "recording" | "transcribing";

export function useRecorder(
  review: (text: string) => void,
  stopAudio: () => void,
) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [notice, setNotice] = useState("");
  const action = useRef<AbortController | null>(null);
  const current = useRef<MediaRecorder | null>(null);
  useEffect(() => () => action.current?.abort(), []);
  function cancel() {
    action.current?.abort();
    setPhase("idle");
    setNotice("");
  }
  async function start() {
    stopAudio();
    setNotice("");
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    )
      return setNotice(
        "Microphone unavailable. Use HTTPS or localhost in a supported browser.",
      );
    const mimeType = formats.find((format) =>
      MediaRecorder.isTypeSupported(format),
    );
    if (!mimeType)
      return setNotice(
        "Recording is unsupported here. Please type your message.",
      );
    const controller = new AbortController();
    action.current = controller;
    const { signal } = controller;
    setPhase("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const release = () => stream.getTracks().forEach((track) => track.stop());
      if (signal.aborted) return release();
      signal.addEventListener("abort", release, { once: true });
      const recorder = new MediaRecorder(stream, { mimeType });
      current.current = recorder;
      const parts: Blob[] = [];
      const timer = window.setTimeout(stop, 60000);
      signal.addEventListener("abort", () => clearTimeout(timer), {
        once: true,
      });
      recorder.ondataavailable = (e) => {
        if (!signal.aborted && e.data.size) parts.push(e.data);
      };
      recorder.onerror = () => {
        if (!signal.aborted) {
          cancel();
          setNotice("Recording failed. Try again.");
        }
      };
      recorder.onstop = async () => {
        clearTimeout(timer);
        release();
        if (signal.aborted) return;
        setPhase("transcribing");
        try {
          if (!parts.length) throw Error("No audio captured. Try again.");
          const text = await transcribe(
            new Blob(parts, { type: mimeType }),
            signal,
          );
          if (!signal.aborted) {
            review(text);
            setNotice("Review your transcript before sending.");
          }
        } catch (error) {
          if (!signal.aborted) setNotice(problem(error));
        } finally {
          if (!signal.aborted) setPhase("idle");
        }
      };
      recorder.start();
      setPhase("recording");
    } catch (error) {
      if (signal.aborted) return;
      cancel();
      setNotice(
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "Microphone blocked. Allow access in browser settings or type your message."
          : "Cannot open microphone. Check your device and try again.",
      );
    }
  }
  function stop() {
    if (current.current?.state === "recording") current.current.stop();
  }
  return {
    phase,
    start,
    stop,
    cancel,
    notice,
    clear: () => setNotice(""),
    active: phase !== "idle",
  };
}
