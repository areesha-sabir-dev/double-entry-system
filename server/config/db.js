
const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    // Free hosts pause the server between visits; drop idle connections instead of reusing dead ones
    await mongoose.connect(process.env.MONGO_URI, { maxPoolSize: 10, maxIdleTimeMS: 60000 });
    console.log("MongoDB connected");
  } catch (error) {
    console.error("MongoDB connection failed:", error);
    process.exit(1);
  }
};

module.exports = connectDB;