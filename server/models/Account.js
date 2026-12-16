const mongoose = require("mongoose");

const PURPOSES = [
  "Cash", "Bank", "Accounts Receivable", "Accounts Payable", "Loan",
  "Inventory", "Food Sales", "Beverage Sales", "Delivery Income",
  "Rent Expense", "Salary Expense", "Electricity Expense",
  "Gas Expense", "Marketing Expense", "Other"
];

const accountSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  code: {
    type: String,
    trim: true,
    default: ""
  },
  category: {
    type: String,
    enum: ["Asset", "Liability", "Equity", "Revenue", "Expense"],
    required: true
  },
  purpose: {
    type: String,
    enum: PURPOSES,
    required: true
  },
  normalBalance: {
    type: String,
    enum: ["Debit", "Credit"],
    required: true
  },
  description: {
    type: String,
    default: ""
  },
  status: {
    type: String,
    enum: ["Active", "Inactive"],
    default: "Active"
  },
  balance: {
    type: Number,
    default: 0
  }
}, { timestamps: true });

// A filled-in code (like "1000") belongs to one account only. Many accounts have no
// code (""), including the ones the system adds itself, so empty codes are not checked.
accountSchema.index({ code: 1 }, { unique: true, partialFilterExpression: { code: { $gt: "" } } });

module.exports = mongoose.model("Account", accountSchema);
