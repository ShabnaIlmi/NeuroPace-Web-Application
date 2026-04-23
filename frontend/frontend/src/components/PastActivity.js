import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../context/AuthContext";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

const HOURS_OPTIONS = [
  { label: "Last 1h",  value: 1   },
  { label: "Last 6h",  value: 6   },
  { label: "Last 24h", value: 24  },
  { label: "Last 7d",  value: 168 },
];

const EMOTION_COLOR = {
  baseline:   "#3b82f6",
  stress:     "#ef4444",
  stressed:   "#ef4444",
  amusement:  "#22c55e",
  meditation: "#a855f7",
};

const fmt = (ts) => {
  const d = new Date(ts);
  return isNaN(d) ? ts : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

function ChartCard({ title, data, dataKey, color, unit, domain }) {
  return (
    <div className="card chart-card">
      <p className="card-label">{title} · DynamoDB <span className="unit-badge">{unit}</span></p>
      <ResponsiveContainer width="100%" height={160}>
        <LineChart data={data} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--surface2)" />
          <XAxis dataKey="timestamp" tickFormatter={fmt} tick={{ fontSize: 10, fill: "var(--muted)" }} interval="preserveStartEnd" />
          <YAxis domain={domain || ["auto", "auto"]} tick={{ fontSize: 10, fill: "var(--muted)" }} />
          <Tooltip
            contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
            labelFormatter={fmt}
          />
          <Line type="monotone" dataKey={dataKey} stroke={color} dot={false} strokeWidth={2} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function PastActivity() {
  const { getToken } = useAuth();
  const [hours, setHours] = useState(1);
  const [items, setItems] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    const headers = { Authorization: `Bearer ${getToken()}` };
    try {
      const [histRes, sumRes] = await Promise.all([
        fetch(`${process.env.REACT_APP_API_URL || "http://localhost:4000"}/api/dynamodb/history?hours=${hours}`, { headers }),
        fetch(`${process.env.REACT_APP_API_URL || "http://localhost:4000"}/api/dynamodb/summary?hours=${hours}`, { headers }),
      ]);
      if (!histRes.ok || !sumRes.ok) throw new Error("Failed to fetch from DynamoDB");
      const [hist, sum] = await Promise.all([histRes.json(), sumRes.json()]);
      setItems(hist.items || []);
      setSummary(sum);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [hours, getToken]);

  useEffect(() => { fetchData(); }, [fetchData]);

  return (
    <div className="past-activity">
      <div className="past-header">
        <h2 className="past-title">📊 Past Activity</h2>
        <div className="past-controls">
          <div className="hours-tabs">
            {HOURS_OPTIONS.map((o) => (
              <button key={o.value} className={`tab${hours === o.value ? " active" : ""}`} onClick={() => setHours(o.value)}>
                {o.label}
              </button>
            ))}
          </div>
          <button className="refresh-btn" onClick={fetchData} disabled={loading}>↻ Refresh</button>
        </div>
      </div>

      {error && <div className="past-error">⚠ {error}</div>}

      {loading && !items && (
        <div className="past-loading">
          <div className="skeleton" style={{ height: 80, marginBottom: 16 }} />
          <div className="skeleton" style={{ height: 180 }} />
        </div>
      )}

      {/* ── Summary Cards ── */}
      {summary && (
        <>
          <div className="summary-row">
            <div className="summary-card">
              <span className="summary-label">📈 Total Readings</span>
              <span className="summary-value">{summary.total_readings}</span>
            </div>
            <div className="summary-card">
              <span className="summary-label">⚠️ Burnout Risk</span>
              <span className="summary-value" style={{ color: { High: "#ef4444", Moderate: "#f59e0b", Low: "#22c55e" }[summary.burnout_risk] }}>
                {summary.burnout_risk}
              </span>
            </div>
            <div className="summary-card">
              <span className="summary-label">❤️ Avg HR</span>
              <span className="summary-value">{summary.averages?.hr_mean} <span style={{ fontSize: 13, fontWeight: 400, color: "var(--muted)" }}>BPM</span></span>
            </div>
            <div className="summary-card">
              <span className="summary-label">⚡ Avg EDA</span>
              <span className="summary-value">{summary.averages?.eda_mean} <span style={{ fontSize: 13, fontWeight: 400, color: "var(--muted)" }}>μS</span></span>
            </div>
            <div className="summary-card">
              <span className="summary-label">🏃 Avg Activity</span>
              <span className="summary-value">{summary.averages?.acc_mag_mean} <span style={{ fontSize: 13, fontWeight: 400, color: "var(--muted)" }}>g</span></span>
            </div>
          </div>

          {/* Emotion distribution */}
          {summary.emotion_distribution && Object.keys(summary.emotion_distribution).length > 0 && (
            <div className="card">
              <p className="card-label">😊 Emotion Distribution · {summary.period_hours}h window</p>
              <div className="trend-bars">
                {Object.entries(summary.emotion_distribution).map(([emotion, count]) => {
                  const pct = Math.round((count / summary.total_readings) * 100);
                  return (
                    <div key={emotion} className="trend-row">
                      <span className="trend-label" style={{ textTransform: "capitalize" }}>{emotion}</span>
                      <div className="trend-bar-bg">
                        <div className="trend-bar-fill" style={{ width: `${pct}%`, background: EMOTION_COLOR[emotion] || "#64748b" }} />
                      </div>
                      <span className="trend-pct">{pct}%</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* ── Charts ── */}
      {items && items.length > 0 && (
        <>
          <ChartCard title="❤️ Heart Rate Mean" data={items} dataKey="hr_mean" color="#ef4444" unit="BPM" domain={[40, 120]} />
          <ChartCard title="⚡ EDA Mean" data={items} dataKey="eda_mean" color="#a855f7" unit="μS" domain={[0, 5]} />
          <ChartCard title="🏃 Activity Mean" data={items} dataKey="acc_mag_mean" color="#f59e0b" unit="g" />
        </>
      )}

      {/* ── Emotion Log Table ── */}
      {items && items.length > 0 ? (
        <div className="card">
          <p className="card-label">😊 Emotion Log · {items.length} records from DynamoDB</p>
          <div className="pred-table-wrap">
            <table className="pred-table">
              <thead>
                <tr>
                  <th>🕐 Timestamp</th>
                  <th>😊 Emotion</th>
                  <th>❤️ HR Mean</th>
                  <th>⚡ EDA Mean</th>
                  <th>🏃 Activity Mean</th>
                </tr>
              </thead>
              <tbody>
                {[...items].reverse().slice(0, 50).map((r, i) => (
                  <tr key={i}>
                    <td className="td-time">{new Date(r.timestamp).toLocaleString()}</td>
                    <td><span className={`pred-badge ${r.emotion?.toLowerCase()}`}>{r.emotion}</span></td>
                    <td>{r.hr_mean ?? "-"}</td>
                    <td>{r.eda_mean ?? "-"}</td>
                    <td>{r.acc_mag_mean ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        !loading && items !== null && (
          <div className="past-empty">No records found in DynamoDB for this period.</div>
        )
      )}
    </div>
  );
}
