
const mongoose = require("mongoose")

const productSchema = new mongoose.Schema({
 name: { type: String, required: true },
 price: { type: Number, required: true },
 quantity: { type: Number, default: 0, min: 0 },
 // The item's picture: one emoji, like 🍔 (see data/menu.js)
 emoji: { type: String, default: "" },
 // Desi, Fast Food, Sides, Desserts or Drinks; older products have none
 category: { type: String, default: "Other" }
})

module.exports = mongoose.model("Product", productSchema)



