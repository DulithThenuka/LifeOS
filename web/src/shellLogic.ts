import type { Workspace } from "./planner.ts";
import { offset, cards } from "./goalLogic.ts";
export const groups = [
  ["Workspace", "Today", "Planner", "Focus", "Goals"],
  ["Personal", "Habits", "Journal", "Notes", "Wellness", "Finance"],
  ["Intelligence", "Analytics", "Copilot"],
];
export const pages = groups
  .flatMap((g) => g.slice(1))
  .concat("Settings", "Security");
export const mobileTabs = ["Today", "Planner", "Habits", "Journal"];
export const morePages = pages.filter((name) => !mobileTabs.includes(name));
export const widgets = [
  "Habits",
  "Water",
  "Bookshelf",
  "Sleep",
  "Agenda",
  "Explore",
  "Briefing",
  "Weather",
  "Deadlines",
  "Notes",
  "Finance",
  "Wellness",
  "Schedule",
  "Focus",
  "Journal",
  "Garden",
];
export const accents = {
  Bloom: ["#913754", "#e3bcff"],
  Iris: ["#6950ba", "#c6b8ff"],
  Pine: ["#13725e", "#83ddc7"],
  Ocean: ["#2562a1", "#9dc9ff"],
  Berry: ["#a63b70", "#ffabd3"],
};
export type Preferences = {
  sanctuary?: import("./sanctuaryLogic").Keepsakes;
  view?: import("./views").View;
  atmosphere?: import("./views").Atmosphere;
  dial?: boolean;
  personal?: {
    interests: string;
    lifestyle: string;
    academic: string;
    career: string;
    zone: string;
    region: string;
  };
  collapsed?: boolean;
  photo?: string;
  bio?: string;
  language?: "si" | "en";
  accent?: keyof typeof accents;
  order?: string[];
  hidden?: string[];
  quiet?: boolean;
  private?: boolean;
  reduce?: boolean;
  read?: string[];
};
export function order(list?: string[]) {
  return [
    ...new Set([
      ...(Array.isArray(list) ? list.filter((x) => widgets.includes(x)) : []),
      ...widgets,
    ]),
  ];
}
export function reorder(list: string[], from: string, to: string) {
  const a = list.slice(),
    i = a.indexOf(from),
    j = a.indexOf(to);
  if (i >= 0 && j >= 0) a.splice(j, 0, ...a.splice(i, 1));
  return a;
}
export type Hit = {
  name: string;
  page: string;
  id?: string;
  date?: string;
  key?: string;
};
export function search(db: Workspace, q: string) {
  const query = q.trim().toLowerCase();
  let found: Hit[] = [];
  function add(
    name: string,
    page: string,
    id?: string,
    date?: string,
    extra = "",
  ) {
    if (
      found.length < 60 &&
      (name + " " + page + " " + extra).toLowerCase().includes(query)
    )
      found.push({ name, page, id, date });
  }
  pages.forEach((p) => add(p === "Notes" ? "Second Brain" : p, p));
  if (!query) return found;
  for (const n of db.brain?.notes ?? [])
    add(n.title || "Untitled", "Notes", n.id, undefined, n.tags + " " + n.body);
  for (const g of db.goals ?? []) add(g.title, "Goals", g.id);
  for (const h of db.habits) add(h.name, "Habits");
  for (const d of Object.keys(db.days).sort().reverse()) {
    const day = db.days[d];
    for (const t of day.tasks) add(t.title, "Planner", undefined, d, d);
    if (day.note) add("Journal · " + d, "Journal", undefined, d, day.note);
    if (day.dayNote)
      add("Day note · " + d, "Planner", undefined, d, day.dayNote);
    if (found.length >= 60) break;
  }
  return found;
}
export function deadlines(db: Workspace, today: string) {
  const ms = cards(db);
  const list: Hit[] = [];
  for (const g of db.goals ?? []) {
    const tasks = ms.filter((t) => t.milestone.goal === g.id);
    if (!tasks.length || tasks.some((t) => !t.done))
      list.push({
        name: g.title,
        page: "Goals",
        id: g.id,
        date: g.due,
        key: "g" + g.id + g.due,
      });
  }
  for (const s of db.brain?.subjects ?? [])
    if (s.exam && s.exam >= today)
      list.push({
        name: s.name + " exam",
        page: "Notes",
        date: s.exam,
        key: "e" + s.name + s.exam,
      });
  return list.sort((a, b) => a.date!.localeCompare(b.date!));
}
export function notices(db: Workspace, today: string) {
  const end = offset(today, 7);
  const a = deadlines(db, today).filter((h) => h.date! <= end);
  for (const t of db.days[today]?.tasks ?? [])
    if (!t.done && (t.star || t.time !== null))
      a.push({
        name: t.title,
        date: today,
        page: "Planner",
        key: today + "t" + t.id + "-" + t.time,
      });
  const due = db.brain?.cards.filter((c) => c.due <= today).length;
  if (due)
    a.push({
      name: due + " cards ready for review",
      page: "Notes",
      key: today + "r" + due,
    });
  return a;
}
export function validPrefs(p: Preferences) {
  return (
    p &&
    typeof p === "object" &&
    !Array.isArray(p) &&
    (p.view === undefined ||
      ["Village", "Camp", "Lotus", "Lanterns", "Classic"].includes(p.view)) &&
    (p.atmosphere === undefined ||
      ["Scene default", "Clear", "Snow", "Rain", "Aurora"].includes(
        p.atmosphere,
      )) &&
    (p.dial === undefined || typeof p.dial === "boolean") &&
    [p.order, p.hidden, p.read].every(
      (a) =>
        a === undefined ||
        (Array.isArray(a) && a.every((x) => typeof x === "string")),
    ) &&
    (!p.photo ||
      (typeof p.photo === "string" &&
        /^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(p.photo) &&
        p.photo.length < 100000)) &&
    (p.personal === undefined ||
      (p.personal !== null &&
        typeof p.personal === "object" &&
        [
          "interests",
          "lifestyle",
          "academic",
          "career",
          "zone",
          "region",
        ].every((key) => {
          const value =
            p.personal![key as keyof NonNullable<Preferences["personal"]>];
          return typeof value === "string" && value.length <= 100;
        }))) &&
    (!p.bio || typeof p.bio === "string")
  );
}
