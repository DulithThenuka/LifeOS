import { useState, useEffect, useRef, type PointerEvent } from "react";
import {
  scheduled,
  stamp,
  conflict,
  dateKey,
  type Block,
  type Workspace,
  type Task,
} from "./planner";
import { angle, rotate, optimize } from "./optimizer";
import "./studio.css";

const point = (m: number, r: number) => [
  240 + r * Math.sin((m * Math.PI) / 720),
  240 - r * Math.cos((m * Math.PI) / 720),
];
const arc = (m: number, len: number) =>
  "M" +
  point(m, 169).join(" ") +
  " A169 169 0 0 1 " +
  point(m + len, 169).join(" ");
const range = (t: Block) => stamp(t.time) + " – " + stamp(t.time + t.min);
type Props = {
  date: string;
  db: Workspace;
  time: Date;
  edit: (t?: Task) => void;
  save: (tasks: Task[]) => void;
};
export function Studio({ db, date, time, edit, save }: Props) {
  const tasks = db.days[date]?.tasks ?? [],
    blocks = scheduled(tasks);
  const now =
    date === dateKey(time) ? time.getHours() * 60 + time.getMinutes() : null;
  const current = blocks.find(
    (t) => now !== null && t.time <= now && now < t.time + t.min,
  );
  const next = blocks.find((t) => !t.done && t.time > (now ?? -1));
  const [focus, hover] = useState<number>();
  const [draft, preview] = useState<{ id: number; time: number }>();
  const [hint, say] = useState("");
  const [plan, show] = useState<ReturnType<typeof optimize>>();
  const drag = useRef<
    | {
        id: number;
        grab: number;
        pointer: number;
        x: number;
        y: number;
        moved: boolean;
      }
    | undefined
  >(undefined);
  const svg = useRef<SVGSVGElement>(null);
  const selected = blocks.find((t) => t.id === (draft?.id ?? focus));
  const active = selected ?? current ?? next;
  const invalid = !!(
    draft &&
    selected &&
    conflict(tasks, draft.id, draft.time, selected.min)
  );
  function position(e: PointerEvent) {
    const box = svg.current!.getBoundingClientRect();
    return angle(
      e.clientX - box.left - box.width / 2,
      e.clientY - box.top - box.height / 2,
    );
  }
  function start(e: PointerEvent<SVGPathElement>, t: Block) {
    if (e.button !== 0 || !e.isPrimary) return;
    say("");
    hover(t.id);
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      id: t.id,
      grab: position(e),
      pointer: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      moved: false,
    };
  }
  function reset() {
    drag.current = undefined;
    preview(undefined);
    hover(undefined);
  }
  function slide(e: PointerEvent, t: Block, end = false) {
    const d = drag.current;
    if (!d || d.id !== t.id || e.pointerId !== d.pointer) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) d.moved = true;
    const value = rotate(t.time, d.grab, position(e));
    if (!end) {
      if (d.moved && !t.fixed && !t.done) preview({ id: t.id, time: value });
      return;
    }
    reset();
    if (!d.moved) {
      show(undefined);
      edit(t);
      return;
    }
    if (t.fixed || t.done) {
      say("Pinned or completed blocks stay in place.");
      return;
    }
    if (conflict(tasks, t.id, value, t.min)) {
      say("That slot overlaps or crosses midnight. Original time kept.");
      return;
    }
    show(undefined);
    save(tasks.map((a) => (a.id === t.id ? { ...a, time: value } : a)));
    say(t.title + " moved to " + stamp(value));
  }
  const done = tasks.filter((t) => t.done).length;
  const dialTime = now === null ? 0 : now + time.getSeconds() / 60;
  return (
    <div className="studio">
      <div className="orbitPanel">
        <div className="orbit">
          <svg
            ref={svg}
            viewBox="0 0 480 480"
            aria-label="Interactive 24-hour clock"
          >
            <circle cx="240" cy="240" r="183" className="face" />
            <circle cx="240" cy="240" r="169" className="track" />
            {Array.from({ length: 96 }, (_, i) => {
              const [x, y] = point(i * 15, 188),
                [a, b] = point(i * 15, i % 4 ? 192 : 198),
                [tx, ty] = point(i * 15, 215);
              return (
                <g key={i}>
                  <line
                    x1={x}
                    y1={y}
                    x2={a}
                    y2={b}
                    stroke="currentColor"
                    opacity={i % 4 ? 0.24 : 0.65}
                    strokeWidth={i % 4 ? 1 : 2}
                  />
                  {i % 4 === 0 && (
                    <text
                      x={tx}
                      y={ty + 5}
                      textAnchor="middle"
                      fill="currentColor"
                      fontSize="14"
                      fontWeight={i % 12 ? 400 : 700}
                    >
                      {String(i / 4).padStart(2, "0")}
                    </text>
                  )}
                </g>
              );
            })}
            {now !== null && (
              <>
                <g
                  className="hand"
                  style={{ transform: "rotate(" + dialTime / 4 + "deg)" }}
                >
                  <path
                    d="M240 140V42"
                    stroke="var(--signal)"
                    strokeWidth="2"
                  />
                  <circle cx="240" cy="44" r="5" fill="var(--signal)" />
                </g>
                <g
                  className="hand"
                  style={{ transform: "rotate(" + dialTime * 6 + "deg)" }}
                >
                  <path
                    d="M240 140V104"
                    stroke="var(--accent)"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </g>
              </>
            )}
            {blocks.map((t) => {
              const m = draft?.id === t.id ? draft.time : t.time;
              return (
                <path
                  key={t.id}
                  d={arc(m, t.min)}
                  tabIndex={0}
                  role="button"
                  aria-label={t.title + " " + range(t)}
                  className={[
                    "segment",
                    t.kind,
                    t.done ? "finished" : "",
                    t.fixed ? "pinned" : "",
                    current === t ? "live" : "",
                    selected === t ? "lit" : "",
                    invalid && draft?.id === t.id ? "invalid" : "",
                  ].join(" ")}
                  onPointerEnter={() => {
                    if (!drag.current) hover(t.id);
                  }}
                  onPointerLeave={() => {
                    if (!drag.current) hover(undefined);
                  }}
                  onFocus={() => hover(t.id)}
                  onBlur={() => hover(undefined)}
                  onPointerDown={(e) => start(e, t)}
                  onPointerMove={(e) => slide(e, t)}
                  onPointerUp={(e) => slide(e, t, true)}
                  onPointerCancel={reset}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      edit(t);
                    }
                  }}
                />
              );
            })}
          </svg>
          <div
            className={
              "orbitInfo" + (selected ? " orbitCard " + selected.kind : "")
            }
          >
            <small>
              {draft
                ? invalid
                  ? "Unavailable"
                  : "Move to"
                : selected
                  ? selected.kind
                  : current
                    ? "In progress"
                    : next
                      ? "Up next"
                      : "Your day"}
            </small>
            <b>
              {draft
                ? stamp(draft.time)
                : selected
                  ? stamp(selected.time)
                  : now !== null
                    ? stamp(now)
                    : done + " / " + tasks.length}
            </b>
            <span>{active?.title ?? "Open time"}</span>
            <em>
              {active
                ? (active.fixed ? "◆ " : "") +
                  range({ ...active, time: draft?.time ?? active.time }) +
                  " · " +
                  active.min +
                  "m"
                : "No active block"}
            </em>
            {selected && !draft && (
              <small>
                {selected.done
                  ? "Completed"
                  : selected.fixed
                    ? "Fixed event"
                    : selected.flexible
                      ? "Flexible"
                      : "Scheduled"}
              </small>
            )}
          </div>
        </div>
        <div className="orbitHint" role="status">
          {hint || "Drag a colored arc to move it · Select to edit"}
        </div>
      </div>
      <div className="studioList">
        <div className="row">
          <h3>Daily agenda</h3>
          <button className="soft" onClick={() => edit()}>
            ＋ Task
          </button>
        </div>
        <div className="progressLine">
          <span
            style={{
              width: (tasks.length ? (100 * done) / tasks.length : 0) + "%",
            }}
          />
        </div>
        <small>
          {done} of {tasks.length} complete · {tasks.length - blocks.length}{" "}
          unscheduled
        </small>
        <div className="orbitRows">
          {[...blocks, ...tasks.filter((t) => t.time === null)].map((t) => (
            <div
              key={t.id}
              className={
                "orbitRow " +
                t.kind +
                (t.done ? " checked" : "") +
                (t.id === active?.id ? " picked" : "")
              }
              onPointerEnter={() => hover(t.id)}
              onPointerLeave={() => hover(undefined)}
            >
              <button
                className="orbitCheck"
                aria-label={(t.done ? "Undo " : "Finish ") + t.title}
                onClick={() => {
                  show(undefined);
                  save(
                    tasks.map((a) =>
                      a.id === t.id ? { ...a, done: !a.done } : a,
                    ),
                  );
                }}
              >
                {t.done && <span>✓</span>}
              </button>
              <button className="orbitTask" onClick={() => edit(t)}>
                <time>{t.time === null ? "Anytime" : stamp(t.time)}</time>
                <b>
                  {t.fixed ? "◆ " : t.star ? "★ " : ""}
                  {t.title}
                </b>
                <small>{t.min}m</small>
              </button>
            </div>
          ))}
          {!tasks.length && (
            <p>
              Add a task with a start time to see its arc. Leave the time empty
              to let the optimizer suggest a slot.
            </p>
          )}
        </div>
        <button
          className="primary wide"
          disabled={date < dateKey(time)}
          onClick={() => show(optimize(db, date, new Date()))}
        >
          ✦ Optimize schedule
        </button>
        {plan && (
          <div className="optPreview">
            <b>Local AI · {plan.samples} past blocks</b>
            <small>
              08:00 – 22:00 · Uses completion history and default windows for
              sparse data.
            </small>
            {plan.changes.map((c) => (
              <div key={c.task.id}>
                {c.task.title} ·{" "}
                {c.task.time === null ? "Anytime" : stamp(c.task.time)} →{" "}
                {stamp(c.start)}
                <small>{c.reason}</small>
              </div>
            ))}
            {!plan.changes.length && (
              <p>No better slots for unscheduled or flexible work.</p>
            )}
            {!!plan.missed && <p>{plan.missed} tasks did not fit.</p>}
            <div className="inline">
              {!!plan.changes.length && (
                <button
                  className="primary"
                  onClick={() => {
                    const fresh = optimize(db, date, new Date());
                    if (
                      JSON.stringify(fresh.tasks) !== JSON.stringify(plan.tasks)
                    ) {
                      show(fresh);
                      say("Schedule changed. Review the refreshed plan.");
                      return;
                    }
                    save(plan.tasks);
                    show(undefined);
                    say("Schedule updated.");
                  }}
                >
                  Apply changes
                </button>
              )}
              <button onClick={() => show(undefined)}>Dismiss</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function WeekGrid({
  db,
  dates,
  date,
  pick,
  time,
}: {
  db: Workspace;
  dates: string[];
  date: string;
  pick: (d: string) => void;
  time: Date;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const today = dateKey(time);
  useEffect(() => {
    const el = rail.current!;
    const first = scheduled(db.days[date]?.tasks ?? [])[0];
    el.scrollTop = Math.max(0, (first?.time ?? 480) - 60);
    el.scrollLeft = Math.max(0, dates.indexOf(date) * 115 - 80);
  }, [date]);
  return (
    <div className="weekScroll" ref={rail}>
      <div className="weekTable">
        <div className="weekHours">
          <b>24 h</b>
          {Array.from({ length: 24 }, (_, i) => (
            <span key={i}>{stamp(i * 60)}</span>
          ))}
        </div>
        {dates.map((d) => {
          const tasks = db.days[d]?.tasks ?? [],
            blocks = scheduled(tasks);
          return (
            <div
              className={"weekColumn" + (date === d ? " chosen" : "")}
              key={d}
            >
              <button className="weekCell" onClick={() => pick(d)}>
                {new Date(d + "T12:00").toLocaleDateString("en-US", {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                })}
                <small>
                  {blocks.reduce((a, t) => a + t.min, 0)}m ·{" "}
                  {tasks.length - blocks.length} open
                </small>
              </button>
              <div className="weekBody">
                {d === today && (
                  <i
                    style={{ top: time.getHours() * 60 + time.getMinutes() }}
                  />
                )}
                {blocks.map((t) => (
                  <button
                    key={t.id}
                    className={
                      "weekEvent " + t.kind + (t.done ? " checked" : "")
                    }
                    style={{ top: t.time, height: t.min }}
                    title={range(t) + " " + t.title}
                    aria-label={d + " " + range(t) + " " + t.title}
                    onClick={() => pick(d)}
                  >
                    {stamp(t.time)} {t.title}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
