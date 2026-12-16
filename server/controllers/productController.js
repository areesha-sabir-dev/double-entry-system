const mongoose = require("mongoose")
const Product = require("../models/Product")
const { sendError } = require("../utils/errors")

// Products come from the menu (data/menu.js, added with `npm run add-menu`).
// On the Products page people can only add stock to them.

// The most that can be added in one go, so a typo like 10000000 is refused
const MAX_STOCK_ADD = 10000

exports.getAllProducts = async (req, res) => {
    try {
        // Menu order: by category, then by name
        const products = await Product.find().sort({ category: 1, name: 1 })
        res.json(products)
    } catch (err) {
        sendError(res, err)
    }
}

// ADD STOCK: { amount } more of this product arrived. Stock only goes up here;
// it goes down when items are sold, and comes back when an order is cancelled.
exports.addStock = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Product not found" })

        const amount = Number(req.body.amount)
        if (req.body.amount === "" || !Number.isInteger(amount) || amount < 1 || amount > MAX_STOCK_ADD) {
            return res.status(400).json({ message: `Add a whole number from 1 to ${MAX_STOCK_ADD}` })
        }

        // $inc, so two people adding stock at the same time both count
        const product = await Product.findByIdAndUpdate(
            req.params.id,
            { $inc: { quantity: amount } },
            { returnDocument: "after" }
        )
        if (!product) return res.status(404).json({ message: "Product not found" })

        if (req.io) {
            req.io.emit("productUpdate", { type: "update", product })
        }

        res.json(product)
    } catch (err) {
        sendError(res, err)
    }
}
