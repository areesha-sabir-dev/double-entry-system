"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import API from "@/services/api";
import { toast } from "react-hot-toast";
import { useRouter, useSearchParams } from "next/navigation";
import Sidebar from "../../../components/Sidebar";
import Navbar from "../../../components/Navbar";

function TablesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const mode = searchParams.get("mode"); // 'selection' if coming from POS
  
  const [tables, setTables] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [newTable, setNewTable] = useState({ tableNo: "", capacity: 4 });

  const fetchTables = useCallback(() =>
    API.get("/restaurant/tables")
      .then(({ data }) => {
        setTables(data);
      })
      .catch((err) => {
        toast.error("Failed to fetch tables");
      }), []);

  useEffect(() => {
    fetchTables();
  }, [fetchTables]);

  const createTable = async (e) => {
    e.preventDefault();
    try {
      await API.post("/restaurant/tables", newTable);
      toast.success("Table created");
      setShowModal(false);
      setNewTable({ tableNo: "", capacity: 4 });
      fetchTables();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to create table");
    }
  };

  const handleTableAction = async (table) => {
      if (mode === "selection") {
          if (table.status !== "Available") {
              toast.error("This table is already occupied or reserved.");
              return;
          }
          // Redirect back to POS with this table selected
          router.push(`/restaurant/pos?tableId=${table._id}&tableName=${table.tableNo}`);
      } else {
          // Standard management behavior if needed, currently we use small buttons
      }
  }

  const updateStatus = async (id, status) => {
    try {
      await API.patch(`/restaurant/tables/${id}`, { status });
      toast.success("Status updated");
      fetchTables();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update status");
    }
  };

  // Grey shades only: light = free, medium + dashed = reserved, dark = in use
  const STATUS_STYLES = {
    Available: {
      card: "bg-surface border border-charcoal-200 text-charcoal-800",
      circle: "bg-charcoal-100",
      badge: "bg-charcoal-100 text-charcoal-800 border border-charcoal-200",
      divider: "border-charcoal-200",
    },
    Reserved: {
      card: "bg-charcoal-200 border-2 border-dashed border-charcoal-500 text-charcoal-900",
      circle: "bg-charcoal-100",
      badge: "bg-charcoal-500 text-white",
      divider: "border-charcoal-400",
    },
    Occupied: {
      card: "bg-charcoal-800 border border-charcoal-900 text-white",
      circle: "bg-charcoal-700",
      badge: "bg-charcoal-600 text-white",
      divider: "border-charcoal-600",
    },
  };
  const statusStyle = (status) => STATUS_STYLES[status] || STATUS_STYLES.Available;

  // Action buttons use the shade of the status they switch to
  const STATUS_BUTTONS = [
    { status: "Available", label: "Set Available", className: "bg-charcoal-100 text-charcoal-800 border border-charcoal-300 hover:bg-charcoal-50" },
    { status: "Reserved", label: "Set Reserved", className: "bg-charcoal-400 text-white hover:bg-charcoal-500" },
    { status: "Occupied", label: "Set Occupied", className: "bg-charcoal-800 text-white border border-charcoal-600 hover:bg-charcoal-700" },
  ];

  return (
    <div className="flex bg-page min-h-screen text-ink">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col h-screen overflow-hidden">
        <Navbar />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-20">
      <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink flex items-center gap-3">
            <svg className="w-8 h-8 text-ink-soft" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" /></svg>
            {mode === 'selection' ? "Select a Table" : "Table Management"}
          </h1>
          <p className="text-slate-600 mt-1">
              {mode === 'selection' ? "Choose an available table to assign the order." : "Manage restaurant seating and availability"}
          </p>
        </div>
        {!mode && (
            <button 
                onClick={() => setShowModal(true)}
                className="bg-charcoal-800 hover:bg-charcoal-600 text-white px-5 py-2.5 rounded-xl font-bold transition flex items-center gap-2 shadow-lg shadow-charcoal-600/20"
            >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"/></svg>
                Add Table
            </button>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {tables.map(table => {
          const look = statusStyle(table.status);
          return (
          <div
            key={table._id}
            onClick={() => handleTableAction(table)}
            className={`p-6 rounded-2xl shadow-sm flex flex-col align-center text-center justify-between transition-all ${look.card} ${mode === 'selection' && table.status === 'Available' ? 'cursor-pointer ring-offset-2 ring-offset-page hover:ring-2 hover:ring-charcoal-600' : ''} hover:shadow-lg`}
          >
            <div className="mb-4">
               <div className={`w-16 h-16 rounded-full mx-auto mb-3 flex items-center justify-center ${look.circle}`}>
                 <span className="text-2xl font-black">{table.tableNo}</span>
               </div>
               <p className="text-sm font-semibold opacity-80 mb-2">{table.capacity} Seats</p>
               <span className={`inline-flex px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest ${look.badge}`}>{table.status}</span>
            </div>

            {!mode && (
                <div className={`flex flex-wrap justify-center gap-2 mt-auto pt-4 border-t ${look.divider}`}>
                    {STATUS_BUTTONS.filter(b => b.status !== table.status).map(b => (
                      <button
                        key={b.status}
                        onClick={(e) => { e.stopPropagation(); updateStatus(table._id, b.status); }}
                        className={`text-xs px-3 py-1.5 rounded-lg transition font-bold text-center ${b.className}`}
                      >
                        {b.label}
                      </button>
                    ))}
                </div>
            )}

            {mode === 'selection' && table.status === 'Available' && (
                <div className={`mt-4 pt-4 border-t ${look.divider}`}>
                     <p className="text-xs font-bold uppercase tracking-widest">Click to Select</p>
                </div>
            )}
          </div>
          );
        })}
        {tables.length === 0 && <p className="text-slate-600 mt-4 col-span-full">No tables found.</p>}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm px-4">
          <div className="bg-surface border border-slate-200 w-full max-w-md rounded-2xl p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-ink mb-6">Add New Table</h2>
            <form onSubmit={createTable} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Table Number</label>
                <input required type="text" className="w-full bg-inset border border-slate-200 rounded-xl px-4 py-2.5 text-ink focus:border-charcoal-600 focus:ring-1 focus:ring-charcoal-600 outline-none transition" value={newTable.tableNo} onChange={(e) => setNewTable({...newTable, tableNo: e.target.value})} />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Capacity (Seats)</label>
                <input required type="number" min="1" className="w-full bg-inset border border-slate-200 rounded-xl px-4 py-2.5 text-ink focus:border-charcoal-600 focus:ring-1 focus:ring-charcoal-600 outline-none transition" value={newTable.capacity} onChange={(e) => setNewTable({...newTable, capacity: Number(e.target.value)})} />
              </div>
              <div className="flex gap-3 mt-8">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 px-4 py-2.5 rounded-xl font-bold text-slate-700 bg-inset hover:bg-slate-200 transition">Cancel</button>
                <button type="submit" className="flex-1 px-4 py-2.5 rounded-xl font-bold text-white bg-charcoal-800 hover:bg-charcoal-600 transition shadow-lg shadow-charcoal-600/20">Save Table</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
    </div>
    </div>
  );
}

export default function TablesPage() {
    return (
        <Suspense fallback={<div>Loading Tables...</div>}>
            <TablesContent />
        </Suspense>
    )
}

