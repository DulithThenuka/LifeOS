import { dateKey, stamp } from "./planner.ts";
import { offset } from "./goalLogic.ts";
export const modes = ["Focus", "Short break", "Long break"] as const;
export type Mode = (typeof modes)[number];
export type Links = { title: string; task: string; goal: string; note: string };
type Bucket = { day: string; hour: number; ms: number };
type Run = {
  id: string;
  minutes: number;
  remaining: number;
  end: number;
  interruptions: number;
  buckets: Bucket[];
};
export type Session = Links & {
  id: string;
  minutes: number;
  day: string;
  time: string;
  interruptions: number;
  buckets: Bucket[];
};
export type Studio = {
  durations: Record<Mode, number>;
  mode: Mode;
  links: Links;
  active: Run | null;
  history: Session[];
};
export const defaults = (): Studio => ({
  mode: "Focus",
  durations: { Focus: 25, "Short break": 5, "Long break": 15 },
  links: { title: "", task: "", goal: "", note: "" },
  active: null,
  history: [],
});
export function remaining(s: Studio, now: number) {
  const a = s.active;
  return a
    ? a.end
      ? Math.max(0, Math.min(a.remaining, a.end - now))
      : a.remaining
    : s.durations[s.mode] * 60000;
}
export function start(s: Studio, now: number): Studio {
  if (s.active?.end) return s;
  const minutes = s.durations[s.mode];
  const a = s.active ?? {
    id: crypto.randomUUID(),
    minutes,
    remaining: minutes * 60000,
    interruptions: 0,
    buckets: [],
  };
  return { ...s, active: { ...a, end: now + a.remaining } };
}
// Allocate only active time to local wall-clock hours, even after a pause or midnight.
export function bins(a: Run, now: number) {
  const rows = a.buckets.map((x) => ({ ...x }));
  if (!a.end) return rows;
  const until = Math.min(a.end, now);
  let t = a.end - a.remaining;
  while (t < until) {
    const d = new Date(t),
      hour = d.getHours(),
      day = dateKey(d);
    const next = Math.min(
      until,
      t +
        3600000 -
        (d.getMinutes() * 60000 + d.getSeconds() * 1000 + d.getMilliseconds()),
    );
    const row = rows.find((r) => r.day === day && r.hour === hour);
    if (row) row.ms += next - t;
    else rows.push({ day, hour, ms: next - t });
    t = next;
  }
  return rows;
}
export function settle(s: Studio, now: number, pause = false): Studio {
  const a = s.active;
  if (!a?.end) return s;
  const left = remaining(s, now);
  if (left)
    return pause
      ? {
          ...s,
          active: { ...a, remaining: left, end: 0, buckets: bins(a, now) },
        }
      : s;
  if (s.mode !== "Focus") return { ...s, mode: "Focus", active: null };
  const d = new Date(a.end);
  const row: Session = {
    ...s.links,
    id: a.id,
    minutes: a.minutes,
    day: dateKey(d),
    time: stamp(d.getHours() * 60 + d.getMinutes()),
    interruptions: a.interruptions,
    buckets: bins(a, a.end),
  };
  const history = s.history.some((x) => x.id === a.id)
    ? s.history
    : [row, ...s.history];
  return {
    ...s,
    active: null,
    history,
    mode:
      history.filter((x) => x.day === row.day).length % 4 === 0
        ? "Long break"
        : "Short break",
  };
}
export const points = (s: Session) => Math.floor(s.minutes / 5);
export function focusXP(s: Studio | undefined, today: string) {
  return (s?.history ?? []).reduce(
    (v, x) => v + (x.day <= today ? points(x) : 0),
    0,
  );
}
export function streak(history: Session[], today: string) {
  const days = new Set(history.map((x) => x.day));
  let d = days.has(today) ? today : offset(today, -1),
    n = 0;
  while (days.has(d)) {
    n++;
    d = offset(d, -1);
  }
  return n;
}
export function hours(buckets: Bucket[], day: string) {
  const totals = Array<number>(24).fill(0);
  for (const x of buckets) if (x.day === day) totals[x.hour] += x.ms;
  return totals.map((x) => x / 60000);
}
export function coach(history: Session[], today: string) {
  const recent = history.filter(
    (x) => x.day >= offset(today, -6) && x.day <= today,
  );
  const minutes = recent.reduce((v, x) => v + x.minutes, 0),
    interruptions = recent.reduce((v, x) => v + x.interruptions, 0);
  const amounts = Array<number>(24).fill(0);
  for (const x of recent) for (const b of x.buckets) amounts[b.hour] += b.ms;
  const peak = stamp(amounts.indexOf(Math.max(...amounts)) * 60);
  const tip =
    recent.length < 3
      ? "Try a 25-minute session on one task. After three sessions, compare your busiest hours."
      : interruptions >= recent.length
        ? "Try a shorter block with notifications off. You logged " +
          interruptions +
          " distractions in " +
          recent.length +
          " sessions."
        : "Your most recorded focus time was around " +
          peak +
          ". Reserve that hour for a demanding task.";
  return {
    tip,
    summary: {
      days: 7,
      sessions: recent.length,
      minutes,
      interruptions,
      mostActiveHour: recent.length ? peak : null,
    },
  };
}
