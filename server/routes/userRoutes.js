const router = require("express").Router()
const { getUsers, createUser, deleteUser } = require("../controllers/userController")
const { requireOwner } = require("../middleware/auth")

// Mounted behind `protect`; only the owner can manage users
router.use(requireOwner)
router.get("/", getUsers)
router.post("/", createUser)
router.delete("/:id", deleteUser)

module.exports = router
