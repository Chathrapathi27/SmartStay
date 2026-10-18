import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { loginUser } from "../api/authAPI";
import { useAuth } from "../context/AuthContext";
import "./AuthPages.css";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [message, setMessage] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  function handleClose() {
    if (location.key !== "default") {
      navigate(-1);
    } else {
      navigate("/");
    }
  }

  
  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");

    try {
      const response = await loginUser({
        email: email.trim(),
        password,
      });

      
      const { token, user } = response.data;

      console.log("Login response:", response);
      console.log("Token received:", Boolean(token));
      console.log("User received:", Boolean(user));

      login(token, user);

      console.log("Session saved. Navigating to dashboard.");

      navigate("/dashboard", { replace: true });

    } catch (error) {
      setMessage(error.message || "Login failed. Please try again.");
    }
  }


  return (
    <main className="auth-page">
      <button
        type="button"
        className="auth-close-button"
        onClick={handleClose}
        aria-label="Close login and return to previous page"
        title="Close"
      >
        <X size={22} strokeWidth={1.8} />
      </button>
      <section className="auth-visual" aria-label="SmartStay introduction">
        <Link to="/login" className="auth-brand">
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
          <h2>Find a place that feels like home.</h2>
          <p>
            Discover comfortable spaces, explore new neighborhoods, and make
            your next stay feel effortless.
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

          <h1 className="auth-heading">Welcome Back</h1>
          <p className="auth-subheading">
            Sign in to continue to your SmartStay account.
          </p>

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="auth-field">
              <label htmlFor="login-email">Email Address</label>
              <input
                className="auth-input"
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="login-password">Password</label>
              <input
                className="auth-input"
                id="login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>

            <div className="auth-options">
              <label className="auth-check">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(event) => setRememberMe(event.target.checked)}
                />
                <span>Remember me</span>
              </label>
            </div>

            {message && (
              <p className="auth-success" role="status">
                {message}
              </p>
            )}

            <button className="auth-primary-button" type="submit">
              Sign In
            </button>
          </form>

          <p className="auth-footer">
            Don't have an account?{" "}
            <Link className="auth-link" to="/register">
              Create an account
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}

export default Login;
