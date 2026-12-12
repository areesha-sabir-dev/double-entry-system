const mongoose = require("mongoose")

const invoiceSchema = new mongoose.Schema({
    invoice_number: {
        type: String,
        unique: true
    },
    customerName: {
        type: String,
        required: true
    },
    orderType: {
        type: String,
        enum: ["Standard", "Dine-In", "Takeaway", "Delivery"],
        default: "Standard"
    },
    restaurantOrderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "RestaurantOrder"
    },
    orderNo: {
        type: String
    },
    products: [
        {
            product: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Product",
                required: true
            },
            quantity: {
                type: Number,
                required: true
            },
            price: {
                type: Number,
                required: true
            }
        }
    ],
    totalAmount: {
        type: Number,
        required: true
    },
    status: {
        type: String,
        enum: ["Pending", "Preparing", "Ready", "Out For Delivery", "Delivered", "Completed", "Cancelled", "Paid"],
        default: "Pending"
    },
    // Set explicitly when an invoice is created (no default, so older invoices
    // without this field keep their meaning: status "Paid" = paid).
    paymentStatus: {
        type: String,
        enum: ["Unpaid", "Paid"]
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
})

module.exports = mongoose.model("Invoice", invoiceSchema)

