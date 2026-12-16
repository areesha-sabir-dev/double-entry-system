"use client"

import { useState, useContext, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import toast from "react-hot-toast"
import { AuthContext } from "../../context/AuthContext"
import API from "../../services/api"
import PasswordInput from "../../components/PasswordInput"

export default function Signup() {

  const { signup } = useContext(AuthContext)
  const router = useRouter()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [submitting, setSubmitting] = useState(false)
  // The very first account becomes the owner; later ones are staff
  const [firstUser, setFirstUser] = useState(false)
  const [closed, setClosed] = useState(false)

  useEffect(() => {
    API.get("/auth/signup-status")
      .then((res) => {
        setFirstUser(Boolean(res.data.firstUser))
        setClosed(!res.data.open)
      })
      .catch(() => setFirstUser(false))
  }, [])

  const handleSignup = async (e) => {
    e.preventDefault()
    if (submitting) return
    if (!name.trim() || !email.trim() || !password) return toast.error("All fields are required")
    if (password.length < 6) return toast.error("Password must be at least 6 characters")
    setSubmitting(true)
    const ok = await signup({ name: name.trim(), email: email.trim(), password })
    // The account exists now; the new user logs in on the login page
    if (ok) router.push("/login")
    else setSubmitting(false)
  }

  if (closed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page px-4">
        <div className="w-full max-w-md bg-surface border border-slate-200 rounded-2xl shadow-sm p-10 flex flex-col gap-5 text-center">
          <h2 className="text-2xl font-bold text-ink">Signup is closed</h2>
          <p className="text-slate-600">New people are added by the owner of this system.</p>
          <Link href="/login" className="btn-primary py-3">Back to login</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-page px-4">
      <form
        onSubmit={handleSignup}
        className="w-full max-w-md bg-surface border border-slate-200 rounded-2xl shadow-sm p-10 flex flex-col gap-5"
      >
        <div className="flex items-center justify-center gap-3 mb-2"><div className="w-10 h-10 bg-charcoal-800 rounded-xl flex items-center justify-center"><span className="text-lg font-black text-white">DE</span></div><span className="text-xl font-bold tracking-tight text-ink">Double Entry <span className="text-ink">System</span></span></div>
        <div className="text-center mb-2"><h2 className="text-2xl font-bold text-ink">{firstUser ? "Create owner account" : "Create an account"}</h2>
        <p className="text-sm text-slate-600 mt-1">{firstUser ? "The first account is the owner and can manage users." : "Sign up to start using the system."}</p></div>
        <input
          type="text"
          name="name"
          autoComplete="name"
          placeholder="Name"
          className="input-glass w-full px-4 py-3"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          type="email"
          name="email"
          autoComplete="email"
          placeholder="Email"
          className="input-glass w-full px-4 py-3"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <PasswordInput
          name="password"
          autoComplete="new-password"
          placeholder="Password (6–72 characters)"
          maxLength={72}
          className="input-glass w-full px-4 py-3"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button
          type="submit"
          disabled={submitting}
          className="btn-primary w-full py-3"
        >
          {submitting ? "Creating account..." : "Create account"}
        </button>
        <p className="text-center text-sm text-slate-600">
          Already have an account?{" "}
          <Link href="/login" className="text-ink font-semibold hover:text-ink">Login</Link>
        </p>
      </form>
    </div>
  )
}
