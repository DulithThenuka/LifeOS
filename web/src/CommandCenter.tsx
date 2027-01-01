import { useMemo, useState } from "react";
import { Icon, type Shared } from "./Shell";
import { stamp, type Day, type Task } from "./planner";
import { dayFacts, priorities } from "./dailyPriorities";
import "./commandCenter.css";

type Props=Shared & {
  minute:number; edit:(t?:Task)=>void;
  update:(change:Partial<Day>)=>void;
  adjust:(id:number,target:number,delta:number)=>void;
};

export function CommandCenter({db,today,minute,jump,edit,update,adjust}:Props) {
  const [panel,open]=useState("");
  const facts=useMemo(()=>dayFacts(db,today),[db,today]);
  const {tasks,done,score,habits,recovery,due,focus}=facts;
  const {pick,reason,advice,late,ordered}=useMemo(()=>priorities(facts,minute),[facts,minute]);
  const first=due[0];
  const amount=recovery?Math.min(recovery.h.step,recovery.h.target-recovery.value):0;
  const urgent=first && first.date!<=today;
  const suggestTask=pick && !(urgent && pick.time===null && !pick.star && !pick.milestone);
  const title=suggestTask?pick.title:first?first.name:recovery?
    recovery.h.name+" · "+recovery.value+"/"+recovery.h.target+" "+recovery.h.unit:
    tasks.length||habits.length?"All caught up":"Plan your first task";
  const when=(date:string)=>date<today?"Overdue · "+date:date===today?"Due today":"Due "+date;
  const line=suggestTask?reason+" · "+pick.min+" min":first?when(first.date!):recovery?
    recovery.missed?"Pick up where you left off":"Next habit":"Your day is clear";
  function toggle(name:string){open(panel===name?"":name)}
  function tab(name:string){return {"aria-expanded":panel===name,"aria-controls":"dcPanel",onClick:()=>toggle(name)}}
  const go=(page:string)=>jump({page,name:page});
  return <>
    <section className="dc" aria-label="Command Center">
      <div className="dcSummary">
        <button className="dcScore" {...tab("Progress")} aria-label="Daily progress breakdown">
          <span style={{background:"conic-gradient(var(--accent) "+(score??0)+"%,var(--line) 0)"}}>
            <b>{score===null?"—":score+"%"}</b></span>
          <span>Daily progress<small>{done}/{tasks.length} tasks · {focus} min focus</small></span>
        </button>
        <button className="dcNext" onClick={()=>suggestTask?edit(pick):first?jump(first):recovery?go("Habits"):edit()}>
          <small>{line}</small><strong>{title}</strong>
        </button>
        <div className="dcTools">
          <button {...tab("Timeline")}><Icon k="Planner" size={16}/>Timeline</button>
          <button {...tab("Deadlines")} data-urgent={!!urgent}>Deadlines · {due.length}</button>
        </div>
      </div>
      <div id="dcPanel" hidden={!panel}>
        {panel && <div className="dcBody">
          <div>
            <div className="dcLine"><h2>{panel}</h2>
              {panel==="Timeline"&&<button onClick={()=>edit()}>+ Add task</button>}
              {panel==="Deadlines"&&<button onClick={()=>go("Goals")}>Open goals →</button>}
            </div>
            {panel==="Timeline" && <>
              {!ordered.length && <p>No tasks yet. Add a task or plan with Copilot.</p>}
              {late.length>0 && <p>{late.length} unfinished {late.length === 1 ? 'block has' : 'blocks have'} passed. Select a title to reschedule.</p>}
              {ordered.map(t=><div className="dcTask" key={t.id} data-done={!!t.done} data-next={pick?.id===t.id}>
                <button className="dcTick" aria-label={(t.done?"Reopen ":"Complete ")+t.title}
                  onClick={()=>update({tasks:tasks.map(x=>x.id===t.id?{...x,done:!x.done}:x)})}>{t.done?"✓":""}</button>
                <button className="dcEdit" onClick={()=>edit(t)}>
                  <time>{t.time===null?"Anytime":stamp(t.time)}</time>
                  <span>{t.star?"★ ":""}{t.title}</span><small>{t.min} min</small>
                </button>
              </div>)}
            </>}
            {panel==="Deadlines" && <>
              <p>Open goals and exams through the next seven days, including overdue goals.</p>
              {!due.length && <p>No approaching deadlines.</p>}
              {due.map(d=><button className="dcDeadline" key={d.key} onClick={()=>jump(d)}>
                <span>{d.name}</span><small>{when(d.date!)}</small></button>)}
            </>}
            {panel==="Progress" && <>
              <p>Task completion and average habit progress count equally. Each habit stops at 100%. Empty groups are excluded. Focus minutes are shown separately.</p>
              {[{name:"Tasks",value:done,target:tasks.length},...habits.map(x=>({name:x.h.name,value:x.value,target:x.h.target}))].map((h,i)=>
                <div className="dcMeter" key={i}><span>{h.name}</span>
                  <progress value={h.value} max={h.target||1} aria-label={h.name}/><b>{h.value}/{h.target}</b></div>)}
            </>}
          </div>
          <div className="dcBrief">
            <small>Daily briefing · {stamp(minute)}</small>
            <p>{advice}</p>
            {db.focus?.active && <p>Focus Studio has an active or paused timer.</p>}
            <button onClick={()=>go("Focus")}>Open Focus Studio →</button>
            {recovery && <div>
              <p>{recovery.missed?"Yesterday’s unfinished habit":"Next habit"} · {recovery.h.name}</p>
              <button key={recovery.h.id} onClick={()=>adjust(recovery.h.id,recovery.h.target,amount)}>
                Log {recovery.h.name} +{amount}</button>
            </div>}
          </div>
        </div>}
      </div>
    </section>
    <button className="dcFloat" aria-label="Open Copilot" title="Open Copilot" onClick={()=>go("Copilot")}><Icon k="Copilot" size={24}/></button>
  </>;
}
