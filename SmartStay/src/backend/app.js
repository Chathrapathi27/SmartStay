
require("dotenv").config();
const express = require("express");
const cors = require("cors");

const propertyRoutes = require("./routes/propertyRoutes");
const authRoutes = require("./routes/authRoutes");
const availabilityRoutes = require("./routes/availabilityRoutes");
const profileRoutes = require("./routes/profileRoutes");
const { authenticateToken } = require("./middleware/authMiddleware");
const messageRoutes = require("./routes/messageRoutes");
const favoritesRoutes = require("./routes/favoritesRoutes");

const app = express();

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
  })
);

app.use(express.json());

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "SmartStay API is running",
  });
});

// Property API
app.use("/api/properties", propertyRoutes);

// Availability API
app.use("/api", availabilityRoutes);
// Authentication API
app.use("/api/auth", authRoutes);
// Profile API
app.use("/api/profile", profileRoutes);
// Messaging API
app.use("/api/messages", messageRoutes);
// Favorites API
app.use("/api/favorites", favoritesRoutes);
// Phase 3 administration and authenticated issue reporting.
app.use("/api/admin", require("./routes/adminRoutes"));
app.use("/api/reports", require("./routes/reportRoutes"));

// Verify the current user's JWT
app.get("/api/auth/me", authenticateToken, (req, res) => {
  res.status(200).json({
    success: true,
    message: "Token verified successfully",
    user: req.user,
  });
});

// Central error handler — keep this last
app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  console.error("API error:", err.message);

  res.status(500).json({
    success: false,
    message: "An internal server error occurred.",
  });
});

module.exports = app;
