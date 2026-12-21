import { empty, slots, type Workspace, type Task, dateKey } from "./planner.ts";
import { offset } from "./goalLogic.ts";
export type Note = {
  id: string;
  title: string;
  body: string;
  path: string;
  tags: string;
  subject: string;
  pin: boolean;
  star: boolean;
  links: string[];
  goal: string;
  updated: string;
};
export type Flash = {
  id: string;
  note: string;
  q: string;
  a: string;
  due: string;
  stage: number;
  reviews: { day: string; pass: boolean }[];
};
export type Library = {
  notes: Note[];
  cards: Flash[];
  subjects: { name: string; exam: string }[];
};
export const blank = (): Library => ({ notes: [], cards: [], subjects: [] });
export function fresh(today: string, path = "") {
  return {
    id: crypto.randomUUID(),
    title: "",
    body: "",
    path,
    tags: "",
    subject: "",
    pin: false,
    star: false,
    links: [],
    goal: "",
    updated: today,
  } as Note;
}
export const label = (n: Note) => n.title.trim() || "Untitled";
export const tags = (n: Note) =>
  n.tags
    .split(/[,#]/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
export function targets(n: Note, notes: Note[]) {
  const refs = Array.from(n.body.matchAll(/\[\[([^\]\n]+)\]\]/g), (m) =>
    m[1].trim().toLowerCase(),
  );
  return notes.filter(
    (x) =>
      x.id !== n.id &&
      (n.links.includes(x.id) || refs.includes(x.title.trim().toLowerCase())),
  );
}
const words = (s: string) =>
  new Set(s.toLowerCase().match(/[\p{L}\p{N}\p{M}]{3,}/gu) ?? []);
export function related(n: Note, notes: Note[]) {
  const terms = words(n.title + " " + n.body.slice(0, 500));
  return notes
    .filter((x) => x.id !== n.id)
    .map((x) => ({
      x,
      score:
        (x.subject && x.subject === n.subject ? 4 : 0) +
        tags(x).filter((t) => tags(n).includes(t)).length * 3 +
        [...words(x.title + " " + x.body.slice(0, 500))].filter((t) =>
          terms.has(t),
        ).length,
    }))
    .filter((r) => r.score)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((r) => r.x);
}
export function passages(notes: Note[], query: string) {
  const keys = words(query);
  return notes
    .flatMap((n) =>
      n.body
        .split(/\n+/)
        .filter((s) => s.trim())
        .map((s) => {
          const line = label(n) + ": " + s.slice(0, 500),
            terms = words(line);
          return { line, score: [...keys].filter((t) => terms.has(t)).length };
        }),
    )
    .filter((x) => x.score)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((x) => x.line)
    .join("\n");
}
export function studyXP(lib: Library | undefined, today: string) {
  return (lib?.cards ?? []).reduce(
    (sum, c) =>
      sum +
      5 *
        new Set(
          c.reviews.filter((r) => r.pass && r.day <= today).map((r) => r.day),
        ).size,
    0,
  );
}
export function grade(c: Flash, pass: boolean, today: string): Flash {
  const stage = pass ? Math.min(6, c.stage + 1) : 0;
  return {
    ...c,
    stage,
    due: offset(today, [0, 1, 3, 7, 14, 30, 60][stage]),
    reviews: [...c.reviews, { day: today, pass }].slice(-500),
  };
}
export function pairs(text: string) {
  return text
    .split("\n")
    .flatMap((line) => {
      const m = line
        .replace(/^[-*#\d. ]+/, "")
        .match(/^(.{1,180}?)(?:\s*\|\s*|:\s+|\s+[-–—]\s+)(.{1,500})$/);
      return m && m[1].trim() && m[2].trim()
        ? [{ q: m[1].trim(), a: m[2].trim() }]
        : [];
    })
    .slice(0, 8);
}
export function localDeck(n: Note) {
  const found = pairs(n.body);
  if (found.length) return found;
  return n.body
    .split(/[.!?\n]+/)
    .flatMap((s) => {
      const term = s.match(/[\p{L}\p{M}]{5,}/u)?.[0];
      return term && s.length < 160
        ? [{ q: s.replace(term, "____").trim(), a: term }]
        : [];
    })
    .slice(0, 6);
}
export function revision(
  db: Workspace,
  n: Note,
  day: string,
  title: string,
  min: number,
  now = new Date(),
) {
  const data = db.days[day] ?? empty();
  let id = Date.now();
  while (data.tasks.some((t) => t.id === id)) id++;
  const task: Task = {
    id,
    title,
    min,
    kind: "Focus",
    flexible: true,
    time: null,
    noteId: n.id,
  };
  const start =
    day === dateKey(now)
      ? Math.max(
          480,
          5 * Math.ceil((now.getHours() * 60 + now.getMinutes() + 1) / 5),
        )
      : 480;
  const next = slots(
    [...data.tasks.filter((t) => t.time !== null), task],
    start,
    1320,
  )[0];
  return { ...db.days, [day]: { ...data, tasks: [...data.tasks, next] } };
}
