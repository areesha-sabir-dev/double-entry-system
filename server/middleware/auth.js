const jwt = require("jsonwebtoken")
const User = require("../models/User")
const { ensureOwner } = require("../utils/users")

// Returns the user for a valid token, or null.
const userFromToken = async (token) => {
  if (!token) return null
  try {
    const { id, iat } = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] })
    const user = await User.findById(id).select("-password")
    // Changing the password logs out every older login. Token times are whole seconds.
    if (user?.passwordChangedAt && iat < Math.floor(user.passwordChangedAt.getTime() / 1000)) return null
    return user
  } catch {
    return null
  }
}

// Express middleware: requires "Authorization: Bearer <token>".
const protect = async (req, res, next) => {
  const header = req.headers.authorization || ""
  const token = header.startsWith("Bearer ") ? header.slice(7) : null

  const user = await userFromToken(token)
  if (!user) {
    return res.status(401).json({ message: "Not authorized. Please log in." })
  }

  req.user = user
  next()
}

// Socket.io middleware: requires the token in the connection's auth payload.
const protectSocket = async (socket, next) => {
  const user = await userFromToken(socket.handshake.auth?.token)
  if (!user) return next(new Error("Not authorized"))
  socket.user = user
  next()
}

// Express middleware (after `protect`): only the owner may continue.
const requireOwner = async (req, res, next) => {
  try {
    const owner = await ensureOwner()
    if (!owner || String(owner._id) !== String(req.user._id)) {
      return res.status(403).json({ message: "Only the owner can manage users" })
    }
    next()
  } catch {
    res.status(500).json({ message: "Server error" })
  }
}

module.exports = { protect, protectSocket, requireOwner }
