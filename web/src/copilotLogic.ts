import {
  dateKey,
  empty,
  weekDates,
  stamp,
  type Task,
  type Workspace,
} from "./planner.ts";
import { optimize } from "./optimizer.ts";
import { answer, facts } from "./coach.ts";

export type Turn = NonNullable<Workspace["conversation"]>[number];
export type Proposal = {
  days: Workspace["days"];
  lines: string[];
  message: string;
};
export const remember = (history: Turn[], turn: Turn) =>
  [...history, turn].slice(-40);
export function context(db: Workspace, date: string) {
  return {
    context: (week(db, date, false).text + "\n" + facts(db, date)).slice(
      0,
      3000,
    ),
    history: (db.conversation ?? [])
      .filter((t) => t.source === "Groq")
      .slice(-5)
      .map((t) => JSON.stringify(t))
      .join("\n")
      .slice(-1800),
  };
}
export function week(db: Workspace, date: string, si: boolean) {
  const dates = weekDates(date);
  const rows = dates.map((d) => {
    const tasks = db.days[d]?.tasks ?? [],
      done = tasks.filter((t) => t.done);
    return {
      d,
      n: tasks.length,
      done: done.length,
      focus: done
        .filter((t) => t.kind === "Focus")
        .reduce((s, t) => s + t.min, 0),
      minutes: tasks.reduce((s, t) => s + t.min, 0),
      open: tasks.filter((t) => !t.done && t.time === null).length,
    };
  });
  const total = rows.reduce((s, r) => s + r.n, 0),
    done = rows.reduce((s, r) => s + r.done, 0),
    focus = rows.reduce((s, r) => s + r.focus, 0),
    open = rows.reduce((s, r) => s + r.open, 0);
  const peak = rows.reduce((a, b) => (a.minutes >= b.minutes ? a : b));
  const tip = !total
    ? si
      ? "මේ සතියට කාර්යයක් එක් කරන්න."
      : "Add your first task to give this week a starting point."
    : open
      ? si
        ? "වේලාවක් නැති කාර්ය " + open + "ක් සඳහා සතිය සැලසුම් කරන්න."
        : "Plan the week to find time for " + open + " unscheduled tasks."
      : done === total
        ? si
          ? "සියලු කාර්ය අවසන්. විවේකයක් ගන්න."
          : "Everything is complete. Protect some time for rest."
        : si
          ? peak.d + " දින වැඩ වැඩියි. විවේකයක් වෙන් කරන්න."
          : "Your busiest day is " +
            peak.d +
            " (" +
            peak.minutes +
            " min). Leave a break between blocks.";
  const text =
    dates[0] +
    " – " +
    dates[6] +
    "\n" +
    (si ? "අවසන් කළ කාර්ය " : "Tasks completed ") +
    done +
    "/" +
    total +
    " · " +
    focus +
    (si
      ? " මිනිත්තු (අවසන් කළ Focus කාර්ය)"
      : " estimated focus minutes completed") +
    "\n" +
    tip;
  return { dates, rows, total, done, open, focus, tip, text };
}
export function weeklyPlan(
  db: Workspace,
  date: string,
  si: boolean,
  now = new Date(),
): Proposal {
  const days = { ...db.days },
    lines: string[] = [];
  let missed = 0;
  for (const d of weekDates(date)) {
    if (d < dateKey(now) || !db.days[d]) continue;
    const plan = optimize(db, d, now);
    missed += plan.missed;
    if (!plan.changes.length) continue;
    days[d] = { ...db.days[d], tasks: plan.tasks };
    for (const c of plan.changes)
      lines.push(
        d +
          " · " +
          (c.task.time === null ? "" : stamp(c.task.time) + " → ") +
          stamp(c.start) +
          " · " +
          c.task.title,
      );
  }
  return {
    days,
    lines,
    message:
      (si ? "යෝජිත වෙනස්කම් " : "Suggested moves ") +
      lines.length +
      " · " +
      missed +
      (si ? "කට ඉඩ නැත." : " could not fit. ") +
      (si ? " එකම දින තුළ පමණයි." : "Each task stays on its original day."),
  };
}
export function divide(
  db: Workspace,
  date: string,
  id: number,
  si: boolean,
): Proposal {
  const day = db.days[date],
    t = day?.tasks.find((x) => x.id === id);
  if (!t || t.done || t.fixed || t.min < 3)
    throw Error("Choose an open task of at least three minutes.");
  const steps = si
    ? ["සූදානම් වන්න", "ප්‍රධාන වැඩ කොටස", "පරීක්ෂා කරන්න"]
    : /study|exam|learn|revise/i.test(t.title)
      ? ["Review key concepts", "Practice questions", "Check answers"]
      : /code|build|develop|implement/i.test(t.title)
        ? ["Define acceptance criteria", "Implement", "Test and review"]
        : /write|report|essay/i.test(t.title)
          ? ["Outline", "Draft", "Proofread"]
          : t.kind === "Wellness"
            ? ["Prepare", "Practice", "Wind down"]
            : ["Prepare", "Do the main work", "Review"];
  const edge = Math.max(1, Math.floor(t.min / 5));
  let start = t.time,
    next = Date.now();
  const parts = steps.map((step, i) => {
    while (day.tasks.some((x) => x.id === next)) next++;
    const part = {
      ...t,
      id: i === 0 ? t.id : next++,
      title: (step + " · " + t.title).slice(0, 100),
      time: start,
      min: i === 1 ? t.min - 2 * edge : edge,
    };
    if (start !== null) start += part.min;
    return part;
  });
  return {
    message:
      (si ? "කොටස් තුනකට බෙදන්න · " : "Replace this task with three steps · ") +
      t.title,
    days: {
      ...db.days,
      [date]: {
        ...day,
        tasks: day.tasks.flatMap((x) => (x.id === id ? parts : [x])),
      },
    },
    lines: parts.map(
      (t) =>
        (t.time === null ? "" : stamp(t.time) + " · ") +
        t.title +
        " · " +
        t.min +
        " min",
    ),
  };
}
export function localReply(
  db: Workspace,
  date: string,
  q: string,
  si: boolean,
): { text: string; proposal?: Proposal; private?: boolean } {
  const stats = week(db, date, si);
  if (/plan (my |this |the )?week|සතිය සැලසුම්/i.test(q)) {
    const proposal = weeklyPlan(db, date, si);
    return {
      text: proposal.message,
      proposal: proposal.lines.length ? proposal : undefined,
      private: true,
    };
  }
  if (/weekly report|this week|සති වාර්තා|සතියේ/i.test(q))
    return { text: stats.text };
  const day = db.days[date] ?? empty();
  const todo = day.tasks
    .filter((t) => !t.done)
    .sort(
      (a, b) =>
        Number(!!b.star) - Number(!!a.star) ||
        (a.time ?? 1440) - (b.time ?? 1440),
    );
  const top = todo[0];
  if (/coach|suggest|recommend|පුහුණු|උපදෙස්/i.test(q)) {
    return {
      text: top
        ? (si
            ? "මුලින්ම මේ කාර්යයට මිනිත්තු " +
              Math.min(25, top.min) +
              "ක් වෙන් කරන්න · "
            : "Start with " + Math.min(25, top.min) + " minutes on ") +
          top.title +
          ".\n" +
          stats.tip
        : stats.tip,
    };
  }
  if (/^එක් කරන්න\s/.test(q)) {
    const match = q.match(
      /^එක් කරන්න\s+(.+?)\s+(?:(\d{1,2}:\d{2})\s+)?මිනිත්තු\s+(\d+)$/,
    );
    if (!match)
      return {
        text: "උදාහරණයක් · එක් කරන්න පාඩම් කිරීම 16:00 මිනිත්තු 30",
        private: true,
      };
    const raw = answer(
      db,
      date,
      "Add " +
        match[1] +
        (match[2] ? " at " + match[2] : "") +
        " for " +
        match[3] +
        " min",
    );
    const res: ReturnType<typeof localReply> = {
      text: raw.text,
      private: true,
    };
    if (raw.changes)
      res.proposal = {
        message: raw.text,
        lines: raw.changes.map(
          (t) =>
            (t.time === null ? "ඕනෑම වේලාවක" : stamp(t.time)) +
            " · " +
            t.title +
            " · " +
            t.min +
            " min",
        ),
        days: {
          ...db.days,
          [date]: { ...day, tasks: [...day.tasks, ...raw.changes] },
        },
      };
    if (res.proposal) {
      res.text =
        match[2] && res.proposal.lines[0].split(" ")[0] !== match[2]
          ? "වේලාව වෙනස් කර ඇත. යෝජිත වේලාව බලන්න."
          : "කාර්යය පරීක්ෂා කර තහවුරු කරන්න.";
      res.proposal.message = res.text;
    } else res.text = "වේලාව හෝ කාලය පරීක්ෂා කර නැවත උත්සාහ කරන්න.";
    return res;
  }
  if (si || /[\u0D80-\u0DFF]/.test(q)) {
    if (/පුරුදු/.test(q)) {
      const h = db.habits.find((h) => (day.values[h.id] ?? 0) < h.target);
      return {
        text: h
          ? "අද ඉලක්කය · " +
            h.name +
            " " +
            (day.values[h.id] ?? 0) +
            "/" +
            h.target
          : "අද පුරුදු ඉලක්ක සම්පූර්ණයි.",
      };
    }
    return {
      text: top
        ? "අද ප්‍රමුඛ කාර්යය · " +
          top.title +
          " (" +
          top.min +
          " මිනිත්තු)\n" +
          stats.tip
        : stats.text,
    };
  }
  const result = answer(db, date, q);
  if (result.changes) {
    const changes = result.changes;
    return {
      text: result.text,
      private: true,
      proposal: {
        message: result.text,
        lines: changes.map(
          (t) =>
            (t.time === null ? "Anytime" : stamp(t.time)) +
            " · " +
            t.title +
            " · " +
            t.min +
            " min",
        ),
        days: {
          ...db.days,
          [date]: {
            ...day,
            tasks: [
              ...day.tasks.filter((t) => !changes.some((c) => c.id === t.id)),
              ...changes,
            ],
          },
        },
      },
    };
  }
  return { text: result.text, private: result.localOnly };
}
