import { useEffect, useState, useRef } from "react";
import { type Workspace } from "./planner";
import {
  context,
  divide,
  localReply,
  remember,
  week,
  type Proposal,
  type Turn,
} from "./copilotLogic";
import { useVoice } from "./voice";
import "./copilot.css";

type Props = {
  openSettings?:boolean;
  db: Workspace;
  date: string;
  owner: string;
  patch: (value: Partial<Workspace>) => void;
  select: (date: string) => void;
};
export function Copilot({ openSettings, db, date, owner, patch, select }: Props) {
  const [si, language] = useState(db.preferences?.language==="si"),
    [cloud, enable] = useState(false),
    [panel, settings] = useState(!!openSettings);
  const [keyStatus, status] = useState("checking"),
    [network, connection] = useState(""),
    [keyMessage, notice] = useState("");
  const [busy, wait] = useState(false),
    [saving, lock] = useState(false),
    [input, write] = useState(""),
    [question, pending] = useState("");
  const [draft, review] = useState<Proposal & { base: Workspace["days"] }>();
  const [target, choose] = useState("");
  const secret = useRef<HTMLInputElement>(null),
    feed = useRef<HTMLDivElement>(null);
  const alive = useRef(true),
    request = useRef<AbortController | null>(null);
  const latest = useRef({ db, patch });
  latest.current = { db, patch };
  const history = db.conversation ?? [],
    stats = week(db, date, si);
  const options = (db.days[date]?.tasks ?? []).filter(
    (t) => !t.done && !t.fixed && t.min >= 3,
  );
  const voice = useVoice(si, write);
  const headers = {
    "X-LifeOS": "3",
    "X-Workspace": owner,
    "Content-Type": "application/json",
  };
  useEffect(() => {
    review(undefined);
    choose("");
    write("");
    voice.stop();
    request.current?.abort();
  }, [date]);
  const available = ["server", "personal"].includes(keyStatus);
  async function inspect() {
    try {
      const r = await fetch("/api/copilot/key", { headers, cache: "no-store" });
      if (!r.ok) throw Error();
      status((await r.json()).status);
    } catch {
      status("offline");
      enable(false);
    }
  }
  useEffect(() => {
    alive.current = true;
    void inspect();
    return () => {
      alive.current = false;
      request.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight;
  }, [db.conversation, busy, draft]);
  useEffect(() => {
    if (draft && draft.base !== db.days) review(undefined);
  }, [db.days]);
  async function store(remove: boolean) {
    lock(true);
    notice("");
    try {
      const r = await fetch("/api/copilot/key", {
        method: "PUT",
        headers,
        body: JSON.stringify({
          remove,
          key: remove ? null : secret.current?.value.trim(),
        }),
      });
      if (!r.ok) throw Error();
      enable(false);
      connection("");
      await inspect();
      notice(
        remove
          ? "Personal key removed."
          : "Personal key saved. Enable cloud chat to use it.",
      );
    } catch {
      notice("Could not update key. Check the key and sign-in, then retry.");
    } finally {
      if (secret.current) secret.current.value = "";
      lock(false);
    }
  }
  async function ask(value: string) {
    const q = value.trim();
    if (!q || busy || draft) return;
    voice.stop();
    write("");
    pending(q);
    const result = localReply(db, date, q, si);
    let a = result.text,
      source: Turn["source"] = "Local";
    if (cloud && available && !result.private) {
      wait(true);
      const controller = new AbortController();
      request.current = controller;
      const timer = setTimeout(() => controller.abort(), 16000);
      try {
        const r = await fetch("/api/assistant", {
          method: "POST",
          headers,
          signal: controller.signal,
          body: JSON.stringify({
            message: q,
            language: si ? "si" : "en",
            ...context(db, date),
          }),
        });
        if (!r.ok) throw Error();
        const data = await r.json();
        if (!data.text) throw Error();
        a = data.text;
        source = "Groq";
        connection("Groq connected");
      } catch {
        connection("Cloud unavailable · Local reply");
      } finally {
        clearTimeout(timer);
        wait(false);
      }
    }
    if (!alive.current) return;
    const current = latest.current;
    current.patch({
      conversation: remember(current.db.conversation ?? [], {
        q,
        a: a.slice(0, 5000),
        source,
        date,
      }),
    });
    if (result.proposal && current.db.days === db.days)
      review({ ...result.proposal, base: db.days });
  }
  const quick = si
    ? ["සතිය සැලසුම් කරන්න", "සති වාර්තාව", "උපදෙස්", "පුරුදු"]
    : ["Plan my week", "Weekly report", "Coach me", "Priorities", "Habits"];
  const label = cloud
    ? network || "Groq ready · Untested"
    : keyStatus === "offline"
      ? "Settings unavailable"
      : "Local mode";
  return (
    <section className="cp" lang={si ? "si" : "en"}>
      <div className="cpMain">
        <div className="cpHead">
          <div
            className={"cpOrb" + (busy || voice.listening ? " active" : "")}
            aria-hidden="true"
          >
            <i />✦
          </div>
          <div>
            <h2>{si ? "ඔබේ සහායකයා" : "Life Copilot"}</h2>
            <span className="cpStatus" role="status">
              <i
                className={cloud && network === "Groq connected" ? "green" : ""}
              />
              {busy ? "Thinking…" : label}
            </span>
          </div>
          <button
            className="soft cpSettings"
            onClick={() => settings(!panel)}
            aria-expanded={panel}
          >
            ⚙ Settings
          </button>
        </div>
        {panel && (
          <div className="cpPanel">
            <div className="row">
              <b>Groq connection</b>
              <small>
                {
                  (
                    {
                      personal: "Personal key saved",
                      server: "Shared server key",
                      none: "No key",
                      locked: "Key cannot be opened",
                      offline: "Unavailable",
                      checking: "Checking…",
                    } as Record<string, string>
                  )[keyStatus]
                }
              </small>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void store(false);
              }}
            >
              <input
                ref={secret}
                aria-label="Groq API key"
                type="password"
                autoComplete="off"
                placeholder="Personal Groq API key"
                required
                minLength={16}
                maxLength={256}
              />
              <button disabled={saving || busy} className="primary">
                Save key
              </button>
            </form>
            {["personal", "locked"].includes(keyStatus) && (
              <button
                disabled={saving || busy}
                onClick={() => void store(true)}
              >
                Remove personal key
              </button>
            )}
            <small role="status">{keyMessage}</small>
            <p>
              Keys are protected by the local server. Removing a personal key
              restores the shared server key if configured.
            </p>
            <label>
              <input
                type="checkbox"
                checked={cloud}
                disabled={!available || busy || saving}
                onChange={(e) => enable(e.target.checked)}
              />{" "}
              Enable Groq chat
            </label>
            <p>
              Shares your prompt, up to five previous Groq exchanges, daily task
              details, habit progress and week totals with Groq. Local plans and
              splits stay on this device. Journal text is excluded unless you
              type it.
            </p>
            <p>
              Last 40 exchanges saved in your account and included in JSON
              exports. Browser voice services may process audio or text online.
            </p>
            <button
              className="soft"
              disabled={busy || !history.length}
              onClick={() => {
                if (window.confirm("Clear Copilot history for this account?")) {
                  voice.stop();
                  review(undefined);
                  patch({ conversation: [] });
                }
              }}
            >
              Clear conversation
            </button>
          </div>
        )}
        <div
          className="cpFeed"
          role="log"
          aria-label="Copilot conversation"
          ref={feed}
        >
          {!history.length && !busy && (
            <div className="cpWelcome">
              <small>
                {si ? "අද දවස" : "YOUR WEEK"} · {stats.dates[0]} —{" "}
                {stats.dates[6]}
              </small>
              <h2>
                {si
                  ? "අපි සතිය සැලසුම් කරමුද?"
                  : "What would you like to get done?"}
              </h2>
              <p>{stats.tip}</p>
            </div>
          )}
          {history.map((t, i) => (
            <div key={i} className="cpTurn">
              <div className="cpQ">{t.q}</div>
              <div className="cpA">
                <small>
                  ✦ {t.source} · {t.date}
                </small>
                <div>{t.a}</div>
                {voice.canSpeak && (
                  <button onClick={() => voice.speak(t.a)}>
                    ▷ {si ? "අහන්න" : "Listen"}
                  </button>
                )}
              </div>
            </div>
          ))}
          {busy && (
            <>
              <div className="cpQ">{question}</div>
              <div className="cpTyping" aria-label="Generating reply">
                <i />
                <i />
                <i />
              </div>
            </>
          )}
          {draft && (
            <div className="cpDraft">
              <b>{draft.message}</b>
              {draft.lines.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
              <div className="inline">
                <button
                  className="primary"
                  disabled={db.days !== draft.base}
                  onClick={() => {
                    patch({ days: draft.days });
                    review(undefined);
                    notice("");
                  }}
                >
                  {si ? "යොදන්න" : "Apply changes"}
                </button>
                <button onClick={() => review(undefined)}>
                  {si ? "අවලංගු කරන්න" : "Discard"}
                </button>
              </div>
            </div>
          )}
        </div>
        <div className="cpChips">
          {quick.map((q) => (
            <button
              key={q}
              className="soft"
              disabled={busy || !!draft}
              onClick={() => ask(q)}
            >
              {q}
            </button>
          ))}
        </div>
        <form
          className="cpCompose"
          onSubmit={(e) => {
            e.preventDefault();
            void ask(input);
          }}
        >
          <button
            type="button"
            aria-label="Voice input"
            title={
              voice.canListen
                ? "Dictate with browser speech services"
                : "Voice input is unavailable in this browser"
            }
            disabled={!voice.canListen || busy || !!draft}
            onClick={voice.listen}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <rect x="9" y="2" width="6" height="13" rx="3" />
              <path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8" />
            </svg>
          </button>
          <input
            aria-label="Message Copilot"
            placeholder={
              si ? "ප්‍රශ්නයක් අසන්න…" : "Ask a question or add a task…"
            }
            maxLength={600}
            disabled={busy || !!draft}
            value={input}
            onChange={(e) => write(e.target.value)}
          />
          <button
            className="primary"
            aria-label="Send to Copilot"
            disabled={!input.trim() || busy || !!draft}
          >
            ↑
          </button>
        </form>
        <small role="status">
          {voice.listening
            ? "Listening…"
            : voice.warning ||
              (!voice.canListen
                ? "Voice input unavailable in this browser."
                : "Dictation may use an online speech service.")}
        </small>
      </div>
      <aside>
        <div className="cpBox">
          <div className="cpSwitch">
            {["English", "සිංහල"].map((l, i) => (
              <button
                key={l}
                aria-pressed={si === !!i}
                disabled={busy || !!draft}
                onClick={() => language(!!i)}
              >
                {l}
              </button>
            ))}
          </div>
          {voice.canSpeak && (
            <button className="cpStop" onClick={voice.stop}>
              □ Stop audio
            </button>
          )}
        </div>
        <div className="cpBox cpWeek">
          <small>{si ? "සතියේ ප්‍රගතිය" : "WEEKLY PULSE"}</small>
          <h2>
            {stats.done} / {stats.total} {si ? "අවසන්" : "complete"}
          </h2>
          <div className="cpBars">
            {stats.rows.map((r) => (
              <button
                key={r.d}
                disabled={busy || !!draft}
                title={r.d + " · " + r.done + "/" + r.n}
                aria-pressed={r.d === date}
                onClick={() => select(r.d)}
              >
                <i
                  style={{
                    height: Math.max(
                      5,
                      (80 * r.n) / Math.max(1, ...stats.rows.map((x) => x.n)),
                    ),
                  }}
                >
                  <span
                    style={{ height: r.n ? (100 * r.done) / r.n + "%" : "0%" }}
                  />
                </i>
                {new Date(r.d + "T12:00").toLocaleDateString(
                  si ? "si-LK" : "en-US",
                  { weekday: "narrow" },
                )}
              </button>
            ))}
          </div>
          <p>{stats.tip}</p>
          <small>
            {stats.focus}{" "}
            {si ? "මිනිත්තු" : "estimated focus minutes completed"}
          </small>
        </div>
        <div className="cpBox">
          <h3>{si ? "කාර්යයක් බෙදන්න" : "Break down a task"}</h3>
          <p>
            {si
              ? "මුළු කාලය නොවෙනස්ව කොටස් තුනකට බෙදන්න."
              : "Turn one task into three steps while keeping its total time."}
          </p>
          <select
            aria-label="Task to split"
            value={target}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">
              {options.length ? "Select a task" : "No eligible tasks"}
            </option>
            {options.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title} · {t.min}m
              </option>
            ))}
          </select>
          <button
            className="soft wide"
            disabled={
              !!draft ||
              busy ||
              !target ||
              !options.some((t) => t.id === Number(target))
            }
            onClick={() => {
              review({
                ...divide(db, date, Number(target), si),
                base: db.days,
              });
              feed.current?.scrollIntoView({ block: "nearest" });
            }}
          >
            {si ? "පියවර බලන්න" : "Preview steps"}
          </button>
        </div>
      </aside>
    </section>
  );
}
