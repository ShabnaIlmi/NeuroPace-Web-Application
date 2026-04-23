import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";

const fmt = (ts) => {
  const d = new Date(ts);
  return isNaN(d) ? ts : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
};

export default function AccelerometerCard({ data }) {
  return (
    <div className="card chart-card">
      <p className="card-label"><span style={{ fontSize: "16px", marginRight: "6px" }}>📶</span>Accelerometer Magnitude · MPU-6050 <span className="unit-badge">g</span></p>
      <ResponsiveContainer width="100%" height={160}>
        <LineChart data={data} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--surface2)" />
          <XAxis dataKey="timestamp" tickFormatter={fmt} tick={{ fontSize: 10, fill: "var(--muted)" }} interval="preserveStartEnd" />
          <YAxis domain={[0, 2]} tick={{ fontSize: 10, fill: "var(--muted)" }} />
          <Tooltip
            contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
            labelFormatter={fmt}
          />
          <Legend wrapperStyle={{ fontSize: 11, color: "var(--muted)" }} />
          <Line type="monotone" dataKey="ax" name="X" stroke="#ef4444" dot={false} strokeWidth={1.5} isAnimationActive={false} />
          <Line type="monotone" dataKey="ay" name="Y" stroke="#22c55e" dot={false} strokeWidth={1.5} isAnimationActive={false} />
          <Line type="monotone" dataKey="az" name="Z" stroke="#3b82f6" dot={false} strokeWidth={1.5} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
