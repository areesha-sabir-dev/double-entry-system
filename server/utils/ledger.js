const Account = require("../models/Account");

const DEBIT_NORMAL_CATEGORIES = ["Asset", "Expense"];

// An account is debit-normal if its configured normal balance says so;
// otherwise fall back to the standard rule for its category.
const isDebitNormal = (account) => {
  if (account.normalBalance) return account.normalBalance === "Debit";
  return DEBIT_NORMAL_CATEGORIES.includes(account.category);
};

// Debiting increases debit-normal accounts and decreases credit-normal ones.
const applyDebit = (account, amount) => {
  account.balance = (account.balance || 0) + (isDebitNormal(account) ? amount : -amount);
};

// Crediting increases credit-normal accounts and decreases debit-normal ones.
const applyCredit = (account, amount) => {
  account.balance = (account.balance || 0) + (isDebitNormal(account) ? -amount : amount);
};

// Posting to the database: the balance changes in one atomic step ($inc), so two requests
// at the same time cannot overwrite each other's change. applyDebit/applyCredit above only
// change a document in memory (used for the demo data, which is built before saving).
const changeBalance = (account, by) => Account.updateOne({ _id: account._id }, { $inc: { balance: by } });
const postDebit = (account, amount) => changeBalance(account, isDebitNormal(account) ? amount : -amount);
const postCredit = (account, amount) => changeBalance(account, isDebitNormal(account) ? -amount : amount);

// Find a system account by exact name, then by purpose within the category,
// and create it with valid fields if neither exists.
const findOrCreateAccount = async ({ name, category, purpose }) => {
  let account = await Account.findOne({ name });
  if (account) return account;

  account = await Account.findOne({ category, purpose, status: "Active" }).sort({ createdAt: 1 });
  if (account) return account;

  return Account.create({
    name,
    category,
    purpose,
    normalBalance: DEBIT_NORMAL_CATEGORIES.includes(category) ? "Debit" : "Credit",
    description: "Created automatically by the system",
    balance: 0
  });
};

// The accounts the system posts to automatically.
const SYSTEM_ACCOUNTS = {
  cash: { name: "Cash", category: "Asset", purpose: "Cash" },
  receivable: { name: "Accounts Receivable", category: "Asset", purpose: "Accounts Receivable" },
  sales: { name: "Sales", category: "Revenue", purpose: "Food Sales" },
  restaurantCash: { name: "Cash Account", category: "Asset", purpose: "Cash" },
  restaurantSales: { name: "Restaurant Sales Account", category: "Revenue", purpose: "Food Sales" }
};

// Invoices created before paymentStatus existed recorded payment as status "Paid".
const isInvoicePaid = (invoice) =>
  invoice.paymentStatus ? invoice.paymentStatus === "Paid" : invoice.status === "Paid";

// The same rule as database filters, for updates that must happen only once
// (`paymentStatus: null` also matches invoices that have no paymentStatus).
const PAID_INVOICE = { $or: [{ paymentStatus: "Paid" }, { paymentStatus: null, status: "Paid" }] };
const UNPAID_INVOICE = { $or: [{ paymentStatus: "Unpaid" }, { paymentStatus: null, status: { $ne: "Paid" } }] };

module.exports = {
  isDebitNormal, applyDebit, applyCredit, postDebit, postCredit, findOrCreateAccount, SYSTEM_ACCOUNTS,
  isInvoicePaid, PAID_INVOICE, UNPAID_INVOICE
};
