// Maps MySQL errors to HTTP responses. CHECK constraint failures (errno 3819)
// are user input problems, not server faults.
module.exports = (err, res) => {
  console.error(err);
  if (err.errno === 3819) {
    return res.status(400).json({
      success: false,
      message: "A value breaks a database rule",
      detail: err.sqlMessage,
    });
  }
  if (err.code === "ER_DUP_ENTRY") {
    return res.status(409).json({ success: false, message: "Duplicate value", detail: err.sqlMessage });
  }
  return res.status(500).json({ success: false, message: "Server error" });
};
