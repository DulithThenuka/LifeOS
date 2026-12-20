import { empty, weekDates, type Workspace, type Day } from "./planner.ts";
export type Meal = {
  id: string;
  name: string;
  kind: string;
  kcal?: number;
  protein?: number;
};
export type Workout = {
  id: string;
  name: string;
  minutes: number;
  effort: string;
};
export type Practice = { id: string; name: string; minutes: number };
export type Body = {
  weight?: number;
  waist?: number;
  chest?: number;
  hips?: number;
};
export type Rest = { bed: number; wake: number; quality: number };
export type WellnessLog = {
  sleep?: Rest;
  body?: Body;
  stress?: number;
  meals: Meal[];
  workouts: Workout[];
  sessions: Practice[];
  manual?: Record<number, number>;
};
export const fresh = (): WellnessLog => ({
  meals: [],
  workouts: [],
  sessions: [],
});
export const lengthOfSleep = (s: Rest) => (s.wake - s.bed + 1440) % 1440;
export const duration = (n: number) =>
  n >= 60
    ? Math.floor(n / 60) + "h" + (n % 60 ? " " + (n % 60) + "m" : "")
    : n + "m";
export const totalTime = (items: { minutes: number }[]) =>
  items.reduce((n, w) => n + w.minutes, 0);
export const minutesFor = (log: WellnessLog, id: number) =>
  id === 2 ? totalTime(log.workouts) : id === 3 ? totalTime(log.sessions) : 0;
// Keep manual garden minutes separate so removing a long workout restores the original tally.
export function progress(
  day: Day,
  log: WellnessLog,
  db: Workspace,
): Partial<Day> {
  const manual = { ...log.manual },
    values = { ...day.values };
  for (const id of [2, 3]) {
    const h = db.habits.find((h) => h.id === id);
    if (!h) continue;
    manual[id] ??= day.values[id] ?? 0;
    values[id] = Math.min(h.target, manual[id] + minutesFor(log, id));
  }
  return { wellbeing: { ...log, manual }, values };
}
export function changeHabit(
  day: Day,
  id: number,
  target: number,
  delta: number,
): Partial<Day> {
  const clamp = (n: number) => Math.max(0, Math.min(n, target)),
    log = day.wellbeing;
  if (log && (id === 2 || id === 3)) {
    const manual = {
      ...log.manual,
      [id]: clamp((log.manual?.[id] ?? day.values[id] ?? 0) + delta),
    };
    return {
      wellbeing: { ...log, manual },
      values: { ...day.values, [id]: clamp(manual[id] + minutesFor(log, id)) },
    };
  }
  return {
    values: { ...day.values, [id]: clamp((day.values[id] ?? 0) + delta) },
  };
}
export function rowsFor(db: Workspace, date: string) {
  return weekDates(date).map((d) => {
    const day = db.days[d] ?? empty(),
      w = day.wellbeing ?? fresh();
    return {
      date: d,
      sleep: w.sleep ? lengthOfSleep(w.sleep) : undefined,
      quality: w.sleep?.quality,
      water: day.values[0],
      movement: Math.max(
        day.values[2] ?? 0,
        minutesFor(w, 2) + (w.manual?.[2] ?? 0),
      ),
      mind: Math.max(
        day.values[3] ?? 0,
        minutesFor(w, 3) + (w.manual?.[3] ?? 0),
      ),
      meals: w.meals.length,
      kcal: w.meals.some((m) => m.kcal !== undefined)
        ? w.meals.reduce((s, m) => s + (m.kcal ?? 0), 0)
        : undefined,
      protein: w.meals.some((m) => m.protein !== undefined)
        ? w.meals.reduce((s, m) => s + (m.protein ?? 0), 0)
        : undefined,
      workouts: w.workouts.length,
      mood: day.mood,
      stress: w.stress,
      ...w.body,
    };
  });
}
export function average(values: (number | undefined)[]) {
  const valid = values.filter((n): n is number => n !== undefined);
  return valid.length
    ? Math.round((valid.reduce((a, b) => a + b, 0) * 10) / valid.length) / 10
    : undefined;
}
export function weeklyCSV(db: Workspace, date: string) {
  const rows = rowsFor(db, date);
  return [
    [
      "Date",
      "Sleep min",
      "Quality /5",
      "Water glasses",
      "Movement min",
      "Mindfulness min",
      "Meals",
      "Logged kcal",
      "Protein g",
      "Workouts",
      "Mood",
      "Stress /5",
      "Weight kg",
      "Waist cm",
      "Chest cm",
      "Hips cm",
    ],
    ...rows.map((r) => [
      r.date,
      r.sleep,
      r.quality,
      r.water,
      r.movement,
      r.mind,
      r.meals,
      r.kcal,
      r.protein,
      r.workouts,
      r.mood,
      r.stress,
      r.weight,
      r.waist,
      r.chest,
      r.hips,
    ]),
  ]
    .map((r) => r.join(","))
    .join("\r\n");
}
// Nearest neighbors use only previous logged days and normalized habit progress.
// Leave the suggested habit out of the distance calculation.
export function recommend(db: Workspace, date: string) {
  const ids = [0, 2, 3],
    day = db.days[date] ?? empty();
  const target = (id: number) =>
    db.habits.find((h) => h.id === id)?.target ?? 1;
  const ratio = (d: Day, id: number) => (d.values[id] ?? 0) / target(id);
  const previous = Object.keys(db.days)
    .filter(
      (d) => d < date && ids.some((i) => db.days[d].values[i] !== undefined),
    )
    .sort()
    .slice(-60);
  const ranked = ids
    .filter((i) => ratio(day, i) < 1)
    .map((i) => {
      const distance = (d: string) =>
        ids.reduce(
          (s, j) =>
            s + (j === i ? 0 : (ratio(day, j) - ratio(db.days[d], j)) ** 2),
          0,
        ) +
        (new Date(d + "T12:00").getDay() === new Date(date + "T12:00").getDay()
          ? 0
          : 0.1);
      const nearby = previous
        .slice()
        .sort((a, b) => distance(a) - distance(b))
        .slice(0, 5);
      const hits = nearby.filter((d) => ratio(db.days[d], i) >= 1).length;
      return {
        i,
        hits,
        count: nearby.length,
        score: (hits + 1) / (nearby.length + 2) + ratio(day, i) * 0.25,
      };
    })
    .sort((a, b) => b.score - a.score);
  if (!ranked.length)
    return "All three garden goals are complete. Take a moment to reflect on what worked.";
  const { i, hits, count } = ranked[0];
  const prompt =
    i === 0
      ? "Check whether you’ve logged your latest glass of water."
      : i === 2
        ? "Consider a short movement break if it feels comfortable."
        : "Try a minute of quiet reflection in the Mind studio.";
  const label = i === 0 ? "Water" : i === 2 ? "Movement" : "Mindfulness";
  return (
    (count >= 3
      ? label +
        " reached its goal on " +
        hits +
        " of " +
        count +
        " similar logged days. "
      : label + " is still open. ") + prompt
  );
}
