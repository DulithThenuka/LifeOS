import type { SyncStore } from "./storage";
import "./sync.css";

function download(data: unknown, area: string) {
  const a = document.createElement("a");
  a.download = "LifeOS-" + area + "-pending-" + Date.now() + ".json";
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
export function Sync({
  store,
  details,
}: {
  store: SyncStore;
  details: boolean;
}) {
  const connection = store.connection(),
    offline = connection === "Offline";
  const channels = [store.workspace, store.ledger()];
  return (
    <>
      {details && (
        <article className="syncOverview">
          <div>
            <small>DEVICE SYNC</small>
            <h2>
              <span className="syncDot" data-live={connection === "Live"} />
              {connection}
            </h2>
            <p>
              {store.last()
                ? "Last contact at " + store.last()
                : "Waiting for the server"}{" "}
              · {store.errors()} server errors since restart
            </p>
          </div>
          <button className="soft" onClick={store.retry}>
            Sync now
          </button>
          <div className="syncStats">
            {channels.map((c, i) => (
              <div key={i}>
                <b>{i ? "Finance" : "Workspace"}</b>
                <p>
                  {c ? "Revision " + c.revision() : "Open Finance to load"}{" "}
                  {c?.dirty() ? "· Pending" : ""}
                </p>
              </div>
            ))}
          </div>
          <small>
            Changes sync between devices signed in to this server. While
            offline, keep this tab open. Reconnect before closing or signing
            out.
          </small>
        </article>
      )}
      {offline && !store.pending() && (
        <article className="syncAlert" role="status">
          Offline · Keep this tab open to sync when you reconnect.
        </article>
      )}
      {channels.map((c, i) => {
        if (!c) return null;
        const issue = c.conflict(),
          area = i ? "Finance" : "Workspace";
        if (c.message() === "New changes · finish editing")
          return (
            <article className="syncAlert" key={area}>
              New {area.toLowerCase()} data · Finish editing to refresh.{" "}
              <button onClick={store.retry}>Refresh</button>
            </article>
          );
        if (!c.dirty() || (!issue && c.message() === "Saving…" && !offline))
          return null;
        return (
          <article key={area} className="syncAlert" role="alert">
            <strong>
              {area} · {issue ? "Choose which changes to keep" : c.message()}
            </strong>
            <p>
              {issue
                ? "Both devices edited " +
                  issue.fields.slice(0, 4).join(", ") +
                  ". " +
                  (i
                    ? "Choose one complete ledger."
                    : "Unrelated edits are preserved.")
                : "Keep this tab open. " +
                  (c.cached()
                    ? "Pending edits are stored temporarily in this tab."
                    : "Only held in memory. Export before leaving.")}
            </p>
            <div>
              <button
                className="soft"
                onClick={() => download(c.state(), area)}
              >
                Export my edits
              </button>
              {issue ? (
                <>
                  <button onClick={() => download(issue.server, area)}>
                    Export server copy
                  </button>
                  <button
                    onClick={() => {
                      if (
                        confirm(
                          "Keep the server version of conflicting changes?",
                        )
                      )
                        c.resolve(true);
                    }}
                  >
                    Use server changes
                  </button>
                  <button
                    className="primary"
                    onClick={() => {
                      if (
                        confirm(
                          "Replace conflicting server changes with this device’s version?",
                        )
                      )
                        c.resolve(false);
                    }}
                  >
                    Keep my changes
                  </button>
                </>
              ) : (
                <button onClick={store.retry}>Retry</button>
              )}
            </div>
          </article>
        );
      })}
    </>
  );
}
