import { useState, useRef } from "react";
import { Terrain } from "@lucasmarkes/hairline/react";
import { Panorama } from "./Panorama";
import { atmospheres, scenes, viewOf, restMinutes } from "./views";
import { Icon, type Shared } from "./Shell";
import { periods } from "./growth";
import { stamp, mins, type Day } from "./planner";
import { fresh, lengthOfSleep, duration, progress } from "./wellbeing";

export function Picker({
  db,
  pref,
  preview,
  choose,
  toggle,
  home,
}: {
  preview: string;
  choose: (s: string) => void;
  toggle: () => void;
  home: boolean;
} & Pick<Shared, "db" | "pref">) {
  const p = db.preferences ?? {},
    dialog = useRef<HTMLDialogElement>(null);
  const active = viewOf(p.view);
  return (
    <>
      <button
        aria-label="Choose landscape"
        className="lvPick"
        onClick={() => dialog.current?.showModal()}
      >
        <Icon k="Settings" size={16} />
        {active}
        <Icon k="down" size={15} />
      </button>
      <dialog ref={dialog} className="lvDialog" aria-label="Choose a landscape">
        <div className="row">
          <h2>Pick your view</h2>
          <button
            aria-label="Close landscapes"
            onClick={() => dialog.current?.close()}
          >
            ✕
          </button>
        </div>
        <div className="lvChoices">
          {scenes.map((v) => (
            <button
              key={v}
              aria-pressed={v === active}
              onClick={() => pref({ view: v })}
            >
              {v === "Classic" ? (
                <div className="lvClassic" />
              ) : (
                <Panorama view={v} sky={db.dark ? "Night" : "Morning"} small />
              )}
              {v}
              {active === v ? " ✓" : ""}
            </button>
          ))}
        </div>
        <h3>Time of day</h3>
        <div className="lvTimes">
          {["Auto", ...periods].map((s) => (
            <button
              key={s}
              aria-pressed={preview === s}
              onClick={() => choose(s)}
            >
              {s}
            </button>
          ))}
        </div>
        <p>Auto follows local time. Dark mode keeps the night sky.</p>
        {active !== "Classic" && (
          <>
            <h3>Atmosphere</h3>
            <div className="lvTimes">
              {atmospheres.map((a) => (
                <button
                  key={a}
                  aria-pressed={(p.atmosphere ?? "Scene default") === a}
                  onClick={() => pref({ atmosphere: a })}
                >
                  {a}
                </button>
              ))}
            </div>
            <p>
              {p.atmosphere === "Aurora"
                ? "The northern lights appear at dusk and night."
                : "Visual effects only. Your location stays private."}
            </p>
          </>
        )}
        <label>
          <input type="checkbox" checked={db.dark} onChange={toggle} /> Dark
          mode
        </label>
        {home && (
          <label>
            <input
              type="checkbox"
              checked={p.dial ?? active === "Classic"}
              onChange={(e) => pref({ dial: e.target.checked })}
            />{" "}
            Show planner clock
          </label>
        )}
        <label>
          <input
            type="checkbox"
            checked={!!p.reduce}
            onChange={(e) => pref({ reduce: e.target.checked })}
          />{" "}
          Reduce motion
        </label>
        <button className="primary" onClick={() => dialog.current?.close()}>
          Done
        </button>
      </dialog>
    </>
  );
}

type Part = Shared & { day: Day; update: (v: Partial<Day>) => void };
export function Sleep({ day, update, jump }: Part) {
  const log = day.wellbeing ?? fresh(),
    rest = log.sleep;
  const [bed, setBed] = useState(stamp(rest?.bed ?? 1380)),
    [wake, setWake] = useState(stamp(rest?.wake ?? 420)),
    [quality, rate] = useState(rest?.quality ?? 3);
  const value = { bed: mins(bed) ?? 0, wake: mins(wake) ?? 0, quality };
  const hours = lengthOfSleep(value);
  function slide(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const amount = restMinutes(
      e.clientX - rect.left - rect.width / 2,
      e.clientY - rect.bottom,
    );
    setBed(stamp((value.wake - amount + 1440) % 1440));
  }
  const changed =
    !rest ||
    rest.bed !== value.bed ||
    rest.wake !== value.wake ||
    rest.quality !== quality;
  return (
    <article className="lvSleep">
      <div className="row">
        <h2>Sleep</h2>
        <button onClick={() => jump({ name: "Sleep", page: "Wellness" })}>
          Wellness ›
        </button>
      </div>
      <div
        className="lvArc"
        title="Drag the moon to set sleep duration"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          slide(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) slide(e);
        }}
      >
        <span
          style={{
            transform:
              "rotate(" + (-90 + Math.min(hours / 720, 1) * 180) + "deg)",
          }}
        />
        <b>{bed && wake ? duration(hours) : "—"}</b>
        <small>{!changed ? "Saved in Wellness" : "Last night"}</small>
      </div>
      <input
        type="range"
        min="15"
        max="720"
        step="15"
        value={Math.min(hours, 720)}
        aria-label="Hours asleep"
        aria-valuetext={duration(hours)}
        onChange={(e) =>
          setBed(stamp((value.wake - Number(e.target.value) + 1440) % 1440))
        }
      />
      <div className="lvFields">
        <label>
          Bedtime
          <input
            type="time"
            value={bed}
            onChange={(e) => setBed(e.target.value)}
          />
        </label>
        <label>
          Wake up
          <input
            type="time"
            value={wake}
            onChange={(e) => setWake(e.target.value)}
          />
        </label>
        <label>
          Quality
          <select value={quality} onChange={(e) => rate(+e.target.value)}>
            {["Very poor", "Poor", "Fair", "Good", "Excellent"].map((v, i) => (
              <option value={i + 1} key={v}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button
        className="lvSave"
        disabled={!changed || !hours || !bed || !wake}
        onClick={() => update({ wellbeing: { ...log, sleep: value } })}
      >
        {!changed ? "Sleep logged ✓" : "Log sleep"}
      </button>
    </article>
  );
}
export function Shelf({
  db,
  jump,
  create,
}: Shared & { create: (title: string) => void }) {
  const [title, input] = useState("");
  const notes = [...(db.brain?.notes ?? [])]
    .sort(
      (a, b) =>
        Number(b.pin) - Number(a.pin) || b.updated.localeCompare(a.updated),
    )
    .slice(0, 9);
  return (
    <article className="lvShelf">
      <div className="row">
        <h2>Bookshelf</h2>
        <button onClick={() => jump({ page: "Notes", name: "Second Brain" })}>
          Second Brain ›
        </button>
      </div>
      <div className="lvBooks">
        {db.preferences?.private ? (
          <p>Note titles hidden in Settings.</p>
        ) : notes.length ? (
          notes.map((n, i) => (
            <button
              key={n.id}
              title={n.title}
              style={{
                height: 116 + ((i * 17) % 36),
                backgroundColor: [
                  "#37728b",
                  "#954644",
                  "#49604c",
                  "#956331",
                  "#754d71",
                ][i % 5],
              }}
              onClick={() => jump({ page: "Notes", name: n.title, id: n.id })}
            >
              {n.title || "Untitled"}
            </button>
          ))
        ) : (
          <p>
            Start with a reading note.
            <br />
            Pinned notes come first.
          </p>
        )}
        <div className="lvPlant" aria-hidden>
          <i />
          <i />
          <i />
        </div>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim()) {
            create(title.trim());
            input("");
          }
        }}
      >
        <input
          placeholder="Book or note title"
          maxLength={60}
          aria-label="Book or note title"
          value={title}
          onChange={(e) => input(e.target.value)}
        />
        <button disabled={!title.trim()}>+ Add note</button>
      </form>
    </article>
  );
}

export function Trails({ day, update, jump, db, today }: Part) {
  const [tab, select] = useState("Travel"),
    [item, write] = useState("");
  const pack = day.tasks.filter((t) => t.title.startsWith("Pack · "));
  const exam = db.brain?.subjects
    .filter((s) => s.exam >= today)
    .sort((a, b) => a.exam.localeCompare(b.exam))[0];
  const log = day.wellbeing ?? fresh();
  const [minutes, setMinutes] = useState(15);
  return (
    <article className="lvTrail">
      <div className="lvTimes">
        {["Travel", "Study", "Yoga"].map((s) => (
          <button key={s} aria-pressed={s === tab} onClick={() => select(s)}>
            {s}
          </button>
        ))}
      </div>
      {tab === "Travel" ? (
        <>
          <div className="lvSplit">
            <div>
              <h2>Packing list</h2>
              <p>
                {pack.filter((t) => t.done).length} of {pack.length} packed
              </p>
              <button
                className="link"
                onClick={() =>
                  jump({ page: "Planner", name: "Planner", date: today })
                }
              >
                Open Planner ›
              </button>
            </div>
            {!db.preferences?.reduce && (
              <Terrain className="lvTerrain" label="Interactive terrain" />
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!item.trim()) return;
              update({
                tasks: [
                  ...day.tasks,
                  {
                    id: Date.now(),
                    title: "Pack · " + item.trim(),
                    kind: "Personal",
                    min: 5,
                    time: null,
                  },
                ],
              });
              write("");
            }}
          >
            <input
              placeholder="Add to today’s packing list"
              maxLength={85}
              value={item}
              aria-label="Packing item"
              onChange={(e) => write(e.target.value)}
            />
            <button className="soft" disabled={!item.trim()}>
              + Pack
            </button>
          </form>
          {pack.map((t) => (
            <label className="lvPack" key={t.id}>
              <input
                type="checkbox"
                checked={!!t.done}
                onChange={() =>
                  update({
                    tasks: day.tasks.map((x) =>
                      x.id === t.id ? { ...x, done: !x.done } : x,
                    ),
                  })
                }
              />
              {t.title.slice(7)}
            </label>
          ))}
        </>
      ) : tab === "Study" ? (
        <div className="lvStudy">
          <h2>{exam ? exam.name : "Study session"}</h2>
          <p>
            {exam
              ? Math.round(
                  (Date.parse(exam.exam) - Date.parse(today)) / 86400000,
                ) + " days until your exam"
              : "Set an exam date in Second Brain."}
          </p>
          <p>
            {db.brain?.cards.filter((c) => c.due <= today).length ?? 0} cards
            due for review
          </p>
          <button
            className="soft"
            onClick={() => jump({ name: "Study", page: "Notes" })}
          >
            Second Brain
          </button>{" "}
          <button
            className="primary"
            onClick={() => jump({ page: "Focus", name: "Focus" })}
          >
            Focus
          </button>
        </div>
      ) : (
        <div className="lvYoga">
          <h2>Yoga practice</h2>
          <p>
            {log.workouts
              .filter((w) => w.name === "Yoga")
              .reduce((n, w) => n + w.minutes, 0)}{" "}
            minutes logged today
          </p>
          <label>
            Session length
            <select
              value={minutes}
              onChange={(e) => setMinutes(+e.target.value)}
            >
              {[5, 10, 15, 20, 30, 45, 60].map((m) => (
                <option value={m} key={m}>
                  {m} min
                </option>
              ))}
            </select>
          </label>
          <button
            className="primary"
            onClick={() =>
              update(
                progress(
                  day,
                  {
                    ...log,
                    workouts: [
                      ...log.workouts,
                      {
                        id: crypto.randomUUID(),
                        minutes,
                        name: "Yoga",
                        effort: "Light",
                      },
                    ],
                  },
                  db,
                ),
              )
            }
          >
            Log completed practice
          </button>{" "}
          <button
            className="link"
            onClick={() => jump({ page: "Wellness", name: "Yoga" })}
          >
            Wellness ›
          </button>
        </div>
      )}
    </article>
  );
}
