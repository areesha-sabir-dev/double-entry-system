"use client"

import { useState, useContext, useEffect, useRef } from "react"
import Link from "next/link"
import { AuthContext } from "../../context/AuthContext"
import API from "../../services/api"
import PasswordInput from "../../components/PasswordInput"
import { FieldError, FormAlert } from "../../components/FormMessages"
import { checkEmail, EMAIL_MAX, PASSWORD_MAX } from "../../utils/validation"
import { SIGNED_UP_KEY } from "../../utils/authStore"

export default function Login() {

  const { login, demoLogin } = useContext(AuthContext)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [submitting, setSubmitting] = useState(false)
  // Field errors show once a field is left or the form is sent, not while typing the first time
  const [touched, setTouched] = useState({})
  const [formError, setFormError] = useState("")
  const [notice, setNotice] = useState("")
  const emailRef = useRef(null)
  const passwordRef = useRef(null)
  // What the server offers: { open, demo }. null until it answers, which can take
  // a while when a free host has put the server to sleep.
  const [server, setServer] = useState(null)
  const [unreachable, setUnreachable] = useState(false)

  useEffect(() => {
    API.get("/auth/signup-status")
      .then((res) => setServer(res.data))
      .catch(() => setUnreachable(true))
  }, [])

  // Just signed up: say so and fill in the email
  useEffect(() => {
    const signedUp = sessionStorage.getItem(SIGNED_UP_KEY)
    if (signedUp === null) return
    sessionStorage.removeItem(SIGNED_UP_KEY)
    setEmail(signedUp)
    setNotice("Your account is ready. Log in with your email and password.")
    passwordRef.current?.focus()
  }, [])

  const errors = {
    email: checkEmail(email),
    password: password ? "" : "Please enter your password",
  }
  const shown = (field) => (touched[field] ? errors[field] : "")
  const leave = (field) => () => setTouched((t) => ({ ...t, [field]: true }))
  // A new attempt starts with a clean slate
  const edit = (setter) => (e) => {
    setter(e.target.value)
    setFormError("")
  }

  const handleDemo = async () => {
    if (submitting) return
    setSubmitting(true)
    setFormError("")
    const result = await demoLogin()
    if (!result.ok) {
      setFormError(result.message)
      setSubmitting(false)
    }
  }

  const handleLogin = async (e) => {
    e.preventDefault()
    if (submitting) return
    setTouched({ email: true, password: true })
    setNotice("")
    if (errors.email) return emailRef.current?.focus()
    if (errors.password) return passwordRef.current?.focus()
    setSubmitting(true)
    const result = await login({ email: email.trim(), password })
    if (!result.ok) {
      setFormError(result.message)
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-page px-4">
      <form
        onSubmit={handleLogin}
        noValidate
        className="w-full max-w-md bg-surface border border-lilac-200 rounded-2xl shadow-sm p-10 flex flex-col gap-5"
      >
        <div className="flex items-center justify-center gap-3 mb-2"><div className="w-10 h-10 bg-plum-800 rounded-xl flex items-center justify-center"><span className="text-lg font-black text-white">DE</span></div><span className="text-xl font-bold tracking-tight text-ink">Double Entry <span className="text-ink">System</span></span></div>
        <div className="text-center mb-2"><h2 className="text-2xl font-bold text-ink">Welcome back</h2><p className="text-sm text-lilac-600 mt-1">Log in to your account</p></div>

        <FormAlert type="success">{notice}</FormAlert>
        <FormAlert>{formError}</FormAlert>

        <input
          ref={emailRef}
          type="email"
          name="email"
          autoComplete="email"
          placeholder="Email"
          aria-label="Email"
          maxLength={EMAIL_MAX}
          aria-invalid={Boolean(shown("email"))}
          aria-describedby={shown("email") ? "login-email-error" : undefined}
          className="input-glass w-full px-4 py-3"
          value={email}
          onChange={edit(setEmail)}
          onBlur={leave("email")}
        />
        <FieldError id="login-email-error">{shown("email")}</FieldError>

        <PasswordInput
          ref={passwordRef}
          name="password"
          autoComplete="current-password"
          placeholder="Password"
          aria-label="Password"
          maxLength={PASSWORD_MAX}
          aria-invalid={Boolean(shown("password"))}
          aria-describedby={shown("password") ? "login-password-error" : undefined}
          className="input-glass w-full px-4 py-3"
          value={password}
          onChange={edit(setPassword)}
          onBlur={leave("password")}
        />
        <FieldError id="login-password-error">{shown("password")}</FieldError>

        <button
          type="submit"
          disabled={submitting}
          className="btn-primary w-full py-3"
        >
          {submitting ? "Logging in..." : "Login"}
        </button>

        {server?.demo && (
          <div className="flex flex-col gap-2 pt-5 border-t border-lilac-200">
            <button
              type="button"
              onClick={handleDemo}
              disabled={submitting}
              className="w-full py-3 rounded-lg border border-plum-800 text-ink font-semibold hover:bg-inset transition disabled:opacity-60"
            >
              Try the demo
            </button>
            <p className="text-center text-xs text-lilac-600">No account needed. The demo uses made-up data that is reset regularly.</p>
          </div>
        )}

        {server?.open && (
          <p className="text-center text-sm text-lilac-600">
            Don&apos;t have an account?{" "}
            <Link href="/signup" className="text-ink font-semibold underline underline-offset-2 hover:text-plum-600">Sign up</Link>
          </p>
        )}
        {server && !server.open && !server.demo && (
          <p className="text-center text-sm text-lilac-600">Need an account? Ask the owner to add you.</p>
        )}
        {!server && (
          <p className="text-center text-sm text-lilac-600" role="status">
            {unreachable ? "Could not reach the server. Please try again in a minute." : "Connecting to the server…"}
          </p>
        )}
      </form>
    </div>
  )
}
