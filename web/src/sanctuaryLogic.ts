export type Keepsakes = { lanterns?: number; decor?: number; drops?: number[]; specimen?: number };
export type CollectionProps = {
  xp: number;
  best: number;
  sessions: number;
  saved?: Keepsakes;
  save: (next: Keepsakes) => void;
};
export function collection(xp: number, best: number, sessions: number) {
  return [
    { name: "Dawn lotus", goal: "Welcome gift", open: true, hue: 0 },
    { name: "Amber star", goal: "100 XP", open: xp >= 100, hue: 38 },
    {
      name: "Iris mist",
      goal: "3-day habit streak",
      open: best >= 3,
      hue: 265,
    },
    {
      name: "Jade lily",
      goal: "Finish a focus session",
      open: sessions >= 1,
      hue: 145,
    },
    { name: "Moon orchid", goal: "300 XP", open: xp >= 300, hue: 196 },
  ];
}
export function hydrate(
  saved: Keepsakes | undefined,
  index: number,
  available: boolean,
) {
  if (!available || index < 0 || index >= 5 || !Number.isInteger(index))
    return saved;
  const drops = Array.from({ length: 5 }, (_, i) =>
    Math.min(3, Math.max(0, Math.trunc(saved?.drops?.[i] || 0))),
  );
  drops[index] = Math.min(3, drops[index] + 1);
  return { ...saved, drops, specimen: index };
}
export function sunlight(hour: number) {
  return hour < 5 || hour >= 19
    ? "Night"
    : hour < 8 || hour >= 17
      ? "Golden hour"
      : "Day";
}
