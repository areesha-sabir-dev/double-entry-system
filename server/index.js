require("dotenv").config({ quiet: true });

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const http = require("http");
const { Server } = require("socket.io");

const connectDB = require("./config/db");
const Account = require("./models/Account");
const { configProblem, isDemoMode, shouldClearDemoData, trustedProxies } = require("./config/settings");
const { refreshDemo, keepDemoFresh } = require("./demo/demoMode");
const { clearDemoData } = require("./demo/clearDemo");
const { fillNewDatabase } = require("./data/newDatabase");

// Routes
const authRoutes = require("./routes/authRoutes");
const accountRoutes = require("./routes/accountRoutes");
const transactionRoutes = require("./routes/transactionRoutes");
const invoiceRoutes = require("./routes/invoiceRoutes");
const reportRoutes = require("./routes/reportRoutes");
const productRoutes = require("./routes/productRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const restaurantRoutes = require("./routes/restaurantRoutes");
const userRoutes = require("./routes/userRoutes");

const { protect, protectSocket } = require("./middleware/auth");
const { apiLimit } = require("./middleware/rateLimits");

const problem = configProblem();
if (problem) {
  console.error(`${problem} — refusing to start.`);
  process.exit(1);
}

// Only the app's own website may call the API from a browser.
// Set CLIENT_URL in server/.env (comma-separated for several) if the client runs elsewhere.
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:3000,http://127.0.0.1:3000")
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);
const corsOptions = { origin: allowedOrigins };

// Older databases have an index that allows only one account without a code, so the
// system could not add its Cash Account and restaurant orders failed. Replace it with
// the current one. A problem here is reported but does not stop the server.
const updateAccountIndexes = () =>
  Account.syncIndexes().catch((err) => console.error("Could not update the account indexes:", err.message));

// With CLEAR_DEMO_DATA=true, a database that ran the demo loses its made-up data and keeps
// its products. It does nothing once the demo data is gone or a real user exists, and a
// problem here is reported but does not stop the server.
const clearOldDemoData = async () => {
  try {
    const result = await clearDemoData();
    if (result.status === "cleared") {
      console.log(`Demo data cleared: ${result.products} products kept, ${result.accounts.length} standard accounts added. You can remove CLEAR_DEMO_DATA now.`);
    } else if (result.status === "no-demo") {
      console.log("CLEAR_DEMO_DATA is set, but there is no demo data. You can remove CLEAR_DEMO_DATA now.");
    } else {
      console.log("CLEAR_DEMO_DATA is set, but the database has real users, so nothing was deleted.");
    }
  } catch (err) {
    console.error("Could not clear the demo data:", err.message);
  }
};

// A brand-new database gets the menu and the standard accounts (data/newDatabase.js)
const fillIfNew = async () => {
  try {
    const filled = await fillNewDatabase();
    if (filled) console.log(`New database: added ${filled.products} menu items and ${filled.accounts} standard accounts`);
  } catch (err) {
    console.error("Could not fill the new database:", err.message);
  }
};

// Connects to the database and, in demo mode, makes sure the fake data is there
const prepare = async () => {
  await connectDB();
  await updateAccountIndexes();
  if (shouldClearDemoData()) await clearOldDemoData();
  if (isDemoMode()) await refreshDemo(io);
  else await fillIfNew();
};
let ready;
const waitUntilReady = async (req, res, next) => {
  await ready;
  next();
};

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: corsOptions, maxHttpBufferSize: 10 * 1024 });

app.set("trust proxy", trustedProxies());

// Middleware
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors(corsOptions));
app.use("/api", apiLimit);
app.use(express.json({ limit: "50kb" }));

app.use((req, res, next) => {
  req.io = io;
  // Requests without a JSON body would otherwise leave this undefined
  if (!req.body || typeof req.body !== "object") req.body = {};
  next();
});
app.use("/api", waitUntilReady, keepDemoFresh);

// Routes (everything except login/signup requires a valid token)
app.use("/api/auth", authRoutes);
app.use("/api/accounts", protect, accountRoutes);
app.use("/api/transactions", protect, transactionRoutes);
app.use("/api/invoices", protect, invoiceRoutes);
app.use("/api/reports", protect, reportRoutes);
app.use("/api/products", protect, productRoutes);
app.use("/api/payments", protect, paymentRoutes);
app.use("/api/restaurant", protect, restaurantRoutes);
app.use("/api/users", protect, userRoutes);

// Health check
app.get("/", (req, res) => {
  res.send("Accounting API Running");
});

app.use((req, res) => res.status(404).json({ message: "Not found" }));

// Last stop for errors such as malformed JSON; details stay in the server log
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) console.error(err);
  res.status(status).json({
    message: status === 413 ? "Request is too large" : status === 500 ? "Server error" : "Invalid request"
  });
});

// Socket.io connection (requires a valid token)
io.use(async (socket, next) => {
  await ready;
  next();
});
io.use(protectSocket);

// Vercel only finds the server if it listens as soon as this file loads, so listen first;
// requests wait until the database is ready.
const PORT = process.env.PORT || 5000;
server.listen(PORT);

ready = prepare().catch((err) => {
  console.error("Could not start the server:", err.message);
  process.exit(1);
});
ready.then(() => console.log(`Server running on port ${PORT}${isDemoMode() ? " (demo mode)" : ""}`));
