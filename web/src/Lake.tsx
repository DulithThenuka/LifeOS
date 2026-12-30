import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { gsap } from "gsap";
import { Ambience } from "./Ambience";
import { renderLake } from "./LakeArt";
import {
  seasons,
  hours,
  lakeLight,
  forestCount,
  type Season,
  type Light,
} from "./lakeLogic";
import type { Habit, Day } from "./planner";
import "./lake.css";

type Props = {
  sky: string;
  reduce?: boolean;
  date: string;
  day: Day;
  habits: Habit[];
  future: boolean;
  adjust: (id: number, target: number, delta: number) => void;
};
export function Lake(props: Props) {
  const [open, set] = useState(false);
  return (
    <>
      <button
        className="lakeOpen"
        onClick={() => set(true)}
        aria-label="Explore the lake"
        title="Explore the lake"
      >
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
        >
          <path d="M2 18 9 6l4 7 3-5 6 10ZM3 21h18" />
          <circle cx="18" cy="4" r="2" />
        </svg>
        <span>Explore</span>
      </button>
      {open &&
        createPortal(
          <World {...props} exit={() => set(false)} />,
          document.body,
        )}
    </>
  );
}
function World({
  sky,
  reduce,
  date,
  day,
  habits,
  future,
  adjust,
  exit,
}: Props & { exit: () => void }) {
  const modal = useRef<HTMLDialogElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const [season, setSeason] = useState<Season>("Autumn"),
    [light, setLight] = useState<Light>(lakeLight(sky)),
    [weather, setWeather] = useState("Natural"),
    [quality, setQuality] = useState("Auto"),
    [lit, setLit] = useState(true),
    [panel, show] = useState(""),
    [still, pause] = useState(!!reduce),
    [clean, hide] = useState(false),
    [full, expand] = useState(false);
  const trees = forestCount(
    habits.map((h) => day.values[h.id] || 0),
    habits.map((h) => h.target),
  );
  useEffect(() => {
    const priorFull = document.fullscreenElement;
    const el = modal.current!,
      body = document.body,
      old = body.style.overflow;
    el.showModal();
    body.style.overflow = "hidden";
    const changed = () =>
      expand(document.fullscreenElement === document.documentElement);
    document.addEventListener("fullscreenchange", changed);
    return () => {
      document.removeEventListener("fullscreenchange", changed);
      if (!priorFull && document.fullscreenElement === document.documentElement)
        void document.exitFullscreen().catch(() => {});
      el.close();
      body.style.overflow = old;
    };
  }, []);
  useEffect(() => {
    const el = canvas.current!,
      media = matchMedia("(prefers-reduced-motion: reduce)");
    let stop = () => {};
    function start() {
      stop();
      if (!document.hidden)
        stop = renderLake(
          el,
          season,
          light,
          weather,
          quality,
          lit,
          trees,
          still || media.matches,
        );
    }
    const observer = new ResizeObserver(start);
    observer.observe(el);
    document.addEventListener("visibilitychange", start);
    media.addEventListener("change", start);
    const anim =
      still || media.matches
        ? null
        : gsap.fromTo(
            el,
            { opacity: 0.55 },
            { opacity: 1, duration: 0.65, ease: "power2.out" },
          );
    return () => {
      anim?.kill();
      el.style.opacity = "1";
      observer.disconnect();
      stop();
      document.removeEventListener("visibilitychange", start);
      media.removeEventListener("change", start);
    };
  }, [season, light, weather, quality, lit, trees, still]);
  return (
    <dialog
      ref={modal}
      aria-label="Stillwater Lake"
      className="lake"
      onCancel={(e) => {
        e.preventDefault();
        if (panel) show("");
        else exit();
      }}
    >
      <canvas ref={canvas} aria-hidden />
      <button
        className="cabin"
        onClick={() => setLit(!lit)}
        aria-pressed={lit}
        aria-label="Cabin lights"
        title="Switch cabin lights"
      >
        <i />
      </button>
      <header hidden={clean}>
        <div>
          <small>LIFE OS　 /　 RETREAT</small>
          <h2>Stillwater Lake</h2>
          <span>
            {season} · {light} · {trees} of {habits.length} habits complete
          </span>
        </div>
        <div className="lakeActions">
          {document.fullscreenEnabled && (
            <button
              aria-label={full ? "Windowed view" : "Full screen"}
              onClick={() => {
                if (full) void document.exitFullscreen();
                else
                  void document.documentElement
                    .requestFullscreen()
                    .catch(() => {});
              }}
            >
              ⛶
            </button>
          )}
          <button onClick={exit} aria-label="Leave lake">
            ✕
          </button>
        </div>
      </header>
      <footer>
        {panel && panel !== "Sound" && (
          <section>
            <div className="lakeLine">
              <h3>{panel === "Grove" ? "Habit grove" : panel}</h3>
              <button aria-label="Close panel" onClick={() => show("")}>
                ✕
              </button>
            </div>
            {panel === "Grove" ? (
              <>
                <p>
                  {date} · Each completed habit grows a tree by the cabin.{" "}
                  {future
                    ? "Future days are read-only."
                    : "Changes also appear in Daily habits."}
                </p>
                {habits.map((h) => {
                  const v = day.values[h.id] || 0;
                  return (
                    <div className="lakeLine lakeHabit" key={h.id}>
                      <div>
                        {h.name}
                        <small>
                          {v} / {h.target} {h.unit}
                        </small>
                      </div>
                      <button
                        disabled={future || v >= h.target}
                        aria-label={"Increase " + h.name}
                        onClick={() => adjust(h.id, h.target, h.step)}
                      >
                        {v >= h.target ? "Done" : "+" + h.step}
                      </button>
                    </div>
                  );
                })}
              </>
            ) : (
              <>
                <small>Time of day</small>
                <div>
                  {hours.map((v) => (
                    <button
                      key={v}
                      aria-pressed={light === v}
                      onClick={() => setLight(v)}
                    >
                      {v}
                    </button>
                  ))}
                </div>
                <small>Season</small>
                <div>
                  {seasons.map((v) => (
                    <button
                      key={v}
                      aria-pressed={season === v}
                      onClick={() => setSeason(v)}
                    >
                      {v}
                    </button>
                  ))}
                </div>
                <small>Weather</small>
                <div>
                  {["Natural", "Clear", "Rain", "Snow"].map((v) => (
                    <button
                      key={v}
                      aria-pressed={weather === v}
                      onClick={() => setWeather(v)}
                    >
                      {v}
                    </button>
                  ))}
                </div>
                <small>Graphics</small>
                <div>
                  {["Auto", "Eco", "High"].map((v) => (
                    <button
                      key={v}
                      aria-pressed={quality === v}
                      onClick={() => setQuality(v)}
                    >
                      {v}
                    </button>
                  ))}
                  <button aria-pressed={still} onClick={() => pause(!still)}>
                    Still
                  </button>
                </div>
                <p>
                  Tap the cabin to switch its lights. Scene settings last until
                  you leave.
                </p>
              </>
            )}
          </section>
        )}
        <section hidden={panel !== "Sound"}>
          <div className="lakeLine">
            <h3>Soundscape</h3>
            <button aria-label="Close sound" onClick={() => show("")}>
              ✕
            </button>
          </div>
          <Ambience />
        </section>
        <nav aria-label="Lake controls">
          {!clean &&
            ["Scene", "Grove", "Sound"].map((v) => (
              <button
                key={v}
                aria-pressed={v === panel}
                onClick={() => show(panel === v ? "" : v)}
              >
                {v}
              </button>
            ))}
          <button
            onClick={() => {
              hide(!clean);
              show("");
            }}
          >
            {clean ? "Show controls" : "Hide"}
          </button>
        </nav>
      </footer>
    </dialog>
  );
}
