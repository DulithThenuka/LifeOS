import { useState, useEffect, useRef } from "react";
import {
  grade,
  localDeck,
  pairs,
  passages,
  studyXP,
  type Library,
  type Note,
  type Flash,
} from "./knowledge";
import { daysUntil, offset } from "./goalLogic";
type Base = {
  lib: Library;
  today: string;
  update: (x: Partial<Library>) => void;
};
export function Tutor({
  lib,
  n,
  today,
  owner,
  update,
  selection,
  change,
}: {
  n: Note;
  owner: string;
  selection: string;
  change: (x: Partial<Note>) => void;
} & Base) {
  const [action, set] = useState("Summarize"),
    [q, ask] = useState(""),
    [lang, language] = useState("en"),
    [output, result] = useState(""),
    [busy, wait] = useState(false),
    [source, from] = useState("");
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => () => ctrl.current?.abort(), []);
  const context = (
    action === "Ask notes"
      ? passages(lib.notes, q)
      : action === "Explain selection"
        ? selection
        : n.body
  ).slice(0, 2900);
  const prompt: Record<string, string> = {
    Summarize: "Summarize the key ideas in three short points.",
    "Explain selection": "Explain this excerpt simply with one example.",
    Flashcards:
      "Write 4 recall flashcards. Return question | answer, one pair per line, no headings.",
    Quiz: "Write 4 applied exam questions. Return question | answer, one pair per line, no headings.",
    Categorize: "Suggest 3 short subject tags, comma separated, no other text.",
    "Ask notes": "Answer from these excerpts, citing note titles. " + q,
  };
  const deck = action === "Flashcards" || action === "Quiz";
  function local() {
    const lines = localDeck(n);
    result(
      deck
        ? lines.map((x) => x.q + " | " + x.a).join("\n") ||
            "Use term: definition lines or longer sentences."
        : action === "Categorize"
          ? [...new Set(n.body.toLowerCase().match(/[\p{L}\p{M}]{5,}/gu) ?? [])]
              .slice(0, 3)
              .join(", ")
          : context
              .split(/(?<=[.!?])\s+|\n/)
              .slice(0, 4)
              .join("\n"),
    );
    from("Local excerpts and templates · Original language");
  }
  async function run() {
    const c = new AbortController();
    ctrl.current = c;
    wait(true);
    const timer = setTimeout(() => c.abort(), 25000);
    try {
      const r = await fetch("/api/assistant", {
        method: "POST",
        signal: c.signal,
        headers: {
          "Content-Type": "application/json",
          "X-LifeOS": "3",
          "X-Workspace": owner,
        },
        body: JSON.stringify({
          message: "Study request. " + prompt[action],
          context,
          language: lang,
          history: "",
        }),
      });
      const data = await r.json();
      if (!r.ok || !data.text) throw Error();
      result(data.text);
      from("Groq · Verify before saving");
    } catch {
      local();
      from("Groq unavailable · Local excerpts or templates only");
    } finally {
      clearTimeout(timer);
      wait(false);
    }
  }
  const candidates = pairs(output).filter(
    (p) => !lib.cards.some((c) => c.note === n.id && c.q === p.q),
  );
  return (
    <div className="kbTutor">
      <h3>✦ Study assistant</h3>
      <select
        aria-label="Study action"
        value={action}
        disabled={busy}
        onChange={(e) => {
          set(e.target.value);
          result("");
          from("");
        }}
      >
        {Object.keys(prompt).map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      {action === "Ask notes" && (
        <input
          placeholder="Search all notes with a question"
          aria-label="Question"
          maxLength={450}
          value={q}
          onChange={(e) => ask(e.target.value)}
        />
      )}
      {action === "Explain selection" && !selection && (
        <p>Select text in your note first.</p>
      )}
      <select
        aria-label="Response language"
        disabled={busy}
        value={lang}
        onChange={(e) => language(e.target.value)}
      >
        <option value="en">English</option>
        <option value="si">සිංහල</option>
      </select>
      <details>
        <summary>Groq preview · {context.length} characters</summary>
        <p style={{ whiteSpace: "pre-wrap" }}>
          {context || "No matching text"}
        </p>
      </details>
      <small>
        Ask Groq shares this excerpt and your request, even if Copilot chat is
        off. Linked task titles may appear in enabled Copilot chat.
      </small>
      <div className="kbRow">
        <button disabled={busy || !context.trim()} onClick={local}>
          Local
        </button>
        <button
          className="primary"
          disabled={busy || !context.trim()}
          onClick={run}
        >
          {busy ? "Thinking…" : "Ask Groq"}
        </button>
      </div>
      {source && (
        <>
          <small>{source}</small>
          <textarea
            aria-label="Study draft"
            value={output}
            onChange={(e) => result(e.target.value)}
          />
          {deck ? (
            <button
              className="soft"
              disabled={!candidates.length}
              onClick={() => {
                update({
                  cards: [
                    ...lib.cards,
                    ...candidates.map((p) => ({
                      ...p,
                      id: crypto.randomUUID(),
                      note: n.id,
                      due: today,
                      stage: 0,
                      reviews: [],
                    })),
                  ],
                });
                from("Saved to Study · " + candidates.length + " cards");
                result("");
              }}
            >
              Add {candidates.length} to Study
            </button>
          ) : action === "Categorize" ? (
            <button
              className="soft"
              onClick={() => change({ tags: output.slice(0, 240) })}
            >
              Replace tags
            </button>
          ) : (
            <button
              className="soft"
              disabled={n.body.length + output.length + 2 > 50000}
              onClick={() => change({ body: n.body + "\n\n" + output })}
            >
              Append to note
            </button>
          )}
        </>
      )}
    </div>
  );
}
export function Study({
  lib,
  update,
  today,
  open,
}: { open: (id: string) => void } & Base) {
  const [subject, focus] = useState(""),
    [answer, reveal] = useState(false),
    [quiz, start] = useState<Flash[]>([]),
    [score, mark] = useState(0),
    [size, total] = useState(0);
  const cards = lib.cards.filter(
    (c) =>
      !subject || lib.notes.find((n) => n.id === c.note)?.subject === subject,
  );
  const due = cards.filter((c) => c.due <= today),
    c = quiz[0] ?? due[0];
  const history = cards.flatMap((x) => x.reviews),
    dates = Array.from({ length: 7 }, (_, i) => offset(today, i - 6));
  function submit(pass: boolean) {
    reveal(false);
    if (quiz.length) {
      mark(score + Number(pass));
      start(quiz.slice(1));
      return;
    }
    update({
      cards: [...lib.cards.filter((x) => x.id !== c.id), grade(c, pass, today)],
    });
  }
  return (
    <div className="kbStudy">
      <div>
        <div className="kbRow">
          <h2>Review room</h2>
          <select
            aria-label="Study subject"
            disabled={!!quiz.length}
            value={subject}
            onChange={(e) => {
              focus(e.target.value);
              total(0);
              reveal(false);
            }}
          >
            <option value="">All subjects</option>
            {lib.subjects.map((s) => (
              <option key={s.name}>{s.name}</option>
            ))}
          </select>
        </div>
        <p>
          {due.length} due · {cards.length} cards · {studyXP(lib, today)} total
          study XP
        </p>
        {!quiz.length && (
          <button
            className="soft"
            disabled={!cards.length}
            onClick={() => {
              start(cards);
              mark(0);
              total(cards.length);
              reveal(false);
            }}
          >
            Practice quiz
          </button>
        )}
        {size > 0 && !quiz.length && (
          <p>
            Quiz complete · {score} / {size} correct
          </p>
        )}
        {c ? (
          <section key={c.id} className="kbFlash">
            <small>
              {quiz.length
                ? "Quiz · " + (size - quiz.length + 1) + " / " + size
                : "Spaced repetition"}
            </small>
            <h2>{c.q}</h2>
            {answer ? (
              <>
                <p>{c.a}</p>
                <div className="kbRow">
                  <button onClick={() => submit(false)}>
                    {quiz.length ? "Incorrect" : "Again"}
                  </button>
                  <button className="primary" onClick={() => submit(true)}>
                    {quiz.length ? "Correct" : "Got it"}
                  </button>
                </div>
              </>
            ) : (
              <button className="primary" onClick={() => reveal(true)}>
                Show answer
              </button>
            )}
          </section>
        ) : (
          <p>
            {cards.length
              ? "All caught up. Next review " +
                cards.map((c) => c.due).sort()[0]
              : "Open a note and choose Flashcards in Study assistant to begin."}
          </p>
        )}
        {quiz.length > 0 && (
          <button
            onClick={() => {
              start([]);
              total(0);
              reveal(false);
            }}
          >
            Exit quiz
          </button>
        )}
        <details>
          <summary>Manage cards</summary>
          {cards.map((card) => (
            <div className="kbRow" key={card.id}>
              <button onClick={() => open(card.note)}>{card.q} ↗</button>
              <button
                disabled={!!quiz.length}
                onClick={() => {
                  if (confirm("Delete this card and its XP?")) {
                    update({
                      cards: lib.cards.filter((x) => x.id !== card.id),
                    });
                    reveal(false);
                  }
                }}
              >
                Delete
              </button>
            </div>
          ))}
        </details>
      </div>
      <aside>
        <h3>Last seven days</h3>
        {dates.map((d) => {
          const rows = history.filter((x) => x.day === d);
          return (
            <div key={d} className="kbRow">
              <small>{d.slice(5)}</small>
              <progress
                value={rows.filter((x) => x.pass).length}
                max={rows.length || 1}
              />
              <small>
                {rows.filter((x) => x.pass).length}/{rows.length}
              </small>
            </div>
          );
        })}
        <p>
          Correct / reviewed · 5 XP per card per successful review day. Practice
          quizzes are self-scored and award no XP.
        </p>
        <h3>Exam countdown</h3>
        {lib.subjects.map((s) => (
          <label key={s.name}>
            {s.name} ·{" "}
            {s.exam
              ? daysUntil(today, s.exam) < 0
                ? "Past"
                : daysUntil(today, s.exam) + " days"
              : "Set date"}
            <input
              type="date"
              min="1000-01-01"
              max="9999-12-31"
              value={s.exam}
              onChange={(e) => {
                if (e.target.validity.valid)
                  update({
                    subjects: lib.subjects.map((x) =>
                      x === s ? { ...s, exam: e.target.value } : x,
                    ),
                  });
              }}
            />
          </label>
        ))}
        {!lib.subjects.length && (
          <p>Assign a subject in the note inspector to add an exam.</p>
        )}
      </aside>
    </div>
  );
}
