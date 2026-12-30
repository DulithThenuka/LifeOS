import { useEffect, useRef, useState } from "react";
import type { Sky, Season } from "./gardenWorld";
import type { cinema } from "./cinema";
export function CinemaView({
  sky,
  season,
  xp,
  high,
  quiet,
  auto,
  failed,
}: {
  sky: Sky;
  season: Season;
  xp: number;
  high: boolean;
  quiet: boolean;
  auto: boolean;
  failed: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<ReturnType<typeof cinema> | null>(null);
  const [zoom, visit] = useState(false);
  const [ready, show] = useState(false);
  const fallback = useRef(failed);
  fallback.current = failed;
  useEffect(() => {
    let live = true;
    show(false);
    visit(false);
    const fail = () => {
      if (live) fallback.current();
    };
    import("./cinema")
      .then(({ cinema }) => {
        if (!live || !host.current) return;
        engine.current = cinema(
          host.current,
          sky,
          season,
          xp,
          high,
          quiet,
          auto,
          fail,
        );
        show(true);
      })
      .catch(fail);
    return () => {
      live = false;
      engine.current?.close();
      engine.current = null;
    };
  }, [sky, season, xp, high, quiet, auto]);
  return (
    <>
      <div className="cwStage" aria-hidden="true" ref={host} />
      {ready && (
        <button
          className="cwZoom"
          aria-pressed={zoom}
          onClick={() => {
            engine.current?.visit(!zoom);
            visit(!zoom);
          }}
        >
          {zoom ? "− Garden view" : "+ Glasshouse"}
        </button>
      )}
    </>
  );
}
