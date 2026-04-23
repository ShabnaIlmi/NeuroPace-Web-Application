import { useState } from "react";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const { login, register } = useAuth();
  const [portal, setPortal] = useState("user");
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  function switchPortal(p) {
    setPortal(p);
    setMode("login");
    setError("");
    setForm({ name: "", email: "", password: "", device_id: "" });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "register") {
        if (!form.name.trim()) { setError("Name is required"); setLoading(false); return; }
        await register(form.name, form.email, form.password);
      } else {
        const data = await login(form.email, form.password);
        if (portal === "admin" && data?.role !== "admin") {
          setError("Access denied. Admin credentials required.");
          // log out the wrongly-logged-in user
          localStorage.removeItem("np-token");
          localStorage.removeItem("np-user");
          setLoading(false);
          return;
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-grid" />
      <div className="login-bg-orb" />
      <div className="login-card">
        <div className="login-brand">
          <span className="login-brand-icon">⬡</span>
          <span className="login-brand-name">NeuroPace</span>
        </div>
        <p className="login-subtitle">Emotion-Aware Health Monitoring</p>

        <div className="portal-tabs">
          <button className={`portal-tab${portal === "user" ? " active" : ""}`} onClick={() => switchPortal("user")}>
            👤 User
          </button>
          <button className={`portal-tab${portal === "admin" ? " active" : ""}`} onClick={() => switchPortal("admin")}>
            🛡 Admin
          </button>
        </div>

        {portal === "user" && (
          <div className="login-tabs">
            <button className={mode === "login" ? "tab active" : "tab"} onClick={() => { setMode("login"); setError(""); }}>
              Sign In
            </button>
            <button className={mode === "register" ? "tab active" : "tab"} onClick={() => { setMode("register"); setError(""); }}>
              Register
            </button>
          </div>
        )}

        {portal === "admin" && (
          <div className="admin-login-label">
            <span>🔒 Admin Sign In</span>
          </div>
        )}

        <form className="login-form" onSubmit={handleSubmit}>
          {portal === "user" && mode === "register" && (
            <>
              <div className="field">
                <label>Full Name</label>
                <input type="text" placeholder="Your name" value={form.name} onChange={set("name")} required />
              </div>
            </>
          )}

          <div className="field">
            <label>Email</label>
            <input type="email" placeholder="you@example.com" value={form.email} onChange={set("email")} required />
          </div>
          <div className="field">
            <label>Password</label>
            <input type="password" placeholder="••••••••" value={form.password} onChange={set("password")} required minLength={6} />
          </div>

          {portal === "user" && mode === "register" && (
            <p className="role-notice">🔒 New accounts are created as <strong>User</strong>. Contact your admin to change your role.</p>
          )}

          {error && <p className="login-error">{error}</p>}

          <button className="login-btn" type="submit" disabled={loading}>
            {loading ? "Please wait…" : mode === "register" ? "Create Account" : "Sign In"}
          </button>
        </form>

        {portal === "user" && (
          <p className="login-hint">
            {mode === "login" ? "No account? " : "Already registered? "}
            <button className="link-btn" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>
              {mode === "login" ? "Register" : "Sign In"}
            </button>
          </p>
        )}

        {portal === "admin" && (
          <p className="login-hint" style={{ textAlign: "center" }}>
            Admin accounts are managed by the system.
          </p>
        )}
      </div>
    </div>
  );
}
