import { Shell } from "./Shell";
import { Settings } from "./Settings";
import { Home } from "./Home";
import { accents, type Hit, type Preferences } from "./shellLogic";
import { blank, fresh } from "./knowledge";
import { Analytics } from "./Analytics";
import { FocusStudio, QuickFocus, useFocus } from "./FocusStudio";
import { Brain } from "./Brain";
import { Goals } from "./Goals";
import { recordDates } from "./goalLogic";
import { Wellness } from "./Wellness";
import { changeHabit, minutesFor } from "./wellbeing";
import { Finance } from "./Finance";
import { Copilot } from "./Copilot";
import { Assistant } from "./Assistant";
import { Dial, Schedule } from "./Schedule";
import { suggest } from "./planner";
import { Water, Flower, Forest, Trophies, Breathe } from "./Garden";
import { growth, skyAt, periods } from "./growth";
import {
  useEffect,
  useRef,
  useState,
  useMemo,
  type ReactNode,
  type FormEvent,
} from "react";
import { createRoot } from "react-dom/client";
import { scene } from "./scene";
import { paths } from "./icons";
import {
  dateKey,
  empty,
  stamp,
  mins,
  kinds,
  predict,
  sample,
  type Task,
  type Day,
  type Kind,
  type Workspace,
} from "./planner";
import { load, persistence } from "./storage";
import "./style.css";
import "./garden.css";
import "./goals.css";
import "./schedule.css";
import "./brain.css";
import "./focusStudio.css";
import "./analytics.css";
import "./shell.css";

function I({ k, w = 18 }: { k: string; w?: number }) {
  return (
    <svg
      width={w}
      height={w}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={paths[k]} />
    </svg>
  );
}
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={close}>
      <div className="row">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <I k="x" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Proposal({
  tasks,
  date,
  apply,
  add,
}: {
  tasks: Task[];
  date: string;
  apply: (items: Task[]) => void;
  add: () => void;
}) {
  const now = new Date();
  const [start, from] = useState(
    date === dateKey()
      ? Math.min(
          1435,
          Math.ceil((now.getHours() * 60 + now.getMinutes()) / 5) * 5,
        )
      : 480,
  );
  const [end, until] = useState(start >= 1200 ? 1439 : 1260);
  const [replan, setReplan] = useState(false);
  const draft = suggest(
    tasks,
    start,
    end,
    replan,
    date === dateKey() ? now.getHours() * 60 + now.getMinutes() : null,
  );
  const changes = draft
    .filter((t) => t.time !== null && t.time !== t.oldTime)
    .map(({ oldTime, ...t }) => ({ ...t, flexible: true }));

  return (
    <>
      <p>
        The local classifier suggests categories. Priorities go first, then
        focus work. Fixed times stay in place.
      </p>
      <label className="inline">
        <input
          type="checkbox"
          checked={replan}
          onChange={(e) => setReplan(e.target.checked)}
        />
        Replan flexible tasks
      </label>
      <div className="two">
        <label>
          From
          <input
            type="time"
            value={stamp(start)}
            onChange={(e) => from(mins(e.target.value) ?? 0)}
          />
        </label>
        <label>
          Until
          <input
            type="time"
            value={stamp(end)}
            onChange={(e) => until(mins(e.target.value) ?? 0)}
          />
        </label>
      </div>
      {draft.map((t) => (
        <div className="row result" key={t.id}>
          <span>
            {t.title}
            <small>
              {t.kind} · {t.min} min
            </small>
          </span>
          <b>
            {t.oldTime !== null ? stamp(t.oldTime) + " → " : ""}
            {t.time === null
              ? t.oldTime === null
                ? "No room"
                : "Keep"
              : stamp(t.time)}
          </b>
        </div>
      ))}
      {draft.length === 0 ? (
        <>
          <p>No unscheduled tasks left.</p>
          <button className="soft wide" onClick={add}>
            Add a task
          </button>
        </>
      ) : (
        <button
          className="primary wide"
          disabled={!changes.length}
          onClick={() => apply(changes)}
        >
          Apply schedule
        </button>
      )}
    </>
  );
}
function backup(state: Workspace) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "LifeOS-" + dateKey() + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function App({ snapshot }: { snapshot: Awaited<ReturnType<typeof load>> }) {
  const [status, report] = useState("PostgreSQL connected");
  const [store] = useState(() => persistence(snapshot, report));
  const [db, setDb] = useState(store.initial);
  const [date, setDate] = useState(dateKey);
  const [page, go] = useState("Today");
  const [modal, open] = useState("");
  const [editing, setTask] = useState<Task>();
  const day = db.days[date] ?? empty();
  const close = () => open("");
  const patch = (change: Partial<Workspace>) => {
    const next = { ...db, ...change };
    if (change.days) next.days = recordDates(db.days, change.days, dateKey());
    setDb(next);
    store.write(next);
  };
  function update(change: Partial<Day>, labels = db.labels) {
    patch({ days: { ...db.days, [date]: { ...day, ...change } }, labels });
  }
  function edit(t?: Task) {
    setTask(t);
    open(t ? "Edit task" : "Add a task");
  }
  function shift(delta: number) {
    const d = new Date(date + "T12:00");
    d.setDate(d.getDate() + delta);
    setDate(dateKey(d));
    if (page === "Today") go("Planner");
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = new FormData(e.currentTarget);
    const field = (name: string) => String(v.get(name) ?? "").trim();
    if (modal === "Your space") patch({ name: field("name") });
    else if (modal === "New habit") {
      const name = field("name");
      if (!name) return alert("Give the habit a name.");
      patch({
        habits: [
          ...db.habits,
          {
            name,
            ic: "Habits",
            target: +field("target"),
            unit: "times",
            step: 1,
            id: Date.now(),
          },
        ],
      });
    } else {
      const time = mins(field("time")),
        min = +field("minutes"),
        title = field("title");
      if (!title) return alert("Enter a task name.");
      if (
        time !== null &&
        (time + min > 1440 ||
          day.tasks.some(
            (t) =>
              t.id !== editing?.id &&
              t.time !== null &&
              t.time < time + min &&
              time < t.time + t.min,
          ))
      )
        return alert("Pick a free time within this day or leave it blank.");
      const kind = (field("kind") as Kind) || predict(title, db.labels);
      const fixed = field("mode") === "event";
      if (fixed && time === null)
        return alert("Choose a start time for this event.");
      const task = {
        ...editing,
        fixed,
        flexible: field("mode") === "flexible" || time === null,
        id: editing?.id ?? Date.now(),
        title,
        min,
        time,
        kind,
        star: v.has("star"),
      };
      const labels = db.labels.filter((l) => l.id !== task.id);
      if (field("kind")) labels.push({ id: task.id, title, kind });
      update(
        { tasks: [...day.tasks.filter((t) => t.id !== task.id), task] },
        labels.slice(-100),
      );
    }
    close();
  }
  const n = db.habits.filter((h) => day.values[h.id] >= h.target).length;
  const [clock, setClock] = useState(new Date());
  const [preview, setPreview] = useState("Auto");
  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const timer = useFocus(db, patch, clock.getTime(), snapshot.owner);
  const [destination, target] = useState("");
  const today = dateKey(clock),
    hour = clock.getHours();
  useEffect(() => {
    if (page === "Today") setDate(today);
  }, [today, page]);
  const sky = preview === "Auto" ? skyAt(hour) : preview;
  const art = useMemo(() => scene(0, sky), [sky]);
  const g = useMemo(() => growth(db, today), [db, today]);
  const [reward, flash] = useState("");
  const old = useRef(g);
  useEffect(() => {
    const prev = old.current;
    old.current = g;
    const unlocked = g.badges.filter(
      (b, i) => b[2] >= b[3] && prev.badges[i][2] < b[3],
    );
    if (g.xp > prev.xp || unlocked.length)
      flash(
        [
          g.xp > prev.xp ? "+" + (g.xp - prev.xp) + " XP" : "",
          g.level > prev.level ? "Level " + g.level + " · " + g.stage : "",
          ...unlocked.map((b) => "Trophy · " + b[0]),
        ]
          .filter(Boolean)
          .join("   /   "),
      );
    else if (g.xp < prev.xp || g.earned < prev.earned) flash("");
  }, [g]);
  useEffect(() => {
    if (reward) {
      const id = setTimeout(() => flash(""), 3200);
      return () => clearTimeout(id);
    }
  }, [reward]);
  const water = db.habits.find((h) => h.ic === "water");
  function adjust(id: number, target: number, delta: number) {
    if (date > today) return;
    update(changeHabit(day, id, target, delta));
  }
  const waterCard = water && (
    <Water
      key={date}
      value={day.values[water.id] || 0}
      target={water.target}
      change={(x) => adjust(water.id, water.target, x)}
      disabled={date > today}
    />
  );
  const wellness = (
    <div className="wellness">
      <Forest g={g} show={() => open("Trophy shelf")} />
      <Breathe />
    </div>
  );

  const list = [...day.tasks].sort(
    (a, b) => (a.time ?? 1500) - (b.time ?? 1500),
  );
  const planButton = (
    <button className="primary" onClick={() => open("Plan my day")}>
      <I k="star" />
      Plan my day
    </button>
  );
  const habits = (
    <article>
      <div className="row">
        <h2>Daily habits</h2>
        <button
          className="link"
          onClick={() => (page === "Today" ? go("Habits") : open("New habit"))}
        >
          {page === "Today" ? "View all" : "New habit"}
          <I k={page === "Today" ? "next" : "add"} w={15} />
        </button>
      </div>
      <div className="tiles">
        {db.habits.slice(0, page === "Today" ? 4 : undefined).map((h, i) => {
          const val = day.values[h.id] ?? 0,
            done = val >= h.target;
          const change = (dir: number) => adjust(h.id, h.target, dir * h.step);
          return (
            <div key={h.id} className={"tile t" + (i % 4)}>
              <div className="row">
                <I k={h.ic} w={24} />
                <span className="streak" title="Current streak">
                  {g.streaks[h.id]}d streak
                </span>
              </div>
              <Flower i={i} ratio={val / h.target} />
              <b>{h.name}</b>
              <small>
                {val} / {h.target} {h.unit}
              </small>
              <div className="track">
                <div style={{ width: (val / h.target) * 100 + "%" }} />
              </div>
              <div className="row">
                <button
                  className="round"
                  disabled={
                    !val ||
                    date > today ||
                    (!!day.wellbeing &&
                      minutesFor(day.wellbeing, h.id) > 0 &&
                      !day.wellbeing.manual?.[h.id])
                  }
                  aria-label={"Decrease " + h.name}
                  onClick={() => change(-1)}
                >
                  −
                </button>
                <button
                  className="round"
                  disabled={done || date > today}
                  aria-label={"Increase " + h.name}
                  onClick={() => change(1)}
                >
                  {done ? "Done" : "+" + h.step}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </article>
  );
  const [week, view] = useState(false);
  const schedule = (
    <Schedule
      planner={page === "Planner"}
      week={week}
      view={view}
      day={day}
      date={date}
      db={db}
      time={clock}
      update={update}
      select={(d) => {
        go("Planner");
        setDate(d);
      }}
      edit={edit}
      plan={() => open("Plan my day")}
    />
  );
  const agenda = (
    <article className="agenda">
      <div className="row">
        <h2>{date === dateKey() ? "Today’s plan" : "Day plan"}</h2>
        <button className="soft" aria-label="New task" onClick={() => edit()}>
          <I k="add" />
        </button>
      </div>
      {!list.length && (
        <>
          <p>Start with a task, or explore a sample schedule.</p>
          <button
            className="soft"
            onClick={() =>
              update({
                tasks: sample().tasks.map((t) => ({
                  ...t,
                  id: Date.now() + t.id,
                })),
              })
            }
          >
            Try example tasks
          </button>
        </>
      )}
      {list.map((t, i) => (
        <section key={t.id}>
          {t.time === null && list[i - 1]?.time !== null && (
            <small className="cap">Unscheduled</small>
          )}
          <div className={"task " + t.kind + (t.done ? " done" : "")}>
            <button
              className="check"
              aria-label={(t.done ? "Reopen " : "Complete ") + t.title}
              onClick={() =>
                update({
                  tasks: list.map((a) =>
                    a.id === t.id ? { ...a, done: !a.done } : a,
                  ),
                })
              }
            >
              {t.done && <I k="tick" w={14} />}
            </button>
            <button className="detail" onClick={() => edit(t)}>
              <span>
                {t.fixed ? "◆ " : t.star ? "★ " : ""}
                {t.title}
                <small>
                  {t.kind} · {t.min} min
                </small>
              </span>
              <time>{t.time === null ? "Set time" : stamp(t.time)}</time>
            </button>
          </div>
        </section>
      ))}
      {list.length > 0 && (
        <button className="soft wide" onClick={() => open("Plan my day")}>
          <I k="star" />
          Plan my day
        </button>
      )}
    </article>
  );
  const journal = (
    <article>
      <h2>Daily reflection</h2>
      <p>How are you feeling?</p>
      <div className="moods">
        {["Rough", "Low", "Okay", "Good", "Great"].map((m) => (
          <button
            key={m}
            aria-pressed={day.mood === m}
            className={day.mood === m ? "primary" : "soft"}
            onClick={() => update({ mood: m })}
          >
            {m}
          </button>
        ))}
      </div>
      <textarea
        aria-label="Daily note"
        maxLength={5000}
        value={day.note}
        placeholder="What stood out today?"
        onChange={(e) => update({ note: e.target.value })}
      />
    </article>
  );
  const failure = status.includes("failed") || status.startsWith("Conflict");
  useEffect(() => {
    document.body.classList.toggle("dark", db.dark);
  }, [db.dark]);
  const preferences = db.preferences ?? {};
  const accent = Object.hasOwn(accents, preferences.accent ?? "")
    ? accents[preferences.accent!]
    : accents.Iris;
  const pref = (v: Partial<Preferences>) =>
    patch({ preferences: { ...preferences, ...v } });
  const [jumpId, remount] = useState(0);
  function jump(h: Hit) {
    target(h.id ?? "");
    if (h.page === "Today") setDate(today);
    else if (h.date && ["Planner", "Journal"].includes(h.page)) setDate(h.date);
    if (h.page === "Planner" || h.page === "Today") view(false);
    remount((n) => n + 1);
    go(h.page);
    window.scrollTo(0, 0);
  }
  const shared = { db, today, pref, jump, owner: snapshot.owner };
  function create(k: string) {
    if (k === "Add task") edit();
    if (k === "New habit") open(k);
    if (k === "Write in journal")
      jump({ page: "Journal", name: k, date: today });
    if (k === "New note") {
      const lib = db.brain ?? blank();
      const note = fresh(today);
      patch({ brain: { ...lib, notes: [note, ...lib.notes] } });
      jump({ page: "Notes", name: k, id: note.id });
    }
  }
  return (
    <div
      className={
        "osRoot" +
        (preferences.collapsed ? " osCompact" : "") +
        (preferences.reduce ? " osReduce" : "")
      }
      style={
        {
          "--brand": accent[0],
          "--accent": accent[db.dark ? 1 : 0],
        } as React.CSSProperties
      }
    >
      <Shell
        {...shared}
        page={page}
        create={create}
        theme={() => patch({ dark: !db.dark })}
        account={() => open("Your space")}
        xp={g.xp}
        stage={g.stage}
        trophies={() => open("Trophy shelf")}
      />
      <main className="osMain" key={page}>
        {page !== "Settings" && page !== "Finance" && page !== "Analytics" && (
          <div className="row dates">
            <div>
              <I k="Planner" />
              {new Date(date + "T12:00").toLocaleDateString(
                preferences.language === "si" ? "si-LK" : "en-US",
                {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                },
              )}
            </div>
            <button aria-label="Previous day" onClick={() => shift(-1)}>
              <I k="prev" w={15} />
            </button>
            <button aria-label="Next day" onClick={() => shift(1)}>
              <I k="next" w={15} />
            </button>
            {date !== dateKey() && (
              <button className="link" onClick={() => setDate(dateKey())}>
                Today
              </button>
            )}
            <button className="askLife" onClick={() => open("Life assistant")}>
              <I k="star" w={16} /> Ask Life OS
            </button>
            <small className="sample" role="status">
              {status}
            </small>
          </div>
        )}
        {failure && (
          <article role="alert">
            <b>
              Your edits are still in this tab. Export them before reloading.
            </b>
            <div className="actions">
              <button onClick={() => backup(db)}>Export JSON</button>
              {!status.startsWith("Conflict") && (
                <button onClick={store.retry}>Retry</button>
              )}
              <button onClick={() => location.reload()}>
                Reload saved data
              </button>
            </div>
          </article>
        )}
        {page === "Today" || page === "Habits" ? (
          <section className={"hero landscape " + sky}>
            <div className="art" dangerouslySetInnerHTML={{ __html: art }} />
            <div className="sky-switch" aria-label="Landscape preview">
              {["Auto", ...periods].map((k) => (
                <button
                  aria-pressed={preview === k}
                  key={k}
                  onClick={() => setPreview(k)}
                >
                  {k}
                </button>
              ))}
            </div>
            <div className="meadow">
              {db.habits.slice(0, 16).map((h, i) => (
                <Flower
                  key={h.id}
                  i={i}
                  ratio={(day.values[h.id] || 0) / h.target}
                />
              ))}
            </div>
            {page === "Today" && (
              <Dial
                day={day}
                time={clock}
                open={() => {
                  view(false);
                  go("Planner");
                }}
              />
            )}
            <div className="intro">
              <h1>
                {page === "Today"
                  ? "Good " +
                    (hour < 12
                      ? "morning"
                      : hour < 17
                        ? "afternoon"
                        : "evening") +
                    (db.name ? ", " + db.name : "")
                  : "Your habit garden"}
              </h1>
              <p>
                {n} of {db.habits.length} habits in bloom ·{" "}
                {day.tasks.filter((t) => t.done).length} of {day.tasks.length}{" "}
                tasks done
              </p>
              <div className="heroBtns">
                {page === "Today" ? (
                  planButton
                ) : (
                  <button className="primary" onClick={() => open("New habit")}>
                    <I k="add" />
                    New habit
                  </button>
                )}
                <button
                  className="levelBtn"
                  onClick={() => open("Trophy shelf")}
                >
                  Level {g.level} · {g.xp} XP
                </button>
              </div>
            </div>
          </section>
        ) : (
          <h1>
            {page === "Notes"
              ? "Second Brain"
              : page === "Focus"
                ? "Focus Studio"
                : page}
          </h1>
        )}
        {page === "Today" ? (
          <Home
            {...shared}
            parts={{
              Habits: habits,
              Agenda: agenda,
              Garden: wellness,
              Focus: <QuickFocus timer={timer} open={() => go("Focus")} />,
              Journal: journal,
              Water: waterCard,
              Schedule: schedule,
            }}
          />
        ) : page === "Settings" ? (
          <Settings
            {...shared}
            username={snapshot.username}
            status={status}
            revision={store.revision}
            patch={patch}
            account={() => open("Your space")}
          />
        ) : page === "Habits" ? (
          <>
            {date > today && <p>Habit logging opens on the selected day.</p>}
            {habits}
            <section className="grid">
              <div>{wellness}</div>
              <div>{waterCard}</div>
            </section>
          </>
        ) : page === "Planner" ? (
          <>
            {schedule}
            {(week || !list.length) && agenda}
            <QuickFocus timer={timer} open={() => go("Focus")} />
          </>
        ) : page === "Analytics" ? (
          <Analytics
            status={status}
            db={db}
            patch={patch}
            today={today}
            owner={snapshot.owner}
          />
        ) : page === "Focus" ? (
          <FocusStudio
            db={db}
            timer={timer}
            date={date}
            today={today}
            owner={snapshot.owner}
            jump={(p, id) => {
              if (p === "Planner") {
                setDate(id);
                view(false);
              }
              target(id);
              go(p);
            }}
          />
        ) : page === "Notes" ? (
          <Brain
            key={jumpId}
            initialId={destination}
            db={db}
            today={today}
            patch={patch}
            owner={snapshot.owner}
            status={status}
            planner={(d) => {
              setDate(d);
              view(false);
              go("Planner");
            }}
          />
        ) : page === "Goals" ? (
          <Goals
            key={jumpId}
            initialId={destination}
            db={db}
            today={today}
            date={date}
            owner={snapshot.owner}
            patch={patch}
            planner={(d) => {
              setDate(d);
              view(false);
              go("Planner");
            }}
          />
        ) : page === "Wellness" ? (
          <Wellness
            db={db}
            date={date}
            today={today}
            update={update}
            select={setDate}
            xp={g.xp}
          />
        ) : page === "Finance" ? (
          <Finance owner={snapshot.owner} today={today} />
        ) : page === "Copilot" ? (
          <Copilot
            key={jumpId}
            openSettings={destination === "settings"}
            owner={snapshot.owner}
            db={db}
            patch={patch}
            date={date}
            select={setDate}
          />
        ) : (
          journal
        )}
      </main>
      <div role="status" className="reward">
        {reward}
      </div>
      {modal && (
        <Modal key={modal} title={modal} close={close}>
          {modal === "Life assistant" ? (
            <Assistant
              db={db}
              date={date}
              owner={snapshot.owner}
              save={(tasks) => update({ tasks })}
            />
          ) : modal === "Trophy shelf" ? (
            <Trophies g={g} />
          ) : modal === "Plan my day" ? (
            <Proposal
              tasks={list}
              date={date}
              add={() => edit()}
              apply={(draft) => {
                update({
                  tasks: list.map((t) => draft.find((a) => a.id === t.id) ?? t),
                });
                close();
              }}
            />
          ) : (
            <form onSubmit={submit}>
              {modal === "Your space" ? (
                <>
                  <label>
                    First name
                    <input name="name" maxLength={24} defaultValue={db.name} />
                  </label>
                  <p>
                    Signed in as <b>{snapshot.username}</b>. Your export
                    includes tasks, habits and private notes.
                  </p>
                  <button
                    type="button"
                    className="danger"
                    disabled={status === "Saving…"}
                    onClick={async () => {
                      if (
                        failure &&
                        !confirm(
                          "Any unsaved changes will be lost. Export first if needed. Sign out?",
                        )
                      )
                        return;
                      try {
                        const result = await fetch("/api/logout", {
                          method: "POST",
                          headers: {
                            "X-LifeOS": "3",
                            "X-Workspace": snapshot.owner,
                          },
                        });
                        if (!result.ok && result.status !== 409) throw Error();
                        localStorage.setItem("lifeos.auth", String(Date.now()));
                        location.reload();
                      } catch {
                        alert(
                          "Sign-out failed. Check the server and try again.",
                        );
                      }
                    }}
                  >
                    Sign out
                  </button>
                  <button
                    className="soft"
                    type="button"
                    onClick={() => backup(db)}
                  >
                    Export JSON
                  </button>
                </>
              ) : modal === "New habit" ? (
                <>
                  <label>
                    Name
                    <input required name="name" maxLength={26} />
                  </label>
                  <label>
                    Daily repetitions
                    <input
                      required
                      name="target"
                      min="1"
                      max="100"
                      type="number"
                      defaultValue={1}
                    />
                  </label>
                </>
              ) : (
                <>
                  <label>
                    Task
                    <input
                      autoFocus
                      name="title"
                      required
                      maxLength={100}
                      defaultValue={editing?.title}
                      placeholder="e.g. Study for an exam"
                    />
                  </label>
                  <div className="two">
                    <label>
                      Start time
                      <input
                        type="time"
                        name="time"
                        defaultValue={
                          editing?.time != null ? stamp(editing.time) : ""
                        }
                      />
                    </label>
                    <label>
                      Minutes
                      <input
                        required
                        type="number"
                        min="1"
                        max="720"
                        name="minutes"
                        defaultValue={editing?.min ?? 30}
                      />
                    </label>
                  </div>
                  <label>
                    Scheduling
                    <select
                      name="mode"
                      defaultValue={
                        editing?.fixed
                          ? "event"
                          : editing?.flexible
                            ? "flexible"
                            : "task"
                      }
                    >
                      <option value="task">Task · keep chosen time</option>
                      <option value="flexible">
                        Flexible task · allow replanning
                      </option>
                      <option value="event">Fixed event · lock time</option>
                    </select>
                  </label>
                  <label>
                    Category
                    <select name="kind" defaultValue={editing?.kind ?? ""}>
                      <option value="">Auto · local AI</option>
                      {kinds.map((k) => (
                        <option key={k}>{k}</option>
                      ))}
                    </select>
                  </label>
                  <label className="inline">
                    <input
                      type="checkbox"
                      name="star"
                      defaultChecked={editing?.star}
                    />
                    High priority
                  </label>
                  <p>
                    Leave the start time blank for a suggested slot on {date}.
                  </p>
                  {editing && (
                    <button
                      type="button"
                      className="danger"
                      onClick={() => {
                        update(
                          { tasks: list.filter((t) => t.id !== editing.id) },
                          db.labels.filter((l) => l.id !== editing.id),
                        );
                        close();
                      }}
                    >
                      Delete task
                    </button>
                  )}
                </>
              )}
              <button className="primary wide">Save</button>
            </form>
          )}
        </Modal>
      )}
    </div>
  );
}
const root = createRoot(document.getElementById("root")!);
function Account() {
  const [register, setRegister] = useState(false);
  const [legacy, setLegacy] = useState(false);
  const [error, message] = useState("");
  const [busy, setBusy] = useState(false);
  const [claim, setClaim] = useState(false);
  useEffect(() => {
    fetch("/api/setup")
      .then((r) => r.json())
      .then((s) => setLegacy(s.legacy))
      .catch(() =>
        message("Cannot check for an existing planner. Reload to try again."),
      );
  }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (register && form.get("password") !== form.get("confirm"))
      return message("Passwords do not match.");
    setBusy(true);
    message("");
    try {
      const r = await fetch("/api/auth/" + (register ? "register" : "login"), {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-LifeOS": "3" },
        body: JSON.stringify({
          username: form.get("username"),
          password: form.get("password"),
          code: form.get("code"),
        }),
      });
      if (r.ok) {
        localStorage.setItem("lifeos.auth", String(Date.now()));
        location.reload();
        return;
      }
      if (r.status === 401) message("Check your username and password.");
      else if (r.status === 429)
        message("Please wait a minute before trying again.");
      else message((await r.json()).error || "Please check your details.");
    } catch {
      message("Could not reach the server. Please try again.");
    }
    setBusy(false);
  }
  return (
    <main className="entry">
      <section>
        <div className="hero">
          <div className="art" dangerouslySetInnerHTML={{ __html: scene(4) }} />
          <div className="intro">
            <strong>
              <I k="Habits" w={32} />
              Life OS
            </strong>
            <h1>
              Your day,
              <br />
              in bloom.
            </h1>
          </div>
        </div>
        <form key={String(register)} onSubmit={submit}>
          <h2>{register ? "Create your account" : "Welcome back"}</h2>
          <p>
            {register
              ? "Choose a username for this local planner."
              : "Sign in to your personal planner."}
          </p>
          <label>
            Username
            <input
              required
              autoComplete="username"
              name="username"
              pattern="[a-zA-Z0-9._\-]{3,32}"
              title="3–32 letters, numbers, periods, underscores or hyphens"
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              required
              minLength={12}
              maxLength={128}
              autoComplete={register ? "new-password" : "current-password"}
            />
          </label>
          {register && (
            <>
              <small>Use 12–128 characters.</small>
              <label>
                Confirm password
                <input
                  type="password"
                  name="confirm"
                  required
                  autoComplete="new-password"
                />
              </label>
              {legacy && (
                <>
                  <label className="inline">
                    <input
                      type="checkbox"
                      checked={claim}
                      onChange={(e) => setClaim(e.target.checked)}
                    />
                    Copy my Phase 02 planner
                  </label>
                  {claim && (
                    <label>
                      Import code
                      <input name="code" required pattern="[A-Fa-f0-9]{16}" />
                      <small>
                        Use the code printed in your running Life OS terminal.
                      </small>
                    </label>
                  )}
                </>
              )}
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button disabled={busy} className="primary wide">
            {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
          </button>
          <button
            disabled={busy}
            type="button"
            className="link wide"
            onClick={() => {
              setRegister(!register);
              message("");
              setClaim(false);
            }}
          >
            {register
              ? "Already registered? Sign in"
              : "New here? Create account"}
          </button>
        </form>
      </section>
    </main>
  );
}
window.addEventListener("storage", (e) => {
  if (e.key === "lifeos.auth") location.reload();
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
root.render(
  <main aria-label="Loading Life OS">
    <div className="osSkeleton" />
    <div className="osSkeleton" />
  </main>,
);
load()
  .then((snapshot) => root.render(<App snapshot={snapshot} />))
  .catch((e) =>
    root.render(
      e.message === "login" ? (
        <Account />
      ) : (
        <main>
          <article>
            <img src="/life192.png" width="64" alt="Life OS" />
            <h2>Life OS is offline</h2>
            <p>
              Reconnect to your Life OS server to access your private workspace.
            </p>
            <button className="primary" onClick={() => location.reload()}>
              Retry
            </button>
          </article>
        </main>
      ),
    ),
  );
