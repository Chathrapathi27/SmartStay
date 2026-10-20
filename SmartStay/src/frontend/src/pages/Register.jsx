import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { registerUser } from "../api/authAPI";
import { X } from "lucide-react";
import "./AuthPages.css";

function Register() {
  const navigate = useNavigate();
  const location = useLocation();

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    role: "tenant",
    agreeToTerms: false,
  });

  const [message, setMessage] = useState("");

  function handleClose() {
    if (location.key !== "default") {
      navigate(-1);
    } else {
      navigate("/");
    }
  }

  function handleChange(event) {
    const { name, value, checked, type } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));

    setMessage("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");

    if (formData.password !== formData.confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    if (!formData.agreeToTerms) {
      setMessage("Please accept the terms to continue.");
      return;
    }

    try {
      const response = await registerUser({
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        password: formData.password,
        confirmPassword: formData.confirmPassword,
        role: formData.role,
      });

      setMessage(
        response.message ||
          "Account created successfully. You can now sign in.",
      );
    } catch (error) {
      setMessage(error.message || "Registration failed. Please try again.");
    }
  }

  return (
    <main className="auth-page">
      <button
        type="button"
        className="auth-close-button"
        onClick={handleClose}
        aria-label="Close registration and return to previous page"
        title="Close"
      >
        <X size={22} strokeWidth={1.8} />
      </button>

      <section className="auth-visual" aria-label="SmartStay introduction">
        <Link to="/" className="auth-brand">
          <span className="auth-brand-mark" aria-hidden="true">
            S
          </span>
          <span>
            <span className="auth-brand-name">SmartStay</span>
            <span className="auth-brand-tagline">
              Find your place. Feel at home.
            </span>
          </span>
        </Link>

        <div className="auth-visual-copy">
          <h2>Your next chapter starts here.</h2>
          <p>
            Join SmartStay to discover comfortable places, connect with property
            owners, and find a space that feels like home.
          </p>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-form-wrap">
          <div className="auth-mobile-brand">
            <span className="auth-mobile-brand-mark" aria-hidden="true">
              S
            </span>
            SmartStay
          </div>

          <h1 className="auth-heading">Create Account</h1>
          <p className="auth-subheading">
            Join SmartStay and find your place to feel at home.
          </p>

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="auth-role-options">
              <label className="auth-role-option">
                <input
                  type="radio"
                  name="role"
                  value="tenant"
                  checked={formData.role === "tenant"}
                  onChange={handleChange}
                />
                <span>
                  <strong>Tenant</strong>
                  <small>Find your next home</small>
                </span>
              </label>

              <label className="auth-role-option">
                <input
                  type="radio"
                  name="role"
                  value="owner"
                  checked={formData.role === "owner"}
                  onChange={handleChange}
                />
                <span>
                  <strong>Property Owner</strong>
                  <small>Manage your property</small>
                </span>
              </label>
            </div>

            <div className="auth-field">
              <label htmlFor="register-firstName">First Name</label>
              <input
                className="auth-input"
                id="register-firstName"
                name="firstName"
                type="text"
                autoComplete="given-name"
                placeholder="Enter your first name"
                value={formData.firstName}
                onChange={handleChange}
                maxLength={120}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="register-lastName">Last Name</label>
              <input
                className="auth-input"
                id="register-lastName"
                name="lastName"
                type="text"
                autoComplete="family-name"
                placeholder="Enter your last name"
                value={formData.lastName}
                onChange={handleChange}
                maxLength={120}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="register-email">Email Address</label>
              <input
                className="auth-input"
                id="register-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={formData.email}
                onChange={handleChange}
                maxLength={255}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="register-phone">Phone Number</label>
              <input
                className="auth-input"
                id="register-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                placeholder="2145550123"
                value={formData.phone}
                onChange={handleChange}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="register-password">Password</label>
              <input
                className="auth-input"
                id="register-password"
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder="Create a strong password"
                value={formData.password}
                onChange={handleChange}
                required
              />
              <small className="auth-field-hint">
                Use at least 8 characters with uppercase, lowercase, a number,
                and a special character.
              </small>
            </div>

            <div className="auth-field">
              <label htmlFor="register-confirmPassword">Confirm Password</label>
              <input
                className="auth-input"
                id="register-confirmPassword"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                placeholder="Enter your password again"
                value={formData.confirmPassword}
                onChange={handleChange}
                required
              />
            </div>

            <label className="auth-check">
              <input
                type="checkbox"
                name="agreeToTerms"
                checked={formData.agreeToTerms}
                onChange={handleChange}
                required
              />
              <span>I agree to the Terms of Service and Privacy Policy.</span>
            </label>

            {message && (
              <p className="auth-error" role="alert">
                {message}
              </p>
            )}

            <button className="auth-primary-button" type="submit">
              Create Account
            </button>
          </form>

          <p className="auth-footer">
            Already have an account?{" "}
            <Link className="auth-link" to="/login">
              Sign in
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}

export default Register;
