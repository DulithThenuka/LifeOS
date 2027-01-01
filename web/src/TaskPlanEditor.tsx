import { useState } from "react";
import { kinds, mins, stamp, type Task } from "./planner";
import type { Draft } from "./intelligenceLogic";
import { approved, checkRows, revise, rowsFor, type Row } from "./planReview";

export function PlanReview({plan,existing,earliest,apply,discard,si}:{
  plan:Draft; existing:Task[]; earliest:number; apply:(p:Draft)=>void; discard:()=>void; si:boolean;
}) {
  const [rows,set]=useState(()=>rowsFor(plan));
  const [command,write]=useState("");
  const [feedback,report]=useState("");
  const moving=!!plan.moves.length;
  function edit(i:number,change:Partial<Row>){
    report("");
    set(rows.map((r,j)=>j===i?{...r,...change}:r));
  }
  const chosen=rows.filter(t=>t.included);
  const issue=checkRows(rows,existing,earliest);
  const timeline=[...existing.filter(t=>t.time!==null),...chosen.filter(t=>t.time!==null)]
    .sort((a,b)=>a.time!-b.time!);
  function follow(){
    const result=revise(rows,command);
    if(!result){report(si?"උදාහරණය · මාරු කරන්න 2 14:30":"Try “Move 2 to 14:30”, “Skip 1” or “Include 1”.");return;}
    set(result);write("");report(si?"යෝජනාව වෙනස් කළා.":"Draft updated.");
  }
  return <div className="prWrap">
    <div className="prHead"><h3>{si?"සැලැස්ම බලන්න":"Review plan"} · {plan.day}</h3>
      <span>{chosen.length}/{rows.length} selected · {chosen.reduce((s,r)=>s+(r.min||0),0)} min</span></div>
    <div className="prLayout">
      <div>
        {rows.map((r,i)=><div className="prItem" key={r.id} data-off={!r.included}>
          <label><input type="checkbox" checked={r.included} aria-label={"Include task "+(i+1)}
            onChange={e=>edit(i,{included:e.target.checked})}/>{i+1}</label>
          <input className="prTitle" aria-label={"Task "+(i+1)+" title"} maxLength={100} value={r.title} disabled={moving||!r.included}
            onChange={e=>edit(i,{title:e.target.value})}/>
          <input type="time" aria-label={"Task "+(i+1)+" time"} disabled={!r.included} value={r.time===null?"":stamp(r.time)}
            onChange={e=>edit(i,{time:mins(e.target.value)})}/>
          <label className="prMin"><input type="number" min={1} max={720} value={r.min||""} disabled={moving||!r.included}
            aria-label={"Task "+(i+1)+" minutes"} onChange={e=>edit(i,{min:Number(e.target.value)})}/>min</label>
          <select value={r.kind} disabled={moving||!r.included} aria-label={"Task "+(i+1)+" category"}
            onChange={e=>edit(i,{kind:e.target.value as Task["kind"]})}>
            {kinds.map(k=><option key={k}>{k}</option>)}
          </select>
        </div>)}
        <div className="prFollow">
          <input aria-label="Edit command" value={command} placeholder={si?"මාරු කරන්න 2 14:30":"Move 2 to 14:30 · Skip 1 · Include 1"}
            onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();follow()}}}
            onChange={e=>write(e.target.value)}/>
          <button className="soft" disabled={!command.trim()} onClick={follow}>{si?"වෙනස් කරන්න":"Update draft"}</button>
        </div>
        <p role="status">{feedback}</p>
      </div>
      <div className="prTimeline">
        <b>{si?"කාලසටහන":"Timeline"}</b>
        {timeline.map(t=><div key={t.id} data-kind={t.kind}><time>{stamp(t.time!)}</time>
          <span>{t.title} <small>{existing.includes(t)?"· Existing":"· "+t.min+" min"}</small></span></div>)}
        {chosen.some(t=>t.time===null) && <p>{chosen.filter(t=>t.time===null).length} without a time</p>}
      </div>
    </div>
    {issue && <p className="prIssue" role="alert">{issue}</p>}
    <div className="inActions">
      <button className="primary" disabled={!!issue} onClick={()=>apply(approved(plan,rows))}>
        {si?"තෝරාගත් කාර්ය එක් කරන්න":"Apply selected"}</button>
      <button className="soft" onClick={discard}>{si?"අවලංගු කරන්න":"Discard"}</button>
    </div>
  </div>;
}
