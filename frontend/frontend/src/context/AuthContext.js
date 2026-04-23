import { createContext, useContext, useState } from "react";

const AuthContext = createContext();
const API = `${process.env.REACT_APP_API_URL}/api/auth`;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("np-user")); } catch { return null; }
  });

  async function fetchMe(token) {
    const res = await fetch(`${API}/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    return res.json();
  }

  async function login(email, password) {
    const res = await fetch(`${API}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    localStorage.setItem("np-token", data.token);
    // Always fetch fresh user from DynamoDB to get latest role
    const freshUser = await fetchMe(data.token);
    const userToStore = freshUser || data.user;
    localStorage.setItem("np-user", JSON.stringify(userToStore));
    setUser(userToStore);
    return userToStore;
  }

  async function register(name, email, password, device_id) {
    const res = await fetch(`${API}/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password, device_id: device_id || undefined }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    localStorage.setItem("np-token", data.token);
    const freshUser = await fetchMe(data.token);
    const userToStore = freshUser || data.user;
    localStorage.setItem("np-user", JSON.stringify(userToStore));
    setUser(userToStore);
  }

  async function updateProfile(name, newEmail, currentPassword, newPassword) {
    const token = getToken();
    const res = await fetch(`${API}/profile`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ name, newEmail: newEmail || undefined, currentPassword: currentPassword || undefined, newPassword: newPassword || undefined }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    // If email changed, backend returns a new token
    if (data.token) {
      localStorage.setItem("np-token", data.token);
    }
    const updated = { ...user, ...data.user };
    localStorage.setItem("np-user", JSON.stringify(updated));
    setUser(updated);
  }

  function logout() {
    localStorage.removeItem("np-token");
    localStorage.removeItem("np-user");
    setUser(null);
  }

  function getToken() {
    return localStorage.getItem("np-token");
  }

  return (
    <AuthContext.Provider value={{ user, login, register, logout, getToken, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
