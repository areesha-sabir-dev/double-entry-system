const crypto = require("crypto")

// Invoice and order numbers such as "ORD-1765880000000-3FA9". The time alone is not enough:
// two orders placed in the same millisecond would get the same number.
const newNumber = (prefix) => `${prefix}-${Date.now()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`

module.exports = { newNumber }
