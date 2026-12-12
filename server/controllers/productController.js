const mongoose = require("mongoose")
const Product = require("../models/Product")
const { sendError } = require("../utils/errors")

// Checks product fields. `partial` allows leaving fields out (for edits).
// Returns { error } or { values } with only the allowed, cleaned-up fields.
const readProduct = (body, partial) => {
    const values = {}

    if (body.name !== undefined || !partial) {
        const name = String(body.name ?? "").trim()
        if (!name) return { error: "Product name is required" }
        values.name = name
    }
    if (body.price !== undefined || !partial) {
        const price = Number(body.price)
        if (body.price === "" || body.price === null || !Number.isFinite(price) || price < 0) {
            return { error: "Price must be a number of zero or more" }
        }
        values.price = Math.round(price * 100) / 100
    }
    if (body.quantity !== undefined) {
        const quantity = Number(body.quantity)
        if (body.quantity === "" || !Number.isInteger(quantity) || quantity < 0) {
            return { error: "Stock must be a whole number of zero or more" }
        }
        values.quantity = quantity
    }
    return { values }
}

exports.getAllProducts = async (req, res) => {
    try {
        const products = await Product.find()
        res.json(products)
    } catch (err) {
        sendError(res, err)
    }
}

exports.createProduct = async (req, res) => {
    try {
        const { error, values } = readProduct(req.body, false)
        if (error) return res.status(400).json({ message: error })

        const product = await Product.create(values)

        if (req.io) {
            req.io.emit("productUpdate", { type: "create", product })
        }

        res.status(201).json(product)
    } catch (err) {
        sendError(res, err)
    }
}

exports.deleteProduct = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Product not found" })
        const product = await Product.findByIdAndDelete(req.params.id)
        if (!product) return res.status(404).json({ message: "Product not found" })

        if (req.io) {
            req.io.emit("productUpdate", { type: "delete", productId: req.params.id })
        }

        res.json({ message: "Product deleted" })
    } catch (err) {
        sendError(res, err)
    }
}

exports.updateProduct = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Product not found" })
        const { error, values } = readProduct(req.body, true)
        if (error) return res.status(400).json({ message: error })

        const product = await Product.findByIdAndUpdate(req.params.id, values, { returnDocument: "after", runValidators: true })
        if (!product) return res.status(404).json({ message: "Product not found" })

        if (req.io) {
            req.io.emit("productUpdate", { type: "update", product })
        }

        res.json(product)
    } catch (err) {
        sendError(res, err)
    }
}
