require("dotenv").config();
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { PutCommand, GetCommand, QueryCommand, UpdateCommand, DeleteCommand } = require("@aws-sdk/lib-dynamodb");
const db = require("./dynamodb");

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || "neuropace-dev-secret";
const USERS_TABLE = process.env.USERS_TABLE || "NeuroPace_Users";

// POST /api/auth/register
router.post("/register", async (req, res) => {
  const { name, email, password, role = "user", device_id } = req.body;
  if (!name || !email || !password)
    return res.status(400).json({ error: "name, email and password are required" });

  try {
    // Check if email already exists
    const existing = await db.send(new GetCommand({
      TableName: USERS_TABLE,
      Key: { email },
    }));
    if (existing.Item)
      return res.status(409).json({ error: "Email already registered" });

    const hash = await bcrypt.hash(password, 10);
    const user = {
      email,
      id: `usr_${Date.now()}`,
      name,
      role,
      device_id: "ESP32_01",
      password: hash,
      createdAt: new Date().toISOString(),
    };

    await db.send(new PutCommand({ TableName: USERS_TABLE, Item: user }));

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: "8h" });
    res.status(201).json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ error: "Registration failed. Check AWS configuration." });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ error: "email and password are required" });

  try {
    const result = await db.send(new GetCommand({
      TableName: USERS_TABLE,
      Key: { email },
    }));
    const user = result.Item;
    if (!user) return res.status(401).json({ error: "Invalid credentials" });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: "Invalid credentials" });

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: "8h" });
    res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Login failed. Check AWS configuration." });
  }
});

// GET /api/auth/me
router.get("/me", requireAuth, async (req, res) => {
  try {
    const result = await db.send(new GetCommand({
      TableName: USERS_TABLE,
      Key: { email: req.user.email },
    }));
    if (!result.Item) return res.status(404).json({ error: "User not found" });
    const { id, name, email, role, device_id, createdAt } = result.Item;
    res.json({ id, name, email, role, device_id: device_id || null, createdAt });
  } catch (err) {
    console.error("Me error:", err);
    res.status(500).json({ error: "Failed to fetch user" });
  }
});

// PATCH /api/auth/profile - update name, email, password
router.patch("/profile", requireAuth, async (req, res) => {
  const { name, newEmail, currentPassword, newPassword } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: "name is required" });

  try {
    const result = await db.send(new GetCommand({
      TableName: USERS_TABLE,
      Key: { email: req.user.email },
    }));
    if (!result.Item) return res.status(404).json({ error: "User not found" });
    const user = result.Item;

    // If changing password, verify current password first
    if (newPassword) {
      if (!currentPassword) return res.status(400).json({ error: "Current password is required to set a new password" });
      const valid = await bcrypt.compare(currentPassword, user.password);
      if (!valid) return res.status(401).json({ error: "Current password is incorrect" });
    }

    // If changing email, check new email not already taken
    if (newEmail && newEmail !== req.user.email) {
      const existing = await db.send(new GetCommand({ TableName: USERS_TABLE, Key: { email: newEmail } }));
      if (existing.Item) return res.status(409).json({ error: "Email already in use" });

      // Create new item with new email, delete old one
      const newHash = newPassword ? await bcrypt.hash(newPassword, 10) : user.password;
      const updatedUser = { ...user, email: newEmail, name: name.trim(), password: newHash };
      await db.send(new PutCommand({ TableName: USERS_TABLE, Item: updatedUser }));
      await db.send(new DeleteCommand({
        TableName: USERS_TABLE,
        Key: { email: req.user.email },
      }));
      const token = jwt.sign({ id: user.id, email: newEmail, role: user.role }, JWT_SECRET, { expiresIn: "8h" });
      return res.json({ message: "Profile updated", token, user: { id: user.id, name: name.trim(), email: newEmail, role: user.role, device_id: user.device_id } });
    }

    // Name and/or password update only
    const newHash = newPassword ? await bcrypt.hash(newPassword, 10) : null;
    let updateExpr = "SET #n = :name";
    const exprNames = { "#n": "name" };
    const exprValues = { ":name": name.trim() };
    if (newHash) {
      updateExpr += ", #pw = :pw";
      exprNames["#pw"] = "password";
      exprValues[":pw"] = newHash;
    }
    await db.send(new UpdateCommand({
      TableName: USERS_TABLE,
      Key: { email: req.user.email },
      UpdateExpression: updateExpr,
      ExpressionAttributeNames: exprNames,
      ExpressionAttributeValues: exprValues,
    }));
    res.json({ message: "Profile updated", user: { id: user.id, name: name.trim(), email: req.user.email, role: user.role, device_id: user.device_id } });
  } catch (err) {
    console.error("Profile update error:", err);
    res.status(500).json({ error: "Failed to update profile" });
  }
});

// PATCH /api/auth/device - update linked device_id
router.patch("/device", requireAuth, async (req, res) => {
  const { device_id } = req.body;
  if (!device_id) return res.status(400).json({ error: "device_id is required" });
  try {
    await db.send(new UpdateCommand({
      TableName: USERS_TABLE,
      Key: { email: req.user.email },
      UpdateExpression: "SET device_id = :did",
      ExpressionAttributeValues: { ":did": device_id },
    }));
    res.json({ message: "Device linked successfully", device_id });
  } catch (err) {
    console.error("Device update error:", err);
    res.status(500).json({ error: "Failed to update device" });
  }
});

function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorised" });
  try {
    req.user = jwt.verify(header.slice(7), JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Token invalid or expired" });
  }
}

module.exports = { router, requireAuth };
