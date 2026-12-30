import { useEffect, useState, useRef } from "react";
import { growth } from "./growth";
type Progress = ReturnType<typeof growth>;
export function Water({
  value,
  target,
  change,
  disabled,
}: {
  value: number;
  target: number;
  change: (n: number) => void;
  disabled: boolean;
}) {
  const prev = useRef(value);
  const [pour, setPour] = useState(0);
  useEffect(() => {
    if (value > prev.current) setPour((v) => v + 1);
    prev.current = value;
  }, [value]);
  return (
    <article className="waterbox">
      <div className="row">
        <h2>Drink water</h2>
        <b aria-live="polite">
          {value} of {target} glasses
        </b>
      </div>
      <svg className="glass" viewBox="0 0 300 161" aria-hidden>
        <defs>
          <linearGradient id="liquid" x2="0" y2="1">
            <stop stopColor="#b9ffff" />
            <stop offset=".32" stopColor="#55d6ff" />
            <stop offset="1" stopColor="#2972de" />
          </linearGradient>
          <linearGradient id="crystal">
            <stop stopColor="white" stopOpacity=".65" />
            <stop offset=".23" stopColor="#95e5ff" stopOpacity=".25" />
            <stop offset=".58" stopColor="white" stopOpacity=".08" />
            <stop offset="1" stopColor="#87d7fa" stopOpacity=".55" />
          </linearGradient>
          <radialGradient id="glowWater">
            <stop stopColor="#5acaff" stopOpacity=".55" />
            <stop offset="1" stopColor="#68d8ff" stopOpacity="0" />
          </radialGradient>
          <clipPath id="rim">
            <path d="M94 55L106 145Q150 157 194 145L206 55Z" />
          </clipPath>
        </defs>
        <ellipse cx="150" cy="101" rx="115" ry="83" fill="url(#glowWater)" />
        <ellipse cx="151" cy="150" rx="69" ry="8" fill="#569be733" />
        <path
          d="M92 53L104 146Q150 160 196 146L208 53Z"
          fill="url(#crystal)"
          stroke="#98bfe0"
          strokeWidth="2"
        />
        <g clipPath="url(#rim)">
          <g
            style={{
              transform:
                "translateY(" +
                (value ? 151 - (88 * value) / target : 164) +
                "px)",
              transition: "transform .8s ease-in-out",
            }}
          >
            <path
              className="blueWave"
              fill="#3a93eb"
              d="M46 0q26 -8 52 0t52 0t52 0t52 0V120H46Z"
            />
            <path
              className="blueWave frontWave"
              fill="url(#liquid)"
              d="M46 1q26 8 52 0t52 0t52 0t52 0V120H46Z"
            />
            <ellipse cx="150" cy="2" rx="54" ry="5" fill="#efffff75" />
            {Array.from({ length: 14 }, (_, i) => (
              <circle
                key={i}
                className="fizz"
                cx={114 + ((i * 19) % 73)}
                cy={11 + ((i * 31) % 70)}
                r={1 + (i % 3) * 0.65}
                fill="#ffffff6b"
                stroke="#ffffffa3"
                style={{
                  animationDelay: -i * 0.71 + "s",
                  animationDuration: 2.6 + (i % 4) * 0.45 + "s",
                }}
              />
            ))}
            {[115, 142, 171].map((x, i) => (
              <rect
                key={x}
                x={x}
                y="2"
                width="16"
                height="16"
                rx="5"
                fill="#fff9"
                transform={"rotate(" + (i === 1 ? 22 : -17) + " " + x + " 8)"}
              />
            ))}
          </g>
        </g>
        <ellipse
          cx="150"
          cy="53"
          rx="58"
          ry="6"
          fill="#fff4"
          stroke="#9dbfe1"
          strokeWidth="2"
        />
        <path d="M104 64L112 128" stroke="white" strokeWidth="4" opacity=".7" />
        {[0, 1, 2, 3].map((i) => (
          <path
            key={i}
            d={"M" + (197 - i * 2) + " " + (75 + i * 18) + "h-9"}
            stroke="white"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        ))}
        <g key={pour}>
          {pour > 0 && (
            <path
              className="stream"
              d="M179 28Q158 19 159 80V132"
              fill="none"
              stroke="#69baf7"
              strokeWidth="6"
              strokeLinecap="round"
            />
          )}
          <g className={pour ? "pitcher" : ""}>
            <path
              d="M230 24q31 -7 8 28h-9"
              fill="none"
              stroke="#83b0ce"
              strokeWidth="4"
            />
            <path
              d="M179 28L190 13H236L231 65Q210 71 192 65L191 32Z"
              fill="#ffffffb8"
              stroke="#89b6d7"
              strokeWidth="2"
            />
            <path d="M194 32q18 7 37 0l-4 29q-14 5-30 0Z" fill="#83c5fa" />
          </g>
        </g>
      </svg>
      <div className="actions">
        <button
          className="round"
          aria-label="Remove a glass"
          disabled={disabled || !value}
          onClick={() => change(-1)}
        >
          −
        </button>
        <button
          className="primary"
          disabled={disabled || value >= target}
          onClick={() => change(1)}
        >
          {value >= target ? "Goal reached" : "＋ Pour a glass"}
        </button>
      </div>
    </article>
  );
}
export function Forest({ g, show }: { g: Progress; show: () => void }) {
  const size = Math.min(1, 0.43 + g.count * 0.029);
  return (
    <article className="forestbox">
      <div className="row">
        <h2>{g.stage}</h2>
        <b>Level {g.level}</b>
      </div>
      <svg className="tree" viewBox="0 0 290 172" aria-hidden>
        <ellipse cx="145" cy="157" rx="110" ry="13" fill="#70b38a33" />
        <ellipse cx="145" cy="155" rx="77" ry="8" fill="#4e966b42" />
        <g
          style={{
            transform: "scale(" + size + ")",
            transformOrigin: "145px 155px",
            transition: "transform 1s",
          }}
        >
          <path
            fill="#78533d"
            d="M124 156Q143 151 140 112L102 64L140 98L145 38L151 98L194 54L151 116Q148 150 166 156Z"
          />
          {Array.from({ length: Math.min(15, 3 + g.count) }, (_, i) => {
            const a = i * 2.4,
              r = Math.sqrt(i) * 20,
              x = 145 + Math.cos(a) * r,
              y = 65 + Math.sin(a) * r * 0.55;
            return (
              <g key={i}>
                <path
                  d={"M145 118Q" + x + " 96 " + x + " " + y}
                  fill="none"
                  stroke="#825745"
                  strokeWidth="4"
                />
                <g
                  className="leaf"
                  style={{ transformOrigin: x + "px " + y + "px" }}
                >
                  {Array.from({ length: 9 }, (_, j) => (
                    <circle
                      key={j}
                      cx={x + Math.sin(j * 2.4) * 17}
                      cy={y + Math.cos(j * 2.4) * 14}
                      r={10 + (j % 4)}
                      fill={["#69ac78", "#95c98c", "#4f916b", "#77b685"][i % 4]}
                    />
                  ))}
                  {g.level >= 3 && (
                    <>
                      <circle cx={x - 9} cy={y} r="6" fill="#ffc8cc" />
                      <circle cx={x + 8} cy={y + 7} r="4" fill="#ffebde" />
                    </>
                  )}
                </g>
              </g>
            );
          })}
        </g>
      </svg>
      <div className="row">
        <small>{g.xp} XP</small>
        <small>
          {100 - (g.xp % 100)} XP to level {g.level + 1}
        </small>
      </div>
      <div className="track">
        <div style={{ width: (g.xp % 100) + "%" }} />
      </div>
      <button className="soft wide" onClick={show}>
        Trophies · {g.earned} / {g.badges.length}
      </button>
    </article>
  );
}
export function Trophies({ g }: { g: Progress }) {
  return (
    <>
      <p>
        {g.count} blooms · {g.xp} XP · Best streak {g.best} days
      </p>
      <small>
        Completed focus sessions earn 1 XP per five full minutes. Study cards
        earn 5 XP per successful review day. Habit goals earn 25 XP, milestones
        10 XP and finished goals 50 XP. Every 100 XP grows your tree by one
        level. Undoing a goal removes its credit.
      </small>
      <div className="awards">
        {g.badges.map(([name, desc, value, target]) => (
          <div key={name} className={value >= target ? "won" : ""}>
            <svg width="40" height="46" viewBox="0 0 40 46" aria-hidden>
              <path d="M10 26L6 46L19 41L33 46L29 26" fill="#9273bb" />
              <circle
                cx="20"
                cy="18"
                r="17"
                fill="#f3b747"
                stroke="#da8c28"
                strokeWidth="2"
              />
              <path
                fill="#fff2b1"
                d="M20 5l4 8 10 2-7 6 1 9-8-5-8 5 1-9-7-6 10-2Z"
              />
            </svg>
            <b>{name}</b>
            <small>{desc}</small>
            <small>{value >= target ? "Earned" : value + " / " + target}</small>
          </div>
        ))}
      </div>
    </>
  );
}
export function Breathe({
  onLog,
  meditation = false,
}: { onLog?: (minutes: number) => void; meditation?: boolean } = {}) {
  const [logged, mark] = useState(false);
  const [duration, setDuration] = useState(1);
  const [elapsed, setElapsed] = useState(0);
  const [start, setStart] = useState(0);
  const total = duration * 60000;
  useEffect(() => {
    if (!start) return;
    const id = setInterval(() => {
      const e = Date.now() - start;
      setElapsed(Math.min(e, total));
      if (e >= total) setStart(0);
    }, 100);
    return () => clearInterval(id);
  }, [start, total]);
  const remaining = Math.ceil((total - elapsed) / 1000);
  const phase = elapsed % 10000;
  const scale =
    0.74 + 0.26 * (phase < 4000 ? phase / 4000 : (10000 - phase) / 6000);
  return (
    <article className="breathbox">
      <div className="row">
        <h2>{meditation ? "Meditate" : "Breathe"}</h2>
        <b>
          {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}
        </b>
      </div>
      <div className="orb">
        <div style={{ transform: "scale(" + scale + ")" }} />
        <b aria-live="polite">
          {elapsed === total
            ? "Complete"
            : start
              ? meditation
                ? [
                    "Settle in",
                    "Notice sounds",
                    "Feel your feet",
                    "Return to the present",
                  ][Math.min(3, Math.floor((elapsed * 4) / total))]
                : phase < 4000
                  ? "Breathe in"
                  : "Breathe out"
              : elapsed
                ? "Paused"
                : "Ready"}
        </b>
      </div>
      <div className="durations">
        {[1, 3, 5, 10].map((m) => (
          <button
            disabled={!!start}
            key={m}
            aria-pressed={duration === m}
            onClick={() => {
              mark(false);
              setDuration(m);
              setElapsed(0);
            }}
          >
            {m} min
          </button>
        ))}
      </div>
      <div className="actions">
        <button
          className="primary"
          onClick={() => {
            if (start) setStart(0);
            else {
              mark(false);
              const offset = elapsed === total ? 0 : elapsed;
              setElapsed(offset);
              setStart(Date.now() - offset);
            }
          }}
        >
          {start ? "Pause" : elapsed && elapsed < total ? "Resume" : "Begin"}
        </button>
        <button
          onClick={() => {
            setStart(0);
            setElapsed(0);
          }}
        >
          Reset
        </button>
      </div>
      {onLog && elapsed === total && (
        <button
          className="soft wide"
          disabled={logged}
          onClick={() => {
            onLog(duration);
            mark(true);
          }}
        >
          {logged ? "Session added" : "Log completed session"}
        </button>
      )}
    </article>
  );
}
