const mongoose = require("mongoose")
const Invoice = require("../models/Invoice")
const Product = require("../models/Product")
const Transaction = require("../models/Transaction")
const Report = require("../models/Report")
const { sendError } = require("../utils/errors")
const { postDebit, postCredit, findOrCreateAccount, SYSTEM_ACCOUNTS } = require("../utils/ledger")
const { takeStock, restock } = require("../utils/stock")
const { newNumber } = require("../utils/numbers")

exports.createInvoice = async (req, res) => {
    try {
        const { products } = req.body
        const customerName = String(req.body.customerName || "").trim().slice(0, 100)

        if (!customerName) {
            return res.status(400).json({ message: "Customer name is required" })
        }

        if (!Array.isArray(products) || products.length === 0) {
            return res.status(400).json({ message: "No products selected" })
        }
        // Each product once, so stock is checked against the full quantity
        if (new Set(products.map(p => String(p?.product))).size !== products.length) {
            return res.status(400).json({ message: "The same product is listed twice" })
        }

        // Validate every line and check stock before changing anything
        let total = 0
        const invoiceProducts = []
        const lines = []

        for (const item of products) {
            const quantity = Number(item?.quantity)
            if (!Number.isInteger(quantity) || quantity <= 0) {
                return res.status(400).json({ message: "Each product quantity must be a whole number greater than zero" })
            }

            // Only a real id: an object such as { $ne: null } would run as a database query
            const product = mongoose.isValidObjectId(item?.product) ? await Product.findById(item.product) : null
            if (!product) {
                return res.status(400).json({ message: "One of the selected products was not found" })
            }

            if ((product.quantity || 0) < quantity) {
                return res.status(400).json({ message: `Not enough stock for ${product.name} (available: ${product.quantity || 0})` })
            }

            total += product.price * quantity
            invoiceProducts.push({ product: product._id, quantity, price: product.price })
            lines.push({ product, quantity })
        }

        // Accounts Receivable (debit) and Sales (credit)
        const receivable = await findOrCreateAccount(SYSTEM_ACCOUNTS.receivable)
        const sales = await findOrCreateAccount(SYSTEM_ACCOUNTS.sales)
        total = Math.round(total * 100) / 100

        // Take the stock; the check above is only for a friendly message, this one is safe
        // when two invoices sell the last item at the same time
        const stockLines = lines.map(({ product, quantity }) => ({ productId: product._id, quantity }))
        const short = await takeStock(stockLines)
        if (short) {
            const { product } = lines[stockLines.indexOf(short)]
            return res.status(400).json({ message: `Not enough stock for ${product.name}` })
        }

        let invoice
        try {
            invoice = await Invoice.create({
                invoice_number: newNumber("INV"),
                customerName,
                products: invoiceProducts,
                totalAmount: total,
                status: "Pending",
                paymentStatus: "Unpaid"
            })
        } catch (err) {
            await restock(stockLines).catch(() => {})
            throw err
        }

        // Save transaction in Report collection
        await Report.create({
            debitAccount: receivable._id,
            creditAccount: sales._id,
            amount: total,
            status: "Pending",
            invoice: invoice._id,
            customerName: customerName,
            type: "invoice"
        })

        // Debit AR
        await Transaction.create({
            account: receivable._id,
            type: "debit",
            amount: total,
            description: `Invoice ${invoice._id} created for ${customerName}`,
            invoice: invoice._id,
            status: "Pending"
        })
        await postDebit(receivable, total)

        // Credit Sales
        await Transaction.create({
            account: sales._id,
            type: "credit",
            amount: total,
            description: `Invoice ${invoice._id} created for ${customerName}`,
            invoice: invoice._id,
            status: "Pending"
        })
        await postCredit(sales, total)

        // Real-time emit
        if (req.io) {
            req.io.emit("invoiceUpdate", { type: "create", invoice })
            req.io.emit("productUpdate", { type: "stockUpdate" })
        }

        res.status(201).json({
            message: "Invoice created successfully",
            invoice
        })

    } catch (err) {
        sendError(res, err)
    }
}

exports.getAllInvoices = async (req, res) => {
    try {
        const invoices = await Invoice.find().populate("products.product").sort({ createdAt: -1 })
        res.json(invoices)
    } catch (err) {
        sendError(res, err)
    }
}
