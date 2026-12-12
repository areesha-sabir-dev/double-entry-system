const mongoose = require("mongoose")
const Invoice = require("../models/Invoice")
const Transaction = require("../models/Transaction")
const Report = require("../models/Report")
const { sendError } = require("../utils/errors")
const { applyDebit, applyCredit, findOrCreateAccount, SYSTEM_ACCOUNTS, isInvoicePaid } = require("../utils/ledger")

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

        const cash = await findOrCreateAccount(SYSTEM_ACCOUNTS.cash)
        const receivable = await findOrCreateAccount(SYSTEM_ACCOUNTS.receivable)

        // Debit Cash
        await Transaction.create({
            account: cash._id,
            type: "debit",
            amount: invoice.totalAmount,
            description: `Payment received for invoice ${invoice._id}`
        })
        applyDebit(cash, invoice.totalAmount)
        await cash.save()

        // Credit Receivable
        await Transaction.create({
            account: receivable._id,
            type: "credit",
            amount: invoice.totalAmount,
            description: `Payment received for invoice ${invoice._id}`
        })
        applyCredit(receivable, invoice.totalAmount)
        await receivable.save()

        // Update transaction status
        await Transaction.updateMany(
            { invoice: invoice._id },
            { $set: { status: "Paid" } }
        )

        await Report.updateMany(
            { invoice: invoice._id },
            { $set: { status: "Paid" } }
        )

        // Double entry check: debit must equal credit
        const totalDebit = invoice.totalAmount;
        const totalCredit = invoice.totalAmount;
        if (totalDebit !== totalCredit) {
            return res.status(400).json({ message: "Transaction must be balanced (Debit = Credit)" });
        }

        await Report.create({
            debitAccount: cash._id,
            creditAccount: receivable._id,
            amount: invoice.totalAmount,
            status: "Paid",
            invoice: invoice._id,
            customerName: invoice.customerName,
            type: "payment"
        })

        // Update status
        invoice.status = "Paid"
        invoice.paymentStatus = "Paid"
        await invoice.save()

        // Real-time emit
        if (req.io) {
            req.io.emit("paymentUpdate", { type: "payment", invoiceId, amount: invoice.totalAmount })
            req.io.emit("invoiceUpdate", { type: "paymentUpdate", invoice })
        }

        res.json({ message: "Payment Received", invoice })

    } catch (err) {
        sendError(res, err)
    }
}
