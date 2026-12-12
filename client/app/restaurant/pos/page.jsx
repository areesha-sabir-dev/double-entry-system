"use client";

import { useState, useEffect, Suspense } from "react";
import API from "@/services/api";
import { toast } from "react-hot-toast";
import { useRouter, useSearchParams } from "next/navigation";
import Sidebar from "../../../components/Sidebar";
import Select from "../../../components/Select";
import Navbar from "../../../components/Navbar";

function POSContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [workflowStep, setWorkflowStep] = useState("choose"); // choose | delivery_details | order
  const [orderType, setOrderType] = useState("Dine-In");
  const [selectedTable, setSelectedTable] = useState("");
  const [selectedTableName, setSelectedTableName] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [riderName, setRiderName] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  const fetchProducts = async () => {
    try {
      const { data } = await API.get("/products");
      setProducts(data);
    } catch (err) {
      toast.error("Failed to load products");
    }
  };

  useEffect(() => {
    fetchProducts();
    
    // Check for return from Tables
    const tableId = searchParams.get("tableId");
    const tableName = searchParams.get("tableName");
    if (tableId) {
        setSelectedTable(tableId);
        setSelectedTableName(tableName);
        setOrderType("Dine-In");
        setWorkflowStep("order");
    }
  }, [searchParams]);

  const stockOf = (id) => products.find((p) => p._id === id)?.quantity || 0;

  const addToCart = (product) => {
    const existing = cart.find((item) => item.product === product._id);
    const inCart = existing ? existing.quantity : 0;
    if (inCart + 1 > (product.quantity || 0)) {
      return toast.error(`Only ${product.quantity || 0} "${product.name}" in stock`);
    }
    if (existing) {
      setCart(cart.map((item) => item.product === product._id ? { ...item, quantity: item.quantity + 1 } : item));
    } else {
      setCart([...cart, { product: product._id, name: product.name, price: product.price, quantity: 1 }]);
    }
  };

  const updateQuantity = (id, delta) => {
    const item = cart.find((i) => i.product === id);
    if (item && delta > 0 && item.quantity + delta > stockOf(id)) {
      return toast.error(`Only ${stockOf(id)} "${item.name}" in stock`);
    }
    setCart(cart.map((item) => {
      if (item.product === id) {
        return { ...item, quantity: Math.max(1, item.quantity + delta) };
      }
      return item;
    }));
  };

  const removeFromCart = (id) => {
    setCart(cart.filter((item) => item.product !== id));
  };

  const totalAmount = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);

  const handleCheckout = async () => {
    if (cart.length === 0) return toast.error("Cart is empty");

    setIsProcessing(true);
    try {
      const payload = {
        orderType,
        tableId: selectedTable || null,
        customerName: customerName || "Walk-in",
        customerPhone,
        customerAddress,
        riderName,
        // The server works out prices and the total from the products
        items: cart.map(({ product, quantity }) => ({ product, quantity }))
      };

      await API.post("/restaurant/orders", payload);

      toast.success("Order Placed Successfully!");
      fetchProducts(); // refresh stock
      setCart([]);
      setCustomerName("");
      setCustomerPhone("");
      setCustomerAddress("");
      setRiderName("");
      setSelectedTable("");
      setWorkflowStep("choose");
    } catch (err) {
      toast.error(err.response?.data?.message || "Checkout failed");
    } finally {
      setIsProcessing(false);
    }
  };

  const startDineIn = () => {
      router.push("/restaurant/tables?mode=selection");
  };

  const startTakeaway = () => {
      setOrderType("Takeaway");
      setWorkflowStep("order");
  };

  const startDelivery = () => {
      setOrderType("Delivery");
      setWorkflowStep("delivery_details");
  };

  if (workflowStep === "choose") {
      return (
          <div className="flex bg-page min-h-screen text-ink">
              <Sidebar />
              <div className="flex-1 min-w-0 flex flex-col h-screen">
                  <Navbar />
                  <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-page">
                      <div className="w-full max-w-5xl">
                          <div className="text-center mb-12">
                                <h1 className="text-2xl sm:text-3xl sm:text-5xl font-black text-ink mb-4">Choose <span className="text-ink">Order Channel</span></h1>
                                <p className="text-slate-600 text-lg">Select how the customer wants to receive their meal</p>
                          </div>
                          
                          <div className="grid md:grid-cols-3 gap-8">
                              {/* Dine-In */}
                              <div onClick={startDineIn} className="glass-card p-10 flex flex-col items-center text-center cursor-pointer hover:border-charcoal-600/50 hover:bg-inset group transition-all">
                                  <div className="w-20 h-20 bg-charcoal-600/10 rounded-full flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-charcoal-600/20 transition">
                                      <svg className="w-10 h-10 text-ink" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4"/></svg>
                                  </div>
                                  <h2 className="text-2xl font-bold text-ink mb-2">Dine-In</h2>
                                  <p className="text-sm text-slate-600">Select a table and serve the customer in-house</p>
                              </div>
                              
                              {/* Takeaway */}
                              <div onClick={startTakeaway} className="glass-card p-10 flex flex-col items-center text-center cursor-pointer hover:border-amber-500/50 hover:bg-inset group transition-all">
                                  <div className="w-20 h-20 bg-amber-500/10 rounded-full flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-amber-500/20 transition">
                                      <svg className="w-10 h-10 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"/></svg>
                                  </div>
                                  <h2 className="text-2xl font-bold text-ink mb-2">Takeaway</h2>
                                  <p className="text-sm text-slate-600">Direct order for customer pick-up at counter</p>
                              </div>
                              
                              {/* Delivery */}
                              <div onClick={startDelivery} className="glass-card p-10 flex flex-col items-center text-center cursor-pointer hover:border-charcoal-600/50 hover:bg-inset group transition-all">
                                  <div className="w-20 h-20 bg-charcoal-600/10 rounded-full flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-charcoal-600/20 transition">
                                      <svg className="w-10 h-10 text-ink" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
                                  </div>
                                  <h2 className="text-2xl font-bold text-ink mb-2">Delivery</h2>
                                  <p className="text-sm text-slate-600">Ship order to customer address via rider</p>
                              </div>
                          </div>
                      </div>
                  </main>
              </div>
          </div>
      );
  }

  if (workflowStep === "delivery_details") {
      return (
        <div className="flex bg-page min-h-screen text-ink">
            <Sidebar />
            <div className="flex-1 min-w-0 flex flex-col h-screen">
                <Navbar />
                <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-page">
                    <div className="w-full max-w-lg glass-card p-8 space-y-6">
                        <div className="flex justify-between items-center">
                             <h2 className="text-2xl font-bold">Delivery Details</h2>
                             <button onClick={() => setWorkflowStep('choose')} className="text-slate-600 hover:text-ink">Cancel</button>
                        </div>
                        
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium mb-1 text-slate-600 uppercase tracking-widest">Customer Name</label>
                                <input className="w-full input-glass" value={customerName} onChange={e=>setCustomerName(e.target.value)} placeholder="e.g. Alice Smith" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1 text-slate-600 uppercase tracking-widest">Phone Number</label>
                                <input className="w-full input-glass" value={customerPhone} onChange={e=>setCustomerPhone(e.target.value)} placeholder="e.g. +1 234 567 890" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1 text-slate-600 uppercase tracking-widest">Delivery Address</label>
                                <textarea className="w-full input-glass h-24" value={customerAddress} onChange={e=>setCustomerAddress(e.target.value)} placeholder="Enter full address..."></textarea>
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1 text-slate-600 uppercase tracking-widest">Select Rider</label>
                                <Select className="w-full input-glass" value={riderName} onChange={e=>setRiderName(e.target.value)}>
                                    <option value="">Choose Rider...</option>
                                    <option value="John (Express)">John (Express)</option>
                                    <option value="Mike (Courier)">Mike (Courier)</option>
                                    <option value="Sarah (Fast)">Sarah (Fast)</option>
                                </Select>
                            </div>
                        </div>

                        <button 
                            disabled={!customerName || !customerAddress}
                            onClick={() => setWorkflowStep('order')}
                            className="w-full py-4 bg-charcoal-800 hover:bg-charcoal-600 text-white font-bold rounded-xl shadow-lg shadow-charcoal-600/20 transition disabled:opacity-50"
                        >
                            Proceed to Items Selection
                        </button>
                    </div>
                </main>
            </div>
        </div>
      );
  }

  return (
    <div className="flex bg-page min-h-screen text-ink">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col h-screen overflow-y-auto lg:overflow-hidden">
        <Navbar />
        <main className="flex flex-col lg:flex-row lg:h-[calc(100vh-4rem)] text-ink">
      {/* Menu Area */}
      <div className="flex-1 min-w-0 p-4 sm:p-6 lg:overflow-y-auto hidden-scrollbar">
        <div className="mb-6 flex flex-wrap justify-between items-end gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mb-2">Order <span className="text-ink">Cart</span></h1>
            <p className="text-slate-600 text-sm">Channel: <span className="text-ink font-bold uppercase">{orderType}</span> {selectedTableName && `• Table ${selectedTableName}`}</p>
          </div>
          <button onClick={() => setWorkflowStep('choose')} className="text-xs font-bold text-slate-600 hover:text-ink pb-2 border-b border-transparent hover:border-slate-900 transition uppercase tracking-widest">Switch Channel</button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {products.map((product) => (
            <div 
              key={product._id} 
              onClick={() => addToCart(product)}
              className="glass-card p-4 rounded-2xl cursor-pointer hover:-translate-y-1 transition-all duration-300 border border-slate-200 hover:border-charcoal-600/30 hover:shadow-xl hover:shadow-charcoal-600/10 group bg-inset"
            >
              <div className="w-12 h-12 bg-charcoal-600/10 rounded-xl flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                <svg className="w-6 h-6 text-ink" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" /></svg>
              </div>
              <h3 className="font-semibold text-ink group-hover:text-ink transition-colors">{product.name}</h3>
              <p className="text-ink font-bold mt-1">Rs {product.price}</p>
              <p className={`text-[10px] font-bold mt-1 ${(product.quantity || 0) > 0 ? "text-slate-600" : "text-mauve-600"}`}>
                {(product.quantity || 0) > 0 ? `${product.quantity} in stock` : "Out of stock"}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Cart Area */}
      <div className="w-full lg:w-96 shrink-0 bg-surface border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col shadow-2xl relative z-10">
        <div className="p-6 border-b border-slate-200">
          <h2 className="text-xl font-bold mb-4">Summary</h2>
          {orderType === "Delivery" && (
              <div className="bg-charcoal-600/10 border border-charcoal-600/20 p-4 rounded-xl space-y-1 mb-4">
                  <p className="text-[10px] text-ink font-black uppercase tracking-widest">Delivery Info</p>
                  <p className="font-bold text-ink text-sm">{customerName}</p>
                  <p className="text-slate-600 text-xs truncate">{customerAddress}</p>
              </div>
          )}
          {orderType === "Dine-In" && (
              <div className="bg-charcoal-600/10 border border-charcoal-600/20 p-4 rounded-xl space-y-1 mb-4">
                  <p className="text-[10px] text-ink font-black uppercase tracking-widest">Table Location</p>
                  <p className="font-bold text-ink text-sm">Table #{selectedTableName}</p>
              </div>
          )}

          <div className="space-y-4">
              <input 
                type="text"
                placeholder="Order Notes (Optional)"
                className="w-full bg-inset border border-slate-200 text-sm rounded-xl px-4 py-2 text-ink focus:ring-2 focus:ring-charcoal-600 focus:border-charcoal-600 outline-none transition-all"
                value={customerName && orderType !== "Delivery" ? customerName : ""}
                onChange={(e) => setCustomerName(e.target.value)}
              />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 hidden-scrollbar">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center opacity-40">
              <svg className="w-12 h-12 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" /></svg>
              <p className="text-sm">Cart is empty</p>
            </div>
          ) : (
            cart.map((item) => (
              <div key={item.product} className="flex items-center justify-between p-3 bg-inset border border-slate-200 rounded-xl group hover:border-slate-200 transition">
                <div className="flex-1">
                  <p className="font-semibold text-sm line-clamp-1 text-ink">{item.name}</p>
                  <p className="text-ink text-xs font-bold mt-0.5">Rs {item.price}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => updateQuantity(item.product, -1)} className="w-6 h-6 flex items-center justify-center rounded-md bg-slate-200 text-ink hover:bg-slate-300 transition">-</button>
                  <span className="text-sm font-medium w-4 text-center">{item.quantity}</span>
                  <button onClick={() => updateQuantity(item.product, 1)} className="w-6 h-6 flex items-center justify-center rounded-md bg-charcoal-600 text-white hover:bg-charcoal-500 transition" >+</button>
                  <button onClick={() => removeFromCart(item.product)} className="w-7 h-7 ml-2 flex items-center justify-center rounded-lg text-mauve-600 hover:bg-mauve-500/10 hover:text-mauve-700 transition">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="p-6 bg-inset border-t border-slate-200">
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-200">
            <span className="text-slate-700 font-bold text-lg">Total Amount</span>
            <span className="text-ink text-2xl font-black">Rs {totalAmount.toFixed(2)}</span>
          </div>
          <button 
            disabled={cart.length === 0 || isProcessing}
            onClick={handleCheckout}
            className="w-full py-4 px-4 bg-charcoal-800 hover:bg-charcoal-600 text-white rounded-xl font-bold tracking-wide shadow-lg shadow-charcoal-600/30 transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
          >
            {isProcessing ? 'Processing...' : 'Place Order & Send to Kitchen'}
          </button>
        </div>
      </div>
        </main>
      </div>
    </div>
  );
}

export default function POSPage() {
    return (
        <Suspense fallback={<div>Loading POS...</div>}>
            <POSContent />
        </Suspense>
    )
}

