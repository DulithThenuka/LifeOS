import { Studio, WeekGrid } from "./Studio";
import { useState, useEffect, useRef, type PointerEvent } from "react";
import {
  summary,
  stamp,
  weekDates,
  dateKey,
  conflict,
  type Workspace,
  type Task,
  type Day,
  type Block,
} from "./planner";

export const duration = (min: number) =>
  min < 60
    ? min + "m"
    : Math.floor(min / 60) + "h" + (min % 60 ? " " + (min % 60) + "m" : "");
const colors = { Focus: "#7057da", Personal: "#d6407c", Wellness: "#12886d" };
const clockFace = (m: number) => (m * 360) / 1440;
export function Dial({
  day,
  time,
  open,
}: {
  day: Day;
  time: Date;
  open: () => void;
}) {
  const minute = time.getHours() * 60 + time.getMinutes();
  const { blocks, current, upcoming } = summary(day.tasks, minute);
  const hand = minute + time.getSeconds() / 60;
  const next = upcoming[0];
  return (
    <button
      className="phaseDial"
      aria-label="Open today’s schedule"
      onClick={open}
    >
      <svg viewBox="0 0 220 220" aria-hidden>
        <circle
          cx="110"
          cy="110"
          r="94"
          fill="#ffffff4a"
          stroke="#fff9"
          strokeWidth="2"
        />
        {Array.from({ length: 48 }, (_, i) => (
          <path
            key={i}
            d={"M110 17v" + (i % 2 ? 4 : 8)}
            transform={"rotate(" + i * 7.5 + " 110 110)"}
            stroke="#585079"
            strokeWidth={i % 2 ? 1 : 2}
          />
        ))}
        <circle
          cx="110"
          cy="110"
          r="76"
          fill="#fff"
          stroke="#e6e4f4"
          strokeWidth="12"
        />
        {blocks.map((t) => (
          <circle
            key={t.id}
            cx="110"
            cy="110"
            r="76"
            fill="none"
            pathLength="1440"
            stroke={colors[t.kind]}
            strokeWidth={current === t ? 14 : 11}
            strokeDasharray={Math.max(1, t.min - 2) + " 1440"}
            transform={"rotate(" + (clockFace(t.time) - 90) + " 110 110)"}
          >
            <title>{t.title}</title>
          </circle>
        ))}
        <g transform={"rotate(" + clockFace(hand) + " 110 110)"}>
          <path d="M110 13V44" stroke="#ec5367" strokeWidth="2.5" />
          <circle
            cx="110"
            cy="33"
            r="5"
            fill="#ed496a"
            stroke="white"
            strokeWidth="2"
          />
        </g>
        {["00", "06", "12", "18"].map((s, i) => (
          <text
            key={s}
            x={[110, 211, 110, 9][i]}
            y={[12, 114, 218, 114][i]}
            textAnchor="middle"
            fontSize="11"
            fill="#362c54"
          >
            {s}
          </text>
        ))}
      </svg>
      <span className="dialText">
        <small>{current ? "NOW" : next ? "UP NEXT" : "LOCAL TIME"}</small>
        <strong>{stamp(minute)}</strong>
        <b>{current?.title ?? next?.title ?? "Time to yourself"}</b>
        <small>
          {current
            ? duration(current.time + current.min - minute) + " left"
            : next
              ? "at " + stamp(next.time)
              : "No more blocks"}
        </small>
      </span>
    </button>
  );
}
type Props = {
  planner: boolean;
  week: boolean;
  view: (open: boolean) => void;
  date: string;
  day: Day;
  db: Workspace;
  time: Date;
  update: (s: Partial<Day>) => void;
  select: (date: string) => void;
  edit: (t?: Task) => void;
  plan: () => void;
};
const px = 2;
function Timeline({
  blocks,
  minute,
  move,
  edit,
}: {
  blocks: Block[];
  minute: number | null;
  move: (task: Block, start: number) => void;
  edit: (task: Task) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    task: Block;
    x: number;
    scroll: number;
    at: number;
    moved: boolean;
  } | null>(null);
  const [preview, show] = useState<{ id: number; start: number } | null>(null);
  const [notice, tell] = useState("");
  const used = useRef(false);
  const focus =
    blocks.find(
      (t) => minute !== null && t.time <= minute && minute < t.time + t.min,
    )?.time ??
    blocks[0]?.time ??
    minute ??
    480;
  useEffect(() => {
    if (ref.current) ref.current.scrollLeft = Math.max(0, (focus - 45) * px);
  }, [blocks.length === 0]);
  function start(e: PointerEvent<HTMLButtonElement>, task: Block) {
    if (task.fixed || task.done || !e.isPrimary || e.button !== 0) return;
    used.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      task,
      x: e.clientX,
      scroll: ref.current!.scrollLeft,
      at: task.time,
      moved: false,
    };
    tell("");
  }
  function slide(e: PointerEvent<HTMLButtonElement>) {
    const item = drag.current,
      track = ref.current;
    if (!item || !track || !e.currentTarget.hasPointerCapture(e.pointerId))
      return;
    if (!item.moved && Math.abs(e.clientX - item.x) < 5) return;
    const bounds = track.getBoundingClientRect();
    if (e.clientX < bounds.left + 22) track.scrollLeft -= 12;
    if (e.clientX > bounds.right - 22) track.scrollLeft += 12;
    item.moved = true;
    const diff = e.clientX - item.x + track.scrollLeft - item.scroll;
    item.at = Math.min(
      1440 - item.task.min,
      Math.max(0, Math.round((item.task.time + diff / px) / 5) * 5),
    );
    show({ id: item.task.id, start: item.at });
  }
  function end() {
    const item = drag.current;
    drag.current = null;
    show(null);
    if (!item?.moved) return;
    used.current = true;
    if (conflict(blocks, item.task.id, item.at, item.task.min))
      tell("That time overlaps another block. The original time was kept.");
    else if (item.at !== item.task.time) {
      move(item.task, item.at);
      tell(item.task.title + " moved to " + stamp(item.at));
    }
  }
  return (
    <>
      <div className="railTools">
        <small>
          Drag by 5 minutes or select a block to edit. Fixed events stay pinned.
        </small>
        <button
          onClick={() =>
            ref.current?.scrollTo({
              left: ((minute ?? focus) - 60) * px,
              behavior: "smooth",
            })
          }
        >
          {minute !== null ? "Now" : "First block"}
        </button>
      </div>
      <div
        className="railScroll"
        ref={ref}
        tabIndex={0}
        aria-label="24-hour timeline"
      >
        <div className="railTrack">
          {Array.from({ length: 24 }, (_, i) => (
            <span className="railHour" key={i} style={{ left: i * 60 * px }}>
              {stamp(i * 60)}
            </span>
          ))}
          {!blocks.length && (
            <span className="freeMessage">No time blocks yet</span>
          )}
          {minute !== null && (
            <div className="nowLine" style={{ left: minute * px }}>
              <b>{stamp(minute)}</b>
            </div>
          )}
          {blocks.map((t) => {
            const moving = preview?.id === t.id,
              at = moving ? preview.start : t.time;
            const bad = moving && conflict(blocks, t.id, at, t.min);
            const label =
              t.title +
              " · " +
              stamp(at) +
              "–" +
              stamp(at + t.min) +
              (t.fixed ? " · Fixed event" : "");
            return (
              <button
                key={t.id}
                className={
                  "railBlock" +
                  (t.fixed || t.done ? " pinned" : "") +
                  (moving ? " moving" : "") +
                  (t.done ? " finished" : "")
                }
                title={label}
                aria-label={label}
                style={{
                  left: at * px,
                  width: Math.max(2, t.min * px - 2),
                  background: bad ? "#b32338" : colors[t.kind],
                }}
                onPointerDown={(e) => start(e, t)}
                onPointerMove={slide}
                onPointerUp={end}
                onPointerCancel={() => {
                  drag.current = null;
                  show(null);
                }}
                onClick={(e) => {
                  if (e.detail && used.current) {
                    used.current = false;
                    return;
                  }
                  edit(t);
                }}
              >
                <span>
                  {t.done ? "✓ " : t.fixed ? "◆ " : ""}
                  {t.title}
                </span>
                <span>
                  {stamp(at)} · {duration(t.min)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="hintLine" role="status">
        {preview ? "Moving to " + stamp(preview.start) : notice}
      </div>
    </>
  );
}
export function Schedule({
  planner,
  week,
  view,
  date,
  day,
  db,
  time,
  update,
  select,
  edit,
  plan,
}: Props) {
  const today = dateKey(time),
    minute = date === today ? time.getHours() * 60 + time.getMinutes() : null;
  const { blocks, current, hours, busy, free, gaps } = summary(
    day.tasks,
    minute,
  );
  const upcoming = Object.keys(db.days)
    .filter((d) => d >= date)
    .sort()
    .flatMap((d) =>
      summary(db.days[d].tasks, d === date ? minute : null).upcoming.map(
        (t) => ({ d, t }),
      ),
    )
    .slice(0, 4);
  const [expanded, expand] = useState(false);
  useEffect(() => {
    if (!expanded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && !document.querySelector("dialog[open]"))
        expand(false);
    }
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("keydown", escape);
      document.body.style.overflow = previous;
    };
  }, [expanded]);
  const [hour, inspect] = useState<number | null>(null);
  const pick = (d: string) => {
    select(d);
    view(false);
  };
  const dateLabel = (d: string) =>
    new Date(d + "T12:00").toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  const dates = weekDates(date);
  function jump(n: number) {
    const d = new Date(date + "T12:00");
    d.setDate(d.getDate() + n);
    select(dateKey(d));
  }
  return (
    <article className={"schedule" + (expanded ? " expanded" : "")}>
      {expanded && (
        <div className="inline fullDate">
          <button aria-label="Previous date" onClick={() => jump(-1)}>
            ←
          </button>
          {dateLabel(date)}
          <button aria-label="Next date" onClick={() => jump(1)}>
            →
          </button>
          <button className="soft" onClick={() => select(today)}>
            Today
          </button>
        </div>
      )}
      <div className="row scheduleHead">
        <h2>
          {week
            ? dateLabel(dates[0]) + " – " + dateLabel(dates[6])
            : "Your day"}
        </h2>
        <div className="actions">
          <button className="expandCalendar" onClick={() => expand(!expanded)}>
            {expanded ? "Exit full screen" : "Full screen"}
          </button>
          <div className="viewToggle">
            {["Day", "Week"].map((label, i) => (
              <button
                key={label}
                aria-pressed={week === !!i}
                onClick={() => view(!!i)}
              >
                {label}
              </button>
            ))}
          </div>
          <button className="soft" onClick={plan}>
            Plan my day
          </button>
        </div>
      </div>
      <div className="scheduleView" key={week ? "week" : "day"}>
        {week ? (
          <>
            <div className="row">
              <button aria-label="Previous week" onClick={() => jump(-7)}>
                ← Previous week
              </button>
              <button aria-label="Next week" onClick={() => jump(7)}>
                Next week →
              </button>
            </div>
            <WeekGrid
              db={db}
              dates={dates}
              date={date}
              pick={pick}
              time={time}
            />
          </>
        ) : (
          <>
            {(planner || expanded) && (
              <Studio
                key={date}
                db={db}
                date={date}
                time={time}
                edit={edit}
                save={(tasks) => update({ tasks })}
              />
            )}
            <div className="dayLine">
              <b>
                {current
                  ? "Now · " +
                    current.title +
                    " · " +
                    duration(current.time + current.min - minute!) +
                    " left"
                  : minute === null
                    ? dateLabel(date)
                    : "Free now"}
              </b>
              {Object.entries(colors).map(([k, c]) => (
                <span key={k}>
                  <i style={{ background: c }} />
                  {k}
                </span>
              ))}
            </div>
            <Timeline
              key={date}
              blocks={blocks}
              minute={minute}
              edit={edit}
              move={(t, time) =>
                update({
                  tasks: day.tasks.map((a) =>
                    a.id === t.id ? { ...a, time } : a,
                  ),
                })
              }
            />
            <div className="row">
              <b>Busy hours</b>
              <small>
                {hour === null
                  ? "Minutes booked per hour"
                  : stamp(hour * 60) + " · " + hours[hour] + " min booked"}
              </small>
            </div>
            <div className="barGrid">
              {hours.map((n, i) => (
                <button
                  key={i}
                  aria-label={stamp(i * 60) + " " + n + " minutes booked"}
                  onFocus={() => inspect(i)}
                  onPointerEnter={() => inspect(i)}
                  onClick={() => inspect(i)}
                >
                  <span
                    style={{
                      height: (n / 60) * 100 + "%",
                      background: n > 44 ? "#7865cd" : "#aba1e3",
                    }}
                  />
                  <small>{i % 3 === 0 ? String(i).padStart(2, "0") : ""}</small>
                </button>
              ))}
            </div>
            <div className="numbers">
              {[
                ["Planned", duration(busy)],
                ["Free in 24h", duration(free)],
                [
                  "Done",
                  duration(
                    blocks.filter((t) => t.done).reduce((s, t) => s + t.min, 0),
                  ),
                ],
                ["Open tasks", day.tasks.filter((t) => !t.done).length],
              ].map(([label, n]) => (
                <div key={label}>
                  <small>{label}</small>
                  <b>{n}</b>
                </div>
              ))}
            </div>
            <small>
              Next open window ·{" "}
              {gaps[0]
                ? stamp(gaps[0].start) +
                  " – " +
                  stamp(gaps[0].end) +
                  " (" +
                  duration(gaps[0].end - gaps[0].start) +
                  ")"
                : "No room left"}
            </small>
          </>
        )}
      </div>
      <div className="dayExtras">
        <div>
          <h3>Coming up</h3>
          {upcoming.length === 0 && <small>No upcoming blocks.</small>}
          {upcoming.map(({ t, d }) => (
            <button
              className="coming"
              key={d + t.id}
              onClick={() => {
                if (d !== date) pick(d);
                else edit(t);
              }}
            >
              <i style={{ background: colors[t.kind] }} />
              <span>{t.title}</span>
              <small>
                {dateLabel(d)} · {stamp(t.time)}
              </small>
            </button>
          ))}
        </div>
        <div>
          <h3>Day notes · {dateLabel(date)}</h3>
          <textarea
            aria-label="Planner notes"
            value={day.dayNote ?? ""}
            maxLength={2000}
            onChange={(e) => update({ dayNote: e.target.value })}
            placeholder="Reminders, ideas, things to bring…"
          />
        </div>
      </div>
    </article>
  );
}
