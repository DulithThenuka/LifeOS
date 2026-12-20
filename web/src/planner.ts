export const kinds = ["Focus", "Personal", "Wellness"] as const;
export type Kind = (typeof kinds)[number];
export type Label = { id: number; title: string; kind: Kind };
export type Task = Label & {
  min: number;
  time: number | null;
  done?: boolean;
  star?: boolean;
};
export type Habit = {
  id: number;
  name: string;
  ic: string;
  target: number;
  step: number;
  unit: string;
};
export type Day = {
  tasks: Task[];
  values: Record<number, number>;
  mood: string;
  note: string;
};
export type Workspace = {
  version: 2;
  name: string;
  dark: boolean;
  days: Record<string, Day>;
  habits: Habit[];
  labels: Label[];
};
export const empty = (): Day => ({ tasks: [], values: {}, mood: "", note: "" });
export const initial = (): Workspace => ({
  version: 2,
  name: "",
  dark: false,
  days: {},
  labels: [],
  habits: [
    { id: 0, name: "Water", ic: "water", target: 8, unit: "glasses", step: 1 },
    {
      id: 1,
      name: "Reading",
      ic: "Journal",
      target: 20,
      unit: "pages",
      step: 5,
    },
    { id: 2, name: "Movement", ic: "move", target: 30, unit: "min", step: 10 },
    {
      id: 3,
      name: "Mindfulness",
      ic: "mind",
      target: 10,
      unit: "min",
      step: 5,
    },
  ],
});
export function sample(): Day {
  return {
    ...empty(),
    values: { 0: 3, 1: 10, 2: 30 },
    tasks: [
      {
        id: 1,
        title: "Morning walk",
        kind: "Wellness",
        min: 30,
        time: 480,
        done: true,
      },
      { id: 2, title: "Deep work session", kind: "Focus", min: 60, time: 570 },
      {
        id: 3,
        title: "Lunch with a friend",
        kind: "Personal",
        min: 45,
        time: 750,
      },
      {
        id: 4,
        title: "Review project notes",
        kind: "Focus",
        min: 30,
        time: null,
      },
      {
        id: 5,
        title: "Evening stretch",
        kind: "Wellness",
        min: 15,
        time: null,
      },
    ],
  };
}
export function dateKey(d = new Date()) {
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((n) => String(n).padStart(2, "0"))
    .join("-");
}
export const stamp = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
export const mins = (s: string) =>
  s ? Number(s.slice(0, 2)) * 60 + Number(s.slice(3)) : null;
// Multinomial naive Bayes. Seed examples work offline. Manual labels refine the model.
const examples = {
  Focus:
    "study study exam write draft review work report project presentation prepare design coding code build fix revise research assignment deep focus course practice proposal meeting slides plan read finish homework develop",
  Wellness:
    "walk run gym workout train yoga meditate meditation stretch breathe sleep rest bike dance swim exercise health water break outside park steps lunch breakfast dinner eat cook cycle",
  Personal:
    "buy groceries shop clean room home call family friends birthday mom dad email reply chores organise laundry pay bills journal book dentist appointment errands bank pickup pick up wash",
};
export function predict(title: string, labels: Label[] = []): Kind {
  const tokens = (s: string): string[] =>
    s.toLowerCase().match(/[\p{L}\d]+/gu) || [];
  const sets: [Kind, string[]][] = Object.entries(examples).map(([k, v]) => [
    k as Kind,
    tokens(
      v +
        " " +
        labels
          .filter((l) => l.kind === k)
          .map((l) => l.title)
          .join(" "),
    ),
  ]);
  const vocab = new Set(sets.flatMap((a) => a[1])),
    query = tokens(title).filter((t) => vocab.has(t));
  if (!query.length) return "Personal";
  return sets
    .map(
      ([k, s]) =>
        [
          k,
          query.reduce(
            (a, t) =>
              a +
              Math.log(
                (1 + s.filter((w) => w === t).length) / (s.length + vocab.size),
              ),
            0,
          ),
        ] as const,
    )
    .sort((a, b) => b[1] - a[1])[0][0];
}
export function slots(tasks: Task[], start: number, end: number) {
  const used = tasks
    .filter((t) => t.time !== null)
    .map((t) => [t.time!, t.time! + t.min]);
  const pending = tasks
    .filter((t) => !t.done && t.time === null)
    .sort(
      (a, b) =>
        Number(!!b.star) - Number(!!a.star) ||
        Number(b.kind === "Focus") - Number(a.kind === "Focus"),
    );
  return pending.map((task) => {
    let time: number | null = null;
    for (let t = start; t + task.min <= end; t += 5)
      if (!used.some(([s, e]) => s < t + task.min && t < e)) {
        time = t;
        used.push([t, t + task.min]);
        break;
      }
    return { ...task, time };
  });
}
