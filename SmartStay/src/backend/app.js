require("dotenv").config();
const express = require("express");
const cors = require("cors");
feature/housing-search-api
const propertyRoutes = require("./routes/propertyRoutes");
const authRoutes = require("./routes/authRoutes");
const { authenticateToken } = require("./middleware/authMiddleware");
main

const app = express();

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
  })
);

app.use(express.json());

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "SmartStay API is running",
  });
});

feature/housing-search-api
app.use("/api/properties", propertyRoutes);

app.use((err, req, res, next) => {
  console.error("API error:", err.message);
  res.status(500).json({
    success: false,
    message: "An internal server error occurred.",
// Authentication routes
app.use("/api/auth", authRoutes);

// Temporary endpoint for testing JWT authentication
app.get("/api/auth/me", authenticateToken, (req, res) => {
  res.status(200).json({
    success: true,
    message: "Token verified successfully",
    user: req.user,
main
  });
});

module.exports = app;
