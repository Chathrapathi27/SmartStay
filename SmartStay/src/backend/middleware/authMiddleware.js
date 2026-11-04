const jwt = require("jsonwebtoken");
const db = require("../config/db");

async function authenticateToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication token is required",
      });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    const userId = Number(decoded.sub);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token",
      });
    }

    // Verify that the account still exists and is active.
    const [rows] = await db.query(
      `SELECT user_id, role
       FROM users
       WHERE user_id = ?
         AND account_status = 'active'`,
      [userId],
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Account is inactive or no longer exists",
      });
    }

    req.user = {
      userId: rows[0].user_id,
      role: rows[0].role,
    };

    return next();
  } catch (error) {
    if (
      error.name === "TokenExpiredError" ||
      error.name === "JsonWebTokenError" ||
      error.name === "NotBeforeError"
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired authentication token",
      });
    }

    console.error("Authentication error:", error.message);

    return res.status(500).json({
      success: false,
      message: "An internal server error occurred",
    });
  }
}

module.exports = { authenticateToken };
