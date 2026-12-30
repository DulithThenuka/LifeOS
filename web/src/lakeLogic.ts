export const seasons = ["Spring", "Summer", "Autumn", "Winter"] as const;
export const hours = ["Dawn", "Day", "Sunset", "Night"] as const;
export type Season = (typeof seasons)[number];
export type Light = (typeof hours)[number];
export function lakeLight(sky: string): Light {
  return sky === "Morning"
    ? "Dawn"
    : sky === "Dusk"
      ? "Sunset"
      : sky === "Night"
        ? "Night"
        : "Day";
}
export function detail(
  width: number,
  height: number,
  dpr: number,
  mode: string,
) {
  const eco =
    mode === "Eco" ||
    (mode === "Auto" && (width < 700 || width * height * dpr * dpr > 3000000));
  return {
    fps: eco ? 15 : 30,
    scale: Math.min(
      dpr,
      eco ? 1 : 2,
      Math.sqrt((eco ? 950000 : 2800000) / Math.max(1, width * height)),
    ),
  };
}
export function forestCount(values: number[], goals: number[]) {
  return goals.reduce((n, g, i) => n + (g > 0 && values[i] >= g ? 1 : 0), 0);
}
