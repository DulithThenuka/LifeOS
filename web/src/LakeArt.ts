import { detail, type Light, type Season } from "./lakeLogic";
// Cache the terrain and its mirror. Only ripples, sky and wildlife animate.
export function renderLake(
  canvas: HTMLCanvasElement,
  season: Season,
  time: Light,
  weather: string,
  quality: string,
  lit: boolean,
  trees: number,
  quiet: boolean,
) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return () => {};
  const { scale, fps } = detail(w, h, devicePixelRatio, quality);
  const W = (canvas.width = Math.round(w * scale)),
    H = (canvas.height = Math.round(h * scale));
  const unit = Math.min(W / 960, H / 620),
    u = Math.max(unit, Math.min(W / 600, H / 790));
  const base = document.createElement("canvas");
  base.width = W;
  base.height = H;
  const ctx = canvas.getContext("2d")!;
  let c = base.getContext("2d")!,
    seed = 93;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const night = time === "Night",
    winter = season === "Winter",
    shore = Math.round(H * 0.586);
  const colors = {
    Dawn: [
      "#45679d",
      "#faada7",
      "#fff1c6",
      "#ac80a0",
      "#685887",
      "#393e6a",
      "#212c50",
    ],
    Day: [
      "#246ca8",
      "#8fd6ed",
      "#fff3ce",
      "#7da9bc",
      "#51869d",
      "#29566c",
      "#133949",
    ],
    Sunset: [
      "#443173",
      "#ed786c",
      "#ffda90",
      "#bd6374",
      "#824467",
      "#453054",
      "#211f42",
    ],
    Night: [
      "#080f29",
      "#294885",
      "#98bfcd",
      "#485a91",
      "#2c4274",
      "#18294e",
      "#101733",
    ],
  }[time];
  const [top, mid, edge, far, hill, wood, ink] = colors;
  function gradient(start: number, end: number, ...colors: string[]) {
    const g = c.createLinearGradient(0, start, 0, end);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  }
  function rect(
    x: number,
    y: number,
    a: number,
    b: number,
    color: string | CanvasGradient,
  ) {
    c.fillStyle = color;
    c.fillRect(x, y, a, b);
  }
  function poly(color: string, ...points: number[]) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2)
      c.lineTo(points[i], points[i + 1]);
    c.closePath();
    c.fill();
  }
  function ellipse(x: number, y: number, r: number, s: number, color: string) {
    c.beginPath();
    c.ellipse(x, y, r, s, 0, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  }
  function haze(x: number, y: number, r: number, color: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + "00");
    rect(x - r, y - r, r * 2, r * 2, g);
  }
  rect(0, 0, W, shore + 1, gradient(0, shore, top, mid, edge));
  const sun = W * 0.565,
    sy = H * (night ? 0.25 : time === "Day" ? 0.235 : 0.367),
    rad = 39 * u;
  for (let i = 0; i < 390; i++) {
    const x = rand() * W,
      y = rand() * shore;
    if (night) ellipse(x, y, u * rand(), u, "#ffffff9c");
  }
  haze(sun, sy, rad * 4, night ? "#c1eaff80" : "#ffe98aba");
  ellipse(sun, sy, rad, rad, night ? "#e4f5ff" : "#fff6ca");
  if (night)
    for (let i = 0; i < 12; i++)
      ellipse(
        sun + (rand() - 0.5) * rad,
        sy + (rand() - 0.5) * rad,
        rand() * rad * 0.21,
        rand() * rad * 0.19,
        "#8baedb30",
      );
  function pine(
    x: number,
    y: number,
    size: number,
    color: string,
    snow = false,
  ) {
    rect(x - size * 0.02, y - size * 0.7, size * 0.04, size * 0.7, color);
    for (let j = 0; j < 6; j++) {
      const t = y - size + j * 0.113 * size,
        b = t + size * (0.21 + j * 0.018),
        r = size * (0.055 + 0.021 * j);
      poly(
        color,
        x,
        t,
        x - r,
        b,
        x - r * 0.36,
        b - size * 0.026,
        x,
        b + size * 0.014,
        x + r,
        b,
      );
      if (snow)
        poly(
          "#d2ecff90",
          x,
          t,
          x - r * 0.9,
          b - size * 0.026,
          x - r * 0.22,
          b - size * 0.09,
          x + r * 0.56,
          b - size * 0.09,
        );
    }
  }
  for (let layer = 0; layer < 5; layer++) {
    const shade = [far, hill, wood, ink, "#101c33"][layer];
    const ridge = (x: number) => {
      const f = x / W;
      return (
        H *
        (0.445 +
          layer * 0.032 -
          Math.abs(f - 0.55) * (0.31 - layer * 0.033) +
          Math.sin(16 * f + layer * 4) * 0.026 +
          Math.sin(33 * f + layer) * 0.012 +
          Math.cos(f * 97) * 0.004)
      );
    };
    const step = Math.max(1, Math.round(W / 700));
    for (let x = 0; x < W; x += step) {
      const y = ridge(x) + rand() * 2 * u;
      rect(x, y, step + 0.5, shore - y + 1, shade);
      if (layer >= 2 && rand() > 0.4)
        pine(x, y + 3 * u, (3 + rand() * 10) * u * (layer - 1), shade);
    }
    rect(
      0,
      shore - H * 0.12,
      W,
      H * 0.12,
      gradient(shore - H * 0.12, shore, edge + "00", edge + "46"),
    );
  }
  const foliage = {
    Spring: "#f8a8bc",
    Summer: "#3a8277",
    Autumn: "#e7763b",
    Winter: "#bbd1e6",
  }[season];
  function tree(x: number, y: number, z: number) {
    pine(x, y, z, ink, winter);
    if (!winter)
      for (let i = 0; i < 8; i++) {
        const k = rand();
        ellipse(
          x + (rand() - 0.5) * z * 0.25 * k,
          y - z * (0.83 - 0.61 * k),
          z * (0.04 + k * 0.06),
          z * 0.095,
          foliage + (night ? "4a" : "aa"),
        );
      }
  }
  for (let i = 0; i < 100; i++) {
    const f = rand(),
      y = shore - 6 * u;
    if (f < 0.32 || f > 0.84)
      tree(f * W, y, 10 * u + Math.abs(f - 0.54) * rand() * 145 * u);
  }
  const x = W * 0.747,
    y = shore - 4 * u;
  ellipse(x + 120 * u, y, 225 * u, 12 * u, ink);
  for (let i = 0; i < Math.min(trees, 12); i++)
    tree(x - (72 + i * 13) * u, y, (36 + (i % 4) * 10) * u);
  c.save();
  c.translate(x, y);
  c.scale(u, u);
  rect(-43, -44, 92, 44, "#372337");
  rect(28, -81, 9, 36, ink);
  poly("#563044", -45, -44, -9, -85, 27, -44);
  poly(
    ink,
    -55,
    -41,
    -9,
    -94,
    32,
    -45,
    62,
    -45,
    26,
    -90,
    -9,
    -94,
    -9,
    -84,
    -45,
    -41,
  );
  poly(winter ? "#d0e2ef" : "#673955", -8, -90, 26, -88, 59, -48, 28, -48);
  for (let i = 0; i < 8; i++) rect(-43, -42 + i * 5, 92, 1, "#ffc08722");
  for (const px of [-34, -4, 17, 34]) {
    rect(px, -32, 10, 18, lit ? "#ffdc8c" : "#152443");
    rect(px + 4, -32, 1, 18, ink);
    rect(px, -24, 10, 1, ink);
    if (lit) haze(px + 5, -22, 23, "#ff983b8f");
  }
  rect(-21, -31, 12, 31, ink);
  ellipse(-10, -56, 6, 6, lit ? "#ffe9ab" : ink);
  if (lit) haze(-10, -56, 31, "#ffba6788");
  c.restore();
  rect(0, shore, W, 2 * u, "#ffebccaa");
  c.save();
  c.translate(0, shore * 2);
  c.scale(1, -1);
  c.drawImage(base, 0, 0, W, shore, 0, 0, W, shore);
  c.restore();
  rect(0, shore, W, H - shore, gradient(shore, H, wood + "55", ink + "ee"));
  for (let i = 0; i < 520; i++) {
    const f = rand(),
      xx = sun + (rand() - 0.5) * (36 + 170 * f) * u;
    rect(
      i % 3 ? xx : rand() * W,
      shore + (H - shore) * f,
      rand() * 28 * u,
      0.9 * u,
      i % 3 ? edge + "66" : "#fafaff29",
    );
  }
  for (let side = 0; side < 2; side++) {
    c.save();
    if (side) {
      c.translate(W, 0);
      c.scale(-1, 1);
    }
    const bank = (f: number) =>
      H *
      (0.704 +
        0.29 * f +
        0.019 * Math.sin(f * 10 + side) +
        0.006 * Math.sin(f * 34));
    for (let j = 0; j < 420; j++) {
      const f = j / 420,
        xx = f * W * 0.53,
        yy = bank(f);
      rect(xx, yy, (W * 0.53) / 420 + 1, H - yy, "#09152c");
      const z = rand() * u * 17;
      poly("#09152c", xx, yy + 2, xx - 3 * u, yy - z, xx + 5 * u, yy + 3);
      if (j % 4 === 0)
        ellipse(
          xx,
          yy + rand() * 9 * u,
          rand() * 16 * u,
          rand() * 4 * u,
          "#10213b",
        );
    }
    for (let i = 0; i < 27; i++) {
      const f = rand();
      pine(
        f * 0.174 * W,
        bank((f * 0.174) / 0.53) + 6 * u,
        (90 + rand() * 275) * (1 - f * 0.82) * u,
        "#0b1930",
        winter,
      );
    }
    for (let i = 0; i < 110; i++) {
      const f = rand();
      ellipse(
        W * f * 0.19,
        H * (0.74 + f * 0.12 + rand() * 0.05),
        rand() * 3 * u,
        rand() * 4 * u,
        foliage + "aa",
      );
    }
    for (let i = 0; i < 170; i++) {
      const f = rand() * 0.77,
        xx = f * 0.53 * W,
        yy = bank(f) + rand() * H * 0.18,
        z = (rand() * 29 + 5) * u;
      poly("#224051", xx, yy, xx + z * 0.23, yy - z, xx + 3 * u, yy);
      if (i % 5 === 0) ellipse(xx + z * 0.23, yy - z, 2 * u, 3 * u, foliage);
    }
    c.restore();
  }
  c = ctx;
  const particles = Array.from({ length: 130 }, () => [rand(), rand(), rand()]);
  let id = 0,
    last = -100,
    slow = 0,
    interval = 1000 / fps;
  const rain = weather === "Rain",
    snow = weather === "Snow" || (weather === "Natural" && winter);
  function draw(t: number) {
    if (!quiet) id = requestAnimationFrame(draw);
    if (t - last < interval - 1) return;
    if (quality === "Auto" && t - last > 65 && ++slow > 8) interval = 1000 / 15;
    last = t;
    c.drawImage(base, 0, 0);
    for (let j = 0; j < 70; j++) {
      const f = j / 70,
        yy = shore + f * H * 0.32;
      c.drawImage(
        base,
        W * 0.26,
        yy,
        W * 0.48,
        u * 1.6,
        W * 0.26 + Math.sin(t * 0.002 + f * 63) * u * 5,
        yy,
        W * 0.48,
        u * 1.6,
      );
    }
    for (let j = 0; j < 6; j++) {
      const xx = ((j * 0.207 * W + t * 0.009 * u) % (W + 200 * u)) - 100 * u,
        yy = H * (0.105 + (j % 3) * 0.061);
      for (let k = 0; k < 6; k++)
        ellipse(
          xx + k * 15 * u,
          yy,
          46 * u,
          (4 + Math.sin(k * 0.7) * 6) * u,
          night ? "#acdfff08" : "#fff4dd14",
        );
    }
    for (let j = 0; j < 5; j++) {
      const xx =
          ((t * 0.035 * u + W * 0.29) % (W + 140 * u)) -
          65 * u -
          Math.abs(j - 2) * 23 * u,
        yy = H * 0.258 + Math.sin(t * 0.001 + j) * 5 * u + j * 7 * u;
      const flap = Math.sin(t * 0.005 + j) * 6 * u;
      poly(
        ink,
        xx - 9 * u,
        yy - flap,
        xx,
        yy,
        xx + 9 * u,
        yy - flap,
        xx,
        yy + 2 * u,
      );
    }
    if (lit)
      for (let i = 0; i < 9; i++) {
        const f = (i / 9 + t * 0.00016) % 1;
        ellipse(
          x + (32 + f * f * 37) * u,
          y - (82 + 60 * f) * u,
          (3 + f * 9) * u,
          7 * u,
          "#ffe9df24",
        );
      }
    if (rain) rect(0, 0, W, H, "#1e31583d");
    particles.forEach(([a, b, d], i) => {
      const px = (a * W + Math.sin(b * 400 + t * 0.001) * u * 14 + W) % W;
      const py = (b * H + t * (d + 0.6) * (rain ? 0.39 : 0.039) * u) % H;
      if (rain) rect(px, py, u, 14 * u, "#def1fa66");
      else if (snow)
        ellipse(px, py, (0.5 + 2 * d) * u, (0.5 + 2 * d) * u, "#ffffffaa");
      else if (weather === "Natural" && i < 46) {
        if (night)
          haze(
            px,
            H * 0.7 + Math.sin(t * 0.001 + b * 50) * H * 0.09,
            5 * u,
            "#fff589dd",
          );
        else if (season !== "Summer")
          ellipse(px, py, 3 * u, 1.6 * u, foliage + "aa");
      }
    });
  }
  draw(0);
  return () => cancelAnimationFrame(id);
}
