const bcrypt = require("bcryptjs")
const mongoose = require("mongoose")
const User = require("../models/User")
const { validateNewUser, findByEmail, isDuplicateKeyError } = require("../utils/users")

// LIST USERS (owner only)
exports.getUsers = async (req, res) => {
  try {
    const users = await User.find().sort({ _id: 1 })
    res.json(users)
  } catch (error) {
    res.status(500).json({ message: "Server error" })
  }
}

// ADD A STAFF USER (owner only)
exports.createUser = async (req, res) => {
  try {
    const input = validateNewUser(req.body)
    if (input.error) return res.status(400).json({ message: input.error })

    if (await findByEmail(input.email)) {
      return res.status(400).json({ message: "A user with this email already exists" })
    }

    const user = await User.create({
      name: input.name,
      email: input.email,
      password: await bcrypt.hash(input.password, 10),
      role: "staff"
    })
    res.status(201).json({ message: "User added", user })
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return res.status(400).json({ message: "A user with this email already exists" })
    }
    res.status(500).json({ message: "Server error" })
  }
}

// REMOVE A STAFF USER (owner only; the owner cannot remove themselves)
exports.deleteUser = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: "User not found" })
    }
    const user = await User.findById(req.params.id)
    if (!user) return res.status(404).json({ message: "User not found" })
    if (user.role === "owner") {
      return res.status(400).json({ message: "The owner account cannot be removed" })
    }
    await user.deleteOne()
    res.json({ message: "User removed" })
  } catch (error) {
    res.status(500).json({ message: "Server error" })
  }
}
