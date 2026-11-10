// Maps MySQL errors to appropriate HTTP responses.
module.exports = (err, res) => {
  console.error("Database error:", err);

  if (err.errno === 3819) {
    return res.status(400).json({
      success: false,
      message: "A value breaks a database rule",
    });
  }

  if (err.code === "ER_DUP_ENTRY") {
    return res.status(409).json({
      success: false,
      message: "Duplicate value",
    });
  }

  return res.status(500).json({
    success: false,
    message: "An internal server error occurred",
  });
};
