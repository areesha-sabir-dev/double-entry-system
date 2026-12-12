const mongoose = require("mongoose")
const Transaction = require("../models/Transaction")
const Account = require("../models/Account")
const Report = require("../models/Report")
const { applyDebit, applyCredit } = require("../utils/ledger")
const { sendError } = require("../utils/errors")

exports.getAllTransactions = async (req, res) => {
    try {
        const transactions = await Transaction.find().populate("account").sort({ date: -1 })
        res.json(transactions)
    } catch (err) {
        sendError(res, err)
    }
}

// Stats for reports
exports.getTransactionStats = async (req, res) => {
    try {
        const stats = await Transaction.aggregate([
            {
                $group: {
                    _id: "$type",
                    totalAmount: { $sum: "$amount" },
                    count: { $sum: 1 }
                }
            }
        ])
        res.json(stats)
    } catch (err) {
        sendError(res, err)
    }
}

exports.createManualTransaction = async (req, res) => {
    try {
        const { entries } = req.body;
        const description = String(req.body.description || "").trim().slice(0, 300);

        if (!Array.isArray(entries) || entries.length < 2) {
            return res.status(400).json({ message: "A transaction needs at least one debit and one credit entry" });
        }
        if (entries.length > 50) {
            return res.status(400).json({ message: "A transaction can have at most 50 entries" });
        }

        // Validate every line and load its account before changing anything
        let totalDebit = 0;
        let totalCredit = 0;
        const lines = [];
        const accounts = new Map(); // one copy per account, so repeated lines add up

        for (const entry of entries) {
            const debit = Number(entry?.debit || 0);
            const credit = Number(entry?.credit || 0);

            if (!Number.isFinite(debit) || !Number.isFinite(credit) || debit < 0 || credit < 0) {
                return res.status(400).json({ message: "Amounts must be positive numbers" });
            }
            if ((debit > 0) === (credit > 0)) {
                return res.status(400).json({ message: "Each entry must have either a debit or a credit amount" });
            }

            const id = String(entry.accountId);
            const acc = accounts.get(id) || (mongoose.isValidObjectId(id) ? await Account.findById(id) : null);
            if (!acc) {
                return res.status(400).json({ message: "One of the selected accounts was not found" });
            }
            if (acc.status === "Inactive") {
                return res.status(400).json({ message: `Account "${acc.name}" is inactive` });
            }

            accounts.set(id, acc);
            totalDebit += debit;
            totalCredit += credit;
            lines.push({ acc, debit, credit });
        }

        // Compare in cents so floating-point rounding doesn't reject a balanced entry
        if (Math.round(totalDebit * 100) !== Math.round(totalCredit * 100)) {
            return res.status(400).json({ message: "Transaction must be balanced (Debit = Credit)" });
        }

        const debitIds = new Set(lines.filter(l => l.debit > 0).map(l => String(l.acc._id)));
        if (lines.some(l => l.credit > 0 && debitIds.has(String(l.acc._id)))) {
            return res.status(400).json({ message: "Debit and Credit accounts must be different" });
        }

        const createdTransactions = [];

        for (const { acc, debit, credit } of lines) {
            if (debit > 0) {
                applyDebit(acc, debit);
                await acc.save();

                const t = await Transaction.create({
                    account: acc._id,
                    type: "debit",
                    amount: debit,
                    description: description || "Manual Transaction"
                });
                createdTransactions.push(t);
            }

            if (credit > 0) {
                applyCredit(acc, credit);
                await acc.save();

                const t = await Transaction.create({
                    account: acc._id,
                    type: "credit",
                    amount: credit,
                    description: description || "Manual Transaction"
                });
                createdTransactions.push(t);
            }
        }

        // Record the entry in the financial ledger shown on the Reports page,
        // as debit → credit pairs (one pair for a simple two-line entry).
        const memo = description || "Manual Transaction";
        const debitsLeft = lines.filter(l => l.debit > 0).map(l => ({ acc: l.acc, cents: Math.round(l.debit * 100) }));
        const creditsLeft = lines.filter(l => l.credit > 0).map(l => ({ acc: l.acc, cents: Math.round(l.credit * 100) }));
        let d = 0, c = 0;
        while (d < debitsLeft.length && c < creditsLeft.length) {
            const cents = Math.min(debitsLeft[d].cents, creditsLeft[c].cents);
            if (cents > 0) {
                await Report.create({
                    debitAccount: debitsLeft[d].acc._id,
                    creditAccount: creditsLeft[c].acc._id,
                    amount: cents / 100,
                    status: "Posted",
                    type: "journal",
                    description: memo
                });
            }
            debitsLeft[d].cents -= cents;
            creditsLeft[c].cents -= cents;
            if (debitsLeft[d].cents === 0) d++;
            if (creditsLeft[c].cents === 0) c++;
        }

        if (req.io) {
            req.io.emit("paymentUpdate");
        }

        res.status(201).json({ message: "Transaction completed", transactions: createdTransactions });

    } catch (err) {
        sendError(res, err);
    }
}