import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

const fmt = (ts) => new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <p className="tooltip-time">{fmt(label)}</p>
      {payload.map((p) => (
        <p key={p.dataKey} style={{ color: p.color }}>
          {p.name}: {p.value}
        </p>
      ))}
    </div>
  );
};

const getChartIcon = (name) => {
  if (name.includes("Heart Rate")) return "❤️";
  if (name.includes("GSR")) return "⚡";
  if (name.includes("Accelerometer Magnitude")) return "🏃";
  if (name.includes("Accelerometer")) return "📶";
  return "📊";
};

export default function SensorChart({ data, dataKey, name, color, unit, domain }) {
  const icon = getChartIcon(name);
  return (
    <div className="card chart-card">
      <p className="card-label"><span style={{ fontSize: "16px", marginRight: "6px" }}>{icon}</span>{name} · ESP32 <span className="unit-badge">{unit}</span></p>
      <ResponsiveContainer width="100%" height={160}>
        <LineChart data={data} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
          <XAxis dataKey="timestamp" tickFormatter={fmt} tick={{ fontSize: 10, fill: "#64748b" }} interval="preserveStartEnd" />
          <YAxis domain={domain || ["auto", "auto"]} tick={{ fontSize: 10, fill: "#64748b" }} />
          <Tooltip content={<CustomTooltip />} />
          <Line type="monotone" dataKey={dataKey} name={name} stroke={color} dot={false} strokeWidth={2} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
