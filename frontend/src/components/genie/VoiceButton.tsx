import { Mic, Square, LoaderCircle } from "lucide-react";
import type { useRecorder } from "@/hooks/useRecorder";
export function VoiceButton({
  mic,
  disabled,
}: {
  mic: ReturnType<typeof useRecorder>;
  disabled: boolean;
}) {
  const recording = mic.phase === "recording";
  const waiting = mic.active && !recording;
  const label = recording ? "Stop and transcribe" : "Record voice message";
  return (
    <button
      className="voiceControl"
      aria-pressed={recording}
      title={label}
      aria-label={label}
      disabled={waiting || (!recording && disabled)}
      onClick={recording ? mic.stop : mic.start}
    >
      {waiting ? (
        <LoaderCircle size={18} className="animate-spin" />
      ) : recording ? (
        <Square size={16} fill="currentColor" />
      ) : (
        <Mic size={19} />
      )}
    </button>
  );
}
