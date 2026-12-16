const router = require("express").Router()

const { login, signup, demoLogin, me, updateMe, signupStatus } = require("../controllers/authController")
const { protect } = require("../middleware/auth")
const { accountLimit, signupLimit } = require("../middleware/rateLimits")

router.get("/signup-status", signupStatus)
router.post("/login", login)
router.post("/signup", signupLimit, accountLimit, signup)
router.post("/demo", accountLimit, demoLogin)
router.get("/me", protect, me)
router.put("/me", accountLimit, protect, updateMe)

module.exports = router
