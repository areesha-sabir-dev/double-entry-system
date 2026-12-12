// Runs the public demo: erases the database and fills it with fake data when the
// server starts, and again every DEMO_RESET_HOURS so one visitor's changes do not stay.

const mongoose = require("mongoose")
const User = require("../models/User")
const Account = require("../models/Account")
const { demoResetHours } = require("../config/settings")
const { DEMO_USER_ID, DEMO_OWNER_ID, rebuildDemoData } = require("./demoData")

let resetting = false

// Resetting deletes everything, so make sure this can never be a real database
const assertDemoDatabase = async () => {
  const name = mongoose.connection.name
  if (!/demo$/i.test(name)) {
    throw new Error(`DEMO_MODE erases all data, so the database name must end in "demo" (it is "${name}"). Nothing was changed.`)
  }
  if (await User.exists({ _id: { $nin: [DEMO_USER_ID, DEMO_OWNER_ID] } })) {
    throw new Error(`Database "${name}" contains real user accounts, so demo mode will not erase it. Nothing was changed.`)
  }
  if (!(await User.exists({ _id: DEMO_OWNER_ID })) && await Account.exists({})) {
    throw new Error(`Database "${name}" contains data that demo mode did not create, so it will not be erased. Nothing was changed.`)
  }
}

const reset = async (io) => {
  if (resetting) return
  resetting = true
  try {
    await assertDemoDatabase()
    await rebuildDemoData()
    console.log("Demo data rebuilt")
  } finally {
    resetting = false
  }
  // Open pages load the fresh data
  for (const event of ["invoiceUpdate", "paymentUpdate", "productUpdate", "restaurantUpdate"]) io.emit(event, {})
}

const startDemo = async (io) => {
  await reset(io)
  setInterval(() => {
    reset(io).catch((err) => console.error("Demo reset failed:", err.message))
  }, demoResetHours() * 60 * 60 * 1000).unref()
}

// Answers politely during the second or two a reset takes
const blockDuringReset = (req, res, next) => {
  if (!resetting) return next()
  res.set("Retry-After", "5").status(503).json({ message: "The demo data is being refreshed. Please try again in a few seconds." })
}

module.exports = { startDemo, blockDuringReset }
