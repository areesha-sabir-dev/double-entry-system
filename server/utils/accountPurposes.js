// Which account purposes make sense for each category.
// Keep in sync with PURPOSES_BY_CATEGORY in client/app/accounts/page.jsx.
const PURPOSES_BY_CATEGORY = {
  Asset: ["Cash", "Bank", "Accounts Receivable", "Inventory", "Other"],
  Liability: ["Accounts Payable", "Loan", "Other"],
  Equity: ["Other"],
  Revenue: ["Food Sales", "Beverage Sales", "Delivery Income", "Other"],
  Expense: ["Rent Expense", "Salary Expense", "Electricity Expense", "Gas Expense", "Marketing Expense", "Other"]
};

const isPurposeAllowed = (category, purpose) =>
  (PURPOSES_BY_CATEGORY[category] || []).includes(purpose);

module.exports = { PURPOSES_BY_CATEGORY, isPurposeAllowed };
