import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";

const BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:4000";

export default function AdminPanel() {
  const { getToken } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState(null); // email being updated

  useEffect(() => {
    fetchUsers();
  }, []);

  async function fetchUsers() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${BASE_URL}/api/admin/users`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setUsers(data.users);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function updateDevice(email, device_id) {
    setUpdating(email);
    try {
      const res = await fetch(`${BASE_URL}/api/admin/users/device`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ email, device_id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setUsers((prev) => prev.map((u) => u.email === email ? { ...u, device_id } : u));
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdating(null);
    }
  }

  async function updateRole(email, role) {
    setUpdating(email);
    try {
      const res = await fetch(`${BASE_URL}/api/admin/users/role`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ email, role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setUsers((prev) => prev.map((u) => u.email === email ? { ...u, role } : u));
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdating(null);
    }
  }

  return (
    <div className="admin-panel">
      <div className="admin-header">
        <h2 className="admin-title">User Management</h2>
        <button className="refresh-btn" onClick={fetchUsers} disabled={loading}>↻ Refresh</button>
      </div>

      <div className="admin-notice">
        🔒 Health and sensor data is private to each user and is not accessible from the admin panel.
      </div>

      {error && <div className="past-error">⚠ {error}</div>}

      {loading ? (
        <div className="skeleton" style={{ height: 200 }} />
      ) : (
        <div className="card">
          <p className="card-label">{users.length} Registered Users</p>
          <div className="pred-table-wrap">
            <table className="pred-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Device ID</th>
                  <th>Role</th>
                  <th>Registered</th>
                  <th>Change Role</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.email}>
                    <td style={{ fontWeight: 600 }}>{u.name}</td>
                    <td className="td-time">{u.email}</td>
                    <td>
                      <input
                        className="device-input"
                        defaultValue={u.device_id || ""}
                        placeholder="assign device id"
                        disabled={updating === u.email}
                        onBlur={(e) => {
                          const val = e.target.value.trim();
                          if (val && val !== u.device_id) updateDevice(u.email, val);
                        }}
                      />
                    </td>
                    <td>
                      <span className={`role-badge ${u.role}`}>{u.role}</span>
                    </td>
                    <td className="td-time">{u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "-"}</td>
                    <td>
                      <select
                        className="role-select"
                        value={u.role}
                        disabled={updating === u.email}
                        onChange={(e) => updateRole(u.email, e.target.value)}
                      >
                        <option value="user">user</option>
                        <option value="researcher">researcher</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
