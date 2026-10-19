require("dotenv").config();
const express = require("express");
const cors = require("cors");
const authRoutes = require("./routes/authRoutes");
const propertyRoutes = require("./routes/propertyRoutes");
const { authenticateToken } = require("./middleware/authMiddleware");

const app = express();
app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:5173" }));
app.use(express.json());
app.get("/api/health", (req, res) => res.json({ success: true, message: "SmartStay API is running" }));
app.use("/api/auth", authRoutes);
app.get("/api/auth/me", authenticateToken, (req, res) => res.json({ success: true, user: req.user }));
app.use("/api/properties", propertyRoutes);
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  console.error("API error:", err.message);
  res.status(500).json({ success: false, message: "An internal server error occurred." });
});
module.exports = app;
