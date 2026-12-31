export function feedingSpot(x: number, y: number) {
  const safe = (n: number) => Number.isFinite(n) ? Math.max(15, Math.min(85, n)) : 50;
  return { x: safe(x), y: safe(y) };
}

export function visitor(xp: number, streak: number) {
  return xp >= 100 || streak >= 3;
}

export function gardenAngle(step: number) {
  return Math.max(-3, Math.min(3, step)) * 0.092;
}
