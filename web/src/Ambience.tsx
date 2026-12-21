import { useEffect, useRef, useState } from "react";
// Generate a stereo soundscape on this device. No microphone or network access.
function sound(kind: string, level: number) {
  const ctx = new AudioContext();
  const out = ctx.createGain();
  out.gain.value = 0;
  out.connect(ctx.destination);
  const volume = (v: number) =>
    out.gain.setTargetAtTime((v / 100) * 0.42, ctx.currentTime, 0.09);
  volume(level);
  function layer(freq: number, q: number, amp: number, rate: number) {
    const buf = ctx.createBuffer(2, ctx.sampleRate * 5, ctx.sampleRate);
    for (let i = 0; i < 2; i++) {
      const samples = buf.getChannelData(i);
      for (let j = 0; j < samples.length; j++)
        samples[j] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    src.buffer = buf;
    src.loop = true;
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = q;
    gain.gain.value = amp;
    const wave = ctx.createOscillator(),
      depth = ctx.createGain();
    wave.frequency.value = rate;
    depth.gain.value = amp * 0.35;
    wave.connect(depth).connect(gain.gain);
    wave.start();
    src.connect(filter).connect(gain).connect(out);
    src.start();
  }
  function tone(f: number, end: number, dur: number, amp: number, delay = 0) {
    const t = ctx.currentTime + delay,
      osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + dur);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(amp, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + dur);
  }
  if (kind === "Rain") {
    layer(480, 0.45, 0.65, 0.07);
    layer(3700, 0.6, 0.19, 0.17);
    layer(110, 0.8, 0.8, 0.13);
  }
  if (kind === "Forest") {
    layer(320, 0.7, 0.78, 0.11);
    layer(2800, 1, 0.13, 0.21);
    layer(95, 1, 0.75, 0.04);
  }
  if (kind === "Café") {
    layer(180, 0.8, 1, 0.16);
    layer(490, 2, 0.57, 0.93);
    layer(850, 2, 0.36, 1.73);
    layer(1700, 2, 0.13, 2.4);
  }
  const timer = setInterval(
    () => {
      if (ctx.state !== "running") return;
      const f = Math.random();
      if (kind === "Rain") {
        tone(480 + f * 900, 250, 0.08, 0.022);
        return;
      }
      if (kind === "Forest" && f < 0.2) {
        tone(1850 + f * 3000, 3200, 0.23, 0.067);
        tone(2850, 1950, 0.22, 0.045, 0.23);
      }
      if (kind === "Café" && f < 0.18) {
        tone(1750, 1748, 0.25, 0.035);
        tone(2650, 2600, 0.2, 0.024, 0.065);
      }
    },
    kind === "Rain" ? 90 : 650,
  );
  const close = () => {
    clearInterval(timer);
    void ctx.close();
  };
  return { volume, close, ready: ctx.resume() };
}
export function Ambience() {
  const [which, play] = useState("Off"),
    [level, set] = useState(32),
    [error, warn] = useState(false);
  const stream = useRef<ReturnType<typeof sound> | null>(null);
  useEffect(() => () => stream.current?.close(), []);
  function choose(kind: string) {
    stream.current?.close();
    stream.current = null;
    play("Off");
    warn(false);
    if (kind === "Off" || kind === which) return;
    try {
      const current = sound(kind, level);
      stream.current = current;
      play(kind);
      current.ready.catch(() => {
        if (stream.current === current) {
          current.close();
          stream.current = null;
          play("Off");
          warn(true);
        }
      });
    } catch {
      warn(true);
    }
  }
  return (
    <div className="fsSound">
      <div>
        {["Off", "Rain", "Forest", "Café"].map((k) => (
          <button key={k} aria-pressed={which === k} onClick={() => choose(k)}>
            {k}
          </button>
        ))}
      </div>
      <input
        type="range"
        min="0"
        max="100"
        aria-label="Ambient volume"
        value={level}
        onChange={(e) => {
          set(+e.target.value);
          stream.current?.volume(+e.target.value);
        }}
      />
      {error && <small>Audio is unavailable in this browser.</small>}
    </div>
  );
}
