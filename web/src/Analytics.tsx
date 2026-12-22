import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { Workspace } from "./planner";
import { blankLedger, type Ledger } from "./ledger";
import {
  activity,
  advice,
  axes,
  indexDays,
  localAnswer,
  move,
  outlook,
  pct,
  periods,
  range,
  totals,
  type Point,
  type Period,
  type Stats,
} from "./trends";
import { downloadReport } from "./lifeReport";
const stamp = (d: string) =>
  new Date(d + "T12:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
const minutes = (n: number) => Math.floor(n / 60) + "h " + (n % 60) + "m";
const price = (n: number) =>
  (n / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
function Counter({ value }: { value: number }) {
  const [n, set] = useState(value);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      set(value);
      return;
    }
    const t = performance.now();
    let id = 0;
    function tick(now: number) {
      const k = Math.min(1, Math.max(0, (now - t) / 550));
      set(Math.round(value * (1 - (1 - k) ** 3)));
      if (k < 1) id = requestAnimationFrame(tick);
    }
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [value]);
  return <>{n}</>;
}
function Panorama() {
  return (
    <svg
      className="laSky"
      viewBox="0 0 800 200"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="laSun" x2="0" y2="1">
          <stop stopColor="#a5a3ea" />
          <stop offset=".68" stopColor="#ffcfad" />
          <stop offset="1" stopColor="#c0b3ec" />
        </linearGradient>
        <linearGradient id="laFade">
          <stop stopColor="var(--mist)" />
          <stop offset="1" stopColor="var(--mist)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path fill="url(#laSun)" d="M0 0H800V200H0Z" />
      {[75, 54, 34].map((r, i) => (
        <circle
          key={r}
          cx="552"
          cy="97"
          r={r}
          fill="#fff8ca"
          opacity={i === 2 ? 1 : 0.21}
        />
      ))}
      <path
        fill="#c39dcc"
        d="M0 139L260 100 351 61 490 117 536 97 583 112 680 62 800 107V140Z"
      />
      <path
        fill="#9282c4"
        d="M0 143L299 88 460 119 510 113 567 128 734 49 800 84V143Z"
      />
      <path fill="#f1c4cf" d="M0 130H800V200H0Z" />
      {Array.from({ length: 15 }, (_, i) => (
        <path
          key={i}
          stroke="#fff5c9"
          strokeWidth="2"
          d={
            "M" +
            (510 + Math.sin(i * 4) * 21) +
            " " +
            (133 + 4 * i) +
            "h" +
            (45 + Math.cos(i) * 25)
          }
        />
      ))}
      <path
        fill="#655797"
        d="M0 90L330 117 440 150H342L500 189H0ZM800 95L600 144H747L579 170H800Z"
      />
      <path fill="#403a71" d="M0 121Q381 167 450 197Q618 195 800 129V200H0Z" />
      {Array.from({ length: 22 }, (_, i) => (
        <path
          key={i}
          fill="#403a71"
          transform={
            "translate(" +
            (650 + 8 * i) +
            " " +
            (181 - i * 2.6) +
            ") scale(" +
            (0.4 + Math.sin(i) * 0.24 + i * 0.04) +
            ")"
          }
          d="M-10 4L-5 -12H-8L-3 -24H-6L0 -43L6 -24H3L8 -12H5L10 4Z"
        />
      ))}
      <g fill="none" stroke="#595180" strokeWidth="2">
        <path d="M627 40q6 0 9 5q3-5 9-5M650 28q4 0 7 4q3-4 7-4M652 55q4 0 6 3q2-3 6-3" />
      </g>
      <path fill="url(#laFade)" d="M0 0H465V200H0Z" />
    </svg>
  );
}
const metrics = ["Focus", "Tasks", "Habits", "Reviews", "Spending"] as const;
type Metric = (typeof metrics)[number];
function series(a: Point[], p: Period, m: Metric) {
  if (p === "Day")
    return a[0].hours.map((v, i) => ({
      label: String(i).padStart(2, "0") + ":00",
      value: Math.round(v),
    }));
  const groups = new Map<string, number>();
  for (const r of a) {
    const key = p === "Year" ? r.date.slice(0, 7) : r.date;
    const n =
      m === "Focus"
        ? r.focus
        : m === "Tasks"
          ? r.done
          : m === "Habits"
            ? r.hits
            : m === "Reviews"
              ? r.reviews
              : r.spent;
    groups.set(key, (groups.get(key) ?? 0) + n);
  }
  return [...groups].map(([label, v]) => ({
    label: p === "Year" ? stamp(label + "-01").slice(2) : stamp(label),
    value: Math.round(v),
  }));
}
function Plot({
  a,
  b,
  p,
  m,
  currency,
}: {
  a: Point[];
  b: Point[];
  p: Period;
  m: Metric;
  currency: string;
}) {
  const [index, pick] = useState<number>();
  const x = series(a, p, m),
    y = series(b, p, m);
  const max = Math.max(1, ...[...x, ...y].map((r) => r.value));
  const fmt = (n: number) =>
    m === "Spending"
      ? currency + " " + price(n)
      : n + (m === "Focus" ? " min" : "");
  const selected =
    index ?? x.findIndex((r) => r.value === Math.max(...x.map((t) => t.value)));
  return (
    <div>
      <div className="laLegend">
        <span>● Current</span> <span>● Previous</span>
        <b>
          {x[selected]?.label ?? y[selected]?.label} ·{" "}
          {x[selected] ? fmt(x[selected].value) : "—"} /{" "}
          {y[selected] ? fmt(y[selected].value) : "—"}
        </b>
      </div>
      <div className="laBars">
        {Array.from({ length: Math.max(x.length, y.length) }, (_, i) => (
          <button
            type="button"
            key={i}
            aria-label={
              (x[i]?.label ?? y[i].label) + " " + (x[i] ? fmt(x[i].value) : "—")
            }
            onClick={() => pick(i)}
            onMouseEnter={() => pick(i)}
            onFocus={() => pick(i)}
            aria-pressed={selected === i}
          >
            {[y[i], x[i]].map((r, j) => (
              <i
                key={j}
                style={{
                  height: r ? Math.max(1, (r.value / max) * 100) + "%" : 0,
                }}
              />
            ))}
            {i % Math.ceil(x.length / 7) === 0 && (
              <small>
                {p === "Week"
                  ? new Date(a[i].date + "T12:00").toLocaleDateString("en", {
                      weekday: "short",
                    })
                  : p === "Month"
                    ? i + 1
                    : p === "Day"
                      ? i
                      : x[i]?.label}
              </small>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
function Wheel({ s, prev }: { s: Stats; prev: Stats }) {
  const [i, pick] = useState(0);
  function point(k: number, r: number) {
    return [
      160 + Math.sin((k * Math.PI) / 3) * r,
      118 - Math.cos((k * Math.PI) / 3) * r,
    ];
  }
  const poly = (v: number[]) =>
    v.map((r, k) => point(k, r * 0.87).join(",")).join(" ");
  return (
    <>
      <svg className="laWheel" viewBox="0 0 320 236">
        {[25, 50, 75, 100].map((r) => (
          <polygon
            key={r}
            points={poly(axes.map(() => r))}
            fill="none"
            stroke="var(--line)"
          />
        ))}
        {axes.map((name, k) => {
          const [x, y] = point(k, 87),
            [tx, ty] = point(k, k % 3 ? 133 : 107);
          return (
            <g key={name} onClick={() => pick(k)} onMouseEnter={() => pick(k)}>
              <path stroke="var(--line)" d={"M160 118L" + x + " " + y} />
              <text
                textAnchor="middle"
                x={tx}
                y={ty + 4}
                fill={k === i ? "var(--accent)" : "var(--muted)"}
              >
                {name}
              </text>
            </g>
          );
        })}
        <polygon
          points={poly(prev.spread)}
          fill="#40bea51c"
          stroke="#40aa98"
          strokeWidth="2"
          strokeDasharray="4 3"
        />
        <polygon
          points={poly(s.spread)}
          fill="#9372ed44"
          stroke="#8464db"
          strokeWidth="2"
        />
        {s.spread.map((v, k) => {
          const [cx, cy] = point(k, v * 0.87);
          return (
            <circle
              key={k}
              cx={cx}
              cy={cy}
              r={i === k ? 6 : 4}
              fill="#7856cf"
              stroke="white"
              onMouseEnter={() => pick(k)}
              onClick={() => pick(k)}
            />
          );
        })}
      </svg>
      <div className="laRow">
        <select
          aria-label="Balance area"
          value={i}
          onChange={(e) => pick(+e.target.value)}
        >
          {axes.map((x, j) => (
            <option key={x} value={j}>
              {x}
            </option>
          ))}
        </select>
        <b>
          {s.spread[i]}% · previously {prev.spread[i]}%
        </b>
      </div>
    </>
  );
}
function Coach({
  s,
  prev,
  owner,
  period,
  cur,
}: {
  s: Stats;
  prev: Stats;
  owner: string;
  period: string;
  cur: string;
}) {
  const [q, ask] = useState(""),
    [reply, answer] = useState(""),
    [busy, wait] = useState(false);
  const control = useMemo(() => new AbortController(), []);
  useEffect(() => () => control.abort(), [control]);
  async function cloud() {
    wait(true);
    const clean = ({ spent, ...rest }: Stats) => ({
      ...rest,
      spread: undefined,
    });
    try {
      const r = await fetch("/api/assistant", {
        method: "POST",
        signal: control.signal,
        headers: {
          "Content-Type": "application/json",
          "X-LifeOS": "3",
          "X-Workspace": owner,
        },
        body: JSON.stringify({
          message:
            "Use only these totals. Focus and sleep are minutes. Peak is the busiest focus hour. No medical claims. " +
            (q.trim() || "Give a short report with one pattern and next step."),
          context: JSON.stringify({
            period,
            current: clean(s),
            previous: clean(prev),
          }),
          history: "",
        }),
      });
      const data = await r.json();
      if (!r.ok || !data.text) throw Error();
      answer("Groq · " + data.text);
    } catch {
      answer(
        "Groq unavailable. Local report · " +
          localAnswer(q || "report", s, prev, cur),
      );
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <h2>Ask about your data</h2>
      <p>Ask about tasks, study, sleep, habits or your best focus hour.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          answer(localAnswer(q || "report", s, prev, cur));
        }}
      >
        <input
          aria-label="Analytics question"
          maxLength={420}
          placeholder="When do I focus most?"
          value={q}
          onChange={(e) => ask(e.target.value)}
        />
        <div className="laRow">
          <button className="soft" disabled={busy}>
            Ask locally
          </button>
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={cloud}
          >
            {busy ? "Thinking…" : q.trim() ? "Ask Groq" : "Generate AI report"}
          </button>
        </div>
      </form>
      <small>
        The AI button sends your question and period statistics, including
        sleep, to Groq. Automatic context excludes finance, note text and task
        names.
      </small>
      {reply && <p role="status">{reply}</p>}
    </>
  );
}
const widgets = [
  "Trends",
  "Balance",
  "Activity",
  "Report",
  "Assistant",
  "Habits",
  "Study",
  "Wellness",
  "Finance",
  "Goals",
  "Records",
  "Review",
];
export function Analytics({
  db,
  patch,
  today,
  owner,
  status,
}: {
  db: Workspace;
  patch: (x: Partial<Workspace>) => void;
  today: string;
  owner: string;
  status: string;
}) {
  const [p, period] = useState<Period>("Week"),
    [day, select] = useState(today),
    [m, metric] = useState<Metric>("Focus"),
    [ledger, set] = useState<Ledger>(),
    [failed, fail] = useState(false),
    [cur, choose] = useState("LKR"),
    [customize, custom] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    let revision = -1;
    function refresh(e?: Event) {
      if (e && (e as CustomEvent<number>).detail <= revision) return;
      fetch("/api/finance", {
        cache: "no-store",
        headers: { "X-Workspace": owner, "X-LifeOS": "3" },
        signal: c.signal,
      })
        .then(async (r) => {
          if (!r.ok) throw Error();
          const { state, revision: next } = await r.json();
          if (next <= revision) return;
          revision = next;
          if (!c.signal.aborted) {
            set(state ?? blankLedger());
            choose(state?.wallets[0]?.currency ?? "LKR");
          }
        })
        .catch(() => {
          if (!c.signal.aborted) fail(true);
        });
    }
    refresh();
    window.addEventListener("lifeos-finance", refresh);
    return () => {
      c.abort();
      window.removeEventListener("lifeos-finance", refresh);
    };
  }, [owner]);
  const idx = useMemo(() => indexDays(db, ledger, cur), [db, ledger, cur]);
  const { a, b, s, prev, year, goals, records } = useMemo(() => {
    const a = range(day, p, today).map(idx.get),
      b = range(day, p, today, true).map(idx.get);
    const year = range(day, "Year", today).map(idx.get);
    const all = [...idx.rows.values()]
      .filter((r) => r.date <= today)
      .sort((x, y) => x.date.localeCompare(y.date));
    const records = (["done", "focus", "reviews"] as const).map((k) =>
      all.reduce<Point | undefined>(
        (best, r) => (r[k] > (best?.[k] ?? 0) ? r : best),
        undefined,
      ),
    );
    return {
      a,
      b,
      s: totals(a, db.habits.length),
      prev: totals(b, db.habits.length),
      year,
      goals: outlook(db, today),
      records,
    };
  }, [idx, day, p, today, db]);
  const hidden = Array.isArray(db.hiddenWidgets) ? db.hiddenWidgets : [];
  const block = (name: string, children: ReactNode, wide = false) =>
    hidden.includes(name) ? null : (
      <article className={"laCard la" + name + (wide ? " laWide" : "")}>
        {children}
      </article>
    );
  const first = a[0].date,
    last = a[a.length - 1].date;
  const span = first + " – " + last;
  const title =
    p === "Day"
      ? stamp(day) + " " + day.slice(0, 4)
      : p === "Year"
        ? day.slice(0, 4)
        : p === "Month"
          ? new Date(day + "T12:00").toLocaleDateString("en-GB", {
              month: "long",
              year: "numeric",
            })
          : stamp(first) + " – " + stamp(last) + " " + last.slice(0, 4);
  const stats = [
    ["Tasks finished", s.done, prev.done, ""],
    ["Focus time", s.focus, prev.focus, " min"],
    ["Habit consistency", s.consistency, prev.consistency, "%"],
    ["Study reviews", s.reviews, prev.reviews, ""],
  ] as const;
  const plot = p === "Day" ? "Focus" : m;
  const shift = (n: number) => {
    const d = move(day, p, n);
    select(d > today ? today : d);
  };
  const pickDay = (d: string) => {
    select(d);
    period("Day");
    window.scrollTo({ top: 0 });
  };
  const gap = (new Date(year[0].date + "T12:00").getDay() + 6) % 7;
  const best = records[1];
  const monthly =
    p === "Year"
      ? Array.from(new Set(year.map((r) => r.date.slice(0, 7))))
      : [day.slice(0, 7)];
  const actions = advice(s, prev);
  return (
    <div className="la">
      <div className="laRow laTools">
        <div className="laTabs">
          {periods.map((k) => (
            <button
              key={k}
              className={k === p ? "active" : ""}
              onClick={() => period(k)}
            >
              {k}
            </button>
          ))}
        </div>
        <div className="laRow">
          <button
            aria-label="Earlier period"
            disabled={first <= "1900-01-01"}
            onClick={() => shift(-1)}
          >
            ‹
          </button>
          <b>{title}</b>
          <button
            aria-label="Later period"
            onClick={() => shift(1)}
            disabled={move(day, p, 1) > today}
          >
            ›
          </button>
          <input
            type="date"
            aria-label="Explore date"
            min="1900-01-01"
            max={today}
            value={day}
            onChange={(e) => {
              const d = e.target.value;
              if (d.length === 10 && d >= "1900-01-01" && d <= today) select(d);
            }}
          />
          <button onClick={() => select(today)}>Today</button>
        </div>
        <div className="laRow">
          <button
            className="soft"
            aria-expanded={customize}
            onClick={() => custom(!customize)}
          >
            Widgets
          </button>
          <button
            className="primary"
            disabled={!ledger && !failed}
            onClick={() =>
              downloadReport(first, last, s, prev, ledger ? cur : "")
            }
          >
            ↓ Download PDF
          </button>
        </div>
      </div>
      {customize && (
        <div className="laCard laOptions">
          {widgets.map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={!hidden.includes(k)}
                onChange={() =>
                  patch({
                    hiddenWidgets: hidden.includes(k)
                      ? hidden.filter((v) => v !== k)
                      : [...hidden, k],
                  })
                }
              />
              {k}
            </label>
          ))}
          <button onClick={() => patch({ hiddenWidgets: [] })}>Show all</button>
          <small role="status">{status}</small>
        </div>
      )}
      <div className="laHero">
        <Panorama />
        <div
          className="laRing"
          style={{
            background:
              "conic-gradient(#7857c7 " + s.balance + "%, #ffffff70 0)",
          }}
        >
          <div>
            <Counter value={s.balance} />
            <small>/ 100</small>
          </div>
        </div>
        <div>
          <b>LIFE BALANCE</b>
          <h2>
            {s.active
              ? s.active +
                " of " +
                s.days +
                (s.days === 1 ? " day active" : " days active")
              : "Your first entry awaits"}
          </h2>
          <span>
            {s.active
              ? actions[0].split(". ")[0] + (s.peak === null ? "" : ".")
              : "Log a habit, finish a task or start a focus session."}
          </span>
        </div>
      </div>
      <details className="laInfo">
        <summary>How the score works · {span}</summary>Each day earns one point
        per area with a finished task, habit target met, completed-session focus
        time, flashcard review, journal entry or mood, and sleep or workout log.
        The score is the percentage of possible points across six areas. Blank
        days count as zero. This measures logging coverage only. Tasks use
        scheduled dates and habits use current targets. Previous period covers{" "}
        {b[0].date} to {b[b.length - 1].date}. PDF includes the selected
        currency’s total when available, even if its widget is hidden.
      </details>
      <div className="laStats">
        {stats.map(([name, n, old, unit], i) => (
          <div key={name}>
            <span>{name}</span>
            <h2>
              <Counter value={n} />
              {unit}
            </h2>
            <small>
              {(n > old ? "+" : "") +
                (n - old) +
                (unit === "%" ? " pts" : unit) +
                " vs previous"}
            </small>
            <svg viewBox="0 0 88 38" aria-hidden="true">
              {(() => {
                const values = series(
                  a,
                  p,
                  p === "Day"
                    ? "Focus"
                    : (["Tasks", "Focus", "Habits", "Reviews"] as Metric[])[i],
                ).map((r) => r.value);
                if ((p === "Day" && i !== 1) || values.length < 2) return null;
                const line = values
                  .map(
                    (v, j) =>
                      (j * 88) / Math.max(1, values.length - 1) +
                      "," +
                      (35 - (v * 30) / Math.max(...values, 1)),
                  )
                  .join(" ");
                return (
                  <>
                    <polygon
                      points={"0,38 " + line + " 88,38"}
                      fill="currentColor"
                      opacity=".14"
                    />
                    <polyline
                      points={line}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                    />
                  </>
                );
              })()}
            </svg>
          </div>
        ))}
      </div>
      <div className="laGrid">
        {block(
          "Trends",
          <>
            <div className="laRow">
              <h2>{p === "Day" ? "Focus by hour" : "Activity trends"}</h2>
              {p !== "Day" && (
                <select
                  aria-label="Chart metric"
                  value={m}
                  onChange={(e) => metric(e.target.value as Metric)}
                >
                  {metrics.map((k) => (
                    <option key={k} disabled={k === "Spending" && !ledger}>
                      {k}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <Plot
              key={span + plot + p}
              a={a}
              b={b}
              p={p}
              m={plot}
              currency={cur}
            />
            <small>
              {b[0].date} to {b[b.length - 1].date} · previous {p.toLowerCase()}
            </small>
          </>,
        )}
        {block(
          "Balance",
          <>
            <h2>Balance wheel</h2>
            <Wheel s={s} prev={prev} />
          </>,
        )}
        {block(
          "Activity",
          <>
            <div className="laRow">
              <h2>Activity in {day.slice(0, 4)}</h2>
              <small>
                {year.filter(activity).length} active days · Select a day to
                explore
              </small>
            </div>
            <div className="laScroll">
              <div className="laMonths">
                {Array.from({ length: 12 }, (_, i) => (
                  <span key={i}>
                    {new Date(2024, i, 1).toLocaleDateString("en", {
                      month: "short",
                    })}
                  </span>
                ))}
              </div>
              <div className="laHeat">
                {Array.from({ length: gap }, (_, i) => (
                  <span key={i} />
                ))}
                {year.map((r) => (
                  <button
                    key={r.date}
                    data-level={activity(r)}
                    title={r.date + " · " + activity(r) + " areas"}
                    aria-label={
                      "Explore " + r.date + " · " + activity(r) + " areas"
                    }
                    onClick={() => pickDay(r.date)}
                  />
                ))}
              </div>
            </div>
            <div className="laScale">
              0 areas{" "}
              {axes.map((k, i) => (
                <i key={k} data-level={i + 1} />
              ))}{" "}
              6 areas
            </div>
          </>,
          true,
        )}
        {block(
          "Report",
          <>
            <h2>
              {p === "Year"
                ? "Year in review"
                : p === "Week"
                  ? "Weekly life report"
                  : p === "Month"
                    ? "Monthly life report"
                    : "Daily life report"}
            </h2>
            <p>
              {s.done} of {s.tasks} tasks completed · {s.sessions} focus
              sessions · {s.milestones} milestones
            </p>
            {actions.map((t) => (
              <p key={t}>{t}</p>
            ))}
            <small>
              Workload reminders use a threshold of three days with four focus
              hours each. They cannot assess burnout.
            </small>
          </>,
        )}
        {block(
          "Assistant",
          <Coach
            key={span + p + cur}
            s={s}
            prev={prev}
            period={span}
            owner={owner}
            cur={ledger ? cur : ""}
          />,
        )}
        {block(
          "Habits",
          <>
            <h2>Habit consistency</h2>
            {db.habits.map((h) => {
              const n = a.filter(
                (r) => db.days[r.date]?.values[h.id] >= h.target,
              ).length;
              return (
                <div key={h.id}>
                  <div className="laRow">
                    <b>{h.name}</b>
                    <small>
                      {n} / {s.days} days
                    </small>
                  </div>
                  <progress value={n} max={s.days} />
                </div>
              );
            })}
          </>,
        )}
        {block(
          "Study",
          <>
            <h2>Study & focus</h2>
            <h3>{minutes(s.focus)}</h3>
            <p>
              {s.sessions} completed sessions · {s.interruptions} distractions
            </p>
            <p>
              {s.passed} of {s.reviews} reviews recalled ·{" "}
              {s.reviews ? pct(s.passed, s.reviews) + "%" : "—"}
            </p>
            <small>
              Reviews count each attempt. Focus minutes follow the hour worked.
              Sessions follow the finish date.
            </small>
          </>,
        )}
        {block(
          "Wellness",
          <>
            <h2>Sleep & focus</h2>
            <h3>
              {s.sleep === null
                ? "No sleep logged"
                : minutes(s.sleep) + " average"}
            </h3>
            <p>
              {s.nights} nights · {s.workout} workout minutes
            </p>
            <p>
              {s.correlation === null
                ? "Log five or more days with both sleep and focus, with variation in each, to see a correlation."
                : "Pearson r = " +
                  s.correlation +
                  " across " +
                  s.pairs +
                  " paired days. Association alone cannot establish cause."}
            </p>
          </>,
        )}
        {block(
          "Finance",
          <>
            <div className="laRow">
              <h2>Spending</h2>
              {ledger && (
                <select
                  aria-label="Report currency"
                  value={cur}
                  onChange={(e) => choose(e.target.value)}
                >
                  {[
                    ...new Set([cur, ...ledger.wallets.map((w) => w.currency)]),
                  ].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              )}
            </div>
            {ledger ? (
              <>
                <h3>
                  {cur} {price(s.spent)}
                </h3>
                <p>
                  Previous · {cur} {price(prev.spent)}
                </p>
                <small>
                  Recorded expenses only. Each currency is shown separately.
                </small>
                {p !== "Day" && !hidden.includes("Trends") && (
                  <button
                    className="soft"
                    onClick={() => {
                      metric("Spending");
                      document.querySelector(".laTrends")?.scrollIntoView();
                    }}
                  >
                    Show spending trend ↑
                  </button>
                )}
              </>
            ) : (
              <p>
                {failed
                  ? "Finance unavailable. Reload to retry."
                  : "Loading finance…"}
              </p>
            )}
          </>,
        )}
        {block(
          "Goals",
          <>
            <h2>Goal forecast · today</h2>
            <p>Based on the last 28 days at a constant milestone pace.</p>
            {!goals.length && (
              <small>Add a goal and milestones to see a projection.</small>
            )}
            {goals.map((g, i) => (
              <div key={i}>
                <b>
                  {g.title} · {g.done}/{g.total}
                </b>
                <p>
                  {!g.total
                    ? "No milestones"
                    : g.done === g.total
                      ? "All milestones complete"
                      : g.eta
                        ? g.eta +
                          (g.eta > g.due ? " · after deadline" : " · on track")
                        : "No recent completions to project"}{" "}
                  · Due {g.due}
                </p>
              </div>
            ))}
          </>,
        )}
        {block(
          "Records",
          <>
            <h2>Personal records</h2>
            <p>Best days across all saved history</p>
            {records.map((r, i) =>
              r ? (
                <button key={i} onClick={() => pickDay(r.date)}>
                  {
                    [
                      r.done + " tasks",
                      Math.round(r.focus) + " min of focus",
                      r.reviews + " reviews",
                    ][i]
                  }{" "}
                  · {r.date} ↗
                </button>
              ) : (
                <p key={i}>No {["task", "focus", "review"][i]} record yet</p>
              ),
            )}
            {(s.milestones > 0 ||
              (best && best.date >= first && best.date <= last)) && (
              <div className="laAward">
                ✦{" "}
                {s.milestones
                  ? s.milestones + " milestones reached"
                  : "Your strongest focus day is here!"}
              </div>
            )}
          </>,
        )}
        {block(
          "Review",
          <>
            <h2>Monthly achievements</h2>
            {monthly.map((month) => {
              const t = totals(
                year.filter((r) => r.date.startsWith(month)),
                db.habits.length,
              );
              return (
                <button
                  key={month}
                  onClick={() => {
                    period("Month");
                    select(month + "-01");
                    window.scrollTo({ top: 0 });
                  }}
                >
                  {month} · {t.done} tasks · {t.hits} habit targets ·{" "}
                  {t.milestones} milestones · {t.focus} focus minutes ↗
                </button>
              );
            })}
          </>,
          true,
        )}
      </div>
    </div>
  );
}
