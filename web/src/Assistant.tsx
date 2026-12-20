import { useEffect, useRef, useState } from "react";
import { answer, facts, type Answer } from "./coach";
import { stamp, type Workspace, type Task } from "./planner";
import "./assistant.css";

type Turn = { question: string; reply: string; source: string };
export function Assistant({
  db,
  date,
  owner,
  save,
}: {
  db: Workspace;
  date: string;
  owner: string;
  save: (tasks: Task[]) => void;
}) {
  const [chat, setChat] = useState<Turn[]>([]),
    [input, setInput] = useState(""),
    [cloud, setCloud] = useState(false),
    [waiting, busy] = useState(false);
  const [proposal, review] = useState<Answer>();
  const feed = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight;
  }, [chat, waiting, proposal]);
  async function ask(raw: string) {
    const question = raw.trim();
    if (!question || waiting) return;
    setInput("");
    review(undefined);
    const result = answer(db, date, question);
    let reply = result.text,
      source = "Local";
    if (cloud && !result.localOnly && !result.changes) {
      busy(true);
      const controller = new AbortController();
      request.current = controller;
      const timer = setTimeout(() => controller.abort(), 15000);
      try {
        const response = await fetch("/api/assistant", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-LifeOS": "3",
            "X-Workspace": owner,
          },
          signal: controller.signal,
          body: JSON.stringify({
            message: question,
            context: facts(db, date),
            history: chat
              .filter((t) => t.source === "Groq")
              .slice(-3)
              .map((t) => "You: " + t.question + "\nAssistant: " + t.reply)
              .join("\n")
              .slice(-1800),
          }),
        });
        if (!response.ok) throw Error();
        const data = await response.json();
        if (data.text) {
          reply = data.text;
          source = "Groq";
        } else source = "Local · " + data.reason;
      } catch {
        source = "Local · Cloud unavailable";
      } finally {
        clearTimeout(timer);
        busy(false);
      }
    }
    setChat([...chat.slice(-19), { question, reply, source }]);
    if (result.changes) review(result);
  }
  function resolve(apply: boolean) {
    if (apply) {
      const changed = proposal!.changes!;
      const tasks = db.days[date]?.tasks ?? [];
      save([
        ...tasks.filter((t) => !changed.some((c) => c.id === t.id)),
        ...changed,
      ]);
    }
    review(undefined);
    setChat([
      ...chat,
      {
        question: "",
        reply: apply
          ? "Plan updated for " + date + "."
          : "Draft discarded. Your day is unchanged.",
        source: "Local",
      },
    ]);
  }
  return (
    <div className="guide">
      <div className="guideHead">
        <span aria-hidden="true">✦</span>
        <div>
          <b>
            {new Date(date + "T12:00").toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </b>
          <small>
            {cloud
              ? "Groq enabled · Local planning"
              : "Local mode · No cloud requests"}
          </small>
        </div>
      </div>
      <div className="guideLog" ref={feed} role="log" aria-label="Conversation">
        {!chat.length && (
          <div className="guideReply">
            What would make this day easier? I can find space for tasks or help
            you choose what comes first.
          </div>
        )}
        {chat.map((t, i) => (
          <div key={i}>
            {t.question && <div className="guideAsk">{t.question}</div>}
            <div className="guideReply">
              <small>{t.source}</small>
              {t.reply}
            </div>
          </div>
        ))}
        {waiting && <div className="guideWait">Thinking…</div>}
        {proposal && (
          <div className="guideDraft">
            {proposal.changes!.map((t) => (
              <div key={t.id}>
                <b>{t.time === null ? "Anytime" : stamp(t.time)}</b>{" "}
                {t.star ? "★ " : ""}
                {t.title} · {t.min} min
              </div>
            ))}
            <div className="inline">
              <button className="primary" onClick={() => resolve(true)}>
                Apply to day
              </button>
              <button onClick={() => resolve(false)}>Discard</button>
            </div>
          </div>
        )}
      </div>
      <div className="guideChips">
        {[
          "Plan my day",
          "Priorities",
          "Habits",
          "Conflicts",
          "Insights",
          "Morning briefing",
          "Evening recap",
        ].map((q) => (
          <button
            className="soft"
            key={q}
            disabled={waiting || !!proposal}
            onClick={() => ask(q)}
          >
            {q}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
      >
        <input
          autoFocus
          aria-label="Ask Life OS"
          disabled={waiting || !!proposal}
          maxLength={600}
          placeholder="Add reading at 7 pm for 20 min"
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button
          className="primary"
          disabled={!input.trim() || waiting || !!proposal}
          aria-label="Send message"
        >
          ↑
        </button>
      </form>
      <label>
        <input
          type="checkbox"
          checked={cloud}
          disabled={waiting}
          onChange={(e) => setCloud(e.target.checked)}
        />{" "}
        Use Groq for chat and briefings
      </label>
      <small>
        When enabled, Groq receives your question, recent cloud chat, task
        details, habit suggestion and progress totals. Chat clears on close.
      </small>
    </div>
  );
}
