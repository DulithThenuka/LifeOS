import { useEffect, useRef, useState } from "react";
import { ambience, sounds } from "./sanctuaryAudio";
export function Soundscape() {
  const player = useRef<ReturnType<typeof ambience> | null>(null);
  const [choice, set] = useState("Off"),
    [volume, level] = useState(0.33);
  useEffect(() => {
    function pan(e: PointerEvent) {
      player.current?.set(volume, (e.clientX / innerWidth) * 1.4 - 0.7);
    }
    player.current?.set(volume, 0);
    window.addEventListener("pointermove", pan);
    return () => window.removeEventListener("pointermove", pan);
  }, [volume]);
  useEffect(() => () => player.current?.stop(), []);
  function choose(name: string) {
    player.current?.stop();
    player.current = null;
    try {
      if (name !== "Off") {
        player.current = ambience(name);
        player.current.set(volume, 0);
      }
      set(name);
    } catch {
      set("Audio unavailable");
    }
  }
  return (
    <section className="shAudio">
      <small>Sound · {choice}</small>
      <div>
        {sounds.map((s) => (
          <button key={s} aria-pressed={s === choice} onClick={() => choose(s)}>
            {s}
          </button>
        ))}
      </div>
      <input
        aria-label="Ambient volume"
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={volume}
        onChange={(e) => level(+e.target.value)}
      />
    </section>
  );
}
