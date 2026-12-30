/// <reference types="vite/client" />
import { ProfileGuide } from "./Identity";
import { useState, useEffect, useRef } from "react";
import type { Workspace } from "./planner";
import { accents, validPrefs } from "./shellLogic";
import { Portrait, type Shared } from "./Shell";
import { blankLedger } from "./ledger";

type Install = Event & { prompt: () => Promise<void> };
let install: Install | undefined;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  install = e as Install;
  window.dispatchEvent(new Event("life-install"));
});
window.addEventListener("appinstalled", () => {
  install = undefined;
  window.dispatchEvent(new Event("life-install"));
});
if (!import.meta.env.DEV && "serviceWorker" in navigator)
  window.addEventListener("load", () =>
    navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .catch(() => console.warn("Offline shell unavailable")),
  );

function download(name: string, data: unknown) {
  const a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function check(x: Workspace) {
  return (
    x?.version === 2 &&
    typeof x.name === "string" &&
    typeof x.days === "object" &&
    x.days &&
    !Array.isArray(x.days) &&
    Array.isArray(x.habits) &&
    Array.isArray(x.labels) &&
    (!x.preferences || validPrefs(x.preferences)) &&
    (!x.hiddenWidgets || Array.isArray(x.hiddenWidgets)) &&
    (!x.focus || Array.isArray(x.focus.history)) &&
    (!x.brain ||
      (Array.isArray(x.brain.notes) && Array.isArray(x.brain.cards))) &&
    Object.values(x.days).every(
      (d) => Array.isArray(d.tasks) && typeof d.values === "object",
    )
  );
}
type Props = Shared & {
  revision: () => number;
  pending: () => boolean;
  status: string;
  username: string;
  account: () => void;
  patch: (x: Partial<Workspace>) => void;
};
export function Settings({
  db,
  owner,
  status,
  username,
  account,
  today,
  pref,
  patch,
  jump,
  revision,
  pending,
}: Props) {
  const p = db.preferences ?? {};
  const [ready, update] = useState(!!install),
    [msg, say] = useState(""),
    [busy, lock] = useState(false);
  const latest = useRef({ db, status });
  latest.current = { db, status };
  useEffect(() => {
    function sync() {
      update(!!install);
    }
    window.addEventListener("life-install", sync);
    return () => window.removeEventListener("life-install", sync);
  }, []);
  const headers = {
    "X-LifeOS": "3",
    "X-Workspace": owner,
    "Content-Type": "application/json",
  };
  async function transfer(finance: boolean, file?: File) {
    if (pending()) return say("Sync pending edits before transferring data.");
    const path = finance ? "/api/finance" : "/api/workspace";
    const name = finance ? "finance" : "workspace";
    lock(true);
    say("");
    try {
      const base = revision();
      const r = await fetch(path, { headers, cache: "no-store" });
      if (!r.ok) throw Error("Could not read your account. Reload and retry.");
      const data = await r.json();
      if (!finance && (data.owner !== owner || base !== data.revision))
        throw Error("Workspace changed. Reload first.");
      const previous = finance ? (data.state ?? blankLedger()) : db;
      if (!finance && db.focus?.active)
        throw Error("Finish or reset the active timer first.");
      if (!file) {
        download("LifeOS-" + name + "-" + today + ".json", previous);
        say("Backup prepared. Keep this private file safe.");
        return;
      }
      if (file.size > 20000000) throw Error("File is too large.");
      const value = JSON.parse(await file.text());
      if (
        finance
          ? !Array.isArray(value?.wallets) || !Array.isArray(value?.entries)
          : !check(value)
      )
        throw Error("Choose a valid Life OS " + name + " export.");
      if (!finance && value.focus?.active)
        throw Error(
          "Finish or reset active timers before backing up and restoring.",
        );
      const body = JSON.stringify({ revision: data.revision, state: value });
      if (new Blob([body]).size > 5000000)
        throw Error("This backup exceeds the server size limit.");
      if (
        !confirm(
          "Replace the " +
            name +
            " of " +
            username +
            " with " +
            file.name +
            "? A copy of your current data will download first. Only restore trusted exports.",
        )
      )
        return;
      if (
        !finance &&
        (latest.current.db !== db ||
          revision() !== base ||
          latest.current.status === "Saving…")
      )
        throw Error("Workspace changed. Retry when it finishes saving.");
      if (pending()) throw Error("Sync pending edits first.");
      download("LifeOS-before-" + name + "-" + Date.now() + ".json", previous);
      const save = await fetch(path, {
        headers,
        method: "PUT",
        body,
      });
      if (!save.ok)
        throw Error(
          save.status === 409
            ? "Another edit was saved. Reload before retrying."
            : "Restore rejected. Check your file and account.",
        );
      location.reload();
    } catch (e) {
      say(
        e instanceof SyntaxError
          ? "Invalid JSON file."
          : e instanceof Error
            ? e.message
            : "Transfer failed.",
      );
    } finally {
      lock(false);
    }
  }
  async function photo(file: File) {
    try {
      if (
        file.size > 5000000 ||
        !["image/png", "image/webp", "image/jpeg"].includes(file.type)
      )
        throw Error();
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 160;
      const size = Math.min(bitmap.width, bitmap.height);
      canvas
        .getContext("2d")!
        .drawImage(
          bitmap,
          (bitmap.width - size) / 2,
          (bitmap.height - size) / 2,
          size,
          size,
          0,
          0,
          160,
          160,
        );
      bitmap.close();
      if (latest.current.db !== db)
        return alert("Workspace changed. Select your photo again.");
      pref({ photo: canvas.toDataURL("image/jpeg", 0.85) });
    } catch {
      alert("Choose a PNG, JPEG or WebP up to 5 MB.");
    }
  }
  const toggle = (label: string, on: boolean, fn: () => void) => (
    <label className="osCheck">
      <input type="checkbox" checked={on} onChange={fn} />
      {label}
    </label>
  );
  return (
    <div className="osSettings">
      <ProfileGuide db={db} patch={patch} pref={pref} />
      <button
        className="soft"
        onClick={() => jump({ page: "Security", name: "Security" })}
      >
        Open security center
      </button>
      <article>
        <div className="row">
          <h2>Profile</h2>
          <Portrait db={db} />
        </div>
        <label>
          Profile picture
          <input
            type="file"
            accept="image/png,image/webp,image/jpeg"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void photo(f);
              e.target.value = "";
            }}
          />
        </label>
        {p.photo && (
          <button onClick={() => pref({ photo: undefined })}>
            Remove picture
          </button>
        )}
        <label>
          Display name
          <input
            value={db.name}
            maxLength={24}
            onChange={(e) => patch({ name: e.target.value })}
          />
        </label>
        <label>
          About me
          <input
            value={p.bio ?? ""}
            maxLength={140}
            onChange={(e) => pref({ bio: e.target.value })}
          />
        </label>
        <small>{status}</small>
      </article>
      <article>
        <h2>Appearance</h2>
        <p>Choose your accent</p>
        <div className="osSwatches">
          {(Object.keys(accents) as (keyof typeof accents)[]).map((k) => (
            <button
              key={k}
              className={(p.accent ?? "Bloom") === k ? "active" : ""}
              onClick={() => pref({ accent: k })}
            >
              <i style={{ background: accents[k][db.dark ? 1 : 0] }} />
              {k}
            </button>
          ))}
        </div>
        {toggle("Dark mode", db.dark, () => patch({ dark: !db.dark }))}
        {toggle("Reduce motion", !!p.reduce, () => pref({ reduce: !p.reduce }))}
        {toggle("Compact sidebar", !!p.collapsed, () =>
          pref({ collapsed: !p.collapsed }),
        )}
        <label>
          Assistant language and date format
          <select
            value={p.language ?? "en"}
            onChange={(e) =>
              pref({ language: e.target.value === "si" ? "si" : "en" })
            }
          >
            <option value="en">English</option>
            <option value="si">සිංහල · Sinhala</option>
          </select>
        </label>
      </article>
      <article>
        <h2>Notifications & privacy</h2>
        {toggle("Show unread reminder dot", !p.quiet, () =>
          pref({ quiet: !p.quiet }),
        )}
        {toggle("Hide balances and note titles on Today", !!p.private, () =>
          pref({ private: !p.private }),
        )}
        <p>
          Reminders stay inside Life OS. City weather and AI priorities only run
          when requested.
        </p>
        <button
          className="soft"
          onClick={() =>
            jump({ page: "Copilot", id: "settings", name: "Copilot" })
          }
        >
          Configure Copilot & Groq
        </button>
      </article>
      <article>
        <h2>Account & installation</h2>
        <p>
          Signed in as <b>{username}</b>
        </p>
        <button className="soft" onClick={account}>
          Manage account & sign out
        </button>
        {ready ? (
          <button
            className="primary"
            onClick={async () => {
              const prompt = install;
              install = undefined;
              update(false);
              await prompt?.prompt();
            }}
          >
            Install Life OS
          </button>
        ) : (
          <p>
            Use Install app or Add to Home Screen in a supported browser. A
            secure origin is required.
          </p>
        )}
        <small>
          The offline shell has no private records. Connect to the running Life
          OS server for your workspace.
        </small>
      </article>
      <article className="osData">
        <h2>Backup & restore</h2>
        <p>
          Unencrypted JSON includes personal information. Back up the workspace
          and finance separately. Passwords and saved API keys are excluded.
          Finish active timers first.
        </p>
        {[false, true].map((finance) => (
          <div key={String(finance)} className="row">
            <button
              className="soft"
              disabled={busy || status === "Saving…"}
              onClick={() => transfer(finance)}
            >
              Download {finance ? "finance" : "workspace"}
            </button>
            <label>
              Restore {finance ? "finance" : "workspace"}
              <input
                disabled={
                  busy ||
                  !["Saved to PostgreSQL", "PostgreSQL connected"].includes(
                    status,
                  )
                }
                type="file"
                accept=".json"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void transfer(finance, f);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
        ))}
        <p role="status">{msg}</p>
      </article>
      {busy && <div className="osBusy">Checking your data…</div>}
    </div>
  );
}
