export const scenes = [
  "Village",
  "Camp",
  "Lotus",
  "Lanterns",
  "Classic",
] as const;
export type View = (typeof scenes)[number];
export function viewOf(s?: string): View {
  return scenes.find((v) => v === s) ?? "Village";
}
// Map the upper half of the moon dial to 15-minute increments.
export function restMinutes(x: number, y: number) {
  const angle = Math.atan2(Math.min(y, -0.0001), x);
  return Math.max(
    15,
    Math.min(720, Math.round(((angle + Math.PI) * 48) / Math.PI) * 15),
  );
}

export const atmospheres = [
  "Scene default",
  "Clear",
  "Snow",
  "Rain",
  "Aurora",
] as const;
export type Atmosphere = (typeof atmospheres)[number];
export function effectFor(view: View, sky: string, choice: Atmosphere) {
  if (choice === "Aurora" && sky !== "Night" && sky !== "Dusk") return "Clear";
  if (choice === "Scene default") return view === "Village" ? "Snow" : "Sparks";
  return choice;
}
