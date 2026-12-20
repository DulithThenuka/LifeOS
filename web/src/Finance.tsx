import { useEffect, useRef, useState, useMemo } from "react";
import { dateKey } from "./planner";
import { MoneyEditor, type Editor } from "./MoneyEditor";
import {
  blankLedger,
  summaryFor,
  forecast,
  reportCSV,
  balance,
  signed,
  monthOffset,
  dayKey,
  daysIn,
  currencies,
  colors,
  categories,
  type Ledger,
  type Entry,
} from "./ledger";
import "./money.css";

const monthTitle = (m: string) =>
  new Date(m + "-01T12:00").toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
function download(name: string, body: string, type: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
export function Finance({ owner, today }: { owner: string; today: string }) {
  const [db, set] = useState<Ledger>(blankLedger),
    [status, show] = useState("Loading accounts…");
  const revision = useRef(-1),
    saving = useRef(false);
  const [month, go] = useState(today.slice(0, 7)),
    [currency, change] = useState("LKR");
  const [form, edit] = useState<Editor>(),
    [tab, open] = useState("Overview"),
    [error, warn] = useState("");
  const [filter, group] = useState(""),
    [wallet, account] = useState(""),
    [selected, day] = useState(""),
    [query, search] = useState("");
  const headers = {
    "X-LifeOS": "3",
    "X-Workspace": owner,
    "Content-Type": "application/json",
  };
  useEffect(() => {
    let alive = true;
    fetch("/api/finance", { headers, cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data = await r.json();
        if (!alive) return;
        revision.current = data.revision;
        if (data.state) {
          set(data.state);
          change(data.state.wallets[0]?.currency ?? "LKR");
        }
        show("Finance synced");
      })
      .catch(() => {
        if (alive) show("Unable to load finance. Reload or sign in again.");
      });
    return () => {
      alive = false;
    };
  }, [owner]);
  function reset() {
    group("");
    account("");
    day("");
    search("");
  }
  function navigate(m: string, c = currency) {
    go(m);
    change(c);
    reset();
  }
  async function commit(next: Ledger, c = currency, m = month) {
    if (saving.current) return;
    saving.current = true;
    show("Saving finance…");
    warn("");
    try {
      const r = await fetch("/api/finance", {
        method: "PUT",
        headers,
        body: JSON.stringify({ state: next, revision: revision.current }),
      });
      if (!r.ok)
        throw Error(
          r.status === 409
            ? "Data changed in another tab. Reload before retrying."
            : r.status === 413
              ? "Ledger size limit reached."
              : r.status === 400
                ? "Check the amounts, dates and account details."
                : "Unable to save. Check your sign-in.",
        );
      revision.current = (await r.json()).revision;
      set(next);
      edit(undefined);
      navigate(m, c);
      show("Finance saved");
    } catch (e) {
      show("Save not confirmed");
      throw e;
    } finally {
      saving.current = false;
    }
  }
  const s = useMemo(
    () => summaryFor(db, currency, month),
    [db, month, currency],
  );
  const money = (n: number) =>
    currency +
    " " +
    (n / 100).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  const now = today.slice(0, 7),
    when = selected || (month === now ? today : month + "-01");
  const nextExpense = month === now ? forecast(s.all, today) : null;
  const expected = Math.max(s.spent + s.pending, nextExpense?.estimate ?? 0);
  const used = s.budget ? Math.round((s.spent * 100) / s.budget) : 0;
  const alert = !s.budget
    ? ""
    : s.spent > s.budget
      ? "Over budget by " + money(s.spent - s.budget)
      : s.spent + s.pending > s.budget
        ? "Recorded expenses and unpaid bills exceed your limit by " +
          money(s.spent + s.pending - s.budget)
        : expected > s.budget
          ? "Projected spending exceeds your limit by " +
            money(expected - s.budget)
          : used >= 80
            ? used +
              "% of the budget used. " +
              money(s.budget - s.spent) +
              " left."
            : "";
  const max = Math.max(1, ...s.trend.flatMap((x) => [x.spent, x.income]));
  const filtered = s.entries.filter(
    (e) =>
      (!selected || e.date === selected) &&
      (!filter || filter === e.category) &&
      (!wallet || e.wallet === wallet) &&
      e.name.toLowerCase().includes(query.toLowerCase()),
  );
  const name = (id: string) => s.wallets.find((w) => w.id === id)?.name;
  function add() {
    edit(
      s.wallets.length ? { type: "Transaction", when } : { type: "Account" },
    );
  }
  function chooseCategory(c: string) {
    reset();
    group(c);
    open("Activity");
  }
  function rows(items: Entry[]) {
    return items.length ? (
      items.map((e) => (
        <button
          className="cashRow"
          key={e.id}
          onClick={() => edit({ type: "Transaction", item: e })}
        >
          <i style={{ background: colors[categories.indexOf(e.category)] }} />
          <span>
            <b>{e.name}</b>
            <small>
              {e.date} · {e.category} · {name(e.wallet)}
            </small>
          </span>
          <b className={e.kind === "Income" ? "positive" : ""}>
            {signed(e) > 0 ? "+" : "−"}
            {money(e.amount)}
          </b>
        </button>
      ))
    ) : (
      <p>No matching transactions for this month.</p>
    );
  }
  const due = (
    <article>
      <h3>Upcoming & unpaid</h3>
      {!s.due.length ? (
        <p>No unpaid bills this month.</p>
      ) : (
        s.due.map((b) => (
          <div className="cashRow" key={b.id}>
            <span>
              <b>{b.name}</b>
              <small>
                {b.date < today ? "Overdue · " : ""}
                {b.date} · {money(b.amount)}
              </small>
            </span>
            <button
              className="soft"
              disabled={saving.current}
              onClick={() => {
                if (
                  !confirm(
                    "Record " +
                      money(b.amount) +
                      " for " +
                      b.name +
                      " on " +
                      b.date +
                      "?",
                  )
                )
                  return;
                const record: Entry = {
                  id: crypto.randomUUID(),
                  wallet: b.wallet,
                  date: b.date,
                  name: b.name,
                  category: b.category,
                  kind: "Expense",
                  amount: b.amount,
                  bill: b.id,
                };
                void commit({ ...db, entries: [...db.entries, record] }).catch(
                  (e) => warn(e.message),
                );
              }}
            >
              Mark paid
            </button>
          </div>
        ))
      )}
    </article>
  );
  const budget = (
    <article>
      <div className="row">
        <h3>Monthly budget</h3>
        <button className="soft" onClick={() => edit({ type: "Budget" })}>
          {s.budget ? "Edit limit" : "Set budget"}
        </button>
      </div>
      {s.budget ? (
        <>
          <div className="cashStat">{money(s.budget - s.spent)}</div>
          <small>
            Remaining · {used}% used of {money(s.budget)}
          </small>
          <div className="cashMeter">
            <i
              className={used >= 100 ? "over" : ""}
              style={{ width: Math.min(100, used) + "%" }}
            />
          </div>
        </>
      ) : (
        <p>Set a spending limit for {monthTitle(month)} to receive alerts.</p>
      )}
    </article>
  );
  let offset = 0;
  const ring = s.groups
    .map((g) => {
      const start = offset;
      offset += (100 * g.amount) / s.spent;
      return g.color + " " + start + "% " + offset + "%";
    })
    .join(",");
  const mix = (
    <article>
      <h3>Spending by category</h3>
      <div className="cashMix">
        <div
          className="cashRing"
          style={{
            background: ring ? "conic-gradient(" + ring + ")" : "var(--line)",
          }}
        >
          <span>
            {s.groups.length}
            <small>categories</small>
          </span>
        </div>
        <div>
          {s.groups.length ? (
            s.groups.map((g) => (
              <button
                key={g.name}
                className="cashRow"
                onClick={() => chooseCategory(g.name)}
              >
                <i style={{ background: g.color }} />
                <span>{g.name}</span>
                <b>{Math.round((100 * g.amount) / s.spent)}%</b>
              </button>
            ))
          ) : (
            <p>Record an expense to see your spending breakdown.</p>
          )}
        </div>
      </div>
    </article>
  );
  if (revision.current < 0) return <article>{status}</article>;
  return (
    <section className="cash">
      <div className="cashTop">
        <div className="inline">
          <button
            aria-label="Previous month"
            disabled={month === "1900-01"}
            onClick={() => navigate(monthOffset(month, -1))}
          >
            ‹
          </button>
          <b>{monthTitle(month)}</b>
          <button
            aria-label="Next month"
            disabled={month === "9999-12"}
            onClick={() => navigate(monthOffset(month, 1))}
          >
            ›
          </button>
          <select
            value={currency}
            aria-label="Report currency"
            onChange={(e) => navigate(month, e.target.value)}
          >
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <small role="status">{status}</small>
        <button className="soft" onClick={() => edit({ type: "Account" })}>
          ＋ Account
        </button>
        <button className="primary" disabled={!s.wallets.length} onClick={add}>
          ＋ Transaction
        </button>
      </div>
      <div className="cashTabs">
        {["Overview", "Activity", "Calendar", "Goals & bills", "Report"].map(
          (t) => (
            <button
              aria-pressed={tab === t}
              key={t}
              onClick={() => {
                open(t);
                reset();
              }}
            >
              {t}
            </button>
          ),
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {alert && (
        <div role="alert" className="cashAlert">
          {alert}
        </div>
      )}
      {!s.wallets.length && (
        <div className="cashStart">
          <div>
            <b>Start with a {currency} account</b>
            <small>
              Track cash, bank or digital balances manually. Each currency has
              its own report.
            </small>
          </div>
          <button className="primary" onClick={add}>
            Add account
          </button>
        </div>
      )}
      {tab === "Overview" && (
        <>
          <div className="cashHero">
            <div className="cashBalance">
              <svg
                viewBox="0 0 480 200"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {Array.from({ length: 20 }, (_, i) => (
                  <path
                    key={i}
                    fill="none"
                    d={
                      "M-10 " +
                      (120 + i * 6) +
                      " Q170 " +
                      (60 + i * 11) +
                      " 300 " +
                      (155 + i * 4) +
                      " T500 " +
                      (-50 + i * 12)
                    }
                    stroke="#ffffff33"
                  />
                ))}
              </svg>
              <small>ACCOUNT BALANCE · {currency}</small>
              <h2>{money(s.total)}</h2>
              <span>
                {s.wallets.length}{" "}
                {s.wallets.length === 1 ? "account" : "accounts"} · All recorded
                entries
              </span>
            </div>
            <div className="cashTotals">
              {[
                ["Income", s.income],
                ["Expenses", s.spent],
                ["Net flow", s.net],
                ["Unpaid", s.pending],
              ].map(([title, n], i) => (
                <div key={title}>
                  <small>{title}</small>
                  <b className={i === 0 ? "positive" : i === 1 ? "out" : ""}>
                    {money(Number(n))}
                  </b>
                </div>
              ))}
            </div>
          </div>
          <div className="cashGrid">
            <div>
              <article>
                <div className="row">
                  <h3>Cash flow</h3>
                  <small>Six months</small>
                </div>
                <div className="cashLegend">
                  <i />
                  Income
                  <i />
                  Expenses
                </div>
                <div className="cashChart">
                  {s.trend.map((r) => (
                    <button
                      key={r.month}
                      disabled={r.month < "1900-01"}
                      aria-label={
                        r.month +
                        " income " +
                        money(r.income) +
                        " expenses " +
                        money(r.spent)
                      }
                      onClick={() => navigate(r.month)}
                    >
                      <span className="cashTooltip">
                        {r.month}
                        <br />+ {money(r.income)}
                        <br />− {money(r.spent)}
                      </span>
                      <div>
                        <i
                          hidden={!r.income}
                          style={{ height: (r.income * 100) / max + "%" }}
                        />
                        <i
                          hidden={!r.spent}
                          style={{ height: (r.spent * 100) / max + "%" }}
                        />
                      </div>
                      {new Date(r.month + "-01T12:00").toLocaleDateString(
                        "en-US",
                        { month: "short" },
                      )}
                    </button>
                  ))}
                </div>
              </article>
              <article>
                <div className="row">
                  <h3>Accounts</h3>
                  <button
                    className="soft"
                    onClick={() => edit({ type: "Account" })}
                  >
                    Add wallet
                  </button>
                </div>
                {s.wallets.map((w) => (
                  <button
                    className="cashRow"
                    key={w.id}
                    onClick={() => edit({ type: "Account", item: w })}
                  >
                    <span>
                      {w.name}
                      <small>
                        {w.type} · Opening {money(w.opening)}
                      </small>
                    </span>
                    <b>{money(balance(w, s.all))}</b>
                  </button>
                ))}
              </article>
              <article>
                <div className="row">
                  <h3>Recent activity</h3>
                  <button className="soft" onClick={() => open("Activity")}>
                    View all
                  </button>
                </div>
                {rows(s.entries.slice(0, 5))}
              </article>
            </div>
            <div>
              {budget}
              {mix}
              <article>
                <h3>Financial health</h3>
                <div className="cashRow">
                  <span>Monthly cash flow</span>
                  <b className={s.net < 0 ? "out" : "positive"}>
                    {s.net < 0 ? "Deficit" : s.net > 0 ? "Surplus" : "Even"}
                  </b>
                </div>
                <div className="cashRow">
                  <span>Balance after unpaid bills</span>
                  <b className={s.total < s.pending ? "out" : ""}>
                    {money(s.total - s.pending)}
                  </b>
                </div>
                <div className="cashRow">
                  <span>Overdue this month</span>
                  <b>{s.due.filter((b) => b.date < today).length}</b>
                </div>
                <small>
                  Uses the all-time recorded balance and the selected month's
                  unpaid bills.
                </small>
              </article>
              <article className="cashInsight">
                <h3>✦ Spending insights</h3>
                <p>
                  {s.groups.length
                    ? s.groups[0].name +
                      " leads this month at " +
                      money(s.groups[0].amount) +
                      "."
                    : "No expenses recorded for this month."}
                </p>
                {nextExpense ? (
                  <>
                    <b>{money(nextExpense.estimate)} projected</b>
                    <small>
                      {nextExpense.method} · Estimated month-end spending
                    </small>
                  </>
                ) : (
                  <small>
                    {month === now
                      ? "The local forecast needs three previous spending months or five elapsed days with some spending."
                      : "Forecasts are available for the current month."}
                  </small>
                )}
                <p>
                  {s.income
                    ? Math.round((100 * s.net) / s.income) +
                      "% of income remaining after recorded expenses."
                    : "Add income to measure how much you keep."}
                </p>
                <small>Local analysis only · No ledger data sent to Groq</small>
              </article>
              {due}
            </div>
          </div>
        </>
      )}
      {tab === "Activity" && (
        <article>
          <div className="cashTop">
            <h3>Transactions · {filtered.length}</h3>
            <button className="soft" onClick={reset}>
              Clear filters
            </button>
          </div>
          <div className="cashFilters">
            <input
              aria-label="Search transactions"
              placeholder="Search by name"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <select
              aria-label="Filter account"
              value={wallet}
              onChange={(e) => account(e.target.value)}
            >
              <option value="">All accounts</option>
              {s.wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter category"
              value={filter}
              onChange={(e) => group(e.target.value)}
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          {rows(filtered)}
        </article>
      )}
      {tab === "Calendar" && (
        <>
          <article>
            <h3>Financial calendar</h3>
            <p>
              Select a date to inspect its entries. Dots show income, expenses
              and unpaid bills.
            </p>
            <div className="cashDays">
              {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
                <small key={d}>{d}</small>
              ))}
              {Array.from({ length: daysIn(month) }, (_, i) => {
                const date = dayKey(month, i + 1),
                  items = s.entries.filter((e) => e.date === date),
                  net = items.reduce((n, e) => n + signed(e), 0);
                return (
                  <button
                    key={date}
                    aria-pressed={when === date}
                    aria-label={date}
                    style={{
                      gridColumnStart: i
                        ? undefined
                        : 1 + ((new Date(date + "T12:00").getDay() + 6) % 7),
                    }}
                    onClick={() => day(date)}
                  >
                    <b>{i + 1}</b>
                    <div>
                      {items.some((e) => e.kind === "Income") && <i />}
                      {items.some((e) => e.kind === "Expense") && (
                        <i className="exp" />
                      )}
                      {s.due.some((e) => e.date === date) && (
                        <i className="pending" />
                      )}
                    </div>
                    <small>{items.length ? money(net) : ""}</small>
                  </button>
                );
              })}
            </div>
          </article>
          <div className="cashGrid">
            <article>
              <div className="row">
                <h3>{when}</h3>
                <button
                  className="soft"
                  disabled={!s.wallets.length}
                  onClick={add}
                >
                  Add entry
                </button>
              </div>
              {rows(s.entries.filter((e) => e.date === when))}
            </article>
            {due}
          </div>
        </>
      )}
      {tab === "Goals & bills" && (
        <div className="cashGrid">
          <div>
            <article>
              <div className="row">
                <h3>Savings goals</h3>
                <button className="soft" onClick={() => edit({ type: "Goal" })}>
                  New goal
                </button>
              </div>
              {!s.goals.length && (
                <p>Set a savings target and track your progress.</p>
              )}
              {s.goals.map((g) => (
                <button
                  className="cashGoal"
                  key={g.id}
                  onClick={() => edit({ type: "Goal", item: g })}
                >
                  <b>
                    {g.name} · {Math.floor((g.saved * 100) / g.target)}%
                  </b>
                  <div className="cashMeter">
                    <i
                      style={{
                        width: Math.min(100, (g.saved * 100) / g.target) + "%",
                      }}
                    />
                  </div>
                  <small>
                    {money(g.saved)} of {money(g.target)}
                  </small>
                </button>
              ))}
            </article>
            {budget}
          </div>
          <div>
            <article>
              <div className="row">
                <h3>Subscriptions</h3>
                <button
                  disabled={!s.wallets.length}
                  className="soft"
                  onClick={() => edit({ type: "Subscription" })}
                >
                  New bill
                </button>
              </div>
              {!s.bills.length && (
                <p>Add recurring costs such as rent, internet or streaming.</p>
              )}
              {s.bills.map((b) => (
                <button
                  className="cashRow"
                  key={b.id}
                  onClick={() => edit({ type: "Subscription", item: b })}
                >
                  <span>
                    {b.name}
                    <small>
                      {name(b.wallet)} · Monthly from {b.start}
                      {b.until ? " to " + b.until : ""}
                    </small>
                  </span>
                  <b>{money(b.amount)}</b>
                </button>
              ))}
            </article>
            {due}
          </div>
        </div>
      )}
      {tab === "Report" && (
        <article>
          <div className="cashTop">
            <h3>
              {monthTitle(month)} · {currency}
            </h3>
            <button
              className="primary"
              onClick={() =>
                download(
                  "LifeOS-" + currency + "-" + month + ".csv",
                  "\uFEFF" + reportCSV(db, month, currency),
                  "text/csv;charset=utf-8",
                )
              }
            >
              Download CSV
            </button>
            <button
              className="soft"
              onClick={() =>
                download(
                  "LifeOS-finance-" + dateKey() + ".json",
                  JSON.stringify(db, null, 2),
                  "application/json",
                )
              }
            >
              Export all finance data
            </button>
          </div>
          {[
            "Income",
            "Expenses",
            "Net cash flow",
            "Spending limit",
            "Unpaid subscriptions",
          ].map((t, i) => (
            <div key={t} className="cashRow">
              <span>{t}</span>
              <b>
                {i === 3 && !s.budget
                  ? "Unset"
                  : money([s.income, s.spent, s.net, s.budget, s.pending][i])}
              </b>
            </div>
          ))}
          <h3>Expense detail</h3>
          {s.groups.map((g) => (
            <div className="cashRow" key={g.name}>
              <span>{g.name}</span>
              <b>{money(g.amount)}</b>
            </div>
          ))}
          <p>
            Monthly CSV includes entries, totals and unpaid subscriptions. The
            separate finance export includes every currency and month. Keep
            these files private.
          </p>
        </article>
      )}
      {form && (
        <MoneyEditor
          db={db}
          month={month}
          currency={currency}
          form={form}
          commit={commit}
          close={() => edit(undefined)}
        />
      )}
    </section>
  );
}
