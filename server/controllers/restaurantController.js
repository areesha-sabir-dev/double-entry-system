const RestaurantTable = require("../models/RestaurantTable");
const RestaurantOrder = require("../models/RestaurantOrder");
const Invoice = require("../models/Invoice");
const Transaction = require("../models/Transaction");
const Report = require("../models/Report");
const Account = require("../models/Account");
const mongoose = require("mongoose");
const Product = require("../models/Product");
const { postDebit, postCredit, findOrCreateAccount, SYSTEM_ACCOUNTS, PAID_INVOICE, UNPAID_INVOICE } = require("../utils/ledger");
const { takeStock, restock } = require("../utils/stock");
const { newNumber } = require("../utils/numbers");
const { sendError } = require("../utils/errors");

const ORDER_TYPES = RestaurantOrder.schema.path("orderType").enumValues;
const ORDER_STATUSES = RestaurantOrder.schema.path("status").enumValues;
const DELIVERY_STATUSES = RestaurantOrder.schema.path("deliveryStatus").enumValues;
const TABLE_STATUSES = RestaurantTable.schema.path("status")?.enumValues || [];

// --- Tables ---
exports.getTables = async (req, res) => {
    try {
        const tables = await RestaurantTable.find().sort({ tableNo: 1 });
        res.json(tables);
    } catch (err) {
        sendError(res, err);
    }
};

exports.createTable = async (req, res) => {
    try {
        const { tableNo, capacity } = req.body;
        const seats = capacity === undefined || capacity === "" ? undefined : Number(capacity);
        if (!String(tableNo || "").trim()) {
            return res.status(400).json({ message: "Table number is required" });
        }
        if (seats !== undefined && (!Number.isInteger(seats) || seats <= 0)) {
            return res.status(400).json({ message: "Capacity must be a whole number greater than zero" });
        }
        const newTable = await RestaurantTable.create({ tableNo: String(tableNo).trim(), capacity: seats });
        if (req.io) req.io.emit("restaurantUpdate", { type: "table" });
        res.status(201).json(newTable);
    } catch (err) {
        if (err?.code === 11000) return res.status(400).json({ message: "A table with this number already exists" });
        sendError(res, err);
    }
};

exports.updateTableStatus = async (req, res) => {
    try {
        const { status } = req.body;
        if (!TABLE_STATUSES.includes(status)) {
            return res.status(400).json({ message: `Table status must be one of: ${TABLE_STATUSES.join(", ")}` });
        }
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Table not found" });
        const table = await RestaurantTable.findByIdAndUpdate(req.params.id, { status }, { returnDocument: "after" });
        if (!table) return res.status(404).json({ message: "Table not found" });
        if (req.io) req.io.emit("restaurantUpdate", { type: "table" });
        res.json(table);
    } catch (err) {
        sendError(res, err);
    }
};

// --- Orders ---
exports.getOrders = async (req, res) => {
    try {
        const orders = await RestaurantOrder.find().populate("tableId").populate("items.product").sort({ createdAt: -1 });
        res.json(orders);
    } catch (err) {
        sendError(res, err);
    }
};

exports.createOrder = async (req, res) => {
    const taken = []; // stock already removed, returned if anything fails
    try {
        const { orderType, tableId, customerName, customerPhone, items, riderName, customerAddress } = req.body;

        if (!ORDER_TYPES.includes(orderType)) {
            return res.status(400).json({ message: `Order type must be one of: ${ORDER_TYPES.join(", ")}` });
        }
        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ message: "Order must contain at least one item" });
        }
        if (tableId && !mongoose.isValidObjectId(tableId)) {
            return res.status(400).json({ message: "Invalid table" });
        }

        // Prices and the total come from the products on the server, never from the browser
        const wanted = new Map(); // productId -> quantity
        for (const item of items) {
            const quantity = Number(item?.quantity);
            if (!mongoose.isValidObjectId(item?.product)) {
                return res.status(400).json({ message: "Every item must be a product from the menu" });
            }
            if (!Number.isInteger(quantity) || quantity <= 0) {
                return res.status(400).json({ message: "Quantity must be a whole number greater than zero" });
            }
            const id = String(item.product);
            wanted.set(id, (wanted.get(id) || 0) + quantity);
        }

        const products = await Product.find({ _id: { $in: [...wanted.keys()] } });
        const byId = new Map(products.map(p => [String(p._id), p]));
        for (const [id, quantity] of wanted) {
            const product = byId.get(id);
            if (!product) return res.status(400).json({ message: "A product in this order no longer exists" });
            if ((product.quantity || 0) < quantity) {
                return res.status(400).json({ message: `Only ${product.quantity || 0} "${product.name}" left in stock` });
            }
        }

        const orderItems = [...wanted].map(([id, quantity]) => {
            const product = byId.get(id);
            return { product: product._id, name: product.name, quantity, price: product.price };
        });
        const totalAmount = Math.round(orderItems.reduce((sum, i) => sum + i.price * i.quantity, 0) * 100) / 100;

        const isImmediatePayment = orderType === "Dine-In" || orderType === "Takeaway";

        // Resolve ledger accounts before saving anything, so a failure here
        // cannot leave an order or invoice without its accounting entries.
        const salesAccount = await findOrCreateAccount(SYSTEM_ACCOUNTS.restaurantSales);
        const cashAccount = isImmediatePayment ? await findOrCreateAccount(SYSTEM_ACCOUNTS.restaurantCash) : null;

        // Take the stock; the condition stops two orders from selling the same last item
        const stockLines = orderItems.map(item => ({ productId: item.product, quantity: item.quantity }));
        const short = await takeStock(stockLines);
        if (short) {
            return res.status(400).json({ message: `Not enough "${orderItems[stockLines.indexOf(short)].name}" in stock` });
        }
        taken.push(...stockLines);

        const orderNo = newNumber("ORD");

        const newOrder = await RestaurantOrder.create({
            orderNo,
            orderType,
            tableId: tableId || null,
            customerName,
            customerPhone,
            items: orderItems,
            totalAmount,
            riderName,
            customerAddress,
            deliveryStatus: orderType === "Delivery" ? "Pending" : undefined
        });
        taken.length = 0; // the order now owns this stock

        // GENERATE INVOICE IMMEDIATELY
        let invoiceProducts = orderItems.map(item => ({
            product: item.product,
            quantity: item.quantity,
            price: item.price
        }));

        // The invoice status follows the order (Pending → Preparing → Ready → Completed);
        // payment is tracked separately. Dine-In and Takeaway are paid upfront.
        const invoice = await Invoice.create({
            invoice_number: `INV-${orderNo}`,
            customerName: customerName || "Walk-in Customer",
            orderType: orderType,
            restaurantOrderId: newOrder._id,
            orderNo: orderNo,
            products: invoiceProducts,
            totalAmount: totalAmount,
            status: "Pending",
            paymentStatus: isImmediatePayment ? "Paid" : "Unpaid"
        });

        newOrder.invoiceId = invoice._id;
        await newOrder.save();

        // --- ACCOUNTING TRANSACTION 1: Sale Recording ---
        const amount = totalAmount;

        if (isImmediatePayment) {
            // Debit: Cash Account | Credit: Restaurant Sales
            await Transaction.create({ account: cashAccount._id, type: "debit", amount, description: `Order Paid: ${orderNo}`, invoice: invoice._id, status: "Paid", customerName });
            await postDebit(cashAccount, amount);

            await Transaction.create({ account: salesAccount._id, type: "credit", amount, description: `Order Paid: ${orderNo}`, invoice: invoice._id, status: "Paid", customerName });
            await postCredit(salesAccount, amount);

            await Report.create({
                debitAccount: cashAccount._id,
                creditAccount: salesAccount._id,
                amount: amount,
                status: "Paid",
                invoice: invoice._id,
                customerName: customerName || "Walk-in Customer",
                type: "payment",
                date: new Date()
            });
        }
        // Delivery orders do not accrue AR. They will be logged once Paid.

        if (tableId && orderType === "Dine-In") {
            await RestaurantTable.findByIdAndUpdate(tableId, { status: "Occupied" });
        }

        if (req.io) {
            req.io.emit("restaurantUpdate", { type: "order" });
            req.io.emit("invoiceUpdate");
            req.io.emit("productUpdate", { type: "stock" });
        }
        res.status(201).json(newOrder);
    } catch (err) {
        await restock(taken).catch(() => {});
        sendError(res, err);
    }
};

// Records a sale in the ledger: Debit Cash, Credit Sales
const postSale = async (order, description) => {
    const cashAccount = await findOrCreateAccount(SYSTEM_ACCOUNTS.restaurantCash);
    const salesAccount = await findOrCreateAccount(SYSTEM_ACCOUNTS.restaurantSales);
    const amount = order.totalAmount;
    const details = { invoice: order.invoiceId, status: "Paid", customerName: order.customerName };

    await Transaction.create({ account: cashAccount._id, type: "debit", amount, description, ...details });
    await postDebit(cashAccount, amount);
    await Transaction.create({ account: salesAccount._id, type: "credit", amount, description, ...details });
    await postCredit(salesAccount, amount);

    await Report.create({
        debitAccount: cashAccount._id,
        creditAccount: salesAccount._id,
        amount,
        status: "Paid",
        invoice: order.invoiceId,
        customerName: order.customerName || "Walk-in Customer",
        type: "payment",
        date: new Date()
    });
};

// Takes a paid order's sale back out of the ledger (money returned): Debit Sales, Credit Cash,
// on the same accounts the sale was posted to.
const reverseSale = async (order) => {
    const sale = await Report.findOne({ invoice: order.invoiceId, type: "payment" }).sort({ date: -1 });
    const cashAccount = sale ? await Account.findById(sale.debitAccount) : await findOrCreateAccount(SYSTEM_ACCOUNTS.restaurantCash);
    const salesAccount = sale ? await Account.findById(sale.creditAccount) : await findOrCreateAccount(SYSTEM_ACCOUNTS.restaurantSales);
    if (!cashAccount || !salesAccount) throw new Error(`Cannot reverse the sale of ${order.orderNo}: its accounts no longer exist`);
    const amount = sale ? sale.amount : order.totalAmount;
    const description = `Order cancelled: ${order.orderNo}`;
    const details = { invoice: order.invoiceId, customerName: order.customerName };

    await Transaction.create({ account: salesAccount._id, type: "debit", amount, description, ...details });
    await postDebit(salesAccount, amount);
    await Transaction.create({ account: cashAccount._id, type: "credit", amount, description, ...details });
    await postCredit(cashAccount, amount);

    await Report.create({
        debitAccount: salesAccount._id,
        creditAccount: cashAccount._id,
        amount,
        status: "Posted",
        invoice: order.invoiceId,
        customerName: order.customerName || "Walk-in Customer",
        type: "journal",
        description,
        date: new Date()
    });
};

// An order that reached the customer can no longer be cancelled
const isFinished = (order) => ["Completed", "Delivered"].includes(order.status) || order.deliveryStatus === "Delivered";

exports.updateOrderStatus = async (req, res) => {
    try {
        const { status, deliveryStatus, riderName } = req.body;
        if (status === undefined && deliveryStatus === undefined) {
            return res.status(400).json({ message: "Nothing to update" });
        }
        if (status !== undefined && !ORDER_STATUSES.includes(status)) {
            return res.status(400).json({ message: `Order status must be one of: ${ORDER_STATUSES.join(", ")}` });
        }
        if (deliveryStatus !== undefined && !DELIVERY_STATUSES.includes(deliveryStatus)) {
            return res.status(400).json({ message: `Delivery status must be one of: ${DELIVERY_STATUSES.join(", ")}` });
        }
        if (riderName !== undefined && (typeof riderName !== "string" || !riderName.trim() || riderName.length > 60)) {
            return res.status(400).json({ message: "Rider name must be 1 to 60 characters" });
        }
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Order not found" });

        const previous = await RestaurantOrder.findById(req.params.id);
        if (!previous) return res.status(404).json({ message: "Order not found" });
        if (previous.status === "Cancelled") {
            return res.status(400).json({ message: "This order was cancelled and can no longer change" });
        }
        const cancelling = status === "Cancelled";
        if (cancelling && isFinished(previous)) {
            return res.status(400).json({ message: "A completed or delivered order cannot be cancelled" });
        }

        const updates = {};
        if (status !== undefined) updates.status = status;
        if (deliveryStatus !== undefined) updates.deliveryStatus = deliveryStatus;
        if (riderName !== undefined) updates.riderName = riderName.trim();

        // The conditions make this one step: a second cancel, or a cancel racing a delivery, finds nothing
        const condition = cancelling
            ? { status: { $nin: ["Cancelled", "Completed", "Delivered"] }, deliveryStatus: { $ne: "Delivered" } }
            : { status: { $ne: "Cancelled" } };
        const order = await RestaurantOrder.findOneAndUpdate({ _id: previous._id, ...condition }, updates, { returnDocument: "after" });
        if (!order) {
            return res.status(409).json({ message: "This order was changed at the same time. Please reload and try again." });
        }

        // A cancelled order gives its stock back
        if (cancelling) {
            await restock(order.items
                .filter(i => i.product)
                .map(i => ({ productId: i.product, quantity: i.quantity })));
            if (req.io) req.io.emit("productUpdate", { type: "stock" });
        }

        // SYNC STATUS WITH INVOICE: the invoice status always follows the order, whether or not it is paid
        if (order.invoiceId) {
            let invoiceStatus;
            if (deliveryStatus === "Out For Delivery" || deliveryStatus === "Delivered") invoiceStatus = deliveryStatus;
            else if (status) invoiceStatus = status;
            const statusUpdate = invoiceStatus ? { status: invoiceStatus } : {};

            // Payment: Dine-In/Takeaway were paid when ordered; Delivery is paid on delivery.
            // Each change below is claimed in one step, so it is posted to the ledger only once.
            const settles = deliveryStatus === "Delivered" || status === "Delivered" || status === "Completed";

            if (cancelling) {
                const refunded = await Invoice.findOneAndUpdate(
                    { $and: [{ _id: order.invoiceId }, PAID_INVOICE] },
                    { $set: { status: "Cancelled", paymentStatus: "Unpaid" } }
                );
                if (refunded) await reverseSale(order);
                else await Invoice.updateOne({ _id: order.invoiceId }, { $set: { status: "Cancelled" } });
            } else if (settles) {
                // --- ACCOUNTING TRANSACTION 2: Cash-Basis Settlement (unpaid delivery orders) ---
                const settled = await Invoice.findOneAndUpdate(
                    { $and: [{ _id: order.invoiceId, status: { $ne: "Cancelled" } }, UNPAID_INVOICE] },
                    { $set: { ...statusUpdate, paymentStatus: "Paid" } }
                );
                if (settled) await postSale(order, `Order Settled: ${order.orderNo}`);
                else await Invoice.updateOne({ _id: order.invoiceId }, { $set: statusUpdate });
            } else if (invoiceStatus) {
                await Invoice.updateOne({ _id: order.invoiceId }, { $set: statusUpdate });
            }
        }

        if (req.io) {
            req.io.emit("restaurantUpdate", { type: "order" });
            req.io.emit("invoiceUpdate");
            req.io.emit("paymentUpdate");
        }
        res.json(order);
    } catch (err) {
        sendError(res, err);
    }
};

// --- POS Checkout Workflow (Maintained for legacy/manual if needed) ---
exports.checkoutOrder = async (req, res) => {
    try {
        const order = await RestaurantOrder.findById(req.params.id);
        if (!order) return res.status(404).json({ message: "Order not found" });
        if (order.status === "Completed") return res.status(400).json({ message: "Order already checked out" });

        // Update status which triggers the new automated accounting in updateOrderStatus
        await exports.updateOrderStatus({ params: { id: order._id }, body: { status: "Completed" }, io: req.io }, {
            json: (data) => res.json({ message: "Checkout successful via status sync", order: data }),
            status: (code) => ({ json: (data) => res.status(code).json(data) })
        });
    } catch (err) {
        sendError(res, err);
    }
};

// --- Reports ---
exports.getReports = async (req, res) => {
    try {
        const orders = await RestaurantOrder.find().populate("items.product");

        const isCompleted = (status) => ['Completed', 'Paid', 'Delivered'].includes(status);

        const totalSales = orders.filter(o => isCompleted(o.status)).reduce((sum, o) => sum + o.totalAmount, 0);
        const dineInSales = orders.filter(o => o.orderType === "Dine-In" && isCompleted(o.status)).reduce((sum, o) => sum + o.totalAmount, 0);
        const takeawaySales = orders.filter(o => o.orderType === "Takeaway" && isCompleted(o.status)).reduce((sum, o) => sum + o.totalAmount, 0);
        const deliverySales = orders.filter(o => o.orderType === "Delivery" && isCompleted(o.status)).reduce((sum, o) => sum + o.totalAmount, 0);

        const statusSummary = orders.reduce((acc, order) => {
            acc[order.status] = (acc[order.status] || 0) + 1;
            return acc;
        }, {});

        const productSales = {};
        orders.forEach(order => {
            if (isCompleted(order.status)) {
                order.items.forEach(item => {
                    const pName = item.product?.name || "Unknown Product";
                    if (!productSales[pName]) productSales[pName] = { quantity: 0, revenue: 0 };
                    productSales[pName].quantity += item.quantity;
                    productSales[pName].revenue += item.price * item.quantity;
                });
            }
        });

        const productSalesArray = Object.keys(productSales).map(k => ({ name: k, ...productSales[k] })).sort((a, b) => b.revenue - a.revenue);

        res.json({
            totalSales,
            dineInSales,
            takeawaySales,
            deliverySales,
            statusSummary,
            productSales: productSalesArray,
            latestOrders: await RestaurantOrder.find().populate("items.product").sort({ createdAt: -1 }).limit(50)
        });
    } catch (err) {
        sendError(res, err);
    }
};
