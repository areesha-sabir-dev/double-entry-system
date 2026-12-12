const router = require("express").Router()
const { createAccount, getAccounts, updateAccount, deleteAccount, suggestNormalBalance } = require("../controllers/accountController")

router.get("/suggest", suggestNormalBalance)
router.post("/", createAccount)
router.get("/", getAccounts)
router.put("/:id", updateAccount)
router.delete("/:id", deleteAccount)

module.exports = router;
