export const currencies = [
  "LKR",
  "USD",
  "EUR",
  "GBP",
  "INR",
  "AUD",
  "CAD",
  "SGD",
];
export const categories = [
  "Food",
  "Housing",
  "Travel",
  "Shopping",
  "Health",
  "Education",
  "Bills",
  "Leisure",
  "Other",
  "Salary",
  "Freelance",
];
export const colors = [
  "#8061ce",
  "#e39862",
  "#349d8b",
  "#d66099",
  "#4f94de",
  "#a29254",
  "#5164b0",
  "#b55e54",
  "#758094",
  "#438046",
  "#96599d",
];
export type Wallet = {
  id: string;
  name: string;
  currency: string;
  type: string;
  opening: number;
};
export type Entry = {
  id: string;
  wallet: string;
  name: string;
  kind: "Income" | "Expense";
  date: string;
  amount: number;
  category: string;
  bill?: string | null;
};
export type Bill = {
  id: string;
  wallet: string;
  name: string;
  start: string;
  until: string | null;
  amount: number;
  category: string;
};
export type Goal = {
  id: string;
  currency: string;
  name: string;
  target: number;
  saved: number;
};
export type Budget = { month: string; currency: string; amount: number };
export type Ledger = {
  wallets: Wallet[];
  entries: Entry[];
  bills: Bill[];
  goals: Goal[];
  budgets: Budget[];
};
export const blankLedger = (): Ledger => ({
  wallets: [],
  entries: [],
  bills: [],
  goals: [],
  budgets: [],
});
export function parseMoney(
  text: string,
  mode: "positive" | "signed" | "zero" = "positive",
) {
  if (!/^-?\d{1,10}(\.\d{1,2})?$/.test(text.trim()))
    throw Error("Enter a number with at most two decimal places.");
  const [major, minor = ""] = text.trim().replace("-", "").split(".");
  const value =
    (Number(major) * 100 + Number(minor.padEnd(2, "0"))) *
    (text.trim().startsWith("-") ? -1 : 1);
  if (
    Math.abs(value) > 100_000_000_000 ||
    (mode !== "signed" && value < 0) ||
    (mode === "positive" && value === 0)
  )
    throw Error("Check the amount. The maximum is 1 billion per item.");
  return value;
}
export const decimal = (n: number) => (n / 100).toFixed(2);
export const sum = (items: { amount: number }[]) =>
  items.reduce((a, b) => a + b.amount, 0);
export function monthOffset(month: string, delta: number) {
  const d = new Date(month + "-01T12:00");
  d.setMonth(d.getMonth() + delta);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
}
export const daysIn = (month: string) =>
  new Date(+month.slice(0, 4), +month.slice(5), 0).getDate();
export const dayKey = (month: string, n: number) =>
  month + "-" + String(n).padStart(2, "0");
export function dueOn(b: Bill, month: string) {
  const date = dayKey(
    month,
    Math.min(daysIn(month), Number(b.start.slice(-2))),
  );
  return date >= b.start && (!b.until || date <= b.until) ? date : null;
}
export const signed = (e: Entry) =>
  e.kind === "Income" ? e.amount : -e.amount;
export function balance(wallet: Wallet, items: Entry[]) {
  return items.reduce(
    (n, e) => (e.wallet === wallet.id ? n + signed(e) : n),
    wallet.opening,
  );
}
export function summaryFor(db: Ledger, currency: string, month: string) {
  const wallets = db.wallets.filter((w) => w.currency === currency),
    ids = new Set(wallets.map((w) => w.id));
  const all = db.entries.filter((e) => ids.has(e.wallet));
  const entries = all
    .filter((e) => e.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date));
  const income = sum(entries.filter((e) => e.kind === "Income")),
    expenses = entries.filter((e) => e.kind === "Expense"),
    spent = sum(expenses);
  const bills = db.bills.filter((b) => ids.has(b.wallet));
  const due = bills
    .flatMap((b) => {
      const date = dueOn(b, month);
      return date && !entries.some((e) => e.bill === b.id)
        ? [{ ...b, date }]
        : [];
    })
    .sort((a, b) => a.date.localeCompare(b.date));
  const groups = categories
    .map((name, i) => ({
      name,
      color: colors[i],
      amount: sum(expenses.filter((e) => e.category === name)),
    }))
    .filter((g) => g.amount)
    .sort((a, b) => b.amount - a.amount);
  const budget =
    db.budgets.find((b) => b.month === month && b.currency === currency)
      ?.amount ?? 0;
  const trend = Array.from({ length: 6 }, (_, i) => {
    const key = monthOffset(month, i - 5),
      rows = all.filter((e) => e.date.startsWith(key));
    return {
      month: key,
      spent: sum(rows.filter((e) => e.kind === "Expense")),
      income: sum(rows.filter((e) => e.kind === "Income")),
    };
  });
  return {
    wallets,
    all,
    entries,
    expenses,
    spent,
    income,
    net: income - spent,
    bills,
    due,
    pending: sum(due),
    groups,
    budget,
    trend,
    goals: db.goals.filter((g) => g.currency === currency),
    total: wallets.reduce((n, w) => n + balance(w, all), 0),
  };
}
// Three nearest historical months by spending through the same day.
// Estimate remaining spend from their tails, excluding the selected month.
export function forecast(all: Entry[], today: string) {
  const month = today.slice(0, 7),
    day = +today.slice(-2);
  const expenses = all.filter((e) => e.kind === "Expense" && e.date <= today);
  const spent = sum(expenses.filter((e) => e.date.startsWith(month)));
  const samples = Array.from({ length: 12 }, (_, i) => {
    const key = monthOffset(month, -i - 1),
      rows = expenses.filter((e) => e.date.startsWith(key));
    const before = sum(rows.filter((e) => +e.date.slice(-2) <= day));
    return {
      count: rows.length,
      distance: Math.abs(spent - before),
      tail: sum(rows) - before,
    };
  })
    .filter((r) => r.count)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 3);
  if (day === daysIn(month))
    return { estimate: spent, method: "Month complete" };
  if (samples.length === 3)
    return {
      estimate: spent + Math.round(samples.reduce((s, r) => s + r.tail, 0) / 3),
      method: "Local model · 3 similar months",
    };
  if (day >= 5 && spent)
    return {
      estimate: Math.round((spent / day) * daysIn(month)),
      method: "Current daily pace",
    };
  return null;
}
export function reportCSV(db: Ledger, month: string, currency: string) {
  const s = summaryFor(db, currency, month);
  const cell = (v: string | number) =>
    '"' +
    (typeof v === "number"
      ? decimal(v)
      : v.replace(/^(\s*[=+@-])/, "'$1").replaceAll('"', '""')) +
    '"';
  return [
    ["Life OS", month, currency],
    ["Income", s.income],
    ["Expenses", s.spent],
    ["Net", s.net],
    ["Budget", s.budget || "Unset"],
    ["Unpaid bills", s.pending],
    [],
    ["Expense category", "Amount"],
    ...s.groups.map((g) => [g.name, g.amount]),
    [],
    ["Date", "Account", "Kind", "Category", "Description", currency],
    ...s.entries.map((e) => [
      e.date,
      s.wallets.find((w) => w.id === e.wallet)!.name,
      e.kind,
      e.category,
      e.name,
      signed(e),
    ]),
    [],
    ["Due", "Unpaid subscription", "Amount"],
    ...s.due.map((b) => [b.date, b.name, b.amount]),
  ]
    .map((row) => row.map(cell).join(","))
    .join("\r\n");
}
