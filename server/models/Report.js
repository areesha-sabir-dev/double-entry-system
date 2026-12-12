const mongoose = require("mongoose");

const reportSchema = new mongoose.Schema({
  debitAccount: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Account",
    required: true
  },
  creditAccount: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Account",
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  status: {
    type: String,
    enum: ["Pending", "Paid", "Posted"],
    default: "Pending"
  },
  // Memo for manual journal entries
  description: {
    type: String
  },
  invoice: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Invoice"
  },
  customerName: {
    type: String
  },
  type: {
    type: String,
    enum: ["invoice", "payment", "journal"],
    required: true
  },
  date: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model("Report", reportSchema);
