import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, CartesianGrid } from "recharts";

const COLOR = {
  baseline:  "#3b82f6",
  stress:    "#ef4444",
  amusement: "#22c55e",
  meditation:"#a855f7",
};

const fmt = (ts) => {
  const d = new Date(ts);
  return isNaN(d) ? ts : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
};

export default function EmotionTimeline({ predictions }) {
  if (!predictions?.length) return <div className="card skeleton" style={{ height: 180 }} />;

  const data = predictions.slice(-40).map((p) => ({
    timestamp: p.timestamp,
    value: 1,
    emotion: p.emotion || p.label || "unknown",
    confidence: p.confidence,
  }));

  return (
    <div className="card">
      <p className="card-label">Emotion Timeline · Last 40 Readings</p>
      <ResponsiveContainer width="100%" height={140}>
        <BarChart data={data} margin={{ top: 4, right: 8, left: -28, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--surface2)" vertical={false} />
          <XAxis dataKey="timestamp" tickFormatter={fmt} tick={{ fontSize: 9, fill: "var(--muted)" }} interval={9} />
          <YAxis hide />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0].payload;
              return (
                <div className="chart-tooltip">
                  <p className="tooltip-time">{fmt(d.timestamp)}</p>
                  <p style={{ color: COLOR[d.emotion] || "#64748b", textTransform: "capitalize" }}>
                    {d.emotion} {d.confidence ? `- ${d.confidence.toFixed(1)}%` : ""}
                  </p>
                </div>
              );
            }}
          />
          <Bar dataKey="value" radius={[3, 3, 0, 0]}>
            {data.map((d, i) => <Cell key={i} fill={COLOR[d.emotion] || "#64748b"} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <div className="legend">
        {[["baseline", "#3b82f6"], ["stress", "#ef4444"], ["amusement", "#22c55e"], ["meditation", "#a855f7"]].map(([k, v]) => (
          <span key={k} className="legend-item">
            <span className="legend-dot" style={{ background: v }} />{k}
          </span>
        ))}
      </div>
    </div>
  );
}
