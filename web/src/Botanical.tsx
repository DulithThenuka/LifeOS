import { memo, useId, useRef, useState, useEffect } from "react";
import { plantFor, phaseOf, phases, species, type Species } from "./botany";
import type { Habit } from "./planner";
const pigments = [
  ["#d5fcff", "#56d1fe", "#3058c6"],
  ["#fff2ff", "#ba97fd", "#673daf"],
  ["#fff1eb", "#ff8da9", "#be376b"],
  ["#fff9b3", "#ffc44a", "#dc6918"],
];
function Head({ kind, shade }: { kind: number; shade: string }) {
  if (kind === 1)
    return (
      <>
        {[-1, 0, 1].map((i) => (
          <g
            key={i}
            transform={
              "translate(" +
              i * 12 +
              " " +
              (i ? 9 : 0) +
              ") rotate(" +
              i * 15 +
              ")"
            }
          >
            <path d="M0 34V-17" stroke="#529d7a" strokeWidth="1.6" />
            {Array.from({ length: 11 }, (_, k) => (
              <ellipse
                key={k}
                cx={k % 2 ? 3 : -3}
                cy={16 - k * 3.2}
                rx={4.9 - k * 0.16}
                ry="5.6"
                transform={
                  "rotate(" + (k % 2 ? 35 : -35) + " 0 " + (16 - k * 3.2) + ")"
                }
                fill={shade}
                stroke="#ffffff66"
                strokeWidth=".55"
              />
            ))}
            <ellipse cy="-20" rx="3" ry="6" fill={shade} />
          </g>
        ))}
      </>
    );
  if (kind === 0)
    return (
      <>
        {[-65, -41, -21, 0, 21, 41, 65].map((a) => (
          <path
            key={a}
            d="M0 13 Q-17 -1 0 -24 Q17 -1 0 13"
            fill={shade}
            stroke="#e5ffff96"
            strokeWidth=".8"
            transform={"rotate(" + a + " 0 13)"}
          />
        ))}
        <ellipse cy="5" rx="9" ry="5" fill="#ffda70" />
        {[-78, -49, -25, 0, 25, 49, 78].map((a) => (
          <path
            key={a}
            d="M0 16Q-11 8 0 -2Q11 8 0 16"
            fill={shade}
            stroke="#ffffff70"
            strokeWidth=".6"
            transform={"rotate(" + a + " 0 16)"}
          />
        ))}
      </>
    );
  const gold = kind === 3,
    N = gold ? 22 : 9;
  return (
    <>
      {Array.from({ length: N }, (_, j) => (
        <g key={j} transform={"rotate(" + (360 * j) / N + ")"}>
          <path
            d={
              gold
                ? "M0 3Q-11 -11 0 -28Q10 -12 0 3"
                : "M0 3C-5 -1 -16 -23 -7 -25Q-4 -28 0 -24Q5 -28 9 -23C14 -15 7 -3 0 3"
            }
            fill={shade}
            stroke="#ffffff59"
            strokeWidth=".5"
          />
          <path d="M0 -4L0 -19" stroke="#fff9" strokeWidth=".65" />
        </g>
      ))}
      <circle r={gold ? 13 : 8} fill={gold ? "#874035" : "#ffd36b"} />
      {Array.from({ length: gold ? 46 : 17 }, (_, j) => (
        <circle
          key={j}
          cx={Math.sqrt(j) * 1.59 * Math.cos(2.4 * j)}
          cy={Math.sqrt(j) * 1.59 * Math.sin(2.4 * j)}
          r=".95"
          fill={gold ? "#f8b853" : "#fffbb7"}
        />
      ))}
    </>
  );
}
export const Plant = memo(function Plant({
  flower,
  ratio,
  mini = false,
}: {
  flower: Species;
  ratio: number;
  mini?: boolean;
}) {
  const key = useId().replace(/[^a-z0-9]/gi, ""),
    kind = species.indexOf(flower),
    stage = phaseOf(ratio);
  const [light, mid, deep] = pigments[kind],
    shade = "url(#p" + key + ")";
  const y = [67, 55, 46, 38, 32][stage],
    open = stage >= 3;
  const last = useRef(stage),
    [celebrate, flash] = useState(false);
  useEffect(() => {
    const reached = last.current < 4 && stage === 4;
    last.current = stage;
    if (!reached || mini) {
      flash(false);
      return;
    }
    flash(true);
    const id = setTimeout(() => flash(false), 1050);
    return () => clearTimeout(id);
  }, [stage, mini]);
  return (
    <svg
      className={"botanical" + (mini ? " bloomMini" : "")}
      viewBox="0 0 108 114"
      data-phase={stage}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={"p" + key} x1="0" y1="0" x2=".28" y2="1">
          <stop stopColor={light} />
          <stop offset=".48" stopColor={mid} />
          <stop offset="1" stopColor={deep} />
        </linearGradient>
        <linearGradient id={"g" + key}>
          <stop stopColor="#c9f5a7" />
          <stop offset=".55" stopColor="#51ba91" />
          <stop offset="1" stopColor="#277366" />
        </linearGradient>
        <linearGradient id={"v" + key}>
          <stop stopColor={deep} />
          <stop offset=".38" stopColor={light} />
          <stop offset=".72" stopColor={mid} />
          <stop offset="1" stopColor={deep} />
        </linearGradient>
        <radialGradient id={"halo" + key}>
          <stop stopColor={light} />
          <stop offset=".45" stopColor={mid} stopOpacity=".58" />
          <stop offset="1" stopColor={mid} stopOpacity="0" />
        </radialGradient>
      </defs>
      {!mini && <ellipse cx="54" cy="107" rx="34" ry="5" fill="#25204220" />}
      {stage === 4 && (
        <circle
          cx="54"
          cy="35"
          r="51"
          fill={"url(#halo" + key + ")"}
          className="petalHalo"
        />
      )}
      <g transform={mini ? "translate(0 17)" : "translate(0 0)"}>
        <path
          d={"M54 87Q48 65 54 " + y}
          fill="none"
          stroke="#409876"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        {[0, 1, 2, 3]
          .slice(0, stage === 0 ? 2 : stage === 1 ? 3 : 4)
          .map((i) => (
            <g
              key={i}
              transform={
                "translate(52 " +
                (83 - i * (stage ? 8 : 5)) +
                ") scale(" +
                (i % 2 ? -1 : 1) * (stage === 0 ? 0.58 : 0.95) +
                " " +
                (stage === 0 ? 0.6 : 1) +
                ")"
              }
            >
              <path
                d="M0 0Q-25 3 -31 -21Q-5 -24 0 0"
                fill={"url(#g" + key + ")"}
              />
              <path
                d="M0 0Q-12 -13 -25 -17M-12 -10L-15 -17"
                fill="none"
                stroke="#e9ffc9aa"
                strokeWidth="1.1"
              />
            </g>
          ))}
        <g
          transform={
            "translate(54 " + y + ") scale(" + (stage === 3 ? 0.77 : 1) + ")"
          }
        >
          {open ? (
            <g className="petalHead" key={stage}>
              <Head kind={kind} shade={shade} />
            </g>
          ) : (
            <g transform={"scale(" + [0.43, 0.63, 1][stage] + ")"}>
              <path fill={shade} d="M0 7Q-20 0 -1 -23Q20 -2 0 7" />
              <path fill="#4eb589" d="M0 9Q-10 7 -13 -7L0 3L11 -8Q10 6 0 9" />
            </g>
          )}
        </g>
        {stage === 4 &&
          [
            [17, 23],
            [91, 43],
            [82, 9],
            [22, 55],
          ].map(([x, y], i) => (
            <path
              key={i}
              transform={"translate(" + x + " " + y + ")"}
              fill="#fff6bd"
              d="M0 -5Q1 -1 4 0Q1 1 0 5Q-1 1 -4 0Q-1 -1 0 -5"
            />
          ))}
      </g>
      {!mini && (
        <g>
          <path
            d="M29 83L35 103Q54 112 73 103L79 83Z"
            fill={"url(#v" + key + ")"}
            stroke="#ffffff85"
          />
          <rect
            x="26"
            y="80"
            width="56"
            height="9"
            rx="4"
            fill={"url(#v" + key + ")"}
            stroke="#ffffffb0"
          />
          <path
            d="M37 92L39 101"
            stroke="#fff9"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            fill="white"
            d="M54 91L56 96L60 97L56 99L54 103L52 99L48 97L52 96Z"
          />
        </g>
      )}
      {celebrate &&
        Array.from({ length: 12 }, (_, i) => (
          <g key={i} transform={"translate(54 39) rotate(" + i * 30 + ")"}>
            <ellipse
              className="bloomBurst"
              cy="-12"
              rx="2.3"
              ry="4.5"
              fill={i % 2 ? mid : light}
            />
          </g>
        ))}
    </svg>
  );
});
export function HabitArt({ habit, ratio }: { habit: Habit; ratio: number }) {
  const flower = plantFor(habit),
    label = flower + " · " + phases[phaseOf(ratio)];
  return (
    <div className="plantWindow" role="img" aria-label={label} title={label}>
      <Plant flower={flower} ratio={ratio} />
    </div>
  );
}
