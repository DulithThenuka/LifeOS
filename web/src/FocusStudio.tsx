import { useEffect, useRef, useState } from "react";
import { stamp, weekDates, type Workspace } from "./planner";
import { label } from "./knowledge";
import {
  bins,
  coach,
  defaults,
  modes,
  points,
  remaining,
  settle,
  start,
  streak,
  hours,
  type Mode,
  type Studio,
  type Links,
} from "./focusLogic";
import { FocusGarden } from "./FocusGarden";
import { Ambience } from "./Ambience";

export function useFocus(
  db: Workspace,
  patch: (x: Partial<Workspace>) => void,
  now: number,
  owner: string,
) {
  const s = db.focus ?? defaults(),
    a = s.active;
  const [notice, tell] = useState("");
  const save = (focus: Studio) => patch({ focus });
  const left = remaining(s, now);
  useEffect(() => {
    // Carry forward a running Phase 10 quick timer on the same device.
    const key = "lifeos.end." + owner,
      deadline = Number(localStorage.getItem(key));
    if (
      !db.focus &&
      deadline > now &&
      Number.isSafeInteger(deadline) &&
      deadline - now <= 1500000
    ) {
      const resumed = start(s, deadline - 1500000);
      save(resumed);
    }
    if (db.focus || deadline <= now) localStorage.removeItem(key);
  }, [owner, !!db.focus]);
  useEffect(() => {
    if (a?.end && left === 0) {
      save(settle(s, now));
      tell(
        s.mode === "Focus"
          ? "Session complete · Your garden grew"
          : "Break complete · Ready to focus",
      );
    }
  }, [a?.end, left === 0]);
  function toggle() {
    tell("");
    const t = Date.now();
    save(a?.end ? settle(s, t, true) : start(s, t));
  }
  function reset() {
    if (
      a &&
      !confirm(
        "Discard this interval? Its time and distractions will not be recorded.",
      )
    )
      return;
    tell("");
    save({ ...s, active: null });
  }
  function mode(m: Mode) {
    if (!a) {
      tell("");
      save({ ...s, mode: m });
    }
  }
  return {
    s,
    now,
    left,
    save,
    toggle,
    reset,
    mode,
    notice,
    display: stamp(Math.ceil(left / 1000)),
    action: a?.end ? "Pause" : a ? "Resume" : "Start",
  };
}
type Controller = ReturnType<typeof useFocus>;
export function QuickFocus({
  timer: t,
  open,
}: {
  timer: Controller;
  open: () => void;
}) {
  return (
    <article className="row focus">
      <div>
        <h2>Focus timer</h2>
        <button className="fsOpen" onClick={open}>
          {t.s.mode} · Open studio →
        </button>
      </div>
      <b>{t.display}</b>
      <button className="primary" aria-label={t.action} onClick={t.toggle}>
        {t.action}
      </button>
      <button aria-label="Reset timer" onClick={t.reset}>
        ↺
      </button>
    </article>
  );
}

function Advice({
  s,
  today,
  owner,
}: {
  s: Studio;
  today: string;
  owner: string;
}) {
  const { tip, summary } = coach(s.history, today);
  const [answer, show] = useState(""),
    [busy, wait] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    show("");
    wait(false);
    return () => controller.current?.abort();
  }, [s.history, today]);
  async function ask() {
    const c = new AbortController();
    controller.current = c;
    wait(true);
    const timeout = setTimeout(() => c.abort(), 20000);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        signal: c.signal,
        headers: {
          "Content-Type": "application/json",
          "X-LifeOS": "3",
          "X-Workspace": owner,
        },
        body: JSON.stringify({
          message:
            "Suggest one realistic focus interval length and one practical way to limit distractions based on these seven-day focus totals. Be concise. Do not infer performance from time alone.",
          context: JSON.stringify(summary),
          history: "",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.text) throw Error();
      if (!c.signal.aborted) show("Groq · " + data.text);
    } catch {
      if (controller.current === c)
        show("Groq unavailable. Your local suggestion is still available.");
    } finally {
      clearTimeout(timeout);
      if (controller.current === c) wait(false);
    }
  }
  return (
    <article className="fsAdvice">
      <h2>Focus coach</h2>
      <p>{tip}</p>
      <details>
        <summary>Get a Groq suggestion</summary>
        <p>
          Shares only the past seven days’ totals for sessions, minutes,
          distractions and most active hour, even if Copilot chat is off.
        </p>
        <button className="primary" disabled={busy} onClick={ask}>
          {busy ? "Thinking…" : "Ask Groq"}
        </button>
        <p role="status">{answer}</p>
      </details>
    </article>
  );
}
function Heat({ timer: t, date }: { timer: Controller; date: string }) {
  const [weekly, week] = useState(true),
    [selected, pick] = useState("");
  useEffect(() => pick(""), [date]);
  const days = weekly ? weekDates(date) : [date];
  const buckets = t.s.history.flatMap((h) => h.buckets);
  if (t.s.active && t.s.mode === "Focus")
    buckets.push(...bins(t.s.active, t.now));
  return (
    <article className="fsHeat">
      <div className="fsRow">
        <h2>Focus by hour</h2>
        <button
          className={!weekly ? "active" : ""}
          onClick={() => {
            week(false);
            pick("");
          }}
        >
          Day
        </button>
        <button
          className={weekly ? "active" : ""}
          onClick={() => {
            week(true);
            pick("");
          }}
        >
          Week
        </button>
      </div>
      <p>
        {days[0]}
        {weekly ? " – " + days[6] : ""} · Use the date controls above to
        explore.
      </p>
      <div className="fsScroll">
        <div className="fsMap">
          <span />
          {Array.from({ length: 24 }, (_, i) => (
            <small key={i}>
              {i % 3 === 0 ? stamp(i * 60).slice(0, 2) : ""}
            </small>
          ))}
          {days.map((d) => (
            <div key={d} style={{ display: "contents" }}>
              <small>
                {new Date(d + "T12:00").toLocaleDateString("en", {
                  weekday: "short",
                })}
              </small>
              {hours(buckets, d).map((v, h) => {
                const text =
                  d +
                  " · " +
                  stamp(h * 60) +
                  " · " +
                  Number(v.toFixed(1)) +
                  " min";
                return (
                  <button
                    key={h}
                    aria-label={text}
                    title={text}
                    style={{
                      background: v
                        ? "color-mix(in srgb, var(--accent) " +
                          Math.min(100, 25 + v * 1.25) +
                          "%,var(--soft))"
                        : "var(--bg)",
                    }}
                    onClick={() => pick(text)}
                    onFocus={() => pick(text)}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <small>
        {selected ||
          "Select a cell for minutes · Stronger color shows more active time."}
      </small>
    </article>
  );
}
type Props = {
  timer: Controller;
  db: Workspace;
  date: string;
  today: string;
  owner: string;
  jump: (page: string, id: string) => void;
};
export function FocusStudio({ timer: t, db, date, today, owner, jump }: Props) {
  const { s, save } = t,
    a = s.active,
    l = s.links,
    focus = s.mode === "Focus";
  const [full, fill] = useState(false),
    [limit, more] = useState(8);
  const root = useRef<HTMLElement>(null);
  const runDays = streak(s.history, today);
  const todayRows = s.history.filter((x) => x.day === today);
  const live = a && focus ? bins(a, t.now) : [];
  const minutes = hours(
    [...s.history.flatMap((x) => x.buckets), ...live],
    today,
  ).reduce((v, x) => v + x, 0);
  const progress = 1 - t.left / (60000 * s.durations[s.mode]);
  const tasks = Object.entries(db.days)
    .flatMap(([d, data]) =>
      data.tasks.map((task) => ({ d, task, key: d + "/" + task.id })),
    )
    .filter((x) => x.d === date || x.key === l.task);
  const linked = tasks.find((x) => x.key === l.task);
  const note = db.brain?.notes.find((x) => x.id === l.note),
    goal = db.goals?.find((x) => x.id === l.goal);
  const purpose =
    l.title.trim() ||
    linked?.task.title ||
    goal?.title ||
    (note && label(note)) ||
    "Deep work";
  const update = (links: Partial<Links>) =>
    save({ ...s, links: { ...l, ...links } });
  const [transitioning, transition] = useState(false);
  async function toggleFull() {
    if (transitioning) return;
    transition(true);
    try {
      if (full) {
        if (document.fullscreenElement === root.current)
          await document.exitFullscreen();
        fill(false);
      } else {
        fill(true);
        // Keep the in-page overlay if native full screen is unavailable.
        if (root.current?.requestFullscreen)
          await root.current.requestFullscreen();
      }
    } catch {
      fill(!full || document.fullscreenElement === root.current);
    } finally {
      transition(false);
    }
  }
  useEffect(() => {
    const exit = () => {
      if (!document.fullscreenElement) fill(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.fullscreenElement && !transitioning)
        fill(false);
    };
    document.addEventListener("fullscreenchange", exit);
    window.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("fullscreenchange", exit);
      window.removeEventListener("keydown", escape);
    };
  }, [transitioning]);
  useEffect(() => {
    if (!full) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = old;
    };
  }, [full]);
  function adjust(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (a) return;
    const form = new FormData(e.currentTarget),
      durations = { ...s.durations };
    for (const m of modes) durations[m] = Number(form.get(m));
    save({ ...s, durations });
    e.currentTarget.closest("details")?.removeAttribute("open");
  }
  function distract() {
    if (a?.end && focus && a.end > Date.now() && a.interruptions < 9999)
      save({ ...s, active: { ...a, interruptions: a.interruptions + 1 } });
  }
  function links(x: Links) {
    return (
      <div className="fsLinks">
        {x.task &&
          db.days[x.task.split("/")[0]]?.tasks.some(
            (q) => String(q.id) === x.task.split("/")[1],
          ) && (
            <button onClick={() => jump("Planner", x.task.split("/")[0])}>
              Task →
            </button>
          )}
        {x.goal && db.goals?.some((g) => g.id === x.goal) && (
          <button onClick={() => jump("Goals", x.goal)}>Goal →</button>
        )}
        {x.note && db.brain?.notes.some((n) => n.id === x.note) && (
          <button onClick={() => jump("Notes", x.note)}>Note →</button>
        )}
      </div>
    );
  }
  return (
    <section ref={root} className={"fsStudio" + (full ? " fsFull" : "")}>
      <div className="fsTop">
        <section className="fsScene">
          <FocusGarden
            count={todayRows.length}
            ratio={focus ? Math.floor(progress * 100) / 100 : 0}
            night={db.dark}
          />
          <div className="fsStrip">
            <div className="fsModes">
              {modes.map((m) => (
                <button
                  key={m}
                  className={m === s.mode ? "current" : ""}
                  disabled={!!a}
                  onClick={() => t.mode(m)}
                >
                  {m}
                </button>
              ))}
            </div>
            <button
              className="fsExpand"
              aria-label={full ? "Exit full screen" : "Full screen"}
              disabled={transitioning}
              onClick={toggleFull}
            >
              <svg
                viewBox="0 0 24 24"
                width="21"
                height="21"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  d={
                    full
                      ? "M5 5l14 14M19 5 5 19"
                      : "M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15"
                  }
                />
              </svg>
            </button>
          </div>
          <div className="fsFace">
            <svg viewBox="0 0 300 300" aria-hidden="true">
              <circle
                cx="150"
                cy="150"
                r="140"
                stroke="#fff8"
                strokeWidth="5"
                fill="none"
              />
              <circle
                className="fsArc"
                cx="150"
                cy="150"
                r="140"
                stroke="#7157bd"
                strokeWidth="6"
                fill="none"
                pathLength="100"
                strokeDasharray="100"
                strokeDashoffset={progress * 100}
                strokeLinecap="round"
                transform="rotate(-90 150 150)"
              />
              {Array.from({ length: 60 }, (_, i) => (
                <path
                  key={i}
                  d={i % 5 ? "M150 23v3" : "M150 21v8"}
                  stroke={i % 5 ? "#8171a466" : "#6b5b92"}
                  strokeWidth="2"
                  transform={"rotate(" + i * 6 + " 150 150)"}
                />
              ))}
            </svg>
            <small>
              {a
                ? t.action === "Resume"
                  ? "PAUSED"
                  : focus
                    ? "FOCUSING"
                    : "RESTING"
                : s.mode.toUpperCase()}
            </small>
            <b role="timer">{t.display}</b>
            <span title={purpose}>{focus ? purpose : "Time to recharge"}</span>
            <div className="fsControls">
              <button
                className="primary"
                onClick={t.toggle}
                aria-label={t.action + " interval"}
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 16 16"
                  fill="currentColor"
                >
                  <path
                    d={
                      t.action === "Pause"
                        ? "M3 2h4v12H3zM9 2h4v12H9z"
                        : "M3 1L15 8 3 15Z"
                    }
                  />
                </svg>
                {t.action}
              </button>
              <button aria-label="Reset interval" onClick={t.reset}>
                ↺
              </button>
            </div>
          </div>
          <div className="fsBottom">
            <span role="status">
              {a
                ? focus
                  ? "Session " + (todayRows.length + 1)
                  : "Break in progress"
                : t.notice || "Your focus garden"}
            </span>
            {a && focus ? (
              <button disabled={!a.end} onClick={distract}>
                + Distraction · {a.interruptions}
              </button>
            ) : (
              <span>
                {todayRows.length} {todayRows.length === 1 ? "bloom" : "blooms"}{" "}
                today
              </span>
            )}
          </div>
        </section>
        <div className="fsSettings">
          <div className="fsRow">
            <h2>Session setup</h2>
          </div>
          <details>
            <summary>
              Intervals · {modes.map((m) => s.durations[m]).join(" / ")} min
            </summary>
            <form key={JSON.stringify(s.durations)} onSubmit={adjust}>
              {modes.map((m) => (
                <label key={m}>
                  {m}
                  <input
                    type="number"
                    name={m}
                    disabled={!!a}
                    required
                    min="1"
                    max="180"
                    defaultValue={s.durations[m]}
                  />
                </label>
              ))}
              <button className="soft" disabled={!!a}>
                Save intervals
              </button>
            </form>
          </details>
          <fieldset disabled={!!a}>
            <label>
              Intention
              <input
                maxLength={120}
                value={l.title}
                onChange={(e) => update({ title: e.target.value })}
                placeholder="What will you work on?"
              />
            </label>
            <label>
              Planner task
              <select
                value={l.task}
                onChange={(e) => {
                  const task = tasks.find(
                    (x) => x.key === e.target.value,
                  )?.task;
                  update({
                    task: e.target.value,
                    goal: task?.milestone?.goal ?? l.goal,
                    note: task?.noteId ?? l.note,
                  });
                }}
              >
                <option value="">Choose a task · {date}</option>
                {tasks.map((x) => (
                  <option key={x.key} value={x.key}>
                    {x.task.title}
                  </option>
                ))}
              </select>
            </label>
            <div className="fsPair">
              <label>
                Goal
                <select
                  value={l.goal}
                  onChange={(e) => update({ goal: e.target.value })}
                >
                  <option value="">None</option>
                  {db.goals?.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Second Brain
                <select
                  value={l.note}
                  onChange={(e) => update({ note: e.target.value })}
                >
                  <option value="">None</option>
                  {db.brain?.notes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {label(n)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </fieldset>
          {links(l)}
          {a && <small>Finish or reset to edit this session.</small>}
          <h3>Soundscape</h3>
          <Ambience />
        </div>
      </div>
      <div className="fsStats">
        {[
          ["Focus today", Math.floor(minutes) + " min"],
          ["Sessions", todayRows.length],
          [
            "Distractions",
            todayRows.reduce((v, x) => v + x.interruptions, 0) +
              (focus ? (a?.interruptions ?? 0) : 0),
          ],
          ["Focus streak", runDays + (runDays === 1 ? " day" : " days")],
          [
            "Garden XP today",
            "+" + todayRows.reduce((v, x) => v + points(x), 0),
          ],
        ].map(([name, value]) => (
          <div key={name}>
            <small>{name}</small>
            <b>{value}</b>
          </div>
        ))}
      </div>
      <div className="fsInsights">
        <Heat timer={t} date={date} />
        <Advice s={s} today={today} owner={owner} />
      </div>
      <article className="fsHistory">
        <h2>Session history</h2>
        <p>
          One bloom for every completed focus interval. Every five full minutes
          in a completed session earns 1 XP.
        </p>
        {!s.history.length && (
          <small>Your first completed session will appear here.</small>
        )}
        {s.history.slice(0, limit).map((x) => (
          <div className="fsRecord" key={x.id}>
            <div>
              <b>
                {x.title ||
                  db.days[x.task.split("/")[0]]?.tasks.find(
                    (task) => String(task.id) === x.task.split("/")[1],
                  )?.title ||
                  db.goals?.find((g) => g.id === x.goal)?.title ||
                  db.brain?.notes.find((n) => n.id === x.note)?.title ||
                  "Deep work"}
              </b>
              <small>
                {x.day} · Finished {x.time}
              </small>
            </div>
            {links(x)}
            <span>{x.minutes} min</span>
            <span>
              {x.interruptions}{" "}
              {x.interruptions === 1 ? "distraction" : "distractions"}
            </span>
            <b>+{points(x)} XP</b>
          </div>
        ))}
        {limit < s.history.length && (
          <button onClick={() => more(limit + 10)}>Show more</button>
        )}
      </article>
    </section>
  );
}
