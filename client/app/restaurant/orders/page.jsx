"use client";

import { useState, useEffect, useCallback } from "react";
import API from "@/services/api";
import { toast } from "react-hot-toast";
import Sidebar from "../../../components/Sidebar";
import Navbar from "../../../components/Navbar";

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);

  const fetchOrders = useCallback(() =>
    API.get("/restaurant/orders")
      .then(({ data }) => setOrders(data))
      .catch(() => toast.error("Failed to load orders")), []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const getTypeStyle = (type) => {
      switch(type) {
          case 'Dine-In': return 'bg-charcoal-600/10 text-ink border-charcoal-600/20';
          case 'Takeaway': return 'bg-charcoal-600/10 text-ink border-charcoal-600/20';
          case 'Delivery': return 'bg-charcoal-600/10 text-ink border-charcoal-600/20';
          default: return 'bg-slate-500/10 text-slate-600 border-slate-500/20';
      }
  }

  const getStatusStyle = (status) => {
    switch(status) {
        case 'Pending': return 'bg-slate-500/20 text-slate-700';
        case 'Preparing': return 'bg-amber-500/20 text-amber-600';
        case 'Ready': return 'bg-sage-500/20 text-sage-600';
        case 'Served':
        case 'Delivered':
        case 'Completed': return 'bg-charcoal-600/20 text-ink';
        default: return 'bg-inset text-slate-600';
    }
  }

  return (
    <div className="flex bg-page min-h-screen text-ink">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col h-screen overflow-hidden">
        <Navbar />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-20">
      <div className="max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">Order <span className="text-ink">Management</span></h1>
        <p className="text-slate-600 mt-1">View and track all restaurant orders across channels</p>
      </div>

      <div className="glass-card rounded-2xl border border-slate-200 overflow-hidden">
         <div className="overflow-x-auto">
             <table className="w-full text-left text-sm text-slate-700">
                <thead className="text-xs uppercase bg-inset text-slate-600 border-b border-slate-200">
                    <tr>
                        <th className="px-6 py-4 font-bold">Order No</th>
                        <th className="px-6 py-4 font-bold">Type/Details</th>
                        <th className="px-6 py-4 font-bold">Items</th>
                        <th className="px-6 py-4 font-bold">Amount</th>
                        <th className="px-6 py-4 font-bold">Status</th>
                        <th className="px-6 py-4 font-bold">Time</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                    {orders.map(order => (
                        <tr key={order._id} className="hover:bg-inset transition-colors">
                            <td className="px-6 py-4 font-bold text-ink">{order.orderNo}</td>
                            <td className="px-6 py-4">
                                <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold border mb-1.5 ${getTypeStyle(order.orderType)}`}>
                                    {order.orderType}
                                </span>
                                <div className="text-xs text-slate-600">
                                    {order.tableId ? `Table ${order.tableId.tableNo} - ` : ''}
                                    {order.customerName || "Walk-in"}
                                </div>
                            </td>
                            <td className="px-6 py-4 text-xs font-medium">
                                <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                                    {order.items.slice(0,2).map((item, i) => <li key={i}>{item.quantity}x {item.product?.name}</li>)}
                                    {order.items.length > 2 && <li>+{order.items.length - 2} more</li>}
                                </ul>
                            </td>
                            <td className="px-6 py-4 font-bold text-ink">Rs {order.totalAmount.toFixed(2)}</td>
                            <td className="px-6 py-4">
                                <span className={`px-2 py-1 rounded text-xs font-bold ${getStatusStyle(order.status)}`}>
                                    {order.status}
                                </span>
                            </td>
                            <td className="px-6 py-4 text-xs text-slate-600 whitespace-nowrap">
                                {new Date(order.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                            </td>
                        </tr>
                    ))}
                    {orders.length === 0 && (
                        <tr>
                            <td colSpan="6" className="px-6 py-8 text-center text-slate-600 font-medium">No orders found.</td>
                        </tr>
                    )}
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
