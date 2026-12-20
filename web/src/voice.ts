import { useEffect, useRef, useState } from "react";
type Recognition = {
  lang: string;
  start(): void;
  abort(): void;
  onresult: (e: {
    results: ArrayLike<ArrayLike<{ transcript: string }>>;
  }) => void;
  onerror: () => void;
  onend: () => void;
};
type Engine = new () => Recognition;
const win = window as Window & {
  SpeechRecognition?: Engine;
  webkitSpeechRecognition?: Engine;
};
const Speech = win.SpeechRecognition ?? win.webkitSpeechRecognition;
export function useVoice(si: boolean, write: (value: string) => void) {
  const [listening, set] = useState(false),
    [warning, warn] = useState("");
  const mic = useRef<Recognition | null>(null);
  const synth = window.speechSynthesis;
  const lang = si ? "si-LK" : "en-US";
  function stop() {
    synth?.cancel();
    if (mic.current) {
      const r = mic.current;
      mic.current = null;
      r.abort();
    }
    set(false);
  }
  useEffect(
    () => () => {
      stop();
    },
    [lang],
  );
  function listen() {
    if (!Speech) return;
    if (listening) {
      stop();
      return;
    }
    synth?.cancel();
    warn("");
    try {
      const r = new Speech();
      mic.current = r;
      r.lang = lang;
      r.onresult = (e) => {
        if (mic.current === r) write(e.results[0][0].transcript.slice(0, 600));
      };
      r.onerror = () => {
        if (mic.current === r) {
          set(false);
          warn(
            "Voice input unavailable. Check microphone access and language support.",
          );
        }
      };
      r.onend = () => {
        if (mic.current === r) {
          mic.current = null;
          set(false);
        }
      };
      r.start();
      set(true);
    } catch {
      set(false);
      warn("Unable to start the microphone.");
    }
  }
  function speak(text: string) {
    stop();
    warn("");
    if (!synth) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    const voice = synth
      .getVoices()
      .find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2)));
    if (voice) u.voice = voice;
    if (si && !voice && synth.getVoices().length) {
      warn("Install a Sinhala voice to hear this reply.");
      return;
    }
    u.onerror = (e) => {
      if (!["interrupted", "canceled"].includes(e.error))
        warn("Speech playback unavailable.");
    };
    synth.speak(u);
  }
  return {
    listen,
    speak,
    stop,
    listening,
    warning,
    canSpeak: !!synth,
    canListen: !!Speech,
  };
}
