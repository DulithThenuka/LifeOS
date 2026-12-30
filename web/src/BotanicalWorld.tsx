import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import type { Habit, Day } from "./planner";
import { Plant } from "./Botanical";
import { plantFor, gardenSummary, phases, phaseOf } from "./botany";
import { minutesFor } from "./wellbeing";
import { beds, seasons, skies, worldAt, type Season, type Sky } from "./gardenWorld";
import { paintHouse } from "./glasshouse";
import "./world.css";
import {CinemaView} from "./CinemaView";
import {qualities,profile,type Quality} from "./cinemaSettings";

type Props = {
  habits: Habit[];
  day: Day;
  date: string;
  future: boolean;
  reduce: boolean;
  xp: number;
  adjust: (id: number, target: number, delta: number) => void;
};
export function BotanicalWorld(props:Props) {
  const [open,show]=useState(false);
  if(!props.habits.length)return null;
  return <>
    <button className="soft worldEntry" onClick={()=>show(true)}>Visit garden</button>
    {open && createPortal(<Retreat {...props} leave={()=>show(false)}/>,document.body)}
  </>;
}

function Retreat({habits,day,date,future,reduce,xp,adjust,leave}: Props & {leave:()=>void}) {
  const frame=useRef<HTMLDialogElement>(null);
  const branches=useRef<HTMLCanvasElement>(null);
  const art=useRef<HTMLCanvasElement>(null);
  const [sky,setSky]=useState<Sky>("Golden hour");
  const [season,setSeason]=useState<Season>(seasons[Math.floor(((Number(date.slice(5,7))+9)%12)/3)] || "Spring");
  const [which,select]=useState(0);
  const [panel,toggle]=useState(false);
  const [quiet,pause]=useState(reduce);
  const [water,pour]=useState(0);
  const [quality,qualitySet]=useState<Quality>("Auto");
  const [failure,setFailure]=useState(false);
  const [systemQuiet,setSystemQuiet]=useState(()=>matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(()=>{
    const mq=matchMedia("(prefers-reduced-motion: reduce)");
    const update=()=>setSystemQuiet(mq.matches);
    mq.addEventListener("change",update);
    return ()=>mq.removeEventListener("change",update);
  },[]);
  const mode=failure?"Eco":profile(quality,window.innerWidth,navigator.hardwareConcurrency,(navigator as Navigator & {deviceMemory?:number}).deviceMemory);
  const [full,expand]=useState(false);
  const [notice,tell]=useState("");
  const {index,start,page,pages}=beds(habits.length,which);
  const h=habits[index],value=day.values[h.id]||0;
  const {complete}=gardenSummary(habits,day.values);
  const world=worldAt(xp);
  const locked=day.wellbeing && minutesFor(day.wellbeing,h.id)>0 && !day.wellbeing.manual?.[h.id];
  const old=useRef({complete,level:world.level});
  useEffect(()=>{
    const el=frame.current!, prev=document.body.style.overflow;
    const sync=()=>expand(document.fullscreenElement===el);
    document.addEventListener("fullscreenchange",sync);
    document.body.style.overflow="hidden";
    el.showModal();
    return ()=>{
      document.removeEventListener("fullscreenchange",sync);
      if(document.fullscreenElement===el)void document.exitFullscreen().catch(()=>{});
      el.close();document.body.style.overflow=prev;
    };
  },[]);
  useEffect(()=>{
    let timer=0;
    if(mode!=="Eco")return;
    const draw=()=>paintHouse(art.current!,branches.current!,sky,season,xp);
    draw();
    const resize=()=>{clearTimeout(timer);timer=window.setTimeout(draw,120)};
    window.addEventListener("resize",resize);
    return ()=>{window.removeEventListener("resize",resize);clearTimeout(timer)};
  },[sky,season,xp,mode]);
  useEffect(()=>{
    const before=old.current;
    old.current={complete,level:world.level};
    if(complete>before.complete)tell((complete===habits.length?"Full bloom":"Habit complete")+" · +25 XP");
    if(world.level>before.level)tell("Level "+world.level+" · "+worldAt((world.level-2)*100).next+" unlocked");
    if(complete<before.complete)tell("");
  },[complete,world.level,habits.length]);
  useEffect(()=>{
    if(!notice)return;
    const id=setTimeout(()=>tell(""),2500);
    return ()=>clearTimeout(id);
  },[notice]);
  function fullscreen(){
    const el=frame.current!;
    (full?document.exitFullscreen():el.requestFullscreen()).catch(()=>tell("Full screen unavailable"));
  }
  return <dialog ref={frame} aria-label="Botanical garden" className={"bw"+(quiet?" bwStill":"")}
    onCancel={e=>{e.preventDefault();if(panel)toggle(false);else leave()}}>
    {mode==="Eco"?<><canvas ref={art} width="1600" height="900" aria-hidden="true"/>
    <canvas ref={branches} className="bwTrees" width="1280" height="720" aria-hidden="true"/>
    </>:<CinemaView auto={quality==="Auto"} sky={sky} season={season} xp={Math.min(world.level-1,3)*100} high={mode==="High"} quiet={quiet||systemQuiet} failed={()=>{setFailure(true);tell("Switched to Eco for compatibility")}}/>}
    <div className="bwMist" aria-hidden="true"/>
    <div className={"bwAir"+(sky==="Rain"&&season==="Winter"?" cwSnow":"")} aria-hidden="true">
      {Array.from({length:sky==="Rain"?96:35},(_,i)=>
        <i key={i} className={sky==="Rain"?"drop":sky==="Night"?"fly":season==="Winter"?"flake":i%7?"petal":"wing"}
          style={{left:(i*37%107-5)+"%",top:(i*51%79+9)+"%",animationDelay:-(i*1.23)+"s","--speed":(1+i%7*.11)} as CSSProperties}/>)}
    </div>
    <header>
      <div><small>Life OS　 /　 {date}</small><h1>Glasshouse Garden</h1>
      <p>{complete} of {habits.length} in bloom　·　Level {world.level}　·　{xp} XP</p></div>
      <nav aria-label="Garden controls">
        <button aria-expanded={panel} onClick={()=>toggle(!panel)}>Scene {panel?"−":"+"}</button>
        {document.fullscreenEnabled&&<button aria-label={full?"Exit full screen":"Full screen"} onClick={fullscreen}>⛶</button>}
        <button aria-label="Leave garden" onClick={leave}>×</button>
      </nav>
    </header>
    {panel&&<section className="bwPanel">
      <small>Light & weather</small>
      <div>{skies.map(s=><button key={s} aria-pressed={sky===s} onClick={()=>setSky(s)}>{s}</button>)}</div>
      <small>Season</small>
      <div>{seasons.map(s=><button key={s} aria-pressed={season===s} onClick={()=>setSeason(s)}>{s}</button>)}</div>
      <small>Graphics · {mode}</small>
      <div>{qualities.map(q=><button key={q} aria-pressed={quality===q} onClick={()=>{setFailure(false);qualitySet(q)}}>{q}</button>)}</div>
      {failure&&<p>Eco is active because 3D was slow or unavailable.</p>}
      {systemQuiet?<p>Device reduced motion is on.</p>:<button onClick={()=>pause(!quiet)}>{quiet?"Allow motion":"Pause motion"}</button>}
      <p>{world.next?world.next+" unlocks at "+world.level*100+" XP":"All garden features unlocked"}</p>
      <p>Watering is just for play. Use + to log a habit.</p>
      <button onClick={()=>toggle(false)}>Done</button>
    </section>}
    <div className="bwBeds">
      {habits.slice(start,start+4).map((item,i)=>{
        const ratio=(day.values[item.id]||0)/item.target;
        return <button key={item.id} aria-pressed={index===start+i} onClick={()=>{select(start+i);pour(0);toggle(false)}}>
          <span className="bwPlant"><Plant flower={plantFor(item)} ratio={ratio} mini/>
            {index===start+i && water>0 && <span className="bwWater" key={water} aria-hidden="true">
              {Array.from({length:9},(_,j)=><i key={j} style={{left:(j*10+10)+"%",animationDelay:j*.07+"s"}}/>)}
            </span>}
          </span>
          <span className="bwName">{item.name}</span>
        </button>
      })}
    </div>
    <div className="bwNote" role="status">{notice}</div>
    <footer>
      {pages>1&&<div className="bwPages">
        <button aria-label="Previous bed" disabled={page===1} onClick={()=>{select(start-4);pour(0)}}>‹</button>
        {page} / {pages}
        <button aria-label="Next bed" disabled={page===pages} onClick={()=>{select(start+4);pour(0)}}>›</button>
      </div>}
      <div className="bwSummary">
        <strong>{h.name} · {value} / {h.target} {h.unit}</strong>
        <p>{future?"Future day · view only":plantFor(h)+" · "+phases[phaseOf(value/h.target)]}</p>
      </div>
      <div className="bwActions">
        <button onClick={()=>{pour(water+1);tell(plantFor(h)+" watered · no progress change")}}>Water plant</button>
        <button aria-label={"Undo "+h.name} disabled={future||!value||locked} onClick={()=>adjust(h.id,h.target,-h.step)}>−</button>
        <button className="bwLog" disabled={future||value>=h.target} onClick={()=>adjust(h.id,h.target,h.step)}>{value>=h.target?"Done":"+"+h.step+" "+(h.step===1&&h.unit==="glasses"?"glass":h.unit)}</button>
      </div>
    </footer>
  </dialog>;
}
