// Sets a new password for a user who has forgotten theirs.
// Run from the server folder:  npm run reset-password
// It lists the users, asks which one, and asks for the new password twice.
// The password is typed in your own terminal and is never shown or saved anywhere else.

require("dotenv").config({ quiet: true })
const readline = require("readline")
const mongoose = require("mongoose")
const bcrypt = require("bcryptjs")
const User = require("../models/User")
const { validateNewUser } = require("../utils/users")

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY })

// Lines typed by the user, handed out one question at a time
const pending = []
const waiting = []
rl.on("line", (line) => (waiting.length ? waiting.shift()(line) : pending.push(line)))
rl.on("close", () => waiting.splice(0).forEach((resolve) => resolve(null)))

let hideTyping = false
// While a password is being typed nothing is shown on screen (like most terminals)
const originalWrite = rl._writeToOutput?.bind(rl)
if (originalWrite) {
  rl._writeToOutput = (text) => {
    if (!hideTyping) return originalWrite(text)
    if (text.includes("\n") || text.includes("\r")) originalWrite("\n")
  }
}

const ask = (question, { hidden = false } = {}) => {
  process.stdout.write(question)
  hideTyping = hidden && process.stdin.isTTY
  return new Promise((resolve) => {
    const done = (line) => {
      hideTyping = false
      if (hidden && !process.stdin.isTTY) process.stdout.write("\n")
      resolve(line === null ? null : hidden ? String(line) : String(line).trim())
    }
    pending.length ? done(pending.shift()) : waiting.push(done)
  })
}

const main = async () => {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is missing in server/.env")
  await mongoose.connect(process.env.MONGO_URI)

  const users = await User.find().sort({ _id: 1 })
  if (users.length === 0) {
    console.log("\nThere are no users yet. Open the app and sign up instead.")
    return
  }

  console.log("\nUsers in this system:")
  users.forEach((u, i) => console.log(`  ${i + 1}. ${u.name}  <${u.email}>  (${u.role || "staff"})`))

  const choice = await ask(`\nWhich user? Type the number (1-${users.length}): `)
  const user = users[Number(choice) - 1]
  if (!user) {
    console.log("No user with that number. Nothing was changed.")
    return
  }

  const password = await ask("New password (6-72 characters, typing stays hidden): ", { hidden: true })
  const again = await ask("Type the new password again: ", { hidden: true })

  if (!password || password !== again) {
    console.log("The two passwords do not match. Nothing was changed.")
    return
  }
  const check = validateNewUser({ name: user.name, email: user.email, password })
  if (check.error) {
    console.log(`${check.error}. Nothing was changed.`)
    return
  }

  user.password = await bcrypt.hash(password, 10)
  user.passwordChangedAt = new Date()
  await user.save()
  console.log(`\nDone. ${user.name} can now log in with ${user.email} and the new password.`)
}

main()
  .catch((err) => {
    console.error("\nCould not reset the password:", err.message)
    process.exitCode = 1
  })
  .finally(async () => {
    rl.close()
    await mongoose.disconnect().catch(() => {})
  })
