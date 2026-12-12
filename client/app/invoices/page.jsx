"use client";

import { useState, useEffect, useMemo } from "react";
import API from "@/services/api";
import { socket } from "../../utils/socket";
import { isInvoicePaid, isInvoiceOutstanding } from "../../utils/invoice";
import Sidebar from "../../components/Sidebar";
import Navbar from "../../components/Navbar";

import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  Filler
} from "chart.js";
import { Doughnut } from "react-chartjs-2";

ChartJS.register(ArcElement, Tooltip, Legend, Filler);

export default function InvoicesPage() {
  const [products, setProducts] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [selectedItems, setSelectedItems] = useState([]);
  const [customerName, setCustomerName] = useState("");
  const [loading, setLoading] = useState(false);

  const getStatusStyle = (status) => {
    switch(status) {
        case 'Paid': return 'badge-paid bg-sage-500/20 text-sage-600 border-sage-500/30';
        case 'Completed': return 'badge-paid bg-sage-500/20 text-sage-600 border-sage-500/30';
        case 'Delivered': return 'bg-charcoal-600/20 text-ink border-charcoal-600/30 rounded px-2 hover:bg-charcoal-600/30 font-bold text-xs';
        case 'Preparing': return 'bg-amber-500/20 text-amber-600 border-amber-500/30 rounded px-2 font-bold text-xs';
        case 'Ready': return 'bg-sage-500/20 text-sage-600 border-sage-500/30 rounded px-2 font-bold text-xs';
        case 'Cancelled': return 'bg-mauve-500/20 text-mauve-600 border-mauve-500/30 rounded px-2 font-bold text-xs';
        default: return 'badge-pending bg-slate-500/20 text-slate-700 border-slate-500/30';
    }
  };

  const getTypeStyle = (type) => {
      switch(type) {
          case 'Dine-In': return 'text-ink bg-charcoal-600/10 border-charcoal-600/20';
          case 'Takeaway': return 'text-ink bg-charcoal-600/10 border-charcoal-600/20';
          case 'Delivery': return 'text-ink bg-charcoal-600/10 border-charcoal-600/20';
          default: return 'text-slate-600 bg-slate-500/10 border-slate-500/20';
      }
  };

  const fetchProducts = async () => {
    try {
      const res = await API.get("/products");
      setProducts(res.data);
    } catch (err) {
      console.error("Fetch products error:", err);
    }
  };

  const fetchInvoices = async () => {
    try {
      const res = await API.get("/invoices");
      setInvoices(res.data);
    } catch (err) {
      console.error("Fetch invoices error:", err);
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchInvoices();

    socket.connect();
    socket.on("productUpdate", () => fetchProducts());
    socket.on("invoiceUpdate", () => fetchInvoices());
    socket.on("paymentUpdate", () => fetchInvoices());

    return () => {
      socket.off("productUpdate");
      socket.off("invoiceUpdate");
      socket.off("paymentUpdate");
      socket.disconnect();
    };
  }, []);

  const toggleProduct = (product) => {
    const existing = selectedItems.find(i => i.product === product._id);
    if (existing) {
      setSelectedItems(selectedItems.filter(i => i.product !== product._id));
    } else {
      setSelectedItems([...selectedItems, { product: product._id, name: product.name, price: product.price, quantity: 1 }]);
    }
  };

  const updateQuantity = (productId, qty) => {
    setSelectedItems(selectedItems.map(i => i.product === productId ? { ...i, quantity: Math.max(1, qty) } : i));
  };

  const invoiceAmount = useMemo(() => {
    return selectedItems.reduce((acc, curr) => acc + (curr.price * curr.quantity), 0);
  }, [selectedItems]);

  const stats = useMemo(() => {
    const paid = invoices.filter(isInvoicePaid).reduce((sum, i) => sum + i.totalAmount, 0);
    const pending = invoices.filter(isInvoiceOutstanding).reduce((sum, i) => sum + i.totalAmount, 0);
    return { paid, pending, total: paid + pending, count: invoices.length };
  }, [invoices]);

  const chartData = {
    labels: ['Paid', 'Pending'],
    datasets: [
      {
        data: [stats.paid, stats.pending],
        backgroundColor: ['#4F6A5B', '#B96B12'],
        borderColor: ['#E2E8F0', '#E2E8F0'],
        borderWidth: 2,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'right', labels: { color: '#5C6369' } }
    },
    cutout: '70%'
  };

  const createInvoice = async () => {
    if (!customerName) return alert("Please enter customer name");
    if (selectedItems.length === 0) return alert("Please select at least one product");

    setLoading(true);
    try {
      await API.post("/invoices/create", {
        customerName,
        products: selectedItems
      });
      setCustomerName("");
      setSelectedItems([]);
      alert("Invoice Created Successfully!");
    } catch (err) {
      alert("Error creating invoice: " + (err.response?.data?.message || err.message));
    } finally {
      setLoading(false);
    }
  };

  const receivePayment = async (invoiceId) => {
    try {
      await API.post("/payments/pay", { invoiceId });
      alert("Payment Received!");
    } catch (err) {
      alert("Error receiving payment: " + (err.response?.data?.message || err.message));
    }
  };

  return (
    <div className="flex bg-page min-h-screen text-ink">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col h-screen overflow-hidden">
        <Navbar />
        <main className="p-4 sm:p-6 lg:p-8 space-y-8 flex-1 overflow-y-auto w-full pb-20">
          <header>
            <h1 className="text-2xl sm:text-4xl font-extrabold text-ink">
              Invoices & Billing
            </h1>
            <p className="text-slate-600 mt-2">Manage billing and track revenue collection.</p>
          </header>

          {/* Analytics Summary */}
          {invoices.length > 0 && (
             <div className="grid lg:grid-cols-3 gap-6">
               <div className="glass-card p-6 flex items-center justify-between group overflow-hidden relative">
                  <div className="absolute -right-4 -top-4 w-24 h-24 bg-charcoal-600/10 rounded-full blur-2xl group-hover:bg-charcoal-600/20 transition-all"></div>
                  <div>
                    <p className="text-sm font-bold text-slate-600 mb-1">Total Invoiced</p>
                    <h3 className="text-3xl font-black text-ink">Rs {stats.total.toLocaleString()}</h3>
                    <p className="text-xs text-slate-600 mt-2">{stats.count} Total Invoices</p>
                  </div>
               </div>
               <div className="glass-card p-6 flex flex-col justify-center group overflow-hidden relative">
                  <div className="absolute -right-4 -top-4 w-24 h-24 bg-sage-500/10 rounded-full blur-2xl group-hover:bg-sage-500/20 transition-all"></div>
                  <div>
                    <p className="text-sm font-bold text-slate-600 mb-1">Collected Revenue (Paid)</p>
                    <h3 className="text-3xl font-black text-sage-600">Rs {stats.paid.toLocaleString()}</h3>
                  </div>
               </div>
               <div className="glass-card p-6 flex items-center gap-6">
                  <div className="h-24 w-24 flex-shrink-0">
                    <Doughnut data={chartData} options={chartOptions} />
                  </div>
                  <div>
                     <p className="text-sm font-bold text-slate-600 mb-1">Uncollected (Pending)</p>
                     <h3 className="text-2xl font-black text-amber-600">Rs {stats.pending.toLocaleString()}</h3>
                  </div>
               </div>
             </div>
          )}

          <div className="grid grid-cols-1 gap-8 items-start">
            {/* Creation Section Removed per requirement */}
            
            {/* List Section */}
            <section className="space-y-6">
              <h2 className="text-xl font-semibold px-2">Generated System Invoices</h2>
              <div className="space-y-4 max-h-[800px] overflow-y-auto pr-2">
                {invoices.map(inv => (
                  <div key={inv._id} className="glass-card p-6 group relative">
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-3">
                          <h3 className="font-bold text-ink text-xl">{inv.customerName}</h3>
                          <span className={`${getStatusStyle(inv.status)} px-2 py-0.5 rounded border text-xs font-bold`}>
                             {inv.status}
                          </span>
                          {inv.status !== "Paid" && (
                            <span className={`px-2 py-0.5 rounded border text-xs font-bold ${isInvoicePaid(inv) ? "bg-sage-500/20 text-sage-600 border-sage-500/30" : "bg-amber-500/20 text-amber-600 border-amber-500/30"}`}>
                               {isInvoicePaid(inv) ? "Paid" : "Unpaid"}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2 mt-2 items-center">
                            <span className={`text-[10px] uppercase font-bold px-1.5 py-0.5 rounded border ${getTypeStyle(inv.orderType || 'Standard')}`}>
                                {inv.orderType || "Standard"}
                            </span>
                            <span className="text-[10px] bg-inset text-slate-600 px-1.5 py-0.5 rounded border border-slate-200">
                               Inv #{inv.invoice_number || inv._id.slice(-6).toUpperCase()}
                            </span>
                            {inv.orderNo && (
                                <span className="text-[10px] bg-charcoal-600/10 text-ink px-1.5 py-0.5 rounded border border-charcoal-600/20 font-mono">
                                   Order: {inv.orderNo}
                                </span>
                            )}
                            <p className="text-xs text-slate-600 ml-2">• {new Date(inv.createdAt).toLocaleDateString()} {new Date(inv.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-black text-ink">Rs {inv.totalAmount.toLocaleString(undefined, {minimumFractionDigits: 2})}</p>
                        <p className="text-[10px] text-slate-600 uppercase mt-1">Total Amount Payable</p>
                      </div>
                    </div>
                    
                    <div className="mt-6 p-4 bg-inset rounded-xl border border-slate-200">
                       <p className="text-xs font-bold text-slate-600 uppercase tracking-widest mb-3">Ordered Products</p>
                       <div className="space-y-2">
                         {inv.products.map((p, idx) => (
                           <div key={idx} className="flex justify-between items-center text-sm">
                             <div className="flex items-center gap-3">
                                <span className="w-6 h-6 flex items-center justify-center bg-charcoal-600/10 text-ink rounded text-[10px] font-bold">x{p.quantity}</span>
                                <span className="text-slate-700 font-medium">{p.product?.name || "Premium Product Item"}</span>
                             </div>
                             <span className="text-slate-600 font-mono text-xs">Rs {(p.price * p.quantity).toLocaleString()}</span>
                           </div>
                         ))}
                       </div>
                    </div>
                  </div>
                ))}
                {invoices.length === 0 && (
                   <p className="text-center text-slate-600 py-20 glass-card">No invoices found. Place an order in the POS terminal to generate one.</p>
                )}
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
