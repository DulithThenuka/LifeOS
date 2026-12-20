import { useState } from "react";
import { type Day, type Workspace, empty, stamp, dateKey } from "./planner";
import {
  average,
  changeHabit,
  duration,
  fresh,
  lengthOfSleep,
  progress,
  recommend,
  rowsFor,
  weeklyCSV,
  type WellnessLog,
} from "./wellbeing";
import { WellnessEdit, type Editor } from "./WellnessEdit";
import { Water, Breathe } from "./Garden";
import "./wellness.css";

function Stillness() {
  return (
    <svg className="stillness" viewBox="0 0 360 295" aria-hidden="true">
      <defs>
        <linearGradient id="dawn8" x2="0" y2="1">
          <stop stopColor="#ffeac6" />
          <stop offset="1" stopColor="#f2b7ba" />
        </linearGradient>
        <linearGradient id="robe8" x2=".8" y2=".5">
          <stop stopColor="#8767cd" />
          <stop offset="1" stopColor="#564293" />
        </linearGradient>
      </defs>
      <circle cx="180" cy="148" r="126" fill="url(#dawn8)" />
      <circle
        cx="180"
        cy="148"
        r="139"
        stroke="currentColor"
        opacity=".22"
        fill="none"
        strokeDasharray="2 6"
      />
      <g fill="#fff6de">
        <path d="M24 110q14-12 27-8 24-30 49-1 14-2 28 9zM249 82q11-11 22-8 14-24 35 0 15-3 25 8Z" />
      </g>
      <path d="M8 212 94 125l58 49 96-54 105 94z" fill="#c9b4de" />
      <path d="M14 214 80 171l51 16 56-34 102 17 70 52z" fill="#a395d1" />
      <path
        d="M4 224Q71 175 154 204T355 215Q308 253 180 258T4 224"
        fill="#7462ac"
      />
      <ellipse cx="180" cy="244" rx="143" ry="20" fill="#534484" />
      <path
        d="M67 224Q41 216 32 180Q65 187 67 224M67 224Q47 163 72 142Q93 190 67 224M293 225Q283 182 316 160Q320 199 293 225M294 224Q271 218 270 182Q295 194 294 224"
        fill="#447d7c"
      />
      <path
        d="M145 109Q127 83 149 58Q153 43 168 42Q159 16 180 14Q204 16 193 43Q235 57 214 107L225 165H137Z"
        fill="#392c5f"
      />
      <path
        d="M168 93V113L150 121L182 150L211 120L191 111V93Z"
        fill="#c87763"
      />
      <path
        d="M155 66Q155 104 180 107Q207 103 205 69Q184 70 173 53Z"
        fill="#e99b78"
      />
      <path
        d="M162 80q5 5 10 0m15 0q5 5 10 0M174 94q6 4 12 0"
        fill="none"
        stroke="#602f44"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M149 118Q126 121 121 157L108 184L76 193Q55 184 63 199Q76 209 94 204L122 199Q134 192 147 161M211 118Q234 121 239 157L252 184L284 193Q305 184 297 199Q284 209 266 204L238 199Q226 192 213 161"
        fill="#e99b78"
      />
      <path
        d="M157 114Q180 143 203 114L222 122Q205 172 216 205H144Q155 170 138 122Z"
        fill="url(#robe8)"
      />
      <path
        d="M144 190Q179 201 216 190L220 211Q284 181 288 211Q298 241 213 244L180 236L150 244Q62 244 72 211Q81 182 139 211Z"
        fill="#382a61"
      />
      <path
        d="M121 208Q176 230 237 239M235 208L174 230"
        stroke="#7663ab"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
      <g className="wellSpark" fill="#fff4c6">
        <path d="M180 139Q181 151 193 152Q181 154 180 166Q178 154 167 152Q178 151 180 139Z" />
        <circle cx="113" cy="73" r="4" />
        <circle cx="248" cy="104" r="4" />
      </g>
    </svg>
  );
}
const metrics = {
  sleep: "Sleep duration",
  quality: "Sleep quality",
  water: "Water",
  movement: "Movement",
  mind: "Mindfulness",
  stress: "Stress",
  weight: "Weight",
  waist: "Waist",
  chest: "Chest",
  hips: "Hips",
  kcal: "Meal energy",
  protein: "Protein",
};
type Metric = keyof typeof metrics;
const units: Record<Metric, string> = {
  sleep: "",
  quality: "/5",
  water: " glasses",
  movement: " min",
  mind: " min",
  stress: "/5",
  weight: " kg",
  waist: " cm",
  hips: " cm",
  chest: " cm",
  kcal: " kcal",
  protein: " g",
};
export function Wellness({
  db,
  date,
  today,
  update,
  select,
  xp,
}: {
  db: Workspace;
  date: string;
  today: string;
  update: (d: Partial<Day>) => void;
  select: (d: string) => void;
  xp: number;
}) {
  const [form, edit] = useState<Editor>(),
    [tab, open] = useState("Daily"),
    [metric, chart] = useState<Metric>("sleep"),
    [message, notice] = useState("");
  const day = db.days[date] ?? empty(),
    log = day.wellbeing ?? fresh(),
    future = date > today;
  const rows = rowsFor(db, date),
    r = rows.find((x) => x.date === date)!;
  const habits = db.habits.filter((h) => [0, 2, 3].includes(h.id)),
    water = habits.find((h) => h.id === 0);
  const value = (key: Metric, n?: number) =>
    n === undefined
      ? "—"
      : key === "sleep"
        ? duration(Math.round(n))
        : n + units[key];
  const avg = average(
    rows.filter((x) => x.date <= today).map((x) => x[metric]),
  );
  const max = Math.max(
    metric === "quality" || metric === "stress" ? 5 : 1,
    ...rows.map((x) => x[metric] ?? 0),
  );
  function save(next: WellnessLog) {
    if (future) return;
    if (
      [next.meals, next.workouts, next.sessions].some(
        (list) => list.length > 100,
      )
    ) {
      notice("Limit reached. Edit or remove an existing entry first.");
      edit(undefined);
      return;
    }
    update(progress(day, next, db));
    edit(undefined);
    notice("");
  }
  function session(name: string, minutes: number) {
    save({
      ...log,
      sessions: [...log.sessions, { name, minutes, id: crypto.randomUUID() }],
    });
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + weeklyCSV(db, date)], {
        type: "text/csv;charset=utf-8",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "LifeOS-wellness-" + rows[0].date + ".csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  function viewMetric(key: Metric) {
    chart(key);
    open("Weekly report");
  }
  function moveWeek(delta: number) {
    const d = new Date(date + "T12:00");
    d.setDate(d.getDate() + delta);
    select(dateKey(d));
  }
  const chartCard = (
    <article className="wellTrend">
      <div className="row">
        <h3>Weekly trends</h3>
        <select
          aria-label="Trend metric"
          value={metric}
          onChange={(e) => chart(e.target.value as Metric)}
        >
          {Object.entries(metrics).map(([k, v]) => (
            <option value={k} key={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <p>
        {rows[0].date} — {rows[6].date} · Average {value(metric, avg)}
      </p>
      <div className="wellBars">
        {rows.map((x) => (
          <button
            key={x.date}
            disabled={x.date > today}
            aria-pressed={x.date === date}
            onClick={() => select(x.date)}
            title={x.date + " · " + value(metric, x[metric])}
          >
            <small>{x.date > today ? "—" : value(metric, x[metric])}</small>
            <i>
              <span
                style={{
                  height:
                    (x.date > today ? 0 : (x[metric] ?? 0) / max) * 100 + "%",
                }}
              />
            </i>
            {new Date(x.date + "T12:00").toLocaleDateString("en-US", {
              weekday: "short",
            })}
          </button>
        ))}
      </div>
      <small>
        Choose a day to inspect it. Dashes mean no reading. Movement and
        mindfulness include garden minutes.
      </small>
    </article>
  );
  const insight = (
    <article className="wellTip">
      <h3>✦ Your next step</h3>
      <p>
        {future
          ? "Choose a logged day to see a suggestion."
          : recommend(db, date)}
      </p>
      <small>
        Local habit model · Uses up to 60 previous logged days. No medical
        assessment.
      </small>
    </article>
  );
  const practice = (
    <article>
      <div className="row">
        <h3>Mindfulness log</h3>
        <button
          className="soft"
          disabled={future}
          onClick={() => edit({ kind: "Practice" })}
        >
          Log practice
        </button>
      </div>
      {log.sessions.map((s) => (
        <button
          key={s.id}
          className="wellLine"
          onClick={() => edit({ kind: "Practice", id: s.id })}
        >
          {s.name}
          <small>{duration(s.minutes)}</small>
        </button>
      ))}
      <p>
        {r.mind} min today · Includes {log.manual?.[3] ?? day.values[3] ?? 0}{" "}
        manual garden minutes.
      </p>
    </article>
  );
  return (
    <section className="wellHub">
      <div className="wellTabs">
        {["Daily", "Mind studio", "Weekly report"].map((t) => (
          <button key={t} aria-pressed={t === tab} onClick={() => open(t)}>
            {t}
          </button>
        ))}
        <small>Garden · {xp} XP</small>
      </div>
      {message && <p role="alert">{message}</p>}
      {future && (
        <div className="wellNotice">
          Logging opens on {date}.{" "}
          <button className="soft" onClick={() => select(today)}>
            Return to today
          </button>
        </div>
      )}
      {tab === "Daily" && !future && (
        <>
          <div className="wellHero">
            <div className="wellIntro">
              <small>DAILY RHYTHM</small>
              <h2>
                {habits.filter((h) => day.values[h.id] >= h.target).length} of{" "}
                {habits.length} goals in bloom
              </h2>
              <p>
                Water, movement and mindfulness share progress with your garden.
              </p>
              <div className="wellRings">
                {habits.map((h) => {
                  const n =
                    h.id === 2
                      ? r.movement
                      : h.id === 3
                        ? r.mind
                        : (r.water ?? 0);
                  return (
                    <button
                      key={h.id}
                      aria-label={"View " + h.name + " trend"}
                      onClick={() =>
                        viewMetric(
                          h.id === 0
                            ? "water"
                            : h.id === 2
                              ? "movement"
                              : "mind",
                        )
                      }
                    >
                      <div>
                        <svg viewBox="0 0 100 100">
                          <circle cx="50" cy="50" r="42" />
                          <circle
                            className={"wellArc arc" + h.id}
                            opacity={n === 0 ? 0 : 1}
                            pathLength="100"
                            strokeDasharray="100"
                            strokeDashoffset={
                              100 - 100 * Math.min(1, n / h.target)
                            }
                            cx="50"
                            cy="50"
                            r="42"
                          />
                        </svg>
                        <b>{n}</b>
                      </div>
                      {h.name}
                      <small>
                        of {h.target} {h.unit}
                      </small>
                    </button>
                  );
                })}
              </div>
            </div>
            <Stillness />
          </div>
          <div className="wellCards">
            <article className="wellSleep">
              <div className="row">
                <h3>Sleep</h3>
                <button
                  className="soft"
                  onClick={() => edit({ kind: "Sleep" })}
                >
                  {log.sleep ? "Edit sleep" : "Log sleep"}
                </button>
              </div>
              <div className="wellNumber">
                {log.sleep ? duration(lengthOfSleep(log.sleep)) : "—"}
              </div>
              <small>
                {log.sleep
                  ? stamp(log.sleep.bed) +
                    " → " +
                    stamp(log.sleep.wake) +
                    " · Quality " +
                    log.sleep.quality +
                    "/5"
                  : "Log the night ending on this date."}
              </small>
              <button
                className="wellLink"
                onClick={() => viewMetric("quality")}
              >
                Sleep quality trend →
              </button>
            </article>
            <article>
              <h3>Mood & stress</h3>
              <div className="wellScale">
                {["Rough", "Low", "Okay", "Good", "Great"].map((m) => (
                  <button
                    key={m}
                    aria-pressed={day.mood === m}
                    onClick={() => update({ mood: day.mood === m ? "" : m })}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <small>Stress · 1 low to 5 high</small>
              <div className="wellScale">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    aria-label={"Stress " + n}
                    aria-pressed={log.stress === n}
                    onClick={() =>
                      save({ ...log, stress: log.stress === n ? undefined : n })
                    }
                  >
                    {n}
                  </button>
                ))}
              </div>
            </article>
            <article>
              <div className="row">
                <h3>Body metrics</h3>
                <button className="soft" onClick={() => edit({ kind: "Body" })}>
                  Measure
                </button>
              </div>
              <div className="wellBody">
                {(["weight", "waist", "chest", "hips"] as const).map((k) => (
                  <button key={k} onClick={() => viewMetric(k)}>
                    <small>{metrics[k]}</small>
                    {value(k, r[k])}
                  </button>
                ))}
              </div>
            </article>
          </div>
          <div className="wellColumns">
            <div>
              <article>
                <div className="row">
                  <h3>Nutrition</h3>
                  <button
                    className="soft"
                    onClick={() => edit({ kind: "Meal" })}
                  >
                    Add meal
                  </button>
                </div>
                <p>
                  {r.meals} meals · {value("kcal", r.kcal)} ·{" "}
                  {value("protein", r.protein)} protein
                </p>
                {log.meals.map((m) => (
                  <button
                    key={m.id}
                    className="wellLine"
                    onClick={() => edit({ kind: "Meal", id: m.id })}
                  >
                    <span>
                      {m.name}
                      <small>{m.kind}</small>
                    </span>
                    <small>
                      {value("kcal", m.kcal)} · {value("protein", m.protein)}
                    </small>
                  </button>
                ))}
                <small>
                  Totals include only the nutrition values you enter.
                </small>
              </article>
              <article>
                <div className="row">
                  <h3>Workouts</h3>
                  <button
                    className="soft"
                    onClick={() => edit({ kind: "Workout" })}
                  >
                    Add workout
                  </button>
                </div>
                <p>
                  {r.movement} min · Includes{" "}
                  {log.manual?.[2] ?? day.values[2] ?? 0} manual garden minutes
                </p>
                {log.workouts.map((w) => (
                  <button
                    key={w.id}
                    className="wellLine"
                    onClick={() => edit({ kind: "Workout", id: w.id })}
                  >
                    {w.name}
                    <small>
                      {w.effort} · {duration(w.minutes)}
                    </small>
                  </button>
                ))}
              </article>
              {practice}
            </div>
            <div>
              {water && (
                <Water
                  value={r.water ?? 0}
                  target={water.target}
                  disabled={false}
                  change={(n) => update(changeHabit(day, 0, water.target, n))}
                />
              )}
              {insight}
            </div>
          </div>
          {chartCard}
        </>
      )}
      {tab === "Mind studio" && !future && (
        <>
          <div className="wellNotice">
            Choose a timer and follow the prompts at a comfortable pace. After
            finishing, select Log completed session to credit your garden.
            Leaving this view resets the timers.
          </div>
          <div className="wellColumns">
            <Breathe
              key={"b" + date}
              onLog={(n) => session("Guided breathing", n)}
            />
            <Breathe
              key={"m" + date}
              meditation
              onLog={(n) => session("Meditation", n)}
            />
          </div>
          {practice}
        </>
      )}
      {tab === "Weekly report" && (
        <>
          <div className="row wellWeek">
            <button className="soft" onClick={() => moveWeek(-7)}>
              ← Previous week
            </button>
            <button className="primary" onClick={download}>
              Download weekly CSV
            </button>
            <button className="soft" onClick={() => moveWeek(7)}>
              Next week →
            </button>
          </div>
          {chartCard}
          <div className="wellCards">
            {(
              [
                "sleep",
                "quality",
                "water",
                "movement",
                "mind",
                "stress",
              ] as Metric[]
            ).map((k) => {
              const samples = rows.filter(
                (x) => x.date <= today && x[k] !== undefined,
              );
              const total = k === "movement" || k === "mind" || k === "water";
              return (
                <button
                  className="wellSummary"
                  key={k}
                  onClick={() => chart(k)}
                >
                  <small>
                    {metrics[k]} · {total ? "total" : "average"}
                  </small>
                  <b>
                    {value(
                      k,
                      total
                        ? samples.reduce((s, x) => s + (x[k] ?? 0), 0)
                        : average(samples.map((x) => x[k])),
                    )}
                  </b>
                </button>
              );
            })}
          </div>
          <article className="wellTable">
            <h3>Daily records</h3>
            <div>
              <table>
                <thead>
                  <tr>
                    {[
                      "Date",
                      "Sleep",
                      "Water",
                      "Meals",
                      "Workouts",
                      "Weight",
                      "Mood",
                      "Stress",
                    ].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows
                    .filter((x) => x.date <= today)
                    .map((x) => (
                      <tr key={x.date}>
                        <td>
                          <button
                            onClick={() => {
                              select(x.date);
                              open("Daily");
                            }}
                          >
                            {x.date}
                          </button>
                        </td>
                        <td>{value("sleep", x.sleep)}</td>
                        <td>{x.water ?? "—"}</td>
                        <td>{x.meals}</td>
                        <td>{x.workouts}</td>
                        <td>{value("weight", x.weight)}</td>
                        <td>{x.mood || "—"}</td>
                        <td>{x.stress ?? "—"}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </article>
          {insight}
        </>
      )}
      {form && !future && (
        <WellnessEdit
          key={date}
          editor={form}
          log={log}
          save={save}
          close={() => edit(undefined)}
        />
      )}
    </section>
  );
}
