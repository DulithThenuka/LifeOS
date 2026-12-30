import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { paths } from "./icons";
import {
  groups,
  mobileTabs,
  morePages,
  search,
  notices,
  type Hit,
  type Preferences,
} from "./shellLogic";
import type { Workspace } from "./planner";
const icons: Record<string, string> = {
  ...paths,
  Security: "M12 2 3 6v6q0 6 9 10 9-4 9-10V6ZM8 12l3 3 5-6",
  Settings:
    "M3 6h3m4 0h11M3 17h11m4 0h3M10 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  menu: "M3 4h18v16H3zM9 4v16",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
  bell: "M5 10a7 7 0 1 1 14 0q0 5 2 7H3q2-2 2-7M10 20q2 2 4 0",
  more: "M5 5h4v4H5zM15 5h4v4h-4zM5 15h4v4H5zM15 15h4v4h-4z",
  down: "M6 9l6 6 6-6",
  drag: "M9 5h.1M15 5h.1M9 12h.1M15 12h.1M9 19h.1M15 19h.1",
};
export function Icon({ k, size = 19 }: { k: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={k === "drag" ? 3 : 1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
      aria-hidden
    >
      <path d={icons[k]} />
    </svg>
  );
}
export type Shared = {
  db: Workspace;
  today: string;
  owner: string;
  pref: (v: Partial<Preferences>) => void;
  jump: (h: Hit) => void;
};
export function Popup({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      className="osDialog"
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section>
        <div className="row">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <Icon k="x" />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  );
}
export function Portrait({ db }: { db: Workspace }) {
  const url = db.preferences?.photo;
  return (
    <span className="osAvatar">
      {typeof url === "string" && url.startsWith("data:image/jpeg;base64,") ? (
        <img src={url} alt="" />
      ) : (
        db.name[0]?.toUpperCase() || "Me"
      )}
    </span>
  );
}
export function Shell({
  db,
  today,
  pref,
  jump,
  page,
  create,
  account,
  theme,
  xp,
  stage,
  trophies,
}: Shared & {
  page: string;
  create: (name: string) => void;
  account: () => void;
  theme: () => void;
  xp: number;
  stage: string;
  trophies: () => void;
}) {
  const p = db.preferences ?? {};
  const [panel, show] = useState(""),
    [q, query] = useState(""),
    [sel, choose] = useState(0);
  const close = () => show("");
  const moreOpen = panel === "All workspaces";
  useEffect(() => {
    if (!moreOpen) return;
    const desktop = matchMedia("(min-width: 1081px)");
    const onResize = () => { if (desktop.matches) show(""); };
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    desktop.addEventListener("change", onResize);
    return () => {
      desktop.removeEventListener("change", onResize);
      document.body.style.overflow = old;
    };
  }, [moreOpen]);
  const alerts = useMemo(() => notices(db, today), [db, today]);
  const unseen = alerts.filter((x) => !p.read?.includes(x.key!));
  const navigate = (h: Hit) => {
    close();
    jump(h);
  };
  const palette = () => {
    query("");
    choose(0);
    show("Search Life OS");
  };
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (e.key === "Escape") close();
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        palette();
      }
    }
    function outside(e: PointerEvent) {
      if (!(e.target as Element).closest(".osPop")) close();
    }
    document.addEventListener("keydown", keys);
    if (["profile", "create"].includes(panel))
      document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", keys);
      document.removeEventListener("pointerdown", outside);
    };
  }, [panel]);
  const commands = ["Add task", "New note", "New habit", "Write in journal"];
  const items = useMemo(
    () =>
      panel === "Search Life OS"
        ? [
            ...commands
              .filter((k) => k.toLowerCase().includes(q.trim().toLowerCase()))
              .map((name) => ({ name, page: "Create" }) as Hit),
            ...search(db, q),
          ]
        : [],
    [panel, db, q],
  );
  function run(h: Hit) {
    close();
    if (h.page === "Create") create(h.name);
    else navigate(h);
  }
  const link = (name: string, short = false) => (
    <button
      key={name}
      title={name}
      aria-label={name}
      className={name === page ? "active" : ""}
      aria-current={name === page ? "page" : undefined}
      onClick={() => navigate({ name, page: name })}
    >
      <Icon k={name} />
      {!short && <span>{name === "Notes" ? "Second Brain" : name}</span>}
    </button>
  );
  const links = (short = false) => (
    <>
      {groups.map(([label, ...names]) => (
        <div key={label} className="osGroup">
          {!short && <small>{label}</small>}
          {names.map((k) => link(k, short))}
        </div>
      ))}
      {link("Security", short)}
      {link("Settings", short)}
    </>
  );
  return (
    <>
      <aside className="osSide">
        <div className="osLogo">
          <svg className="bloomMark" width="34" height="34" viewBox="0 0 40 40" aria-hidden>
            {[0,72,144,216,288].map(angle => (
              <path key={angle} transform={"rotate("+angle+" 20 20)"}
                d="M20 20C5 9 17 1 20 1S35 9 20 20" fill="currentColor" opacity=".9" />
            ))}
            <circle cx="20" cy="20" r="4" fill="var(--card)" />
          </svg>
          {!p.collapsed && "Life OS"}
        </div>
        <nav aria-label="Workspaces">{links(p.collapsed)}</nav>
        <button className="osLevel" onClick={trophies} title="Trophy shelf">
          <Icon k="Habits" />
          {!p.collapsed && (
            <span>
              {stage} · Level {1 + Math.floor(xp / 100)}
              <progress max={100} value={xp % 100} />
              <small>{xp} XP earned</small>
            </span>
          )}
        </button>
      </aside>
      <div className="osBar">
        <button className="bloomTitle" aria-label="Back to Today"
          onClick={() => navigate({name:"Today",page:"Today"})}>
          {page === "Today" ? "Life OS" : page === "Notes" ? "Second Brain" : page}
        </button>
        <button
          className="osToggle"
          aria-label={p.collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => pref({ collapsed: !p.collapsed })}
        >
          <Icon k="menu" />
        </button>
        <button
          className="osSearch"
          aria-label="Search Life OS"
          onClick={palette}
        >
          <Icon k="search" />
          <span>Search Life OS</span>
          <kbd>Ctrl K</kbd>
        </button>
        <button aria-label="Change theme" onClick={theme}>
          <Icon k={db.dark ? "sun" : "moon"} />
        </button>
        <button
          className="osBell"
          aria-label="Notifications"
          onClick={() => show("Notifications")}
        >
          <Icon k="bell" />
          {!p.quiet && !!unseen.length && <i />}
        </button>
        <div className="osPop osCreate">
          <button
            className="primary"
            aria-label="Add task"
            onClick={() => create("Add task")}
          >
            <Icon k="add" />
            <span>Add task</span>
          </button>
          <button
            className="primary"
            aria-label="Quick create"
            onClick={() => show(panel === "create" ? "" : "create")}
          >
            <Icon k="down" size={16} />
          </button>
          {panel === "create" && (
            <div className="osMenu">
              {commands.map((k) => (
                <button
                  key={k}
                  onClick={() => run({ name: k, page: "Create" })}
                >
                  {k}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="osPop">
          <button
            aria-label="Profile"
            className="osProfile"
            onClick={() => show(panel === "profile" ? "" : "profile")}
          >
            <Portrait db={db} />
          </button>
          {panel === "profile" && (
            <div className="osMenu">
              <b>{db.name || "Your space"}</b>
              {!p.personal && (
                <button onClick={() => navigate({ name: "Settings", page: "Settings" })}>
                  Complete profile
                </button>
              )}
              <button
                onClick={() => navigate({ name: "Settings", page: "Settings" })}
              >
                Settings
              </button>
              <button
                onClick={() => {
                  close();
                  account();
                }}
              >
                Account & sign out
              </button>
            </div>
          )}
        </div>
      </div>
      <nav className="osBottom" aria-label="Mobile navigation">
        {mobileTabs.map((k) => link(k))}
        <button className={moreOpen || morePages.includes(page) ? "active" : ""}
          aria-expanded={moreOpen} aria-haspopup="dialog"
          onClick={() => show("All workspaces")}>
          <Icon k="more" />
          More
        </button>
      </nav>
      {moreOpen && (
        <Popup title={panel} close={close}>
          <div className="osMobileLinks">
            {morePages.map((name) => link(name))}
            <button onClick={palette}><Icon k="search" />Search</button>
          </div>
          <button className="bloomShelf" onClick={() => { close(); trophies(); }}>
            <Icon k="Habits" />
            {stage} · Level {1 + Math.floor(xp / 100)}
            <span>{xp} XP</span>
          </button>
        </Popup>
      )}
      {panel === "Notifications" && (
        <Popup title={panel} close={close}>
          <p>
            {alerts.length
              ? "Deadlines, timed tasks and study reminders."
              : "You’re all caught up."}
          </p>
          {alerts.map((h) => (
            <button
              className="osResult"
              key={h.key}
              onClick={() => {
                pref({ read: [...(p.read ?? []), h.key!].slice(-500) });
                navigate(h);
              }}
            >
              <Icon k={h.page} />
              {unseen.includes(h) ? "• " : ""}
              {h.name}
              <small>{h.date}</small>
            </button>
          ))}
          {!!unseen.length && (
            <button
              className="soft"
              onClick={() => pref({ read: alerts.map((h) => h.key!) })}
            >
              Mark all read
            </button>
          )}
        </Popup>
      )}
      {panel === "Search Life OS" && (
        <Popup title={panel} close={close}>
          <input
            aria-label="Search"
            autoFocus
            placeholder="Tasks, notes, goals, journal, commands…"
            value={q}
            onChange={(e) => {
              query(e.target.value);
              choose(0);
            }}
            onKeyDown={(e) => {
              if (!items.length) return;
              if (e.key === "Enter") {
                e.preventDefault();
                run(items[sel] ?? items[0]);
              }
              if (["ArrowUp", "ArrowDown"].includes(e.key)) {
                e.preventDefault();
                const n =
                  (sel + items.length + (e.key === "ArrowDown" ? 1 : -1)) %
                  items.length;
                choose(n);
                document
                  .getElementById("osHit" + n)
                  ?.scrollIntoView({ block: "nearest" });
              }
            }}
          />
          <div className="osResults">
            {items.map((h, i) => (
              <button
                key={i}
                id={"osHit" + i}
                className={"osResult " + (sel === i ? "active" : "")}
                onClick={() => run(h)}
              >
                <Icon k={h.page === "Create" ? "add" : h.page} />
                {h.name}
                <small>
                  {h.page} {h.date}
                </small>
              </button>
            ))}
            {!items.length && <p>No results. Try a shorter phrase.</p>}
          </div>
        </Popup>
      )}
    </>
  );
}
