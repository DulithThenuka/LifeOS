import { useEffect, useRef, useState, type FormEvent } from "react";
import { mins, stamp } from "./planner";
import {
  lengthOfSleep,
  duration,
  type WellnessLog,
  type Body,
} from "./wellbeing";
export type Editor = {
  kind: "Sleep" | "Body" | "Meal" | "Workout" | "Practice";
  id?: string;
};
const fields = ["weight", "waist", "chest", "hips"] as const;
export function WellnessEdit({
  editor,
  log,
  save,
  close,
}: {
  editor: Editor;
  log: WellnessLog;
  save: (w: WellnessLog) => void;
  close: () => void;
}) {
  const { kind, id } = editor;
  const modal = useRef<HTMLDialogElement>(null);
  const [err, error] = useState(""),
    [bed, bedtime] = useState(stamp(log.sleep?.bed ?? 1380)),
    [wake, wakeup] = useState(stamp(log.sleep?.wake ?? 420));
  useEffect(() => {
    modal.current?.showModal();
  }, []);
  const meal = log.meals.find((t) => t.id === id),
    work = log.workouts.find((t) => t.id === id),
    practice = log.sessions.find((t) => t.id === id);
  const old = meal ?? work ?? practice;
  const exists =
    old ||
    (kind === "Sleep" ? log.sleep : kind === "Body" ? log.body : undefined);
  function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const get = (k: string) => String(data.get(k) ?? "").trim();
    const remove =
      (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ===
      "delete";
    if (remove && !confirm("Remove this entry and update your daily totals?"))
      return;
    const next = { ...log };
    if (kind === "Sleep") {
      const sleep = {
        bed: mins(bed)!,
        wake: mins(wake)!,
        quality: +get("quality"),
      };
      if (!remove && !lengthOfSleep(sleep))
        return error("Choose different bed and wake times.");
      next.sleep = remove ? undefined : sleep;
    } else if (kind === "Body") {
      const body: Body = {};
      for (const key of fields) if (get(key)) body[key] = +get(key);
      if (!remove && !Object.keys(body).length)
        return error("Enter at least one measurement.");
      next.body = remove ? undefined : body;
    } else {
      const name = get("name"),
        minutes = +get("minutes"),
        key = id ?? crypto.randomUUID();
      if (!remove && !name) return error("Enter a name.");
      if (kind === "Meal") {
        next.meals = log.meals.filter((x) => x.id !== id);
        if (!remove)
          next.meals.push({
            name,
            id: key,
            kind: get("kind"),
            kcal: get("kcal") ? +get("kcal") : undefined,
            protein: get("protein") ? +get("protein") : undefined,
          });
      } else if (kind === "Workout") {
        next.workouts = log.workouts.filter((x) => x.id !== id);
        if (!remove)
          next.workouts.push({ name, id: key, minutes, effort: get("effort") });
      } else {
        next.sessions = log.sessions.filter((x) => x.id !== id);
        if (!remove) next.sessions.push({ name, id: key, minutes });
      }
    }
    save(next);
  }
  return (
    <dialog className="wellEdit" ref={modal} onCancel={close} aria-label={kind}>
      <div className="row">
        <h2>
          {kind === "Body"
            ? "Measurements"
            : kind === "Practice"
              ? "Mindfulness"
              : kind}
        </h2>
        <button aria-label="Close editor" onClick={close}>
          ×
        </button>
      </div>
      <form onSubmit={send}>
        {kind === "Sleep" ? (
          <>
            <p>Record the night ending on the selected date.</p>
            <div className="wellPair">
              <label>
                Bedtime
                <input
                  type="time"
                  required
                  value={bed}
                  onChange={(e) => bedtime(e.target.value)}
                />
              </label>
              <label>
                Wake time
                <input
                  type="time"
                  required
                  value={wake}
                  onChange={(e) => wakeup(e.target.value)}
                />
              </label>
            </div>
            <label>
              Sleep quality
              <select name="quality" defaultValue={log.sleep?.quality ?? 3}>
                {["Very poor", "Poor", "Fair", "Good", "Excellent"].map(
                  (l, i) => (
                    <option value={i + 1} key={l}>
                      {i + 1} · {l}
                    </option>
                  ),
                )}
              </select>
            </label>
            {bed && wake && (
              <p>
                Time between logs ·{" "}
                {duration(
                  lengthOfSleep({
                    bed: mins(bed)!,
                    wake: mins(wake)!,
                    quality: 3,
                  }),
                )}
              </p>
            )}
          </>
        ) : kind === "Body" ? (
          <div className="wellPair">
            {fields.map((key) => (
              <label key={key}>
                {key[0].toUpperCase() + key.slice(1)} (
                {key === "weight" ? "kg" : "cm"})
                <input
                  type="number"
                  step=".01"
                  min=".01"
                  max="1000"
                  name={key}
                  defaultValue={log.body?.[key]}
                />
              </label>
            ))}
          </div>
        ) : (
          <>
            <label>
              Name
              <input
                name="name"
                maxLength={80}
                required
                defaultValue={old?.name}
                placeholder={
                  kind === "Meal"
                    ? "Rice and curry"
                    : kind === "Workout"
                      ? "Evening walk"
                      : "Quiet reflection"
                }
              />
            </label>
            {kind === "Meal" ? (
              <>
                <label>
                  Meal type
                  <select name="kind" defaultValue={meal?.kind}>
                    {["Breakfast", "Lunch", "Dinner", "Snack"].map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </label>
                <div className="wellPair">
                  <label>
                    Energy (kcal)
                    <input
                      type="number"
                      name="kcal"
                      defaultValue={meal?.kcal}
                      min="0"
                      max="50000"
                      placeholder="Optional"
                    />
                  </label>
                  <label>
                    Protein (g)
                    <input
                      type="number"
                      name="protein"
                      defaultValue={meal?.protein}
                      min="0"
                      max="5000"
                      placeholder="Optional"
                    />
                  </label>
                </div>
              </>
            ) : (
              <>
                <label>
                  Minutes
                  <input
                    type="number"
                    name="minutes"
                    required
                    min="1"
                    max="1440"
                    defaultValue={
                      work?.minutes ??
                      practice?.minutes ??
                      (kind === "Workout" ? 30 : 5)
                    }
                  />
                </label>
                {kind === "Workout" && (
                  <label>
                    Effort
                    <select
                      name="effort"
                      defaultValue={work?.effort ?? "Moderate"}
                    >
                      {["Light", "Moderate", "Hard"].map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                    </select>
                  </label>
                )}
                <p>
                  These minutes count toward your{" "}
                  {kind === "Workout" ? "Movement" : "Mindfulness"} habit. Only
                  add sessions you haven’t already counted.
                </p>
              </>
            )}
          </>
        )}
        {err && <p role="alert">{err}</p>}
        <div className="row">
          <button className="primary">Save entry</button>
          {exists && (
            <button className="danger" formNoValidate value="delete">
              Delete entry
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}
