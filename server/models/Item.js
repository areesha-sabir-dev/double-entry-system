const mongoose = require("mongoose")

const itemSchema = new mongoose.Schema({
    name: String,
    price: Number,
    quantity: Number,
    invoiceId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Invoice"
    },
    createdBy: { type: String },
    updatedBy: { type: String },
    deleted: { type: Boolean, default: false },
    deletedAt: { type: Date }
})

module.exports = mongoose.model("Item",itemSchema)