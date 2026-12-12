"use client"

import {useState, useEffect, useCallback} from "react"
import API from "../services/api"

export default function InvoiceForm(){

 const [type, setType] = useState("Sale")
 const [customer,setCustomer] = useState("")
 const [supplier,setSupplier] = useState("")
 const [total,setTotal] = useState("")
 
 const [accounts, setAccounts] = useState([])
 const [debitAccountId, setDebitAccountId] = useState("")
 const [creditAccountId, setCreditAccountId] = useState("")

 const fetchAccounts = useCallback(() =>
   API.get("/accounts")
     .then((res) => {
       setAccounts(res.data)
     })
     .catch((err) => {
       console.error("Failed to fetch accounts", err)
     }), []);

 useEffect(() => {
    fetchAccounts()
 }, [fetchAccounts])

 const submit = async()=>{
    if (type === "Sale" && !customer.trim()) {
        alert("Customer name is required for sales.");
        return;
    }
    if (type === "Purchase" && !supplier.trim()) {
        alert("Supplier name is required for purchases.");
        return;
    }
    if (!total || isNaN(parseFloat(total)) || parseFloat(total) <= 0) {
        alert("Please enter a valid positive total amount.");
        return;
    }
    if (!debitAccountId || !creditAccountId) {
        alert("Please select both Debit and Credit accounts.");
        return;
    }

    try {
        const data = {
            type,
            total: parseFloat(total),
            debitAccountId,
            creditAccountId
        }
        if (type === "Sale") {
            data.customer = customer.trim()
        } else {
            data.supplier = supplier.trim()
        }
        
        await API.post("/invoices/create", data)
        setCustomer("");
        setSupplier("");
        setTotal("");
        setDebitAccountId("");
        setCreditAccountId("");
        alert("Invoice Created");
    } catch (err) {
        alert(err?.response?.data?.message || "Error creating invoice");
    }
 }

 return(

    <div className="flex flex-col gap-4 bg-surface rounded-2xl shadow-lg p-8 items-center animate-fade-in w-full max-w-md mx-auto">
        <h2 className="text-xl font-bold text-slate-700">Create Transaction</h2>
        
        <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="border-2 border-charcoal-200 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-charcoal-500 w-full"
        >
            <option value="Sale">Sale</option>
            <option value="Purchase">Purchase</option>
        </select>

        {type === "Sale" ? (
            <input
                className="border-2 border-charcoal-200 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-charcoal-500 w-full"
                placeholder="Customer Name"
                value={customer}
                onChange={(e)=>setCustomer(e.target.value)}
            />
        ) : (
            <input
                className="border-2 border-charcoal-200 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-charcoal-500 w-full"
                placeholder="Supplier Name"
                value={supplier}
                onChange={(e)=>setSupplier(e.target.value)}
            />
        )}

        <input
            className="border-2 border-charcoal-200 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-charcoal-500 w-full"
            placeholder="Total Amount"
            type="number"
            value={total}
            onChange={(e)=>setTotal(e.target.value)}
        />

        <div className="w-full space-y-3 pt-3 border-t border-slate-200">
             <label className="text-sm font-semibold text-slate-600">Accounting Ledger mapping</label>
             <select
                value={debitAccountId}
                onChange={(e) => setDebitAccountId(e.target.value)}
                className="border-2 border-slate-200 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-charcoal-500 w-full"
             >
                 <option value="">Select Debit Account...</option>
                 {accounts.map(acc => (
                     <option key={acc._id} value={acc._id}>{acc.name} ({acc.type})</option>
                 ))}
             </select>

             <select
                value={creditAccountId}
                onChange={(e) => setCreditAccountId(e.target.value)}
                className="border-2 border-slate-200 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-sage-400 w-full"
             >
                 <option value="">Select Credit Account...</option>
                 {accounts.map(acc => (
                     <option key={acc._id} value={acc._id}>{acc.name} ({acc.type})</option>
                 ))}
             </select>
        </div>

        <button
            className="bg-gradient-to-r from-charcoal-800 to-charcoal-600 text-white px-6 py-2 rounded-lg font-bold shadow-lg hover:from-charcoal-600 hover:to-charcoal-800 transition-all w-full mt-4"
            onClick={submit}
        >
            Create Entry
        </button>
    </div>

 )

}