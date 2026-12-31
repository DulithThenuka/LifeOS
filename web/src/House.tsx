import { memo, useState } from "react";
import { collection, hydrate, type CollectionProps } from "./sanctuaryLogic";
const decor = ["Brass", "Porcelain", "Jade"];
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const Pavilion = memo(function Pavilion({ style }: { style: number }) {
  const metal = ["#ca925e", "#dcebf4", "#83d6bc"][style];
  return (
    <svg
      className="shRoom"
      aria-hidden="true"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="shSky" x2="0" y2="1">
          <stop stopColor="#0d2c44" />
          <stop offset=".42" stopColor="#68759b" />
          <stop offset=".66" stopColor="#ffbf85" />
          <stop offset="1" stopColor="#175059" />
        </linearGradient>
        <radialGradient id="shGold">
          <stop stopColor="#fff8bd" />
          <stop offset=".23" stopColor="#ffaf5d" stopOpacity=".65" />
          <stop offset="1" stopColor="#ff9b4f" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="shLeaf" x2=".8" y2="1">
          <stop stopColor="#8cc58c" />
          <stop offset=".4" stopColor="#20746a" />
          <stop offset="1" stopColor="#082634" />
        </linearGradient>
        <g id="shFern">
          {range(13).map((i) => (
            <g
              key={i}
              transform={
                "rotate(" +
                (-78 + 13 * i) +
                ") scale(" +
                (1 - 0.04 * Math.abs(i - 6)) +
                ")"
              }
            >
              <path
                d="M0 0 Q-61 -73 0 -158 Q41 -65 0 0"
                fill="url(#shLeaf)"
                stroke="#112e3a"
              />
              <path
                d="M0 0 Q-15 -73 0 -149"
                fill="none"
                stroke="#bff7bf50"
                strokeWidth="2"
              />
            </g>
          ))}
        </g>
      </defs>
      <path fill="url(#shSky)" d="M0 0H1440V900H0Z" />
      {range(90).map((i) => (
        <circle
          key={i}
          cx={(i * 163) % 1440}
          cy={(i * 109) % 395}
          r={(i % 3) * 0.58 + 0.6}
          fill="#fffdcf"
        />
      ))}
      <circle cx="842" cy="410" r="232" fill="url(#shGold)" />
      <circle cx="842" cy="410" r="42" fill="#fff6cd" />
      {range(4).map((j) => (
        <path
          key={j}
          fill={["#927395", "#5b5a78", "#2d5263", "#153b44"][j]}
          d={
            "M0 900 " +
            range(75)
              .map(
                (i) =>
                  "L" +
                  i * 20 +
                  " " +
                  (470 +
                    j * 46 +
                    36 * Math.sin(i * 0.3 + j) +
                    12 * Math.cos(i * 0.8)),
              )
              .join(" ") +
            "V900Z"
          }
        />
      ))}
      {[-1, 1].map((s) => (
        <g key={s} transform={"translate(720 0) scale(" + s + " 1)"}>
          {range(6).map((i) => (
            <path
              key={i}
              d={
                "M" +
                (88 + i * 139) +
                " 700 V304 Q" +
                (88 + i * 139) +
                " 146 0 48"
              }
              fill="none"
              stroke="#122e37"
              strokeWidth="12"
            />
          ))}
          <path
            d="M0 46 Q560 45 560 394 V690 M0 114 Q411 114 411 413 V660 M0 183 Q270 183 270 413 V660 M0 308H735 M0 580H735"
            fill="none"
            stroke="#102734"
            strokeWidth="17"
          />
          <path
            d="M0 47 Q560 46 560 394 V690 M0 184 Q270 184 270 413 V660 M0 315H735 M0 589H735"
            fill="none"
            stroke={metal}
            strokeWidth="3"
          />
          {range(14).map((i) => (
            <g key={i} transform={`translate(${200 + i * 43} 0)`}>
              {range(6 + (i % 5) * 4).map((k) => (
                <ellipse
                  key={k}
                  cx={9 * Math.sin(k * 2 + i)}
                  cy={k * 13}
                  rx="7"
                  ry="15"
                  transform={`rotate(${k % 2 ? 38 : -38} 0 ${13 * k})`}
                  fill={k % 2 ? "#256153" : "#133e43"}
                />
              ))}
            </g>
          ))}
          {[185, 344, 534].map((x, i) => (
            <g key={x} transform={`translate(${x} ${[281, 190, 365][i]})`}>
              <path d="M0 -500V-20" stroke={metal} strokeWidth="3" />
              <circle r="106" fill="url(#shGold)" />
              <rect
                x="-14"
                y="-23"
                width="28"
                height="46"
                rx="10"
                fill="#ffdf80"
                stroke={metal}
                strokeWidth="3"
              />
              <path d="M-21 -21L0 -36L21 -21Z" fill={metal} />
            </g>
          ))}
          {range(9).map((i) => (
            <use
              key={i}
              href="#shFern"
              transform={`translate(${182 + i * 72} ${637 + 45 * Math.sin(i)}) scale(${0.75 + i * 0.16})`}
            />
          ))}
        </g>
      ))}
      <path fill="#10212a" d="M0 656H1440V900H0Z" />
      {range(15).map((i) => (
        <path
          key={i}
          d={`M720 575 L${i * 200 - 680} 920`}
          stroke="#32505b"
          strokeWidth="2"
        />
      ))}
      <ellipse cx="720" cy="732" rx="355" ry="72" fill="#09161f" />
      <path
        fill="#162f39"
        stroke={metal}
        strokeWidth="4"
        d="M414 674V715Q720 825 1026 715V674Z"
      />
      <ellipse
        cx="720"
        cy="674"
        rx="306"
        ry="55"
        stroke={metal}
        strokeWidth="6"
        fill="#37515a"
      />
      {[-1, 1].map((s) => (
        <use
          key={s}
          href="#shFern"
          transform={`translate(${720 + s * 601} 864) scale(2.6)`}
        />
      ))}
    </svg>
  );
});
export function House({ xp, best, sessions, saved, save }: CollectionProps) {
  const items = collection(xp, best, sessions);
  const [pick, set] = useState(
    items[saved?.specimen ?? 0]?.open ? (saved?.specimen ?? 0) : 0,
  );
  const item = items[pick],
    drops = Math.max(0, Math.min(3, Math.floor(saved?.drops?.[pick] || 0)));
  const style = [0, 1, 2].includes(saved?.decor ?? 0) ? (saved?.decor ?? 0) : 0;
  const [burst, flash] = useState(false);
  return (
    <div className="shHouse">
      <Pavilion style={style} />
      <div className="shCaption">
        <small>
          Botanical collection · {items.filter((x) => x.open).length} / {items.length}
        </small>
        <h2>{item.name}</h2>
        <p>
          {!item.open
            ? "Unlock · " + item.goal
            : drops === 3
              ? "In bloom · " + item.goal
              : "Growth · " + drops + " / 3"}
        </p>
      </div>
      <svg
        className="shSpecimen"
        key={pick}
        aria-hidden="true"
        viewBox="0 0 360 400"
      >
        <defs>
          <linearGradient id="shPot">
            <stop stopColor="#081d30" />
            <stop
              offset=".35"
              stopColor={["#cc864e", "#cde3ee", "#459c82"][style]}
            />
            <stop offset="1" stopColor="#082637" />
          </linearGradient>
          <linearGradient id="shPetal" x2=".2" y2="1">
            <stop stopColor="#fff7d5" />
            <stop offset=".55" stopColor={`hsl(${item.hue} 95% 72%)`} />
            <stop offset="1" stopColor={`hsl(${item.hue} 78% 37%)`} />
          </linearGradient>
        </defs>
        <g opacity={item.open ? 1 : 0.35}>
          <path
            d="M180 320Q200 213 180 127"
            stroke="#87ca87"
            strokeWidth="7"
            fill="none"
          />
          {[-1, 1].map((s) => (
            <g key={s} transform={`translate(180 317) scale(${s} 1)`}>
              {range(5).map((i) => (
                <g
                  key={i}
                  transform={`rotate(${15 + i * 15}) scale(${1 - i * 0.07})`}
                >
                  <path
                    d="M0 0 Q-66 -80 0 -165 Q69 -81 0 0"
                    fill={i % 2 ? "#329270" : "#195d56"}
                    stroke="#81d493"
                  />
                  <path d="M0 0Q-9 -77 0 -154" fill="none" stroke="#a4e1a1" />
                </g>
              ))}
            </g>
          ))}
          <g transform={`translate(180 126) scale(${0.32 + 0.22 * drops})`}>
            {range(2).map((j) => (
              <g key={j} transform={`rotate(${j * 17}) scale(${1 - j * 0.31})`}>
                {range(8 + pick).map((i) => (
                  <path
                    key={i}
                    transform={`rotate(${(360 * i) / (8 + pick)})`}
                    fill="url(#shPetal)"
                    stroke="#fff5cd99"
                    strokeWidth="1.5"
                    d={
                      pick % 2
                        ? "M0 0 Q-41 -72 0 -110 Q41 -72 0 0"
                        : "M0 0 C-110 -134 110 -134 0 0"
                    }
                  />
                ))}
              </g>
            ))}
            <circle r="22" fill="#ffcd56" />
            {range(14).map((i) => (
              <circle
                key={i}
                r="4"
                cx={19 * Math.cos(i * 0.45)}
                cy={19 * Math.sin(i * 0.45)}
                fill="#fff1ae"
              />
            ))}
          </g>
        </g>
        <path
          d="M104 297H256L233 378Q180 397 127 378Z"
          fill="url(#shPot)"
          stroke="#efca85"
          strokeWidth="3"
        />
        <rect
          x="94"
          y="289"
          width="172"
          height="22"
          rx="9"
          fill="url(#shPot)"
          stroke="#f2d891"
          strokeWidth="3"
        />
        <path
          d="M180 323L186 342L203 348L186 354L180 373L174 354L157 348L174 342Z"
          fill="#fff1c3"
        />
        {burst &&
          range(12).map((i) => (
            <circle
              className="shDrop"
              key={i + "-" + drops}
              cx={100 + i * 14}
              cy="0"
              r="5"
              fill="#befaff"
              style={{ animationDelay: i * 0.04 + "s" }}
            />
          ))}
      </svg>
      <div className="shShelf">
        <div>
          {items.map((it, i) => (
            <button
              key={i}
              aria-pressed={pick === i}
              onClick={() => {
                flash(false);
                set(i);
              }}
            >
              {it.open ? "" : "◇ "}
              {it.name}
            </button>
          ))}
        </div>
        <div>
          <button onClick={() => save({ ...saved, decor: (style + 1) % 3 })}>
            Décor · {decor[style]} ↻
          </button>
          <button
            className="shGold"
            disabled={!item.open || drops === 3}
            onClick={() => {
              const next = hydrate(saved, pick, item.open);
              if (next) {
                flash(true);
                save(next);
              }
            }}
          >
            {!item.open
              ? "Locked"
              : drops === 3
                ? "Fully grown"
                : "Water flower"}
          </button>
        </div>
      </div>
    </div>
  );
}
