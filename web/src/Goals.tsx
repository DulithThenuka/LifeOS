import { useState, useRef, useEffect, type FormEvent } from "react";
import {
  cards,
  daysUntil,
  lane,
  lanes,
  offset,
  outline,
  parseSteps,
  report,
  schedule,
  type Goal,
  type Card,
} from "./goalLogic";
import { stamp, type Workspace } from "./planner";

function Summit({ theme = 0 }: { theme?: number }) {
  return (
    <svg
      className={"summit s" + theme}
      viewBox="0 0 520 250"
      aria-hidden="true"
    >
      <circle cx="325" cy="108" r="91" fill="#fff8dd" opacity=".35" />
      <circle cx="325" cy="108" r="63" fill="#ffe1a6" />
      <path
        fill="#fff"
        opacity=".72"
        d="M72 87q9-12 23-10q17-31 44-5q20-3 27 9l23 6ZM367 54q9-9 19-8q17-24 33 0q15-1 24 8Z"
      />
      <path
        fill="#c3b4e4"
        d="M0 207 117 113 209 177 261 151 342 177 444 93 540 167V260H0"
      />
      <path
        fill="#9787c9"
        d="M34 250 182 133 207 142 287 68 410 196 510 155 550 250Z"
      />
      <path fill="#6759a0" d="M164 250 287 68 410 196 531 250Z" />
      <path
        fill="#fff6ee"
        d="M223 127 287 68 345 128 304 108 300 124 281 98 250 126 256 113Z"
      />
      <path stroke="#433869" strokeWidth="3" d="M287 69V21" />
      <path fill="#e56968" d="M288 21q19-10 40 3l-10 8 10 10q-18-11-40-2Z" />
      <path fill="#53477d" d="M0 250Q85 166 209 202T522 151V260Z" />
      <path fill="#393363" d="M120 250Q339 164 520 222V260Z" />
      {[58, 92, 117, 391, 423, 445, 486, 512].map((x, i) => (
        <path
          key={x}
          transform={
            "translate(" +
            x +
            " " +
            (i < 3 ? 215 : 200) +
            ") scale(" +
            (0.55 + (i % 3) * 0.24) +
            ")"
          }
          fill="#403765"
          d="M0-71 15-34H9L22-11H15L29 16H-29L-15-11H-22L-9-34H-15Z"
        />
      ))}
      <path
        d="M60 246Q105 203 185 200T287 68"
        fill="none"
        stroke="#fff5d7"
        strokeWidth="2.5"
        strokeDasharray="4 6"
      />
      {[
        [103, 219],
        [196, 199],
        [263, 154],
      ].map(([x, y]) => (
        <circle
          key={x}
          cx={x}
          cy={y}
          r="6"
          fill="#ffd784"
          stroke="white"
          strokeWidth="2"
        />
      ))}
    </svg>
  );
}
const fmt = (d: string) =>
  new Date(d + "T12:00").toLocaleDateString("en-GB", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
const keyOf = (t: Card) => t.day + "-" + t.id;
type Props = {
  initialId?: string;
  db: Workspace;
  today: string;
  date: string;
  owner: string;
  patch: (x: Partial<Workspace>) => void;
  planner: (day: string) => void;
};
export function Goals({
  initialId,
  db,
  today,
  date,
  owner,
  patch,
  planner,
}: Props) {
  const goals = db.goals ?? [];
  const [selected, pick] = useState<Card>();
  const [id, choose] = useState(initialId || ""),
    [tab, show] = useState("Timeline"),
    [project, filter] = useState("");
  const [modal, open] = useState(""),
    [draft, write] = useState(""),
    [info, status] = useState(""),
    [busy, wait] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    request = useRef<AbortController | null>(null);
  const [month, monthly] = useState(false),
    [party, celebrate] = useState("");
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    return () => {
      request.current?.abort();
      request.current = null;
    };
  }, [modal]);
  useEffect(() => {
    if (party) {
      const t = setTimeout(() => celebrate(""), 3500);
      return () => clearTimeout(t);
    }
  }, [party]);
  const g = goals.find((x) => x.id === id) ?? goals[0],
    all = cards(db),
    list = all.filter((t) => t.milestone.goal === g?.id);
  const projects = [...new Set(list.map((t) => t.milestone.project))];
  const visible = list.filter(
    (t) => !project || t.milestone.project === project,
  );
  const done = list.filter((t) => t.done).length,
    percent = list.length ? Math.round((done / list.length) * 100) : 0;
  const remaining = g ? daysUntil(today, g.due) : 0;
  const rows = report(visible, date, month),
    total = rows.reduce((s, r) => s + r.done, 0),
    peak = Math.max(1, ...rows.map((r) => r.done));
  function select(value: string) {
    choose(value);
    filter("");
    show("Timeline");
  }
  function start(kind: string) {
    write("");
    status("");
    wait(false);
    open(kind);
  }
  function move(t: Card, to: number) {
    const data = db.days[t.day];
    patch({
      days: {
        ...db.days,
        [t.day]: {
          ...data,
          tasks: data.tasks.map((a) =>
            a.id === t.id
              ? {
                  ...a,
                  done: to === 2,
                  milestone: { ...t.milestone, doing: to === 1 },
                }
              : a,
          ),
        },
      },
    });
    if (to === 2 && !t.done)
      celebrate(
        done + 1 === list.length
          ? "Goal achieved! " + g.title
          : "Milestone complete!",
      );
  }
  function remove() {
    if (
      !confirm(
        "Remove this goal and its XP? Planner tasks will stay as ordinary tasks.",
      )
    )
      return;
    const days = { ...db.days };
    for (const t of list)
      days[t.day] = {
        ...days[t.day],
        tasks: days[t.day].tasks.map((a) =>
          a.id === t.id ? { ...a, milestone: undefined } : a,
        ),
      };
    patch({ days, goals: goals.filter((x) => x.id !== g.id) });
    select("");
    open("");
  }
  async function generate() {
    const ctrl = new AbortController();
    request.current = ctrl;
    wait(true);
    status("Planning your milestones…");
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        signal: ctrl.signal,
        headers: {
          "Content-Type": "application/json",
          "X-LifeOS": "3",
          "X-Workspace": owner,
        },
        body: JSON.stringify({
          message:
            "Goal breakdown. Give 4 concrete steps in order, one per line, each under 90 characters.",
          context: JSON.stringify({
            title: g.title,
            measure: g.measure,
            approach: g.approach,
            due: g.due,
          }),
          history: "",
          language: "en",
        }),
      });
      const result = await res.json(),
        lines = parseSteps(result.text ?? "");
      if (!res.ok || lines.length < 2) throw Error();
      if (!ctrl.signal.aborted) {
        write(lines.join("\n"));
        status("Groq draft · Review before adding.");
      }
    } catch {
      if (request.current === ctrl) {
        write(outline(g).join("\n"));
        status("Groq unavailable · Local draft ready for review.");
      }
    } finally {
      clearTimeout(timer);
      if (request.current === ctrl) wait(false);
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget),
      get = (k: string) => String(data.get(k) ?? "").trim();
    if (modal === "Move to project" && selected) {
      const group = get("project");
      if (!group) return status("Enter a project name.");
      const data = db.days[selected.day];
      patch({
        days: {
          ...db.days,
          [selected.day]: {
            ...data,
            tasks: data.tasks.map((t) =>
              t.id === selected.id
                ? { ...t, milestone: { ...selected.milestone, project: group } }
                : t,
            ),
          },
        },
      });
      filter(group);
    } else if (modal === "New goal" || modal === "Edit goal") {
      const edit = modal === "Edit goal";
      const next: Goal = {
        id: edit ? g.id : crypto.randomUUID(),
        title: get("title"),
        measure: get("measure"),
        approach: get("approach"),
        why: get("why"),
        due: get("due"),
        term: get("term"),
        area: get("area"),
        vision: get("vision"),
        theme: +get("theme"),
      };
      if (!next.title || !next.measure || !next.approach || !next.why)
        return status("Fill in all four SMART fields.");
      patch({
        goals: edit
          ? goals.map((x) => (x.id === g.id ? next : x))
          : [...goals, next],
      });
      select(next.id);
    } else {
      const group = get("project"),
        single = modal === "Add milestone",
        titles = single
          ? [get("title")]
          : get("draft")
              .split("\n")
              .map((s) => s.trim())
              .filter(Boolean);
      if (
        !group ||
        !titles.length ||
        titles.length > 6 ||
        titles.some((s) => !s || s.length > 100)
      )
        return status(
          "Enter a project and 1–6 titles of up to 100 characters each.",
        );
      const start = get("day"),
        span = daysUntil(start, g.due);
      if (span < 0) return status("Extend the goal deadline first.");
      const steps = titles.map((title, i) => ({
        title,
        min: +get("min"),
        day: offset(
          start,
          Math.floor((span * i) / Math.max(1, titles.length - 1)),
        ),
      }));
      patch({ days: schedule(db, g, group, steps) });
      filter(group);
      if (tab !== "Board") show("Timeline");
    }
    open("");
  }
  function item(t: Card, drag = false) {
    return (
      <article
        key={keyOf(t)}
        draggable={drag}
        onDragStart={(e) => e.dataTransfer.setData("text/plain", keyOf(t))}
        className={"gItem lane" + lane(t)}
      >
        <button
          className="gCheck"
          aria-label={(t.done ? "Reopen " : "Complete ") + t.title}
          onClick={() => move(t, t.done ? 0 : 2)}
        >
          {t.done ? "✓" : "○"}
        </button>
        <div>
          <button
            className="gProject"
            aria-label={"Move " + t.title + " to project"}
            title="Move to project"
            onClick={() => {
              pick(t);
              start("Move to project");
            }}
          >
            <small>{t.milestone.project} ⌄</small>
          </button>
          <b>{t.title}</b>
          <button className="gLink" onClick={() => planner(t.day)}>
            {fmt(t.day)} · {t.time === null ? "Unscheduled" : stamp(t.time)} ·{" "}
            {t.min} min ↗
          </button>
        </div>
        <select
          aria-label={"Status of " + t.title}
          value={lane(t)}
          onChange={(e) => move(t, +e.target.value)}
        >
          {lanes.map((s, i) => (
            <option key={s} value={i}>
              {s}
            </option>
          ))}
        </select>
      </article>
    );
  }
  const edit = modal === "Edit goal" ? g : undefined;
  return (
    <section className="goals">
      <div className="gBar">
        <div className="gTabs">
          {["Timeline", "Board", "Vision board", "Reviews"].map((s) => (
            <button
              key={s}
              className={tab === s ? "active" : ""}
              onClick={() => show(s)}
            >
              {s}
            </button>
          ))}
        </div>
        <button
          className="primary"
          disabled={goals.length >= 100}
          onClick={() => start("New goal")}
        >
          + New goal
        </button>
      </div>
      {tab === "Vision board" && g ? (
        <div className="gVision">
          {goals.map((x) => (
            <button key={x.id} onClick={() => select(x.id)}>
              <Summit theme={x.theme} />
              <small>
                {x.area} · {fmt(x.due)}
              </small>
              <h2>{x.title}</h2>
              <p>{x.vision || x.why}</p>
            </button>
          ))}
        </div>
      ) : (
        <>
          {g && (
            <div className="gBar">
              <select
                aria-label="Select goal"
                value={g.id}
                onChange={(e) => select(e.target.value)}
              >
                {goals.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title}
                  </option>
                ))}
              </select>
              <button className="soft" onClick={() => start("Edit goal")}>
                Edit goal
              </button>
            </div>
          )}
          <div className="gHero">
            <Summit theme={g?.theme} />
            <div>
              <small>{g ? g.area + "  ·  " + g.term : "Personal growth"}</small>
              <h2>{g?.title ?? "What’s your next summit?"}</h2>
              {g ? (
                <>
                  <p>{g.measure}</p>
                  <div
                    className="gMeter"
                    role="progressbar"
                    aria-label="Goal progress"
                    aria-valuenow={percent}
                  >
                    <i style={{ width: percent + "%" }} />
                  </div>
                  <b>
                    {percent}% · {done} of {list.length} milestones
                  </b>
                  <p>
                    {fmt(g.due)} ·{" "}
                    {list.length && done === list.length
                      ? "Achieved"
                      : remaining < 0
                        ? -remaining + " days overdue"
                        : remaining
                          ? remaining + " days left"
                          : "Due today"}
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Set a goal, turn it into milestones and find time for each
                    one in your calendar.
                  </p>
                  <button className="primary" onClick={() => start("New goal")}>
                    Create your first goal
                  </button>
                </>
              )}
            </div>
          </div>
          {g && (
            <>
              <div className="gBar">
                <h2>
                  {tab === "Timeline"
                    ? "Milestones"
                    : tab === "Board"
                      ? "Project board"
                      : "Progress review"}
                </h2>
                <select
                  aria-label="Filter projects"
                  value={project}
                  onChange={(e) => filter(e.target.value)}
                >
                  <option value="">All projects</option>
                  {projects.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                {tab !== "Reviews" && (
                  <>
                    <button
                      className="soft"
                      disabled={remaining < 0}
                      onClick={() => start("Goal breakdown")}
                    >
                      ✦ Break down goal
                    </button>
                    <button
                      className="primary"
                      disabled={remaining < 0}
                      onClick={() => start("Add milestone")}
                    >
                      + Milestone
                    </button>
                  </>
                )}
              </div>
              {remaining < 0 && (
                <p>Extend the deadline in Edit goal to add more milestones.</p>
              )}
              {tab === "Board" ? (
                <div className="gBoard">
                  {lanes.map((s, i) => (
                    <section
                      key={s}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const t = visible.find(
                          (x) =>
                            keyOf(x) === e.dataTransfer.getData("text/plain"),
                        );
                        if (t) move(t, i);
                      }}
                    >
                      <b>
                        {s} · {visible.filter((t) => lane(t) === i).length}
                      </b>
                      {visible
                        .filter((t) => lane(t) === i)
                        .map((t) => item(t, true))}
                    </section>
                  ))}
                </div>
              ) : tab === "Reviews" ? (
                <div className="gReview">
                  <div className="gBar">
                    <b>
                      {fmt(rows[0].date)} – {fmt(rows.at(-1)!.date)}
                    </b>
                    <button
                      className={!month ? "active" : ""}
                      onClick={() => monthly(false)}
                    >
                      Weekly
                    </button>
                    <button
                      className={month ? "active" : ""}
                      onClick={() => monthly(true)}
                    >
                      Monthly
                    </button>
                  </div>
                  <h2>
                    {total} completed · {rows.reduce((s, r) => s + r.due, 0)}{" "}
                    scheduled or due
                  </h2>
                  <div className="gChart">
                    {rows.map((r, i) => (
                      <div
                        key={r.date}
                        title={fmt(r.date) + " · " + r.done + " completed"}
                      >
                        <b>{r.done || ""}</b>
                        <i style={{ height: 4 + (100 * r.done) / peak }} />
                        <span>
                          {!month || i % 5 === 0 ? r.date.slice(-2) : " "}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p>
                    Completions by day. Use the date arrows above Goals to
                    review another period.
                  </p>
                  <b>Next step</b>
                  <p>
                    {visible.find((t) => !t.done)?.title ??
                      (visible.length
                        ? "All milestones complete. Capture your next ambition."
                        : "Add your first milestone.")}
                  </p>
                </div>
              ) : (
                <div className="gTimeline">
                  {visible.length ? (
                    visible.map((t) => item(t))
                  ) : (
                    <p>
                      Start with a milestone or preview a breakdown. Each step
                      becomes a Planner task.
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}
      {party && (
        <div role="status" className="gParty">
          ✦ {party} ✦
        </div>
      )}
      {modal && (
        <dialog ref={dialog} onCancel={() => open("")}>
          <form onSubmit={submit}>
            <div className="gBar">
              <h2>{modal}</h2>
              <button type="button" aria-label="Close" onClick={() => open("")}>
                ✕
              </button>
            </div>
            {modal === "New goal" || edit ? (
              <>
                <label>
                  Specific goal
                  <input
                    name="title"
                    required
                    maxLength={80}
                    defaultValue={edit?.title}
                    placeholder="Build my developer portfolio"
                  />
                </label>
                <label>
                  Measurable outcome
                  <input
                    name="measure"
                    required
                    maxLength={120}
                    defaultValue={edit?.measure}
                    placeholder="Publish three working projects"
                  />
                </label>
                <label>
                  Achievable plan
                  <input
                    name="approach"
                    required
                    maxLength={120}
                    defaultValue={edit?.approach}
                    placeholder="Two focused sessions per week"
                  />
                </label>
                <label>
                  Why it matters
                  <input
                    name="why"
                    required
                    maxLength={120}
                    defaultValue={edit?.why}
                    placeholder="Apply for my first internship"
                  />
                </label>
                <label>
                  Deadline
                  <input
                    name="due"
                    type="date"
                    min={edit ? list.at(-1)?.day : today}
                    max="9999-12-31"
                    defaultValue={edit?.due ?? offset(today, 30)}
                    required
                  />
                </label>
                <div className="two">
                  <label>
                    Area
                    <select name="area" defaultValue={edit?.area}>
                      {["Personal", "Academic", "Career"].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Horizon
                    <select name="term" defaultValue={edit?.term}>
                      <option>Short term</option>
                      <option>Long term</option>
                    </select>
                  </label>
                </div>
                <label>
                  Vision board caption
                  <input
                    name="vision"
                    defaultValue={edit?.vision}
                    maxLength={180}
                  />
                </label>
                <label>
                  Landscape
                  <select name="theme" defaultValue={edit?.theme}>
                    {["Lavender peak", "Coastal mist", "Amber dusk"].map(
                      (x, i) => (
                        <option key={i} value={i}>
                          {x}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                {edit && (
                  <button type="button" onClick={remove}>
                    Remove goal
                  </button>
                )}
              </>
            ) : (
              <>
                <label>
                  Project
                  <input
                    list="groups"
                    name="project"
                    required
                    maxLength={48}
                    defaultValue={
                      modal === "Move to project"
                        ? selected?.milestone.project
                        : project || "Main project"
                    }
                  />
                </label>
                <datalist id="groups">
                  {projects.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </datalist>
                {modal !== "Move to project" && (
                  <>
                    {modal === "Add milestone" ? (
                      <label>
                        Milestone
                        <input name="title" required maxLength={100} />
                      </label>
                    ) : (
                      <>
                        <p>
                          Groq receives the title, outcome, plan and deadline
                          only when you choose Ask Groq. Linked task titles can
                          also appear in enabled Copilot chat.
                        </p>
                        <div className="gTabs">
                          <button
                            type="button"
                            className="soft"
                            disabled={busy}
                            onClick={() => {
                              write(outline(g).join("\n"));
                              status("Local draft");
                            }}
                          >
                            Local draft
                          </button>
                          <button
                            className="soft"
                            type="button"
                            disabled={busy}
                            onClick={generate}
                          >
                            Ask Groq
                          </button>
                        </div>
                        <label>
                          Steps · one per line, up to six
                          <textarea
                            name="draft"
                            required
                            value={draft}
                            onChange={(e) => write(e.target.value)}
                          />
                        </label>
                      </>
                    )}
                    <div className="two">
                      <label>
                        Start date
                        <input
                          name="day"
                          required
                          type="date"
                          min={today}
                          max={g.due}
                          defaultValue={
                            date >= today && date <= g.due ? date : today
                          }
                        />
                      </label>
                      <label>
                        Minutes per step
                        <input
                          type="number"
                          name="min"
                          min="5"
                          max="720"
                          step="5"
                          defaultValue="30"
                          required
                        />
                      </label>
                    </div>
                    <p>
                      Steps are spread from the start date to the deadline.
                      Planner uses free time from 08:00 to 22:00. Full days
                      leave tasks unscheduled.
                    </p>
                  </>
                )}
              </>
            )}
            <p role="status">{info}</p>
            <button disabled={busy} className="primary">
              {modal === "Move to project"
                ? "Move milestone"
                : edit || modal === "New goal"
                  ? "Save goal"
                  : "Add to Planner"}
            </button>
          </form>
        </dialog>
      )}
    </section>
  );
}
