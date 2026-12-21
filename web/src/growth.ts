import { focusXP } from "./focusLogic.ts";
import { studyXP } from "./knowledge.ts";
import { goalXP } from "./goalLogic.ts";
import type { Workspace } from "./planner";
export const periods = ["Morning", "Afternoon", "Dusk", "Night"];
export const skyAt = (h: number) =>
  h < 5 || h >= 20
    ? "Night"
    : h < 12
      ? "Morning"
      : h < 17
        ? "Afternoon"
        : "Dusk";
const stages = [
  "Seedling",
  "Sapling",
  "Blossom",
  "Grove",
  "Orchard",
  "Woodland",
  "Forest",
];
const ordinal = (d: string) => Date.parse(d + "T00:00:00Z") / 86400000;
export function growth(db: Workspace, today: string) {
  const dates = Object.keys(db.days)
    .filter((d) => d <= today)
    .sort();
  const streaks: Record<number, number> = {};
  let best = 0,
    count = 0;
  for (const h of db.habits) {
    let last = -1e6,
      run = 0;
    for (const d of dates) {
      if ((db.days[d].values[h.id] ?? 0) < h.target) continue;
      const day = ordinal(d);
      run = last === day - 1 ? run + 1 : 1;
      last = day;
      best = Math.max(best, run);
      count++;
    }
    streaks[h.id] = last >= ordinal(today) - 1 ? run : 0;
  }
  const full = dates.filter(
    (d) =>
      db.habits.filter((h) => db.days[d].values[h.id] >= h.target).length >= 4,
  ).length;
  const notes = dates.filter((d) => db.days[d].note.trim()).length;
  const tasks = dates.reduce(
    (s, d) => s + db.days[d].tasks.filter((t) => t.done).length,
    0,
  );
  const xp =
      count * 25 +
      goalXP(db, today) +
      studyXP(db.brain, today) +
      focusXP(db.focus, today),
    level = 1 + Math.floor(xp / 100);
  const badges = [
    ["First bloom", "Complete one habit", count, 1],
    ["In harmony", "Bloom four habits in one day", full, 1],
    ["Steady roots", "Reach a three-day streak", best, 3],
    ["Seven suns", "Reach a seven-day streak", best, 7],
    ["In focus", "Finish five tasks", tasks, 5],
    ["Storyteller", "Write on three days", notes, 3],
    ["Growing grove", "Reach level four", level, 4],
    ["Forest keeper", "Reach level seven", level, 7],
  ] as const;
  return {
    xp,
    count,
    level,
    stage: stages[Math.min(level - 1, 6)],
    streaks,
    best,
    badges,
    earned: badges.filter((b) => b[2] >= b[3]).length,
  };
}
