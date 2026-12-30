import type { Habit } from "./planner";
export const species = [
  "Blue lotus",
  "Lavender",
  "Pink cosmos",
  "Sunflower",
] as const;
export type Species = (typeof species)[number];
export const phases = [
  "Seed",
  "Sprout",
  "Bud",
  "Bloom",
  "Glowing bloom",
] as const;
export function plantFor(h: Pick<Habit, "ic" | "species" | "id">): Species {
  if (h.species && species.includes(h.species)) return h.species;
  switch (h.ic) {
    case "water":
      return species[0];
    case "Journal":
      return species[1];
    case "move":
      return species[2];
    case "mind":
      return species[3];
    default:
      return species[Math.abs(Math.trunc(h.id)) % 4] ?? species[0];
  }
}
export function phaseOf(r: number) {
  return r >= 1 ? 4 : r >= 0.75 ? 3 : r >= 0.4 ? 2 : r > 0 ? 1 : 0;
}
export function gardenSummary(habits: Habit[], values: Record<number, number>) {
  const complete = habits.filter(
    (h) => h.target > 0 && (values[h.id] ?? 0) >= h.target,
  ).length;
  return {
    complete,
    total: habits.length,
    percent: habits.length ? Math.round((100 * complete) / habits.length) : 0,
  };
}
