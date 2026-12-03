import { useState } from "react";
import { getProfile, loginCustomer, registerCustomer } from "../services/api";

function Register({ role = "CUSTOMER", onSuccess, onLogin }) {
  const [selectedRole, setSelectedRole] = useState(role);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    username: "",
    email: "",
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
      await registerCustomer({
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password,
        role: selectedRole,
      });

      await loginCustomer({
        username: form.username.trim(),
        password: form.password,
      });

      const profile = await getProfile();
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
            {selectedRole === "OWNER" ? "Vehicle Owner Registration" : "Customer Registration"}
          </span>
          <h1 className="auth-main-title">
            {selectedRole === "OWNER" ? "Register your vehicle business" : "Create your customer account"}
          </h1>
          <p className="auth-sub-desc">
            {selectedRole === "OWNER"
              ? "List machinery, receive job requests, and grow your rental earnings."
              : "Rent reliable construction equipment on demand with GPS site matching."}
          </p>
        </header>

        {/* Role Selector Tabs */}
        <div className="auth-role-tabs" role="tablist" aria-label="Select Registration Role">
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
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="auth-input-group">
            <label htmlFor="register-username">Username</label>
            <div className="auth-input-wrapper">
              <span className="auth-input-icon" aria-hidden="true">👤</span>
              <input
                id="register-username"
                name="username"
                placeholder="Choose a username"
                value={form.username}
                onChange={handleChange}
                autoComplete="username"
                required
              />
            </div>
          </div>

          <div className="auth-input-group">
            <label htmlFor="register-email">Email Address</label>
            <div className="auth-input-wrapper">
              <span className="auth-input-icon" aria-hidden="true">✉️</span>
              <input
                id="register-email"
                name="email"
                type="email"
                placeholder="name@example.com"
                value={form.email}
                onChange={handleChange}
                autoComplete="email"
                required
              />
            </div>
          </div>

          <div className="auth-input-group">
            <div className="auth-input-label-row">
              <label htmlFor="register-password">Password</label>
              <span className="password-hint">Min 8 characters</span>
            </div>
            <div className="auth-input-wrapper">
              <span className="auth-input-icon" aria-hidden="true">🔒</span>
              <input
                id="register-password"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="Create a strong password"
                value={form.password}
                onChange={handleChange}
                minLength={8}
                autoComplete="new-password"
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
                <span>Creating account…</span>
              </span>
            ) : (
              <span>Create Account →</span>
            )}
          </button>
        </form>

        <div className="auth-footer-prompt">
          <span>Already have an account?</span>
          <button
            type="button"
            className="auth-link-action"
            onClick={() => onLogin(selectedRole)}
          >
            Sign In here
          </button>
        </div>
      </div>
    </div>
  );
}

export default Register;
