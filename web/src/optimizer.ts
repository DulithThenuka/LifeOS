import { conflict, dateKey, type Workspace, type Task } from "./planner.ts";

// Clockwise from midnight. Preserve the grab offset even across the 00 seam.
export function rotate(start: number, grab: number, at: number) {
  return (((Math.round((start + at - grab) / 5) * 5) % 1440) + 1440) % 1440;
}
export function angle(x: number, y: number) {
  return (Math.atan2(x, -y) * 720) / Math.PI;
}
export function optimize(db: Workspace, date: string, now = new Date()) {
  const today = dateKey(now),
    day = db.days[date],
    clock = date === today ? now.getHours() * 60 + now.getMinutes() : -1;
  const earliest = Math.max(480, Math.ceil((clock + 1) / 5) * 5);
  const tasks = day?.tasks ?? [];
  const working = tasks.map((t) => ({ ...t }));
  const candidates = tasks
    .filter(
      (t) =>
        !t.done &&
        !t.fixed &&
        (t.time === null || (t.flexible && t.time > clock)),
    )
    .sort((a, b) => Number(!!b.star) - Number(!!a.star) || b.min - a.min);
  // Estimate P(completion | category, hour) with a four-observation prior.
  // Only past scheduled tasks can provide training labels.
  const cutoff = date < today ? date : today;
  const lower = new Date(cutoff + "T12:00");
  lower.setDate(lower.getDate() - 60);
  const since = dateKey(lower);
  const bins = new Map<string, { total: number; done: number }>();
  let samples = 0;
  for (const [d, data] of Object.entries(db.days)) {
    if (d >= cutoff || d < since) continue;
    for (const t of data.tasks) {
      if (t.time === null) continue;
      const key = t.kind + Math.floor(t.time / 60),
        bin = bins.get(key) ?? { total: 0, done: 0 };
      bin.total++;
      bin.done += Number(!!t.done);
      samples++;
      bins.set(key, bin);
    }
  }
  const changes: { task: Task; start: number; reason: string }[] = [];
  let missed = 0;
  if (date >= today)
    for (const task of candidates) {
      let best = -Infinity,
        start = -1,
        reason = "";
      for (let m = earliest; m + task.min <= 1320; m += 5) {
        if (conflict(working, task.id, m, task.min)) continue;
        if (task.star) {
          start = m;
          reason = "First available priority window";
          break;
        }
        const h = Math.floor(m / 60),
          bin = bins.get(task.kind + h);
        const target = { Focus: 10, Personal: 14, Wellness: 17 }[task.kind];
        const prior = 0.65 - Math.abs(h - target) * 0.017;
        const score =
          ((bin?.done ?? 0) + 4 * prior) / ((bin?.total ?? 0) + 4) -
          (0.02 * (m - earliest)) / 840 +
          (task.time === m ? 0.025 : 0);
        if (score > best) {
          best = score;
          start = m;
          reason = bin
            ? bin.done +
              " of " +
              bin.total +
              " past " +
              task.kind +
              " tasks completed in this hour"
            : "Default " + task.kind.toLowerCase() + " window";
        }
      }
      if (start < 0) {
        if (task.time === null) missed++;
        continue;
      }
      if (task.time === start) continue;
      working.find((t) => t.id === task.id)!.time = start;
      changes.push({ task, start, reason });
    }
  return { changes, missed, samples, tasks: working };
}
