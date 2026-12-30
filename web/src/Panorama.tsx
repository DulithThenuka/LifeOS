import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import spectral from "spectral.js";
import { type View, type Atmosphere, effectFor } from "./views";

const paint = (a: string, b: string) =>
  spectral
    .mix([new spectral.Color(a), 0.6], [new spectral.Color(b), 0.4])
    .toString();
const tau = Math.PI * 2;
function random(seed: number) {
  return () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
export function Panorama({
  view,
  sky,
  still = false,
  atmosphere = "Scene default",
  small = false,
}: {
  view: View;
  sky: string;
  still?: boolean;
  atmosphere?: Atmosphere;
  small?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d")!;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      visible = false,
      anim: gsap.core.Tween | undefined;
    function draw() {
      cancelAnimationFrame(frame);
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      const stop = still || small || media.matches;
      const ratio = Math.min(devicePixelRatio, 2, 2200 / w);
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      const base = document.createElement("canvas");
      base.width = canvas.width;
      base.height = canvas.height;
      let c = base.getContext("2d")!;
      const W = Math.max(510, (w / h) * 360),
        H = 360,
        S = W / 1200;
      const effect = effectFor(view, sky, atmosphere),
        r = random(388),
        winter = view === "Village",
        camp = view === "Camp",
        pond = view === "Lotus",
        night = sky === "Night",
        dusk = sky === "Dusk";
      function scale() {
        c.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      }
      scale();
      function grad(y: number, end: number, ...stops: string[]) {
        const g = c.createLinearGradient(0, y, 0, end);
        stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
        return g;
      }
      function box(
        x: number,
        y: number,
        width: number,
        height: number,
        color: string | CanvasGradient,
      ) {
        c.fillStyle = color;
        c.fillRect(x, y, width, height);
      }
      function dot(
        x: number,
        y: number,
        radius: number,
        color: string | CanvasGradient,
        ry = radius,
        angle = 0,
      ) {
        c.fillStyle = color;
        c.beginPath();
        c.ellipse(x, y, radius, ry, angle, 0, tau);
        c.fill();
      }
      function glow(x: number, y: number, size: number, color: string) {
        const g = c.createRadialGradient(x, y, 0, x, y, size);
        g.addColorStop(0, color);
        g.addColorStop(1, color.slice(0, 7) + "00");
        dot(x, y, size, g);
      }
      function path(color: string, ...p: number[]) {
        c.beginPath();
        c.moveTo(p[0], p[1]);
        for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
        c.fillStyle = color;
        c.fill();
      }
      const [top, mid, end] = night
        ? winter
          ? ["#0a1838", "#28567a", "#8bc2c4"]
          : pond
            ? ["#20143c", "#59417d", "#ed96ad"]
            : camp
              ? ["#100f36", "#37377d", "#e9778e"]
              : ["#13153c", "#234880", "#66a6ba"]
        : dusk
          ? ["#493579", "#dc8299", "#ffd69f"]
          : sky === "Morning"
            ? ["#699dd7", "#bcdceb", "#ffdbb9"]
            : ["#418cc9", "#88d0ef", "#ffedb9"];
      const snow = night ? "#adcfe5" : dusk ? "#f6cbda" : "#f0fbff",
        pine = night
          ? "#0f233c"
          : dusk
            ? "#392e54"
            : winter
              ? "#2f6070"
              : "#155857";
      box(0, 0, W, H, grad(0, 231, top, mid, end));
      if (night) {
        for (let i = 0; i < 420; i++) {
          const x = W * r(),
            y = r() * 200;
          dot(x, y, r() * 0.94, "#e4faffaa");
          if (i % 23 === 0) glow(x, y, 6, "#daedff77");
        }
        for (let i = 0; i < 54; i++) {
          const x = W * r();
          glow(
            x,
            107 + Math.sin(x * 0.009) * 37,
            54 + r() * 60,
            winter ? "#43f6df10" : "#f3bcff0b",
          );
        }
      } else
        for (let i = 0; i < 14; i++) {
          let x = r() * W,
            y = 40 + r() * 125;
          for (let j = 0; j < 10; j++)
            dot(
              x + r() * 106,
              y - r() * 10,
              16 + r() * 36,
              "#fffdf024",
              r() * 12 + 1,
            );
        }
      const mx = W * (W < 720 ? 0.83 : 0.63),
        my = W < 720 ? 105 : 77;
      glow(mx, my, 106, night ? "#ccfaff88" : "#fff7a8ee");
      glow(mx, my, 45, "#fff7c9aa");
      dot(mx, my, night ? 19 : 28, "#fffbdc");
      if (night)
        for (let i = 0; i < 11; i++)
          dot(mx - 10 + 17 * r(), my - 10 + r() * 22, 1 + 3 * r(), "#dbc8a944");
      function fir(
        x: number,
        y: number,
        h: number,
        tone: string,
        frost = false,
        decor = false,
      ) {
        c.save();
        c.translate(x, y);
        c.scale(h / 100, h / 100);
        box(-2, -19, 4, 19, tone);
        for (let i = 4; i >= 0; i--) {
          const a = 9 + 4.1 * i,
            b = -100 + 15 * i;
          path(
            tone,
            0,
            b,
            -a,
            b + 34,
            -a * 0.44,
            b + 32,
            -a * 0.63,
            b + 36,
            0,
            b + 32,
            a * 0.7,
            b + 35,
            a * 0.55,
            b + 31,
            a,
            b + 33,
          );
          if (frost)
            path(
              snow,
              0,
              b,
              -a * 0.96,
              b + 29,
              -a * 0.4,
              b + 23,
              -a * 0.52,
              b + 28,
              0,
              b + 22,
              a * 0.53,
              b + 29,
              a * 0.4,
              b + 24,
              a * 0.98,
              b + 29,
            );
          if (decor)
            for (let k = -3; k <= 3; k++) {
              let dx = k * a * 0.27,
                dy = b + 30 - 3 * Math.cos(k * 0.6);
              glow(dx, dy, 5, "#ffbf51bb");
              dot(dx, dy, 1.1, k % 2 ? "#fff7cb" : "#ffae72");
            }
        }
        if (decor) {
          glow(0, -100, 16, "#ffe385dd");
          path(
            "#fff4a0",
            0,
            -108,
            2,
            -102,
            7,
            -100,
            2,
            -98,
            0,
            -92,
            -2,
            -98,
            -7,
            -100,
            -2,
            -102,
          );
        }
        c.restore();
      }
      for (let j = 0; j < 3; j++) {
        const color = [paint(mid, end), paint(mid, pine), pine][j];
        for (let x = 0; x < W + 2; x += 2) {
          const y =
            163 +
            j * 26 +
            Math.sin(x * 0.013 + j * 2) * 14 +
            Math.cos(x * 0.023 + j) * 7 +
            Math.sin(x * 0.005) * 27;
          box(x, y, 2.4, H - y, color);
          if (j > 0 && r() < 0.44)
            fir(x, y + 5, 6 + r() * (j === 2 ? 36 : 15), color);
        }
      }
      const ground = winter
        ? grad(
            229,
            360,
            snow,
            night ? "#6389b5" : "#a2caef",
            night ? "#243969" : "#5782aa",
          )
        : grad(225, 360, mid, top, pine);
      box(0, 228, W, 144, ground);
      if (!winter)
        for (let i = 0; i < 530; i++) {
          let x = r() * W,
            y = 229 + r() * 125;
          box(
            x,
            y,
            r() * 35,
            0.5,
            Math.abs(x - mx) < (y - 200) * r() ? "#ffedb699" : "#fff9fb30",
          );
        }
      const chimneys: number[][] = [];
      function house(x: number, y: number, k: number) {
        c.save();
        c.translate(x, y);
        c.scale(k, k);
        dot(7, 1, 54, "#17244644", 5);
        box(-24, -33, 48, 33, "#623f54");
        box(20, -35, 38, 35, "#3e3550");
        box(37, -60, 8, 22, "#644256");
        path("#714356", -24, -33, 0, -61, 24, -33);
        path("#343456", 0, -62, 40, -62, 65, -30, 23, -30);
        path(
          snow,
          -32,
          -29,
          -2,
          -66,
          42,
          -66,
          67,
          -32,
          59,
          -34,
          38,
          -58,
          2,
          -58,
          -26,
          -28,
        );
        path(snow, 1, -64, 41, -64, 64, -36, 23, -36);
        box(-6, -22, 12, 22, "#271d38");
        dot(0, -40, 5, "#ffdf86");
        glow(0, -40, 17, "#ffb445bb");
        for (let a of [-17, 10, 30, 46]) {
          box(a, -23, 7, 12, "#ffe595");
          box(a, -17, 7, 1, "#a85738");
          box(a + 3, -23, 1, 12, "#a85738");
          glow(a + 3, -18, 20, "#ffb55899");
        }
        if (k > 0.6) chimneys.push([x + 41 * k, y - 65 * k, k]);
        if (night || dusk) glow(14, -10, 52, "#ffad472d");
        c.restore();
      }
      if (winter) {
        const count = Math.floor(W / 100);
        for (let i = 0; i < count; i++) {
          const x = ((i + 0.2 + r() * 0.62) * W) / count;
          if (Math.abs(x - W * 0.724) > 74)
            house(x, 227 + r() * 18, 0.27 + r() * 0.32);
        }
        for (let i = 0; i < 7; i++)
          dot(W * r(), 274 + r() * 30, W * 0.39, ground, 38);
        for (let i = 0; i < 132; i++)
          box(W * r(), 255 + r() * 103, r() * 9, 1, "#edfaff44");
        for (let i = 0; i < 8; i++) {
          const x = r() * W;
          if (x < 0.44 * W || x > 0.93 * W)
            fir(x, 266 + r() * 35, 50 + r() * 60, pine, true);
        }
        c.beginPath();
        c.moveTo(W * 0.738, 294);
        c.bezierCurveTo(W * 0.795, 320, W * 0.61, 330, W * 0.65, 365);
        c.strokeStyle = night ? "#b7d7ff35" : "#f3ffff68";
        c.lineWidth = 17;
        c.stroke();
        for (let i = 0; i < 7; i++) {
          const x =
              W * (0.72 + 0.03 * Math.cos(i * 1.1) - i * 0.013) +
              (i % 2 ? 28 : -28),
            y = 303 + i * 10;
          box(x, y - 13, 2, 14, "#36405a");
          box(x - 2, y - 18, 6, 7, "#ffe594");
          glow(x + 1, y - 15, night ? 18 : 8, "#ffe095be");
        }
        house(W * 0.52, 282, 0.85);
        house(W * 0.86, 279, 1);
        house(W * 0.61, 270, 0.66);
        fir(W * 0.724, 301, 157, pine, true, true);
      } else if (camp) {
        dot(W * 0.79, 317, W * 0.36, night ? "#191b37" : "#51735a", 48);
        const x = W * 0.7;
        path("#e58a36", x - 65, 301, x - 18, 225, x + 45, 225, x + 93, 301);
        path("#ffda78", x - 65, 301, x - 18, 225, x + 28, 301);
        path("#452742", x - 51, 300, x - 18, 240, x - 26, 300);
        glow(x, 282, 70, "#ffb83388");
        for (let a of [0.82, 0.88, 0.95]) fir(W * a, 292, 105 + r() * 66, pine);
      } else {
        for (let i = 0; i < (pond ? 72 : 14); i++) {
          let x = W * r(),
            y = 248 + r() * 116,
            s = (y - 200) / 100;
          dot(x, y, 27 * s, night ? "#145365" : "#378c72", 7 * s, -0.1);
          if (i % 3 === 0) {
            glow(x, y, 36 * s, "#ffc69699");
            for (let j = -3; j <= 3; j++)
              dot(
                x + j * 4 * s,
                y - 6 * s,
                4 * s,
                j % 2 ? "#ffb3bd" : "#fff0cc",
                11 * s,
                j * 0.42,
              );
            dot(x, y - 5 * s, 5 * s, "#ffbc57", 3 * s);
          }
        }
        if (!pond)
          for (let i = 0; i < 13; i++) {
            const x = r() * W,
              y = 117 + r() * 118;
            glow(x, y, 35, "#ffbf7388");
            box(
              x - 6,
              y - 9,
              12,
              18,
              grad(y - 10, y + 10, "#ef7952", "#fff1a2"),
            );
            dot(x, y + 9, 6, "#d35238", 1);
          }
      }
      if (winter || camp) {
        for (let side of [0, 1])
          for (let i = 0; i < 7; i++)
            fir(
              W * side + (side ? -1 : 1) * i * 18,
              367,
              208 - i * 19 + r() * 45,
              pine,
              winter,
            );
      }
      const bulbs: number[][] = [];
      if (winter) {
        const wire = (x: number) =>
          W < 720
            ? 3 + 12 * Math.sin((x / W) * Math.PI)
            : 4 +
              12 * Math.sin((x / W) * Math.PI) +
              95 *
                Math.pow(
                  Math.max(0, Math.sin(((x / W - 0.36) * Math.PI) / 0.64)),
                  2,
                );
        c.beginPath();
        for (let x = 0; x <= W; x += 1) c.lineTo(x, wire(x));
        c.strokeStyle = night ? "#0e213a" : "#1328458a";
        c.lineWidth = 1.4;
        c.stroke();
        for (let x = 10; x < W; x += 46) {
          const y = wire(x);
          box(x, y, 1.4, 10, "#153549");
          box(x - 2, y + 8, 5, 5, "#383555");
          bulbs.push([x, y + 17]);
        }
      }
      box(
        0,
        0,
        W,
        H,
        (() => {
          const g = c.createLinearGradient(0, 0, W * 0.59, 0);
          g.addColorStop(0, "#111833cd");
          g.addColorStop(0.62, "#161d3955");
          g.addColorStop(1, "#12172f00");
          return g;
        })(),
      );
      c = ctx;
      scale();
      const particles = Array.from({ length: Math.floor(96 * S) + 32 }, () => [
        r() * W,
        r() * H,
        0.2 + r(),
        r() * tau,
      ]);
      let prev = -50;
      function tick(t: number) {
        if (!stop && visible) frame = requestAnimationFrame(tick);
        if (t - prev < 33) return;
        prev = t;
        c.drawImage(base, 0, 0, W, H);
        if (effect === "Aurora") {
          c.save();
          c.globalCompositeOperation = "screen";
          for (let band = 0; band < 2; band++) {
            for (let i = 0; i < 146; i++) {
              const x = (i / 145) * W,
                phase = t * 0.00036 + band * 2 + i * 0.064;
              const bottom =
                84 +
                24 * Math.sin(phase) +
                18 * Math.cos(i * 0.112 - t * 0.00017);
              const gradient = grad(
                bottom - 78,
                bottom,
                "#594eff00",
                band ? "#78ffe31d" : "#9c97ff22",
                band ? "#6affde48" : "#4baaff35",
                "#43dfff00",
              );
              box(x, bottom - 78, W / 145 + 0.1, 78, gradient);
            }
          }
          c.restore();
        }
        for (const [x, y, k] of chimneys) {
          for (let i = 0; i < 6; i++) {
            const u = (t / 4800 + i / 6 + x * 0.001) % 1;
            c.globalAlpha = (1 - u) * 0.63;
            glow(
              x + u * 27 + Math.sin(u * 8) * 6,
              y - 48 * u * k,
              6 + 19 * u,
              "#fff3dc6a",
            );
          }
        }
        c.globalAlpha = 1;
        if (!winter)
          for (let i = 0; i < 24; i++) {
            const u = t * 0.001 + i,
              x = mx + Math.sin(i * 34) * 86 + Math.sin(u) * 7;
            box(x, 231 + i * 1.6, 9 + Math.sin(u) * 7, 0.9, "#fff7df70");
          }
        for (const [x, y, k, a] of particles) {
          if (effect === "Rain") {
            const yy = (y + t * 0.38 * k) % H,
              xx = (x + W - ((t * 0.061 * k) % W)) % W;
            c.beginPath();
            c.moveTo(xx, yy);
            c.lineTo(xx - 2 * k, yy + 12 * k);
            c.strokeStyle = "#e8faff77";
            c.lineWidth = 0.85;
            c.stroke();
            if (yy > 325) dot(xx, yy, 4 * k, "#e4faff80", 0.8);
            continue;
          }
          if (effect === "Clear" || effect === "Aurora") continue;
          const u = t * 0.001 * k + a,
            X = (x + Math.sin(u) * 11 + W) % W,
            Y =
              effect === "Snow" ? (y + t * 0.026 * k) % H : y + Math.cos(u) * 7;
          if (effect !== "Snow" && y < 170) {
            const b = 1.8 + Math.sin(u) * 1.3;
            glow(X, Y, b * 4, "#ffe9c488");
            box(X - 0.45, Y - b, 0.9, b * 2, "white");
            box(X - b, Y - 0.45, b * 2, 0.9, "white");
          } else {
            if (effect !== "Snow") glow(X, Y, 8 * k, "#ffdf7799");
            dot(X, Y, 1.65 * k, effect === "Snow" ? "#f4fbffbf" : "#fff5ac");
          }
        }
        if (camp) {
          const x = W * 0.578;
          glow(x, 292, 55 + 5 * Math.sin(t * 0.01), "#ffa232bb");
          for (let i = -3; i <= 3; i++)
            dot(
              x + i * 3,
              297,
              4,
              "#ff9d41",
              12 + 6 * Math.sin(t * 0.01 + i),
              i * 0.14,
            );
          dot(x, 300, 6, "#fff296", 9);
        }
        bulbs.forEach(([x, y], i) => {
          const a = ["#ffdc87", "#ffbbb4", "#95e3ff", "#fdf5cc"][i % 4];
          if (!night && !dusk) {
            dot(x, y, 3.5, a, 5);
            return;
          }
          glow(x, y, 25 + 5 * Math.sin(i + t * 0.002), a + "bb");
          glow(x, y, 11, a);
          dot(x, y, 4.3, a, 6);
          dot(x, y, 2.6, "#fffce2", 4);
        });
      }
      tick(0);
    }
    const observer = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) draw();
      else cancelAnimationFrame(frame);
    });
    observer.observe(canvas);
    const resize = new ResizeObserver(draw);
    resize.observe(canvas);
    media.addEventListener("change", draw);
    if (!small && !still && !media.matches)
      anim = gsap.fromTo(
        canvas,
        { opacity: 0.72 },
        { opacity: 1, duration: 0.45, ease: "power2.out" },
      );
    return () => {
      anim?.kill();
      canvas.style.opacity = "1";
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      media.removeEventListener("change", draw);
    };
  }, [view, sky, still, small, atmosphere]);
  return <canvas className="panorama" aria-hidden ref={ref} />;
}
