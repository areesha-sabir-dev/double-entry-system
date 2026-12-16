"use client"

import { useState, useContext, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AuthContext } from "../../context/AuthContext"
import API from "../../services/api"
import PasswordInput from "../../components/PasswordInput"
import { FieldError, FormAlert } from "../../components/FormMessages"
import { SIGNED_UP_KEY } from "../../utils/authStore"
import {
  checkName, checkEmail, checkNewPassword, passwordRules,
  NAME_MAX, EMAIL_MAX, PASSWORD_MAX,
} from "../../utils/validation"

const FIELDS = ["name", "email", "password", "confirm"]

export default function Signup() {

  const { signup } = useContext(AuthContext)
  const router = useRouter()
  const [values, setValues] = useState({ name: "", email: "", password: "", confirm: "" })
  // Hidden field that people never see; only bots fill it in (the server then refuses)
  const [website, setWebsite] = useState("")
  const [submitting, setSubmitting] = useState(false)
  // Field errors show once a field is left or the form is sent, not while typing the first time
  const [touched, setTouched] = useState({})
  const [formError, setFormError] = useState("")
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

  const errors = {
    name: checkName(values.name),
    email: checkEmail(values.email),
    password: checkNewPassword(values.password),
    confirm: !values.confirm ? "Please type your password again"
      : values.confirm !== values.password ? "The two passwords do not match" : "",
  }
  const shown = (field) => (touched[field] ? errors[field] : "")
  const leave = (field) => () => setTouched((t) => ({ ...t, [field]: true }))
  const edit = (field) => (e) => {
    setValues((v) => ({ ...v, [field]: e.target.value }))
    setFormError("")
  }
  // Props every field shares: its value, error state and where its message is
  const fieldProps = (field) => ({
    name: field,
    value: values[field],
    onChange: edit(field),
    onBlur: leave(field),
    "aria-invalid": Boolean(shown(field)),
    "aria-describedby": shown(field) ? `signup-${field}-error` : undefined,
    className: "input-glass w-full px-4 py-3",
  })

  const handleSignup = async (e) => {
    e.preventDefault()
    if (submitting) return
    setTouched({ name: true, email: true, password: true, confirm: true })
    const firstBad = FIELDS.find((field) => errors[field])
    // Fields are found by name, so the first one with a problem gets the cursor
    if (firstBad) return e.currentTarget.elements.namedItem(firstBad)?.focus()

    setSubmitting(true)
    const email = values.email.trim()
    const result = await signup({ name: values.name.trim(), email, password: values.password, website })
    if (result.ok) {
      // The account exists now; the new user logs in on the login page
      sessionStorage.setItem(SIGNED_UP_KEY, email)
      router.push("/login")
    } else {
      setFormError(result.message)
      setSubmitting(false)
    }
  }

  if (closed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page px-4">
        <div className="w-full max-w-md bg-surface border border-lilac-200 rounded-2xl shadow-sm p-10 flex flex-col gap-5 text-center">
          <h2 className="text-2xl font-bold text-ink">Signup is closed</h2>
          <p className="text-lilac-600">New people are added by the owner of this system.</p>
          <Link href="/login" className="btn-primary py-3">Back to login</Link>
        </div>
      </div>
    )
  }

  const showRules = values.password !== "" || touched.password
  const rulesMet = passwordRules(values.password).every((rule) => rule.met)
  const passwordExtra = shown("password") && (!values.password || rulesMet) ? shown("password") : ""

  return (
    <div className="flex min-h-screen items-center justify-center bg-page px-4 py-8">
      <form
        onSubmit={handleSignup}
        noValidate
        className="relative w-full max-w-md bg-surface border border-lilac-200 rounded-2xl shadow-sm p-10 flex flex-col gap-5"
      >
        <div className="flex items-center justify-center gap-3 mb-2"><div className="w-10 h-10 bg-plum-800 rounded-xl flex items-center justify-center"><span className="text-lg font-black text-white">DE</span></div><span className="text-xl font-bold tracking-tight text-ink">Double Entry <span className="text-ink">System</span></span></div>
        <div className="text-center mb-2"><h2 className="text-2xl font-bold text-ink">{firstUser ? "Create owner account" : "Create an account"}</h2>
        <p className="text-sm text-lilac-600 mt-1">{firstUser ? "The first account is the owner and can manage users." : "Sign up to start using the system."}</p></div>

        <FormAlert>{formError}</FormAlert>

        <input
          {...fieldProps("name")}
          type="text"
          autoComplete="name"
          placeholder="Full name"
          aria-label="Full name"
          maxLength={NAME_MAX}
        />
        <FieldError id="signup-name-error">{shown("name")}</FieldError>

        <input
          {...fieldProps("email")}
          type="email"
          autoComplete="email"
          placeholder="Email"
          aria-label="Email"
          maxLength={EMAIL_MAX}
        />
        <FieldError id="signup-email-error">{shown("email")}</FieldError>

        <PasswordInput
          {...fieldProps("password")}
          autoComplete="new-password"
          placeholder="Password"
          aria-label="Password"
          maxLength={PASSWORD_MAX}
          aria-describedby={showRules ? `signup-password-rules${passwordExtra ? " signup-password-error" : ""}` : "signup-password-hint"}
        />
        {/* Problems the checklist does not show: nothing typed, or too long */}
        <FieldError id="signup-password-error">{passwordExtra}</FieldError>
        {showRules ? (
          <ul id="signup-password-rules" className="-mt-3 flex flex-col gap-1 text-sm" aria-label="Password rules">
            {passwordRules(values.password).map((rule) => (
              <li key={rule.label} className={`flex items-center gap-2 ${rule.met ? "text-sage-700" : "text-lilac-600"}`}>
                <span aria-hidden="true" className="w-4 text-center font-bold">{rule.met ? "✓" : "•"}</span>
                {rule.label}
                <span className="sr-only">{rule.met ? "(done)" : "(not yet)"}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p id="signup-password-hint" className="-mt-3 text-sm text-lilac-600">At least 8 characters, with a letter and a number.</p>
        )}

        <PasswordInput
          {...fieldProps("confirm")}
          autoComplete="new-password"
          placeholder="Confirm password"
          aria-label="Confirm password"
          maxLength={PASSWORD_MAX}
        />
        <FieldError id="signup-confirm-error">{shown("confirm")}</FieldError>

        {/* Only bots fill this in: people cannot see it and screen readers skip it */}
        <div className="bot-trap" aria-hidden="true">
          <label>
            Website
            <input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </label>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="btn-primary w-full py-3"
        >
          {submitting ? "Creating account..." : "Create account"}
        </button>
        <p className="text-center text-sm text-lilac-600">
          Already have an account?{" "}
          <Link href="/login" className="text-ink font-semibold underline underline-offset-2 hover:text-plum-600">Login</Link>
        </p>
      </form>
    </div>
  )
}
