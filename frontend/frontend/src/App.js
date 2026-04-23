import { useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import useLiveData from "./hooks/useLiveData";
import useLatestPrediction from "./hooks/useLatestPrediction";
import StatusBar from "./components/StatusBar";
import EmotionCard from "./components/EmotionCard";
import MetricCard from "./components/MetricCard";
import SensorChart from "./components/SensorChart";
import AccelerometerCard from "./components/AccelerometerCard";
import PastActivity from "./components/PastActivity";
import AdminPanel from "./components/AdminPanel";
import MusicPlayer from "./components/MusicPlayer";
import LoginPage from "./components/LoginPage";
import "./index.css";

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppInner />
      </AuthProvider>
    </ThemeProvider>
  );
}

function AppInner() {
  const { user, getToken } = useAuth();
  if (!user) return <LoginPage />;
  if (user.role === "admin") return <AdminLayout />;
  return <UserDashboard token={getToken()} />;
}

function AdminLayout() {
  return (
    <div className="app">
      <StatusBar connected={false} />
      <main className="dashboard"><AdminPanel /></main>
    </div>
  );
}

function UserDashboard({ token }) {
  // Live ESP32 sensor data + real-time prediction via WebSocket
  const { records, connected, wsPrediction } = useLiveData(token);

  // Polled prediction as fallback (used until first WS prediction arrives)
  const { prediction: polledPrediction, lastUpdated, refetch } = useLatestPrediction(token);

  // WebSocket prediction is real-time; polled is the fallback on first load
  const prediction = wsPrediction ?? polledPrediction;

  const [tab, setTab] = useState("live");
  const latest = records[records.length - 1];

  return (
    <div className="app">
      <StatusBar connected={connected} />

      <div className="tab-bar">
        <button className={`nav-tab${tab === "live" ? " active" : ""}`} onClick={() => setTab("live")}>
          <span className={`live-dot${connected ? " on" : ""}`} /> Live Stream
        </button>
        <button className={`nav-tab${tab === "past" ? " active" : ""}`} onClick={() => setTab("past")}>
          📊 Past Activity
        </button>
      </div>

      <main className="dashboard">
        {tab === "live" && (
          <>
            {/* Live ESP32 sensor metrics */}
            <section className="metrics-row">
              <MetricCard label="Heart Rate" value={latest?.hr} unit="BPM" icon="♥" color="#ef4444" />
              <MetricCard label="GSR" value={latest?.gsr} unit="μS" icon="⚡" color="#a855f7" />
              <MetricCard label="Acc Mag" value={latest?.acc_mag} unit="g" icon="🏃" color="#22c55e" />
              <MetricCard label="Acc X" value={latest?.ax} unit="g" icon="📶" color="#3b82f6" />
              <MetricCard label="Acc Y" value={latest?.ay} unit="g" icon="📶" color="#ad3d7b" />
              <MetricCard label="Acc Z" value={latest?.az} unit="g" icon="📶" color="#3c2e1d" />
            </section>

            <section className="main-grid">
              <div className="charts-col">
                {/* Live ESP32 sensor charts */}
                <SensorChart data={records} dataKey="hr" name="Heart Rate" color="#ef4444" unit="BPM" domain={[40, 120]} />
                <SensorChart data={records} dataKey="gsr" name="GSR" color="#a855f7" unit="μS" domain={[0, 5]} />
                <SensorChart data={records} dataKey="acc_mag" name="Accelerometer Magnitude" color="#22c55e" unit="g" />
                <SensorChart data={records} dataKey="ax" name="Accelerometer X" color="#3b82f6" unit="g" />
                <SensorChart data={records} dataKey="ay" name="Accelerometer Y" color="#ad3d7b" unit="g" />
                <SensorChart data={records} dataKey="az" name="Accelerometer Z" color="#3c2e1d" unit="g" />
                <AccelerometerCard data={records} />
              </div>
              <div className="side-col">
                {/* Latest prediction from Pi */}
                <EmotionCard prediction={prediction} lastUpdated={lastUpdated} onRefresh={refetch} />
                {/* Music auto-plays based on Pi prediction */}
                <MusicPlayer emotion={wsPrediction?.emotion} />
              </div>
            </section>
          </>
        )}

        {tab === "past" && <PastActivity />}
      </main>
    </div>
  );
}