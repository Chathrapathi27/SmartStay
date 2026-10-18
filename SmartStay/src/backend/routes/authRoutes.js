
const express = require("express");
const { register, login } = require("../controllers/authController");

const router = express.Router();

// Register a new tenant or property owner
router.post("/register", register);

// login route for existing users
router.post("/login", login);

module.exports = router;
