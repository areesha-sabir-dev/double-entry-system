const Product = require("../models/Product")

// Takes stock for each { productId, quantity } line. The condition in the update stops two
// requests from selling the same last item. Returns null when all stock was taken, otherwise
// the line that was short; stock already taken for earlier lines is put back first.
const takeStock = async (lines) => {
  const taken = []
  for (const line of lines) {
    const result = await Product.updateOne(
      { _id: line.productId, quantity: { $gte: line.quantity } },
      { $inc: { quantity: -line.quantity } }
    )
    if (result.modifiedCount !== 1) {
      await restock(taken)
      return line
    }
    taken.push(line)
  }
  return null
}

// Puts stock back, e.g. when an order fails half-way or is cancelled
const restock = async (lines) => {
  for (const { productId, quantity } of lines) {
    await Product.updateOne({ _id: productId }, { $inc: { quantity } })
  }
}

module.exports = { takeStock, restock }
