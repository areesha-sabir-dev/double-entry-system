const mongoose = require("mongoose");

const restaurantOrderSchema = new mongoose.Schema({
    orderNo: {
        type: String,
        required: true,
        unique: true
    },
    orderType: {
        type: String,
        enum: ["Dine-In", "Takeaway", "Delivery"],
        required: true
    },
    tableId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "RestaurantTable",
        required: false
    },
    customerName: {
        type: String,
        required: false
    },
    customerPhone: {
        type: String,
        required: false
    },
    items: [
        {
            product: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Product",
                required: true
            },
            name: {
                type: String,
                required: false
            },
            quantity: {
                type: Number,
                required: true,
                default: 1
            },
            price: {
                type: Number,
                required: true
            },
            notes: {
                type: String,
                required: false
            }
        }
    ],
    totalAmount: {
        type: Number,
        required: true,
        default: 0
    },
    status: {
        type: String,
        enum: ["Pending", "Preparing", "Ready", "Out For Delivery", "Delivered", "Completed", "Cancelled"],
        default: "Pending"
    },
    riderName: {
        type: String,
        required: false
    },
    customerAddress: {
        type: String,
        required: false
    },
    deliveryStatus: {
        type: String,
        enum: ["Pending", "Assigned", "Out For Delivery", "Delivered"],
        required: false
    },
    invoiceId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Invoice",
        required: false
    }
}, { timestamps: true });

module.exports = mongoose.model("RestaurantOrder", restaurantOrderSchema);
