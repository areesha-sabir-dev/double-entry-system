"use client"

import { useState, useEffect, useCallback } from "react"
import API from "../services/api"

export default function Receivables() {
    const [invoices, setInvoices] = useState([])

    const fetchReceivables = useCallback(() =>
      API.get("/invoices/receivables")
        .then((res) => {
          setInvoices(res.data)
        })
        .catch((err) => {
          alert("Error fetching receivables")
        }), []);

    useEffect(() => {
        fetchReceivables()
    }, [fetchReceivables])

    const payInvoice = async (id) => {
        try {
            const invoice = invoices.find(i => i._id === id)
            await API.post(`/invoices/${id}/pay`, { amount: invoice.total, paymentMethod: "Cash" })
            fetchReceivables()
        } catch (err) {
            alert("Error recording payment")
        }
    }

    return (
        <div className="p-8">
            <h2 className="text-2xl mb-4">Accounts Receivable</h2>
            <ul>
                {invoices.map(inv => (
                    <li key={inv._id} className="flex justify-between items-center border-b p-2">
                        <span>{inv.customer} - Rs {inv.total} ({inv.status})</span>
                        {inv.status !== "Paid" && <button onClick={() => payInvoice(inv._id)} className="bg-sage-500 text-white p-1">Pay</button>}
                    </li>
                ))}
            </ul>
        </div>
    )
}