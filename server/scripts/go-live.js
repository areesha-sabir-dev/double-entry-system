// Turns a database that ran the public demo into a real, empty restaurant.
// Run from the server folder, with MONGO_URI set to the live database:
//   npm run go-live
// (On Vercel you can instead set CLEAR_DEMO_DATA to true and redeploy: see the README.)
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
const { checkDatabase, countDemoData, clearDemoData } = require("../demo/clearDemo")

const lines = readline.createInterface({ input: process.stdin })[Symbol.asyncIterator]()
const ask = async (question) => {
  process.stdout.write(question)
  const { value, done } = await lines.next()
  return done ? null : String(value).trim()
}

const REFUSED = {
  "real-users": "This database has real user accounts, so it is not a demo database. Nothing was changed.",
  "no-demo": "There is no demo data in this database. Nothing was changed.",
}

const main = async () => {
  if (!process.env.MONGO_URI) {
    console.log("MONGO_URI is not set. Set it to the live database first. Nothing was changed.")
    return
  }
  await mongoose.connect(process.env.MONGO_URI)
  const name = mongoose.connection.name
  console.log(`Connected to database "${name}" on ${mongoose.connection.host}`)

  const status = await checkDatabase()
  if (REFUSED[status]) return console.log(REFUSED[status])

  const { deleted, products } = await countDemoData()
  console.log("\nThis deletes the demo's made-up data:")
  for (const [label, count] of deleted) console.log(`  ${String(count).padStart(5)} ${label}`)
  console.log(`It keeps all ${products} products and their stock.`)
  console.log("\nTurn demo mode off first: on Vercel set DEMO_MODE to false and redeploy the API.")
  console.log("While it is on, the site stops working once the demo data is gone.\n")

  const typed = await ask(`Type the database name (${name}) to delete the demo data: `)
  if (typed !== name) return console.log("The name did not match. Nothing was changed.")

  const result = await clearDemoData()
  if (REFUSED[result.status]) return console.log(REFUSED[result.status])

  console.log("\nDone. The demo data is gone.")
  console.log(`Products: ${result.products} (${result.menu.added} menu items added, ${result.menu.updated} given a picture)`)
  console.log(`Accounts added: ${result.accounts.join(", ") || "none"}`)
  console.log("\nNow open the website and sign up straight away: the first account becomes the owner.")
}

main()
  .catch((err) => {
    console.error("Something went wrong:", err.message)
    process.exitCode = 1
  })
  .finally(() => mongoose.disconnect())
  .finally(() => process.stdin.destroy())
