export const qualities = ["Auto", "Eco", "Balanced", "High"] as const;
export type Quality = (typeof qualities)[number];
export function profile(
  q: Quality,
  width: number,
  cores: number,
  memory?: number,
) {
  if (q !== "Auto") return q;
  return width < 600 || cores <= 4 || (memory !== undefined && memory < 4)
    ? "Eco"
    : "Balanced";
}
export function frameScale(w: number, h: number, ratio: number, high: boolean) {
  return Math.min(
    ratio,
    high ? 1.6 : 1,
    Math.sqrt((high ? 2100000 : 950000) / Math.max(1, w * h)),
  );
}

// Ignore startup and the first frame after a hidden tab resumes.
export function slowFrames(count: number, elapsed: number) {
  return Number.isFinite(elapsed) && elapsed > 110 ? count + 1 : 0;
}
