// Adds the 45 food and drink items of the menu (data/menu.js) to the products.
// Run from the server folder:  npm run add-menu
// Products that are already there keep their price and stock, so it is safe to run again.
require("dotenv").config()
const mongoose = require("mongoose")
const connectDB = require("../config/db")
const Product = require("../models/Product")
const { addMenu, MENU } = require("../data/menu")

const run = async () => {
  await connectDB()
  const { added, updated } = await addMenu(Product)
  const kept = MENU.length - added - updated
  console.log(`Menu: ${added} added, ${updated} given a picture, ${kept} already there.`)
}

run()
  .catch((err) => {
    console.error("Could not add the menu:", err.message)
    process.exitCode = 1
  })
  .finally(() => mongoose.disconnect())
