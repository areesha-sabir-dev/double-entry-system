const { rateLimit } = require("express-rate-limit")

const limit = (minutes, max, message) => rateLimit({
  windowMs: minutes * 60 * 1000,
  limit: max,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message }
})

// Every API call
const apiLimit = limit(1, 300, "Too many requests. Please wait a minute and try again.")

// Creating accounts, starting the demo and changing a password (each also runs slow hashing)
const accountLimit = limit(15, 20, "Too many attempts. Please try again in a few minutes.")

module.exports = { apiLimit, accountLimit }
