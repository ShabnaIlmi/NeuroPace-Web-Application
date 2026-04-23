export default function MetricCard({ label, value, unit, icon, color }) {
  return (
    <div className="card metric-card">
      <div className="metric-icon" style={{ color }}>{icon}</div>
      <div className="metric-body">
        <span className="metric-label">{label}</span>
        <span className="metric-value" style={{ color }}>
          {value ?? "-"} <span className="metric-unit">{unit}</span>
        </span>
      </div>
    </div>
  );
}
