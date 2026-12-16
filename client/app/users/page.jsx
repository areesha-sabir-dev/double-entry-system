"use client"

import { useState, useEffect, useContext, useCallback } from "react"
import toast from "react-hot-toast"
import API from "@/services/api"
import Sidebar from "@/components/Sidebar"
import Navbar from "@/components/Navbar"
import { AuthContext } from "@/context/AuthContext"

export default function UsersPage() {
  const { user } = useContext(AuthContext)
  const isOwner = user?.role === "owner"

  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({ name: "", email: "", password: "" })
  const [submitting, setSubmitting] = useState(false)

  const fetchUsers = useCallback(async () => {
    try {
      const res = await API.get("/users")
      setUsers(res.data)
    } catch (err) {
      if (err.response?.status !== 403) toast.error("Could not load users")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isOwner) fetchUsers()
  }, [isOwner, fetchUsers])

  const handleAdd = async (e) => {
    e.preventDefault()
    if (submitting) return
    if (!form.name.trim() || !form.email.trim() || !form.password) return toast.error("All fields are required")
    setSubmitting(true)
    try {
      await API.post("/users", form)
      toast.success(`${form.name.trim()} can now log in`)
      setForm({ name: "", email: "", password: "" })
      fetchUsers()
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not add user")
    } finally {
      setSubmitting(false)
    }
  }

  const handleRemove = async (target) => {
    if (!confirm(`Remove ${target.name}? They will no longer be able to log in.`)) return
    try {
      await API.delete(`/users/${target._id}`)
      toast.success("User removed")
      fetchUsers()
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not remove user")
    }
  }

  return (
    <div className="flex bg-page min-h-screen text-ink">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        <Navbar />
        <main className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto w-full space-y-8">
          <header>
            <h1 className="text-2xl sm:text-4xl font-extrabold text-ink">Users</h1>
            <p className="text-lilac-600 mt-2">People who can log in to this system. Only the owner can add or remove them.</p>
          </header>

          {!isOwner ? (
            <p className="glass-card p-8 text-center text-lilac-600">Only the owner can manage users.</p>
          ) : (
            <div className="grid md:grid-cols-5 gap-8 items-start">
              <form onSubmit={handleAdd} className="glass-card p-6 space-y-4 md:col-span-2">
                <h2 className="text-lg font-semibold">Add a staff member</h2>
                <input className="w-full input-glass" placeholder="Name" autoComplete="off"
                  value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <input className="w-full input-glass" type="email" placeholder="Email" autoComplete="off"
                  value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                <input className="w-full input-glass" type="password" placeholder="Password (8+ characters, a letter and a number)" autoComplete="new-password" maxLength={72}
                  value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                <p className="text-xs text-lilac-600">Give them this email and password so they can log in.</p>
                <button type="submit" disabled={submitting} className="w-full btn-primary bg-plum-800 hover:bg-plum-600 disabled:opacity-60">
                  {submitting ? "Adding..." : "Add user"}
                </button>
              </form>

              <section className="glass-card p-6 md:col-span-3 space-y-3">
                <h2 className="text-lg font-semibold">All users</h2>
                {loading && <p className="text-lilac-600 text-sm">Loading…</p>}
                {users.map((u) => (
                  <div key={u._id} className="flex items-center justify-between p-3 rounded-xl bg-inset border border-lilac-200">
                    <div>
                      <p className="font-semibold text-ink">{u.name}</p>
                      <p className="text-xs text-lilac-600">{u.email}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${u.role === "owner" ? "bg-plum-600/20 text-ink" : "bg-lilac-500/20 text-lilac-700"}`}>
                        {u.role || "staff"}
                      </span>
                      {u.role !== "owner" && (
                        <button onClick={() => handleRemove(u)} className="text-xs text-mauve-600 hover:text-mauve-700 font-semibold">Remove</button>
                      )}
                    </div>
                  </div>
                ))}
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
