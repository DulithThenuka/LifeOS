import {
  conflict,
  dateKey,
  empty,
  predict,
  scheduled,
  stamp,
  suggest,
  type Workspace,
  type Task,
} from "./planner.ts";

export type Answer = { text: string; changes?: Task[]; localOnly?: boolean };
const reject = (text: string): Answer => ({ text, localOnly: true });
function draft(
  message: string,
  db: Workspace,
  tasks: Task[],
  now: number,
): Answer {
  let title = message
    .replace(
      /^(please )?(add|schedule|create|remind me to)\s+((a )?task[: ]+)?/i,
      "",
    )
    .trim();
  if (
    /\b(tomorrow|yesterday|next week|monday|tuesday|wednesday|thursday|friday|saturday|sunday|every|noon|midnight)\b/i.test(
      title,
    )
  )
    return reject(
      "Select the target day in Life OS first. Then enter one task with a clock time.",
    );
  const star = /\b(urgent|high priority|important)\b/i.test(title);
  title = title.replace(/\b(urgent|high priority|important)\b/gi, "");
  const duration = title.match(
    /\b(?:for\s+)?(\d+)\s*(hours?|hrs?|h|minutes?|mins?|m)\b/i,
  );
  const min = duration
    ? Number(duration[1]) * (/^h/i.test(duration[2]) ? 60 : 1)
    : 30;
  if (duration) title = title.replace(duration[0], "");
  const clock = title.match(
    /\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b|\b(?:at\s+)?(\d{1,2}):(\d{2})\b/i,
  );
  let time: number | null = null;
  if (clock) {
    let hour = Number(clock[1] ?? clock[4]);
    const minute = Number(clock[2] ?? clock[5] ?? 0);
    if (minute > 59 || hour > 23 || (clock[3] && (hour < 1 || hour > 12)))
      return reject("Use a valid time like 9 am or 14:30.");
    if (clock[3]) hour = (hour % 12) + (/pm/i.test(clock[3]) ? 12 : 0);
    time = hour * 60 + minute;
    title = title.replace(clock[0], "");
  }
  title = title.replace(/\s+/g, " ").trim();
  if (
    !title ||
    title.length > 100 ||
    min < 1 ||
    min > 720 ||
    /\bat\s+\d|\bfor\s+\d|\d+\s*(hours?|minutes?|hrs?|mins?)\b/i.test(title)
  )
    return reject(
      "Try “Add study notes at 3 pm for 45 minutes”. Use one title up to 100 characters and 1–720 minutes.",
    );
  const task: Task = {
    title,
    min,
    time,
    star,
    kind: predict(title, db.labels),
    id: Date.now(),
    flexible: time === null,
  };
  while (tasks.some((t) => t.id === task.id)) task.id++;
  if (time !== null && conflict(tasks, task.id, time, min)) {
    const busy = scheduled(tasks).find(
      (t) => t.time < time! + min && t.time + t.min > time!,
    );
    const why = busy
      ? "Overlaps " + busy.title + " at " + stamp(busy.time) + "."
      : "That would run past midnight.";
    const [alt] = suggest(
      [...scheduled(tasks), { ...task, time: null }],
      Math.max(time, now),
      1440,
      false,
      null,
    ).filter((t) => t.id === task.id);
    if (alt.time === null)
      return reject(why + " No later slot fits. Try another time.");
    return {
      text: why + " Here’s a later opening.",
      changes: [{ ...task, time: alt.time }],
    };
  }
  return {
    text: "Review your new " + task.kind.toLowerCase() + " task.",
    changes: [task],
  };
}

export function answer(
  db: Workspace,
  date: string,
  message: string,
  now = new Date(),
): Answer {
  const day = db.days[date] ?? empty(),
    tasks = day.tasks,
    today = dateKey(now);
  const minute =
    date === today ? now.getHours() * 60 + now.getMinutes() + 1 : 0;
  const q = message.toLowerCase().trim();
  if (
    (/^(please )?(add|create|remind me to|schedule)\s/.test(q) &&
      !/^schedule (my )?(day|tasks)$/.test(q)) ||
    (!q.includes("?") && /\bat \d|\bfor \d+\s*(min|hour|hr)/.test(q))
  )
    return draft(message, db, tasks, minute);
  const pending = tasks
    .filter((t) => !t.done)
    .sort((a, b) => {
      const score = (t: Task) =>
        Number(!!t.star) * 100 +
        Number(t.kind === "Focus") * 10 +
        (t.time !== null && t.time >= minute - 1 && t.time < minute + 60
          ? 200
          : 0);
      return (
        score(b) - score(a) ||
        (a.time ?? 1440) - (b.time ?? 1440) ||
        a.min - b.min
      );
    });
  if (
    /plan my day|generate (a )?schedule|^schedule (my )?(day|tasks)$|auto.?plan/.test(
      q,
    )
  ) {
    if (date < today)
      return reject("Choose today or a future day to generate a plan.");
    const options = suggest(
      tasks,
      Math.max(480, Math.ceil(minute / 5) * 5),
      1320,
      false,
      null,
    );
    const changes = options
      .filter((t) => t.time !== null)
      .map(({ oldTime, ...task }) => task);
    const left = options.length - changes.length;
    return {
      localOnly: true,
      text: !options.length
        ? "No unscheduled tasks. Try “Add study notes for 40 min”."
        : "I kept existing appointments and fitted " +
          changes.length +
          " tasks between 08:00 and 22:00, starred tasks first." +
          (left ? " " + left + " didn’t fit and will stay unscheduled." : ""),
      changes: changes.length ? changes : undefined,
    };
  }
  const from = new Date(date + "T12:00");
  from.setDate(from.getDate() - 6);
  const recent = Object.entries(db.days)
    .filter(([key]) => key >= dateKey(from) && key <= date)
    .map(([, d]) => d);
  const all = recent.flatMap((d) => d.tasks),
    finished = all.filter((t) => t.done);
  const stats =
    tasks.length -
    pending.length +
    " of " +
    tasks.length +
    " tasks complete. Over the last 7 days ending " +
    date +
    ", " +
    finished.length +
    " of " +
    all.length +
    " tasks completed, including " +
    finished.filter((t) => t.kind === "Focus").reduce((s, t) => s + t.min, 0) +
    " planned focus minutes.";
  const habits = db.habits.map((h) => ({
    ...h,
    value: day.values[h.id] ?? 0,
    hits: recent.filter((d) => (d.values[h.id] ?? 0) >= h.target).length,
  }));
  const h = habits
    .filter((h) => h.value < h.target)
    .sort(
      (a, b) => a.hits - b.hits || a.value / a.target - b.value / b.target,
    )[0];
  const habit = h
    ? h.name +
      " reached its target on " +
      h.hits +
      " of " +
      recent.length +
      " logged days. Try another " +
      Math.min(h.step, h.target - h.value) +
      " " +
      h.unit +
      " (" +
      h.value +
      "/" +
      h.target +
      " so far)."
    : habits.length
      ? "All habit goals reached. Enjoy the rest of your day."
      : "Add a habit to get a suggestion.";
  const priority =
    pending
      .slice(0, 3)
      .map(
        (t, i) =>
          i +
          1 +
          ". " +
          t.title +
          " · " +
          (t.time === null ? "unscheduled" : stamp(t.time)) +
          " · " +
          t.min +
          " min" +
          (t.star ? " ★" : ""),
      )
      .join("\n") || "No open tasks.";
  const clashes = scheduled(tasks).filter((t) =>
    conflict(tasks, t.id, t.time, t.min),
  );
  if (/conflict|overlap/.test(q))
    return reject(
      clashes.length
        ? "Check these blocks: " + clashes.map((t) => t.title).join(", ")
        : "No overlapping scheduled blocks on " + date + ".",
    );
  if (/habit|routine/.test(q)) return { text: habit };
  if (/insight|productivity|progress/.test(q)) return { text: stats };
  if (/evening|recap/.test(q))
    return {
      text:
        stats +
        "\n" +
        (pending.length
          ? "For tomorrow, consider carrying over “" + pending[0].title + "”."
          : "Time to wind down.") +
        "\n" +
        habit,
    };
  if (/morning|brief/.test(q))
    return {
      text:
        "Good morning. Your priorities for " +
        date +
        "\n" +
        priority +
        "\n" +
        habit,
    };
  if (/priorit|next|focus|schedule|first/.test(q))
    return {
      text:
        priority +
        "\nTasks starting within an hour come first, then stars and focus work.",
    };
  return {
    text: "I can plan your day, rank tasks, check conflicts or review habits. Try “Add reading at 7 pm for 20 min” or “Morning briefing”.",
  };
}

export function facts(db: Workspace, date: string, now = new Date()) {
  return [
    date,
    "Local time " +
      dateKey(now) +
      " " +
      stamp(now.getHours() * 60 + now.getMinutes()),
    ...["Priorities", "Habit", "Insights"].map(
      (q) => answer(db, date, q, now).text,
    ),
    ...scheduled(db.days[date]?.tasks ?? []).map(
      (t) =>
        stamp(t.time) +
        " " +
        t.title +
        " " +
        t.min +
        " min " +
        (t.done ? "done" : "open"),
    ),
  ]
    .join("\n")
    .slice(0, 3000);
}
