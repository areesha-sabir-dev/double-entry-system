// A brand-new, empty database gets the menu and the standard accounts on the server's
// first start, so a new live site works without running `npm run seed` by hand.
// A database that has any user, product or account is left alone.

const mongoose = require("mongoose")
const User = require("../models/User")
const Account = require("../models/Account")
const Product = require("../models/Product")
const { addMenu } = require("./menu")
const { addStandardAccounts } = require("./accounts")

const isEmpty = async () =>
  !(await User.exists({})) && !(await Product.exists({})) && !(await Account.exists({}))

// Returns what was added, or null when the database was not new
const fillNewDatabase = async () => {
  if (!(await isEmpty())) return null

  // Several copies of the server can start at once on Vercel; only the one that writes
  // this marker first fills the database, so the menu is not added twice.
  try {
    await mongoose.connection.collection("setup").insertOne({ _id: "filled", at: new Date() })
  } catch (err) {
    if (err.code === 11000) return null
    throw err
  }

  const menu = await addMenu(Product)
  const accounts = await addStandardAccounts(Account)
  return { products: menu.added, accounts: accounts.length }
}

module.exports = { fillNewDatabase }
