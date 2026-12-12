const mongoose = require("mongoose");

const restaurantTableSchema = new mongoose.Schema({
    tableNo: {
        type: String,
        required: true,
        unique: true
    },
    capacity: {
        type: Number,
        required: true,
        default: 4
    },
    status: {
        type: String,
        enum: ["Available", "Occupied", "Reserved"],
        default: "Available"
    }
}, { timestamps: true });

module.exports = mongoose.model("RestaurantTable", restaurantTableSchema);
