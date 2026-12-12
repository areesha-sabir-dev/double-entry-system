"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import API from "@/services/api";
import { toast } from "react-hot-toast";
import Sidebar from "../../../components/Sidebar";
import Navbar from "../../../components/Navbar";
import useOpenedOrder from "../useOpenedOrder";

// Being cooked, or cooked and waiting for the customer. A delivery order that is
// ready has moved on to the Delivery page.
const isInKitchen = (o) =>
  o.status === "Pending" || o.status === "Preparing" || (o.status === "Ready" && o.orderType !== "Delivery");

function KitchenContent() {
  const router = useRouter();
  const openedId = useSearchParams().get("order"); // the order just placed in the POS
  const [orders, setOrders] = useState([]);

  const fetchOrders = useCallback(() =>
    API.get("/restaurant/orders")
      .then(({ data }) => {
        setOrders(data.filter(isInKitchen));
      })
      .catch((err) => {
        toast.error("Failed to load active orders");
      }), []);

  useEffect(() => {
    fetchOrders();
    const interval = setInterval(fetchOrders, 10000); // Polling as an alternative to sockets if not fully set up
    return () => clearInterval(interval);
  }, [fetchOrders]);

  const openedRef = useOpenedOrder(orders, openedId);

  const updateStatus = async ({ _id: id, orderType }, status) => {
    try {
        await API.patch(`/restaurant/orders/${id}`, { status });
        toast.success(`Order marked as ${status}`);
        if (status === "Ready" && orderType === "Delivery") {
            return router.push(`/restaurant/delivery?order=${id}`);
        }
        fetchOrders();
    } catch(err) {
        toast.error("Status update failed");
    }
  }

  return (
    <div className="flex bg-page min-h-screen text-ink">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col h-screen overflow-hidden">
        <Navbar />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-20 bg-page">
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink flex items-center gap-3">
            <svg className="w-8 h-8 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
            Kitchen Display System
        </h1>
        <p className="text-slate-600 mt-1">Live feed of pending orders for preparation</p>
        </div>
        <Link href="/restaurant/pos" className="px-4 py-2.5 bg-charcoal-800 hover:bg-charcoal-600 text-white text-sm font-bold rounded-xl transition">+ New Order</Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {orders.map(order => (
          <div key={order._id} ref={order._id === openedId ? openedRef : null} className={`glass-card border border-slate-200 rounded-2xl ${order._id === openedId ? "outline-4 outline-offset-2 outline-amber-500" : ""} flex flex-col bg-surface shadow-xl overflow-hidden`}>
            <div className={`p-4 border-b border-slate-200 flex justify-between items-start ${order.status === 'Preparing' ? 'bg-amber-500/10' : 'bg-inset'}`}>
               <div>
                 <span className="inline-block px-2 py-1 rounded bg-slate-200 text-xs font-black tracking-widest text-slate-700 mb-2">{order.orderNo}</span>
                 <p className="font-bold text-ink text-lg">
                    {order.orderType === "Dine-In" && order.tableId ? `Table ${order.tableId.tableNo}` : order.orderType}
                 </p>
               </div>
               <div className="text-right">
                  <span className={`inline-flex px-2py-1 rounded text-xs font-bold px-2 py-1 ${order.status === 'Preparing' ? 'bg-amber-500/20 text-amber-600' : 'bg-slate-500/20 text-slate-700'}`}>{order.status}</span>
               </div>
            </div>

            <div className="p-5 flex-1 relative">
               <ul className="space-y-3">
                  {order.items.map((item, idx) => (
                      <li key={idx} className="flex gap-3 text-ink py-2 border-b border-slate-200 last:border-0">
                         <span className="font-black text-ink text-lg w-6">{item.quantity}x</span>
                         <div>
                            <p className="font-medium text-base">{item.product?.name || "Unknown Product"}</p>
                            {item.notes && <p className="text-xs text-mauve-700 mt-1">Note: {item.notes}</p>}
                         </div>
                      </li>
                  ))}
               </ul>
            </div>

            <div className="p-4 bg-inset mt-auto grid grid-cols-2 gap-3 border-t border-slate-200">
                {order.status === "Pending" && (
                    <button onClick={() => updateStatus(order, 'Preparing')} className="col-span-2 py-3 bg-amber-500 hover:bg-amber-400 text-amber-950 font-bold rounded-xl transition shadow-lg shadow-amber-500/20">
                        Start Preparing
                    </button>
                )}
                {order.status === "Preparing" && (
                    <button onClick={() => updateStatus(order, 'Ready')} className="col-span-2 py-3 bg-sage-500 hover:bg-sage-400 text-sage-950 font-bold rounded-xl transition shadow-lg shadow-sage-500/20">
                        Mark Ready
                    </button>
                )}
                {order.status === "Ready" && (
                    <button onClick={() => updateStatus(order, 'Completed')} className="col-span-2 py-3 bg-charcoal-800 hover:bg-charcoal-600 text-white font-bold rounded-xl transition shadow-lg shadow-charcoal-600/20">
                        Mark Completed (Picked Up)
                    </button>
                )}
            </div>
          </div>
        ))}
      </div>

      {orders.length === 0 && (
         <div className="glass-card p-12 text-center rounded-2xl border border-slate-200 mt-12 max-w-lg mx-auto">
             <span className="text-5xl mb-4 block">🍳</span>
             <h2 className="text-2xl font-bold text-ink mb-2">Kitchen is all caught up!</h2>
             <p className="text-slate-600 font-medium">No pending orders to prepare right now.</p>
         </div>
      )}
    </main>
    </div>
    </div>
  );
}

// The order to highlight comes from the address, which is only known in the browser
export default function KitchenPage() {
  return (
    <Suspense fallback={<div className="p-8 text-ink">Loading...</div>}>
      <KitchenContent />
    </Suspense>
  );
}
