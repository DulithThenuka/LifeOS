import { memo } from "react";
const trees = (
  x: number,
  y: number,
  num: number,
  step: number,
  size: number,
  color: string,
) =>
  Array.from({ length: num }, (_, i) => {
    const h = size * (0.5 + 0.48 * Math.abs(Math.sin(13 * i + 4)));
    return (
      <path
        key={i}
        transform={
          "translate(" +
          (x + i * step) +
          " " +
          (y + 14 * Math.sin(i / 4)) +
          ") scale(" +
          h / 100 +
          ")"
        }
        fill={color}
        d="M-2 4v-15h-21l12-19h-8l11-23h-6L0-100 14-53H8l11 23h-8l12 19H2V4Z"
      />
    );
  });
export const FocusGarden = memo(function FocusGarden({
  count,
  ratio,
  night,
}: {
  count: number;
  ratio: number;
  night: boolean;
}) {
  return (
    <svg
      className="fsLandscape"
      viewBox="0 0 1120 500"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="fsSky" x2="0" y2="1">
          <stop stopColor={night ? "#25234d" : "#a8a4e6"} />
          <stop offset=".6" stopColor={night ? "#795f95" : "#ffd4bf"} />
          <stop offset="1" stopColor="#efb7ca" />
        </linearGradient>
        <linearGradient id="fsLake" x2="0" y2="1">
          <stop stopColor={night ? "#9580be" : "#ffd7bc"} />
          <stop offset="1" stopColor="#705eac" />
        </linearGradient>
      </defs>
      <path fill="url(#fsSky)" d="M0 0h1120v500H0z" />
      {Array.from({ length: 42 }, (_, i) => (
        <circle
          className="fsStar"
          key={i}
          cx={(i * 241) % 1120}
          cy={(i * 57) % 200}
          r={(i % 3) * 0.55 + 0.7}
          fill="#fff"
          style={{ animationDelay: -i * 0.37 + "s" }}
        />
      ))}
      {[95, 73, 52].map((r, i) => (
        <circle
          key={r}
          cx="835"
          cy="156"
          r={r}
          fill={night ? "#fffbea" : "#fff7cb"}
          opacity={[0.1, 0.18, 1][i]}
        />
      ))}
      <g fill="#fff" opacity=".43" className="fsCloud">
        <path d="M34 135q15-10 42-10q26-40 60-9q20-1 28 11l44 8ZM882 104l28-9q26-33 54-5q20-3 34 10l30 4Z" />
      </g>
      <path
        fill="#a293c4"
        d="M0 213 121 151 236 210 353 145 691 244 760 191 840 227 984 148 1120 218V340H0Z"
      />
      <path
        fill="#8478b1"
        d="M0 180 183 245 293 196 478 256 712 221 823 253 927 219 1040 242 1120 182V340H0Z"
      />
      <path fill="#665e98" d="M0 236Q191 191 413 282T828 274L1120 203V360H0Z" />
      {trees(-5, 302, 75, 16, 48, "#635b94")}
      <path fill="url(#fsLake)" d="M0 299H1120V500H0Z" />
      <g className="fsRipples" stroke="#fff1da" strokeWidth="2" opacity=".58">
        {Array.from({ length: 24 }, (_, i) => (
          <path
            key={i}
            d={
              "M" +
              (777 + Math.sin(i * 14) * 34) +
              " " +
              (305 + i * 4) +
              "h" +
              (35 + (i % 5) * 18)
            }
          />
        ))}
      </g>
      <path
        fill="#4e4a80"
        d="M0 230 360 292 475 320 294 326 410 351 0 422ZM1120 246 935 300 891 311 1038 320 964 341 1120 346Z"
      />
      {trees(0, 333, 19, 16, 127, "#4e4a80")}
      {trees(979, 318, 10, 17, 130, "#4e4a80")}
      <path
        fill="#353767"
        d="M0 311Q174 318 368 424Q561 465 822 411T1120 355V500H0Z"
      />
      {trees(0, 402, 8, 25, 238, "#343660")}
      {trees(965, 403, 8, 25, 185, "#343660")}
      <g transform="translate(193 298)">
        <path fill="#b17986" d="M0 35 36 0 73 35v47H0Z" />
        <path fill="#745167" d="M73 35h76v47H73Z" />
        <path fill="#393358" d="M-12 39 35-5h80l46 44H71L35 7 4 39Z" />
        <path
          fill="#ffdf92"
          d="M16 44h15v19H16Zm75 1h17v15H91Zm32 0h13v15h-13Z"
        />
        <path fill="#49354e" d="M42 44h19v38H42Z" />
      </g>
      <path
        fill="#262953"
        d="M0 355Q172 350 335 439Q543 496 802 433T1120 384V500H0Z"
      />
      <g className="fsPlants">
        {Array.from({ length: Math.min(18, count + 1) }, (_, i) => {
          const x =
            315 + (i % 2 ? 470 : 0) + (i % 2 ? 1 : -1) * Math.floor(i / 2) * 31;
          return (
            <g
              key={i}
              transform={
                "translate(" +
                x +
                " " +
                (465 - (38 * Math.floor(i / 2)) / 9 + 12 * Math.sin(i * 12)) +
                ") scale(" +
                (i === count ? 0.35 + 0.65 * ratio : 1) +
                ")"
              }
            >
              <g className="fsBloom" style={{ animationDelay: -i * 0.5 + "s" }}>
                <path
                  d="M0 0Q4-17 0-44M0-15Q-14-12-16-29Q-1-26 0-15M1-23Q4-34 15-33Q12-21 1-23"
                  stroke="#81bda4"
                  fill="#81bda4"
                  strokeWidth="2"
                />
                {[0, 72, 144, 216, 288].map((a) => (
                  <ellipse
                    key={a}
                    cx="0"
                    cy="-53"
                    rx="6"
                    ry="9"
                    transform={"rotate(" + a + " 0 -44)"}
                    fill={["#ffc0ca", "#fee3a8", "#c2b9ff"][i % 3]}
                  />
                ))}
                <circle cy="-44" r="5" fill="#ffab50" />
              </g>
            </g>
          );
        })}
      </g>
      {Array.from({ length: 27 }, (_, i) => (
        <circle
          key={i}
          className="fsSpark"
          cx={(i * 163) % 1120}
          cy={366 + ((i * 37) % 128)}
          r={1 + (i % 3)}
          fill="#fff3ad"
          style={{ animationDelay: -i * 0.74 + "s" }}
        />
      ))}
    </svg>
  );
});
