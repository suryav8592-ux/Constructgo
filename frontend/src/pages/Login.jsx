import { useState } from "react";
import { getProfile, loginCustomer } from "../services/api";

function Login({ role = "CUSTOMER", onSuccess, onRegister }) {
  const [selectedRole, setSelectedRole] = useState(role);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    username: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function handleChange(e) {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await loginCustomer({ username: form.username.trim(), password: form.password });
      const profile = await getProfile();

      // If the account is an administrator / superuser, always grant access and route to admin dashboard
      if (profile.is_superuser) {
        onSuccess(profile);
        return;
      }

      if (selectedRole === "ADMIN") {
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        throw new Error("This account does not have administrator access.");
      }

      if (profile.role !== selectedRole) {
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        if (selectedRole === "OWNER") {
          throw new Error("This is a customer account. Please switch to the Customer tab to sign in.");
        }
        throw new Error("This is a vehicle-owner account. Please switch to the Vehicle Owner tab to sign in.");
      }

      onSuccess(profile);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page-wrapper">
      <div className="auth-card-single">
        <header className="auth-card-header">
          <div className="auth-brand-logo">
            <span className="auth-brand-icon">🏗️</span>
            <span className="auth-brand-title">Construct<span className="brand-gold">Go</span></span>
          </div>
          <span className="auth-role-pill">
            {selectedRole === "OWNER"
              ? "Vehicle Owner Portal"
              : selectedRole === "ADMIN"
              ? "Administrator Console"
              : "Customer Access"}
          </span>
          <h1 className="auth-main-title">Sign in to your account</h1>
          <p className="auth-sub-desc">
            {selectedRole === "OWNER"
              ? "Manage your vehicle listings, job requests, and earnings."
              : selectedRole === "ADMIN"
              ? "Platform administration, approvals, and vehicle governance."
              : "Browse machinery, request equipment, and track bookings."}
          </p>
        </header>

        {/* Role Selector Tabs */}
        <div className="auth-role-tabs" role="tablist" aria-label="Select Account Role">
          <button
            type="button"
            className={`auth-role-tab ${selectedRole === "CUSTOMER" ? "is-active" : ""}`}
            onClick={() => setSelectedRole("CUSTOMER")}
            role="tab"
            aria-selected={selectedRole === "CUSTOMER"}
          >
            <span className="role-icon">👤</span>
            <span className="role-text">Customer</span>
          </button>
          <button
            type="button"
            className={`auth-role-tab ${selectedRole === "OWNER" ? "is-active" : ""}`}
            onClick={() => setSelectedRole("OWNER")}
            role="tab"
            aria-selected={selectedRole === "OWNER"}
          >
            <span className="role-icon">🚜</span>
            <span className="role-text">Vehicle Owner</span>
          </button>
          <button
            type="button"
            className={`auth-role-tab ${selectedRole === "ADMIN" ? "is-active" : ""}`}
            onClick={() => setSelectedRole("ADMIN")}
            role="tab"
            aria-selected={selectedRole === "ADMIN"}
          >
            <span className="role-icon">🛡️</span>
            <span className="role-text">Admin</span>
          </button>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="auth-input-group">
            <label htmlFor="login-username">Username</label>
            <div className="auth-input-wrapper">
              <span className="auth-input-icon" aria-hidden="true">👤</span>
              <input
                id="login-username"
                name="username"
                placeholder="Enter your username"
                value={form.username}
                onChange={handleChange}
                autoComplete="username"
                required
              />
            </div>
          </div>

          <div className="auth-input-group">
            <label htmlFor="login-password">Password</label>
            <div className="auth-input-wrapper">
              <span className="auth-input-icon" aria-hidden="true">🔒</span>
              <input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={form.password}
                onChange={handleChange}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "🙈" : "👁️"}
              </button>
            </div>
          </div>

          {error && (
            <div className="auth-error-banner" role="alert">
              <span className="error-icon">⚠️</span>
              <span>{error}</span>
            </div>
          )}

          <button className="auth-submit-btn" type="submit" disabled={submitting}>
            {submitting ? (
              <span className="btn-loading-state">
                <span className="btn-spinner"></span>
                <span>Signing in…</span>
              </span>
            ) : (
              <span>Sign In →</span>
            )}
          </button>
        </form>

        {selectedRole === "ADMIN" && (
          <p className="auth-hint-text">
            Protected administrator access. Authorized platform personnel only.
          </p>
        )}

        {selectedRole !== "ADMIN" && (
          <div className="auth-footer-prompt">
            <span>Don't have an account?</span>
            <button
              type="button"
              className="auth-link-action"
              onClick={() => onRegister(selectedRole)}
            >
              Register here
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default Login;
