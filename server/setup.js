const mongoose = require("mongoose")
const Account = require("./models/Account")
require("dotenv").config()

const connectDB = require("./config/db")

const createDefaultAccounts = async () => {
    await connectDB()

    const { addStandardAccounts } = require("./data/accounts")
    for (const name of await addStandardAccounts(Account)) console.log(`Created account: ${name}`)

    // The 45 food and drink items of the menu (data/menu.js)
    const Product = require("./models/Product")
    const { addMenu } = require("./data/menu")
    const { added, updated } = await addMenu(Product)
    console.log(`Menu: ${added} products added, ${updated} given a picture`)

    console.log("Default accounts and products setup complete")
    process.exit()
}

createDefaultAccounts()