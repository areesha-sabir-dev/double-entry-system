const mongoose = require("mongoose")
const Invoice = require("../models/Invoice")
const Transaction = require("../models/Transaction")
const Report = require("../models/Report")
const { sendError } = require("../utils/errors")
const { postDebit, postCredit, findOrCreateAccount, SYSTEM_ACCOUNTS, isInvoicePaid, UNPAID_INVOICE } = require("../utils/ledger")

exports.receivePayment = async (req, res) => {
    try {
        const { invoiceId } = req.body

        // Only a real id: an object such as { $ne: null } would run as a database query
        const invoice = mongoose.isValidObjectId(invoiceId) ? await Invoice.findById(invoiceId) : null
        if (!invoice) {
            return res.status(404).json({ message: "Invoice not found" })
        }

        if (isInvoicePaid(invoice)) {
            return res.status(400).json({ message: "Invoice already paid" })
        }

        if (invoice.status === "Cancelled") {
            return res.status(400).json({ message: "Cannot receive payment for a cancelled invoice" })
        }

        // Restaurant orders never record a receivable: they are paid at the counter or on delivery
        if (invoice.restaurantOrderId) {
            return res.status(400).json({ message: "Restaurant orders are paid when they are delivered or completed" })
        }

        const cash = await findOrCreateAccount(SYSTEM_ACCOUNTS.cash)
        const receivable = await findOrCreateAccount(SYSTEM_ACCOUNTS.receivable)

        // Mark it paid in one step, so two payments at the same time cannot both go through
        const paid = await Invoice.findOneAndUpdate(
            { $and: [{ _id: invoice._id, status: { $ne: "Cancelled" } }, UNPAID_INVOICE] },
            { $set: { status: "Paid", paymentStatus: "Paid" } },
            { returnDocument: "after" }
        )
        if (!paid) {
            return res.status(400).json({ message: "Invoice already paid" })
        }
        const amount = paid.totalAmount

        // Debit Cash
        await Transaction.create({
            account: cash._id,
            type: "debit",
            amount,
            description: `Payment received for invoice ${paid._id}`
        })
        await postDebit(cash, amount)

        // Credit Receivable
        await Transaction.create({
            account: receivable._id,
            type: "credit",
            amount,
            description: `Payment received for invoice ${paid._id}`
        })
        await postCredit(receivable, amount)

        // Update transaction status
        await Transaction.updateMany(
            { invoice: paid._id },
            { $set: { status: "Paid" } }
        )

        await Report.updateMany(
            { invoice: paid._id },
            { $set: { status: "Paid" } }
        )

        await Report.create({
            debitAccount: cash._id,
            creditAccount: receivable._id,
            amount,
            status: "Paid",
            invoice: paid._id,
            customerName: paid.customerName,
            type: "payment"
        })

        // Real-time emit
        if (req.io) {
            req.io.emit("paymentUpdate", { type: "payment", invoiceId, amount })
            req.io.emit("invoiceUpdate", { type: "paymentUpdate", invoice: paid })
        }

        res.json({ message: "Payment Received", invoice: paid })

    } catch (err) {
        sendError(res, err)
    }
}
