const User = require("../models/User")

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD_LENGTH = 6
// bcrypt only uses the first 72 bytes of a password, so longer ones are refused
const MAX_PASSWORD_BYTES = 72

// Checks name, email and password for a new user.
// Returns { error } or { name, email, password } with cleaned-up values.
const validateNewUser = (body) => {
  const name = String(body.name || "").trim()
  const email = String(body.email || "").trim().toLowerCase()
  const password = String(body.password || "")

  if (!name) return { error: "Name is required" }
  if (name.length > 100) return { error: "Name is too long" }
  if (!EMAIL_PATTERN.test(email)) return { error: "Please enter a valid email address" }
  if (password.length < MIN_PASSWORD_LENGTH) return { error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` }
  if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) return { error: `Password must be at most ${MAX_PASSWORD_BYTES} characters` }

  return { name, email, password }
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

module.exports = { validateNewUser, findByEmail, ensureOwner, isDuplicateKeyError }
