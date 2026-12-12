"use client"

import { useState, useContext } from "react"
import toast from "react-hot-toast"
import API from "@/services/api"
import Sidebar from "@/components/Sidebar"
import Navbar from "@/components/Navbar"
import { AuthContext } from "@/context/AuthContext"

const fieldClass = "w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-inset text-ink placeholder-slate-500 focus:outline-none focus:border-charcoal-600 transition"
const labelClass = "block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1"

// Shows the form only once the user is loaded, so the fields start with the saved values
export default function ProfilePage() {
  const { user } = useContext(AuthContext)

  return (
    <div className="flex bg-page min-h-screen text-ink">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        <Navbar />
        <main className="p-4 sm:p-6 lg:p-8 max-w-3xl mx-auto w-full space-y-8">
          <header>
            <h1 className="text-2xl sm:text-4xl font-extrabold text-ink">My Profile</h1>
            <p className="text-slate-600 mt-2">Change your name, email or password.</p>
          </header>
          {user && <ProfileForm key={user._id} user={user} />}
        </main>
      </div>
    </div>
  )
}

function ProfileForm({ user }) {
  const { updateUser } = useContext(AuthContext)

  const [name, setName] = useState(user.name || "")
  const [email, setEmail] = useState(user.email || "")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [currentPassword, setCurrentPassword] = useState("")
  const [saving, setSaving] = useState(false)

  const emailChanged = email.trim().toLowerCase() !== String(user.email || "").toLowerCase()
  const needsCurrent = emailChanged || newPassword.length > 0
  const nothingChanged = name.trim() === user.name && !emailChanged && !newPassword

  const handleSave = async (e) => {
    e.preventDefault()
    if (saving) return
    if (!name.trim()) return toast.error("Name is required")
    if (!email.trim()) return toast.error("Email is required")
    if (newPassword && newPassword.length < 6) return toast.error("New password must be at least 6 characters")
    if (newPassword !== confirmPassword) return toast.error("The two new passwords do not match")
    if (needsCurrent && !currentPassword) return toast.error("Enter your current password to save this change")

    setSaving(true)
    try {
      const res = await API.put("/auth/me", {
        name: name.trim(),
        email: email.trim(),
        newPassword,
        currentPassword,
      })
      updateUser(res.data.user, res.data.token)
      setNewPassword("")
      setConfirmPassword("")
      setCurrentPassword("")
      toast.success("Profile saved")
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not save your profile")
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSave} className="glass-card p-6 sm:p-8 space-y-6">
      <div className="flex items-center gap-4">
        <div className="w-14 h-14 rounded-xl bg-charcoal-800 flex items-center justify-center shrink-0">
          <span className="text-xl font-black text-white">
            {(name.trim() || "U").split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase()}
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-bold text-lg text-ink truncate">{user.name}</p>
          <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${user.role === "owner" ? "bg-charcoal-600/20 text-ink" : "bg-slate-500/20 text-slate-700"}`}>
            {user.role || "staff"}
          </span>
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Your details</h2>
        <div>
          <label className={labelClass} htmlFor="profile-name">Name</label>
          <input id="profile-name" className={fieldClass} value={name} maxLength={100}
            onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </div>
        <div>
          <label className={labelClass} htmlFor="profile-email">Email</label>
          <input id="profile-email" type="email" className={fieldClass} value={email}
            onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          <p className="text-xs text-slate-600 mt-1">You will use this email to log in.</p>
        </div>
      </section>

      <section className="space-y-4 pt-6 border-t border-slate-200">
        <div>
          <h2 className="text-lg font-semibold">Change password</h2>
          <p className="text-xs text-slate-600 mt-1">Leave these empty to keep your current password.</p>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass} htmlFor="profile-new-password">New password</label>
            <input id="profile-new-password" type="password" className={fieldClass} value={newPassword} maxLength={72}
              placeholder="6–72 characters" onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" />
          </div>
          <div>
            <label className={labelClass} htmlFor="profile-confirm-password">Type it again</label>
            <input id="profile-confirm-password" type="password" className={fieldClass} value={confirmPassword} maxLength={72}
              onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" />
          </div>
        </div>
      </section>

      {needsCurrent && (
        <section className="space-y-2 p-4 rounded-xl bg-amber-100 border border-amber-200">
          <label className={labelClass} htmlFor="profile-current-password">Current password</label>
          <input id="profile-current-password" type="password" className={fieldClass} value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
          <p className="text-xs text-amber-800">Needed to change your email or password, so nobody else can do it.</p>
        </section>
      )}

      <button type="submit" disabled={saving || nothingChanged} className="w-full sm:w-auto px-8 py-3 btn-primary disabled:opacity-60">
        {saving ? "Saving..." : "Save changes"}
      </button>
    </form>
  )
}
