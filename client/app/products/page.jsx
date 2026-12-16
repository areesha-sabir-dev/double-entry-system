"use client";

import { useState, useEffect, useMemo } from "react";
import toast from "react-hot-toast";
import API from "@/services/api";
import { socket } from "../../utils/socket";
import Sidebar from "../../components/Sidebar";
import Navbar from "../../components/Navbar";
import { productEmoji } from "../../utils/products";

// At or below this, an item shows as low on stock
const LOW_STOCK = 10;
const MAX_ADD = 10000;
const QUICK_ADDS = [10, 50, 100];

const stockLevel = (quantity) => (quantity <= 0 ? "out" : quantity <= LOW_STOCK ? "low" : "ok");

const LEVELS = {
  // `border` is set as a style because .glass-card's own border wins over a class
  out: { label: "Out of stock", badge: "bg-mauve-500/15 text-mauve-800 border-mauve-500/30", border: "#8A6565" },
  low: { label: "Low stock", badge: "bg-amber-500/15 text-amber-800 border-amber-500/30", border: "#C57A1C" },
  ok: { label: "In stock", badge: "bg-sage-500/15 text-sage-800 border-sage-500/30" },
};

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [needsStockOnly, setNeedsStockOnly] = useState(false);
  // What is typed in each card's box, by product id
  const [amounts, setAmounts] = useState({});
  const [saving, setSaving] = useState(null);

  const fetchProducts = async () => {
    try {
      const res = await API.get("/products");
      setProducts(res.data);
    } catch {
      toast.error("Could not load the products");
    } finally {
      setLoaded(true);
    }
  };

  useEffect(() => {
    fetchProducts();
    socket.connect();
    // Someone else added stock or sold something
    socket.on("productUpdate", fetchProducts);
    return () => {
      socket.off("productUpdate", fetchProducts);
      socket.disconnect();
    };
  }, []);

  const categories = useMemo(
    () => ["All", ...new Set(products.map((p) => p.category || "Other"))],
    [products]
  );
  const counts = useMemo(() => ({
    out: products.filter((p) => stockLevel(p.quantity) === "out").length,
    low: products.filter((p) => stockLevel(p.quantity) === "low").length,
  }), [products]);

  const shown = products.filter((p) => {
    if (category !== "All" && (p.category || "Other") !== category) return false;
    if (needsStockOnly && stockLevel(p.quantity) === "ok") return false;
    return p.name.toLowerCase().includes(search.trim().toLowerCase());
  });

  const addStock = async (product, amount) => {
    if (!Number.isInteger(amount) || amount < 1 || amount > MAX_ADD) {
      return toast.error(`Enter a whole number from 1 to ${MAX_ADD}`);
    }
    setSaving(product._id);
    try {
      const { data } = await API.patch(`/products/${product._id}/stock`, { amount });
      setProducts((list) => list.map((p) => (p._id === data._id ? data : p)));
      setAmounts((a) => ({ ...a, [product._id]: "" }));
      toast.success(`Added ${amount} ${product.name}. Stock is now ${data.quantity}.`);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not add stock");
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="flex bg-page min-h-screen text-ink">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        <Navbar />
        <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">

          <header className="flex flex-wrap justify-between items-end gap-4">
            <div>
              <h1 className="text-2xl sm:text-4xl font-extrabold text-ink">Products</h1>
              <p className="text-lilac-600 mt-2">Add stock when an item runs low. Selling an item takes it out of stock.</p>
            </div>
            <div className="flex gap-3 text-sm">
              <span className="px-3 py-2 rounded-lg bg-surface border border-lilac-200"><b>{products.length}</b> items</span>
              <span className="px-3 py-2 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-800"><b>{counts.low}</b> low</span>
              <span className="px-3 py-2 rounded-lg bg-mauve-500/15 border border-mauve-500/30 text-mauve-800"><b>{counts.out}</b> out of stock</span>
            </div>
          </header>

          {/* Filters */}
          <section className="glass-card p-4 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search items…"
                aria-label="Search items"
                className="input-glass w-full sm:max-w-xs px-4 py-2.5"
              />
              <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer select-none">
                <input type="checkbox" checked={needsStockOnly} onChange={(e) => setNeedsStockOnly(e.target.checked)} className="w-4 h-4" />
                Only items that need stock ({counts.low + counts.out})
              </label>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Category">
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  aria-pressed={category === c}
                  className={`px-4 py-1.5 rounded-full text-sm font-semibold border transition ${category === c ? "bg-plum-800 text-white border-plum-800" : "bg-inset text-ink border-lilac-200 hover:border-plum-600"}`}
                >
                  {c}
                </button>
              ))}
            </div>
          </section>

          {/* Items */}
          {loaded && shown.length === 0 && (
            <p className="glass-card p-8 text-center text-lilac-600">
              {products.length === 0
                ? "No products yet. Run `npm run add-menu` in the server folder to add the menu."
                : "No items match. Try another search or category."}
            </p>
          )}

          <section className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5 pb-12">
            {shown.map((p) => {
              const level = LEVELS[stockLevel(p.quantity)];
              const typed = amounts[p._id] ?? "";
              const busy = saving === p._id;
              return (
                <article
                  key={p._id}
                  className="glass-card p-5 flex flex-col gap-4"
                  style={level.border ? { borderColor: level.border, borderWidth: 2 } : undefined}
                >
                  <div className="flex items-start gap-4">
                    <div className="w-16 h-16 shrink-0 rounded-2xl bg-inset border border-lilac-200 flex items-center justify-center text-4xl" aria-hidden="true">
                      {productEmoji(p)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-lg font-bold text-ink leading-tight">{p.name}</h2>
                      <p className="text-xs text-lilac-600 font-semibold uppercase tracking-wider mt-1">{p.category || "Other"}</p>
                      <p className="text-xl font-black text-ink mt-1">Rs {p.price}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${level.badge}`}>{level.label}</span>
                    <span className="text-sm text-lilac-700"><b className="text-lg text-ink">{p.quantity}</b> in stock</span>
                  </div>

                  <form
                    className="flex flex-col gap-2 pt-3 border-t border-lilac-200"
                    onSubmit={(e) => { e.preventDefault(); addStock(p, Number(typed)); }}
                  >
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min="1"
                        max={MAX_ADD}
                        step="1"
                        inputMode="numeric"
                        value={typed}
                        onChange={(e) => setAmounts((a) => ({ ...a, [p._id]: e.target.value }))}
                        placeholder="Qty"
                        aria-label={`How many ${p.name} to add`}
                        className="input-glass min-w-0 flex-1 px-3 py-2"
                      />
                      <button type="submit" disabled={busy || typed === ""} className="btn-primary shrink-0 px-4 py-2 text-sm">
                        {busy ? "Adding…" : "Add stock"}
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-lilac-600 font-semibold">Quick add:</span>
                      {QUICK_ADDS.map((n) => (
                        <button
                          key={n}
                          type="button"
                          disabled={busy}
                          onClick={() => addStock(p, n)}
                          aria-label={`Add ${n} ${p.name}`}
                          className="flex-1 px-2 py-1.5 rounded-lg text-sm font-semibold border border-lilac-300 bg-inset hover:border-plum-600 disabled:opacity-50"
                        >
                          +{n}
                        </button>
                      ))}
                    </div>
                  </form>
                </article>
              );
            })}
          </section>
        </main>
      </div>
    </div>
  );
}
