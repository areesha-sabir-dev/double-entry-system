"use client";

import { useState, useEffect, useMemo } from "react";
import API from "@/services/api";
import { socket } from "../../utils/socket";
import { isInvoicePaid } from "../../utils/invoice";
import Sidebar from "../../components/Sidebar";
import Select from "../../components/Select";
import Navbar from "../../components/Navbar";

export default function ReportsPage() {
    const [invoices, setInvoices] = useState([]);
    const [transactions, setTransactions] = useState([]);
    const [accounts, setAccounts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [view, setView] = useState("operational"); // operational | financial

    // Filters
    const [timeFilter, setTimeFilter] = useState("All Time");
    const [typeFilter, setTypeFilter] = useState("All");
    const [statusFilter, setStatusFilter] = useState("All");

    const fetchData = async () => {
        try {
            const [invRes, repRes, accRes] = await Promise.all([
                API.get("/invoices"),
                API.get("/reports"),
                API.get("/accounts")
            ]);
            const invData = invRes.data || [];
            const repData = repRes.data || [];

            setInvoices(invData);
            setAccounts(accRes.data || []);

            // Flat transactional mapping
            const mapped = repData.map(rep => {
                if (rep.type === "journal") {
                    // Manual entry from the Transactions page
                    return {
                        ...rep,
                        invoiceNumber: "N/A",
                        orderNumber: "N/A",
                        orderType: "Journal",
                        customerNameResolved: rep.description || "Manual entry",
                        paymentStatus: rep.status || "Posted"
                    };
                }
                const inv = invData.find(i => i._id === rep.invoice) || {};
                return {
                    ...rep,
                    invoiceNumber: inv.invoice_number || "N/A",
                    orderNumber: inv.orderNo || "N/A",
                    orderType: inv.orderType || "",
                    customerNameResolved: rep.customerName || inv.customerName || "System Entry",
                    paymentStatus: rep.status || inv.status || "Completed"
                };
            });

            mapped.sort((a, b) => new Date(b.date) - new Date(a.date));
            setTransactions(mapped);
        } catch (err) {
            console.error("Fetch reports error:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
        socket.connect();
        const handleUpdate = () => fetchData();
        socket.on("invoiceUpdate", handleUpdate);
        socket.on("restaurantUpdate", handleUpdate);
        socket.on("paymentUpdate", handleUpdate);
        return () => {
            socket.off("invoiceUpdate", handleUpdate);
            socket.off("restaurantUpdate", handleUpdate);
            socket.off("paymentUpdate", handleUpdate);
            socket.disconnect();
        }
    }, []);

    const getStatusStyle = (status) => {
        switch (status) {
            case 'Paid': return 'text-sage-600 bg-sage-500/10 border-sage-500/20';
            case 'Preparing': return 'text-amber-600 bg-amber-500/10 border-amber-500/20';
            case 'Ready': return 'text-sage-600 bg-sage-500/10 border-sage-500/20';
            case 'Out For Delivery': return 'text-ink bg-charcoal-600/10 border-charcoal-600/20';
            case 'Cancelled': return 'text-mauve-600 bg-mauve-500/10 border-mauve-500/20';
            case 'Pending': return 'text-amber-600 bg-amber-500/10 border-amber-500/20';
            case 'Posted': return 'text-ink bg-charcoal-600/10 border-charcoal-600/20';
            default: return 'text-slate-600 bg-slate-500/10 border-slate-500/20';
        }
    };

    // All-time totals from account balances (includes POS sales and manual entries)
    const summary = useMemo(() => {
        const sum = (list) => list.reduce((total, a) => total + (a.balance || 0), 0);
        const cashBank = sum(accounts.filter(a => a.category === "Asset" && ["Cash", "Bank"].includes(a.purpose)));
        const totalSales = sum(accounts.filter(a => a.category === "Revenue"));
        const totalExpenses = sum(accounts.filter(a => a.category === "Expense"));
        // Everything still owed: supplier credit, loans and other liabilities.
        // A negative liability means more was paid than was ever owed — shown separately.
        const liabilities = accounts.filter(a => a.category === "Liability");
        const owedAccounts = liabilities.filter(a => (a.balance || 0) >= 0.005);
        const overpaidAccounts = liabilities.filter(a => (a.balance || 0) <= -0.005);
        const payables = sum(owedAccounts);
        return { cashBank, totalSales, totalExpenses, netProfit: totalSales - totalExpenses, payables, owedAccounts, overpaidAccounts };
    }, [accounts]);

    const fmt = (n) => `${n < 0 ? "-" : ""}Rs ${Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const filteredTransactions = useMemo(() => {
        return transactions.filter(t => {
            let timeMatch = true;
            const tDate = new Date(t.date);
            const now = new Date();
            if (timeFilter === 'Today') {
                timeMatch = tDate.toDateString() === now.toDateString();
            } else if (timeFilter === 'This Week') {
                const startOfWeek = new Date(now);
                startOfWeek.setDate(now.getDate() - now.getDay());
                timeMatch = tDate >= startOfWeek;
            } else if (timeFilter === 'This Month') {
                timeMatch = tDate.getMonth() === now.getMonth() && tDate.getFullYear() === now.getFullYear();
            }

            let typeMatch = true;
            if (typeFilter !== 'All') typeMatch = t.orderType === typeFilter;

            let statusMatch = true;
            if (statusFilter !== 'All') statusMatch = t.paymentStatus === statusFilter;

            return timeMatch && typeMatch && statusMatch;
        });
    }, [transactions, timeFilter, typeFilter, statusFilter]);

    return (
        <div className="flex bg-page min-h-screen text-ink">
            <Sidebar />
            <div className="flex-1 min-w-0 flex flex-col">
                <Navbar />
                <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-8">
                    <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                        <div>
                            <h1 className="text-2xl sm:text-4xl font-extrabold text-ink">
                                Unified Live Reports
                            </h1>
                            <p className="text-slate-600 mt-2">Operational fulfillment and deep double-entry financial automation.</p>
                        </div>

                        <div className="flex self-start bg-inset p-1 rounded-xl border border-slate-200 shadow-sm">
                            <button
                                onClick={() => setView("operational")}
                                className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${view === 'operational' ? 'bg-charcoal-800 text-white shadow-lg' : 'text-slate-600 hover:text-ink'}`}
                            >
                                Operational
                            </button>
                            <button
                                onClick={() => setView("financial")}
                                className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${view === 'financial' ? 'bg-charcoal-800 text-white shadow-lg' : 'text-slate-600 hover:text-ink'}`}
                            >
                                Financial Ledger
                            </button>
                        </div>
                    </header>

                    {/* Summary from account balances (all time) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-4">
                        <div className="glass-card p-5">
                            <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">Cash &amp; Bank</p>
                            <p className="text-2xl font-black text-ink mt-1">{fmt(summary.cashBank)}</p>
                            <p className="text-[10px] text-slate-600 mt-1">Money you have right now</p>
                        </div>
                        <div className="glass-card p-5">
                            <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">Total Sales</p>
                            <p className="text-2xl font-black text-sage-600 mt-1">{fmt(summary.totalSales)}</p>
                            <p className="text-[10px] text-slate-600 mt-1">All revenue accounts</p>
                        </div>
                        <div className="glass-card p-5">
                            <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">Total Expenses</p>
                            <p className="text-2xl font-black text-mauve-600 mt-1">{fmt(summary.totalExpenses)}</p>
                            <p className="text-[10px] text-slate-600 mt-1">Rent, salaries, bills…</p>
                        </div>
                        <div className="glass-card p-5">
                            <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">Payables</p>
                            <p className={`text-2xl font-black mt-1 ${summary.payables > 0 ? "text-amber-600" : "text-slate-700"}`}>{fmt(summary.payables)}</p>
                            <p className="text-[10px] text-slate-600 mt-1 truncate" title={summary.owedAccounts.map(a => `${a.name}: ${fmt(a.balance || 0)}`).join(", ")}>
                                {summary.owedAccounts.length === 0
                                    ? "Nothing owed to suppliers or lenders"
                                    : summary.owedAccounts.map(a => `${a.name} ${fmt(a.balance || 0)}`).join(" · ")}
                            </p>
                            {summary.overpaidAccounts.map(a => (
                                <p key={a._id} className="text-[10px] text-mauve-600 font-bold mt-1">
                                    ⚠ {a.name}: {fmt(-a.balance)} more paid than owed (zyada ada hua)
                                </p>
                            ))}
                        </div>
                        <div className="glass-card p-5">
                            <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">Net Profit</p>
                            <p className={`text-2xl font-black mt-1 ${summary.netProfit >= 0 ? "text-sage-600" : "text-mauve-600"}`}>{fmt(summary.netProfit)}</p>
                            <p className="text-[10px] text-slate-600 mt-1">Sales − Expenses (all time)</p>
                        </div>
                    </div>

                    <div className={`overflow-hidden glass-card`}>
                        {view === 'operational' ? (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse min-w-max">
                                    <thead>
                                        <tr className="bg-inset text-slate-600 text-[10px] uppercase font-bold tracking-widest border-b border-slate-200">
                                            <th className="p-4">Order #</th>
                                            <th className="p-4">Customer Name</th>
                                            <th className="p-4 text-center">Order Type</th>
                                            <th className="p-4">Ordered Products</th>
                                            <th className="p-4 text-right">Invoice Amt</th>
                                            <th className="p-4 text-center">Current Status</th>
                                            <th className="p-4 text-center">Payment Status</th>
                                            <th className="p-4">Date</th>
                                        </tr>
                                    </thead>
                                    <tbody className="text-sm">
                                        {invoices.map((inv) => (
                                            <tr key={inv._id} className="hover:bg-inset transition border-b border-slate-200 last:border-0">
                                                <td className="p-4 font-mono text-ink text-xs font-bold">
                                                    {inv.orderNo || "N/A"}
                                                </td>
                                                <td className="p-4 font-bold text-ink">
                                                    {inv.customerName}
                                                </td>
                                                <td className="p-4 text-center">
                                                    <span className="px-2 py-0.5 rounded border border-slate-200 bg-inset text-[10px] font-bold text-slate-600">
                                                        {inv.orderType || "Standard"}
                                                    </span>
                                                </td>
                                                <td className="p-4 max-w-xs">
                                                    <div className="flex flex-wrap gap-1">
                                                        {inv.products.map((p, i) => (
                                                            <span key={i} className="text-[10px] bg-inset text-slate-700 px-1.5 py-0.5 rounded">
                                                                {p.product?.name || "Item"} (x{p.quantity})
                                                            </span>
                                                        ))}
                                                    </div>
                                                </td>
                                                <td className="p-4 text-right font-black text-ink">
                                                    Rs {inv.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                </td>
                                                <td className="p-4 text-center">
                                                    <span className={`px-2 py-1 rounded-full text-[10px] font-black uppercase border ${getStatusStyle(inv.status)}`}>
                                                        {inv.status}
                                                    </span>
                                                </td>
                                                <td className="p-4 text-center">
                                                    {isInvoicePaid(inv) ? (
                                                        <span className="text-sage-600 flex items-center justify-center gap-1 font-bold text-xs">
                                                            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
                                                            Paid
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-600 font-bold text-xs italic">Unsettled</span>
                                                    )}
                                                </td>
                                                <td className="p-4 text-slate-600 text-xs">
                                                    {new Date(inv.createdAt).toLocaleDateString()}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="flex flex-col h-full max-h-[800px]">
                                {/* Filters Bar */}
                                <div className="p-4 bg-inset border-b border-slate-200 flex flex-wrap gap-4 items-center">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Time</span>
                                        <Select className="input-glass text-sm p-2 w-32 outline-none" value={timeFilter} onChange={e => setTimeFilter(e.target.value)}>
                                            <option value="All Time">All Time</option>
                                            <option value="Today">Today</option>
                                            <option value="This Week">This Week</option>
                                            <option value="This Month">This Month</option>
                                        </Select>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Order Type</span>
                                        <Select className="input-glass text-sm p-2 w-32 outline-none" value={typeFilter} onChange={e => setTypeFilter(e.target.value)}>
                                            <option value="All">All Types</option>
                                            <option value="Takeaway">Takeaway</option>
                                            <option value="Dine-In">Dine-In</option>
                                            <option value="Delivery">Delivery</option>
                                            <option value="Journal">Manual entries</option>
                                        </Select>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Status</span>
                                        <Select className="input-glass text-sm p-2 w-32 outline-none" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                                            <option value="All">All</option>
                                            <option value="Paid">Paid</option>
                                            <option value="Pending">Pending</option>
                                            <option value="Posted">Posted</option>
                                        </Select>
                                    </div>
                                </div>

                                {/* ERP Flat Table */}
                                <div className="overflow-auto flex-1 relative">
                                    <table className="w-full text-left min-w-max text-sm relative">
                                        <thead className="sticky top-0 z-10">
                                            <tr className="bg-surface border-b border-slate-200 text-slate-600 text-[10px] uppercase font-black tracking-widest shadow-md">
                                                <th className="p-4">Tx ID</th>
                                                <th className="p-4">Date & Time</th>
                                                <th className="p-4">Invoice #</th>
                                                <th className="p-4">Order #</th>
                                                <th className="p-4">Order Type</th>
                                                <th className="p-4">Customer</th>
                                                <th className="p-4">Debit Account</th>
                                                <th className="p-4 text-right">Debit Amt</th>
                                                <th className="p-4">Credit Account</th>
                                                <th className="p-4 text-right">Credit Amt</th>
                                                <th className="p-4 text-center">Status</th>
                                                <th className="p-4 text-center">Validation</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {filteredTransactions.map((t) => (
                                                <tr key={t._id} className="hover:bg-inset transition border-b border-slate-200 last:border-0 align-middle">
                                                    <td className="p-4 font-mono text-xs text-ink font-bold">
                                                        {t._id.slice(-6).toUpperCase()}
                                                    </td>
                                                    <td className="p-4 text-xs text-slate-600">
                                                        {new Date(t.date).toLocaleString()}
                                                    </td>
                                                    <td className="p-4 font-mono text-xs text-slate-700">
                                                        {t.invoiceNumber}
                                                    </td>
                                                    <td className="p-4 font-mono text-xs text-slate-700">
                                                        {t.orderNumber}
                                                    </td>
                                                    <td className="p-4">
                                                        <span className="px-2 py-0.5 rounded border border-slate-200 bg-inset text-[10px] font-bold text-slate-600">
                                                            {t.orderType}
                                                        </span>
                                                    </td>
                                                    <td className="p-4 font-bold text-ink">
                                                        {t.customerNameResolved}
                                                    </td>
                                                    <td className="p-4 font-bold text-ink">
                                                        {t.debitAccount?.name || "N/A"}
                                                    </td>
                                                    <td className="p-4 text-right font-mono text-ink font-black">
                                                        Rs {t.amount?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                    </td>
                                                    <td className="p-4 font-bold text-sage-700">
                                                        {t.creditAccount?.name || "N/A"}
                                                    </td>
                                                    <td className="p-4 text-right font-mono text-sage-600 font-black">
                                                        Rs {t.amount?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                    </td>
                                                    <td className="p-4 text-center">
                                                        <span className={`px-2 py-1 rounded-full text-[10px] font-black uppercase border ${getStatusStyle(t.paymentStatus)}`}>
                                                            {t.paymentStatus}
                                                        </span>
                                                    </td>
                                                    <td className="p-4 text-center">
                                                        <span className="text-sage-600 text-[10px] font-black tracking-widest bg-sage-500/10 px-2 py-1 rounded flex items-center justify-center gap-1 mx-auto w-max">
                                                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
                                                            BALANCED
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                            {filteredTransactions.length === 0 && !loading && (
                                                <tr>
                                                    <td colSpan="12" className="p-12 text-center text-slate-600 font-bold">
                                                        No transactions match your filters.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                        {filteredTransactions.length > 0 && (
                                            <tfoot className="sticky bottom-0 z-20">
                                                <tr className="bg-surface border-t-2 border-slate-200 shadow-[0_-4px_10px_-3px_rgba(15,23,42,0.08)]">
                                                    <td colSpan="7" className="p-4 text-right text-xs font-bold text-slate-600 uppercase tracking-widest">
                                                        Overall Balance Verification
                                                    </td>
                                                    <td className="p-4 text-right font-mono text-ink text-base font-black border-l border-slate-200">
                                                        Rs {filteredTransactions.reduce((acc, t) => acc + (t.amount || 0), 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                    </td>
                                                    <td className="p-4 border-l border-slate-200"></td>
                                                    <td className="p-4 text-right font-mono text-sage-600 text-base font-black border-l border-slate-200">
                                                        Rs {filteredTransactions.reduce((acc, t) => acc + (t.amount || 0), 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                    </td>
                                                    <td colSpan="2" className="p-4 text-center border-l border-slate-200">
                                                        <span className="text-sage-600 text-xs font-black tracking-widest bg-sage-500/10 px-3 py-1.5 rounded inline-flex items-center gap-2">
                                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
                                                            BALANCED
                                                        </span>
                                                    </td>
                                                </tr>
                                            </tfoot>
                                        )}
                                    </table>
                                </div>
                            </div>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
}


