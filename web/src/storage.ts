import { initial, type Workspace } from "./planner";
type Snapshot = {
  identityVersion?:number;
  owner: string;
  username: string;
  revision: number;
  state: Workspace | null;
};
export async function load(): Promise<Snapshot> {
  const r = await fetch("/api/workspace", { cache: "no-store" });
  if (r.status === 401) throw Error("login");
  if (!r.ok) throw Error("Database unavailable");
  return r.json();
}
export function persistence(snapshot: Snapshot, report: (msg: string) => void) {
  let revision = snapshot.revision;
  let pending: Workspace | undefined,
    active = false,
    paused = false;
  window.addEventListener("beforeunload", (e) => {
    if (active || pending) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  async function flush() {
    if (active || paused) return;
    active = true;
    while (pending) {
      const state: Workspace = pending;
      pending = undefined;
      try {
        const r = await fetch("/api/workspace", {
          method: "PUT",
          headers: {
            "X-LifeOS": "3",
            "X-Workspace": snapshot.owner,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ state, revision }),
        });
        if (!r.ok) throw Error(String(r.status));
        revision = (await r.json()).revision;
      } catch (e) {
        pending ??= state;
        paused = true;
        report(
          String(e) === "Error: 409"
            ? "Conflict · newer data exists"
            : "Save failed · check the API",
        );
        break;
      }
    }
    active = false;
    if (!paused) report("Saved to PostgreSQL");
  }
  return {
    revision: () => revision,
    initial: snapshot.state ?? {
      ...initial(),
      name: snapshot.username.slice(0, 24),
    },
    write(state: Workspace) {
      pending = state;
      if (!paused) {
        report("Saving…");
        void flush();
      }
    },
    retry() {
      paused = false;
      void flush();
    },
  };
}
