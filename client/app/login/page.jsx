"use client"

import { useState, useContext, useEffect } from "react"
import Link from "next/link"
import toast from "react-hot-toast"
import { AuthContext } from "../../context/AuthContext"
import API from "../../services/api"
import PasswordInput from "../../components/PasswordInput"

export default function Login() {

  const { login, demoLogin } = useContext(AuthContext)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [submitting, setSubmitting] = useState(false)
  // What the server offers: { open, demo }. null until it answers, which can take
  // a while when a free host has put the server to sleep.
  const [server, setServer] = useState(null)
  const [unreachable, setUnreachable] = useState(false)

  useEffect(() => {
    API.get("/auth/signup-status")
      .then((res) => setServer(res.data))
      .catch(() => setUnreachable(true))
  }, [])

  const handleDemo = async () => {
    if (submitting) return
    setSubmitting(true)
    const ok = await demoLogin()
    if (!ok) setSubmitting(false)
  }

  const handleLogin = async (e) => {
    e.preventDefault()
    if (submitting) return
    if (!email.trim() || !password) return toast.error("Please enter email and password")
    setSubmitting(true)
    const ok = await login({ email: email.trim(), password })
    if (!ok) setSubmitting(false)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-page px-4">
      <form
        onSubmit={handleLogin}
        className="w-full max-w-md bg-surface border border-slate-200 rounded-2xl shadow-sm p-10 flex flex-col gap-5"
      >
        <div className="flex items-center justify-center gap-3 mb-2"><div className="w-10 h-10 bg-charcoal-800 rounded-xl flex items-center justify-center"><span className="text-lg font-black text-white">DE</span></div><span className="text-xl font-bold tracking-tight text-ink">Double Entry <span className="text-ink">System</span></span></div>
        <div className="text-center mb-2"><h2 className="text-2xl font-bold text-ink">Welcome back</h2><p className="text-sm text-slate-600 mt-1">Log in to your account</p></div>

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
          autoComplete="current-password"
          placeholder="Password"
          className="input-glass w-full px-4 py-3"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <button
          type="submit"
          disabled={submitting}
          className="btn-primary w-full py-3"
        >
          {submitting ? "Logging in..." : "Login"}
        </button>

        {server?.demo && (
          <div className="flex flex-col gap-2 pt-5 border-t border-slate-200">
            <button
              type="button"
              onClick={handleDemo}
              disabled={submitting}
              className="w-full py-3 rounded-lg border border-charcoal-800 text-ink font-semibold hover:bg-inset transition disabled:opacity-60"
            >
              Try the demo
            </button>
            <p className="text-center text-xs text-slate-600">No account needed. The demo uses made-up data that is reset regularly.</p>
          </div>
        )}

        {server?.open && (
          <p className="text-center text-sm text-slate-600">
            Don&apos;t have an account?{" "}
            <Link href="/signup" className="text-ink font-semibold underline underline-offset-2 hover:text-charcoal-600">Sign up</Link>
          </p>
        )}
        {server && !server.open && !server.demo && (
          <p className="text-center text-sm text-slate-600">Need an account? Ask the owner to add you.</p>
        )}
        {!server && (
          <p className="text-center text-sm text-slate-600" role="status">
            {unreachable ? "Could not reach the server. Please try again in a minute." : "Connecting to the server…"}
          </p>
        )}
      </form>
    </div>
  )
}
