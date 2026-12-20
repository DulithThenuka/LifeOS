import { useRef, useEffect, useState, type FormEvent } from "react";
import {
  categories,
  currencies,
  decimal,
  parseMoney,
  type Entry,
  type Wallet,
  type Bill,
  type Ledger,
  type Goal,
} from "./ledger";

export type Editor =
  | { type: "Account"; item?: Wallet }
  | { type: "Transaction"; item?: Entry; when?: string }
  | { type: "Subscription"; item?: Bill }
  | { type: "Goal"; item?: Goal }
  | { type: "Budget" };
type Props = {
  db: Ledger;
  form: Editor;
  month: string;
  currency: string;
  close: () => void;
  commit: (next: Ledger, currency?: string, month?: string) => Promise<void>;
};
export function MoneyEditor({
  db,
  form,
  month,
  currency,
  close,
  commit,
}: Props) {
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    modal.current?.showModal();
  }, []);
  const [error, warn] = useState(""),
    [saving, wait] = useState(false);
  const title = form.type;
  const old = "item" in form ? form.item : undefined;
  const wallet = form.type === "Account" ? form.item : undefined;
  const goal = form.type === "Goal" ? form.item : undefined;
  const entry = form.type === "Transaction" ? form.item : undefined;
  const bill = form.type === "Subscription" ? form.item : undefined;
  const budget = db.budgets.find(
    (b) => b.currency === currency && b.month === month,
  );
  const ownsEntries =
    wallet &&
    (db.entries.some((e) => e.wallet === wallet.id) ||
      db.bills.some((b) => b.wallet === wallet.id));
  const wallets = db.wallets.filter((w) => w.currency === currency);
  const paid = bill && db.entries.some((e) => e.bill === bill.id);
  const ledgerId = old?.id;
  const remainingBudgets = db.budgets.filter((b) => b !== budget);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const get = (key: string) => String(fields.get(key) ?? "").trim();
    const removing =
      (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ===
      "remove";
    if (
      removing &&
      !window.confirm(
        title === "Subscription"
          ? "Remove this schedule? Recorded payments will stay in your ledger."
          : "Delete this " + title.toLowerCase() + "?",
      )
    )
      return;
    wait(true);
    warn("");
    try {
      const next = { ...db },
        id = ledgerId ?? crypto.randomUUID(),
        name = get("name");
      let changeCurrency = currency,
        changeMonth = month;
      if (!removing && title !== "Budget" && !name)
        throw Error("Enter a name.");
      const amount = () => parseMoney(get("amount"));
      if (title === "Account") {
        if (removing && ownsEntries)
          throw Error("Remove linked transactions and subscriptions first.");
        next.wallets = db.wallets.filter((w) => w.id !== id);
        if (!removing) {
          changeCurrency = wallet?.currency ?? get("currency");
          next.wallets.push({
            id,
            name,
            currency: changeCurrency,
            type: get("type"),
            opening: parseMoney(get("opening"), "signed"),
          });
        }
      } else if (title === "Budget") {
        next.budgets = [...remainingBudgets];
        if (!removing) next.budgets.push({ month, currency, amount: amount() });
      } else if (title === "Goal") {
        next.goals = db.goals.filter((g) => g.id !== id);
        if (!removing)
          next.goals.push({
            id,
            name,
            currency,
            target: amount(),
            saved: parseMoney(get("saved"), "zero"),
          });
      } else if (title === "Subscription") {
        next.bills = db.bills.filter((b) => b.id !== id);
        if (removing)
          next.entries = db.entries.map((e) =>
            e.bill === id ? { ...e, bill: null } : e,
          );
        else {
          const start = paid ? bill!.start : get("start"),
            until = get("until") || null;
          if (
            until &&
            (until < start ||
              db.entries.some((e) => e.bill === id && e.date > until))
          )
            throw Error(
              "End date must include the first bill and all paid dates.",
            );
          next.bills.push({
            id,
            name,
            start,
            until,
            amount: amount(),
            wallet: paid ? bill!.wallet : get("wallet"),
            category: get("category"),
          });
        }
      } else {
        next.entries = db.entries.filter((t) => t.id !== id);
        if (!removing) {
          const date = entry?.bill ? entry.date : get("date");
          changeMonth = date.slice(0, 7);
          next.entries.push({
            id,
            name,
            date,
            kind: entry?.bill ? "Expense" : (get("kind") as Entry["kind"]),
            category: get("category"),
            amount: amount(),
            wallet: entry?.bill ? entry.wallet : get("wallet"),
            bill: entry?.bill,
          });
        }
      }
      await commit(next, changeCurrency, changeMonth);
    } catch (err) {
      warn((err as Error).message);
      wait(false);
    }
  }
  return (
    <dialog
      className="cashDialog"
      ref={modal}
      onCancel={(e) => {
        e.preventDefault();
        if (!saving) close();
      }}
      aria-label={title}
    >
      <div className="row">
        <h2>
          {old || (title === "Budget" && budget) ? "Edit" : "New"}{" "}
          {title.toLowerCase()}
        </h2>
        <button disabled={saving} aria-label="Close editor" onClick={close}>
          ×
        </button>
      </div>
      <small>
        {currency} · {month}
      </small>
      <form onSubmit={submit}>
        {title === "Transaction" && (
          <label>
            Transaction type
            <select
              disabled={!!entry?.bill}
              name="kind"
              defaultValue={entry?.kind ?? "Expense"}
            >
              <option>Expense</option>
              <option>Income</option>
            </select>
          </label>
        )}
        {title !== "Budget" && (
          <label>
            Name
            <input
              name="name"
              maxLength={80}
              required
              defaultValue={old?.name}
              placeholder={
                {
                  Account: "Everyday account",
                  Goal: "New laptop",
                  Transaction: "Lunch",
                  Subscription: "Music subscription",
                }[title]
              }
            />
          </label>
        )}
        {title === "Account" ? (
          <>
            <div className="cashPair">
              <label>
                Account type
                <select name="type" defaultValue={wallet?.type}>
                  <option>Cash</option>
                  <option>Bank</option>
                  <option>Digital</option>
                </select>
              </label>
              <label>
                Currency
                <select
                  name="currency"
                  disabled={!!wallet}
                  defaultValue={wallet?.currency ?? currency}
                >
                  {currencies.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Opening balance
              <input
                required
                name="opening"
                inputMode="decimal"
                defaultValue={decimal(wallet?.opening ?? 0)}
              />
            </label>
            <p>
              Manual account only. Use a nickname and keep bank credentials out
              of Life OS.
            </p>
          </>
        ) : (
          <label>
            {title === "Budget"
              ? "Monthly spending limit"
              : title === "Goal"
                ? "Target amount"
                : "Amount"}
            <input
              required
              name="amount"
              inputMode="decimal"
              placeholder="0.00"
              defaultValue={
                old && "amount" in old
                  ? decimal(old.amount)
                  : goal
                    ? decimal(goal.target)
                    : title === "Budget" && budget
                      ? decimal(budget.amount)
                      : ""
              }
            />
          </label>
        )}
        {(title === "Transaction" || title === "Subscription") && (
          <>
            <div className="cashPair">
              <label>
                Account
                <select
                  name="wallet"
                  required
                  disabled={!!entry?.bill || !!paid}
                  defaultValue={entry?.wallet ?? bill?.wallet}
                >
                  {wallets.map((w) => (
                    <option value={w.id} key={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Category
                <select
                  name="category"
                  defaultValue={
                    entry?.category ??
                    bill?.category ??
                    (title === "Subscription" ? "Bills" : "Food")
                  }
                >
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>
            {form.type === "Transaction" ? (
              <label>
                Transaction date
                <input
                  type="date"
                  required
                  name="date"
                  min="1900-01-01"
                  max="9999-12-31"
                  disabled={!!entry?.bill}
                  defaultValue={entry?.date ?? form.when}
                />
              </label>
            ) : (
              <>
                <label>
                  First payment
                  <input
                    type="date"
                    required
                    name="start"
                    min="1900-01-01"
                    max="9999-12-31"
                    disabled={!!paid}
                    defaultValue={bill?.start ?? month + "-01"}
                  />
                </label>
                <label>
                  End date (optional)
                  <input
                    type="date"
                    name="until"
                    min="1900-01-01"
                    max="9999-12-31"
                    defaultValue={bill?.until ?? ""}
                  />
                </label>
                <p>
                  Repeats monthly. Short months use the last day. Mark paid to
                  record an expense.
                </p>
              </>
            )}
          </>
        )}
        {title === "Goal" && (
          <>
            <label>
              Already saved
              <input
                required
                name="saved"
                inputMode="decimal"
                defaultValue={decimal(goal?.saved ?? 0)}
              />
            </label>
            <p>
              Progress tracker only. Updating this amount leaves account
              balances unchanged.
            </p>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="row">
          <button className="primary" disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </button>
          {(old || (title === "Budget" && budget)) && (
            <button
              className="danger"
              value="remove"
              formNoValidate
              disabled={saving}
            >
              Delete
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}
