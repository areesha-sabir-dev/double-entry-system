// Turns a database that ran the public demo into a real, empty restaurant.
// Used by `npm run go-live` and, when CLEAR_DEMO_DATA is true, by the server on startup.
//
// It deletes the demo's made-up users, accounts, transactions, invoices, orders, tables
// and reports. It keeps every product with its stock, gives the menu items their
// pictures and adds the menu items that are missing, and adds the standard accounts.
// It never touches a database that has a real user account.

const mongoose = require("mongoose")
const User = require("../models/User")
const Account = require("../models/Account")
const Product = require("../models/Product")
const Transaction = require("../models/Transaction")
const Report = require("../models/Report")
const Invoice = require("../models/Invoice")
const RestaurantOrder = require("../models/RestaurantOrder")
const RestaurantTable = require("../models/RestaurantTable")
const Entry = require("../models/Entry")
const Item = require("../models/Item")
const { DEMO_USER_ID, DEMO_OWNER_ID } = require("./demoData")
const { addMenu } = require("../data/menu")
const { addStandardAccounts } = require("../data/accounts")

const DEMO_DATA = [
  ["users", User],
  ["accounts", Account],
  ["transactions", Transaction],
  ["invoices", Invoice],
  ["restaurant orders", RestaurantOrder],
  ["tables", RestaurantTable],
  ["reports", Report],
  ["ledger entries", Entry],
  ["invoice items", Item],
]

const demoState = () => mongoose.connection.collection("demostates")

const hasRealUsers = () => User.exists({ _id: { $nin: [DEMO_USER_ID, DEMO_OWNER_ID] } })

// "real-users", "no-demo" or "demo": whether there is demo data that may be cleared
const checkDatabase = async () => {
  if (await hasRealUsers()) return "real-users"
  const filledByDemo = (await demoState().countDocuments()) > 0 || (await User.exists({ _id: DEMO_OWNER_ID }))
  return filledByDemo ? "demo" : "no-demo"
}

// How many documents of each kind would be deleted, and how many products stay
const countDemoData = async () => ({
  deleted: await Promise.all(DEMO_DATA.map(async ([label, Model]) => [label, await Model.countDocuments()])),
  products: await Product.countDocuments(),
})

// Deletes the demo data. Returns { status } and, when it cleared, what it added.
const clearDemoData = async () => {
  const status = await checkDatabase()
  if (status !== "demo") return { status }

  // Only one caller clears: the one that removes the demo's marker. Several copies of the
  // server can start at once on Vercel, and they must not add the menu twice.
  const claimed =
    (await demoState().findOneAndDelete({})) ||
    (await User.findOneAndDelete({ _id: DEMO_OWNER_ID }))
  if (!claimed) return { status: "no-demo" }

  // Checked again in case someone signed up in the meantime
  if (await hasRealUsers()) return { status: "real-users" }

  for (const [, Model] of DEMO_DATA) await Model.deleteMany({})
  await demoState().deleteMany({})

  const menu = await addMenu(Product)
  const accounts = await addStandardAccounts(Account)
  return { status: "cleared", menu, accounts, products: await Product.countDocuments() }
}

module.exports = { checkDatabase, countDemoData, clearDemoData }
