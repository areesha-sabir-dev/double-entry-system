// Slows down password guessing: after too many wrong passwords for the same
// email from the same address, login is refused for a while. Kept in memory,
// so it resets when the server restarts.

const WINDOW_MS = 15 * 60 * 1000
const MAX_FAILURES_PER_EMAIL = 5
const MAX_FAILURES_PER_IP = 30

const failures = new Map() // key -> { count, firstAt }

const keysFor = (ip, email) => [`ip:${ip}`, `email:${ip}|${String(email).toLowerCase()}`]

const current = (key, now) => {
  const entry = failures.get(key)
  if (!entry) return null
  if (now - entry.firstAt > WINDOW_MS) {
    failures.delete(key)
    return null
  }
  return entry
}

// Returns minutes to wait if this login should be refused, otherwise 0.
const blockedMinutes = (ip, email, now = Date.now()) => {
  const [ipKey, emailKey] = keysFor(ip, email)
  const limits = [[ipKey, MAX_FAILURES_PER_IP], [emailKey, MAX_FAILURES_PER_EMAIL]]
  for (const [key, max] of limits) {
    const entry = current(key, now)
    if (entry && entry.count >= max) {
      return Math.max(1, Math.ceil((entry.firstAt + WINDOW_MS - now) / 60000))
    }
  }
  return 0
}

const recordFailure = (ip, email, now = Date.now()) => {
  for (const key of keysFor(ip, email)) {
    const entry = current(key, now)
    if (entry) entry.count += 1
    else failures.set(key, { count: 1, firstAt: now })
  }
}

const recordSuccess = (ip, email) => {
  failures.delete(keysFor(ip, email)[1])
}

// Drop stale entries now and then so the map cannot grow without limit
setInterval(() => {
  const now = Date.now()
  for (const key of failures.keys()) current(key, now)
}, WINDOW_MS).unref()

module.exports = { blockedMinutes, recordFailure, recordSuccess }
