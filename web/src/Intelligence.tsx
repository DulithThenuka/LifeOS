import { PlanReview } from "./TaskPlanEditor";
import { normalizePlan } from "./planReview";
import { useLayoutEffect, useRef, useMemo, useState } from "react";
import { stamp, type Workspace } from "./planner";
import { applyDraft, arrange, briefing, capture, patterns, type Draft } from "./intelligenceLogic";
import { useVoice } from "./voice";
import "./intelligence.css";

export function Intelligence({db, today, minute, patch, select}:{
  db:Workspace; today:string; minute:number;
  patch:(change:Partial<Workspace>)=>void; select:(date:string)=>void;
}) {
  const [si,language]=useState(db.preferences?.language==="si");
  const field=useRef<HTMLTextAreaElement>(null);
  const serial=useRef(0);
  const [input,write]=useState("");
  const [message,report]=useState("");
  const [draft,review]=useState<(Draft & {base:Workspace["days"];created:string})>();
  const [tab,show]=useState("Briefing");
  useLayoutEffect(()=>{
    const el=field.current;
    if(!el)return;
    const fit=()=>{el.style.height="auto";el.style.height=el.scrollHeight+4+"px";};
    fit();
    window.addEventListener("resize",fit);
    return ()=>window.removeEventListener("resize",fit);
  },[input,si]);
  const voice=useVoice(si,text=>{write(text);review(undefined);report("")});
  const model=useMemo(()=>patterns(db,today),[db.days,db.habits,db.goals,db.focus?.history,today]);
  const tasks=db.days[today]?.tasks??[];
  const brief=briefing(tasks,minute);
  const heading=brief.open ? brief.open+" open "+(brief.open===1?"task":"tasks")+" · "+brief.work+" min planned" : "No open tasks";
  const peak=model.peak;
  const highest=Math.max(...model.hours,1);
  function preview(plan:Draft){
    voice.stop();
    serial.current++;
    report(plan.note);
    review(plan.moves.length || plan.additions.length ? {...plan,base:db.days,created:today}:undefined);
  }
  function apply(chosen:Draft){
    if(!draft) return;
    const days=applyDraft(db,draft.base,chosen,new Date());
    if(!days || draft.created!==today) report("Your schedule or date changed. Preview again.");
    else {
      patch({days});
      select(draft.day);
      if(draft.additions.length) write("");
      report("Planner updated for "+draft.day+".");
    }
    review(undefined);
  }
  return <article className={"intel"+(db.preferences?.reduce?" prStill":"")} lang="en">
    <div className="inTop">
      <h2>Daily intelligence</h2>
      <div>{["Briefing","Patterns","Goals"].map(t=>
        <button key={t} aria-pressed={tab===t} onClick={()=>show(t)}>{t}</button>)}</div>
    </div>
    <div className="inGrid">
      <div className="inSky">
        <div aria-hidden="true" className="prOrb"><i/><i/><i/></div>
        <small>Today · {today}</small>
        {tab==="Briefing" ? <>
          <h3>{heading}</h3>
          <b>{brief.reminder}</b>
          <p>{brief.tip}</p>
          <p>{model.habit}</p>
          <div className="inActions">
            {voice.canSpeak && <button onClick={()=>voice.speak([heading,brief.reminder,brief.tip,model.habit].join(". "))}>Read aloud</button>}
            {voice.canSpeak && <button onClick={voice.stop}>Stop</button>}
          </div>
        </> : tab==="Patterns" ? <>
          <h3>{peak===null ? "Learning your routine" : stamp(peak*60)+" is your busiest focus hour"}</h3>
          <div className="inBars">{model.hours.map((n,i)=>
            <i key={i} title={stamp(i*60)+" · "+Math.round(n)+" min"} style={{height:Math.max(4,100*n/highest)+"%"}}/>)}</div>
          <div className="inAxis"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
          <p>{model.days} focus days in the last 28 days. {peak===null ? "Log focus on three days to personalise scheduling." : Math.round(model.hours[peak])+" min in this hour across those days."}</p>
        </> : <>
          <h3>Goal outlook</h3>
          {!model.goals.length && <p>Create a goal and link tasks to see your pace.</p>}
          {model.goals.map((g,i)=><p key={i}><b>{g.title}</b> · {g.left} of {g.total} left<br/>
            {!g.total?"Add linked tasks.":!g.left?"All steps complete.":g.eta?
            "Estimated finish "+g.eta+(g.due && g.eta>g.due?" · After deadline":""):"Complete two steps in 28 days for an estimate."}</p>)}
          <small>Estimates assume the last 28 days’ pace continues.</small>
        </>}
      </div>
      <div className="inDraft">
        <div className="prHead">
          <label htmlFor="inText">{si?"ඉක්මන් සැලැස්ම":"Quick plan"}</label>
          <button className="soft" onClick={()=>{voice.stop();language(!si)}}>{si?"English":"සිංහල"}</button>
        </div>
        <p>{si?"එක දවසකට කාර්ය හයක් දක්වා. එක පේළියකට එක කාර්යයක්.":"One task per line, up to six for the same day."}</p>
        <textarea ref={field} id="inText" lang={si?"si":"en"} rows={3} maxLength={900} placeholder={si?"හෙට 09:00 විනාඩි 45 පාඩම් කරන්න":"Review notes tomorrow at 9 am for 45 minutes"}
          value={input} onChange={e=>{write(e.target.value);review(undefined);report("")}}/>
        <div className="inActions">
          <button className="primary" disabled={!input.trim()} onClick={()=>preview(capture(db,normalizePlan(input),new Date()))}>{si?"සැලැස්ම බලන්න":"Preview tasks"}</button>
          {voice.canListen && <button className="soft" onClick={voice.listen}>{voice.listening?"Stop dictation":si?"කියන්න":"Dictate"}</button>}
        </div>
        {voice.canListen && <small>{si?"හඬ හඳුනාගැනීමට බ්‍රවුසරය අන්තර්ජාල සේවාවක් භාවිත කළ හැක.":"Dictation may use your browser’s online speech service."}</small>}
        {voice.listening && <div className="prWave" role="status">Listening
          {Array.from({length:16},(_,i)=><i key={i} style={{animationDelay:-i*.19+"s"}}/>)}</div>}
        <div className="inArrange">
          <button className="soft" onClick={()=>preview(arrange(tasks,today,minute,peak))}>Plan open slots</button>
          <span>Today · 08:00–21:00</span>
        </div>
        <p role="status">{voice.warning || message}</p>
      </div>
    </div>
    {draft && <PlanReview key={serial.current} plan={draft} si={si}
      existing={db.days[draft.day]?.tasks??[]} earliest={draft.day===today?minute+1:0}
      apply={apply} discard={()=>{review(undefined);report("No changes made.")}}/>}
  </article>;
}
