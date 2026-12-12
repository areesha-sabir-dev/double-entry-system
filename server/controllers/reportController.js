const Account = require("../models/Account")
const { isDebitNormal } = require("../utils/ledger")
const { sendError } = require("../utils/errors")

exports.trialBalance = async (req, res) => {
    try {
        const accounts = await Account.find()

        let totalDebit = 0
        let totalCredit = 0
        let result = []

        for (const acc of accounts) {
            let balance = acc.balance
            let debit = 0
            let credit = 0

            const debitNormal = isDebitNormal(acc)

            if (balance > 0) {
                if (debitNormal) {
                    debit = balance
                    totalDebit += balance
                } else {
                    credit = balance
                    totalCredit += balance
                }
            } else if (balance < 0) {
                if (debitNormal) {
                    credit = -balance
                    totalCredit += -balance
                } else {
                    debit = -balance
                    totalDebit += -balance
                }
            }

            result.push({
                _id: acc._id,
                name: acc.name,
                category: acc.category,
                debit,
                credit
            })
        }

        // Compare in cents so floating-point rounding can't flag a balanced ledger
        if (Math.round(totalDebit * 100) !== Math.round(totalCredit * 100)) {
            return res.status(400).json({
                message: "Unbalanced accounting data",
                totalDebit,
                totalCredit,
                accounts: result
            })
        }

        res.json({
            accounts: result,
            totalDebit,
            totalCredit,
            balanced: true
        })
    } catch (error) {
        sendError(res, error)
    }
}

exports.getReports = async (req, res) => {
    try {
        const reports = await require("../models/Report").find()
            .populate("debitAccount", "name category")
            .populate("creditAccount", "name category")
            .sort({ date: 1 }) // Ascending order
        res.json(reports)
    } catch (err) {
        sendError(res, err)
    }
}

