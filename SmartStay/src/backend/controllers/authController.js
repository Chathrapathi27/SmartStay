
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const userModel = require("../models/userModel");
const { validateRegistration } = require("../utils/validators");

// Register a new user
async function register(req, res) {
  try {
    // 1. Read the submitted registration data
    const {
      firstName,
      lastName,
      email,
      password,
      confirmPassword,
      phone,
      role,
    } = req.body || {};

    // 2. Validate the submitted data
    const validation = validateRegistration({
      firstName,
      lastName,
      email,
      password,
      confirmPassword,
      phone,
      role,
    });

    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    // 3. Normalize data before saving
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedFirstName = firstName.trim();
    const normalizedLastName = lastName.trim();
    const normalizedPhone = phone.trim();
    const selectedRole = role || "tenant";

    // 4. Check whether the email is already registered
    const existingUser = await userModel.findByEmail(normalizedEmail);

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
    }

    // 5. Hash the password before storing it
    const passwordHash = await bcrypt.hash(password, 12);

    // 6. Create the user using the existing database model
    const user = await userModel.createUser({
      firstName: normalizedFirstName,
      lastName: normalizedLastName,
      email: normalizedEmail,
      passwordHash,
      phone: normalizedPhone,
      role: selectedRole,
    });

    // 7. Return the created user's safe information
    return res.status(201).json({
      success: true,
      message: "Registration successful",
      data: {
        user,
      },
    });
  } catch (error) {
    // Handle duplicate-email errors, including concurrent requests
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
    }

    // Keep technical details out of the API response
    console.error("Registration error:", error.message);

    return res.status(500).json({
      success: false,
      message: "An internal server error occurred",
    });
  }
}
// login


async function login(req, res) {
  try {
    // 1. Read login credentials
    const { email, password } = req.body || {};

    // 2. Check required fields
    if (
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    // 3. Normalize the email
    const normalizedEmail = email.trim().toLowerCase();

    // 4. Find the user in the database
    const user = await userModel.findByEmail(normalizedEmail);

    // Use the same response for unknown emails and incorrect passwords
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // 5. Verify the submitted password against the bcrypt hash
    const passwordMatches = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // 6. Reject accounts that cannot log in
    if (user.account_status !== "active") {
      return res.status(403).json({
        success: false,
        message: "This account is not active",
      });
    }

    // 7. Create a signed JWT
    const token = jwt.sign(
      { role: user.role },
      process.env.JWT_SECRET,
      {
        subject: String(user.user_id),
        expiresIn: process.env.JWT_EXPIRES_IN || "1h",
        algorithm: "HS256",
      }
    );

    // 8. Update the last-login timestamp
    await userModel.updateLastLogin(user.user_id);

    // 9. Return the token and safe user information
    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        token,
        user: {
          user_id: user.user_id,
          email: user.email,
          role: user.role,
          account_status: user.account_status,
          email_verified: user.email_verified,
        },
      },
    });
  } catch (error) {
    console.error("Login error:", error.message);

    return res.status(500).json({
      success: false,
      message: "An internal server error occurred",
    });
  }
}

module.exports = { register, login };
