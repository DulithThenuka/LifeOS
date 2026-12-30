export const seasons = ["Spring", "Summer", "Autumn", "Winter"] as const;
export type Season = typeof seasons[number];
export const skies = ["Golden hour", "Day", "Night", "Rain"] as const;
export type Sky = typeof skies[number];

export function worldAt(xp: number) {
  const level = 1 + Math.floor(Math.max(0, xp) / 100);
  return {
    level,
    lanterns: level >= 2,
    lilies: level >= 3,
    orchard: level >= 4,
    next: ["", "Lantern path", "Water lilies", "Flowering orchard"][level],
  };
}
export function beds(count: number, selected: number) {
  const index = Math.max(0, Math.min(selected, count - 1));
  const start = index - index % 4;
  return { index, start, page: start / 4 + 1, pages: Math.ceil(count / 4) };
}
