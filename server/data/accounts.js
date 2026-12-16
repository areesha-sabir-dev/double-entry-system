// The accounts a new restaurant starts with. The Transactions page looks for these
// (by category and purpose) when it fills in its forms.
const STANDARD_ACCOUNTS = [
  { name: "Cash", category: "Asset", purpose: "Cash", normalBalance: "Debit" },
  { name: "Bank", category: "Asset", purpose: "Bank", normalBalance: "Debit" },
  { name: "Accounts Receivable", category: "Asset", purpose: "Accounts Receivable", normalBalance: "Debit" },
  { name: "Inventory", category: "Asset", purpose: "Inventory", normalBalance: "Debit" },
  { name: "Accounts Payable", category: "Liability", purpose: "Accounts Payable", normalBalance: "Credit" },
  { name: "Sales", category: "Revenue", purpose: "Food Sales", normalBalance: "Credit" },
  { name: "Purchases", category: "Expense", purpose: "Other", normalBalance: "Debit" },
  { name: "Rent", category: "Expense", purpose: "Rent Expense", normalBalance: "Debit" },
  { name: "Capital", category: "Equity", purpose: "Other", normalBalance: "Credit" },
]

// Adds each standard account whose name is not in the database yet. Returns the names added.
const addStandardAccounts = async (Account) => {
  const added = []
  for (const account of STANDARD_ACCOUNTS) {
    if (!(await Account.exists({ name: account.name }))) {
      await Account.create({ ...account, balance: 0 })
      added.push(account.name)
    }
  }
  return added
}

module.exports = { STANDARD_ACCOUNTS, addStandardAccounts }
