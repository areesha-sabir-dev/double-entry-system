// controllers/accountController.js
const mongoose = require("mongoose");
const Account = require("../models/Account");
const Transaction = require("../models/Transaction");
const Report = require("../models/Report");
const { sendError } = require("../utils/errors");
const { PURPOSES_BY_CATEGORY, isPurposeAllowed } = require("../utils/accountPurposes");

const purposeMismatchMessage = (category, purpose) =>
  `Purpose "${purpose}" does not fit the ${category} category. Allowed: ${(PURPOSES_BY_CATEGORY[category] || []).join(", ")}`;

// Auto-suggest normal balance based on category
const suggestNormalBalance = (category) => {
  const debitCategories = ["Asset", "Expense"];
  return debitCategories.includes(category) ? "Debit" : "Credit";
};

// An account with a balance or entries is part of the books
const isInUse = async (account) =>
  Math.abs(account.balance || 0) >= 0.005
  || Boolean(await Transaction.exists({ account: account._id }))
  || Boolean(await Report.exists({ $or: [{ debitAccount: account._id }, { creditAccount: account._id }] }));

exports.createAccount = async (req, res) => {
  try {
    const { name, code, category, purpose, normalBalance, description, status } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: "Account Name is required" });
    }
    if (!category) {
      return res.status(400).json({ message: "Account Category is required" });
    }
    if (!purpose) {
      return res.status(400).json({ message: "Account Purpose is required" });
    }
    if (!normalBalance) {
      return res.status(400).json({ message: "Normal Balance is required" });
    }
    if (!isPurposeAllowed(category, purpose)) {
      return res.status(400).json({ message: purposeMismatchMessage(category, purpose) });
    }

    const existing = await Account.findOne({ name: name.trim() });
    if (existing) {
      return res.status(400).json({ message: `An account named "${name.trim()}" already exists` });
    }

    const account = new Account({
      name: name.trim(),
      code: code?.trim() || "",
      category,
      purpose,
      normalBalance,
      description: description?.trim() || "",
      status: status || "Active"
    });
    await account.save();

    res.status(201).json({ message: "Account created successfully", account });
  } catch (error) {
    sendError(res, error);
  }
};

exports.getAccounts = async (req, res) => {
  try {
    const accounts = await Account.find().sort({ category: 1, name: 1 });
    res.status(200).json(accounts);
  } catch (error) {
    sendError(res, error);
  }
};

exports.updateAccount = async (req, res) => {
  try {
    const { name, code, category, purpose, normalBalance, description, status } = req.body;

    const existing = await Account.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: "Account not found" });
    const finalCategory = category || existing.category;
    const finalPurpose = purpose || existing.purpose;
    if (!isPurposeAllowed(finalCategory, finalPurpose)) {
      return res.status(400).json({ message: purposeMismatchMessage(finalCategory, finalPurpose) });
    }

    // The balance is kept on the account's normal side, so switching sides (or category)
    // after entries were posted would move it to the wrong column of the trial balance
    const sideChanged = (normalBalance && normalBalance !== existing.normalBalance)
      || (category && category !== existing.category);
    if (sideChanged && await isInUse(existing)) {
      return res.status(400).json({
        message: `"${existing.name}" has transactions, so its category and normal balance cannot change. Create a new account instead.`
      });
    }

    const account = await Account.findByIdAndUpdate(
      req.params.id,
      { name: name?.trim(), code: code?.trim() || "", category, purpose, normalBalance, description: description?.trim() || "", status },
      { new: true, runValidators: true }
    );
    if (!account) return res.status(404).json({ message: "Account not found" });
    res.json({ message: "Account updated successfully", account });
  } catch (error) {
    sendError(res, error);
  }
};

exports.deleteAccount = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Account not found" });
    const account = await Account.findById(req.params.id);
    if (!account) return res.status(404).json({ message: "Account not found" });

    // Deleting an account that has entries would leave the books unbalanced
    if (await isInUse(account)) {
      return res.status(400).json({
        message: `"${account.name}" has transactions, so it cannot be deleted. Edit it and set its status to Inactive instead.`
      });
    }

    await account.deleteOne();
    res.json({ message: "Account deleted successfully" });
  } catch (error) {
    sendError(res, error);
  }
};

exports.suggestNormalBalance = (req, res) => {
  const { category } = req.query;
  res.json({ normalBalance: suggestNormalBalance(category) });
};
