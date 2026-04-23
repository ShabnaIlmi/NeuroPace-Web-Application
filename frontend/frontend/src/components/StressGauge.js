export default function StressGauge({ prediction }) {
  if (!prediction) return <div className="card gauge-card skeleton" />;

  const { stressLevel, label, confidence, emotion } = prediction;
  const color = stressLevel >= 70 ? "#ef4444" : stressLevel >= 40 ? "#f59e0b" : "#22c55e";

  return (
    <div className="card gauge-card">
      <p className="card-label">Model Prediction · Raspberry Pi</p>
      <div className="gauge-ring" style={{ "--pct": stressLevel, "--color": color }}>
        <div className="gauge-inner">
          <span className="gauge-value" style={{ color }}>{stressLevel}%</span>
          <span className="gauge-label">{label}</span>
        </div>
      </div>
      <div className="gauge-meta">
        <div className="meta-item">
          <span className="meta-key">Emotion</span>
          <span className="meta-val">{emotion}</span>
        </div>
        <div className="meta-item">
          <span className="meta-key">Confidence</span>
          <span className="meta-val">{confidence.toFixed(1)}%</span>
        </div>
      </div>
      {stressLevel >= 70 && (
        <div className="alert-banner">⚠ High Stress Detected - Intervention Recommended</div>
      )}
    </div>
  );
}
