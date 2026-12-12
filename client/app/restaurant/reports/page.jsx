"use client";

import { useState, useEffect } from "react";
import API from "@/services/api";
import { toast } from "react-hot-toast";
import Sidebar from "../../../components/Sidebar";
import Navbar from "../../../components/Navbar";

export default function RestaurantReportsPage() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    const fetchReports = async () => {
        try {
            const res = await API.get("/restaurant/reports");
            setData(res.data);
        } catch(err) {
            toast.error("Failed to load metrics");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchReports();
        const interval = setInterval(fetchReports, 10000); // Live polling
        return () => clearInterval(interval);
    }, []);

    if (loading) return <div className="p-10 text-center text-slate-600">Loading Restaurant Reports...</div>;
    if (!data) return <div className="p-10 text-center text-slate-600">No data available</div>;

    const { totalSales, dineInSales, takeawaySales, deliverySales, statusSummary, productSales, latestOrders } = data;

    return (
    <div className="flex bg-page min-h-screen text-ink">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col h-screen overflow-hidden">
        <Navbar />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-20">
            <div className="max-w-[1400px] mx-auto">
            <div className="mb-8">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink flex items-center gap-3">
                    <svg className="w-8 h-8 text-ink-soft" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                    Restaurant Operations Dashboard
                </h1>
                <p className="text-slate-600 mt-1">Live metrics and analytics for restaurant sales channels and workflows.</p>
            </div>

            {/* Top KPIs */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 mb-8">
                <div className="glass-card p-6 border-l-4 border-charcoal-600 rounded-xl bg-surface shadow-lg relative overflow-hidden">
                    <p className="font-bold text-slate-600 mb-1">Total Verified Revenue</p>
                    <h3 className="text-3xl font-black text-ink">Rs {totalSales.toLocaleString(undefined, {minimumFractionDigits:2})}</h3>
                </div>
                <div className="glass-card p-6 border-l-4 border-charcoal-600 rounded-xl bg-surface shadow-lg relative overflow-hidden">
                    <p className="font-bold text-slate-600 mb-1">Dine-In Operations</p>
                    <h3 className="text-3xl font-black text-ink">Rs {dineInSales.toLocaleString(undefined, {minimumFractionDigits:2})}</h3>
                </div>
                <div className="glass-card p-6 border-l-4 border-charcoal-600 rounded-xl bg-surface shadow-lg relative overflow-hidden">
                    <p className="font-bold text-slate-600 mb-1">Takeaway Pickups</p>
                    <h3 className="text-3xl font-black text-ink">Rs {takeawaySales.toLocaleString(undefined, {minimumFractionDigits:2})}</h3>
                </div>
                <div className="glass-card p-6 border-l-4 border-charcoal-600 rounded-xl bg-surface shadow-lg relative overflow-hidden">
                    <p className="font-bold text-slate-600 mb-1">Delivery Fulfillment</p>
                    <h3 className="text-3xl font-black text-ink">Rs {deliverySales.toLocaleString(undefined, {minimumFractionDigits:2})}</h3>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
                {/* Status Summary */}
                <div className="glass-card p-6 bg-surface border border-slate-200 rounded-2xl">
                    <h2 className="text-lg font-bold text-ink mb-4">Live Order Status Summary</h2>
                    <ul className="space-y-3">
                        {Object.entries(statusSummary).map(([status, count]) => (
                            <li key={status} className="flex justify-between items-center p-3 rounded-lg bg-inset">
                                <span className={`font-bold ${status === 'Delivered' || status === 'Completed' ? 'text-sage-600' : 'text-slate-700'}`}>{status}</span>
                                <span className="bg-charcoal-600/20 text-ink font-bold px-3 py-1 rounded-full">{count}</span>
                            </li>
                        ))}
                    </ul>
                </div>

                {/* Product wise sales */}
                 <div className="glass-card p-6 bg-surface border border-slate-200 rounded-2xl lg:col-span-2">
                    <h2 className="text-lg font-bold text-ink mb-4">Top Performing Menu Items (By Revenue)</h2>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm text-slate-700">
                            <thead className="bg-inset uppercase text-slate-600 font-bold">
                                <tr>
                                    <th className="px-4 py-3">Product Name</th>
                                    <th className="px-4 py-3 text-center">Items Sold (Completed)</th>
                                    <th className="px-4 py-3 text-right">Revenue Generated</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {productSales.map((ps, idx) => (
                                    <tr key={idx} className="hover:bg-inset">
                                        <td className="px-4 py-3 font-semibold text-ink">{ps.name}</td>
                                        <td className="px-4 py-3 text-center font-bold text-ink">{ps.quantity}</td>
                                        <td className="px-4 py-3 text-right font-mono text-sage-600">Rs {ps.revenue.toLocaleString(undefined, {minimumFractionDigits:2})}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {productSales.length === 0 && <p className="text-center p-6 text-slate-600">No completed product sales data to populate.</p>}
                    </div>
                </div>
            </div>

            {/* Latest Orders History */}
             <div className="glass-card p-6 bg-surface border border-slate-200 rounded-2xl">
                <h2 className="text-lg font-bold text-ink mb-4">Recent Order Snapshot</h2>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-slate-700">
                        <thead className="bg-inset uppercase text-slate-600 font-bold border-b border-slate-200">
                            <tr>
                                <th className="px-4 py-3">Order No</th>
                                <th className="px-4 py-3">Channel</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Total Amount</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                            {latestOrders.map(o => (
                                <tr key={o._id} className="hover:bg-inset">
                                    <td className="px-4 py-3 font-bold">{o.orderNo}</td>
                                    <td className="px-4 py-3">{o.orderType}</td>
                                    <td className="px-4 py-3">
                                        <span className={`px-2 py-0.5 rounded text-xs font-bold bg-slate-200 ${o.status === 'Completed' || o.status === 'Paid' ? 'text-sage-600' : 'text-slate-700'}`}>{o.status}</span>
                                    </td>
                                    <td className="px-4 py-3 text-right font-mono text-ink">Rs {o.totalAmount.toLocaleString(undefined, {minimumFractionDigits:2})}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
            </div>
        </main>
        </div>
        </div>
    );
}
