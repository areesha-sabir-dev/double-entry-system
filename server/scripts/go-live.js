// Turns a database that ran the public demo into a real, empty restaurant.
// Run from the server folder, with MONGO_URI set to the live database:
//   npm run go-live
//
// It deletes the demo's made-up data: its users, accounts, transactions, invoices,
// orders, tables and reports. It keeps every product with its stock, gives the menu
// items their pictures and adds the menu items that are missing, and adds the standard
// accounts (Cash, Bank, Sales, Rent and others).
//
// It only works on a database that demo mode filled, and stops if the database has
// any real user account. It asks you to type the database's name before it deletes.

require("dotenv").config({ quiet: true })
const readline = require("readline")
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
const { DEMO_USER_ID, DEMO_OWNER_ID } = require("../demo/demoData")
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

const lines = readline.createInterface({ input: process.stdin })[Symbol.asyncIterator]()
const ask = async (question) => {
  process.stdout.write(question)
  const { value, done } = await lines.next()
  return done ? null : String(value).trim()
}

const main = async () => {
  if (!process.env.MONGO_URI) {
    console.log("MONGO_URI is not set. Set it to the live database first. Nothing was changed.")
    return
  }
  await mongoose.connect(process.env.MONGO_URI)
  const name = mongoose.connection.name
  console.log(`Connected to database "${name}" on ${mongoose.connection.host}`)

  if (await User.exists({ _id: { $nin: [DEMO_USER_ID, DEMO_OWNER_ID] } })) {
    console.log("This database has real user accounts, so it is not a demo database. Nothing was changed.")
    return
  }
  const filledByDemo = (await demoState().countDocuments()) > 0 || (await User.exists({ _id: DEMO_OWNER_ID }))
  if (!filledByDemo) {
    console.log("There is no demo data in this database. Nothing was changed.")
    return
  }

  console.log("\nThis deletes the demo's made-up data:")
  for (const [label, Model] of DEMO_DATA) console.log(`  ${String(await Model.countDocuments()).padStart(5)} ${label}`)
  console.log(`It keeps all ${await Product.countDocuments()} products and their stock.`)
  console.log("\nTurn demo mode off first: on Vercel set DEMO_MODE to false and redeploy the API.")
  console.log("While it is on, the site stops working once the demo data is gone.\n")

  const typed = await ask(`Type the database name (${name}) to delete the demo data: `)
  if (typed !== name) {
    console.log("The name did not match. Nothing was changed.")
    return
  }

  for (const [, Model] of DEMO_DATA) await Model.deleteMany({})
  await demoState().deleteMany({})

  const menu = await addMenu(Product)
  const accounts = await addStandardAccounts(Account)

  console.log("\nDone. The demo data is gone.")
  console.log(`Products: ${await Product.countDocuments()} (${menu.added} menu items added, ${menu.updated} given a picture)`)
  console.log(`Accounts added: ${accounts.join(", ") || "none"}`)
  console.log("\nNow open the website and sign up straight away: the first account becomes the owner.")
}

main()
  .catch((err) => {
    console.error("Something went wrong:", err.message)
    process.exitCode = 1
  })
  .finally(() => mongoose.disconnect())
  .finally(() => process.stdin.destroy())
