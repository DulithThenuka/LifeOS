import assert from "node:assert/strict";
import { predict, slots } from "./src/planner.ts";
assert.equal(predict("Study exam notes"), "Focus");
assert.equal(predict("walk outside"), "Wellness");
assert.equal(predict("buy groceries"), "Personal");
assert.equal(
  predict("pilates", [{ title: "pilates", kind: "Wellness" }]),
  "Wellness",
);
let open = { min: 30, time: null, kind: "Focus" };
let tasks = [
  { time: 495, min: 30 },
  open,
  { ...open, star: true, min: 15 },
  { ...open, done: true },
];
assert.deepEqual(
  slots(tasks, 480, 555).map((t) => t.time),
  [480, 525],
);
assert.deepEqual(
  slots(tasks, 480, 530).map((t) => t.time),
  [480, null],
);
assert.equal(open.time, null);
console.log(
  "Passed classification, learning, priority, conflicts, capacity, completed task exclusion and preview isolation",
);
import { growth, skyAt } from "./src/growth.ts";
import { initial, empty } from "./src/planner.ts";
const w = initial();
const day = "2026-01-06";
for (const date of [
  "2025-12-30",
  "2025-12-31",
  "2026-01-01",
  "2026-01-02",
  "2026-01-03",
  "2026-01-04",
  "2026-01-05",
  "2026-01-07",
])
  w.days[date] = { ...empty(), values: { 0: 8 } };
assert.equal(growth(w, day).xp, 175);
assert.equal(growth(w, day).streaks[0], 7);
assert.equal(growth(w, "2026-01-07").streaks[0], 1);
assert.equal(growth(w, "2026-01-09").streaks[0], 0);
w.days[day] = { ...empty(), values: { 0: 8 } };
assert.equal(growth(w, day).level, 3);
w.days[day].values[0] = 7;
assert.equal(growth(w, day).xp, 175);
assert.deepEqual([0, 5, 12, 17, 20].map(skyAt), [
  "Night",
  "Morning",
  "Afternoon",
  "Dusk",
  "Night",
]);
console.log(
  "Passed streak rollover, missed days, future dates, XP reversal, levels and sky boundaries",
);
import { summary, conflict, weekDates, suggest } from "./src/planner.ts";
const fixed = {
  title: "Appointment",
  time: 540,
  min: 45,
  id: 1,
  kind: "Personal",
  fixed: true,
};
const flex = {
  title: "Draft",
  time: 660,
  min: 60,
  id: 2,
  kind: "Focus",
  flexible: true,
};
const fresh = {
  title: "Call",
  time: null,
  min: 20,
  id: 3,
  kind: "Personal",
  star: true,
};
const agenda = [fixed, flex, fresh];
assert.equal(summary(agenda, 540).current.id, 1);
assert.equal(summary(agenda, 585).current, undefined);
assert.equal(summary(agenda, 580).free, 1335);
assert.equal(summary(agenda, 580).gaps[0].start, 585);
assert.equal(conflict(agenda, 2, 585, 60), false);
assert.equal(conflict(agenda, 2, 580, 60), true);
assert.equal(conflict(agenda, 2, 1410, 60), true);
assert.deepEqual(
  summary([{ ...fixed, time: 53, min: 80 }], null).hours.slice(0, 3),
  [7, 60, 13],
);
assert.deepEqual(weekDates("2027-01-01").slice(0, 2), [
  "2026-12-28",
  "2026-12-29",
]);
assert.deepEqual(
  suggest(agenda, 530, 700, true, null).map((t) => t.time),
  [585, 605],
);
assert.deepEqual(
  suggest(agenda, 540, 580, true, null).map((t) => t.time),
  [null, null],
);
assert.equal(suggest(agenda, 480, 1000, true, 685).length, 1);
assert.equal(suggest(agenda, 480, 1000, false, null).length, 1);
assert.equal(flex.time, 660);
console.log(
  "Passed clock, week rollover, hour buckets, collisions, free time and rescheduling checks",
);
