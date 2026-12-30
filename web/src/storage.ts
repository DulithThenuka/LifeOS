import { initial, type Workspace } from "./planner";
type Snapshot = {
  identityVersion?: number;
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
import { blankLedger, type Ledger } from "./ledger";
import { same, reconcile } from "./reconcile";
import {
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
} from "@microsoft/signalr";

type Area = "workspace" | "finance";
type RecordState<T> = { revision: number; state: T };
function channel<T>(
  owner: string,
  area: Area,
  seed: RecordState<T>,
  notify: (state: T, message: string) => void,
) {
  const key = "lifeos.queue.15:" + owner + ":" + area;
  const headers = {
    "X-LifeOS": "3",
    "X-Workspace": owner,
    "Content-Type": "application/json",
  };
  const url = "/api/" + area;
  let base = seed,
    value = seed.state,
    dirty = false,
    busy = false,
    requested = false,
    blocked = false;
  let remote: RecordState<T> | undefined,
    fields: string[] = [],
    cached = true;
  let message =
    area === "workspace" ? "PostgreSQL connected" : "Finance synced";
  const saved = area === "workspace" ? "Saved to PostgreSQL" : "Finance saved";
  const emit = (msg: string) => {
    message = msg;
    notify(value, msg);
  };
  function persist() {
    try {
      if (dirty) sessionStorage.setItem(key, JSON.stringify({ base, value }));
      else sessionStorage.removeItem(key);
      cached = true;
    } catch {
      cached = false;
      try {
        sessionStorage.removeItem(key);
      } catch {}
    }
  }
  try {
    const text = sessionStorage.getItem(key);
    if (text) {
      const draft = JSON.parse(text);
      if (
        draft.value &&
        draft.base?.state &&
        Number.isSafeInteger(draft.base.revision)
      ) {
        base = draft.base;
        value = draft.value;
        dirty = true;
        requested = true;
      }
    }
  } catch {
    cached = false;
  }
  function resolve(preferRemote: boolean) {
    if (!remote) return;
    value = reconcile(
      base.state,
      value,
      remote.state,
      area === "finance",
      preferRemote,
    ).state;
    base = remote;
    remote = undefined;
    fields = [];
    dirty = !same(value, base.state);
    persist();
    emit(dirty ? "Saving…" : saved);
    void run();
  }
  async function run() {
    if (busy || remote || blocked) return;
    busy = true;
    try {
      let conflicts = 0;
      while (dirty || requested) {
        if (requested) {
          requested = false;
          const response = await fetch(url, {
            headers,
            cache: "no-store",
            signal: AbortSignal.timeout(15000),
          });
          if (!response.ok) throw Error(String(response.status));
          const latest = await response.json();
          if (area === "workspace" && latest.owner !== owner)
            throw Error("401");
          if (latest.revision < base.revision)
            throw Error("Older server revision");
          if (latest.revision !== base.revision) {
            if (!latest.state) throw Error("Empty revision");
            if (
              !dirty &&
              (document.querySelector(
                'dialog[open], [role="dialog"], .osDialog',
              ) ||
                document.activeElement?.matches(
                  "input,textarea,[contenteditable=true]",
                ))
            ) {
              emit("New changes · finish editing");
              return;
            }
            const result = reconcile(
              base.state,
              value,
              latest.state,
              area === "finance",
            );
            if (result.conflicts.length) {
              remote = latest;
              fields = result.conflicts;
              emit("Conflict · review changes");
              return;
            }
            base = latest;
            value = result.state;
            dirty = !same(value, latest.state);
            persist();
            emit(dirty ? "Saving…" : saved);
          }
        }
        if (!dirty) continue;
        const sent = value;
        emit("Saving…");
        const response = await fetch(url, {
          method: "PUT",
          headers,
          signal: AbortSignal.timeout(20000),
          body: JSON.stringify({ revision: base.revision, state: sent }),
        });
        if (response.status === 409 && conflicts++ < 3) {
          requested = true;
          continue;
        }
        if (!response.ok) throw Error(String(response.status));
        base = { revision: (await response.json()).revision, state: sent };
        dirty = sent !== value;
        persist();
        emit(dirty ? "Saving…" : saved);
      }
    } catch (e) {
      requested = true;
      if (dirty) {
        const code = (e as Error).message;
        blocked = ["400", "413", "401", "403"].includes(code);
        emit(
          blocked
            ? code === "401" || code === "403"
              ? "Sign in again to sync"
              : "Server rejected update · export your edits"
            : "Waiting to reconnect",
        );
      }
    } finally {
      busy = false;
    }
  }
  return {
    state: () => value,
    revision: () => base.revision,
    message: () => message,
    dirty: () => dirty,
    cached: () => cached,
    conflict: () =>
      remote ? { fields, local: value, server: remote.state } : null,
    resolve,
    write(next: T) {
      value = next;
      dirty = true;
      blocked = false;
      persist();
      if (remote) {
        emit("Conflict · review changes");
        return;
      }
      emit("Saving…");
      void run();
    },
    refresh(revision?: number) {
      if (revision === undefined || revision > base.revision) requested = true;
      void run();
    },
    retry() {
      blocked = false;
      requested = true;
      void run();
    },
    discard() {
      dirty = false;
      persist();
    },
  };
}
export function persistence(snapshot: Snapshot, report: (msg: string) => void) {
  const owner = snapshot.owner;
  const listeners = new Set<() => void>();
  const update = () => listeners.forEach((f) => f());
  const initialState = snapshot.state ?? {
    ...initial(),
    name: snapshot.username.slice(0, 24),
  };
  const workspace = channel(
    owner,
    "workspace",
    { revision: snapshot.revision, state: initialState },
    (_, msg) => {
      report(msg);
      update();
    },
  );
  let ledger: ReturnType<typeof channel<Ledger>> | undefined;
  let loading = false,
    financeError = "",
    connection = "Connecting",
    last = "",
    errors = 0;
  const ledgerKey = "lifeos.queue.15:" + owner + ":finance";
  const headers = { "X-LifeOS": "3", "X-Workspace": owner };
  async function openFinance() {
    if (loading || ledger) return;
    loading = true;
    try {
      const r = await fetch("/api/finance", {
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok) throw Error();
      const data = await r.json();
      ledger = channel<Ledger>(
        owner,
        "finance",
        { revision: data.revision, state: data.state ?? blankLedger() },
        update,
      );
      financeError = "";
      ledger.refresh(data.revision);
    } catch {
      financeError = "Finance unavailable. Reconnect to load.";
    } finally {
      loading = false;
      update();
    }
  }
  function start() {
    if (snapshot.identityVersion !== 15) return () => {};
    let stopped = false,
      checking = false,
      again = false;
    const hub = new HubConnectionBuilder()
      .withUrl("/api/changes", { headers })
      .configureLogging(LogLevel.None)
      .withAutomaticReconnect([0, 2000, 8000, 15000])
      .build();
    async function check() {
      if (stopped) return;
      if (checking) {
        again = true;
        return;
      }
      checking = true;
      try {
        const r = await fetch("/api/sync", {
          headers,
          cache: "no-store",
          signal: AbortSignal.timeout(12000),
        });
        if (!r.ok) throw Error();
        const v = await r.json();
        if (stopped) return;
        connection =
          hub.state === HubConnectionState.Connected ? "Live" : "Periodic";
        errors = v.errors;
        last = new Date().toLocaleTimeString();
        workspace.refresh(v.workspace);
        if (ledger) ledger.refresh(v.finance);
        else if (financeError) void openFinance();
        window.dispatchEvent(
          new CustomEvent("lifeos-finance", { detail: v.finance }),
        );
      } catch {
        connection = "Offline";
      } finally {
        checking = false;
        update();
        if (again) {
          again = false;
          void check();
        }
      }
    }
    function connect() {
      if (stopped) return;
      void check();
      if (hub.state === HubConnectionState.Disconnected)
        void hub
          .start()
          .then(check)
          .catch(() => {});
    }
    hub.on("Changed", check);
    hub.onreconnected(check);
    hub.onreconnecting(() => {
      connection = "Reconnecting";
      update();
    });
    hub.onclose(() => {
      if (!stopped) {
        connection = "Periodic";
        update();
      }
    });
    function offline() {
      connection = "Offline";
      update();
    }
    function warn(e: BeforeUnloadEvent) {
      if (workspace.dirty() || ledger?.dirty()) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    try {
      if (sessionStorage.getItem(ledgerKey)) void openFinance();
    } catch {}
    if (workspace.dirty()) workspace.retry();
    connect();
    const id = setInterval(connect, 30000);
    window.addEventListener("online", connect);
    window.addEventListener("offline", offline);
    window.addEventListener("focus", connect);
    window.addEventListener("beforeunload", warn);
    return () => {
      stopped = true;
      clearInterval(id);
      void hub.stop();
      window.removeEventListener("online", connect);
      window.removeEventListener("offline", offline);
      window.removeEventListener("focus", connect);
      window.removeEventListener("beforeunload", warn);
    };
  }
  return {
    workspace,
    ledger: () => ledger,
    openFinance,
    financeError: () => financeError,
    connection: () => connection,
    last: () => last,
    errors: () => errors,
    initial: workspace.state(),
    write: workspace.write,
    revision: workspace.revision,
    start,
    pending: () => workspace.dirty() || !!ledger?.dirty(),
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    retry() {
      workspace.retry();
      ledger?.retry();
      if (financeError) void openFinance();
    },
  };
}
export type SyncStore = ReturnType<typeof persistence>;
