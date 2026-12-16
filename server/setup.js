const mongoose = require("mongoose")
const Account = require("./models/Account")
require("dotenv").config()

const connectDB = require("./config/db")

const createDefaultAccounts = async () => {
    await connectDB()

    const accounts = [
        { name: "Cash", category: "Asset", purpose: "Cash", normalBalance: "Debit" },
        { name: "Bank", category: "Asset", purpose: "Bank", normalBalance: "Debit" },
        { name: "Accounts Receivable", category: "Asset", purpose: "Accounts Receivable", normalBalance: "Debit" },
        { name: "Inventory", category: "Asset", purpose: "Inventory", normalBalance: "Debit" },
        { name: "Accounts Payable", category: "Liability", purpose: "Accounts Payable", normalBalance: "Credit" },
        { name: "Sales", category: "Revenue", purpose: "Food Sales", normalBalance: "Credit" },
        { name: "Purchases", category: "Expense", purpose: "Other", normalBalance: "Debit" },
        { name: "Rent", category: "Expense", purpose: "Rent Expense", normalBalance: "Debit" },
        { name: "Capital", category: "Equity", purpose: "Other", normalBalance: "Credit" }
    ].map(acc => ({ ...acc, balance: 0 }))

    for (const acc of accounts) {
        const exists = await Account.findOne({ name: acc.name })
        if (!exists) {
            await Account.create(acc)
            console.log(`Created account: ${acc.name}`)
        }
    }

    // The 45 food and drink items of the menu (data/menu.js)
    const Product = require("./models/Product")
    const { addMenu } = require("./data/menu")
    const { added, updated } = await addMenu(Product)
    console.log(`Menu: ${added} products added, ${updated} given a picture`)

    console.log("Default accounts and products setup complete")
    process.exit()
}

createDefaultAccounts()