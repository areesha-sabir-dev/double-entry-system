"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import API from "@/services/api";
import { toast } from "react-hot-toast";
import Sidebar from "../../../components/Sidebar";
import Navbar from "../../../components/Navbar";
import useOpenedOrder from "../useOpenedOrder";

function DeliveryContent() {
  const openedId = useSearchParams().get("order"); // the order the kitchen just finished
  const [orders, setOrders] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [riderName, setRiderName] = useState("");

  const fetchOrders = useCallback(() =>
    API.get("/restaurant/orders")
      .then(({ data }) => {
        setOrders(data.filter(o => o.orderType === "Delivery"));
      })
      .catch((err) => {
        toast.error("Failed to load delivery orders");
      }), []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const openedRef = useOpenedOrder(orders, openedId);

  // The rider may already have been chosen when the order was placed
  const startAssigning = (order) => {
    setRiderName(order.riderName || "");
    setSelectedOrder(order._id);
  };

  const assignRider = (id) => {
    if (!riderName.trim()) return toast.error("Enter the rider's name");
    updateDeliveryStatus(id, "Assigned", riderName.trim());
  };

  const updateDeliveryStatus = async (id, deliveryStatus, newRiderName) => {
    try {
        const payload = { deliveryStatus };
        if (newRiderName) payload.riderName = newRiderName;
        // update main order status conceptually if delivered
        if (deliveryStatus === "Delivered") payload.status = "Delivered";

        await API.patch(`/restaurant/orders/${id}`, payload);
        toast.success(`Delivery status: ${deliveryStatus}`);
        setRiderName("");
        setSelectedOrder(null);
        fetchOrders();
    } catch(err) {
        toast.error("Update failed");
    }
  }

  // Orders arrive here once the kitchen marks them ready
  const waiting = orders.filter(o => o.deliveryStatus === "Pending" || !o.deliveryStatus);
  const pending = waiting.filter(o => o.status === "Ready");
  const inKitchen = waiting.filter(o => o.status === "Pending" || o.status === "Preparing").length;
  const active = orders.filter(o => o.deliveryStatus === "Assigned" || o.deliveryStatus === "Out For Delivery");
  const delivered = orders.filter(o => o.deliveryStatus === "Delivered");

  return (
    <div className="flex bg-page min-h-screen text-ink">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col h-screen overflow-hidden">
        <Navbar />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-20">
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink flex items-center gap-3">
          <svg className="w-8 h-8 text-ink-soft" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/></svg>
          Delivery Hub
        </h1>
        <p className="text-slate-600 mt-1">Assign riders and track deliveries</p>
        </div>
        <Link href="/restaurant/kitchen" className="px-4 py-2.5 bg-charcoal-800 hover:bg-charcoal-600 text-white text-sm font-bold rounded-xl transition">← Back to Preparation</Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Pending */}
        <div className="space-y-4">
            <h2 className="text-xl font-bold px-2 py-1 text-slate-700 border-b border-charcoal-600/20 flex justify-between">Pending <span className="bg-charcoal-600/20 text-ink px-2 rounded-lg text-sm">{pending.length}</span></h2>
            {inKitchen > 0 && (
                <p className="px-2 text-sm text-slate-600">{inKitchen} more {inKitchen === 1 ? "order is" : "orders are"} still being prepared.</p>
            )}
            {pending.map(order => (
                <div key={order._id} ref={order._id === openedId ? openedRef : null} className={`glass-card p-5 rounded-2xl bg-surface border border-slate-200 hover:border-charcoal-600/30 transition ${order._id === openedId ? "outline-4 outline-offset-2 outline-amber-500" : ""}`}>
                    <div className="flex justify-between items-start gap-3 mb-3">
                        <span className="font-bold text-ink min-w-0 break-words">{order.orderNo}</span>
                        <span className="font-black text-ink whitespace-nowrap">Rs {order.totalAmount.toFixed(2)}</span>
                    </div>
                    <p className="text-sm text-slate-700 mb-1"><span className="text-slate-600">Name:</span> {order.customerName}</p>
                    <p className="text-sm text-slate-700 mb-4"><span className="text-slate-600">Address:</span> {order.customerAddress || "N/A"}</p>

                    {selectedOrder === order._id ? (
                        <div className="flex gap-2">
                           <input type="text" placeholder="Rider Name" className="flex-1 min-w-0 bg-inset text-sm px-3 py-1.5 rounded-lg border border-slate-200 outline-none text-ink" value={riderName} onChange={e=>setRiderName(e.target.value)} />
                           <button onClick={() => assignRider(order._id)} className="bg-charcoal-800 hover:bg-charcoal-600 text-white rounded-lg px-3 py-1.5 text-sm font-bold">Assign</button>
                        </div>
                    ) : (
                        <button onClick={() => startAssigning(order)} className="w-full py-2 bg-inset hover:bg-slate-200 text-ink text-sm font-bold rounded-xl transition">Assign Rider</button>
                    )}
                </div>
            ))}
        </div>

        {/* Active Out For Delivery */}
        <div className="space-y-4">
            <h2 className="text-xl font-bold px-2 py-1 text-slate-700 border-b border-charcoal-600/20 flex justify-between">Out for Delivery <span className="bg-charcoal-600/20 text-ink px-2 rounded-lg text-sm">{active.length}</span></h2>
            {active.map(order => (
                 <div key={order._id} className="glass-card p-5 rounded-2xl bg-inset border border-charcoal-600/20 relative overflow-hidden">
                    <div className="absolute top-0 right-0 h-full w-1 bg-charcoal-600/50"></div>
                    <div className="flex justify-between items-start gap-3 mb-3">
                        <span className="font-bold text-ink min-w-0 break-words">{order.orderNo}</span>
                        <span className="font-black text-ink whitespace-nowrap">Rs {order.totalAmount.toFixed(2)}</span>
                    </div>
                    <p className="text-sm text-slate-700 mb-1"><span className="text-ink font-bold">Rider: {order.riderName}</span></p>
                    <p className="text-[10px] uppercase font-black text-ink-soft mb-4">{order.deliveryStatus}</p>
                    
                    <div className="flex flex-col gap-2">
                        {order.deliveryStatus === "Assigned" && (
                            <button onClick={() => updateDeliveryStatus(order._id, 'Out For Delivery', null)} className="w-full py-2 bg-charcoal-800 hover:bg-charcoal-600 text-white text-sm font-bold rounded-xl transition">
                                Start Delivery (Out For Delivery)
                            </button>
                        )}
                        <button onClick={() => updateDeliveryStatus(order._id, 'Delivered', null)} className="w-full py-2 bg-sage-600 hover:bg-sage-500 text-white text-sm font-bold rounded-xl transition">
                            Confirm Delivered
                        </button>
                    </div>
                </div>
            ))}
        </div>

        {/* Delivered (History) */}
        <div className="space-y-4">
           <h2 className="text-xl font-bold px-2 py-1 text-slate-700 border-b border-sage-500/20 flex justify-between">Completed <span className="bg-sage-500/20 text-sage-600 px-2 rounded-lg text-sm">{delivered.length}</span></h2>
           {delivered.map(order => (
                 <div key={order._id} className="glass-card p-4 rounded-xl bg-inset border border-slate-200 opacity-70 hover:opacity-100 transition">
                    <div className="flex justify-between items-center">
                        <span className="font-semibold text-ink">{order.orderNo}</span>
                        <svg className="w-5 h-5 text-sage-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"/></svg>
                    </div>
                    <p className="text-xs text-slate-600 mt-2">Delivered by {order.riderName}</p>
                 </div>
            ))}
        </div>
      </div>
    </main>
    </div>
    </div>
  );
}

// The order to highlight comes from the address, which is only known in the browser
export default function DeliveryPage() {
  return (
    <Suspense fallback={<div className="p-8 text-ink">Loading...</div>}>
      <DeliveryContent />
    </Suspense>
  );
}
