// Treat lists atomically. In particular a deleted task must not reappear via an array union.
export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (
    !a ||
    !b ||
    typeof a !== "object" ||
    typeof b !== "object" ||
    Array.isArray(a) !== Array.isArray(b)
  )
    return false;
  const x = a as Record<string, unknown>,
    y = b as Record<string, unknown>;
  return (
    Object.keys(x).length === Object.keys(y).length &&
    Object.keys(x).every((k) => Object.hasOwn(y, k) && same(x[k], y[k]))
  );
}
export function reconcile<T>(
  base: T,
  local: T,
  remote: T,
  finance = false,
  preferRemote = false,
) {
  const conflicts: string[] = [];
  function merge(b: any, l: any, r: any, path: string[]): any {
    if (same(l, b)) return r;
    if (same(r, b) || same(l, r)) return l;
    // Keep financially related entries and balances together for explicit review.
    const safe =
      !finance &&
      (!path.length ||
        (path.length === 1 && ["days", "preferences"].includes(path[0])) ||
        (path[0] === "days" && path.length === 2));
    if (
      safe &&
      [b, l, r].every((v) => v && typeof v === "object" && !Array.isArray(v))
    ) {
      const result = Object.create(null);
      for (const k of new Set([
        ...Object.keys(b),
        ...Object.keys(l),
        ...Object.keys(r),
      ])) {
        const read = (v: any) => (Object.hasOwn(v, k) ? v[k] : undefined);
        const value = merge(read(b), read(l), read(r), [...path, k]);
        if (value !== undefined) result[k] = value;
      }
      return result;
    }
    conflicts.push(path.join(" / ") || "Finance ledger");
    return preferRemote ? r : l;
  }
  return { state: merge(base, local, remote, []) as T, conflicts };
}
