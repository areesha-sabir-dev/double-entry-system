"use client";

import { useState, useEffect } from "react";
import API from "@/services/api";
import { socket } from "../../utils/socket";
import Sidebar from "../../components/Sidebar";
import Navbar from "../../components/Navbar";

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [newName, setNewName] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newQty, setNewQty] = useState("");
  const [loading, setLoading] = useState(false);

  const fetchProducts = async () => {
    try {
      const res = await API.get("/products");
      setProducts(res.data);
    } catch (err) {
      console.error("Fetch products error:", err);
    }
  };

  useEffect(() => {
    fetchProducts();
    socket.connect();
    socket.on("productUpdate", () => {
      fetchProducts();
    });

    return () => {
      socket.off("productUpdate");
      socket.disconnect();
    };
  }, []);

  const createProduct = async (e) => {
    e.preventDefault();
    if (!newName || !newPrice || !newQty) return alert("Fill all fields");

    setLoading(true);
    try {
      await API.post("/products", {
        name: newName,
        price: parseFloat(newPrice),
        quantity: parseInt(newQty)
      });
      setNewName("");
      setNewPrice("");
      setNewQty("");
      alert("Product Added!");
    } catch (err) {
      alert(err.response?.data?.message || "Error adding product");
    } finally {
      setLoading(false);
    }
  };

  const deleteProduct = async (id) => {
    if (!confirm("Are you sure?")) return;
    try {
      await API.delete(`/products/${id}`);
      alert("Product Deleted!");
    } catch (err) {
      alert(err.response?.data?.message || "Error deleting product");
    }
  };

  return (
    <div className="flex bg-page min-h-screen text-ink">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        <Navbar />
        <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-12">
          
          <header className="flex justify-between items-end">
            <div>
              <h1 className="text-2xl sm:text-4xl font-extrabold text-ink">
                Product Inventory
              </h1>
              <p className="text-slate-600 mt-2">Manage your products and stock levels in real-time.</p>
            </div>
          </header>

          <div className="grid lg:grid-cols-3 gap-8 items-start">
            
            {/* Create Form */}
            <section className="glass-card p-6 space-y-6">
              <h2 className="text-xl font-semibold flex items-center gap-2">
                <span className="h-2 w-2 bg-sage-500 rounded-full animate-pulse"></span>
                Add New Product
              </h2>
              
              <form onSubmit={createProduct} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Name</label>
                  <input 
                    className="w-full input-glass" 
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Premium Item X"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Price (Rs)</label>
                    <input 
                      type="number"
                      className="w-full input-glass" 
                      value={newPrice}
                      onChange={(e) => setNewPrice(e.target.value)}
                      placeholder="99.99"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Quantity</label>
                    <input 
                      type="number"
                      className="w-full input-glass" 
                      value={newQty}
                      onChange={(e) => setNewQty(e.target.value)}
                      placeholder="100"
                    />
                  </div>
                </div>
                <button type="submit" disabled={loading} className="w-full btn-primary mt-4 bg-sage-600 hover:bg-sage-500">
                  {loading ? "Adding..." : "Add Product"}
                </button>
              </form>
            </section>

            {/* List */}
            <section className="lg:col-span-2 grid md:grid-cols-2 gap-6 pb-12">
              {products.map(p => (
                <div key={p._id} className="glass-card p-6 group relative overflow-hidden">
                   <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition">
                      <button 
                        onClick={() => deleteProduct(p._id)}
                        className="text-mauve-600 hover:text-mauve-700 p-2 bg-inset rounded-full hover:bg-mauve-500/10"
                        title="Delete Product"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-4v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                      </button>
                   </div>
                   
                   <div className="flex flex-col h-full">
                     <h3 className="text-lg font-bold text-ink mb-1">{p.name}</h3>
                     <p className="text-3xl font-black text-ink mt-2">Rs {p.price}</p>
                     
                     <div className="mt-auto pt-6 flex items-center justify-between">
                        <div>
                          <p className="text-xs text-slate-600 uppercase font-bold tracking-widest">Available Stock</p>
                          <div className="flex items-center gap-2 mt-1">
                            <div className="w-24 h-2 bg-inset rounded-full overflow-hidden">
                               <div 
                                 className="h-full bg-sage-500 transition-all duration-1000" 
                                 style={{ width: `${Math.min(100, (p.quantity / 200) * 100)}%` }}
                               ></div>
                            </div>
                            <span className="text-sm font-bold text-slate-700">{p.quantity}</span>
                          </div>
                        </div>
                     </div>
                   </div>
                </div>
              ))}
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}


