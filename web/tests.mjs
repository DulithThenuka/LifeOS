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

import { answer, facts } from "./src/coach.ts";
{
  const db = initial();
  const date = "2026-12-20";
  const now = new Date(date + "T08:04:00");
  const ask = (q) => answer(db, date, q, now);
  const day = (db.days[date] = empty());
  day.note = day.dayNote = "PRIVATE";
  const [study] = ask("Add urgent study notes at 9 am for 45 minutes").changes;
  assert.equal(study.time, 540);
  assert.equal(study.title, "study notes");
  assert.equal(study.kind, "Focus");
  assert.equal(study.star, true);
  assert.equal(study.min, 45);
  assert.equal(day.tasks.length, 0);
  day.tasks.push({ ...study, fixed: true });
  assert.equal(ask("Add walk at 9:20 am").changes[0].time, 585);
  assert.equal(ask("Add walk at 12 pm").changes[0].time, 720);
  assert.equal(ask("Add walk at 12 am").changes[0].time, 0);
  for (const q of [
    "Add walk at 25:00",
    "Add walk at 23:50",
    "Add walk tomorrow",
    "Add study for 0 minutes",
    "Add walk at 12:60",
  ]) {
    assert.equal(ask(q).changes, undefined);
  }
  day.tasks.push(
    { ...study, id: 23, title: "Write", time: null, min: 90, star: false },
    { ...study, id: 24, title: "Call", time: null, min: 20 },
    { ...study, id: 25, title: "Done", time: null, done: true },
  );
  const plan = ask("Plan my day").changes;
  assert.deepEqual(
    plan.map((t) => [t.id, t.time]),
    [
      [24, 485],
      [23, 585],
    ],
  );
  assert.equal(day.tasks[1].time, null);
  assert.match(ask("Morning briefing").text, /Call/);
  assert.match(ask("Evening recap").text, /1 of 4/);
  assert.match(ask("Insights").text, /45 planned focus/);
  day.values[0] = 8;
  assert.match(ask("Habits").text, /Reading/);
  assert.ok(!facts(db, date, now).includes("PRIVATE"));
  assert.equal(
    answer(db, date, "Plan my day", new Date(date + "T22:05")).changes,
    undefined,
  );
  console.log(
    "Passed assistant drafts, scheduling, briefings, habit insights and context privacy",
  );
}

import { angle, rotate, optimize } from "./src/optimizer.ts";
{
  assert.equal(angle(1, 0), 360);
  assert.equal(rotate(710, 715, -715), 720);
  assert.equal(rotate(10, 15, -5), 1430);
  assert.equal(rotate(480, 488, 501), 495);
  const db = initial(),
    day = empty(),
    date = "2026-12-20",
    now = new Date(date + "T08:14:30");
  db.days[date] = day;
  const focus = { id: 1, title: "Focus", kind: "Focus", min: 45, time: null };
  day.tasks.push(
    focus,
    { ...focus, id: 2, time: 540, fixed: true },
    { ...focus, id: 3, time: 660, done: true },
    { ...focus, id: 4, time: 480, flexible: true },
  );
  assert.equal(optimize(db, date, now).tasks[0].time, 600);
  for (let i = 10; i < 20; i++)
    db.days["2026-12-" + i] = {
      ...empty(),
      tasks: [{ ...focus, time: 900, done: true }],
    };
  const plan = optimize(db, date, now);
  assert.equal(plan.samples, 10);
  assert.equal(plan.tasks[0].time, 900);
  assert.deepEqual(plan.tasks.slice(1), day.tasks.slice(1));
  assert.equal(focus.time, null);
  day.tasks.push(
    { ...focus, id: 5, time: 900, fixed: true },
    { ...focus, id: 6, time: null, star: true },
  );
  const next = optimize(db, date, now);
  for (const t of next.tasks)
    assert.ok(!conflict(next.tasks, t.id, t.time, t.min));
  assert.equal(next.tasks[5].time, 525 + 60); // first 45-minute gap after the morning blocks
  assert.equal(optimize(db, date, new Date(date + "T21:59")).missed, 2);
  assert.equal(
    optimize(db, date, new Date("2026-12-21T08:00")).changes.length,
    0,
  );
  console.log(
    "Passed clock rotation, completion history, pinned blocks, priorities and no-fit cases",
  );
}

import {
  context,
  divide,
  localReply,
  remember,
  week,
  weeklyPlan,
} from "./src/copilotLogic.ts";
{
  const db = initial(),
    date = "2026-12-21",
    now = new Date(date + "T08:01");
  const first = {
    id: 1,
    title: "Write report",
    kind: "Focus",
    min: 71,
    time: null,
  };
  const fixed = { ...first, id: 2, title: "Meeting", time: 600, fixed: true };
  db.days[date] = {
    ...empty(),
    note: "PRIVATE",
    dayNote: "HIDDEN",
    tasks: [first, fixed],
  };
  db.days["2026-12-22"] = {
    ...empty(),
    tasks: [
      { ...first, id: 3 },
      { ...fixed, done: true },
    ],
  };
  const stats = week(db, date, false);
  assert.equal(stats.total, 4);
  assert.equal(stats.done, 1);
  assert.equal(stats.open, 2);
  const plan = weeklyPlan(db, date, false, now);
  assert.equal(plan.lines.length, 2);
  assert.equal(first.time, null);
  assert.equal(plan.days[date].tasks[1].time, 600);
  db.days = plan.days;
  const split = divide(db, date, 1, false).days[date].tasks;
  assert.equal(split.length, 4);
  assert.equal(split[2].time + split[2].min, split[0].time + 71);
  for (const t of split) assert.ok(!conflict(split, t.id, t.time, t.min));
  assert.throws(() => divide(db, date, 2, false));
  assert.match(localReply(db, date, "සති වාර්තාව", true).text, /අවසන් කළ/);
  for (let i = 0; i < 42; i++)
    db.conversation = remember(db.conversation ?? [], {
      q: "Q" + i,
      a: "A" + i,
      date,
      source: i === 41 ? "Local" : "Groq",
    });
  assert.equal(db.conversation.length, 40);
  const payload = context(db, date);
  assert.ok(!/PRIVATE|HIDDEN|Q41/.test(JSON.stringify(payload)));
  assert.ok(payload.history.includes("Q40"));
  console.log(
    "Passed Copilot weekly totals, previews, time preservation, history limits and context privacy",
  );
}
{
  const result = localReply(
    initial(),
    "2026-12-21",
    "එක් කරන්න පාඩම් කිරීම 16:00 මිනිත්තු 30",
    true,
  );
  assert.equal(result.proposal.days["2026-12-21"].tasks[0].time, 960);
}

import {
  parseMoney,
  dueOn,
  blankLedger,
  summaryFor,
  reportCSV,
  forecast,
  monthOffset,
} from "./src/ledger.ts";
{
  assert.equal(parseMoney("101.09"), 10109);
  assert.equal(parseMoney("-0.12", "signed"), -12);
  for (const value of [
    "0",
    "1.201",
    "NaN",
    "-10",
    "1e9",
    "1000000001",
    "",
    "0.00",
  ])
    assert.throws(() => parseMoney(value));
  const b = {
    id: "bill",
    name: "Phone",
    wallet: "a",
    amount: 900,
    start: "2024-01-31",
  };
  assert.equal(dueOn(b, "2024-02"), "2024-02-29");
  assert.equal(dueOn(b, "2024-03"), "2024-03-31");
  assert.equal(dueOn(b, "2025-02"), "2025-02-28");
  assert.equal(dueOn({ ...b, until: "2024-02-28" }, "2024-02"), null);
  assert.equal(monthOffset("2026-01", -1), "2025-12");
  const db = blankLedger();
  db.wallets = [
    { id: "a", name: "Cash", currency: "LKR", opening: 500 },
    { id: "b", name: "Foreign", currency: "USD", opening: 3200 },
  ];
  db.bills = [b];
  const item = {
    wallet: "a",
    date: "2026-02-10",
    kind: "Expense",
    category: "Food",
    name: "=unsafe",
    amount: 1000,
  };
  db.entries = [
    item,
    { ...item, wallet: "b", amount: 100 },
    { ...item, kind: "Income", amount: 2000 },
  ];
  assert.equal(summaryFor(db, "USD", "2026-02").total, 3100);
  const feb = summaryFor(db, "LKR", "2026-02");
  assert.deepEqual([feb.total, feb.net, feb.pending], [1500, 1000, 900]);
  db.entries.push({ ...item, date: "2026-02-28", amount: 900, bill: "bill" });
  assert.equal(summaryFor(db, "LKR", "2026-02").pending, 0);
  assert.equal(summaryFor(db, "LKR", "2026-03").pending, 900);
  assert.ok(reportCSV(db, "2026-02", "LKR").includes("'=unsafe"));
  assert.equal(forecast(db.entries, "2026-02-02"), null);
  const samples = ["2025-11", "2025-12", "2026-01"].flatMap((m) => [
    { ...item, date: m + "-01" },
    { ...item, date: m + "-19", amount: 500 },
  ]);
  assert.equal(
    forecast([...samples, item, { ...item, date: "2026-02-20" }], "2026-02-10")
      .estimate,
    1500,
  );
  console.log(
    "Passed money precision, currencies, month-end recurrence, CSV handling and spending forecasts",
  );
}

import {
  average,
  lengthOfSleep,
  fresh as freshLog,
  progress,
  changeHabit,
  rowsFor,
  weeklyCSV,
  recommend,
} from "./src/wellbeing.ts";
{
  const db = initial(),
    date = "2026-12-20",
    d = empty();
  db.days[date] = d;
  assert.equal(lengthOfSleep({ bed: 1350, wake: 375 }), 465);
  assert.equal(lengthOfSleep({ bed: 100, wake: 400 }), 300);
  assert.equal(average([undefined, 4, 2]), 3);
  assert.equal(average([]), undefined);
  Object.assign(d, changeHabit(d, 2, 30, 10));
  const log = freshLog();
  log.workouts = [{ id: "walk", name: "Walk", minutes: 40, effort: "Light" }];
  log.sessions = [{ id: "sit", name: "Quiet", minutes: 10 }];
  log.meals = [
    { name: "Private meal", id: "one", kind: "Lunch", kcal: 324, protein: 7 },
  ];
  log.body = { weight: 62.25 };
  Object.assign(d, progress(d, log, db));
  assert.equal(d.values[2], 30);
  assert.equal(growth(db, date).xp, 50);
  assert.equal(rowsFor(db, date)[6].movement, 50);
  Object.assign(d, progress(d, d.wellbeing, db));
  assert.equal(growth(db, date).xp, 50);
  Object.assign(d, progress(d, { ...d.wellbeing, workouts: [] }, db));
  assert.equal(d.values[2], 10);
  assert.equal(growth(db, date).xp, 25);
  Object.assign(d, changeHabit(d, 2, 30, 10));
  assert.equal(d.values[2], 20);
  Object.assign(d, progress(d, { ...d.wellbeing, sessions: [] }, db));
  assert.equal(growth(db, date).xp, 0);
  assert.ok(!JSON.stringify(context(db, date)).includes("Private meal"));
  assert.ok(!JSON.stringify(context(db, date)).includes("62.25"));
  assert.ok(weeklyCSV(db, date).includes("324,7"));
  for (const n of [17, 18, 19])
    db.days["2026-12-" + n] = { ...empty(), values: { 0: 8 } };
  assert.match(recommend(db, date), /Water reached its goal on 3 of 3/);
  console.log(
    "Passed overnight sleep, missing readings, workout and XP reversal, weekly data, local model and prompt isolation",
  );
}

import {
  cards,
  daysUntil,
  goalXP,
  parseSteps,
  recordDates,
  report,
  schedule as planMilestones,
} from "./src/goalLogic.ts";
{
  const d = "2028-02-29",
    goal = { id: "a" },
    now = new Date(d + "T08:01");
  const db = {
    goals: [goal],
    days: { [d]: { tasks: [{ id: 1, time: 480, min: 45, fixed: true }] } },
  };
  const step = { title: "Prototype", day: d, min: 30 };
  const days = planMilestones(db, goal, "Studio", [step, step], now);
  assert.deepEqual(
    days[d].tasks.map((t) => t.time),
    [480, 525, 555],
  );
  assert.equal(db.days[d].tasks.length, 1);
  assert.equal(
    planMilestones(db, goal, "Studio", [step], new Date(d + "T21:50"))[d]
      .tasks[1].time,
    null,
  );
  const change = (days, i, done) =>
    recordDates(
      days,
      {
        [d]: {
          tasks: days[d].tasks.map((t, j) => (i === j ? { ...t, done } : t)),
        },
      },
      d,
    );
  const first = change(days, 1, true),
    both = change(first, 2, true);
  assert.equal(goalXP({ ...db, days: first }, d), 10);
  assert.equal(goalXP({ ...db, days: both }, d), 70);
  assert.equal(goalXP({ ...db, days: both }, "2028-02-28"), 0);
  assert.equal(goalXP({ ...db, days: change(both, 2, false) }, d), 10);
  const list = cards({ ...db, days: both });
  assert.equal(report(list, d, true).length, 29);
  assert.equal(
    report(list, d, false).reduce((a, r) => a + r.done, 0),
    2,
  );
  assert.equal(daysUntil(d, "2028-03-01"), 1);
  assert.deepEqual(parseSteps("1. Draft\n2. Publish\n- Draft"), [
    "Draft",
    "Publish",
  ]);
  console.log(
    "Passed goal scheduling, full-day fallback, XP reversal, reviews and AI parsing",
  );
}

import {
  blank,
  fresh as newNote,
  targets,
  related,
  localDeck,
  grade,
  studyXP,
  passages,
  revision,
} from "./src/knowledge.ts";
{
  const today = "2026-12-21";
  const a = {
    ...newNote(today),
    title: "Layers",
    body: "DNS: Name resolution\n[[Transport]]",
    tags: "study",
  };
  const b = {
    ...newNote(today),
    title: "Transport",
    body: "TCP guarantees ordering.",
    tags: "study",
  };
  assert.deepEqual(targets(a, [a, b]), [b]);
  assert.deepEqual(related(b, [a, b]), [a]);
  assert.equal(
    passages([a, b], "guarantees"),
    "Transport: TCP guarantees ordering.",
  );
  assert.equal(passages([a, b], "missing"), "");
  assert.deepEqual(localDeck(a), [{ q: "DNS", a: "Name resolution" }]);
  const card = {
    id: "1",
    note: a.id,
    q: "DNS",
    a: "Name resolution",
    due: today,
    stage: 0,
    reviews: [],
  };
  const once = grade(card, true, today);
  assert.equal(once.due, "2026-12-22");
  assert.equal(grade(once, true, once.due).due, "2026-12-25");
  assert.equal(grade(once, false, once.due).stage, 0);
  assert.equal(
    studyXP({ ...blank(), cards: [grade(once, true, today)] }, today),
    5,
  );
  const session = revision(
    { days: { [today]: { tasks: [{ time: 480, min: 60 }] } } },
    a,
    today,
    "Study DNS",
    30,
    new Date(today + "T07:30"),
  )[today].tasks.at(-1);
  assert.equal(session.time, 540);
  assert.equal(session.noteId, a.id);
  console.log(
    "Passed study intervals, note links, retrieval, flashcards, XP and revision scheduling",
  );
}

import * as focusClock from "./src/focusLogic.ts";
{
  const { defaults, start, settle, bins, hours, streak, coach, focusXP } =
    focusClock;
  const midnight = new Date("2026-12-22T00:00:00").getTime(),
    minute = 60000;
  const initial = start(defaults(), midnight - 10 * minute);
  const paused = settle(initial, midnight - 5 * minute, true);
  assert.equal(paused.active.remaining, 20 * minute);
  assert.equal(settle(paused, midnight), paused);
  const resumed = start(paused, midnight + 10 * minute);
  const complete = settle(resumed, midnight + 45 * minute);
  assert.equal(complete.history[0].time, "00:30");
  assert.equal(complete.mode, "Short break");
  assert.equal(complete.history.length, 1);
  assert.equal(settle(complete, midnight + 50 * minute).history.length, 1);
  assert.equal(hours(complete.history[0].buckets, "2026-12-21")[23], 5);
  assert.equal(hours(complete.history[0].buckets, "2026-12-22")[0], 20);
  assert.equal(focusXP(complete, "2026-12-22"), 5);
  assert.equal(focusXP(complete, "2026-12-21"), 0);
  assert.equal(streak(complete.history, "2026-12-23"), 1);
  assert.equal(streak(complete.history, "2026-12-24"), 0);
  let state = complete;
  for (let i = 1; i <= 3; i++) {
    const t = midnight + i * 60 * minute;
    state = settle(start(state, t), t + 5 * minute);
    assert.equal(state.mode, "Focus");
    assert.equal(state.history.length, i);
    state = settle(start(state, t + 6 * minute), t + 31 * minute);
  }
  assert.equal(state.mode, "Long break");
  assert.equal(focusXP(state, "2026-12-22"), 20);
  assert.equal(coach(state.history, "2026-12-22").summary.minutes, 100);
  assert.equal(
    bins(initial.active, midnight + 100 * minute).reduce((v, b) => v + b.ms, 0),
    25 * minute,
  );
  console.log(
    "Passed focus boundaries, pause/resume, break rotation, single rewards, streaks and midnight allocation",
  );
}

// Phase 12 · compare calendar periods and preserve units across modules.
import * as analytics12 from "./src/trends.ts";
import {reportPDF as analyticsPDF} from "./src/lifeReport.ts";
{
 const {range, indexDays, totals, outlook}=analytics12;
 const day="2026-12-21";
 assert.equal(range("2024-02-01","Year",day).length,366);
 assert.equal(range("2024-02-01","Month",day).length,29);
 assert.deepEqual(range(day,"Week",day,true),["2026-12-14"]);
 assert.equal(range(day,"Month",day,true).length,21);
 const db={habits:[{id:1,target:1}],goals:[{id:"g"}],days:{[day]:{
 values:{1:1},note:"",mood:"",tasks:[{done:true,milestone:{goal:"g",completed:day}},{milestone:{goal:"g"}}],
 wellbeing:{workouts:[],sleep:{bed:1380,wake:420}}}},
 focus:{history:[{day,interruptions:0,buckets:[{day:"2026-12-20",hour:23,ms:600000},{day,hour:0,ms:900000}]}]}};
 const money={wallets:[{id:"a",currency:"LKR"},{id:"b",currency:"USD"}],entries:[{wallet:"a",date:day,amount:125,kind:"Expense"},{wallet:"b",date:day,amount:400,kind:"Expense"}]};
 const {get}=indexDays(db,money,"LKR");
 const s=totals([get(day)],1);
 assert.equal(s.spent,125);
 assert.equal(s.focus,15);
 assert.equal(s.sleep,480);
 assert.equal(s.balance,67);
 assert.equal(s.peak,0);
 assert.equal(s.correlation,null);
 assert.equal(get("2026-12-20").focus,10);
 assert.equal(outlook(db,day)[0].eta,"2027-01-18");
 assert.equal(totals([1,2,3,4,5].map(n=>({...get(day),focus:n,sleep:400+n})),1).correlation,1);
 const pdf=analyticsPDF(day,day,s,s,"LKR");
 assert.equal(pdf.indexOf("xref"),Number(pdf.split("startxref\n")[1].split("\n")[0]));
 console.log("Passed analytics calendar, sleep, midnight, currency, goal and PDF checks");
}

// Phase 13 · command search, reminders, preferences and layout.
import * as shell13 from "./src/shellLogic.ts";
{
 const {widgets, order, reorder, search, notices, validPrefs}=shell13;
 const base=order(["Notes","invalid","Notes"]);
 assert.equal(base.length,widgets.length);
 assert.equal(base[0],"Notes");
 assert.equal(reorder(base,"Agenda","Notes")[0],"Agenda");
 assert.equal(base[0],"Notes");
 assert.equal(validPrefs({photo:"https://invalid.invalid/avatar"}),false);
 assert.equal(validPrefs({read:["g1"],accent:"Berry"}),true);
 const date="2026-12-21";
 const db={habits:[],goals:[{id:"1",title:"Launch",due:"2026-12-24"}],
 days:{[date]:{tasks:[{id:7,title:"Lab",time:null,star:true}],note:"server diary"}},
 brain:{notes:[{id:"n",title:"Research",body:"routing",tags:""}],subjects:[],cards:[{due:date}]}};
 assert.equal(search(db,"Routing")[0].id,"n");
 assert.equal(search(db,"lab")[0].date,date);
 assert.equal(search(db,"diary")[0].page,"Journal");
 assert.equal(notices(db,date).length,3);
 db.days[date].tasks[0].done=true;
 assert.equal(notices(db,date).length,2);
 console.log("Passed shell search, widget ordering, preferences and reminder rules");
}

const {reconcile}=await import("./src/reconcile.ts");
const prior={days:{d:{note:"",tasks:[],mood:""}}};
const left={days:{d:{note:"left",tasks:[],mood:""}}};
const right={days:{d:{note:"",tasks:[2],mood:"Great"}}};
assert.deepEqual(JSON.parse(JSON.stringify(reconcile(prior,left,right).state)),{days:{d:{note:"left",tasks:[2],mood:"Great"}}});
const competing={days:{d:{note:"right",tasks:[2],mood:"Great"}}};
assert.deepEqual(reconcile(prior,left,competing).conflicts,["days / d / note"]);
assert.equal(reconcile(prior,left,competing,false,true).state.days.d.note,"right");
assert.equal(reconcile(prior,left,competing).state.days.d.note,"left");
assert.deepEqual(reconcile(prior,left,right,true).conflicts,["Finance ledger"]);
assert.deepEqual(reconcile(prior,left,left).conflicts,[]);
assert.equal(reconcile({items:[1]},{items:[]},{items:[1,2]}).conflicts.length,1);
console.log("Passed independent edits, manual choices, concurrent deletion and ledger conflicts");

import {restMinutes,viewOf} from "./src/views.ts";
{
 assert.equal(restMinutes(-90,0),15)
 assert.equal(restMinutes(0,-90),360)
 assert.equal(restMinutes(90,0),720)
 assert.equal(viewOf("classic"),"Village")
 assert.equal(viewOf("Camp"),"Camp")
 assert.equal(shell13.validPrefs({view:"Camp",dial:false}),true)
 assert.equal(shell13.validPrefs({view:"untrusted"}),false)
 assert.deepEqual(shell13.order().slice(0,4),["Habits","Water","Bookshelf","Sleep"])
 assert.deepEqual(shell13.order(["Notes","Focus"]).slice(0,2),["Notes","Focus"])
 console.log("Passed scene selection, preferences, layout migration and sleep dial checks")
}

import {effectFor} from "./src/views.ts";
assert.equal(effectFor("Village","Morning","Scene default"),"Snow")
assert.equal(effectFor("Camp","Night","Scene default"),"Sparks")
assert.equal(effectFor("Camp","Night","Aurora"),"Aurora")
assert.equal(effectFor("Camp","Morning","Aurora"),"Clear")
assert.equal(shell13.validPrefs({atmosphere:"Rain"}),true)
assert.equal(shell13.validPrefs({atmosphere:"unknown"}),false)

import { detail, forestCount, lakeLight } from "./src/lakeLogic.ts";
assert.equal(lakeLight("Dusk"), "Sunset");
assert.equal(lakeLight("Morning"), "Dawn");
assert.equal(forestCount([8, 2, 10], [8, 3, 10]), 2);
assert.equal(forestCount([], [8]), 0);
assert.equal(detail(390, 800, 3, "Auto").fps, 15);
assert.equal(detail(1400, 768, 1, "Auto").fps, 30);
assert.ok(detail(3840, 2160, 2, "Eco").scale < 0.35);
console.log("Passed lake lighting, tree growth and rendering budgets");

assert.deepEqual(shell13.mobileTabs, ["Today", "Planner", "Habits", "Journal"]);
assert.deepEqual([...shell13.mobileTabs, ...shell13.morePages].sort(), [...shell13.pages].sort());
assert.ok(shell13.morePages.includes("Focus") && shell13.morePages.includes("Notes"));
assert.ok(shell13.validPrefs({accent:"Bloom",collapsed:true}));
console.log("Passed Bloom mobile navigation coverage and accent selection");

import { plantFor, phaseOf, gardenSummary, species } from "./src/botany.ts";
const plot = [ "water", "Journal", "move", "mind" ].map((ic,id)=>({ic,id,target:8}));
assert.deepEqual(plot.map(plantFor),species);
assert.equal(plantFor({id:45,ic:"Habits",species:"Pink cosmos"}),"Pink cosmos");
assert.equal(plantFor({id:45,ic:"Habits",species:"unknown"}),"Lavender");
assert.deepEqual([0,.1,.4,.7,.75,1,1.1].map(phaseOf),[0,1,2,2,3,4,4]);
assert.deepEqual(gardenSummary(plot,{0:8,1:8,2:8,3:4}),{complete:3,total:4,percent:75});
assert.equal(gardenSummary(plot,{0:7,1:8,2:8,3:4}).percent,50);
assert.equal(gardenSummary([],{}).percent,0);
console.log("Passed species selection, growth stages, partial days and reversals");

import { worldAt, beds } from "./src/gardenWorld.ts";
assert.equal(worldAt(99).lanterns, false);
assert.equal(worldAt(100).lanterns, true);
assert.equal(worldAt(200).lilies, true);
assert.equal(worldAt(300).orchard, true);
assert.equal(worldAt(299).orchard, false);
assert.equal(worldAt(400).next, undefined);
assert.deepEqual(beds(5, 7), {index:4, start:4, page:2, pages:2});
assert.equal(beds(4, 4).start, 0);
console.log("Passed botanical world unlocks, reversal and bed navigation");

import { profile, frameScale } from "./src/cinemaSettings.ts";
assert.equal(profile("Auto", 390, 8), "Eco");
assert.equal(profile("Auto", 1920, 4), "Eco");
assert.equal(profile("Auto", 1440, 8, 2), "Eco");
assert.equal(profile("Auto", 1440, 8, 8), "Balanced");
assert.equal(profile("High", 390, 2), "High");
assert.equal(profile("Eco", 1600, 16), "Eco");
for (const high of [true, false]) {
  const scale = frameScale(3840, 2160, 2, high);
  assert.ok(3840 * 2160 * scale ** 2 <= (high ? 2100001 : 950001));
}
console.log("Passed cinematic graphics selection and render pixel limits");
import { slowFrames } from "./src/cinemaSettings.ts";
assert.equal(slowFrames(4, Infinity), 0);
assert.equal(slowFrames(5, 120), 6);
assert.equal(slowFrames(5, 40), 0);

import { collection, hydrate, sunlight } from "./src/sanctuaryLogic.ts";
assert.deepEqual(collection(0,0,0).map(x=>x.open),[true,false,false,false,false,false]);
assert.deepEqual(collection(100,3,0).map(x=>x.open),[true,true,true,false,false,false]);
assert.ok(collection(300,3,5).every(x=>x.open));
assert.equal(hydrate(undefined,2,false),undefined);
const shelf={decor:1,drops:[2,0]};
const grown=hydrate(shelf,0,true);
assert.equal(grown.drops[0],3);
assert.equal(grown.decor,1);
assert.equal(shelf.drops[0],2);
assert.equal(hydrate(grown,0,true).drops[0],3);
assert.deepEqual([4,5,8,17,19].map(sunlight),["Night","Golden hour","Day","Golden hour","Night"]);
console.log("Passed sanctuary unlocks, watering caps, immutable décor and local light");

import {feedingSpot, visitor, gardenAngle} from "./src/ecosystem.ts"
assert.deepEqual(feedingSpot(-1,150), {x:15,y:85})
assert.deepEqual(feedingSpot(NaN,32), {x:50,y:32})
assert.equal(visitor(99,2),false)
assert.equal(visitor(100,0),true)
assert.equal(visitor(0,3),true)
assert.equal(gardenAngle(9),gardenAngle(3))
assert.equal(gardenAngle(-3),-gardenAngle(3))
console.log("Passed koi feeding bounds, morpho unlocks and camera limits")

import { journalIndex, journalWeek } from "./src/growthJournalLogic.ts";
{
  const sample=initial(), today="2026-01-01";
  sample.days={};
  sample.habits=sample.habits.slice(0,2);
  for(const d of ["2025-12-30","2025-12-31",today,"2026-01-02"])
    sample.days[d]={...empty(),values:{0:10,1:10}};
  sample.focus={history:[{day:today,minutes:25},{day:"2026-01-02",minutes:40}]};
  const data=journalIndex(sample,today), week=journalWeek(data,today);
  assert.equal(week.score,75);
  assert.equal(week.focus,25);
  assert.equal(week.count,3);
  assert.equal(data.read("2026-01-02").score,null);
  assert.equal(data.read("2025-12-29").score,null);
  assert.ok(data.events.some(e=>e.text.includes("3 days")));
  sample.days[today].values[0]=0;
  const undo=journalIndex(sample,today);
  assert.equal(undo.read(today).score,25);
  assert.ok(!undo.events.some(e=>e.text.includes("3 days")));
  sample.habits=[];
  assert.equal(journalWeek(journalIndex(sample,today),today).score,null);
  assert.equal(collection(0,0,4)[5].open,false);
  assert.equal(collection(0,0,5)[5].open,true);
  assert.equal(hydrate(undefined,5,true).drops[5],1);
  console.log("Passed growth calendar, partial days, rollover, undo and Quiet rose");
}

import { capture, arrange, applyDraft, patterns, briefing } from "./src/intelligenceLogic.ts";
{
  const db=initial(), day="2026-12-31", tomorrow="2027-01-01", now=new Date(2026,11,31,8);
  const task={id:1,title:"Study",time:600,min:45,kind:"Focus",fixed:true};
  db.days[day]={...empty(),tasks:[task,{...task,id:2,time:null,fixed:false,title:"Research"}]};
  const plan=capture(db,"Study tomorrow at 9 am for 45 minutes\nWalk tomorrow at 10 am for 20 min",now);
  assert.equal(plan.day,tomorrow);
  assert.equal(plan.additions.length,2);
  assert.equal(plan.additions[0].time,540);
  assert.equal(plan.additions[1].kind,"Wellness");
  assert.equal(db.days[tomorrow],undefined);
  assert.equal(applyDraft(db,db.days,plan,now)[tomorrow].tasks.length,2);
  assert.equal(applyDraft(db,{...db.days},plan,now),null);
  assert.equal(capture(db,"Walk at 6 am",now).additions.length,0);
  assert.equal(capture(db,"Read at 25:00",now).additions.length,0);
  assert.equal(capture(db,"Walk tomorrow\nRead today",now).additions.length,0);
  assert.equal(capture(db,"Read\nRead",now).additions.length,0);
  assert.equal(capture(db,"Walk at 10 am",now).additions[0].time,645);
  const draft=arrange(db.days[day].tasks,day,480,10);
  assert.equal(draft.moves.length,1);
  assert.equal(draft.moves[0].time,545);
  assert.equal(applyDraft(db,db.days,draft,new Date(2026,11,31,10)),null);
  assert.equal(db.days[day].tasks[1].time,null);
  assert.equal(arrange(db.days[day].tasks,day,1250,10).moves.length,0);
  assert.match(briefing(db.days[day].tasks,601).reminder,/Now/);
  assert.equal(patterns(db,day).peak,null);
  db.focus={history:[day,"2026-12-30","2026-12-29",tomorrow].map(d=>({day:d,minutes:30,buckets:[{day:d,hour:11,ms:1800000}]}))};
  db.goals=[{id:"demo",title:"Test",due:tomorrow}];
  db.days[day].tasks=[1,2,3].map(id=>({...task,id,done:id!==3,milestone:{goal:"demo",completed:id===3?undefined:day}}));
  const m=patterns(db,day);
  assert.equal(m.hours[11],90);
  assert.equal(m.peak,11);
  assert.equal(m.goals[0].eta,"2027-01-14");
  console.log("Passed local capture, schedule protection, focus patterns and goal estimates");
}

import {rowsFor as reviewRows,normalizePlan,revise,checkRows,approved} from "./src/planReview.ts";
{
  const db=initial(), now=new Date(2027,0,1,8);
  const plan=capture(db,normalizePlan("හෙට 09:00 විනාඩි 45 පාඩම් කරන්න\nWalk tomorrow at 11 am for 20 minutes"),now);
  assert.equal(plan.day,"2027-01-02");
  assert.equal(plan.additions[0].title,"පාඩම් කරන්න");
  assert.equal(plan.additions[0].min,45);
  const rows=reviewRows(plan);
  assert.equal(revise(rows,"move 2 to 24:00"),null);
  assert.equal(revise(rows,"skip 0"),null);
  assert.match(checkRows(revise(rows,"Move 2 to 09:30"),[],0),/overlaps/);
  assert.match(checkRows(revise(rows,"Move 2 to 23:59"),[],0),/midnight/);
  assert.match(checkRows(rows,[{id:-1,title:"Busy",time:540,min:30}],0),/Busy/);
  assert.match(checkRows([{...rows[0],min:0}],[],0),/720/);
  assert.match(checkRows(rows,[],600),/upcoming/);
  const picked=revise(revise(rows,"මාරු කරන්න 2 14:30"),"ඉවත් කරන්න 1");
  const chosen=approved(plan,picked);
  assert.equal(chosen.additions.length,1);
  assert.equal(chosen.additions[0].time,870);
  assert.equal("included" in chosen.additions[0],false);
  assert.equal(rows[0].included,true);
  assert.equal(checkRows(picked,[],0),"");
  assert.equal(applyDraft(db,db.days,chosen,now)[plan.day].tasks.length,1);
  console.log("Passed selective approval, bilingual edits, time bounds and conflict checks");
}

import {dayFacts, priorities} from "./src/dailyPriorities.ts";
{
  const db=initial(), today="2027-01-01";
  const t=(id,time,min,extra={})=>({id,time,min,title:"Task "+id,kind:"Personal",...extra});
  const day=db.days[today]={...empty(),values:{0:4},tasks:[t(1,540,30),t(2,null,40,{star:true}),t(3,null,10),t(4,410,30,{done:true})]};
  db.habits=db.habits.slice(0,1);
  db.days["2026-12-31"]={...empty(),values:{0:2}};
  db.goals=[{id:"g",due:"2026-12-30",title:"Project"},{id:"later",due:"2027-01-09",title:"Later"}];
  const facts=dayFacts(db,today);
  assert.equal(facts.score,38);
  assert.equal(facts.due.length,1);
  assert.equal(facts.recovery.missed,true);
  assert.equal(priorities(facts,520).pick.id,3);
  assert.equal(priorities(facts,530).pick.id,1);
  assert.equal(priorities(facts,540).pick.id,1);
  assert.equal(priorities(facts,570).pick.id,2);
  assert.deepEqual(priorities(facts,570).ordered.map(t=>t.id),[4,1,2,3]);
  assert.equal(day.tasks[0].id,1);
  day.tasks.forEach(t=>t.done=true);
  day.values[0]=8;
  assert.equal(dayFacts(db,today).score,100);
  day.tasks[0].done=false;
  assert.equal(dayFacts(db,today).score,88);
  db.habits=[];
  assert.equal(dayFacts(db,today).score,75);
  day.tasks=[];
  assert.equal(dayFacts(db,today).score,null);
  console.log("Passed Command Center priority, free time, overdue goals, recovery and scoring");
}
