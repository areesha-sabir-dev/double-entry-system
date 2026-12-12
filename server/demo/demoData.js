// Fake data for the public demo: two weeks of a small restaurant's books.
// Every amount goes through the same debit/credit rules as the real app,
// so the demo's trial balance always balances.

const crypto = require("crypto")
const bcrypt = require("bcryptjs")
const User = require("../models/User")
const Account = require("../models/Account")
const Product = require("../models/Product")
const Transaction = require("../models/Transaction")
const Report = require("../models/Report")
const Invoice = require("../models/Invoice")
const RestaurantTable = require("../models/RestaurantTable")
const RestaurantOrder = require("../models/RestaurantOrder")
const { applyDebit, applyCredit } = require("../utils/ledger")

// Fixed ids, so visitors stay logged in when the demo data is rebuilt
const DEMO_USER_ID = "64d000000000000000000002"
const DEMO_OWNER_ID = "64d000000000000000000001"

const DAYS = 14

const ACCOUNTS = [
  ["1000", "Cash", "Asset", "Cash", "Debit"],
  ["1010", "Bank", "Asset", "Bank", "Debit"],
  ["1100", "Accounts Receivable", "Asset", "Accounts Receivable", "Debit"],
  ["1200", "Inventory", "Asset", "Inventory", "Debit"],
  ["2000", "Accounts Payable", "Liability", "Accounts Payable", "Credit"],
  ["2100", "Bank Loan", "Liability", "Loan", "Credit"],
  ["3000", "Owner Capital", "Equity", "Other", "Credit"],
  ["4000", "Food Sales", "Revenue", "Food Sales", "Credit"],
  ["5000", "Rent", "Expense", "Rent Expense", "Debit"],
  ["5010", "Salaries", "Expense", "Salary Expense", "Debit"],
  ["5020", "Electricity", "Expense", "Electricity Expense", "Debit"],
  ["5030", "Gas", "Expense", "Gas Expense", "Debit"],
  ["5040", "Marketing", "Expense", "Marketing Expense", "Debit"]
]

const PRODUCTS = [
  ["Chicken Biryani", 450, 80], ["Beef Burger", 550, 60], ["Margherita Pizza", 1200, 35],
  ["Chicken Karahi", 1600, 25], ["Club Sandwich", 480, 50], ["French Fries", 250, 120],
  ["Caesar Salad", 520, 30], ["Chocolate Cake", 380, 40], ["Fresh Lime Soda", 180, 150],
  ["Mineral Water", 80, 200]
]

// [days ago, debit account, credit account, amount, description]
const JOURNAL = [
  [14, "Bank", "Owner Capital", 500000, "Owner put money in the bank"],
  [14, "Bank", "Bank Loan", 200000, "Loan received from the bank"],
  [13, "Cash", "Bank", 60000, "Took cash out of the bank"],
  [13, "Inventory", "Bank", 85000, "Bought kitchen stock"],
  [12, "Rent", "Bank", 45000, "Monthly rent"],
  [10, "Marketing", "Cash", 8000, "Flyers and social media ads"],
  [8, "Inventory", "Accounts Payable", 42000, "Stock bought on credit from supplier"],
  [6, "Electricity", "Bank", 18500, "Electricity bill"],
  [5, "Gas", "Cash", 6200, "Gas bill"],
  [4, "Accounts Payable", "Bank", 20000, "Part payment to supplier"],
  [2, "Salaries", "Bank", 38000, "Staff salaries"],
  [1, "Bank Loan", "Bank", 15000, "Loan instalment"]
]

const CUSTOMERS = ["Walk-in Customer", "Customer A", "Customer B", "Customer C", "Office Order", "Family Table"]

// The same "random" numbers every time, so the demo always looks the same
const createRandom = (seed) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648
  return seed / 2147483648
}

const clearAll = () => Promise.all(
  [Transaction, Report, Invoice, RestaurantOrder, RestaurantTable, Product, Account, User].map((model) => model.deleteMany({}))
)

// Erases everything in the database and fills it with demo data.
// Only call this through demoMode.js, which first checks that the database is a demo one.
const rebuildDemoData = async () => {
  await clearAll()

  // Nobody knows these passwords; visitors enter with the "Try the demo" button
  const unusable = () => bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10)
  await User.create([
    { _id: DEMO_OWNER_ID, name: "Demo Owner", email: "owner@demo.example.com", password: await unusable(), role: "owner" },
    { _id: DEMO_USER_ID, name: "Demo Visitor", email: "visitor@demo.example.com", password: await unusable(), role: "staff" }
  ])

  const accounts = {}
  for (const [code, name, category, purpose, normalBalance] of ACCOUNTS) {
    accounts[name] = new Account({ code, name, category, purpose, normalBalance })
  }
  const products = PRODUCTS.map(([name, price, quantity]) => new Product({ name, price, quantity }))
  const tables = [2, 2, 4, 4, 6, 8].map((capacity, i) => new RestaurantTable({
    tableNo: `T${i + 1}`, capacity, status: ["Available", "Occupied", "Available", "Reserved", "Occupied", "Available"][i]
  }))

  const random = createRandom(42)
  const pick = (list) => list[Math.floor(random() * list.length)]
  const now = Date.now()
  const daysAgo = (days, hour) => {
    const date = new Date(now)
    date.setDate(date.getDate() - days)
    date.setHours(hour, Math.floor(random() * 60), 0, 0)
    return date
  }

  const transactions = []
  const reports = []
  const post = ({ debit, credit, amount, date, description, report, extra = {} }) => {
    applyDebit(accounts[debit], amount)
    applyCredit(accounts[credit], amount)
    transactions.push(
      { account: accounts[debit]._id, type: "debit", amount, date, description, ...extra },
      { account: accounts[credit]._id, type: "credit", amount, date, description, ...extra }
    )
    reports.push({ debitAccount: accounts[debit]._id, creditAccount: accounts[credit]._id, amount, date, ...report })
  }

  for (const [days, debit, credit, amount, description] of JOURNAL) {
    post({ debit, credit, amount, date: daysAgo(days, 10), description, report: { status: "Posted", type: "journal", description } })
  }

  const basket = () => {
    const chosen = new Set()
    const size = 1 + Math.floor(random() * 3)
    while (chosen.size < size) chosen.add(pick(products))
    return [...chosen].map((product) => ({ product: product._id, name: product.name, quantity: 1 + Math.floor(random() * 3), price: product.price }))
  }
  const totalOf = (items) => items.reduce((sum, item) => sum + item.price * item.quantity, 0)

  const orders = []
  const invoices = []
  let number = 1001

  const addOrder = ({ orderType, status, deliveryStatus, date, table }) => {
    const items = basket()
    const totalAmount = totalOf(items)
    const customerName = orderType === "Delivery" ? pick(CUSTOMERS.slice(1, 4)) : pick(CUSTOMERS)
    const orderNo = `ORD-${number++}`
    const paid = orderType !== "Delivery" || deliveryStatus === "Delivered"

    const order = new RestaurantOrder({
      orderNo, orderType, customerName, items, totalAmount, status, deliveryStatus,
      tableId: table?._id, createdAt: date, updatedAt: date,
      ...(orderType === "Delivery" ? { riderName: "Demo Rider", customerPhone: "0300-0000000", customerAddress: "Demo Street 1" } : {})
    })
    const invoice = new Invoice({
      invoice_number: `INV-${orderNo}`, customerName, orderType, restaurantOrderId: order._id, orderNo, totalAmount,
      products: items.map(({ product, quantity, price }) => ({ product, quantity, price })),
      status, paymentStatus: paid ? "Paid" : "Unpaid", createdAt: date
    })
    order.invoiceId = invoice._id
    orders.push(order)
    invoices.push(invoice)

    if (paid) {
      post({
        debit: "Cash", credit: "Food Sales", amount: totalAmount, date, description: `Order Paid: ${orderNo}`,
        report: { status: "Paid", type: "payment", invoice: invoice._id, customerName },
        extra: { status: "Paid", invoice: invoice._id, customerName }
      })
    }
  }

  // Finished orders from the past two weeks
  for (let day = DAYS - 1; day >= 1; day--) {
    const count = 3 + Math.floor(random() * 4)
    for (let i = 0; i < count; i++) {
      const orderType = pick(["Dine-In", "Dine-In", "Takeaway", "Delivery"])
      addOrder({
        orderType, status: "Completed", date: daysAgo(day, 12 + Math.floor(random() * 10)),
        deliveryStatus: orderType === "Delivery" ? "Delivered" : undefined,
        table: orderType === "Dine-In" ? pick(tables) : undefined
      })
    }
  }

  // Orders in progress right now, for the kitchen and delivery screens
  const minutesAgo = (minutes) => new Date(now - minutes * 60 * 1000)
  addOrder({ orderType: "Dine-In", status: "Completed", date: minutesAgo(95), table: tables[0] })
  addOrder({ orderType: "Dine-In", status: "Ready", date: minutesAgo(40), table: tables[1] })
  addOrder({ orderType: "Delivery", status: "Out For Delivery", deliveryStatus: "Out For Delivery", date: minutesAgo(35) })
  addOrder({ orderType: "Dine-In", status: "Preparing", date: minutesAgo(20), table: tables[4] })
  addOrder({ orderType: "Takeaway", status: "Pending", date: minutesAgo(8) })
  addOrder({ orderType: "Delivery", status: "Pending", deliveryStatus: "Pending", date: minutesAgo(4) })

  // Customer invoices sold on credit and not paid yet
  for (const [days, customerName] of [[9, "Customer A"], [3, "Office Order"]]) {
    const items = basket()
    const amount = totalOf(items)
    const date = daysAgo(days, 15)
    const invoice = new Invoice({
      invoice_number: `INV-${number++}`, customerName, totalAmount: amount, status: "Pending", paymentStatus: "Unpaid", createdAt: date,
      products: items.map(({ product, quantity, price }) => ({ product, quantity, price }))
    })
    invoices.push(invoice)
    post({
      debit: "Accounts Receivable", credit: "Food Sales", amount, date, description: `Invoice ${invoice.invoice_number} for ${customerName}`,
      report: { status: "Pending", type: "invoice", invoice: invoice._id, customerName },
      extra: { status: "Pending", invoice: invoice._id }
    })
  }

  await Account.insertMany(Object.values(accounts))
  await Product.insertMany(products)
  await RestaurantTable.insertMany(tables)
  await Invoice.insertMany(invoices)
  await RestaurantOrder.insertMany(orders, { timestamps: false })
  await Transaction.insertMany(transactions)
  await Report.insertMany(reports)
}

module.exports = { DEMO_USER_ID, DEMO_OWNER_ID, rebuildDemoData }
