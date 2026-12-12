"use client";

import { useState, useEffect, useMemo } from "react";
import API from "@/services/api";
import { socket } from "../../utils/socket";
import { isInvoicePaid, isInvoiceOutstanding } from "../../utils/invoice";
import Sidebar from "../../components/Sidebar";
import Navbar from "../../components/Navbar";
import Link from "next/link";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler
} from "chart.js";
import { Line, Doughnut } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler
);

export default function Dashboard() {
  const [stats, setStats] = useState({
    totalSales: 0,
    totalPending: 0,
    productsCount: 0,
    cashBalance: 0,
  });
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      const [invRes, prodRes, accRes, transRes] = await Promise.all([
        API.get("/invoices"),
        API.get("/products"),
        API.get("/accounts"),
        API.get("/transactions"),
      ]);

      const invs = invRes.data || [];
      const prods = prodRes.data || [];
      const accs = accRes.data || [];
      const trans = transRes.data || [];

      const totalSales = invs.filter(isInvoicePaid).reduce((acc, inv) => acc + inv.totalAmount, 0);
      const totalPending = invs
        .filter(isInvoiceOutstanding)
        .reduce((acc, inv) => acc + inv.totalAmount, 0);

      // Every cash and bank account together, the same total as on the Reports page
      const cashBalance = accs
        .filter((a) => a.category === "Asset" && ["Cash", "Bank"].includes(a.purpose))
        .reduce((sum, a) => sum + (a.balance || 0), 0);

      setStats({
        totalSales,
        totalPending,
        productsCount: prods.length,
        cashBalance,
      });

      setInvoices(invs);
      setRecentTransactions(trans.slice(0, 6)); // Top 6
    } catch (err) {
      console.error("Dashboard fetch error", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    socket.connect();
    
    const handleUpdate = () => fetchData();
    socket.on("invoiceUpdate", handleUpdate);
    socket.on("paymentUpdate", handleUpdate);
    socket.on("productUpdate", handleUpdate);

    return () => {
      socket.off("invoiceUpdate", handleUpdate);
      socket.off("paymentUpdate", handleUpdate);
      socket.off("productUpdate", handleUpdate);
      socket.disconnect();
    };
  }, []);

  const chartData = useMemo(() => {
    // Generate simple last 7 days chart from invoices
    const labels = [];
    const data = [];
    const now = new Date();
    
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(now.getDate() - i);
      labels.push(d.toLocaleDateString("en-US", { weekday: "short" }));
      
      const dayTotal = invoices.filter(inv => {
        const invDate = new Date(inv.createdAt);
        return invDate.getDate() === d.getDate() && invDate.getMonth() === d.getMonth();
      }).reduce((acc, inv) => acc + inv.totalAmount, 0);
      data.push(dayTotal);
    }
    
    return {
      labels,
      datasets: [
        {
          label: 'Daily Invoice Volume (Rs)',
          data: data,
          borderColor: '#2F3437',
          backgroundColor: 'rgba(47, 52, 55, 0.08)',
          tension: 0.4,
          fill: true,
        }
      ]
    };
  }, [invoices]);

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
    },
    scales: {
      x: { grid: { display: false, color: "#e2e8f0" }, ticks: { color: "#7B8288" } },
      y: { grid: { color: "#EEF1F5" }, ticks: { color: "#7B8288" } }
    }
  };

  return (
    <div className="flex bg-page min-h-screen text-ink font-sans">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col h-screen overflow-hidden">
        <Navbar />
        <main className="p-4 sm:p-6 lg:p-8 overflow-y-auto flex-1 space-y-8 pb-20">
          
          <header className="flex items-end justify-between">
            <div>
              <h1 className="text-2xl sm:text-4xl font-extrabold text-ink tracking-tight">
                Dashboard Overview
              </h1>
              <p className="text-slate-600 mt-2">Welcome back. Here is what&apos;s happening with your finances today.</p>
            </div>
            
            <div></div>
          </header>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="glass-card p-6 relative overflow-hidden group">
              <div className="absolute -right-4 -top-4 w-24 h-24 bg-sage-500/10 rounded-full blur-2xl group-hover:bg-sage-500/20 transition-all"></div>
              <p className="text-sm font-bold text-slate-600 mb-1">Total Received</p>
              <h3 className="text-3xl font-black text-sage-600">Rs {stats.totalSales.toLocaleString()}</h3>
            </div>
            
            <div className="glass-card p-6 relative overflow-hidden group">
              <div className="absolute -right-4 -top-4 w-24 h-24 bg-amber-500/10 rounded-full blur-2xl group-hover:bg-amber-500/20 transition-all"></div>
              <p className="text-sm font-bold text-slate-600 mb-1">Pending Receivables</p>
              <h3 className="text-3xl font-black text-amber-600">Rs {stats.totalPending.toLocaleString()}</h3>
            </div>

            <div className="glass-card p-6 relative overflow-hidden group">
              <div className="absolute -right-4 -top-4 w-24 h-24 bg-charcoal-600/10 rounded-full blur-2xl group-hover:bg-charcoal-600/20 transition-all"></div>
              <p className="text-sm font-bold text-slate-600 mb-1">Available Cash/Bank</p>
              <h3 className="text-3xl font-black text-ink">Rs {stats.cashBalance.toLocaleString()}</h3>
            </div>

            <div className="glass-card p-6 relative overflow-hidden group">
              <div className="absolute -right-4 -top-4 w-24 h-24 bg-charcoal-600/10 rounded-full blur-2xl group-hover:bg-charcoal-600/20 transition-all"></div>
              <p className="text-sm font-bold text-slate-600 mb-1">Products in Stock</p>
              <h3 className="text-3xl font-black text-ink">{stats.productsCount}</h3>
            </div>
          </div>
          <div className="grid lg:grid-cols-3 gap-8">
            {/* Chart Section */}
            <div className="lg:col-span-3 glass-card p-6 flex flex-col min-h-[400px]">
              <h2 className="text-lg font-bold text-ink mb-6">Revenue Activity (Last 7 Days)</h2>
              <div className="flex-1 w-full h-[300px]">
                {!loading && <Line data={chartData} options={chartOptions} />}
              </div>
            </div>
          </div>

        </main>
      </div>
    </div>
  );
}
