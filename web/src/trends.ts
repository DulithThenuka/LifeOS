import { type Workspace, weekDates } from "./planner.ts";
import { offset, daysUntil, cards } from "./goalLogic.ts";
import { lengthOfSleep } from "./wellbeing.ts";
import type { Ledger } from "./ledger.ts";
export const periods = ["Day", "Week", "Month", "Year"] as const;
export type Period = (typeof periods)[number];
export function move(day: string, p: Period, n: number) {
  if (p === "Day") return offset(day, n);
  if (p === "Week") return offset(weekDates(day)[0], 7 * n);
  const d = new Date(
    (p === "Year" ? day.slice(0, 4) + "-01" : day.slice(0, 7)) + "-01T12:00Z",
  );
  d.setUTCMonth(d.getUTCMonth() + n * (p === "Year" ? 12 : 1));
  return d.toISOString().slice(0, 10);
}
export function range(day: string, p: Period, today: string, previous = false) {
  const first = move(day, p, 0),
    end = move(day, p, 1),
    from = previous ? move(day, p, -1) : first;
  const length = Math.min(
    daysUntil(from, previous ? first : end),
    end <= offset(today, 1) ? Infinity : daysUntil(first, today) + 1,
  );
  return Array.from({ length }, (_, i) => offset(from, i));
}
function row(date: string) {
  return {
    date,
    tasks: 0,
    done: 0,
    hits: 0,
    focus: 0,
    hours: Array<number>(24).fill(0),
    reviews: 0,
    passed: 0,
    journal: 0,
    sleep: null as number | null,
    spent: 0,
    achieved: 0,
    workout: 0,
    interruptions: 0,
    sessions: 0,
  };
}
export type Point = ReturnType<typeof row>;
export function indexDays(
  db: Workspace,
  ledger: Ledger | undefined,
  currency: string,
) {
  const rows = new Map<string, Point>();
  function get(d: string) {
    if (!rows.has(d)) rows.set(d, row(d));
    return rows.get(d)!;
  }
  for (const [date, data] of Object.entries(db.days)) {
    const r = get(date);
    r.tasks = data.tasks.length;
    r.done = data.tasks.filter((t) => t.done).length;
    r.hits = db.habits.filter((h) => data.values[h.id] >= h.target).length;
    r.journal = Number(!!(data.note.trim() || data.mood));
    r.sleep = data.wellbeing?.sleep
      ? lengthOfSleep(data.wellbeing.sleep)
      : null;
    r.workout =
      data.wellbeing?.workouts.reduce((n, w) => n + w.minutes, 0) ?? 0;
    for (const t of data.tasks)
      if (t.done && t.milestone?.completed)
        get(t.milestone.completed).achieved++;
  }
  for (const s of db.focus?.history ?? []) {
    get(s.day).sessions++;
    get(s.day).interruptions += s.interruptions;
    for (const b of s.buckets) {
      const r = get(b.day);
      r.hours[b.hour] += b.ms / 60000;
      r.focus += b.ms / 60000;
    }
  }
  for (const c of db.brain?.cards ?? [])
    for (const v of c.reviews) {
      get(v.day).reviews++;
      if (v.pass) get(v.day).passed++;
    }
  const wallets = new Set(
    ledger?.wallets.filter((w) => w.currency === currency).map((w) => w.id),
  );
  for (const e of ledger?.entries ?? [])
    if (e.kind === "Expense" && wallets.has(e.wallet))
      get(e.date).spent += e.amount;
  return { get, rows };
}
export const axes = [
  "Planner",
  "Habits",
  "Focus",
  "Study",
  "Journal",
  "Wellness",
];
export const flags = (r: Point) =>
  [
    r.done,
    r.hits,
    r.focus,
    r.reviews,
    r.journal,
    Number(r.sleep !== null || r.workout > 0),
  ].map((x) => Number(x > 0));
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
export const activity = (r: Point) => sum(flags(r));
export const pct = (a: number, b: number) =>
  b ? Math.round((100 * a) / b) : null;
export function totals(a: Point[], habitCount: number) {
  const total = (f: (r: Point) => number) => sum(a.map(f));
  const hours = Array.from({ length: 24 }, (_, i) => total((r) => r.hours[i]));
  const peak = Math.max(...hours);
  const counts = axes.map((_, i) => total((r) => flags(r)[i]));
  const sleep = a.filter((r) => r.sleep !== null);
  const pairs = sleep.filter((r) => r.focus > 0);
  const mean = (f: (r: Point) => number) => sum(pairs.map(f)) / pairs.length;
  let correlation = null as number | null;
  if (pairs.length >= 5) {
    const x = mean((r) => r.sleep!),
      y = mean((r) => r.focus);
    const den = Math.sqrt(
      mean((r) => (r.sleep! - x) ** 2) * mean((r) => (r.focus - y) ** 2),
    );
    if (den > 0)
      correlation = Number(
        (mean((r) => (r.sleep! - x) * (r.focus - y)) / den).toFixed(2),
      );
  }
  return {
    days: a.length,
    active: total((r) => Number(activity(r) > 0)),
    balance: pct(sum(counts), 6 * a.length) ?? 0,
    spread: counts.map((n) => pct(n, a.length) ?? 0),
    done: total((r) => r.done),
    tasks: total((r) => r.tasks),
    focus: Math.round(total((r) => r.focus)),
    peak: peak ? hours.indexOf(peak) : null,
    sessions: total((r) => r.sessions),
    interruptions: total((r) => r.interruptions),
    hits: total((r) => r.hits),
    consistency:
      pct(
        total((r) => r.hits),
        a.length * habitCount,
      ) ?? 0,
    reviews: total((r) => r.reviews),
    passed: total((r) => r.passed),
    sleep: sleep.length
      ? Math.round(total((r) => r.sleep ?? 0) / sleep.length)
      : null,
    nights: sleep.length,
    correlation,
    pairs: pairs.length,
    spent: total((r) => r.spent),
    milestones: total((r) => r.achieved),
    workout: total((r) => r.workout),
    longDays: total((r) => Number(r.focus >= 240)),
  };
}
export type Stats = ReturnType<typeof totals>;
export function outlook(db: Workspace, today: string) {
  const all = cards(db);
  return (db.goals ?? []).map((g) => {
    const tasks = all.filter((t) => t.milestone.goal === g.id);
    const done = tasks.filter((t) => t.done),
      left = tasks.length - done.length;
    const recent = done.filter(
      (t) =>
        t.milestone.completed &&
        t.milestone.completed >= offset(today, -27) &&
        t.milestone.completed <= today,
    ).length;
    const eta =
      left && recent ? offset(today, Math.ceil((28 * left) / recent)) : null;
    return {
      title: g.title,
      due: g.due,
      done: done.length,
      total: tasks.length,
      recent,
      eta,
    };
  });
}
export function advice(s: Stats, prev: Stats) {
  return [
    s.peak === null
      ? "Complete a focus session to discover your busiest hour."
      : "Your busiest focus hour began at " +
        String(s.peak).padStart(2, "0") +
        ":00. Try reserving it for demanding work.",
    s.longDays >= 3
      ? s.longDays +
        " days reached four focus hours. Check your workload and leave room for breaks."
      : s.sessions && s.interruptions > s.sessions
        ? "More than one distraction per session on average. Try a shorter interval with notifications off."
        : "Leave a short break between demanding sessions.",
    s.tasks > s.done
      ? "Pick one of the " +
        (s.tasks - s.done) +
        " open tasks for your next session."
      : s.reviews > s.passed
        ? "Revisit the flashcards you missed."
        : "Choose one small habit to repeat tomorrow.",
    "Focus changed by " +
      (s.focus - prev.focus) +
      " min compared with the previous period (" +
      prev.days +
      " days).",
  ];
}
export function localAnswer(q: string, s: Stats, prev: Stats, cur: string) {
  if (/money|spent|spend|expense/i.test(q))
    return cur
      ? cur + " " + (s.spent / 100).toFixed(2) + " spent."
      : "Finance unavailable.";
  if (/sleep|rest/i.test(q))
    return s.sleep === null
      ? "No sleep entries in this period."
      : s.sleep + " minutes of sleep on average over " + s.nights + " nights.";
  if (/study|review|card/i.test(q))
    return s.passed + " successful reviews out of " + s.reviews + ".";
  if (/habit/i.test(q))
    return s.hits + " habit targets reached across " + s.days + " days.";
  if (/goal|milestone/i.test(q)) return s.milestones + " milestones completed.";
  if (/task|plan/i.test(q))
    return s.done + " of " + s.tasks + " scheduled tasks complete.";
  if (/focus|best|hour|productive/i.test(q))
    return s.focus + " focus minutes. " + advice(s, prev)[0];
  if (/report|summary|week|improve|pattern/i.test(q))
    return (
      s.done +
      " tasks completed, " +
      s.hits +
      " habit targets met and " +
      s.reviews +
      " reviews. " +
      advice(s, prev).join(" ")
    );
  return "Try asking about focus hours, tasks, habits, sleep, milestones, spending or study reviews.";
}
