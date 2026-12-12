// Runs the public demo: fills the database with fake data, and erases and rebuilds it every
// DEMO_RESET_HOURS so one visitor's changes do not stay.
//
// Free hosts stop the server when nobody visits and may run several copies of it at once, so
// the time of the last rebuild is kept in the database. It is checked on requests rather than
// by a timer, and only one copy rebuilds at a time.

const mongoose = require("mongoose")
const User = require("../models/User")
const Account = require("../models/Account")
const { demoResetHours, isDemoMode } = require("../config/settings")
const { DEMO_USER_ID, DEMO_OWNER_ID, rebuildDemoData } = require("./demoData")

const STATE_ID = "demo"
const LOCK_MS = 60 * 1000 // a copy that stopped halfway blocks the others for at most this long
const WAIT_MS = 300

let builtAt = 0
let running = null

const isFresh = () => Date.now() - builtAt < demoResetHours() * 60 * 60 * 1000
const stateCollection = () => mongoose.connection.collection("demostates")
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const assertDemoName = () => {
  const name = mongoose.connection.name
  if (!/demo$/i.test(name)) {
    throw new Error(`DEMO_MODE erases all data, so the database name must end in "demo" (it is "${name}"). Nothing was changed.`)
  }
}

// Resetting deletes everything, so make sure this can never be a real database.
// `ours` means an earlier run already checked this database and filled it.
const assertDemoData = async (ours) => {
  const name = mongoose.connection.name
  if (await User.exists({ _id: { $nin: [DEMO_USER_ID, DEMO_OWNER_ID] } })) {
    throw new Error(`Database "${name}" contains real user accounts, so demo mode will not erase it. Nothing was changed.`)
  }
  if (!ours && !(await User.exists({ _id: DEMO_OWNER_ID })) && await Account.exists({})) {
    throw new Error(`Database "${name}" contains data that demo mode did not create, so it will not be erased. Nothing was changed.`)
  }
}

// Reserves the rebuild for this copy of the server; false when another copy has it
const claim = async (state) => {
  const now = Date.now()
  try {
    await stateCollection().updateOne(
      { _id: STATE_ID, builtAt: state?.builtAt ?? null, lockedUntil: { $not: { $gt: now } } },
      { $set: { lockedUntil: now + LOCK_MS } },
      { upsert: true }
    )
    return true
  } catch (err) {
    if (err.code === 11000) return false
    throw err
  }
}

const rebuild = async (state) => {
  try {
    await assertDemoData(Boolean(state?.ours))
  } catch (err) {
    if (state?.ours) await stateCollection().updateOne({ _id: STATE_ID }, { $unset: { lockedUntil: "" } })
    else await stateCollection().deleteOne({ _id: STATE_ID })
    throw err
  }
  await stateCollection().updateOne({ _id: STATE_ID }, { $set: { ours: true } })
  await rebuildDemoData()
  builtAt = Date.now()
  await stateCollection().updateOne({ _id: STATE_ID }, { $set: { builtAt }, $unset: { lockedUntil: "" } })
  console.log("Demo data rebuilt")
}

const refresh = async (io) => {
  assertDemoName()
  const giveUpAt = Date.now() + LOCK_MS + 10 * 1000
  while (Date.now() < giveUpAt) {
    const state = await stateCollection().findOne({ _id: STATE_ID })
    builtAt = state?.builtAt || 0
    if (isFresh()) return
    if (await claim(state)) {
      await rebuild(state)
      // Open pages load the fresh data
      for (const event of ["invoiceUpdate", "paymentUpdate", "productUpdate", "restaurantUpdate"]) io.emit(event, {})
      return
    }
    await wait(WAIT_MS)
  }
  throw new Error("Another copy of the server did not finish rebuilding the demo data")
}

// Rebuilds the demo data when it is due; requests that arrive together share one rebuild
const refreshDemo = async (io) => {
  if (isFresh()) return
  running ??= refresh(io).finally(() => { running = null })
  await running
}

const keepDemoFresh = async (req, res, next) => {
  if (!isDemoMode()) return next()
  try {
    await refreshDemo(req.io)
  } catch (err) {
    console.error("Demo reset failed:", err.message)
    return res.set("Retry-After", "5").status(503).json({ message: "The demo data is being refreshed. Please try again in a few seconds." })
  }
  next()
}

module.exports = { refreshDemo, keepDemoFresh }
