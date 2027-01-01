import { scheduled, stamp, type Workspace, type Task } from "./planner.ts";
import { offset } from "./goalLogic.ts";
import { deadlines } from "./shellLogic.ts";

export function dayFacts(db:Workspace,today:string) {
  const day=db.days[today];
  const tasks=day?.tasks??[];
  const done=tasks.filter(t=>t.done).length;
  const habits=db.habits.filter(h=>h.target>0).map(h=>{
    const value=Math.min(h.target,Math.max(0,day?.values[h.id]??0));
    const yesterday=db.days[offset(today,-1)]?.values[h.id];
    return {h,value,ratio:value/h.target,missed:yesterday!=null && yesterday<h.target};
  });
  const scores:number[]=[];
  if(tasks.length) scores.push(done/tasks.length);
  if(habits.length) scores.push(habits.reduce((n,h)=>n+h.ratio,0)/habits.length);
  const score=!scores.length?null:scores.every(n=>n===1)?100:
    Math.min(99,Math.round(100*scores.reduce((a,b)=>a+b,0)/scores.length));
  const horizon=offset(today,7);
  const due=deadlines(db,today).filter(d=>d.date && d.date<=horizon);
  const focus=(db.focus?.history??[]).filter(s=>s.day===today).reduce((n,s)=>n+s.minutes,0);
  const recovery=habits.filter(h=>h.ratio<1).sort((a,b)=>Number(b.missed)-Number(a.missed)||b.ratio-a.ratio)[0];
  return {tasks,done,habits,score,due,focus,recovery,today};
}

export function priorities(facts:ReturnType<typeof dayFacts>,minute:number) {
  const {tasks,due}=facts;
  const pending=tasks.filter(t=>!t.done);
  const timed=scheduled(pending);
  const active=timed.find(t=>t.time<=minute && minute<t.time+t.min);
  const next=timed.find(t=>t.time>minute);
  const gap=(next?.time??1440)-minute;
  const rank=(t:Task)=>{
    const deadline=t.milestone && due.find(d=>d.page==="Goals" && d.id===t.milestone?.goal);
    return (deadline ? deadline.date!<=facts.today?100:40 : 0)+(t.star?30:0)+(t.kind==="Focus"?5:0);
  };
  const queue=pending.filter(t=>t.time===null).sort((a,b)=>rank(b)-rank(a)||a.min-b.min);
  const fits=queue.find(t=>t.min<=gap);
  const late=timed.filter(t=>t.time+t.min<=minute);
  const pick=active ?? (gap<=10?next:undefined) ?? fits ?? next ?? late[0] ?? queue[0];
  const reason=!pick?"":pick===active?"In progress · until "+stamp(active.time+active.min):
    pick===next?"Starts at "+stamp(next.time):pick.time!==null?"Time passed · review":
    pick.min>gap?"Reschedule for another day":rank(pick)>=40?"Goal due soon":pick.star?"Starred task":"Fits your free time";
  const advice=active?"Stay with the current block. Take a short break afterwards.":
    next && gap<=10?"Your next block starts in "+gap+" min. Leave this gap free.":
    minute>=1320 ? "Wind down and review any unfinished work." :
    facts.focus>=90 ? "You’ve logged "+facts.focus+" focus minutes today. Consider a short break.":
    fits?.kind==="Focus"?"Try a "+Math.min(fits.min,25)+" min focus session.":
    next?gap+" min free before "+stamp(next.time)+".":"No more timed blocks today.";
  return {pick,reason,advice,late,ordered:[...scheduled(tasks),...queue,...tasks.filter(t=>t.time===null&&t.done)]};
}
