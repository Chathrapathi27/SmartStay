require("dotenv").config();

const express = require("express");
const cors = require("cors");
const propertyRoutes = require("./routes/propertyRoutes");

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

app.use("/api/properties", propertyRoutes);

app.use((err, req, res, next) => {
  console.error("API error:", err.message);
  res.status(500).json({
    success: false,
    message: "An internal server error occurred.",
  });
});

module.exports = app;
