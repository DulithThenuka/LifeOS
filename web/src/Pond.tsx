import { feedingSpot } from "./ecosystem";
import { useEffect, useRef, memo, useState, type MouseEvent } from "react";
const fish = ["#ff7538", "#ffc546", "#fff3dc", "#ff662b", "#fcbd41", "#fff9ed"];
const Koi = memo(function Koi({ i }: { i: number }) {
  return (
    <svg
      viewBox="-85 -36 177 72"
      className="shFish"
      style={{
        animationDelay: -5 * i + "s",
        animationDuration: 18 + i * 3 + "s",
        top: 22 + i * 11 + "%",
        left: 12 + i * 14 + "%",
      }}
      aria-hidden="true"
    >
      <g transform={i % 2 ? "rotate(180)" : "rotate(0)"}>
        <g fill={fish[i]} stroke="#ffefe0aa">
          <path
            className="shTail"
            d="M-8 0Q-43 -4 -52 -17Q-66 -27 -79 -24L-64 0L-79 24Q-57 23 -49 12Z"
          />
          <path
            d="M35 -10Q7 -41 -2 -27L10 -9M35 10Q7 41 -2 27L10 9"
            opacity=".76"
          />
          <path d="M-47 0C-4 -10 22 -28 59 -13Q80 0 59 13C22 28 -4 10 -47 0Z" />
        </g>
        <path
          fill={i === 2 || i === 5 ? "#e64020" : "#fff3d8"}
          d="M-23 -5Q-5 0 4 -11L14 -15Q32 -6 14 15Q-2 10 -13 7Z M37 -17Q43 -6 35 8L43 16Q52 14 60 9Q46 1 61 -11Z"
        />
        <path
          fill="none"
          stroke="#fff9"
          strokeWidth="2"
          d="M-33 0Q20 -8 58 -4"
        />
        <circle cx="55" cy="-11" r="3.2" />
        <circle cx="55" cy="11" r="3.2" />
      </g>
    </svg>
  );
});
export function Ripples({
  feed,
  pond = false,
  still = false,
}: {
  feed?: (x:number,y:number)=>void;
  pond?: boolean;
  still?: boolean;
}) {
  const [rings, set] = useState<{ x: number; y: number; t: number }[]>([]);
  function tap(e: MouseEvent<HTMLButtonElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    feed?.(e.detail ? 100*(e.clientX-rect.left)/rect.width : 50,
      e.detail ? 100*(e.clientY-rect.top)/rect.height : 50);
    if (still) return;
    set((old) => [
      ...old.slice(-5),
      {
        x: e.detail ? e.clientX - rect.left : rect.width / 2,
        y: e.detail ? e.clientY - rect.top : rect.height / 2,
        t: performance.now(),
      },
    ]);
  }
  return (
    <button
      className={"shRipples" + (pond ? " shAll" : "")}
      aria-label="Ripple the pond"
      onClick={tap}
    >
      {rings.map((r) => (
        <span
          key={r.t}
          style={{ top: r.y, left: r.x }}
          onAnimationEnd={() => set((old) => old.filter((x) => x.t !== r.t))}
        />
      ))}
    </button>
  );
}
export function Pond({ cove, still }: { cove: boolean; still: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const [spot, scatter] = useState<{x:number;y:number}|null>(null);
  function feed(x:number,y:number) { scatter(feedingSpot(x,y)); }
  useEffect(() => {
    if (!spot || !host.current) return;
    const timer = window.setTimeout(() => scatter(null), 3600);
    const box = host.current.getBoundingClientRect();
    const swimmers = still ? [] : Array.from(host.current.querySelectorAll<SVGElement>(".shFish"), (el,i) => {
      const a = i*Math.PI/3;
      const tx = box.width*spot.x/100 + Math.cos(a)*el.clientWidth*.51;
      const ty = box.height*spot.y/100 + Math.sin(a)*el.clientWidth*.51;
      const style = getComputedStyle(el);
      const base = style.transform;
      const angle = (i%2 ? 0 : 180) + i*60;
      const target = {transform:'translate('+(tx-parseFloat(style.left))+'px,'+(ty-parseFloat(style.top))+'px) rotate('+angle+'deg)'};
      el.style.animationPlayState = "paused";
      const animation = el.animate([{transform:base}, {...target,offset:.47},
        {...target,offset:.68}, {transform:base}],
        {duration:3400, easing:"ease-in-out"});
      return () => { animation.cancel(); el.style.animationPlayState = ""; };
    });
    return () => { window.clearTimeout(timer); swimmers.forEach(stop=>stop()); };
  }, [spot, still]);
  return (
    <div ref={host} className={"shPond" + (cove ? " shCove" : "")}>
      {fish.map((_, i) => (
        <Koi key={i} i={i} />
      ))}
      {Array.from({ length: 39 }, (_, i) => (
        <i
          key={i}
          className="shPad"
          style={{
            left: ((i * 47) % 111) - 7 + "%",
            top: (i % 2 ? 79 : 0) + ((i * 37) % 24) - 3 + "%",
            width: 5 + (i % 7) + "vmax",
            transform: "rotate(" + i * 71 + "deg)",
          }}
        >
          {i % 4 === 0 && <b>✿</b>}
        </i>
      ))}
      <Ripples pond still={still} feed={feed} />
      {spot && <i className="ecoFood" style={{left:spot.x+"%",top:spot.y+"%"}}/>}
      <div className="ecoFeed">
        <button onClick={()=>feed(50,55)}>Feed koi</button>
        <span role="status">{spot ? "Food scattered" : "Or tap the water"}</span>
      </div>
    </div>
  );
}
export function Wildlife({ night }: { night: boolean }) {
  const [count, glint] = useState(0);
  return night ? (
    <button
      className="shFire"
      aria-label="Call fireflies"
      onClick={() => glint(count + 1)}
    >
      <span key={count}>
        {Array.from({ length: 12 }, (_, i) => (
          <i
            key={i}
            style={{ transform: `rotate(${30 * i}deg) translateX(48px)` }}
          />
        ))}
      </span>
    </button>
  ) : (
    <svg className="shBirds" viewBox="0 0 172 68" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <path
          key={i}
          fill="#17253d"
          transform={`translate(${i * 33} ${12 + 17 * Math.abs(2 - i)})`}
          d="M0 0 Q9 0 14 5 Q21 0 28 0 Q17 4 14 9 Q8 3 0 0"
        />
      ))}
    </svg>
  );
}
