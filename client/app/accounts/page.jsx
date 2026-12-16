"use client"

import { useState, useEffect, useCallback } from "react"
import Sidebar from "@/components/Sidebar"
import Navbar from "@/components/Navbar"
import Select from "@/components/Select";
import API from "@/services/api"

// Which purposes belong to each category (keep in sync with server/utils/accountPurposes.js)
const PURPOSES_BY_CATEGORY = {
  Asset: ["Cash", "Bank", "Accounts Receivable", "Inventory", "Other"],
  Liability: ["Accounts Payable", "Loan", "Other"],
  Equity: ["Other"],
  Revenue: ["Food Sales", "Beverage Sales", "Delivery Income", "Other"],
  Expense: ["Rent Expense", "Salary Expense", "Electricity Expense", "Gas Expense", "Marketing Expense", "Other"]
}

const CATEGORY_NORMAL_BALANCE = {
  Asset: "Debit",
  Expense: "Debit",
  Liability: "Credit",
  Revenue: "Credit",
  Equity: "Credit"
}

const CATEGORY_COLOR = {
  Asset: "text-ink bg-charcoal-600/10 border-charcoal-600/30",
  Liability: "text-mauve-600 bg-mauve-500/10 border-mauve-500/30",
  Equity: "text-ink bg-charcoal-600/10 border-charcoal-600/30",
  Revenue: "text-sage-600 bg-sage-500/10 border-sage-500/30",
  Expense: "text-amber-600 bg-amber-500/10 border-amber-500/30"
}

const emptyForm = {
  name: "",
  code: "",
  category: "Asset",
  purpose: "Cash",
  normalBalance: "Debit",
  description: "",
  status: "Active"
}

export default function AccountsPage() {
  const [accounts, setAccounts] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const [isEditing, setIsEditing] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [formData, setFormData] = useState(emptyForm)

  // Group accounts by category for display
  const grouped = ["Asset", "Liability", "Equity", "Revenue", "Expense"].reduce((acc, cat) => {
    acc[cat] = accounts.filter(a => a.category === cat)
    return acc
  }, {})

  const fetchAccounts = useCallback(async () => {
    try {
      const res = await API.get("/accounts")
      setAccounts(res.data)
    } catch (error) {
      console.error("Failed to fetch accounts", error)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAccounts()
  }, [fetchAccounts])

  // When the category changes, suggest its normal balance and pick a purpose that fits it
  const handleCategoryChange = (category) => {
    const allowed = PURPOSES_BY_CATEGORY[category] || []
    setFormData(prev => ({
      ...prev,
      category,
      normalBalance: CATEGORY_NORMAL_BALANCE[category] || "Debit",
      purpose: allowed.includes(prev.purpose) ? prev.purpose : allowed[0]
    }))
  }

  // Purposes offered for the chosen category. An existing account whose purpose
  // doesn't fit still shows it, so the form displays what is saved.
  const allowedPurposes = PURPOSES_BY_CATEGORY[formData.category] || []
  const purposeOptions = allowedPurposes.includes(formData.purpose)
    ? allowedPurposes
    : [formData.purpose, ...allowedPurposes]
  const purposeMismatch = !allowedPurposes.includes(formData.purpose)

  const resetForm = () => {
    setFormData(emptyForm)
    setIsEditing(false)
    setEditingId(null)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      if (isEditing) {
        await API.put(`/accounts/${editingId}`, formData)
        alert("Account updated successfully")
      } else {
        await API.post("/accounts", formData)
        alert("Account created successfully")
      }
      resetForm()
      fetchAccounts()
    } catch (error) {
      alert(error.response?.data?.message || "Failed to save account")
    } finally {
      setSubmitting(false)
    }
  }

  const handleEdit = (account) => {
    setIsEditing(true)
    setEditingId(account._id)
    setFormData({
      name: account.name,
      code: account.code || "",
      category: account.category,
      purpose: account.purpose,
      normalBalance: account.normalBalance,
      description: account.description || "",
      status: account.status
    })
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const handleDelete = async (id, name) => {
    if (!confirm(`Delete "${name}"? This cannot be undone. Accounts with transactions cannot be deleted — set them to Inactive instead.`)) return
    try {
      await API.delete(`/accounts/${id}`)
      fetchAccounts()
    } catch (error) {
      alert(error.response?.data?.message || "Delete failed")
    }
  }

  const totalAccounts = accounts.length
  const activeAccounts = accounts.filter(a => a.status === "Active").length

  return (
    <div className="flex bg-page min-h-screen text-ink">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        <Navbar />
        <main className="p-4 sm:p-6 lg:p-8 space-y-10 max-w-7xl mx-auto w-full">

          {/* Header */}
          <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-4xl font-extrabold text-ink">
                Chart of Accounts
              </h1>
              <p className="text-slate-600 mt-1 text-sm">
                Professional double-entry accounting ledger — all accounts are manually configured.
              </p>
            </div>
            <div className="flex gap-4">
              <div className="text-center px-5 py-3 bg-inset border border-slate-200 rounded-xl">
                <p className="text-2xl font-black text-ink">{totalAccounts}</p>
                <p className="text-xs text-slate-600 uppercase font-bold tracking-wider">Total</p>
              </div>
              <div className="text-center px-5 py-3 bg-inset border border-slate-200 rounded-xl">
                <p className="text-2xl font-black text-sage-600">{activeAccounts}</p>
                <p className="text-xs text-slate-600 uppercase font-bold tracking-wider">Active</p>
              </div>
            </div>
          </header>

          <div className="grid lg:grid-cols-5 gap-8 items-start">

            {/* ── CREATE / EDIT FORM ── */}
            <section className="lg:col-span-2 bg-inset border border-slate-200 rounded-2xl p-6 space-y-5">
              <h2 className="text-lg font-bold border-b border-slate-200 pb-3 flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${isEditing ? "bg-amber-400 animate-pulse" : "bg-charcoal-600 animate-pulse"}`}></span>
                {isEditing ? "Edit Account" : "Create New Account"}
              </h2>

              <form onSubmit={handleSubmit} className="space-y-4">

                {/* Account Name */}
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                    Account Name <span className="text-mauve-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g., Cash in Hand"
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-inset text-ink placeholder-slate-500 focus:outline-none focus:border-charcoal-600 transition"
                  />
                </div>

                {/* Account Code */}
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                    Account Code <span className="text-slate-500">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    placeholder="e.g., 1001"
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-inset text-ink placeholder-slate-500 focus:outline-none focus:border-charcoal-600 transition"
                  />
                </div>

                {/* Account Category */}
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                    Account Category <span className="text-mauve-600">*</span>
                  </label>
                  <Select
                    required
                    value={formData.category}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-inset text-ink focus:outline-none focus:border-charcoal-600 transition"
                  >
                    <option value="Asset">Asset</option>
                    <option value="Liability">Liability</option>
                    <option value="Equity">Equity</option>
                    <option value="Revenue">Revenue (Income)</option>
                    <option value="Expense">Expense</option>
                  </Select>
                </div>

                {/* Account Purpose */}
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                    Account Purpose <span className="text-mauve-600">*</span>
                  </label>
                  <Select
                    required
                    value={formData.purpose}
                    onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-inset text-ink focus:outline-none focus:border-charcoal-600 transition"
                  >
                    {purposeOptions.map(p => (
                      <option key={p} value={p}>
                        {p}{!allowedPurposes.includes(p) ? ` (not valid for ${formData.category})` : ""}
                      </option>
                    ))}
                  </Select>
                  {purposeMismatch ? (
                    <p className="text-xs text-mauve-600 mt-1">
                      &quot;{formData.purpose}&quot; does not fit the {formData.category} category. Please choose another purpose.
                    </p>
                  ) : (
                    <p className="text-xs text-slate-500 mt-1">
                      Showing purposes for <span className="font-bold text-slate-600">{formData.category}</span> accounts
                    </p>
                  )}
                </div>

                {/* Normal Balance */}
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                    Normal Balance <span className="text-mauve-600">*</span>
                  </label>
                  <div className="flex gap-3">
                    {["Debit", "Credit"].map(nb => (
                      <label
                        key={nb}
                        className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg border cursor-pointer transition font-bold text-sm
                          ${formData.normalBalance === nb
                            ? nb === "Debit"
                              ? "border-charcoal-600 bg-charcoal-600/10 text-ink"
                              : "border-mauve-500 bg-mauve-500/10 text-mauve-600"
                            : "border-slate-200 bg-inset text-slate-600 hover:border-slate-300"
                          }`}
                      >
                        <input
                          type="radio"
                          name="normalBalance"
                          value={nb}
                          checked={formData.normalBalance === nb}
                          onChange={() => setFormData({ ...formData, normalBalance: nb })}
                          className="sr-only"
                        />
                        {nb}
                      </label>
                    ))}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Suggested for {formData.category}: <span className="font-bold text-slate-600">{CATEGORY_NORMAL_BALANCE[formData.category]}</span>
                  </p>
                </div>

                {/* Description */}
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                    Description <span className="text-slate-500">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Brief description of this account"
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-inset text-ink placeholder-slate-500 focus:outline-none focus:border-charcoal-600 transition"
                  />
                </div>

                {/* Status */}
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Status</label>
                  <Select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-inset text-ink focus:outline-none focus:border-charcoal-600 transition"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </Select>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 py-2.5 bg-charcoal-800 hover:bg-charcoal-900 disabled:opacity-50 text-white font-bold rounded-lg transition"
                  >
                    {submitting ? "Saving..." : isEditing ? "Update Account" : "Create Account"}
                  </button>
                  {isEditing && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="px-4 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-lg transition"
                    >
                      Cancel
                    </button>
                  )}
                </div>

              </form>
            </section>

            {/* ── ACCOUNTS LIST ── */}
            <section className="lg:col-span-3 space-y-6">

              {loading ? (
                <div className="py-16 text-center text-slate-600 font-bold">Loading accounts...</div>
              ) : accounts.length === 0 ? (
                <div className="py-16 text-center border border-dashed border-slate-200 rounded-2xl bg-inset">
                  <p className="text-5xl mb-4">📒</p>
                  <p className="text-lg font-bold text-slate-700">No accounts found.</p>
                  <p className="text-slate-600 mt-1 text-sm">Please create your first account using the form.</p>
                </div>
              ) : (
                ["Asset", "Liability", "Equity", "Revenue", "Expense"].map(cat => {
                  const catAccounts = grouped[cat]
                  if (catAccounts.length === 0) return null
                  return (
                    <div key={cat}>
                      <h3 className={`text-xs font-black uppercase tracking-widest mb-2 px-1 ${CATEGORY_COLOR[cat].split(" ")[0]}`}>
                        {cat} Accounts ({catAccounts.length})
                      </h3>
                      <div className="space-y-2">
                        {catAccounts.map(account => (
                          <div
                            key={account._id}
                            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-slate-200 rounded-xl bg-inset hover:bg-inset transition"
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                {account.code && (
                                  <span className="font-mono text-xs bg-inset text-ink px-1.5 py-0.5 rounded shrink-0">{account.code}</span>
                                )}
                                <h4 className="font-bold text-ink truncate">{account.name}</h4>
                                {account.status === "Inactive" && (
                                  <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded border shrink-0 text-mauve-600 bg-mauve-500/10 border-mauve-500/30`}>Inactive</span>
                                )}
                              </div>
                              <div className="flex flex-wrap gap-3 mt-1.5 text-xs text-slate-600">
                                <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold uppercase ${CATEGORY_COLOR[account.category]}`}>{account.category}</span>
                                <span>Purpose: <span className="text-slate-600">{account.purpose}</span></span>
                                <span>Normal Balance:
                                  <span className={`ml-1 font-bold ${account.normalBalance === "Debit" ? "text-ink" : "text-mauve-600"}`}>{account.normalBalance}</span>
                                </span>
                              </div>
                              {account.description && (
                                <p className="text-xs text-slate-500 mt-1 italic truncate">{account.description}</p>
                              )}
                            </div>

                            <div className="flex items-center gap-4 shrink-0">
                              <div className="text-right">
                                <p className="text-[9px] text-slate-500 uppercase font-black tracking-wider">Balance</p>
                                <p className="text-base font-black text-sage-600">Rs {(account.balance || 0).toLocaleString()}</p>
                              </div>
                              <div className="flex flex-col gap-1 text-right border-l border-slate-200 pl-3">
                                <button
                                  onClick={() => handleEdit(account)}
                                  className="text-xs font-bold text-ink hover:text-ink transition"
                                >Edit</button>
                                <button
                                  onClick={() => handleDelete(account._id, account.name)}
                                  className="text-xs font-bold text-mauve-600 hover:text-mauve-700 transition"
                                >Delete</button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })
              )}
            </section>
          </div>
        </main>
      </div>
    </div>
  )
}