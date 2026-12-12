const router = require("express").Router()

const { trialBalance, getReports } = require("../controllers/reportController")

router.get("/trial-balance", trialBalance)
router.get("/", getReports)

module.exports = router

