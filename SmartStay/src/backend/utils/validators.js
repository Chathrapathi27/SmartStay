function validateRegistration(data) {
  const errors = [];

  const { firstName, lastName, email, password, confirmPassword, phone, role } =
    data;

  // First name validation
  if (
    typeof firstName !== "string" ||
    firstName.trim().length === 0 ||
    firstName.trim().length > 120
  ) {
    errors.push("First name is required and must be at most 120 characters.");
  }

  // Last name validation
  if (
    typeof lastName !== "string" ||
    lastName.trim().length === 0 ||
    lastName.trim().length > 120
  ) {
    errors.push("Last name is required and must be at most 120 characters.");
  }

  // Email validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (
    typeof email !== "string" ||
    email.trim().length === 0 ||
    email.trim().length > 255 ||
    !emailRegex.test(email.trim())
  ) {
    errors.push("A valid email address is required.");
  }

  // Password: at least 8 characters, one uppercase,
  // one number, and one special character.
  const passwordRegex =
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

  if (typeof password !== "string" || !passwordRegex.test(password)) {
    errors.push(
      "Password must be at least 8 characters and contain a lowercase letter, an uppercase letter, a number, and a special character (@$!%*?&).",
    );
  }
  if (
    typeof password === "string" &&
    Buffer.byteLength(password, "utf8") > 72
  ) {
    errors.push("Password must not exceed 72 UTF-8 bytes.");
  }

  // Confirm password validation
  if (
    typeof confirmPassword !== "string" ||
    typeof password !== "string" ||
    password !== confirmPassword
  ) {
    errors.push("Passwords do not match.");
  }

  // US phone number: exactly 10 digits, with an optional
  // +1 or 1 country code and common formatting characters.
  const usPhoneRegex =
    /^(?:\+?1[\s.-]?)?(?:\([2-9]\d{2}\)|[2-9]\d{2})[\s.-]?[2-9]\d{2}[\s.-]?\d{4}$/;

  if (typeof phone !== "string" || !usPhoneRegex.test(phone.trim())) {
    errors.push(
      "Enter a valid US phone number with 10 digits, optionally including the +1 country code.",
    );
  }

  // Public registration can only create tenant or owner accounts.
  if (role !== undefined && !["tenant", "owner"].includes(role)) {
    errors.push("Role must be tenant or owner.");
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

module.exports = {
  validateRegistration,
};
