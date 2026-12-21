import {
  dateKey,
  empty,
  slots,
  weekDates,
  type Workspace,
  type Task,
} from "./planner.ts";
export type Goal = {
  id: string;
  title: string;
  measure: string;
  approach: string;
  why: string;
  due: string;
  area: string;
  term: string;
  vision: string;
  theme: number;
};
export type Card = Task & {
  day: string;
  milestone: NonNullable<Task["milestone"]>;
};
export const lanes = ["To do", "In progress", "Done"];
export const lane = (t: Card) => (t.done ? 2 : t.milestone.doing ? 1 : 0);
export const daysUntil = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
export function offset(day: string, n: number) {
  const d = new Date(day + "T12:00");
  d.setDate(d.getDate() + n);
  return dateKey(d);
}
export function cards(db: Workspace) {
  return Object.keys(db.days)
    .sort()
    .flatMap((day) =>
      db.days[day].tasks.flatMap((t) =>
        t.milestone ? [{ ...t, milestone: t.milestone, day }] : [],
      ),
    );
}
// Planner, agenda and board all write through this boundary.
export function recordDates(
  prev: Workspace["days"],
  next: Workspace["days"],
  today: string,
) {
  const days = { ...next };
  for (const [day, data] of Object.entries(next)) {
    if (data === prev[day]) continue;
    days[day] = {
      ...data,
      tasks: data.tasks.map((t) => {
        const m = t.milestone;
        if (!m) return t;
        const completed = t.done ? (m.completed ?? today) : undefined;
        return {
          ...t,
          milestone: { ...m, completed, doing: !t.done && m.doing },
        };
      }),
    };
  }
  return days;
}
export function goalXP(db: Workspace, today: string) {
  const all = cards(db);
  return (db.goals ?? []).reduce((sum, g) => {
    const list = all.filter((t) => t.milestone.goal === g.id);
    const done = list.filter(
      (t) => t.done && t.milestone.completed && t.milestone.completed <= today,
    ).length;
    return sum + 10 * done + (done && done === list.length ? 50 : 0);
  }, 0);
}
export function report(list: Card[], day: string, month: boolean) {
  const dates = month
    ? Array.from(
        { length: new Date(+day.slice(0, 4), +day.slice(5, 7), 0).getDate() },
        (_, i) => offset(day.slice(0, 8) + "01", i),
      )
    : weekDates(day);
  return dates.map((date) => ({
    date,
    due: list.filter((t) => t.day === date).length,
    done: list.filter((t) => t.done && t.milestone.completed === date).length,
  }));
}
export function schedule(
  db: Workspace,
  g: Goal,
  project: string,
  steps: { title: string; day: string; min: number }[],
  now = new Date(),
) {
  const days = { ...db.days };
  let id = Date.now();
  for (const { title, day, min } of steps) {
    const data = days[day] ?? empty();
    while (data.tasks.some((t) => t.id === id)) id++;
    const task: Task = {
      id: id++,
      kind: "Focus",
      min,
      time: null,
      title,
      flexible: true,
      milestone: { goal: g.id, project, doing: false },
    };
    const start =
      day === dateKey(now)
        ? Math.max(
            480,
            Math.ceil((now.getHours() * 60 + now.getMinutes() + 1) / 5) * 5,
          )
        : 480;
    const available = slots(
      [...data.tasks.filter((t) => t.time !== null), task],
      start,
      1320,
    )[0];
    days[day] = { ...data, tasks: [...data.tasks, available] };
  }
  return days;
}
export function outline(g: Goal) {
  return [
    "Define a starting point for " + g.title,
    "Start with " + g.approach,
    "Check progress against " + g.measure,
    "Review and finish " + g.title,
  ].map((t) => t.slice(0, 100));
}
export function parseSteps(text: string) {
  return [
    ...new Set(
      text
        .split(/\r?\n/)
        .map((s) => s.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
        .filter((s) => s && s.length <= 100),
    ),
  ].slice(0, 6);
}
