import { useMemo, useState } from "react";
import type { Workspace } from "./planner";
import type { growth } from "./growth";
import { offset } from "./goalLogic";
import { journalIndex, journalWeek } from "./growthJournalLogic";
import { Plant } from "./Botanical";
import { species } from "./botany";
import "./growthJournal.css";

const pretty = (day:string, format:Intl.DateTimeFormatOptions) =>
  new Date(day+"T12:00").toLocaleDateString("en",format);
const stamp = (day:string) => pretty(day,{month:"short",day:"numeric"});
const percent = (n:number|null) => n === null ? "—" : n+"%";

export function GrowthJournal({db,today,date,progress}:{
  db:Workspace; today:string; date:string; progress:ReturnType<typeof growth>;
}) {
  const end = date > today ? today : date;
  const index = useMemo(()=>journalIndex(db,today),[db.days,db.habits,db.focus?.history,today]);
  return <Journal key={end} end={end} index={index} today={today} g={progress}/>;
}
function Journal({end,index,today,g}:{
  end:string; index:ReturnType<typeof journalIndex>; today:string; g:ReturnType<typeof growth>;
}) {
  const [day,pick] = useState(end);
  const [tab,view] = useState("Calendar");
  const [badge,select] = useState(0);
  const week = journalWeek(index,day);
  const prev = journalWeek(index,offset(day,-7));
  const selected = week.days[6];
  const first = day.slice(0,8)+"01";
  const next = offset(first,32).slice(0,8)+"01";
  const last = offset(next,-1);
  const shift = (new Date(first+"T12:00").getDay()+6)%7;
  const events = index.events.filter(e=>e.day>=first && e.day<=last);
  const awards = [...g.badges, ["Quiet rose","Finish five focus sessions",index.sessions,5] as const];
  const active = awards[badge];
  return <article className="gj" aria-label="Growth journal">
    <div className="gjHead">
      <h2>Growth journal</h2>
      <div>{["Calendar","Milestones","Awards"].map(t=>
        <button key={t} aria-pressed={tab===t} onClick={()=>view(t)}>{t}</button>)}</div>
    </div>
    <div className="gjBody">
      <div className="gjStory">
        <div className="gjLine">
          <div><small>{day===today?"Today":stamp(day)} · Habit progress</small>
            <strong>{percent(selected.score)}</strong></div>
          <div>{selected.done} of {selected.parts.length} in bloom<br/>{selected.focus} min of focus</div>
        </div>
        <div className="gjBed">
          {week.days.map((d,i)=><button key={d.day} onClick={()=>pick(d.day)}
            aria-label={d.day+" habit progress "+percent(d.score)} aria-pressed={day===d.day}>
            <span>{percent(d.score)}</span>
            <Plant flower={species[i%4]} ratio={(d.score??0)/100} mini/>
            <span>{pretty(d.day,{weekday:"short"})}</span>
          </button>)}
        </div>
        <div className="gjStats">
          <b>{stamp(week.days[0].day)} – {stamp(day)}</b>
          <span>{week.focus} min focused</span>
        </div>
        <p>Average {percent(week.score)} · {week.count}/7 days logged<br/>
          Previous week · {percent(prev.score)} · {prev.count}/7 days logged</p>
        <div className="gjHint" aria-live="polite">{day===today ? week.hint :
          selected.score===null ? "No habit entries on this day." :
          selected.parts.filter(p=>p.ratio===1).map(p=>p.h.name).join(" · ") || "Partial progress recorded."}</div>
      </div>
      <div className="gjDetail">
        {tab!=="Awards" ? <>
          <div className="gjMonth">
            <button aria-label="Previous month" onClick={()=>pick(offset(first,-1))}>‹</button>
            <b>{pretty(day,{month:"long",year:"numeric"})}</b>
            <button aria-label="Next month" disabled={next>today} onClick={()=>pick(next>today?today:next)}>›</button>
            <button onClick={()=>pick(today)}>Today</button>
          </div>
          {tab==="Calendar" ? <>
            <div className="gjDates">
              {["M","T","W","T","F","S","S"].map((s,i)=><small key={i}>{s}</small>)}
              {Array.from({length:Number(last.slice(-2))},(_,i)=>{
                const key=offset(first,i), d=index.read(key);
                const label=key+" · "+(d.score===null?"No habit entries":percent(d.score))+" · "+d.focus+" min focused";
                return <button key={key} disabled={key>today} title={label} aria-label={label}
                  aria-pressed={day===key} onClick={()=>pick(key)} data-focus={d.focus>0}
                  style={{gridColumn:i===0?shift+1:undefined}}
                  data-tone={d.score===null?"blank":Math.floor(d.score/25)}>{i+1}</button>;
              })}
            </div>
            <p>Deeper green means more progress. A dot marks focus time. Blank days stay out of averages.</p>
          </> : <div className="gjEvents">
            {events.length===0 && <p>No new milestones this month.</p>}
            {events.map((e,i)=><button key={i} onClick={()=>pick(e.day)} aria-pressed={day===e.day}>
              <small>{stamp(e.day)}</small> {e.text}</button>)}
          </div>}
        </> : <>
          <b>All-time awards · {awards.filter(a=>a[2]>=a[3]).length}/{awards.length}</b>
          <div className="gjAwards">{awards.map(([name,,n,target],i)=>
            <button key={name} aria-pressed={i===badge} onClick={()=>select(i)}>
              <span>{n>=target?"✿":"◇"}</span>{name}</button>)}</div>
          <p aria-live="polite"><b>{active[0]}</b> · {active[1]}<br/>
            {active[2]>=active[3]?"Earned":active[2]+" of "+active[3]}
            {badge===8 && active[2]>=5 && " · Visit the Glasshouse to grow it."}</p>
        </>}
      </div>
    </div>
    <details><summary>How progress is calculated</summary>
      <p>Each current habit counts equally. Half a target earns half credit. Extra progress stops at 100% per habit. Changing a target recalculates past days. Focus minutes appear on the day a session finishes and do not affect the score. This journal does not award extra XP.</p>
    </details>
  </article>;
}
