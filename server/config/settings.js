// Options read from server/.env (see .env.example)
const isOn = (value) => String(value || "").trim().toLowerCase() === "true"

// Public demo: fake data that is erased and rebuilt on a schedule
exports.isDemoMode = () => isOn(process.env.DEMO_MODE)

// Whether anyone may sign up after the owner account exists
exports.isOpenSignupAllowed = () => isOn(process.env.ALLOW_SIGNUP) && !exports.isDemoMode()

// Once, after a demo goes live: delete the demo's made-up data on startup (demo/clearDemo.js)
exports.shouldClearDemoData = () => isOn(process.env.CLEAR_DEMO_DATA) && !exports.isDemoMode()

exports.demoResetHours = () => {
  const hours = Number(process.env.DEMO_RESET_HOURS)
  return Number.isFinite(hours) && hours > 0 && hours <= 24 * 20 ? hours : 6
}

// Number of proxies in front of the server; needed to see each visitor's real address
exports.trustedProxies = () => {
  const count = Number(process.env.TRUST_PROXY)
  return Number.isInteger(count) && count > 0 ? count : 0
}

const MIN_SECRET_LENGTH = 32

// Returns a message describing a problem that makes it unsafe to start, or null
exports.configProblem = () => {
  const secret = process.env.JWT_SECRET || ""
  if (!process.env.MONGO_URI) return "MONGO_URI is not set in server/.env"
  if (!secret) return "JWT_SECRET is not set in server/.env"
  if (secret.length < MIN_SECRET_LENGTH) return `JWT_SECRET must be at least ${MIN_SECRET_LENGTH} characters (see .env.example)`
  return null
}
