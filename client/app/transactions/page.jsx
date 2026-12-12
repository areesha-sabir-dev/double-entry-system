"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import API from "@/services/api";
import { socket } from "../../utils/socket";
import Sidebar from "../../components/Sidebar";
import Select from "../../components/Select";
import Navbar from "../../components/Navbar";

// ---------- Account helpers ----------

const isDebitNormal = (acc) =>
  acc.normalBalance ? acc.normalBalance === "Debit" : ["Asset", "Expense"].includes(acc.category);

// Debiting raises debit-normal accounts; crediting raises credit-normal ones.
const balanceChange = (acc, side, amount) =>
  (side === "debit") === isDebitNormal(acc) ? amount : -amount;

const isMoney = (a) => a.category === "Asset" && ["Cash", "Bank"].includes(a.purpose);
const isCash = (a) => a.category === "Asset" && a.purpose === "Cash";
const isBank = (a) => a.category === "Asset" && a.purpose === "Bank";
const isExpense = (a) => a.category === "Expense";
const isRevenue = (a) => a.category === "Revenue";
const isEquity = (a) => a.category === "Equity";
const isPayable = (a) => a.purpose === "Accounts Payable";
const isLiability = (a) => a.category === "Liability";
const isLoan = (a) => a.category === "Liability" && a.purpose === "Loan";
const isReceivable = (a) => a.purpose === "Accounts Receivable";
const isInventory = (a) => a.category === "Asset" && a.purpose === "Inventory";
const nameHas = (word) => (a) => a.name.toLowerCase().includes(word);
const any = () => true;

// ---------- Transaction types ----------
// Each type says which accounts belong on the debit and credit side,
// which one to pick automatically, and how to describe the entry.

const TRANSACTION_TYPES = [
  {
    id: "expense",
    label: "I paid a bill or expense",
    help: "For example rent, salary, electricity or repairs, paid in cash or from the bank.",
    debit: { label: "What did you pay for?", filter: isExpense, missing: "an Expense account (for example Rent)" },
    credit: { label: "Where did the money come from?", filter: isMoney, prefer: isCash, missing: "a Cash or Bank account" },
    describe: (d, c) => `${d} paid from ${c}`
  },
  {
    id: "stock",
    label: "I bought stock and paid now",
    help: "Kitchen items or raw material that you paid for right away.",
    debit: { label: "What did you buy?", filter: (a) => isInventory(a) || isExpense(a), prefer: isInventory, missing: "an Inventory or Purchases account" },
    credit: { label: "Where did the money come from?", filter: isMoney, prefer: isCash, missing: "a Cash or Bank account" },
    describe: (d, c) => `${d} bought, paid from ${c}`
  },
  {
    id: "investment",
    label: "The owner put money in",
    help: "Also use this to enter the money you already have when you start (for example cash in the drawer).",
    debit: { label: "Where did the money go?", filter: isMoney, prefer: isCash, missing: "a Cash or Bank account" },
    credit: { label: "Owner's account", filter: isEquity, prefer: nameHas("capital"), missing: "an Equity account (for example Owner's Capital)" },
    describe: (d) => `Owner put money into ${d}`
  },
  {
    id: "withdrawal",
    label: "The owner took money out",
    help: "Money the owner took from the business for personal use.",
    debit: { label: "Owner's account", filter: isEquity, prefer: nameHas("drawing"), missing: "an Equity account (for example Owner's Drawings)" },
    credit: { label: "Where did the money come from?", filter: isMoney, prefer: isCash, missing: "a Cash or Bank account" },
    describe: (d, c) => `Owner took money from ${c}`
  },
  {
    id: "deposit",
    label: "I put cash in the bank",
    help: "Moving cash from the drawer into the bank.",
    debit: { label: "Which bank?", filter: isBank, missing: "a Bank account" },
    credit: { label: "Which cash account?", filter: isCash, missing: "a Cash account" },
    describe: (d, c) => `Cash moved from ${c} to ${d}`
  },
  {
    id: "bankWithdraw",
    label: "I took cash out of the bank",
    help: "Taking money out of the bank and putting it in the drawer.",
    debit: { label: "Which cash account?", filter: isCash, missing: "a Cash account" },
    credit: { label: "Which bank?", filter: isBank, missing: "a Bank account" },
    describe: (d, c) => `Cash taken out of ${c} into ${d}`
  },
  {
    id: "income",
    label: "I got other income",
    help: "Money earned outside the POS, for example catering or delivery charges.",
    debit: { label: "Where did the money go?", filter: isMoney, prefer: isCash, missing: "a Cash or Bank account" },
    credit: { label: "What kind of income?", filter: isRevenue, missing: "a Revenue account" },
    describe: (d, c) => `${c} received into ${d}`
  },
  {
    id: "customerPaid",
    label: "A customer paid what they owed",
    help: "A customer paying back money they owed you.",
    debit: { label: "Where did the money go?", filter: isMoney, prefer: isCash, missing: "a Cash or Bank account" },
    credit: { label: "Money customers owe you", filter: isReceivable, missing: "an Accounts Receivable account" },
    describe: (d) => `Customer payment received into ${d}`
  },
  {
    id: "buyOnCredit",
    label: "I bought something and will pay later",
    help: "You got the goods or service now and will pay the supplier later.",
    debit: { label: "What did you buy?", filter: (a) => isInventory(a) || isExpense(a), prefer: isInventory, missing: "an Inventory or Expense account" },
    credit: { label: "Who do you owe?", filter: isPayable, missing: "an Accounts Payable account" },
    describe: (d) => `${d} bought, to pay later`
  },
  {
    id: "paySupplier",
    label: "I paid a supplier what I owed",
    help: "Paying back money you owed a supplier.",
    debit: { label: "Who did you pay?", filter: isPayable, missing: "an Accounts Payable account" },
    credit: { label: "Where did the money come from?", filter: isMoney, prefer: isCash, missing: "a Cash or Bank account" },
    describe: (d, c) => `Supplier paid from ${c}`
  },
  {
    id: "loanTaken",
    label: "I took a loan",
    help: "You borrowed money from a person or a bank.",
    debit: { label: "Where did the money go?", filter: isMoney, prefer: isCash, missing: "a Cash or Bank account" },
    credit: { label: "Which loan?", filter: isLiability, prefer: [isLoan, nameHas("loan")], missing: "a Liability account with purpose Loan" },
    describe: (d, c) => `Loan received into ${d} (${c})`
  },
  {
    id: "loanRepaid",
    label: "I paid back a loan",
    help: "Paying back money you borrowed.",
    debit: { label: "Which loan?", filter: isLiability, prefer: [isLoan, nameHas("loan")], missing: "a Liability account with purpose Loan" },
    credit: { label: "Where did the money come from?", filter: isMoney, prefer: isCash, missing: "a Cash or Bank account" },
    describe: (d, c) => `Loan paid back from ${c} (${d})`
  },
  {
    id: "custom",
    label: "Something else (choose accounts myself)",
    help: "Choose both accounts yourself.",
    debit: { label: "Account that goes up (debit)", filter: any, missing: "an account" },
    credit: { label: "Account that pays (credit)", filter: any, missing: "an account" },
    describe: () => "Manual entry"
  }
];

// Pick the preferred account (prefer may be a list, tried in order),
// or the only candidate; otherwise let the user choose.
const autoPick = (candidates, prefer) => {
  for (const test of [prefer].flat().filter(Boolean)) {
    const preferred = candidates.find(test);
    if (preferred) return preferred._id;
  }
  return candidates.length === 1 ? candidates[0]._id : "";
};

const money = (n) => {
  const value = Number(n || 0);
  return `${value < 0 ? "-" : ""}Rs ${Math.abs(value).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
};

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Form State ("" means "use the automatic choice")
  const [typeId, setTypeId] = useState("expense");
  const [description, setDescription] = useState("");
  const [debitChoice, setDebitChoice] = useState("");
  const [creditChoice, setCreditChoice] = useState("");
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchData = async () => {
    try {
      const [transRes, accRes] = await Promise.all([
        API.get("/transactions"),
        API.get("/accounts")
      ]);
      setTransactions(transRes.data);
      setAccounts(accRes.data);
    } catch (err) {
      console.error("Fetch data error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    socket.connect();

    const handleUpdate = () => fetchData();
    socket.on("paymentUpdate", handleUpdate);
    socket.on("invoiceUpdate", handleUpdate);

    return () => {
      socket.off("paymentUpdate", handleUpdate);
      socket.off("invoiceUpdate", handleUpdate);
      socket.disconnect();
    };
  }, []);

  // ---------- Derived form state ----------
  const type = TRANSACTION_TYPES.find(t => t.id === typeId);
  const activeAccounts = accounts.filter(a => a.status === "Active");
  const debitOptions = activeAccounts.filter(type.debit.filter);
  const creditOptions = activeAccounts.filter(type.credit.filter);

  const debitAccountId = debitChoice || autoPick(debitOptions, type.debit.prefer);
  const creditAccountId = creditChoice || autoPick(creditOptions.filter(a => a._id !== debitAccountId), type.credit.prefer);
  const debitAccount = accounts.find(a => a._id === debitAccountId);
  const creditAccount = accounts.find(a => a._id === creditAccountId);

  const amountNumber = Number(amount);
  const amountValid = amount !== "" && Number.isFinite(amountNumber) && amountNumber > 0;
  const autoDescription = debitAccount && creditAccount
    ? type.describe(debitAccount.name, creditAccount.name)
    : "";

  const changeType = (id) => {
    setTypeId(id);
    setDebitChoice("");
    setCreditChoice("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!debitAccountId || !creditAccountId) {
      return alert("Please choose both accounts.");
    }
    if (debitAccountId === creditAccountId) {
      return alert("Please choose two different accounts.");
    }
    if (!amountValid) {
      return alert("Please enter an amount more than zero.");
    }

    setSubmitting(true);
    try {
      await API.post("/transactions", {
        description: description.trim() || autoDescription,
        entries: [
          { accountId: debitAccountId, debit: amountNumber, credit: 0 },
          { accountId: creditAccountId, debit: 0, credit: amountNumber },
        ]
      });
      alert("Saved!");
      setDescription("");
      setDebitChoice("");
      setCreditChoice("");
      setAmount("");
      fetchData();
    } catch (err) {
      alert("Could not save: " + (err.response?.data?.message || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  const renderAccountSelect = (side, options, value, setValue) => {
    const sideInfo = type[side];
    const isDebit = side === "debit";
    return (
      <div>
        <label className="flex items-center justify-between gap-2 text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
          <span>{sideInfo.label}</span>
          {/* Same Debit/Credit look as the Normal Balance choice on the Accounts page */}
          <span className={`shrink-0 px-2 py-0.5 rounded-md border text-[10px] ${isDebit ? "border-charcoal-600 bg-charcoal-600/10 text-ink" : "border-mauve-500 bg-mauve-500/10 text-mauve-600"}`}>{isDebit ? "Debit" : "Credit"}</span>
        </label>
        {options.length === 0 && !loading ? (
          <p className="text-xs text-amber-600 bg-amber-500/10 border border-amber-500/20 rounded-lg p-3">
            You don&apos;t have this account yet. First make {sideInfo.missing} on the{" "}
            <Link href="/accounts" className="underline font-bold">Accounts page</Link>.
          </p>
        ) : (
          <Select className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-inset text-ink placeholder-slate-500 focus:outline-none focus:border-charcoal-600 transition" value={value} onChange={(e) => setValue(e.target.value)}>
            <option value="">-- Choose an account --</option>
            {options.map(acc => (
              <option key={acc._id} value={acc._id}>
                {acc.name} (now {money(acc.balance)})
              </option>
            ))}
          </Select>
        )}
      </div>
    );
  };

  // Explain a balance that would drop below zero (usually a mistake)
  const negativeWarning = (acc, before, after) => {
    if (after > -0.005) return null;
    if (acc.category === "Liability") {
      return before > 0
        ? `You only owe ${money(before)} on "${acc.name}". You are paying ${money(-after)} too much.`
        : `You don't owe anything on "${acc.name}". First add what you owe ("I bought something and will pay later" or "I took a loan").`;
    }
    if (acc.category === "Asset") {
      return `"${acc.name}" only has ${money(before)}. It would go below zero.`;
    }
    return `"${acc.name}" would go below zero.`;
  };

  const renderPreviewRow = (acc, side) => {
    const change = balanceChange(acc, side, amountNumber);
    const before = acc.balance || 0;
    const after = before + change;
    const warning = negativeWarning(acc, before, after);
    return (
      <div className="space-y-1">
      <div className="flex items-center justify-between text-sm">
        <span className="text-slate-700 font-semibold">
          {acc.name} <span className="text-[10px] text-slate-600 uppercase">({side})</span>
        </span>
        <span className="font-mono">
          <span className="text-slate-600">{money(before)} → </span>
          <span className={change >= 0 ? "text-sage-600 font-bold" : "text-mauve-600 font-bold"}>
            {money(after)} {change >= 0 ? "▲" : "▼"}
          </span>
        </span>
      </div>
      {warning && <p className="text-xs text-amber-600 font-semibold">⚠ {warning}</p>}
      </div>
    );
  };

  return (
    <div className="flex bg-page min-h-screen text-ink">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        <Navbar />
        <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-12">

          <header>
            <h1 className="text-2xl sm:text-4xl font-extrabold text-ink">
              Transactions
            </h1>
            <p className="text-slate-600 mt-2">Write down money that comes in or goes out outside the POS, like rent, bills, owner money or bank deposits.</p>
          </header>

          <div className="grid lg:grid-cols-3 gap-8 items-start">

            {/* Create Transaction Form */}
            <section className="glass-card p-6 space-y-6">
              <h2 className="text-xl font-semibold flex items-center gap-2">
                <span className="h-2 w-2 bg-charcoal-600 rounded-full animate-pulse"></span>
                Add a transaction
              </h2>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">What happened?</label>
                  <Select className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-inset text-ink placeholder-slate-500 focus:outline-none focus:border-charcoal-600 transition" value={typeId} onChange={(e) => changeType(e.target.value)}>
                    {TRANSACTION_TYPES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </Select>
                  <p className="text-xs text-slate-600 mt-1">{type.help}</p>
                </div>

                {renderAccountSelect("debit", debitOptions, debitAccountId, setDebitChoice)}
                {renderAccountSelect("credit", creditOptions, creditAccountId, setCreditChoice)}

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Amount (Rs)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-inset text-ink placeholder-slate-500 focus:outline-none focus:border-charcoal-600 transition text-lg font-bold"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                    Note <span className="text-slate-500 normal-case font-semibold">(optional)</span>
                  </label>
                  <input
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-inset text-ink placeholder-slate-500 focus:outline-none focus:border-charcoal-600 transition"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={autoDescription || "For example: Rent for December"}
                  />
                  {autoDescription && !description && (
                    <p className="text-xs text-slate-500 mt-1">If you leave this empty, it will say: &quot;{autoDescription}&quot;</p>
                  )}
                </div>

                {/* Preview of the effect on balances */}
                {debitAccount && creditAccount && amountValid && debitAccountId !== creditAccountId && (
                  <div className="p-4 rounded-xl bg-inset border border-slate-200 space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-600">After you save</p>
                    {renderPreviewRow(debitAccount, "debit")}
                    {renderPreviewRow(creditAccount, "credit")}
                  </div>
                )}

                <button type="submit" disabled={submitting} className="w-full btn-primary mt-4 bg-charcoal-800 hover:bg-charcoal-600 shadow-charcoal-600/20">
                  {submitting ? "Saving..." : "Save"}
                </button>
              </form>
            </section>

            {/* List */}
            <section className="lg:col-span-2 space-y-6">
              <h2 className="text-xl font-semibold px-2">Past transactions</h2>
              <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2">
                {transactions.map(t => {
                  // Show whether this line raised or lowered the account's balance
                  const increased = t.account ? balanceChange(t.account, t.type, 1) > 0 : t.type === "debit";
                  return (
                    <div key={t._id} className="glass-card p-5 group relative overflow-hidden flex justify-between items-center">
                      <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-transparent via-slate-500 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>

                      <div>
                        <p className="text-xs text-slate-600 mb-1">{new Date(t.date).toLocaleString()}</p>
                        <h3 className="text-sm font-bold text-ink">{t.description || "Automatic entry"}</h3>
                        <div className="mt-2 flex items-center gap-2">
                          <span className="text-xs text-slate-600">Account:</span>
                          <span className="px-2 py-0.5 bg-inset rounded text-xs text-slate-700 border border-slate-200">{t.account?.name || "Unknown"}</span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${t.type === 'debit' ? 'bg-charcoal-600/20 text-ink' : 'bg-mauve-500/20 text-mauve-600'}`}>
                          {t.type}
                        </span>
                        <p className={`text-xl font-black mt-2 ${increased ? 'text-sage-600' : 'text-mauve-600'}`}>
                          {increased ? '+' : '−'}{money(t.amount)}
                        </p>
                        <p className="text-[10px] text-slate-600 mt-0.5">{increased ? "balance went up" : "balance went down"}</p>
                      </div>
                    </div>
                  );
                })}
                {transactions.length === 0 && !loading && (
                  <p className="text-slate-600 text-center py-12 glass-card">No transactions yet.</p>
                )}
              </div>
            </section>

          </div>
        </main>
      </div>
    </div>
  );
}
