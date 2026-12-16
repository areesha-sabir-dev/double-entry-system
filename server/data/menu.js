// The restaurant's menu: 45 food and drink items, each with an emoji as its picture.
// Products are added from this list (npm run add-menu, npm run seed, and the demo),
// not on the Products page, where people only add stock.
// Emojis are from Emoji 12 or older, so they show on Windows 10 too.

// [name, emoji, price in Rs, starting stock]
const ITEMS = {
  Desi: [
    ["Chicken Biryani", "🍛", 450, 80],
    ["Chicken Karahi", "🥘", 1600, 25],
    ["Mutton Karahi", "🥘", 2400, 15],
    ["Chicken Tikka", "🍗", 650, 40],
    ["Seekh Kabab", "🍢", 550, 50],
    ["Nihari", "🍲", 700, 30],
    ["Haleem", "🥣", 400, 35],
    ["Daal Chawal", "🍚", 300, 40],
    ["Tandoori Naan", "🍞", 50, 200],
    ["Garlic Naan", "🧄", 120, 100],
  ],
  "Fast Food": [
    ["Beef Burger", "🍔", 550, 60],
    ["Zinger Burger", "🍔", 600, 60],
    ["Chicken Shawarma", "🌯", 350, 70],
    ["Club Sandwich", "🥪", 480, 50],
    ["Margherita Pizza", "🍕", 1200, 35],
    ["Chicken Fajita Pizza", "🍕", 1400, 30],
    ["Hot Dog", "🌭", 400, 40],
    ["Chicken Wings", "🍗", 600, 45],
    ["Fish and Chips", "🐟", 1100, 20],
    ["Spaghetti Bolognese", "🍝", 750, 25],
    ["Beef Tacos", "🌮", 450, 30],
  ],
  Sides: [
    ["French Fries", "🍟", 250, 120],
    ["Loaded Fries", "🧀", 450, 60],
    ["Caesar Salad", "🥗", 520, 30],
    ["Vegetable Samosa", "🥟", 60, 150],
    ["Mixed Pakora", "🧆", 250, 60],
    ["Chicken Corn Soup", "🍜", 350, 40],
    ["Egg Fried Rice", "🍳", 450, 40],
  ],
  Desserts: [
    ["Chocolate Cake", "🍰", 380, 40],
    ["Gulab Jamun", "🍡", 150, 80],
    ["Kheer", "🍮", 250, 40],
    ["Ice Cream Sundae", "🍨", 300, 50],
    ["Chocolate Brownie", "🍫", 300, 40],
    ["Glazed Donut", "🍩", 180, 60],
    ["Belgian Waffle", "🧇", 450, 30],
  ],
  Drinks: [
    ["Mineral Water", "💧", 80, 200],
    ["Fresh Lime Soda", "🍋", 180, 150],
    ["Soft Drink", "🥤", 120, 200],
    ["Mango Shake", "🥭", 350, 60],
    ["Strawberry Shake", "🍓", 350, 50],
    ["Sweet Lassi", "🥛", 200, 60],
    ["Doodh Patti Chai", "☕", 120, 150],
    ["Green Tea", "🍵", 100, 100],
    ["Fresh Orange Juice", "🍊", 300, 60],
    ["Coconut Water", "🥥", 250, 40],
  ],
}

const CATEGORIES = Object.keys(ITEMS)

const MENU = CATEGORIES.flatMap((category) =>
  ITEMS[category].map(([name, emoji, price, quantity]) => ({ name, emoji, category, price, quantity }))
)

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

// Adds every menu item that is not in the database yet (matched by name, any capitals).
// An item that is already there keeps its price and stock; it only gets the emoji and
// category if it has none. Safe to run again. Returns { added, updated }.
const addMenu = async (Product) => {
  let added = 0
  let updated = 0
  for (const item of MENU) {
    const existing = await Product.findOne({ name: { $regex: `^${escapeRegex(item.name)}$`, $options: "i" } })
    if (!existing) {
      await Product.create(item)
      added += 1
    } else if (!existing.emoji) {
      await Product.updateOne({ _id: existing._id }, { $set: { emoji: item.emoji, category: item.category } })
      updated += 1
    }
  }
  return { added, updated }
}

module.exports = { MENU, CATEGORIES, addMenu }
