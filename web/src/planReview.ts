import { kinds, stamp, type Task } from "./planner.ts";
import type { Draft } from "./intelligenceLogic.ts";

export type Row = Task & { included:boolean };
export const rowsFor = (draft:Draft):Row[] =>
  [...draft.moves,...draft.additions].map(t=>({...t,included:true}));

export function normalizePlan(text:string) {
  return text.replace(/(^|\s)හෙට(?=\s|$)/gu,"$1tomorrow")
    .replace(/(^|\s)අද(?=\s|$)/gu,"$1today")
    .replace(/විනාඩි\s*(\d+)/gu,"$1 min")
    .replace(/පැය\s*(\d+)/gu,"$1 hours");
}

export function revise(rows:Row[],command:string) {
  const input=command.trim().toLowerCase();
  const edit=/^(skip|include|move|ඉවත් කරන්න|එක් කරන්න|මාරු කරන්න)\s+(?:task\s+)?(\d+)(?:\s+(?:to\s+)?([01]?\d|2[0-3]):([0-5]\d))?$/u.exec(input);
  if(!edit) return null;
  const i=Number(edit[2])-1;
  const move=edit[1]==="move" || edit[1]==="මාරු කරන්න";
  if(!rows[i] || move!==!!edit[3]) return null;
  return rows.map((r,j)=>i!==j?r:move ?
    {...r,time:Number(edit[3])*60+Number(edit[4])} :
    {...r,included:edit[1]==="include"||edit[1]==="එක් කරන්න"});
}

export function checkRows(rows:Row[], existing:Task[], earliest:number) {
  const chosen=rows.filter(r=>r.included);
  if(!chosen.length) return "Select at least one task.";
  const ids=new Set(chosen.map(r=>r.id));
  const taken=existing.filter(t=>!ids.has(t.id));
  for(const r of chosen) {
    const title=r.title.trim();
    if(!title || title.length>100 || !kinds.includes(r.kind)) return "Check the title and category.";
    if(!Number.isInteger(r.min)||r.min<1||r.min>720) return "Use 1–720 whole minutes.";
    if(r.time!==null) {
      if(!Number.isInteger(r.time)||r.time<earliest) return "Choose an upcoming time for "+title+".";
      if(r.time+r.min>1440) return title+" would finish after midnight.";
      const start=r.time;
      const clash=taken.find(t=>t.time!==null && start<t.time+t.min && t.time<start+r.min);
      if(clash) return title+" overlaps "+clash.title+" at "+stamp(clash.time!)+".";
    }
    if(taken.some(t=>t.time===r.time && t.title.trim().toLowerCase()===title.toLowerCase()))
      return "Duplicate task · "+title;
    taken.push(r);
  }
  return "";
}

export function approved(draft:Draft,rows:Row[]):Draft {
  const selected=rows.filter(r=>r.included).map(({included,...r})=>({...r,title:r.title.trim()}));
  return {...draft,moves:draft.moves.length?selected:[],additions:draft.moves.length?[]:selected};
}
