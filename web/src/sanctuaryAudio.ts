// Non-musical ambient noise and brief bird calls, generated locally.
export const sounds = ["Off", "Rain", "Stream", "Birds"] as const;
export function ambience(sound: string) {
  const ctx = new AudioContext();
  const gain = ctx.createGain(),
    pan = ctx.createStereoPanner();
  gain.gain.value = 0;
  gain.connect(pan).connect(ctx.destination);
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter();
  source.buffer = buffer;
  source.loop = true;
  filter.type = "lowpass";
  filter.frequency.value =
    sound === "Rain" ? 3900 : sound === "Birds" ? 410 : 950;
  source.connect(filter).connect(gain);
  source.start();
  function call() {
    if (ctx.state !== "running") return;
    const birds = sound === "Birds";
    const t = ctx.currentTime,
      f = birds ? 2050 + Math.random() * 900 : 300 + Math.random() * 410;
    const voice = ctx.createOscillator(),
      v = ctx.createGain(),
      pos = ctx.createStereoPanner();
    pos.pan.value = Math.random() * 1.6 - 0.8;
    voice.frequency.setValueAtTime(f, t);
    voice.frequency.exponentialRampToValueAtTime(
      f * (birds ? 1.36 : 1.75),
      t + 0.055,
    );
    voice.frequency.exponentialRampToValueAtTime(f * 0.89, t + 0.135);
    v.gain.setValueAtTime(0, t);
    v.gain.linearRampToValueAtTime(birds ? 0.14 : 0.048, t + 0.013);
    v.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    voice.connect(v).connect(pos).connect(gain);
    voice.start(t);
    voice.stop(t + 0.16);
  }
  const timer =
    sound === "Rain"
      ? 0
      : window.setInterval(call, sound === "Birds" ? 2050 : 210);
  const visibility = () => {
    if (document.hidden) void ctx.suspend();
    else void ctx.resume();
  };
  document.addEventListener("visibilitychange", visibility);
  visibility();
  return {
    set(volume: number, x: number) {
      gain.gain.setTargetAtTime(volume * 0.27, ctx.currentTime, 0.08);
      pan.pan.setTargetAtTime(
        Math.min(0.8, Math.max(-0.8, x)),
        ctx.currentTime,
        0.18,
      );
    },
    stop() {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visibility);
      void ctx.close();
    },
  };
}
