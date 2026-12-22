import { useEffect, useState, type FormEvent } from "react";
import { scene } from "./scene";
import { Icon, Popup } from "./Shell";
import type { Workspace } from "./planner";
import type { Preferences } from "./shellLogic";

const [entry, token] = location.hash.slice(1).split("=");
export const route = [
  "verify",
  "reset",
  "link",
  "google",
  "google-failed",
].includes(entry)
  ? entry
  : "";
if (route) history.replaceState(null, "", "/");
function reload() {
  localStorage.setItem("lifeos.auth", String(Date.now()));
  location.replace("/");
}
async function request(path: string, body?: object, owner = "") {
  const r = await fetch("/api/" + path, {
    cache: "no-store",
    method: body ? "POST" : "GET",
    headers: {
      "X-LifeOS": "3",
      "X-Workspace": owner,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok)
    throw Object.assign(
      new Error(
        data.error ||
          (r.status === 429
            ? "Wait a minute before trying again."
            : "Check your credentials or reload."),
      ),
      { otp: data.otp },
    );
  return data;
}
function password(label: string, name: string, auto = "new-password") {
  return <PasswordField label={label} name={name} auto={auto} />;
}
function PasswordField({
  label,
  name,
  auto,
}: {
  label: string;
  name: string;
  auto: string;
}) {
  const [visible, toggle] = useState(false);
  const [draft, setDraft] = useState("");
  const [score, setScore] = useState<number | null>(null);
  const creating = auto === "new-password" && name !== "confirm";
  useEffect(() => {
    let live = true;
    setScore(null);
    if (!creating || draft.length < 12) return;
    const id = setTimeout(() => {
      void import("./passwordScore")
        .then(({ estimate }) => {
          if (live) setScore(estimate(draft));
        })
        .catch(() => {
          /* Length guidance remains available offline. */
        });
    }, 180);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [draft, creating]);
  return (
    <div className="idPass">
      <label>
        {label}
        <input
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={auto}
          required
          minLength={12}
          maxLength={128}
          onChange={
            creating ? (e) => setDraft(e.currentTarget.value) : undefined
          }
        />
      </label>
      <button
        type="button"
        className="idReveal"
        aria-label={
          (visible ? "Hide " : "Show ") +
          (name === "confirm"
            ? "password confirmation"
            : label === "Current password"
              ? "existing password"
              : label.toLowerCase())
        }
        onClick={() => toggle(!visible)}
      >
        {visible ? "Hide" : "Show"}
      </button>
      {creating && (
        <div className="idMeter" role="status">
          <div aria-hidden="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <i key={i} data-on={score !== null && i <= score} />
            ))}
          </div>
          {draft.length < 12
            ? draft
              ? 12 - draft.length + " more characters required"
              : "Use 12–128 characters. Try a unique passphrase."
            : score === null
              ? "Length requirement met"
              : "Estimated strength · " +
                ["Very weak", "Weak", "Fair", "Good", "Strong"][score]}
        </div>
      )}
    </div>
  );
}
const factor = (optional = false, recover = true) => (
  <label>
    {recover ? "Authenticator or recovery code" : "Authenticator code"}
    {optional ? " (if enabled)" : ""}
    <input
      autoComplete="one-time-code"
      name="otp"
      maxLength={32}
      required={!optional}
      placeholder={recover ? "6 digits or single-use backup" : "6 digits"}
    />
    {recover && (
      <small>
        Using the backup code turns off two-factor sign-in and closes existing
        sessions. Set up your authenticator again in Security.
      </small>
    )}
  </label>
);
const modes: Record<string, string> = {
  login: "Welcome back",
  register: "Create your account",
  google: "Finish Google sign-in",
  forgot: "Recover your account",
  reset: "Set a new password",
  verify: "Verify email address",
};
export function Account() {
  const [mode, set] = useState(Object.hasOwn(modes, route) ? route : "login"),
    [info, read] = useState({
      invite: false,
      legacy: false,
      google: false,
      mail: false,
    }),
    [msg, say] = useState(
      route === "google-failed"
        ? "Google sign-in was cancelled or failed."
        : "",
    ),
    [busy, wait] = useState(false),
    [otp, need] = useState(false),
    [claim, copy] = useState(false);
  useEffect(() => {
    request("setup")
      .then(read)
      .catch(() => say("Check the Life OS server."));
  }, []);
  const register = mode === "register",
    login = mode === "login",
    google = mode === "google";
  function switchTo(m: string) {
    set(m);
    say("");
    need(false);
    copy(false);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const x = Object.fromEntries(f);
    if ((register || mode === "reset") && x.password !== x.confirm)
      return say("Passwords do not match.");
    wait(true);
    say("");
    try {
      if (register || login || google) {
        await request(google ? "google/finish" : "auth/" + mode, {
          ...x,
          remember: f.has("remember"),
        });
        reload();
      } else {
        await request("recovery/" + mode, {
          ...x,
          newPassword: x.password,
          token,
        });
        if (mode === "verify") {
          switchTo("verified");
          return;
        }
        switchTo("login");
        say(
          mode === "forgot"
            ? "If the address is verified, a link will arrive shortly."
            : "Password updated. Sign in again with your username or verified email.",
        );
      }
    } catch (ex) {
      if ((ex as { otp?: boolean }).otp) need(true);
      say((ex as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <main className="idEntry">
      <section>
        <div className="idLandscape">
          <div dangerouslySetInnerHTML={{ __html: scene(3, "Dusk") }} />
          <strong>
            <img src="/life192.png" alt="" />
            Life OS
          </strong>
          <h1>
            Your day,
            <br />
            in bloom.
          </h1>
          <p>Make space for the things that matter.</p>
        </div>
        {mode === "verified" ? (
          <div className="idVerified" role="status">
            <span aria-hidden="true">✓</span>
            <div className="idKicker">Account security</div>
            <h2>Email verified</h2>
            <p>
              You can now use your email or username to sign in. Your verified
              address also works for password recovery.
            </p>
            <button className="primary wide" onClick={reload}>
              Continue to Life OS
            </button>
          </div>
        ) : (
          <form onSubmit={submit} key={mode}>
            <div className="idKicker">
              <Icon k="Security" size={17} /> Personal workspace
            </div>
            <h2>{modes[mode]}</h2>
            <p>
              {register
                ? "Use 3–32 letters, digits, dots, underscores or hyphens for your username."
                : login
                  ? "Sign in to your garden, plans and notes."
                  : mode === "forgot"
                    ? "Use your verified recovery email."
                    : mode === "verify"
                      ? "Confirm this request only if you added this email to your Life OS account."
                      : "Continue to your personal workspace."}
            </p>
            {(login || register) && (
              <label>
                {login ? "Username or verified email" : "Username"}
                <input
                  required
                  autoComplete="username"
                  name="username"
                  minLength={3}
                  maxLength={login ? 254 : 32}
                  autoCapitalize="none"
                  spellCheck={false}
                />
              </label>
            )}
            {mode === "forgot" && (
              <label>
                Recovery email
                <input type="email" name="email" required />
              </label>
            )}
            {(login || register || mode === "reset") &&
              password(
                mode === "reset" ? "New password" : "Password",
                "password",
                login ? "current-password" : "new-password",
              )}
            {(register || mode === "reset") && (
              <>{password("Confirm password", "confirm")}</>
            )}
            {register && info.invite && (
              <label>
                Private registration code
                <input
                  name="code"
                  required
                  type="password"
                  autoComplete="off"
                />
              </label>
            )}
            {register && info.legacy && (
              <>
                <label className="osCheck">
                  <input
                    type="checkbox"
                    checked={claim}
                    onChange={(e) => copy(e.target.checked)}
                  />
                  Copy my Phase 02 planner
                </label>
                {claim && (
                  <label>
                    Import code
                    <input name="code" required />
                  </label>
                )}
              </>
            )}
            {(otp || mode === "reset") && factor(mode === "reset")}
            {(login || google) && (
              <div className="row">
                <label className="osCheck">
                  <input type="checkbox" name="remember" />
                  Remember me
                </label>
                {login && (
                  <button
                    className="link"
                    type="button"
                    onClick={() => switchTo("forgot")}
                  >
                    Forgot password?
                  </button>
                )}
              </div>
            )}
            {mode === "forgot" && !info.mail && (
              <p>
                Recovery email is unavailable until the server has mail
                configured.
              </p>
            )}
            {msg && <p role="alert">{msg}</p>}
            <button
              className="primary wide"
              disabled={busy || (mode === "forgot" && !info.mail)}
            >
              {busy
                ? "Working…"
                : login
                  ? "Sign in"
                  : register
                    ? "Create account"
                    : google
                      ? "Continue"
                      : mode === "forgot"
                        ? "Send reset link"
                        : modes[mode]}
            </button>
            {login && info.google && (
              <a className="idGoogle" href="/api/google/start">
                Continue with Google
              </a>
            )}
            <button
              className="link wide"
              type="button"
              onClick={() => switchTo(login ? "register" : "login")}
            >
              {login
                ? "New here? Create account"
                : register
                  ? "Already registered? Sign in"
                  : "Back to sign in"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}

type Personal = NonNullable<Preferences["personal"]>;
type Info = {
  mail: boolean;
  google: boolean;
  account: {
    email: string | null;
    pending: string | null;
    hours: number;
    linked: boolean;
    mfa: boolean;
    sessions: {
      id: string;
      device: string;
      start: string;
      expires: string;
      current: boolean;
    }[];
    events: {
      happened: string;
      event: string;
      device: string;
      warning: boolean;
      seen: boolean;
    }[];
  };
};
export function Watch({
  owner,
  page,
  go,
}: {
  owner: string;
  page: string;
  go: (p: string) => void;
}) {
  const [count, show] = useState(0);
  useEffect(() => {
    let alive = true;
    async function refresh() {
      try {
        const r = await fetch("/api/security", {
          cache: "no-store",
          headers: { "X-Workspace": owner },
        });
        if (!alive) return;
        if (r.status === 401 || r.status === 409) {
          location.reload();
          return;
        }
        if (r.ok) {
          const data: Info = await r.json();
          if (alive)
            show(
              data.account.events.filter((e) => e.warning && !e.seen).length,
            );
        }
      } catch {}
    }
    void refresh();
    const h = setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    return () => {
      alive = false;
      clearInterval(h);
      window.removeEventListener("focus", refresh);
    };
  }, [owner, page]);
  return count && page !== "Security" ? (
    <button className="idAlert" onClick={() => go("Security")}>
      <Icon k="Security" />
      Review {count} security alert{count > 1 ? "s" : ""} →
    </button>
  ) : null;
}

const labels: Record<string, string> = {
  email: "Verify recovery email",
  resend: "Resend verification email",
  password: "Change password",
  hours: "Session duration",
  begin: "Set up authenticator",
  enable: "Confirm authenticator",
  disable: "Disable two-factor sign-in",
  link: "Confirm Google link",
  unlink: "Unlink Google",
  delete: "Delete account",
};
function device(ua: string) {
  const os = [
    "Android",
    "iPhone",
    "iPad",
    "Windows",
    "Macintosh",
    "Linux",
  ].find((n) => ua.includes(n));
  const browser = ["Edg", "Firefox", "Chrome", "Safari"].find((n) =>
    ua.includes(n),
  );
  return (
    [browser === "Edg" ? "Edge" : browser, os].filter(Boolean).join(" · ") ||
    ua ||
    "Unknown browser"
  );
}
export function Security({
  owner,
  username,
  profile,
  status,
}: {
  owner: string;
  username: string;
  profile?: Personal;
  status: string;
}) {
  const [data, set] = useState<Info>(),
    [action, open] = useState(route === "link" ? "link" : ""),
    [message, say] = useState(""),
    [secret, key] = useState(""),
    [backup, save] = useState(""),
    [busy, wait] = useState(false),
    [failure, fail] = useState("");
  const load = () =>
    request("security", undefined, owner)
      .then(set)
      .catch((e) => say(e.message));
  useEffect(() => {
    void load();
  }, [owner]);
  if (!data) return <article>{message || "Loading security center…"}</article>;
  const a = data.account;
  const alerts = a.events.filter((e) => e.warning && !e.seen);
  function when(s: string) {
    try {
      return new Date(s).toLocaleString(profile?.region || "en-GB", {
        timeZone: profile?.zone || undefined,
        dateStyle: "medium",
        timeStyle: "short",
      });
    } catch {
      return new Date(s).toLocaleString();
    }
  }
  function edit(k: string) {
    open(k);
    fail("");
    key("");
    say("");
  }
  async function run(k: string, body: Record<string, unknown> = {}) {
    wait(true);
    fail("");
    say("");
    try {
      const response = await request("security/" + k, body, owner);
      if (response.signOut || k === "all" || k === "delete") {
        reload();
        return;
      }
      if (response.secret) {
        key(response.secret);
        open("enable");
        return;
      }
      if (response.recovery) save(response.recovery);
      edit("");
      say(
        k === "email" || k === "resend"
          ? "Check your inbox for a verification link. It expires in 20 minutes."
          : "Security settings updated.",
      );
      await load();
    } catch (e) {
      (action ? fail : say)((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const button = (k: string, label = labels[k]) => (
    <button className="soft" disabled={busy} onClick={() => edit(k)}>
      {label}
    </button>
  );
  return (
    <div className="idSecurity">
      <div className="idBanner">
        <Icon k="Security" size={44} />
        <div>
          <small>SIGNED IN AS {username}</small>
          <h2>
            {a.mfa ? "Two-factor sign-in is on" : "Strengthen your sign-in"}
          </h2>
          <p>
            {a.sessions.length} active session
            {a.sessions.length === 1 ? "" : "s"} ·{" "}
            {a.email ? "Email verified" : "No verified email"}
          </p>
        </div>
        <button className="soft" onClick={() => void load()}>
          Refresh
        </button>
      </div>
      {message && <p role="status">{message}</p>}
      {!!alerts.length && (
        <article className="idWarning">
          <h2>Review recent activity</h2>
          {alerts.map((e, i) => (
            <p key={i}>
              {e.event} · {device(e.device)} · {when(e.happened)}
            </p>
          ))}
          <button onClick={() => run("seen")}>Mark reviewed</button>
        </article>
      )}
      <div className="idGrid">
        <article>
          <h2>Sign-in methods</h2>
          <p>Password · Local account</p>
          {button("password")}
          <p>Authenticator app · {a.mfa ? "Enabled" : "Off"}</p>
          {button(a.mfa ? "disable" : "begin")}
          <p>
            Google ·{" "}
            {a.linked
              ? "Linked"
              : data.google
                ? "Available"
                : "Requires HTTPS and Google credentials"}
          </p>
          {a.linked
            ? button("unlink")
            : data.google && (
                <a href="/api/google/start?link=true">Link Google account</a>
              )}
        </article>
        <article>
          <h2>Recovery & sessions</h2>
          <p>{a.email ?? "No recovery email"}</p>
          {data.mail && a.pending && (
            <div className="idPending">
              <strong>Waiting for verification</strong>
              <p>{a.pending}</p>
              {button("resend")}
            </div>
          )}
          {data.mail ? (
            button(
              "email",
              a.email || a.pending ? "Change email" : "Add recovery email",
            )
          ) : (
            <small>
              Configure server mail to enable verification and password reset.
            </small>
          )}
          <p>
            Remembered sessions last up to {a.hours} hours. Other sessions end
            within eight hours or when the browser session ends.
          </p>
          {button("hours", "Change session limit")}
        </article>
      </div>
      <article>
        <div className="row">
          <h2>Active devices</h2>
          <button
            className="soft"
            disabled={busy || status === "Saving…"}
            onClick={() =>
              confirm("Sign out all sessions, including this one?") &&
              run("all")
            }
          >
            Sign out everywhere
          </button>
        </div>
        {a.sessions.map((s) => (
          <div className="idItem" key={s.id}>
            <div>
              <b>{device(s.device)}</b>
              <small>
                Signed in {when(s.start)} · Expires {when(s.expires)}
              </small>
            </div>
            {s.current ? (
              <span>This device</span>
            ) : (
              <button
                className="soft"
                disabled={busy}
                onClick={() => run("revoke", { session: s.id })}
              >
                Revoke
              </button>
            )}
          </div>
        ))}
      </article>
      <article>
        <h2>Security activity</h2>
        <p>Latest 50 events. Browser descriptions are approximate.</p>
        {a.events.map((e, i) => (
          <div className="idItem" key={i}>
            <div>
              <b>{e.event}</b>
              <small>{device(e.device)}</small>
            </div>
            <small>{when(e.happened)}</small>
          </div>
        ))}
      </article>
      <article>
        <h2>Delete account</h2>
        <p>
          Back up your workspace and finance separately before deleting your
          account. Existing external backups will remain.
        </p>
        {button("delete")}
      </article>
      {backup && (
        <Popup
          title="Save your recovery code"
          close={() => {
            if (confirm("Saved this one-time code somewhere private?"))
              save("");
          }}
        >
          <p>
            Save this code offline. Using it once for sign-in or password reset
            disconnects your authenticator and signs out other devices. Set up a
            new authenticator after recovery.
          </p>
          <code>{backup}</code>
        </Popup>
      )}
      {action && (
        <Popup title={labels[action]} close={() => edit("")}>
          <form
            className="idForm"
            key={action}
            onSubmit={(e) => {
              e.preventDefault();
              const f = Object.fromEntries(new FormData(e.currentTarget));
              if (action === "password" && f.newPassword !== f.confirm)
                return fail("Passwords do not match.");
              if (
                action === "delete" &&
                !confirm(
                  "Permanently delete " + username + " and all active data?",
                )
              )
                return;
              void run(action, { ...f, hours: Number(f.hours || 0) });
            }}
          >
            {action === "enable" && (
              <>
                <p>
                  Enter this setup key in your authenticator app as a time-based
                  account within ten minutes.
                </p>
                <code>{secret}</code>
              </>
            )}
            {action === "hours" && (
              <label>
                Maximum hours
                <select name="hours" defaultValue={a.hours}>
                  {[1, 8, 24, 168, 720].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
            )}
            {action === "resend" && (
              <p>
                Send a new link to {a.pending}? Only the newest link will work.
                It expires in 20 minutes.
              </p>
            )}
            {action === "email" && (
              <label>
                Recovery email
                <input type="email" required name="email" />
              </label>
            )}
            {action === "delete" && (
              <label>
                Type DELETE to erase all account data
                <input required name="confirm" pattern="DELETE" />
              </label>
            )}
            {password("Current password", "password", "current-password")}
            {action === "password" && (
              <>
                {password("New password", "newPassword")}
                {password("Confirm new password", "confirm")}
              </>
            )}
            {(a.mfa || action === "enable") &&
              factor(false, action === "disable")}
            {["password", "disable", "unlink"].includes(action) && (
              <p>This signs out all devices.</p>
            )}
            {failure && <p role="alert">{failure}</p>}
            <button
              className="primary wide"
              disabled={busy || status === "Saving…"}
            >
              {labels[action]}
            </button>
          </form>
        </Popup>
      )}
    </div>
  );
}

const presets: Record<string, string[]> = {
  Study: ["Briefing", "Focus", "Notes", "Deadlines", "Agenda"],
  Career: ["Agenda", "Deadlines", "Briefing", "Schedule", "Focus"],
  Balance: ["Wellness", "Habits", "Briefing", "Garden", "Water"],
};
export function ProfileGuide({
  db,
  patch,
  compact = false,
}: {
  db: Workspace;
  patch: (v: Partial<Workspace>) => void;
  compact?: boolean;
  pref: (v: Partial<Preferences>) => void;
}) {
  const [step, show] = useState(0),
    [layout, choose] = useState("");
  const p = db.preferences ?? {};
  const [personal, change] = useState<Personal>(
    p.personal ?? {
      interests: "",
      lifestyle: "",
      academic: "",
      career: "",
      zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      region: "en-LK",
    },
  );
  const zones = Array.from(
    new Set([
      personal.zone,
      "UTC",
      "Asia/Colombo",
      ...((Intl as any).supportedValuesOf?.("timeZone") ?? []),
    ]),
  ) as string[];
  const score = Math.round(
    (100 *
      [db.name, ...Object.values(personal)].filter(
        (x) => typeof x === "string" && x.trim(),
      ).length) /
      7,
  );
  function field(k: keyof Personal, title: string, choices?: string[]) {
    const value = personal[k];
    return (
      <label>
        {title}
        {choices ? (
          <select
            value={value}
            onChange={(e) => change({ ...personal, [k]: e.target.value })}
          >
            {choices.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        ) : (
          <input
            maxLength={100}
            value={value}
            onChange={(e) => change({ ...personal, [k]: e.target.value })}
          />
        )}
      </label>
    );
  }
  function save() {
    patch({
      preferences: {
        ...p,
        personal,
        ...(layout ? { order: presets[layout], hidden: [] } : {}),
      },
    });
    show(0);
    choose("");
  }
  return (
    <div className="idGuide">
      <div>
        <b>
          {compact ? "Make Life OS yours" : "Personal profile"} · {score}%
        </b>
        <progress value={score} max={100} />
      </div>
      <button className="soft" onClick={() => show(1)}>
        {compact ? "Get started" : "Edit profile"}
      </button>
      {step > 0 && (
        <Popup
          title={
            ["", "Your routine", "Learning & work", "Your dashboard"][step]
          }
          close={() => show(0)}
        >
          <div className="idForm">
            <small>Step {step} of 3 · All fields are optional</small>
            {step === 1 && (
              <>
                {field("interests", "Interests")}
                {field("lifestyle", "Lifestyle and routines")}
              </>
            )}
            {step === 2 && (
              <>
                {field("academic", "Academic profile")}
                {field("career", "Career goals")}
              </>
            )}
            {step === 3 && (
              <>
                {field("zone", "Security activity time zone", zones)}
                {field("region", "Regional date format", [
                  "en-LK",
                  "si-LK",
                  "en-GB",
                  "en-US",
                  "en-IN",
                  "en-AU",
                  "en-SG",
                ])}
                <p>
                  Planner and focus sessions follow this device’s clock. Choose
                  a starting layout or keep your existing widgets.
                </p>
                <label>
                  Home layout
                  <select
                    value={layout}
                    onChange={(e) => choose(e.target.value)}
                  >
                    <option value="">Keep my layout</option>
                    {Object.keys(presets).map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </label>
              </>
            )}
            <div className="row">
              <button onClick={() => show(step - 1)}>
                {step === 1 ? "Later" : "Back"}
              </button>
              <button
                className="primary"
                onClick={() => (step === 3 ? save() : show(step + 1))}
              >
                {step === 3 ? "Save profile" : "Next"}
              </button>
            </div>
          </div>
        </Popup>
      )}
    </div>
  );
}
