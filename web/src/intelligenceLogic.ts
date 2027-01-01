import { conflict, dateKey, empty, scheduled, stamp, type Task, type Workspace } from "./planner.ts";
import { answer } from "./coach.ts";
import { cards, offset } from "./goalLogic.ts";
import { journalIndex, journalWeek } from "./growthJournalLogic.ts";

export function patterns(db: Workspace, today: string) {
  const start = offset(today,-27);
  const hours = Array<number>(24).fill(0);
  const dates = new Set<string>();
  for (const session of db.focus?.history ?? []) {
    if (session.day > today) continue;
    for (const b of session.buckets ?? []) {
      if (b.day < start || b.day > today || b.ms<=0 || !Number.isInteger(b.hour) || b.hour<0 || b.hour>23) continue;
      dates.add(b.day);
      hours[b.hour] += b.ms/60000;
    }
  }
  const peak = dates.size >= 3 ? hours.indexOf(Math.max(...hours)) : null;
  const list = cards(db);
  const goals = (db.goals ?? []).map(g => {
    const steps = list.filter(t => t.milestone.goal===g.id);
    const finished = steps.filter(t => t.done && (t.milestone.completed ?? t.day)<=today);
    const recent = finished.filter(t => (t.milestone.completed ?? t.day)>=start).length;
    const left = steps.length-finished.length;
    const eta = left && recent>=2 ? offset(today,Math.ceil(left*28/recent)) : null;
    return {title:g.title, due:g.due, total:steps.length, left, recent, eta};
  });
  return {hours, peak, days:dates.size, goals, habit:journalWeek(journalIndex(db,today),today).hint};
}

export function briefing(tasks:Task[], minute:number) {
  const open = tasks.filter(t=>!t.done);
  const timed = scheduled(open);
  const next = timed.find(t=>t.time+t.min>minute);
  const late = timed.filter(t=>t.time+t.min<=minute).length;
  const free = open.filter(t=>t.time===null);
  const work = open.reduce((sum,t)=>sum+t.min,0);
  const reminder = next ? (next.time<=minute ? "Now" : "In "+(next.time-minute)+" min")+
    " · "+next.title+" · "+stamp(next.time) : "No more timed tasks today.";
  const tip = late ? late+" elapsed blocks still open. Review them before adding more." :
    work > 1440-minute ? "More work than time left today. Move a lower priority task to another day." :
    work >= 90 ? "Leave a short break between longer blocks." :
    free.length ? "Find a time for your unscheduled work." :
    open.length ? "Your remaining tasks have a time." : "Your day is clear.";
  return {reminder, tip, work, open:open.length, free:free.length};
}

export type Draft = {day:string; additions:Task[]; moves:Task[]; note:string};

export function capture(db:Workspace, input:string, now:Date):Draft {
  const today=dateKey(now);
  const day=/\btomorrow\b/i.test(input)?offset(today,1):today;
  const fail=(note:string):Draft=>({day,additions:[],moves:[],note});
  if (/\btoday\b/i.test(input) && day!==today) return fail("Choose just one day.");
  if (/\b(next|every|yesterday|tonight|weekend)\b|\d[/-]\d/i.test(input))
    return fail("Use today or tomorrow and one task per line.");
  const lines=input.trim().split(/\n/).map(t=>t.trim()).filter(Boolean);
  if (!lines.length || lines.length>6) return fail("Enter one to six tasks for the same day.");
  const additions:Task[]=[];
  const original=db.days[day]??empty();
  const notes:string[]=[];
  for (const line of lines) {
    if (lines.length>1 && day!==today && !/\btomorrow\b/i.test(line))
      return fail("For a tomorrow batch, include tomorrow on each line.");
    const title=line.replace(/\b(today|tomorrow)\b/gi,"").replace(/^(please )?(add|create|schedule|remind me to)\s+/i,"").trim();
    if (!title || title.includes("?") || /\d\.\d+\s*(h|m)/i.test(title)) return fail("Enter a title and use whole minutes or hours.");
    const tasks=[...original.tasks,...additions];
    const result=answer({...db,days:{...db.days,[day]:{...original,tasks}}},day,"Add "+title,now);
    const task=result.changes?.[0];
    if (!task) return fail(result.text);
    if (task.time!==null && day===today && task.time<=now.getHours()*60+now.getMinutes())
      return fail("That time has passed. Try a later time or add tomorrow.");
    if (tasks.some(t=>t.title.toLowerCase()===task.title.toLowerCase() && t.time===task.time))
      return fail("Duplicate task at this time. Check "+task.title+".");
    if (result.text.includes("opening")) notes.push(result.text);
    additions.push(task);
  }
  return {day,additions,moves:[],note:notes.join(" ")};
}

// Keep every existing block. Prefer the most-used focus hour when there is evidence.
export function arrange(tasks:Task[],day:string,minute:number,peak:number|null):Draft {
  const start=Math.max(480, Math.ceil((minute+1)/5)*5);
  const candidates=tasks.filter(t=>!t.done&&!t.fixed&&t.time===null)
    .sort((a,b)=>Number(!!b.star)-Number(!!a.star)||Number(b.kind==="Focus")-Number(a.kind==="Focus")||b.min-a.min);
  const moves:Task[]=[];
  for(const t of candidates){
    let best=Infinity, time:number|null=null;
    const used=[...tasks,...moves];
    for(let m=start;m+t.min<=1260;m+=5){
      if(conflict(used,t.id,m,t.min)) continue;
      const tight=used.some(u=>u.time!==null && u.time<m+t.min+10 && u.time+u.min>m-10);
      const cost=(tight?2000:0)+(t.kind==="Focus"&&peak!==null?Math.abs(m-peak*60):m-start);
      if(cost<best){best=cost;time=m;}
    }
    if(time!==null) moves.push({...t,time});
  }
  const left=candidates.length-moves.length;
  return {day,additions:[],moves,note:left ? left+" tasks could not fit before 21:00. They stay unscheduled." :
    moves.length?"Existing blocks stay in place. Ten-minute gaps are preferred.":"No unassigned tasks to schedule."};
}

export function applyDraft(db:Workspace, base:Workspace["days"], draft:Draft, now:Date) {
  if (db.days!==base || draft.day<dateKey(now)) return null;
  const day=db.days[draft.day]??empty();
  const tasks=[...day.tasks];
  for (const task of [...draft.moves,...draft.additions]) {
    const i=tasks.findIndex(t=>t.id===task.id);
    if (task.time!==null && (conflict(tasks,task.id,task.time,task.min) ||
      (draft.day===dateKey(now)&&task.time<=now.getHours()*60+now.getMinutes()))) return null;
    if(draft.moves.includes(task)){
      if(i<0||tasks[i].fixed||tasks[i].done||tasks[i].time!==null) return null;
      tasks[i]={...tasks[i],time:task.time};
    } else if(i<0) tasks.push(task);
    else return null;
  }
  return {...db.days,[draft.day]:{...day,tasks}};
}
