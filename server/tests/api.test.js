// Starts the real server against throwaway databases and checks security, bookkeeping
// and the public demo. Needs MongoDB running and MONGO_URI in server/.env. Your own
// database is never opened, only its address is reused.
// Run with:  npm test

const { spawn } = require("child_process")
const { before, after, describe, it } = require("node:test")
const assert = require("node:assert/strict")
const crypto = require("crypto")
const path = require("path")
const mongoose = require("mongoose")
const jwt = require("jsonwebtoken")

const root = path.join(__dirname, "..")
require("dotenv").config({ path: path.join(root, ".env"), quiet: true })

const PORT = "5099"
const SECRET = crypto.randomBytes(32).toString("hex")

// Throwaway databases, erased before and after the run
const NORMAL_DB = "accounting_autotest_tmp"
const DEMO_DB = "accounting_autotest_tmp_demo"

const uri = (name) => {
  const url = new URL(process.env.MONGO_URI || "mongodb://127.0.0.1:27017")
  url.pathname = `/${name}`
  return url.toString()
}

// Runs `work` with a direct connection to one of the test databases
const db = async (name, work) => {
  const connection = await mongoose.createConnection(uri(name)).asPromise()
  try {
    return await work(connection)
  } finally {
    await connection.close()
  }
}
const dropTestDatabases = async () => {
  for (const name of [NORMAL_DB, DEMO_DB]) await db(name, (c) => c.dropDatabase())
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Starts the real server; resolves to "up" or "exit <code>"
let server = null
const start = (env) => new Promise((resolve) => {
  server = spawn(process.execPath, ["index.js"], {
    cwd: root,
    env: {
      ...process.env, PORT, CLIENT_URL: "http://localhost:3100", JWT_SECRET: SECRET,
      ALLOW_SIGNUP: "", DEMO_MODE: "", TRUST_PROXY: "0", ...env
    }
  })
  let output = ""
  server.stdout.on("data", (data) => {
    output += data
    if (output.includes("Server running")) resolve("up")
  })
  server.stderr.resume()
  server.on("exit", (code) => resolve(`exit ${code}`))
})
const stop = () => new Promise((resolve) => {
  if (!server || server.exitCode !== null || server.signalCode) return resolve()
  server.on("exit", resolve)
  server.kill()
})

const call = async (method, url, { token, body, raw, headers } = {}) => {
  const res = await fetch(`http://localhost:${PORT}/api${url}`, {
    method,
    headers: {
      ...(body || raw ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers
    },
    body: raw ?? (body ? JSON.stringify(body) : undefined)
  })
  return { status: res.status, headers: res.headers, json: await res.json().catch(() => null) }
}

const person = (name) => ({ name, email: `${name}@example.test`, password: "testpass123" })

before(dropTestDatabases)
after(async () => {
  await stop()
  await dropTestDatabases()
})

describe("refuses to start when that would be unsafe", () => {
  it("has a JWT secret that is too short", async () => {
    assert.equal(await start({ MONGO_URI: uri(NORMAL_DB), JWT_SECRET: "shortsecret" }), "exit 1")
  })

  it("demo mode on a database not named demo, leaving it untouched", async () => {
    await db(NORMAL_DB, (c) => c.collection("accounts").insertOne({ name: "Keep" }))
    assert.equal(await start({ MONGO_URI: uri(NORMAL_DB), DEMO_MODE: "true" }), "exit 1")
    assert.equal(await db(NORMAL_DB, (c) => c.collection("accounts").countDocuments()), 1)
  })

  it("demo mode on a demo-named database with real users or data, leaving it untouched", async () => {
    for (const collection of ["users", "accounts"]) {
      await db(DEMO_DB, async (c) => {
        await c.dropDatabase()
        await c.collection(collection).insertOne({ name: "Keep", email: "keep@example.test" })
      })
      assert.equal(await start({ MONGO_URI: uri(DEMO_DB), DEMO_MODE: "true" }), "exit 1")
      assert.equal(await db(DEMO_DB, (c) => c.collection(collection).countDocuments()), 1)
    }
    await dropTestDatabases()
  })
})

describe("normal mode", () => {
  let owner
  let token

  before(async () => {
    assert.equal(await start({ MONGO_URI: uri(NORMAL_DB) }), "up")
  })
  after(stop)

  it("sends security headers and allows only its own website", async () => {
    const res = await call("GET", "/auth/signup-status", { headers: { Origin: "http://evil.example" } })
    assert.equal(res.headers.get("x-powered-by"), null)
    assert.equal(res.headers.get("x-content-type-options"), "nosniff")
    assert.ok(!["*", "http://evil.example"].includes(res.headers.get("access-control-allow-origin")))
  })

  it("requires a login for all business data", async () => {
    for (const url of ["accounts", "transactions", "invoices", "reports", "products", "restaurant/orders", "users", "auth/me"]) {
      assert.equal((await call("GET", `/${url}`)).status, 401, url)
    }
  })

  it("makes the first account the owner, then closes signup", async () => {
    const res = await call("POST", "/auth/signup", { body: person("owner") })
    owner = res.json.user
    token = res.json.token
    assert.equal(owner.role, "owner")
    assert.equal(owner.password, undefined)
    assert.equal((await call("POST", "/auth/signup", { body: person("stranger") })).status, 403)
    assert.equal((await call("POST", "/auth/demo")).status, 404)
  })

  it("rejects forged and unsigned tokens", async () => {
    const forged = jwt.sign({ id: owner._id }, "x".repeat(40))
    const unsigned = jwt.sign({ id: owner._id }, "", { algorithm: "none" })
    for (const bad of [forged, unsigned, "nonsense"]) {
      assert.equal((await call("GET", "/accounts", { token: bad })).status, 401)
    }
  })

  it("answers bad input without revealing internals", async () => {
    const broken = await call("POST", "/auth/login", { raw: "{bad json" })
    assert.deepEqual([broken.status, broken.json], [400, { message: "Invalid request" }])
    assert.equal((await call("POST", "/auth/login")).status, 400)
    assert.equal((await call("POST", "/auth/login", { body: { email: "a".repeat(60000) } })).status, 413)
    const badId = await call("PUT", "/accounts/not-an-id", { token, body: { name: "x" } })
    assert.equal(badId.status, 400)
    assert.ok(!("error" in badId.json))
  })

  it("does not run objects from a request as database queries", async () => {
    const anything = { $ne: null }
    assert.equal((await call("POST", "/auth/login", { body: { email: anything, password: anything } })).status, 400)

    await call("POST", "/products", { token, body: { name: "Tea", price: 50, quantity: 10 } })
    const [tea] = (await call("GET", "/products", { token })).json
    const sell = (products) => call("POST", "/invoices/create", { token, body: { customerName: "Customer", products } })
    assert.equal((await sell([{ product: anything, quantity: 1 }])).status, 400)
    assert.equal((await sell([{ product: tea._id, quantity: 6 }, { product: tea._id, quantity: 6 }])).status, 400)

    const { json } = await sell([{ product: tea._id, quantity: 2 }])
    const pay = (invoiceId) => call("POST", "/payments/pay", { token, body: { invoiceId } })
    assert.equal((await pay(anything)).status, 404)
    assert.equal((await call("GET", "/invoices", { token })).json[0].paymentStatus, "Unpaid")
    assert.equal((await pay(json.invoice._id)).status, 200)
    assert.equal((await pay(json.invoice._id)).status, 400)
  })

  it("keeps debits and credits equal", async () => {
    const cash = (await call("GET", "/accounts", { token })).json.find((a) => a.name === "Cash")
    const { json } = await call("POST", "/accounts", {
      token, body: { name: "Capital", category: "Equity", purpose: "Other", normalBalance: "Credit" }
    })
    const post = (credit) => call("POST", "/transactions", {
      token,
      body: {
        description: "Owner investment",
        entries: [{ accountId: cash._id, debit: 60 }, { accountId: cash._id, debit: 40 }, { accountId: json.account._id, credit }]
      }
    })
    assert.equal((await post(99)).status, 400)
    assert.equal((await post(100)).status, 201)
    const balance = (await call("GET", "/reports/trial-balance", { token })).json
    // 100 from the paid invoice above and 100 from this entry
    assert.deepEqual([balance.totalDebit, balance.totalCredit], [200, 200])
  })

  describe("requests that arrive at the same time", () => {
    const together = (count, request) => Promise.all(Array.from({ length: count }, request))
    const statuses = (results) => results.map((r) => r.status).sort()
    const accounts = async () => (await call("GET", "/accounts", { token })).json
    const total = async (test) => (await accounts()).filter(test).reduce((sum, a) => sum + a.balance, 0)
    const revenue = () => total((a) => a.category === "Revenue")
    const cash = () => total((a) => a.purpose === "Cash")
    const product = async (name, quantity) =>
      (await call("POST", "/products", { token, body: { name, price: 10, quantity } })).json
    const stockOf = async (id) => (await call("GET", "/products", { token })).json.find((p) => p._id === id).quantity
    const sell = (item, quantity = 1) =>
      call("POST", "/invoices/create", { token, body: { customerName: "Customer", products: [{ product: item._id, quantity }] } })
    const order = async (item, orderType, quantity = 1) =>
      (await call("POST", "/restaurant/orders", { token, body: { orderType, items: [{ product: item._id, quantity }] } })).json
    const setOrder = (id, body) => call("PATCH", `/restaurant/orders/${id}`, { token, body })
    const balanced = async () => {
      const res = await call("GET", "/reports/trial-balance", { token })
      assert.equal(res.status, 200, res.json.message)
    }

    it("sells the last item only once", async () => {
      const cake = await product("Cake", 1)
      assert.deepEqual(statuses(await together(5, () => sell(cake))), [201, 400, 400, 400, 400])
      assert.equal(await stockOf(cake._id), 0)
    })

    it("keeps every change to an account balance", async () => {
      const bun = await product("Bun", 50)
      const receivableBefore = await total((a) => a.purpose === "Accounts Receivable")
      await together(10, () => sell(bun))
      assert.equal(await total((a) => a.purpose === "Accounts Receivable"), receivableBefore + 100)
      await balanced()
    })

    it("takes a payment only once", async () => {
      const { json } = await sell(await product("Pie", 5))
      const pays = await together(5, () => call("POST", "/payments/pay", { token, body: { invoiceId: json.invoice._id } }))
      assert.deepEqual(statuses(pays), [200, 400, 400, 400, 400])
      const payments = (await call("GET", "/reports", { token })).json
        .filter((r) => r.type === "payment" && r.invoice === json.invoice._id)
      assert.equal(payments.length, 1)
      await balanced()
    })

    it("does not take a payment for a restaurant order, which has no receivable", async () => {
      const placed = await order(await product("Soup", 5), "Delivery")
      const res = await call("POST", "/payments/pay", { token, body: { invoiceId: placed.invoiceId } })
      assert.equal(res.status, 400)
    })

    it("takes a cancelled order's sale back out of the books, once", async () => {
      const wrap = await product("Wrap", 10)
      const [revenueBefore, cashBefore] = [await revenue(), await cash()]
      const placed = await order(wrap, "Takeaway", 2)
      assert.equal(await revenue(), revenueBefore + 20)

      const cancels = await together(3, () => setOrder(placed._id, { status: "Cancelled" }))
      assert.equal(cancels.filter((r) => r.status === 200).length, 1)
      assert.deepEqual([await revenue(), await cash(), await stockOf(wrap._id)], [revenueBefore, cashBefore, 10])
      const invoice = (await call("GET", "/invoices", { token })).json.find((i) => i._id === placed.invoiceId)
      assert.deepEqual([invoice.status, invoice.paymentStatus], ["Cancelled", "Unpaid"])
      await balanced()

      const done = await order(wrap, "Takeaway")
      assert.equal((await setOrder(done._id, { status: "Completed" })).status, 200)
      assert.equal((await setOrder(done._id, { status: "Cancelled" })).status, 400)
    })

    it("records a delivery's sale once", async () => {
      const rice = await product("Rice", 10)
      const revenueBefore = await revenue()
      const placed = await order(rice, "Delivery", 3)
      assert.equal(await revenue(), revenueBefore)
      await together(3, () => setOrder(placed._id, { deliveryStatus: "Delivered" }))
      assert.equal(await revenue(), revenueBefore + 30)
      await balanced()
    })

    it("does not move an account with entries to the other side", async () => {
      const used = (await accounts()).find((a) => a.purpose === "Accounts Receivable")
      const res = await call("PUT", `/accounts/${used._id}`, { token, body: { ...used, normalBalance: "Credit" } })
      assert.equal(res.status, 400)
      await balanced()

      const { json } = await call("POST", "/accounts", {
        token, body: { name: "Spare", category: "Asset", purpose: "Other", normalBalance: "Debit" }
      })
      const spare = json.account
      assert.equal((await call("PUT", `/accounts/${spare._id}`, { token, body: { ...spare, normalBalance: "Credit" } })).status, 200)
    })
  })

  it("ends older logins when the password changes", async () => {
    await wait(1100) // token times are whole seconds
    const res = await call("PUT", "/auth/me", { token, body: { newPassword: "newpass456", currentPassword: "testpass123" } })
    assert.equal(res.status, 200)
    assert.equal((await call("GET", "/accounts", { token })).status, 401)
    assert.equal((await call("GET", "/accounts", { token: res.json.token })).status, 200)
  })

  it("blocks password guessing and signup spam", async () => {
    let guess
    for (let i = 0; i < 7; i++) guess = await call("POST", "/auth/login", { body: { email: owner.email, password: "wrong" } })
    assert.equal(guess.status, 429)
    let signup
    for (let i = 0; i < 25; i++) signup = await call("POST", "/auth/signup", { body: {} })
    assert.equal(signup.status, 429)
  })
})

describe("with ALLOW_SIGNUP=true", () => {
  before(async () => {
    assert.equal(await start({ MONGO_URI: uri(NORMAL_DB), ALLOW_SIGNUP: "true" }), "up")
  })
  after(stop)

  it("lets people join as staff, who cannot see the users", async () => {
    const { json } = await call("POST", "/auth/signup", { body: person("staff") })
    assert.equal(json.user.role, "staff")
    assert.equal((await call("GET", "/users", { token: json.token })).status, 403)
  })
})

describe("demo mode", () => {
  let token
  const addJunk = () => call("POST", "/products", { token, body: { name: "Visitor junk", price: 1, quantity: 1 } })
  const productNames = async () => (await call("GET", "/products", { token })).json.map((p) => p.name)

  before(async () => {
    assert.equal(await start({ MONGO_URI: uri(DEMO_DB), DEMO_MODE: "true", ALLOW_SIGNUP: "true" }), "up")
    token = (await call("POST", "/auth/demo")).json.token
  })
  after(stop)

  it("offers the demo and keeps signup closed", async () => {
    assert.deepEqual((await call("GET", "/auth/signup-status")).json, { open: false, firstUser: false, demo: true })
    assert.equal((await call("POST", "/auth/signup", { body: person("visitor") })).status, 403)
  })

  it("does not let visitors manage users or change the shared profile", async () => {
    assert.equal((await call("GET", "/users", { token })).status, 403)
    assert.equal((await call("POST", "/users", { token, body: person("visitor") })).status, 403)
    assert.equal((await call("PUT", "/auth/me", { token, body: { name: "Changed" } })).status, 403)
  })

  it("has fake books that balance", async () => {
    const balance = await call("GET", "/reports/trial-balance", { token })
    assert.equal(balance.json.balanced, true)

    const accounts = (await call("GET", "/accounts", { token })).json
    const transactions = (await call("GET", "/transactions", { token })).json
    for (const account of accounts) {
      const debits = transactions
        .filter((t) => t.account._id === account._id)
        .reduce((sum, t) => sum + (t.type === "debit" ? t.amount : -t.amount), 0)
      assert.equal(account.balance, account.normalBalance === "Debit" ? debits : -debits, account.name)
      assert.ok(account.balance >= 0, account.name)
    }
  })

  it("lets visitors place an order", async () => {
    const [product] = (await call("GET", "/products", { token })).json
    const res = await call("POST", "/restaurant/orders", {
      token, body: { orderType: "Takeaway", items: [{ product: product._id, quantity: 1 }] }
    })
    assert.equal(res.status, 201)
  })

  it("takes a delivery order from the kitchen to the rider", async () => {
    const [product] = (await call("GET", "/products", { token })).json
    const { json: order } = await call("POST", "/restaurant/orders", {
      token, body: { orderType: "Delivery", customerName: "Customer", customerAddress: "Street 1", items: [{ product: product._id, quantity: 1 }] }
    })
    const update = (body) => call("PATCH", `/restaurant/orders/${order._id}`, { token, body })
    assert.equal((await update({ status: "Ready" })).json.status, "Ready")
    assert.equal((await update({ deliveryStatus: "Assigned", riderName: { $ne: null } })).status, 400)
    const assigned = (await update({ deliveryStatus: "Assigned", riderName: " Ali " })).json
    assert.deepEqual([assigned.deliveryStatus, assigned.riderName], ["Assigned", "Ali"])
    const delivered = (await update({ deliveryStatus: "Delivered", status: "Delivered" })).json
    assert.deepEqual([delivered.deliveryStatus, delivered.riderName], ["Delivered", "Ali"])
    assert.equal((await call("GET", "/reports/trial-balance", { token })).json.balanced, true)
  })

  it("keeps visitors' changes when the server restarts before a reset is due", async () => {
    await addJunk()
    await stop()
    assert.equal(await start({ MONGO_URI: uri(DEMO_DB), DEMO_MODE: "true" }), "up")
    assert.ok((await productNames()).includes("Visitor junk"))
  })

  it("rebuilds once when several copies of the server start together", async () => {
    await stop()
    await db(DEMO_DB, (c) => c.collection("demostates").updateOne({ _id: "demo" }, { $set: { builtAt: 1 } }))
    const copies = ["5097", "5098", PORT].map((port) => new Promise((resolve) => {
      const copy = spawn(process.execPath, ["index.js"], {
        cwd: root,
        env: { ...process.env, PORT: port, JWT_SECRET: SECRET, MONGO_URI: uri(DEMO_DB), DEMO_MODE: "true", ALLOW_SIGNUP: "" }
      })
      let output = ""
      copy.stdout.on("data", (data) => {
        output += data
        if (output.includes("Server running")) copy.kill()
      })
      copy.stderr.resume()
      copy.on("exit", () => resolve(output))
    }))
    const outputs = await Promise.all(copies)
    assert.ok(outputs.every((output) => output.includes("Server running")))
    assert.equal(outputs.filter((output) => output.includes("Demo data rebuilt")).length, 1)
    assert.equal(await db(DEMO_DB, (c) => c.collection("products").countDocuments()), 10)
  })

  it("clears visitors' changes on schedule, without logging them out", async () => {
    await start({ MONGO_URI: uri(DEMO_DB), DEMO_MODE: "true", DEMO_RESET_HOURS: "0.001" }) // 3.6 seconds
    await addJunk()
    await wait(4000)
    assert.ok(!(await productNames()).includes("Visitor junk"))
  })
})
