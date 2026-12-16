// Copies everything in your own database (MONGO_URI in server/.env) to the live database,
// so the live site has the same users, accounts, products, orders and invoices.
// Run from the server folder, with LIVE_URI set to the live database's address:
//   $env:LIVE_URI = "mongodb+srv://USER:PASSWORD@cluster.xxxxx.mongodb.net/restaurant?..."
//   npm run copy-to-live
//
// The live database must have no users yet (a new database, or one that only has the
// menu and accounts the server added on its own); those are replaced by your copy.
// It asks you to type the live database's name before it changes anything.

require("dotenv").config({ quiet: true })
const readline = require("readline")
const mongoose = require("mongoose")

const lines = readline.createInterface({ input: process.stdin })[Symbol.asyncIterator]()
const ask = async (question) => {
  process.stdout.write(question)
  const { value, done } = await lines.next()
  return done ? null : String(value).trim()
}

// Explains the usual connection problems in plain words
const explain = (err) => {
  const text = String(err?.message || err)
  if (/bad auth|authentication failed/i.test(text)) return "The username or password is wrong. In Atlas, open Database Users > Edit > Edit Password and set it again."
  if (/ENOTFOUND|querySrv/i.test(text)) return "The cluster's address is wrong. Copy the string again from Atlas (Connect > Drivers)."
  if (/timed out|Server selection|ECONNREFUSED/i.test(text)) return "Atlas did not answer. In Atlas, open Network Access and make sure 0.0.0.0/0 is listed and Active."
  if (/Invalid scheme|URI|parse/i.test(text)) return "The address is not written correctly. It must start with mongodb+srv:// and have no spaces or quotes."
  return text
}

const connect = async (label, uri) => {
  try {
    const connection = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 15000 }).asPromise()
    console.log(`${label}: database "${connection.name}" on ${connection.host}`)
    return connection
  } catch (err) {
    console.log(`Could not connect to the ${label.toLowerCase()} database. ${explain(err)}`)
    return null
  }
}

const userCollections = async (db) =>
  (await db.listCollections({}, { nameOnly: true }).toArray())
    .map((c) => c.name)
    .filter((name) => !name.startsWith("system."))
    .sort()

const main = async () => {
  if (!process.env.MONGO_URI) return console.log("MONGO_URI is not set in server/.env. Nothing was changed.")
  if (!process.env.LIVE_URI) return console.log('LIVE_URI is not set. Run: $env:LIVE_URI = "the live connection string". Nothing was changed.')
  if (process.env.LIVE_URI.trim() === process.env.MONGO_URI.trim()) return console.log("LIVE_URI is the same as your own database. Nothing was changed.")

  const source = await connect("Your own", process.env.MONGO_URI)
  if (!source) return
  const live = await connect("Live", process.env.LIVE_URI.trim())
  if (!live) return source.close()

  try {
    if (live.name === "test") {
      return console.log('\nThe live address has no database name, so the data would go to "test".\nAdd one after ".mongodb.net/", for example ".mongodb.net/restaurant?...". Nothing was changed.')
    }
    if (source.host === live.host && source.name === live.name) {
      return console.log("Both addresses point to the same database. Nothing was changed.")
    }
    if ((await live.db.collection("users").countDocuments()) > 0) {
      return console.log("\nThe live database already has user accounts, so it was not changed.")
    }

    const names = await userCollections(source.db)
    console.log("\nThis copies:")
    for (const name of names) console.log(`  ${String(await source.db.collection(name).countDocuments()).padStart(5)} ${name}`)
    const liveNames = await userCollections(live.db)
    if (liveNames.length) console.log(`\nIt first empties these in the live database: ${liveNames.join(", ")}`)
    console.log("Your own database is only read, never changed.\n")

    const typed = await ask(`Type the live database name (${live.name}) to copy: `)
    if (typed !== live.name) return console.log("The name did not match. Nothing was changed.")

    for (const name of liveNames) await live.db.collection(name).deleteMany({})
    for (const name of names) {
      const docs = await source.db.collection(name).find().toArray()
      if (docs.length) await live.db.collection(name).insertMany(docs, { ordered: false })
    }
    // The server would otherwise add the menu and accounts again on a database it thinks is new
    await live.db.collection("setup").updateOne({ _id: "filled" }, { $set: { at: new Date(), copied: true } }, { upsert: true })

    console.log(`\nDone. Copied ${names.length} collections to "${live.name}".`)
    console.log("On the live site, log in with the same email and password you use on your computer.")
  } finally {
    await source.close()
    await live.close()
  }
}

main()
  .catch((err) => {
    console.error("Something went wrong:", explain(err))
    process.exitCode = 1
  })
  .finally(() => process.stdin.destroy())
