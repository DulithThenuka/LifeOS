import type { Season, Sky } from "./gardenWorld";

export function Atmosphere({sky, season, lanterns, eco, rare}: {
  sky: Sky; season: Season; lanterns: number; eco: boolean; rare: boolean;
}) {
  return <div className="ecoLayer" aria-hidden="true">
    {sky === "Night" && <>
      <svg viewBox="0 0 250 90" className="ecoStars">
        <path d="M10 37L52 21 92 36 133 61 185 72 230 42 177 28 133 61" fill="none" stroke="#d6ebff73"/>
        {[[10,37],[52,21],[92,36],[133,61],[185,72],[230,42],[177,28]].map(([x,y]) =>
          <circle key={x} cx={x} cy={y} r="2.1" fill="white"/>)}
      </svg>
      <i className="ecoMeteor"/>
    </>}
    {eco && rare && sky !== "Night" && sky !== "Rain" && season !== "Winter" &&
      <svg className="ecoBlue" viewBox="0 0 60 42">
        <path fill="#57ddff" stroke="#142950" strokeWidth="3" d="M30 26Q-2 -16 3 14Q4 25 17 24Q2 44 30 32Q58 44 43 24Q56 25 57 14Q62 -16 30 26Z"/>
      </svg>}
    {sky === "Rain" && season !== "Winter" && Array.from({length:eco ? 5 : 18},(_,i) =>
      <i key={i} className="ecoSplash" style={{left:28+i*17%43+"%",top:60+i*7%18+"%",animationDelay:-.27*i+"s"}}/>)}
    {[1,2].map(side => (lanterns & side) ? <div key={side} className={"ecoBank bank"+side}>
      {[0,1,2].map(i => <svg key={i} viewBox="0 0 64 110" style={{width:28+i*12+"%"}}>
        <path fill="#171826" d="M29 50H35V100L46 106H18L29 100Z"/>
        <rect x="15" y="24" width="34" height="40" rx="5" fill="#ffcf68" stroke="#2f2331" strokeWidth="4"/>
        <path stroke="#603022" fill="#242337" d="M3 26L32 6 61 26ZM10 64H54L44 71H20Z M25 26V63M39 26V63"/>
        <ellipse cx="32" cy="44" rx="7" ry="14" fill="#fffad4"/>
      </svg>)}
    </div> : null)}
  </div>;
}
