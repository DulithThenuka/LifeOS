import { useState } from "react";
import {
  blank,
  fresh,
  label,
  targets,
  related,
  revision,
  type Note,
  type Library,
} from "./knowledge";
import { stamp, type Workspace } from "./planner";
import { Editor, Graph } from "./Notebook";
import { Tutor, Study } from "./Study";

type Props = {
  initialId?: string;
  db: Workspace;
  today: string;
  owner: string;
  status: string;
  patch: (x: Partial<Workspace>) => void;
  planner: (d: string) => void;
};
export function Brain({
  initialId,
  db,
  today,
  owner,
  status,
  patch,
  planner,
}: Props) {
  const lib = db.brain ?? blank(),
    notes = lib.notes;
  const [id, pick] = useState(initialId || notes[0]?.id),
    [tab, view] = useState("Notebook"),
    [query, search] = useState(""),
    [folder, filter] = useState(""),
    [fav, stars] = useState(false);
  const [collapsed, hide] = useState(false),
    [focus, expand] = useState(false),
    [selection, select] = useState(""),
    [panel, tools] = useState("Details");
  const [day, when] = useState(today),
    [task, setTask] = useState(""),
    [duration, minutes] = useState(30),
    [message, say] = useState("");
  const n = notes.find((x) => x.id === id) ?? notes[0];
  function update(x: Partial<Library>) {
    patch({ brain: { ...lib, ...x } });
  }
  function change(x: Partial<Note>) {
    update({
      notes: notes.map((t) => (t === n ? { ...t, ...x, updated: today } : t)),
    });
  }
  function open(value: string) {
    pick(value);
    select("");
    view("Notebook");
    say("");
    setTask("");
    tools("Details");
  }
  function add(sample = false) {
    const t = fresh(today, folder);
    const extra: Note[] = [];
    if (sample) {
      const a = fresh(today, "Computing / Networks"),
        b = fresh(today, "Computing / Networks");
      Object.assign(a, {
        title: "TCP and UDP",
        body: "## Transport protocols\nTCP: Reliable, ordered delivery of a byte stream.\nUDP: Independent datagrams with no delivery guarantee.\n\nSee [[Network layers]] for context.",
        tags: "networking, transport",
      });
      Object.assign(b, {
        title: "DNS resolution",
        body: "## Resolving a domain\nDNS: A distributed naming system that maps names to records.\n\nCompare [[TCP and UDP]].",
        tags: "networking, DNS",
      });
      Object.assign(t, {
        title: "Network layers",
        tags: "networking, revision",
        pin: true,
        path: a.path,
        body: "## How a request travels\nA **network stack** divides communication into layers. Each layer has a specific responsibility.\n\n- Application: DNS, HTTP and other services\n- Transport: Delivery between processes\n- Internet: Routing between networks\n\n> Start with the application, then follow the data down the stack.\n\n## Revision checklist\n- [x] Compare [[TCP and UDP]]\n- [ ] Trace a lookup with [[DNS resolution]]\n\n```js\nconst layers = ['Application', 'Transport', 'Internet'];\n```",
      });
      extra.push(a, b);
    }
    update({ notes: [t, ...extra, ...notes] });
    open(t.id);
    filter("");
    search("");
    stars(false);
  }
  function remove() {
    if (
      !confirm(
        "Remove this note, its review cards and study XP? Planner tasks will remain.",
      )
    )
      return;
    const days = { ...db.days };
    for (const [d, data] of Object.entries(days))
      if (data.tasks.some((t) => t.noteId === n.id))
        days[d] = {
          ...data,
          tasks: data.tasks.map((t) =>
            t.noteId === n.id ? { ...t, noteId: undefined } : t,
          ),
        };
    const rest = notes
      .filter((x) => x !== n)
      .map((x) => ({ ...x, links: x.links.filter((i) => i !== n.id) }));
    patch({
      days,
      brain: {
        ...lib,
        notes: rest,
        cards: lib.cards.filter((c) => c.note !== n.id),
      },
    });
    open(rest[0]?.id);
    expand(false);
  }
  const paths = [
    ...new Set(
      notes.flatMap((x) => {
        const parts = x.path
          .split("/")
          .map((p) => p.trim())
          .filter(Boolean);
        return parts.map((_, i) => parts.slice(0, i + 1).join(" / "));
      }),
    ),
  ].sort();
  const list = notes
    .filter(
      (x) =>
        (!fav || x.star) &&
        (!folder ||
          ("/" + x.path.replace(/\s*\/\s*/g, "/").trim() + "/").startsWith(
            "/" + folder.replaceAll(" / ", "/") + "/",
          )) &&
        [x.title, x.tags, x.path, x.subject, x.body]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) => +b.pin - +a.pin || b.updated.localeCompare(a.updated));
  const links = n ? targets(n, notes) : [],
    back = n ? notes.filter((x) => targets(x, notes).includes(n)) : [];
  function linkRows(items: Note[]) {
    return items.map((t) => (
      <button className="kbLink" key={t.id} onClick={() => open(t.id)}>
        ↗ {label(t)}
      </button>
    ));
  }
  const tasks = n
    ? Object.entries(db.days).flatMap(([d, data]) =>
        data.tasks.filter((t) => t.noteId === n.id).map((t) => ({ d, t })),
      )
    : [];
  return (
    <section className={"brain" + (focus ? " kbFocus" : "")}>
      <div className="kbRow kbTop">
        {!focus && (
          <>
            {["Notebook", "Graph", "Study"].map((s) => (
              <button
                key={s}
                className={tab === s ? "active" : ""}
                onClick={() => view(s)}
              >
                {s}
                {s === "Study"
                  ? " · " + lib.cards.filter((c) => c.due <= today).length
                  : ""}
              </button>
            ))}
            <button className="primary" onClick={() => add()}>
              + New note
            </button>
          </>
        )}
        {focus && (
          <>
            <small>{status}</small>
            <button onClick={() => expand(false)}>Exit focus</button>
          </>
        )}
      </div>
      {!n ? (
        <section className="kbWelcome">
          <svg viewBox="0 0 360 210" aria-hidden="true">
            <circle cx="178" cy="105" r="95" fill="#ffffff52" />
            <path
              d="M38 80 132 38 188 105 292 45 317 140 188 105 116 175 38 80 188 105"
              stroke="#8577bc"
              strokeWidth="2"
              fill="none"
              strokeDasharray="5 4"
            />
            {[
              [38, 80],
              [132, 38],
              [292, 45],
              [317, 140],
              [116, 175],
              [188, 105],
            ].map(([x, y], i) => (
              <circle
                key={i}
                cx={x}
                cy={y}
                r={i === 5 ? 39 : 16}
                fill={["#8872dd", "#69bca5", "#eba475"][i % 3]}
                stroke="white"
                strokeWidth="5"
              />
            ))}
            <path
              d="M188 79Q190 103 212 105Q190 107 188 131Q186 107 164 105Q186 103 188 79"
              fill="white"
            />
          </svg>
          <div>
            <small>YOUR KNOWLEDGE LIBRARY</small>
            <h2>Give your ideas a home.</h2>
            <p>
              Write a note, connect it to another idea and turn it into a review
              session.
            </p>
            <div className="kbRow">
              <button className="primary" onClick={() => add()}>
                Create a note
              </button>
              <button className="soft" onClick={() => add(true)}>
                Add 3 example notes
              </button>
            </div>
          </div>
        </section>
      ) : tab === "Graph" ? (
        <Graph notes={notes} open={open} active={n.id} />
      ) : tab === "Study" ? (
        <Study {...{ lib, update, today, open }} />
      ) : (
        <div className={"kbGrid" + (collapsed ? " kbHidden" : "")}>
          {!collapsed && !focus && (
            <aside className="kbLibrary">
              <div className="kbRow">
                <h3>Library</h3>
                <button
                  aria-label="Collapse library"
                  onClick={() => hide(true)}
                >
                  «
                </button>
              </div>
              <input
                type="search"
                aria-label="Search notes"
                placeholder="Search notes, tags…"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <div className="kbRow">
                <button
                  className={!fav && !folder ? "active" : ""}
                  onClick={() => {
                    stars(false);
                    filter("");
                  }}
                >
                  All · {notes.length}
                </button>
                <button
                  className={fav ? "active" : ""}
                  onClick={() => stars(!fav)}
                >
                  ☆ Favorites
                </button>
              </div>
              {paths.length > 0 && (
                <details open>
                  <summary>Notebooks</summary>
                  {paths.map((s) => (
                    <button
                      key={s}
                      title={s}
                      style={{
                        paddingLeft:
                          10 + Math.min(4, s.split("/").length - 1) * 14,
                      }}
                      className={folder === s ? "active" : ""}
                      onClick={() => filter(folder === s ? "" : s)}
                    >
                      ▱ {s.split(" / ").at(-1)}
                    </button>
                  ))}
                </details>
              )}
              <small>NOTES · {list.length}</small>
              {list.map((t) => (
                <button
                  className={"kbEntry " + (n === t ? "active" : "")}
                  key={t.id}
                  onClick={() => open(t.id)}
                >
                  <b>
                    {t.pin ? "◆ " : ""}
                    {t.star ? "★ " : ""}
                    {label(t)}
                  </b>
                  <small>{t.subject || t.tags || t.updated}</small>
                </button>
              ))}
              {!list.length && <p>No notes match this filter.</p>}
            </aside>
          )}
          <section className="kbPaper">
            <div className="kbRow">
              {collapsed && !focus && (
                <button onClick={() => hide(false)}>» Library</button>
              )}
              <small>{n.path || "Unfiled"}</small>
              <button
                aria-label="Pin note"
                aria-pressed={n.pin}
                onClick={() => change({ pin: !n.pin })}
              >
                {n.pin ? "◆ Pinned" : "◇ Pin"}
              </button>
              <button
                aria-label="Favorite note"
                aria-pressed={n.star}
                onClick={() => change({ star: !n.star })}
              >
                {n.star ? "★" : "☆"}
              </button>
              {!focus && <button onClick={() => expand(true)}>⛶ Focus</button>}
            </div>
            <input
              className="kbTitle"
              aria-label="Note title"
              placeholder="Untitled"
              value={n.title}
              maxLength={120}
              onChange={(e) => change({ title: e.target.value })}
            />
            <Editor
              key={n.id}
              n={n}
              notes={notes}
              open={open}
              save={(body) => change({ body })}
              select={select}
            />
            <small>
              {n.body.trim() ? n.body.trim().split(/\s+/).length : 0} words ·{" "}
              {n.body.length} / 50,000 · {status}
            </small>
          </section>
          {!focus && (
            <aside className="kbSide">
              <div className="kbRow">
                {["Details", "Links", "✦ AI"].map((s) => (
                  <button
                    key={s}
                    className={panel === s ? "active" : ""}
                    onClick={() => tools(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
              {panel === "Details" ? (
                <>
                  <label>
                    Notebook path
                    <input
                      list="kbPaths"
                      maxLength={160}
                      value={n.path}
                      onChange={(e) => change({ path: e.target.value })}
                      placeholder="University / Year 3"
                    />
                  </label>
                  <datalist id="kbPaths">
                    {paths.map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </datalist>
                  <label>
                    Tags
                    <input
                      maxLength={240}
                      value={n.tags}
                      onChange={(e) => change({ tags: e.target.value })}
                      placeholder="research, project"
                    />
                  </label>
                  <label>
                    Subject
                    <select
                      value={n.subject}
                      onChange={(e) => change({ subject: e.target.value })}
                    >
                      <option value="">No subject</option>
                      {lib.subjects.map((s) => (
                        <option key={s.name}>{s.name}</option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="kbLink"
                    onClick={() => {
                      const name = prompt("New subject name")
                        ?.trim()
                        .slice(0, 60);
                      if (!name) return;
                      update({
                        subjects: lib.subjects.some((s) => s.name === name)
                          ? lib.subjects
                          : [...lib.subjects, { name, exam: "" }],
                        notes: notes.map((t) =>
                          t === n ? { ...t, subject: name } : t,
                        ),
                      });
                    }}
                  >
                    + New subject
                  </button>
                  <label>
                    Goal
                    <select
                      value={n.goal}
                      onChange={(e) => change({ goal: e.target.value })}
                    >
                      <option value="">No goal</option>
                      {db.goals?.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <h3>Next revision</h3>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const days = revision(
                        db,
                        n,
                        day,
                        task.trim() || ("Review " + label(n)).slice(0, 100),
                        duration,
                      );
                      patch({ days });
                      const t = days[day].tasks.at(-1)!;
                      say(
                        "Added · " +
                          day +
                          " · " +
                          (t.time === null ? "Unscheduled" : stamp(t.time)),
                      );
                      setTask("");
                    }}
                  >
                    <input
                      aria-label="Task title"
                      value={task}
                      onChange={(e) => setTask(e.target.value)}
                      maxLength={100}
                      placeholder={"Review " + label(n)}
                    />
                    <input
                      aria-label="Revision date"
                      type="date"
                      min={today}
                      max="9999-12-31"
                      required
                      value={day}
                      onChange={(e) => when(e.target.value)}
                    />
                    <select
                      aria-label="Revision duration"
                      value={duration}
                      onChange={(e) => minutes(+e.target.value)}
                    >
                      {[15, 25, 30, 45, 60, 90].map((v) => (
                        <option key={v} value={v}>
                          {v} minutes
                        </option>
                      ))}
                    </select>
                    <button className="soft">+ Add to Planner</button>
                  </form>
                  <p role="status">{message}</p>
                  <button onClick={remove}>Delete note</button>
                </>
              ) : panel === "Links" ? (
                <>
                  <h3>Connections</h3>
                  <select
                    aria-label="Link note"
                    value=""
                    onChange={(e) => {
                      if (e.target.value)
                        change({ links: [...n.links, e.target.value] });
                    }}
                  >
                    <option value="">+ Link a note</option>
                    {notes
                      .filter((t) => t !== n && !links.includes(t))
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {label(t)}
                        </option>
                      ))}
                  </select>
                  {linkRows(links)}
                  {n.links.length > 0 && (
                    <select
                      aria-label="Unlink note"
                      value=""
                      onChange={(e) =>
                        change({
                          links: n.links.filter((k) => k !== e.target.value),
                        })
                      }
                    >
                      <option value="">Unlink…</option>
                      {notes
                        .filter((t) => n.links.includes(t.id))
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {label(t)}
                          </option>
                        ))}
                    </select>
                  )}
                  <h3>Backlinks · {back.length}</h3>
                  {linkRows(back)}
                  <h3>Related ideas</h3>
                  {linkRows(related(n, notes))}
                  <h3>Planner · {tasks.length}</h3>
                  {tasks.map(({ d, t }) => (
                    <button
                      key={d + t.id}
                      className="kbLink"
                      onClick={() => planner(d)}
                    >
                      {t.done ? "✓ " : ""}
                      {t.title} · {d} ↗
                    </button>
                  ))}
                </>
              ) : (
                <Tutor
                  key={n.id}
                  {...{ lib, n, today, owner, update, selection, change }}
                />
              )}
            </aside>
          )}
        </div>
      )}
    </section>
  );
}
