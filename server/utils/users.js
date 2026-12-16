const User = require("../models/User")

// The same rules are checked in the browser (client/utils/validation.js); keep them in step.
const NAME_MIN = 2
const NAME_MAX = 50
// Letters of any language, with spaces, dots, apostrophes and hyphens between them
const NAME_PATTERN = /^\p{L}[\p{L}\p{M} .'-]*$/u
const EMAIL_MAX = 254
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/
const PASSWORD_MIN = 8
// bcrypt only uses the first 72 bytes of a password, so longer ones are refused
const PASSWORD_MAX_BYTES = 72

// Each check returns an error message, or "" when the value is fine.
const checkName = (name) => {
  if (!name) return "Name is required"
  if (name.length < NAME_MIN) return `Name must be at least ${NAME_MIN} characters`
  if (name.length > NAME_MAX) return `Name must be at most ${NAME_MAX} characters`
  if (!NAME_PATTERN.test(name)) return "Name can only have letters, spaces, dots, apostrophes and hyphens"
  return ""
}

const checkEmail = (email) => {
  if (!email) return "Email is required"
  if (email.length > EMAIL_MAX || !EMAIL_PATTERN.test(email)) return "Please enter a valid email address"
  return ""
}

const checkPassword = (password) => {
  if (!password) return "Password is required"
  if (password.length < PASSWORD_MIN) return `Password must be at least ${PASSWORD_MIN} characters`
  if (Buffer.byteLength(password, "utf8") > PASSWORD_MAX_BYTES) return `Password must be at most ${PASSWORD_MAX_BYTES} characters`
  if (!/\p{L}/u.test(password) || !/\p{N}/u.test(password)) return "Password must have at least one letter and one number"
  return ""
}

// Spaces at the ends are dropped and runs of spaces inside a name become one
const cleanName = (value) => String(value || "").trim().replace(/\s+/g, " ")
const cleanEmail = (value) => String(value || "").trim().toLowerCase()

// Checks name, email and password for a new user.
// Returns { error } or { name, email, password } with cleaned-up values.
const validateNewUser = (body) => {
  const name = cleanName(body.name)
  const email = cleanEmail(body.email)
  const password = String(body.password || "")

  const error = checkName(name) || checkEmail(email) || checkPassword(password)
  return error ? { error } : { name, email, password }
}

// Case-insensitive exact match, so accounts created before emails were
// normalised (e.g. "Name@Mail.com") are still found.
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const findByEmail = (email) => User.findOne({ email: { $regex: `^${escapeRegex(email)}$`, $options: "i" } })

// Makes sure exactly one owner exists: users created before roles existed
// have none, so the oldest user becomes the owner.
const ensureOwner = async () => {
  const owner = await User.findOne({ role: "owner" })
  if (owner) return owner
  const oldest = await User.findOne().sort({ _id: 1 })
  if (!oldest) return null
  await User.updateOne({ _id: oldest._id }, { $set: { role: "owner" } })
  oldest.role = "owner"
  return oldest
}

const isDuplicateKeyError = (err) => err && err.code === 11000

module.exports = {
  validateNewUser, checkName, checkEmail, checkPassword, cleanName, cleanEmail,
  findByEmail, ensureOwner, isDuplicateKeyError
}
