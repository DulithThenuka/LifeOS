import { Rich } from "./Rich";
import { useState, useRef, type ReactNode } from "react";
import { label, targets, type Note } from "./knowledge";
function highlight(s: string) {
  return s
    .split(
      /(\/\/[^\n]*|#[^\n]*|"(?:\\.|[^"\\])*"|'[^'\n]*'|\b(?:class|import|def|if|else|async|await|for|while|function|return|let|var|const|public|static|void|new|true|false|null|int|string|print|SELECT|FROM|WHERE)\b|\b\d+\b)/g,
    )
    .map((t, i) =>
      i % 2 ? (
        <span
          key={i}
          style={{
            color: /^(#|\/\/)/.test(t)
              ? "#a7b2ca"
              : /^['"]/.test(t)
                ? "#99e9c6"
                : /^\d/.test(t)
                  ? "#ffc995"
                  : "#c3adff",
          }}
        >
          {t}
        </span>
      ) : (
        t
      ),
    );
}
export function Editor({
  n,
  notes,
  save,
  open,
  select,
}: {
  n: Note;
  notes: Note[];
  save: (s: string) => void;
  open: (id: string) => void;
  select: (s: string) => void;
}) {
  const [rich, visual] = useState(false);
  const [read, mode] = useState(false),
    ref = useRef<HTMLTextAreaElement>(null);
  function wrap(prefix: string, after: string, sample: string) {
    const t = ref.current;
    if (!t) return;
    const a = t.selectionStart,
      b = t.selectionEnd,
      word = n.body.slice(a, b) || sample;
    const before = n.body.slice(0, a) + prefix;
    const result = before + word + after + n.body.slice(b);
    if (result.length > 50000) return;
    save(result);
    requestAnimationFrame(() => {
      t.focus();
      t.setSelectionRange(before.length, before.length + word.length);
    });
  }
  function inline(line: string) {
    return line
      .split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[\[[^\]]+\]\])/g)
      .map((s, i) => {
        if (i % 2 === 0) return s;
        if (s.startsWith("[[")) {
          const name = s.slice(2, -2),
            x = notes.find(
              (t) => label(t).toLowerCase() === name.trim().toLowerCase(),
            );
          return x ? (
            <button className="kbLink" key={i} onClick={() => open(x.id)}>
              {name}
            </button>
          ) : (
            s
          );
        }
        return s.startsWith("**") ? (
          <b key={i}>{s.slice(2, -2)}</b>
        ) : s.startsWith("*") ? (
          <em key={i}>{s.slice(1, -1)}</em>
        ) : (
          <code key={i}>{s.slice(1, -1)}</code>
        );
      });
  }
  function render() {
    const lines = n.body.split("\n"),
      result: ReactNode[] = [];
    for (let i = 0; i < lines.length; i++) {
      const s = lines[i];
      if (s.startsWith("```")) {
        const code = [];
        while (++i < lines.length && !lines[i].startsWith("```"))
          code.push(lines[i]);
        result.push(
          <pre key={i}>
            <small>{s.slice(3)}</small>
            {highlight(code.join("\n"))}
          </pre>,
        );
        continue;
      }
      const index = i;
      result.push(
        <div key={i}>
          {/^- \[[xX ]\] /.test(s) ? (
            <label>
              <input
                type="checkbox"
                checked={s[3] !== " "}
                onChange={() => {
                  lines[index] =
                    s.slice(0, 3) + (s[3] === " " ? "x" : " ") + s.slice(4);
                  save(lines.join("\n"));
                }}
              />
              {inline(s.slice(6))}
            </label>
          ) : /^#{1,3} /.test(s) ? (
            <h3>{inline(s.replace(/^#+ /, ""))}</h3>
          ) : s.startsWith("> ") ? (
            <blockquote>{inline(s.slice(2))}</blockquote>
          ) : s.startsWith("- ") ? (
            <>• {inline(s.slice(2))}</>
          ) : (
            inline(s || " ")
          )}
        </div>,
      );
    }
    return result;
  }
  return (
    <>
      <div className="kbTools">
        {!read &&
          !rich &&
          [
            ["B", "**", "**", "bold"],
            ["I", "*", "*", "italic"],
            ["H", "## ", "", "Heading"],
            ["☑", "- [ ] ", "", "Task"],
            ["❝", "> ", "", "Quote"],
            ["</>", "```js\n", "\n```", "Code"],
            ["[[ ]]", "[[", "]]", "Note title"],
          ].map(([name, b, a, s]) => (
            <button
              key={name}
              title={s}
              aria-label={s === "Note title" ? "Insert note link" : s}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => wrap(b, a, s)}
            >
              {name}
            </button>
          ))}
        <button
          className="soft"
          onClick={() => {
            visual(!rich);
            mode(false);
          }}
        >
          {rich ? "Markdown" : "Rich text"}
        </button>
        <button
          onClick={() => {
            mode(!read);
            visual(false);
          }}
        >
          {read ? "Edit Markdown" : "Read & check"}
        </button>
      </div>
      {rich ? (
        <Rich value={n.body} save={save} select={select} />
      ) : read ? (
        <div
          className="kbRead"
          onMouseUp={() => select(window.getSelection()?.toString() ?? "")}
        >
          {render()}
        </div>
      ) : (
        <textarea
          className="kbWrite"
          aria-label="Note content"
          ref={ref}
          value={n.body}
          placeholder="Write a thought, paste Markdown or link a [[Note title]]…"
          maxLength={50000}
          onChange={(e) => {
            save(e.target.value);
            select("");
          }}
          onBlur={(e) => {
            const t = e.currentTarget;
            select(t.value.slice(t.selectionStart, t.selectionEnd));
          }}
          onSelect={(e) => {
            const t = e.currentTarget;
            select(t.value.slice(t.selectionStart, t.selectionEnd));
          }}
        />
      )}
    </>
  );
}
type Point = { x: number; y: number };
export function Graph({
  notes,
  open,
  active,
}: {
  notes: Note[];
  open: (id: string) => void;
  active: string;
}) {
  const [zoom, set] = useState(1),
    [positions, place] = useState<Record<string, Point>>({}),
    [pan, shift] = useState({ x: 0, y: 0 });
  const drag = useRef<{
    key: string;
    start: Point;
    old: Point;
    moved: boolean;
  } | null>(null);
  const pos = new Map(
    notes.map((n, i) => {
      const a = i * 2.4,
        r = Math.sqrt(i) * (notes.length < 7 ? 142 : 105);
      return [
        n.id,
        positions[n.id] ?? {
          x: 440 + Math.cos(a) * r,
          y: 245 + Math.sin(a) * r,
        },
      ];
    }),
  );
  const edges = notes.flatMap((n) =>
    targets(n, notes).map((t) => [n.id, t.id]),
  );
  return (
    <div className="kbGraph">
      <div className="kbRow">
        <b>
          {notes.length} notes · {edges.length} links
        </b>
        <button onClick={() => set(Math.max(0.15, zoom / 1.25))}>−</button>
        <button
          onClick={() => {
            set(1);
            shift({ x: 0, y: 0 });
            place({});
          }}
        >
          Reset
        </button>
        <button onClick={() => set(Math.min(4, zoom * 1.25))}>+</button>
      </div>
      <svg
        viewBox="0 0 880 490"
        onWheel={(e) =>
          set(Math.min(4, Math.max(0.15, zoom * (e.deltaY < 0 ? 1.12 : 0.89))))
        }
        onPointerDown={(e) => {
          const key =
            (e.target as Element)
              .closest("[data-note]")
              ?.getAttribute("data-note") ?? "";
          drag.current = {
            key,
            start: { x: e.clientX, y: e.clientY },
            old: key ? pos.get(key)! : pan,
            moved: false,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.start.x,
            dy = e.clientY - d.start.y;
          if (!d.moved && Math.hypot(dx, dy) < 4) return;
          d.moved = true;
          const scale =
            (e.currentTarget.getScreenCTM()?.a || 1) * (d.key ? zoom : 1);
          const point = { x: d.old.x + dx / scale, y: d.old.y + dy / scale };
          if (d.key) place((p) => ({ ...p, [d.key]: point }));
          else shift(point);
        }}
        onPointerCancel={() => (drag.current = null)}
        onPointerUp={() => {
          const d = drag.current;
          drag.current = null;
          if (d?.key && !d.moved) open(d.key);
        }}
      >
        <g
          transform={
            "translate(" +
            (440 + pan.x) +
            " " +
            (245 + pan.y) +
            ") scale(" +
            zoom +
            ") translate(-440 -245)"
          }
        >
          {edges.map(([a, b], i) => (
            <line
              key={i}
              x1={pos.get(a)!.x}
              x2={pos.get(b)!.x}
              y1={pos.get(a)!.y}
              y2={pos.get(b)!.y}
              stroke="var(--accent)"
              strokeOpacity=".5"
              strokeDasharray="6 5"
            />
          ))}
          {notes.map((n, i) => {
            const p = pos.get(n.id)!;
            return (
              <g
                data-note={n.id}
                role="button"
                tabIndex={0}
                aria-label={label(n)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") open(n.id);
                }}
                key={n.id}
                transform={"translate(" + p.x + " " + p.y + ")"}
              >
                <title>{label(n)}</title>
                <circle r="28" fill="var(--soft)" />
                <circle
                  r={n.id === active ? 19 : 13}
                  fill={["#8067d0", "#de876b", "#379d89", "#c284be"][i % 4]}
                />
                <text
                  y="46"
                  textAnchor="middle"
                  fill="var(--ink)"
                  fontSize="16"
                >
                  {label(n).slice(0, 20)}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
      <p>
        Drag notes or the background. Use + and − to zoom. Select a note to open
        it.
      </p>
    </div>
  );
}
