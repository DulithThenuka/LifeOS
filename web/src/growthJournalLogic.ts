import type { Workspace } from "./planner";
import { offset } from "./goalLogic.ts";

export function journalIndex(db: Workspace, today: string) {
  const minutes = new Map<string, number>();
  const events: { day: string; text: string }[] = [];
  const habits = db.habits.filter(h => h.target > 0);
  const runs = new Map<number, number>();
  let previous = "", first = true, full = true, longest = 0;
  for (const day of Object.keys(db.days).filter(d => d <= today).sort()) {
    const values = db.days[day].values;
    const consecutive = previous && offset(previous, 1) === day;
    let complete = 0;
    for (const h of habits) {
      const done = values[h.id] >= h.target;
      if (done) complete++;
      const run = done ? 1 + (consecutive ? runs.get(h.id) || 0 : 0) : 0;
      runs.set(h.id, run);
      if (run > longest && [3,7,14,30,60,100].includes(run))
        events.push({day, text:h.name + " · " + run + " days in a row"});
      longest = Math.max(longest, run);
    }
    if (first && complete) {
      events.push({day, text:"First habit in bloom"});
      first = false;
    }
    if (full && complete && complete === habits.length) {
      events.push({day, text:"First day with every habit complete"});
      full = false;
    }
    previous = day;
  }
  const sessions = (db.focus?.history ?? []).filter(s => s.day <= today)
    .sort((a,b) => a.day.localeCompare(b.day));
  sessions.forEach((s,i) => {
    minutes.set(s.day, (minutes.get(s.day) || 0) + s.minutes);
    if (i === 0 || i === 4)
      events.push({day:s.day, text:i ? "Quiet rose unlocked" : "Jade lily unlocked"});
  });
  function read(day: string) {
    const values = day <= today ? db.days[day]?.values : undefined;
    const logged = habits.some(h => values?.[h.id] != null);
    const parts = habits.map(h => {
      const value = Math.max(0, values?.[h.id] || 0);
      return { h, value, ratio:Math.min(1, value/h.target) };
    });
    const done = parts.filter(p => p.ratio === 1).length;
    const mean = parts.reduce((sum,p) => sum + p.ratio, 0) / (parts.length || 1);
    const score = logged ? (done === parts.length ? 100 : Math.min(99,Math.round(100*mean))) : null;
    return {day, score, done, parts, focus:minutes.get(day) || 0};
  }
  return {read, events:events.sort((a,b) => b.day.localeCompare(a.day)), sessions:sessions.length};
}

export function journalWeek(index: ReturnType<typeof journalIndex>, end: string) {
  const days = Array.from({length:7}, (_,i) => index.read(offset(end, i-6)));
  const logged = days.filter(d => d.score !== null);
  const score = logged.length ? Math.round(logged.reduce((n,d) => n + (d.score ?? 0),0)/logged.length) : null;
  const focus = days.reduce((n,d) => n+d.focus,0);
  const last = days[6];
  const next = last.parts.filter(p => p.ratio < 1).sort((a,b) => b.ratio-a.ratio)[0];
  let hint = last.parts.length ? "Every habit is in bloom. Take a moment to enjoy your garden." :
    "Add a habit to start growing.";
  if (next) {
    const left = next.h.target - next.value;
    const amount = Math.min(next.h.step, left);
    const unit = amount === 1 && next.h.unit === "glasses" ? "glass" :
      amount === 1 && next.h.unit === "pages" ? "page" : next.h.unit;
    hint = next.h.name + " · " + amount + " " + unit +
      (amount === left ? " to reach your goal." : " next to get closer to your goal.");
  }
  return {days, count:logged.length, score, focus, hint};
}
