// Rules for names, emails and passwords, checked in the browser before a form is sent.
// The server checks the same rules again (server/utils/users.js); keep the two in step.

export const NAME_MAX = 50
export const EMAIL_MAX = 254
export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 72

const NAME_PATTERN = /^\p{L}[\p{L}\p{M} .'-]*$/u
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/

// Each check returns an error message, or "" when the value is fine.
export const checkName = (value) => {
  const name = value.trim().replace(/\s+/g, " ")
  if (!name) return "Please enter your name"
  if (name.length < 2) return "Name must be at least 2 characters"
  if (name.length > NAME_MAX) return `Name must be at most ${NAME_MAX} characters`
  if (!NAME_PATTERN.test(name)) return "Use letters only (spaces, dots, apostrophes and hyphens are fine)"
  return ""
}

export const checkEmail = (value) => {
  const email = value.trim()
  if (!email) return "Please enter your email"
  if (email.length > EMAIL_MAX || !EMAIL_PATTERN.test(email)) return "Please enter a valid email, like name@example.com"
  return ""
}

// The parts of a new password, shown as a checklist while the person types
export const passwordRules = (password) => [
  { label: `At least ${PASSWORD_MIN} characters`, met: password.length >= PASSWORD_MIN },
  { label: "At least one letter", met: /\p{L}/u.test(password) },
  { label: "At least one number", met: /\p{N}/u.test(password) },
]

export const checkNewPassword = (password) => {
  if (!password) return "Please choose a password"
  if (new TextEncoder().encode(password).length > PASSWORD_MAX) return `Password must be at most ${PASSWORD_MAX} characters`
  const unmet = passwordRules(password).find((rule) => !rule.met)
  return unmet ? `Password needs: ${unmet.label.toLowerCase()}` : ""
}
