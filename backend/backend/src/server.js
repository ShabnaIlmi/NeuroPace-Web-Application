require("dotenv").config();
const express = require("express");
const http = require("http");
const WebSocket = require("ws");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const { QueryCommand, ScanCommand, GetCommand, UpdateCommand } = require("@aws-sdk/lib-dynamodb");
const { router: authRouter, requireAuth } = require("./auth");
const db = require("./dynamodb");

const JWT_SECRET   = process.env.JWT_SECRET   || "neuropace-dev-secret";
const HEALTH_TABLE = process.env.HEALTH_TABLE  || "NeuroPace-Health-Table";
const USERS_TABLE  = process.env.USERS_TABLE   || "NeuroPace_Users";

const app = express();
app.use(cors({ origin: "*" }));
app.use(express.json());
app.use("/api/auth", authRouter);

const server = http.createServer(app);
const wss = new WebSocket.Server({ server, path: "/ws" });

// ── Helpers ───────────────────────────────────────────────────────────────────
async function getUserDeviceId(email) {
  const result = await db.send(new GetCommand({ TableName: USERS_TABLE, Key: { email } }));
  return result.Item?.device_id || null;
}

// Convert to match DynamoDB stored format "2026-04-18 22:36:57" (local time, no timezone)
function toDbTimestamp(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

async function fetchHealthItems(device_id, since, limit = 500) {
  try {
    const result = await db.send(new QueryCommand({
      TableName: HEALTH_TABLE,
      KeyConditionExpression: "device_id = :did AND #ts >= :since",
      ExpressionAttributeNames: { "#ts": "timestamp" },
      ExpressionAttributeValues: { ":did": device_id, ":since": since },
      ScanIndexForward: false,
      Limit: limit,
    }));
    return result.Items || [];
  } catch {
    const result = await db.send(new ScanCommand({
      TableName: HEALTH_TABLE,
      FilterExpression: "device_id = :did AND #ts >= :since",
      ExpressionAttributeNames: { "#ts": "timestamp" },
      ExpressionAttributeValues: { ":did": device_id, ":since": since },
    }));
    return result.Items || [];
  }
}

// ── Live sensor buffer ────────────────────────────────────────────────────────
let liveBuffer = [];
let latestLivePrediction = null;

function broadcast(data) {
  const msg = JSON.stringify(data);
  wss.clients.forEach((c) => { if (c.readyState === WebSocket.OPEN) c.send(msg); });
}

// ── POST /api/ingest - handles real ESP32 format from Raspberry Pi ────────────
// Real format: { deviceId, hr, gsr, activity: {ax, ay, az}, timestamp }
app.post("/api/ingest", (req, res) => {
  if (req.headers["x-api-key"] !== (process.env.INGEST_API_KEY || "neuropace-edge-key"))
    return res.status(401).json({ error: "Unauthorised" });

  const record = req.body;
  const deviceId = record.deviceId || record.device_id;
  if (!deviceId) return res.status(400).json({ error: "Invalid payload" });

  const hr = Number(record.hr ?? 0);
  const gsr = Number(record.gsr ?? 0);

  const ax = Number(record.activity?.ax ?? record.ax ?? 0);
  const ay = Number(record.activity?.ay ?? record.ay ?? 0);
  const az = Number(record.activity?.az ?? record.az ?? 0);

  const sensorRecord = {
    device_id: deviceId,
    timestamp: new Date().toISOString(),
    hr,
    gsr,
    ax,
    ay,
    az,
    acc_mag: parseFloat(Math.sqrt(ax ** 2 + ay ** 2 + az ** 2).toFixed(3)),  };

  liveBuffer.push(sensorRecord);
  if (liveBuffer.length > 300) liveBuffer.shift();
  broadcast({ type: "sensor", data: sensorRecord });

  console.log(
    `[ingest]${sensorRecord.device_id} 
    hr=${sensorRecord.hr} 
    gsr=${sensorRecord.gsr} 
    ax=${sensorRecord.ax} 
    ay=${sensorRecord.ay} 
    az=${sensorRecord.az}`
  );


    res.json({ ok: true });
});

// Maps TFLite model output labels → frontend canonical labels
const EMOTION_NORMALIZE = {
  stressed:   "stress",
  stress:     "stress",
  amused:     "amusement",
  amusement:  "amusement",
  meditative: "meditation",
  meditation: "meditation",
  baseline:   "baseline",
};

app.post("/api/prediction-ingest", (req, res) => {
  if (req.headers["x-api-key"] !== (process.env.INGEST_API_KEY || "neuropace-edge-key")) {
    return res.status(401).json({ error: "Unauthorised" });
  }

  const record = req.body;
  const deviceId = record.device_id || record.deviceId;

  if (!deviceId) {
    return res.status(400).json({ error: "Invalid payload" });
  }

  const rawEmotion = (record.emotion || "").toLowerCase();
  const emotion = EMOTION_NORMALIZE[rawEmotion] || rawEmotion;

  latestLivePrediction = {
    ...record,
    device_id: deviceId,
    emotion,
    timestamp: record.timestamp || new Date().toISOString(),
  };

  broadcast({ type: "prediction", data: latestLivePrediction });

  console.log(
    `[prediction-ingest] ${latestLivePrediction.device_id} emotion=${latestLivePrediction.emotion} confidence=${latestLivePrediction.confidence}`
  );

  return res.status(200).json({
    ok: true,
    prediction: latestLivePrediction,
  });
});

// ── GET /api/latest-prediction - latest prediction from Pi / DynamoDB ──────────────
app.get("/api/latest-prediction", requireAuth, async (req, res) => {
  try {
    const device_id = await getUserDeviceId(req.user.email);
    if (!device_id) {
      return res.status(400).json({ error: "No device linked" });
    }

    // 1. first check live prediction from Pi
    if (latestLivePrediction && latestLivePrediction.device_id === device_id) {
      console.log(
      `[ingest]${device_id}
      emotion=${latestLivePrediction.emotion}
      confidence=${latestLivePrediction.confidence}
      timestamp=${latestLivePrediction.timestamp}

      `
  );
      return res.json({ prediction: latestLivePrediction, source: "pi" });

    }

    // 2. otherwise fallback to DynamoDB
    const result = await db.send(new QueryCommand({
      TableName: HEALTH_TABLE,
      KeyConditionExpression: "device_id = :did",
      ExpressionAttributeValues: { ":did": device_id },
      ScanIndexForward: false,
      Limit: 1,
    }));

    return res.json({
      prediction: result.Items?.[0] || null,
      source: "dynamodb",
    });

  } catch (err) {
    console.error("Latest prediction error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ── WebSocket - JWT protected ─────────────────────────────────────────────────
wss.on("connection", (ws, req) => {
  const params = new URLSearchParams(req.url.replace("/ws?", ""));
  try {
    jwt.verify(params.get("token") || "", JWT_SECRET);
  } catch {
    ws.close(4001, "Unauthorised");
    return;
  }
  console.log("Dashboard client connected");
  ws.send(JSON.stringify({ type: "history", data: liveBuffer.slice(-60) }));
  ws.on("close", () => console.log("Client disconnected"));
});

// ── GET /api/dynamodb/history ─────────────────────────────────────────────────
app.get("/api/dynamodb/history", requireAuth, async (req, res) => {
  const { hours = 24 } = req.query;
  const since = toDbTimestamp(new Date(Date.now() - Number(hours) * 60 * 60 * 1000));
  console.log(`[history] hours=${hours} since=${since}`);
  try {
    const device_id = await getUserDeviceId(req.user.email);
    if (!device_id) return res.status(400).json({ error: "No device linked to your account." });
    const items = await fetchHealthItems(device_id, since, 500);
    items.sort((a, b) => (a.timestamp > b.timestamp ? 1 : -1));
    console.log(`[history] returned ${items.length} items`);
    res.json({ items, device_id });
  } catch (err) {
    console.error("History error:", err);
    res.status(500).json({ error: "Failed to fetch from DynamoDB: " + err.message });
  }
});

// ── GET /api/dynamodb/summary ─────────────────────────────────────────────────
app.get("/api/dynamodb/summary", requireAuth, async (req, res) => {
  const { hours = 168 } = req.query;
  const since = toDbTimestamp(new Date(Date.now() - Number(hours) * 60 * 60 * 1000));
  console.log(`[summary] hours=${hours} since=${since}`);
  try {
    const device_id = await getUserDeviceId(req.user.email);
    if (!device_id) return res.status(400).json({ error: "No device linked to your account." });
    const items = await fetchHealthItems(device_id, since, 1000);
    const total = items.length || 1;
    const emotionCounts = items.reduce((a, r) => { a[r.emotion] = (a[r.emotion] || 0) + 1; return a; }, {});
    const avg = (key) => items.length ? parseFloat((items.reduce((s, r) => s + (parseFloat(r[key]) || 0), 0) / items.length).toFixed(2)) : 0;
    const stressCount = emotionCounts["stress"] || 0;
    console.log(`[summary] returned ${items.length} items`);
    res.json({
      total_readings: items.length,
      period_hours: Number(hours),
      device_id,
      emotion_distribution: emotionCounts,
      burnout_risk: stressCount / total > 0.6 ? "High" : stressCount / total > 0.3 ? "Moderate" : "Low",
      averages: {
        hr_mean: avg("hr_mean"), eda_mean: avg("eda_mean"),
        acc_mag_mean: avg("acc_mag_mean"),
        confidence: avg("confidence"),
      },
    });
  } catch (err) {
    console.error("Summary error:", err);
    res.status(500).json({ error: "Failed to fetch summary: " + err.message });
  }
});

// ── Admin routes ──────────────────────────────────────────────────────────────
app.get("/api/admin/users", requireAuth, async (req, res) => {
  if (req.user.role !== "admin") return res.status(403).json({ error: "Forbidden" });
  try {
    const result = await db.send(new ScanCommand({ TableName: USERS_TABLE }));
    const users = (result.Items || []).map(({ email, name, role, device_id, createdAt }) => ({ email, name, role, device_id: device_id || null, createdAt }));
    res.json({ users });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.patch("/api/admin/users/device", requireAuth, async (req, res) => {
  if (req.user.role !== "admin") return res.status(403).json({ error: "Forbidden" });
  const { email, device_id } = req.body;
  if (!email || !device_id) return res.status(400).json({ error: "email and device_id are required" });
  try {
    await db.send(new UpdateCommand({ TableName: USERS_TABLE, Key: { email }, UpdateExpression: "SET device_id = :did", ExpressionAttributeValues: { ":did": device_id } }));
    res.json({ message: "Device assigned", email, device_id });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.patch("/api/admin/users/role", requireAuth, async (req, res) => {
  if (req.user.role !== "admin") return res.status(403).json({ error: "Forbidden" });
  const { email, role } = req.body;
  if (!["user", "researcher", "admin"].includes(role)) return res.status(400).json({ error: "Invalid role" });
  try {
    await db.send(new UpdateCommand({ TableName: USERS_TABLE, Key: { email }, UpdateExpression: "SET #r = :role", ExpressionAttributeNames: { "#r": "role" }, ExpressionAttributeValues: { ":role": role } }));
    res.json({ message: "Role updated", email, role });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get("/api/dynamodb/debug", requireAuth, async (req, res) => {
  try {
    const result = await db.send(new ScanCommand({ TableName: HEALTH_TABLE, Limit: 5 }));
    res.json({
      count: result.Count,
      currentTime: new Date().toISOString(),
      currentDbFormat: toDbTimestamp(new Date()),
      sampleItems: (result.Items || []).map((i) => ({ device_id: i.device_id, timestamp: i.timestamp, emotion: i.emotion })),
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get("/api/status", requireAuth, (req, res) => {
  res.json({ esp32_connected: liveBuffer.length > 0, rpi_connected: true, last_sensor: liveBuffer[liveBuffer.length - 1] || null });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => console.log(`NeuroPace backend → http://localhost:${PORT}`));
