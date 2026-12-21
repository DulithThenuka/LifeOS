import { useLayoutEffect, useRef } from "react";

// Convert only the small supported formatting vocabulary. HTML is never persisted.
function serialize(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
  const children = Array.from(node.childNodes);
  if (node.nodeName === "BR") return "\n";
  const inner = children
    .map(
      (c, i) => (i && /^(DIV|P)$/.test(c.nodeName) ? "\n" : "") + serialize(c),
    )
    .join("");
  if (!inner) return "";
  if (node.nodeName === "B" || node.nodeName === "STRONG")
    return "**" + inner + "**";
  if (node.nodeName === "I" || node.nodeName === "EM") return "*" + inner + "*";
  return inner;
}
function populate(el: HTMLElement, body: string) {
  el.replaceChildren();
  let code = false;
  body.split("\n").forEach((line, i) => {
    if (i) el.append(document.createElement("br"));
    if (line.startsWith("```")) code = !code;
    if (code || line.startsWith("```")) {
      el.append(line);
      return;
    }
    for (const s of line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g)) {
      const size =
        s.startsWith("**") && s.endsWith("**") && s.length > 4
          ? 2
          : s.startsWith("*") && s.endsWith("*") && s.length > 2
            ? 1
            : 0;
      if (!size) {
        el.append(s);
        continue;
      }
      const tag = document.createElement(size === 2 ? "b" : "i");
      tag.textContent = s.slice(size, -size);
      el.append(tag);
    }
  });
}
export function Rich({
  value,
  save,
  select,
}: {
  value: string;
  save: (v: string) => void;
  select: (v: string) => void;
}) {
  const editor = useRef<HTMLDivElement>(null),
    last = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    if (editor.current && last.current !== value) {
      populate(editor.current, value);
      last.current = value;
    }
  }, [value]);
  function command(name: string, content?: string) {
    editor.current?.focus();
    document.execCommand(name, false, content);
  }
  return (
    <>
      <div className="kbTools">
        {[
          ["bold", "Bold"],
          ["italic", "Italic"],
          ["removeFormat", "Clear style"],
        ].map(([name, title]) => (
          <button
            key={name}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => command(name)}
          >
            {title}
          </button>
        ))}
      </div>
      <div
        className="kbWrite kbRich"
        aria-label="Rich text"
        role="textbox"
        aria-multiline="true"
        contentEditable
        suppressContentEditableWarning
        ref={editor}
        onDrop={(e) => e.preventDefault()}
        onPaste={(e) => {
          e.preventDefault();
          command("insertText", e.clipboardData.getData("text/plain"));
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            e.preventDefault();
            command("insertLineBreak");
          }
        }}
        onSelect={() => select(window.getSelection()?.toString() ?? "")}
        onInput={(e) => {
          const next = serialize(e.currentTarget);
          if (next.length > 50000) {
            populate(e.currentTarget, value);
            alert("This note is limited to 50,000 characters.");
            return;
          }
          last.current = next;
          save(next);
        }}
      />
    </>
  );
}
