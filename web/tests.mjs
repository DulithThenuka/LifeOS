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
import {growth,skyAt} from './src/growth.ts'
import {initial,empty} from './src/planner.ts'
const w=initial()
const day='2026-01-06'
for (const date of ['2025-12-30','2025-12-31','2026-01-01','2026-01-02','2026-01-03','2026-01-04','2026-01-05','2026-01-07'])w.days[date]={...empty(),values:{0:8}}
assert.equal(growth(w,day).xp,175)
assert.equal(growth(w,day).streaks[0],7)
assert.equal(growth(w,'2026-01-07').streaks[0],1)
assert.equal(growth(w,'2026-01-09').streaks[0],0)
w.days[day]={...empty(),values:{0:8}}
assert.equal(growth(w,day).level,3)
w.days[day].values[0]=7
assert.equal(growth(w,day).xp,175)
assert.deepEqual([0,5,12,17,20].map(skyAt),['Night','Morning','Afternoon','Dusk','Night'])
console.log('Passed streak rollover, missed days, future dates, XP reversal, levels and sky boundaries')
