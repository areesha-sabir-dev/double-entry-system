
"use client";

import { useState, useEffect } from "react";
import API from "../services/api";

export default function TransactionForm() {
  const [amount, setAmount] = useState("");
  const [debitAccountId, setDebitAccountId] = useState("");
  const [creditAccountId, setCreditAccountId] = useState("");
  const [accounts, setAccounts] = useState([]);

  useEffect(() => {
    const fetchAccounts = async () => {
      const res = await API.get("/accounts");
      setAccounts(res.data);
    };
    fetchAccounts();
  }, []);

  const submit = async (e) => {
    e.preventDefault();

    if (!debitAccountId || !creditAccountId || !amount) {
      return alert("Please fill all fields");
    }

    try {
      await API.post("/transactions", {
        description: "Manual Transaction",
        entries: [
          { accountId: debitAccountId, debit: Number(amount), credit: 0 },
          { accountId: creditAccountId, debit: 0, credit: Number(amount) },
        ],
      });
      alert("Transaction Created");
      setAmount("");
    } catch (error) {
      alert(error.response?.data?.message || "Transaction failed");
      console.error(error);
    }
  };

  return (
    <form className="flex flex-col md:flex-row gap-4 bg-surface rounded-2xl shadow-lg p-8 items-center animate-fade-in" onSubmit={submit}>
      <select
        className="border-2 border-charcoal-200 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-charcoal-500 transition-all duration-300 w-60 shadow-sm hover:shadow-md"
        value={debitAccountId}
        onChange={(e) => setDebitAccountId(e.target.value)}
      >
        <option value="">Select Debit Account</option>
        {accounts.map((acc) => (
          <option key={acc._id} value={acc._id}>
            {acc.name} ({acc.type})
          </option>
        ))}
      </select>

      <select
        className="border-2 border-charcoal-200 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-charcoal-500 transition-all duration-300 w-60 shadow-sm hover:shadow-md"
        value={creditAccountId}
        onChange={(e) => setCreditAccountId(e.target.value)}
      >
        <option value="">Select Credit Account</option>
        {accounts.map((acc) => (
          <option key={acc._id} value={acc._id}>
            {acc.name} ({acc.type})
          </option>
        ))}
      </select>

      <input
        type="number"
        placeholder="Amount"
        className="border-2 border-sage-200 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-sage-400 transition-all duration-300 w-40 shadow-sm hover:shadow-md"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
      />

      <button
        type="submit"
        className="bg-gradient-to-r from-sage-600 to-charcoal-600 text-white px-6 py-2 rounded-lg font-bold shadow-lg hover:from-charcoal-600 hover:to-sage-600 transition-all duration-300 transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-sage-400 animate-bounce"
      >
        Add Transaction
      </button>
    </form>
  );
}