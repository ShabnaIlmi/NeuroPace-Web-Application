import { useState } from "react";
import ThemeToggle from "./ThemeToggle";
import { useAuth } from "../context/AuthContext";

export default function StatusBar({ connected }) {
  const { user, logout, updateProfile } = useAuth();
  const [showProfile, setShowProfile] = useState(false);

  return (
    <>
      <div className="status-bar">
        <div className="brand">
          <span className="brand-icon">⬡</span>
          <span className="brand-name">NeuroPace</span>
          <span className="brand-sub">
            {user?.role === "admin" ? "Admin Panel" : "Live Tracker"}
          </span>
        </div>

        {user?.role !== "admin" && (
          <div className="status-devices">
            <div className={`device-badge ${connected ? "online" : "offline"}`}>
              <span className="dot" /> ESP32 Wristband
            </div>
            <div className={`device-badge ${connected ? "online" : "offline"}`}>
              <span className="dot" /> Raspberry Pi Zero W
            </div>
            <div className={`device-badge ${connected ? "online" : "offline"}`}>
              <span className="dot" /> AWS IoT Core
            </div>
          </div>
        )}

        <div className="status-right">
          <ThemeToggle />
          <div className="user-menu">
            <button className="user-avatar-btn" onClick={() => setShowProfile(true)} title="Edit profile">
              {user?.name?.[0]?.toUpperCase() ?? "U"}
            </button>
            <div className="user-info">
              <span className="user-name">{user?.name}</span>
              <span className="user-role">{user?.role}</span>
            </div>
            <button className="logout-btn" onClick={logout} title="Sign out">⏻</button>
          </div>
        </div>
      </div>

      {showProfile && (
        <ProfileModal onClose={() => setShowProfile(false)} />
      )}
    </>
  );
}

function ProfileModal({ onClose }) {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [newEmail, setNewEmail] = useState(user?.email || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleSave(e) {
    e.preventDefault();
    if (!name.trim()) { setError("Name cannot be empty"); return; }
    if (newPassword && newPassword !== confirmPassword) { setError("New passwords do not match"); return; }
    if (newPassword && newPassword.length < 6) { setError("Password must be at least 6 characters"); return; }
    if (newPassword && !currentPassword) { setError("Enter your current password to set a new one"); return; }
    setLoading(true);
    setError("");
    try {
      await updateProfile(
        name.trim(),
        newEmail !== user?.email ? newEmail : undefined,
        currentPassword || undefined,
        newPassword || undefined,
      );
      setSuccess(true);
      setTimeout(onClose, 1200);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">Edit Profile</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <form onSubmit={handleSave} className="login-form">
          <div className="field">
            <label>Full Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="field">
            <label>Email</label>
            <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required />
          </div>
          <div className="field">
            <label>Role</label>
            <input type="text" value={user?.role} readOnly style={{ opacity: 0.5, cursor: "not-allowed", textTransform: "capitalize" }} />
            <span className="field-hint">Managed by admin.</span>
          </div>
          <div className="field">
            <label>Device ID</label>
            <input type="text" value={user?.device_id || "Not linked"} readOnly style={{ opacity: 0.5, cursor: "not-allowed" }} />
            <span className="field-hint">Assigned by admin.</span>
          </div>

          <div className="profile-divider">Change Password <span>(optional)</span></div>

          <div className="field">
            <label>Current Password</label>
            <input type="password" placeholder="Required to change password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
          </div>
          <div className="field">
            <label>New Password</label>
            <input type="password" placeholder="Min 6 characters" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          </div>
          <div className="field">
            <label>Confirm New Password</label>
            <input type="password" placeholder="Repeat new password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
          </div>

          {error && <p className="login-error">{error}</p>}
          {success && <p className="login-success">✓ Profile updated!</p>}

          <button className="login-btn" type="submit" disabled={loading}>
            {loading ? "Saving…" : "Save Changes"}
          </button>
        </form>
      </div>
    </div>
  );
}
