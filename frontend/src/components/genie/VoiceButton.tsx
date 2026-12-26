import { useRef, useEffect } from "react";
import { Mic, Square, LoaderCircle } from "lucide-react";
import type { useRecorder } from "@/hooks/useRecorder";

export function VoiceButton({
  mic,
  disabled,
}: {
  mic: ReturnType<typeof useRecorder>;
  disabled: boolean;
}) {
  const press = useRef<{ id: number; start: number } | null>(null);
  const recording = mic.phase === "recording";
  const waiting = mic.active && !recording;
  const label = recording ? "Stop and transcribe" : "Record voice message";
  const cancel = useRef(mic.cancel);
  useEffect(() => {
    cancel.current = mic.cancel;
  });
  useEffect(() => {
    function interrupt() {
      if (press.current) {
        press.current = null;
        cancel.current();
      }
    }
    window.addEventListener("blur", interrupt);
    return () => window.removeEventListener("blur", interrupt);
  }, []);
  function abort(id: number) {
    if (press.current?.id === id) {
      press.current = null;
      mic.cancel();
    }
  }
  return (
    <button
      type="button"
      className="voiceControl holdMic"
      aria-pressed={recording}
      title={
        recording
          ? "Release or tap to review"
          : "Hold to talk, or tap to start and stop"
      }
      aria-label={label}
      disabled={mic.phase === "transcribing" || (!mic.active && disabled)}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0 || waiting || press.current) return;
        if (recording) {
          mic.stop();
          return;
        }
        e.currentTarget.setPointerCapture(e.pointerId);
        press.current = { id: e.pointerId, start: e.timeStamp };
        void mic.start();
      }}
      onPointerUp={(e) => {
        const gesture = press.current;
        if (!gesture || gesture.id !== e.pointerId) return;
        press.current = null;
        if (e.timeStamp - gesture.start >= 300) {
          if (recording) mic.stop();
          else if (mic.phase === "requesting") mic.cancel();
        }
      }}
      onLostPointerCapture={(e) => abort(e.pointerId)}
      onPointerCancel={(e) => abort(e.pointerId)}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          press.current = null;
          mic.cancel();
        }
      }}
      onClick={(e) => {
        if (e.detail === 0 && !waiting) {
          if (recording) mic.stop();
          else void mic.start();
        }
      }}
    >
      {waiting ? (
        <LoaderCircle size={18} className="animate-spin" />
      ) : recording ? (
        <Square size={16} fill="currentColor" />
      ) : (
        <Mic size={19} />
      )}
      <span>
        {recording ? "Stop" : waiting ? "Please wait" : "Hold to talk"}
      </span>
    </button>
  );
}
