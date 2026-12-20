const forest = (count, y, h, color, offset = 0) =>
  Array.from({ length: count }, (_, i) => {
    let x = (i * 1280) / count + offset,
      r = h * (0.34 + 0.66 * Math.abs(Math.sin(i * 47))),
      b = y + 10 * Math.sin(x / 68);
    return `<path fill="${color}" d="M${x} ${b - r}l${-r * 0.23} ${r * 0.65}h${r * 0.09}l${-r * 0.2} ${r * 0.39}h${r * 0.68}l${-r * 0.2} ${-r * 0.39}h${r * 0.09}Z"/>`;
  }).join("");
function scene(flowers, sky = "Dusk") {
  const night = sky === "Night";
  const colors = {
    Morning: [
      "#a9d6f5",
      "#ffebe0",
      "#ffddaa",
      "#f7edf8",
      "#a4c5af",
      "#71a48f",
      "#588d80",
      "#407a69",
      "#346356",
      "#29534e",
      "#204741",
      "#9ccad4",
    ],
    Afternoon: [
      "#6fbaed",
      "#b7e2fe",
      "#ffeebd",
      "#e2f5ff",
      "#9dbcd1",
      "#83b8ae",
      "#609d8b",
      "#599976",
      "#438560",
      "#356951",
      "#214e43",
      "#69b6e2",
    ],
    Night: [
      "#16173d",
      "#35366c",
      "#876aa1",
      "#211f49",
      "#555082",
      "#413f78",
      "#363367",
      "#33325e",
      "#29284e",
      "#211e44",
      "#14142f",
      "#393d86",
    ],
  }[sky];
  const palette = [
    "#b5b8f2",
    "#f5ceda",
    "#ffdbab",
    "#f4e6fa",
    "#c19ac7",
    "#a08bc7",
    "#8075b0",
    "#77679f",
    "#5f588d",
    "#444478",
    "#302f5e",
    "#958dda",
  ];

  let svg = `<svg viewBox="0 0 1280 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs>
<linearGradient id="sky" x2="0" y2="1"><stop stop-color="#b5b8f2"/><stop offset=".36" stop-color="#f5ceda"/><stop offset=".64" stop-color="#ffdbab"/><stop offset="1" stop-color="#af94c9"/></linearGradient>
<linearGradient id="fog"><stop stop-color="#f4e6fa"/><stop offset=".63" stop-color="#f9e3f5" stop-opacity="0"/></linearGradient>
<linearGradient id="lake" x2="0" y2="1"><stop stop-color="#ffdcba"/><stop offset="1" stop-color="#958dda"/></linearGradient>
<filter id="noise"><feTurbulence baseFrequency=".62" numOctaves="3" stitchTiles="stitch"/></filter>
<g id="cloud" fill="#fff6eb" opacity=".7"><path d="M0 24q8-10 24-9Q37-9 59 10q13-2 21 8l28 6Z"/></g>
</defs>
<path fill="url(#sky)" d="M0 0h1280v300H0z"/>
${
  night
    ? Array.from(
        { length: 68 },
        (_, i) =>
          `<circle cx="${(i * 237) % 1280}" cy="${7 + ((i * 47) % 108)}" r="${0.6 + (i % 4) * 0.3}" fill="#eeeaff"/>`,
      ).join("") +
      '<circle cx="904" cy="86" r="57" fill="#e7deff" opacity=".11"/><circle cx="904" cy="86" r="33" fill="#fffae8"/><circle cx="917" cy="76" r="6" fill="#e6dfdc"/><circle cx="892" cy="95" r="9" fill="#f0e7db"/>'
    : `<g transform="translate(0 ${sky === "Afternoon" ? -50 : 0})"><circle cx="888" cy="116" r="87" fill="#ffebc9" opacity=".19"/><circle cx="888" cy="116" r="60" fill="#fff4bd" opacity=".26"/><circle cx="888" cy="116" r="42" fill="#fff9d1"/>
<use href="#cloud" transform="translate(545 48) scale(1.1)"/><use href="#cloud" transform="translate(738 80) scale(.55)"/><use href="#cloud" transform="translate(1110 35) scale(1.2)"/>
</g>`
}
<path fill="#c19ac7" d="M0 120L390 150 510 114 555 132 656 93 726 134 807 114 876 147 966 120 1040 145 1200 88 1280 100V260H0"/>
<path fill="#a08bc7" d="M0 100Q240 171 470 143T800 161L889 172 1010 144 1050 149 1140 112 1280 137V240H0"/>
<path fill="#8075b0" d="M0 172Q382 112 637 166T950 176Q1190 135 1280 100V250H0"/>
<path fill="url(#lake)" d="M0 181H1280V300H0z"/>
${Array.from({ length: 35 }, (_, i) => `<rect x="${840 + Math.cos(i * 77) * 42}" y="${181 + i * 2.9}" width="${20 + i * 2}" height="2" rx="1" fill="#fff4cd" opacity=".66"/>`).join("")}
<path fill="#77679f" d="M0 140Q338 130 606 184L738 207H0M1280 135Q1130 125 943 195H1280"/>
${forest(75, 194, 37, "#716398")
  .split("/>")
  .filter((_, i) => i < 37 || i > 60)
  .join("/>")}
<path fill="#5f588d" d="M0 189Q430 160 678 223L773 238H0M1280 160Q1130 185 969 214H1280"/>
<g transform="translate(1055 162)"><path fill="#f7d4aa" d="M0 17L16 0 35 17V40H0"/><path fill="#bd7b74" d="M35 17h41v23H35"/><path fill="#6a3c68" d="M-6 19L15 -4H59L81 19H33L15 2 0 19"/><path fill="#643d69" d="M11 40V24H21V40M46 0v-10h7V0"/><path fill="#ffe2a2" d="M41 25h9v8h-9m18-8h9v8h-9"/></g>
<path fill="#444478" d="M0 181Q392 174 650 246T1050 219Q1190 190 1280 177V300H0"/>
${forest(38, 251, 115, "#454275")
  .split("/>")
  .filter((_, i) => i < 15 || i > 33)
  .join("/>")}
<path fill="#302f5e" d="M0 231Q392 190 654 278T1089 248L1280 213V300H0"/>
<path fill="url(#fog)" d="M0 0H1280V300H0Z"/>
<g opacity="${night ? 0 : 1}" class="balloon" transform="translate(691 26)"><path d="M-10 48L-5 66H5L10 48" stroke="#674657" fill="none"/><path fill="#964f50" d="M-6 64h12l-2 8h-8z"/><path fill="#dc605f" d="M-9 55C-72 -16 72 -16 9 55Z"/><path fill="#ffe3a2" d="M-6 55C-42 -16 42 -16 6 55Z"/><path fill="#eb7973" d="M-2 55C-15 -16 15 -16 2 55Z"/></g>
<path opacity="${night ? 0 : 1}" stroke="#645381" stroke-width="2" fill="none" d="M965 66q6 0 9 6q3-6 10-6m10-11q4 0 7 4q2-4 7-4m-12 28q4 0 7 4q2-4 7-4"/>
<rect width="100%" height="100%" filter="url(#noise)" opacity=".065"/>
${Array.from({ length: flowers }, (_, i) => `<g transform="translate(${1110 - (i % 9) * 42} ${264 + 8 * Math.sin(i * 7) - Math.floor(i / 9) * 26})"><path d="M0 35V0Q-12 18 0 21Q16 8 0 13" stroke="#9fcaa5" fill="#9fcaa5"/>${[0, 72, 144, 216, 288].map((a) => `<ellipse cy="-7" rx="5" ry="7" transform="rotate(${a})" fill="${["#ffe4ad", "#ffb8ce", "#c5bfff"][i % 3]}"/>`).join("")}<circle r="5" fill="#ed9c49"/></g>`).join("")}
</svg>`;
  if (colors)
    palette.forEach((c, i) => {
      svg = svg.replaceAll(c, colors[i]);
    });
  if (night)
    svg = svg
      .replaceAll("#ffdcba", "#8175ac")
      .replaceAll("#fff4cd", "#e3dcff")
      .replaceAll("#f9e3f5", "#27244b");
  return svg;
}
export { scene };
