export default function EmotionCard({ prediction, lastUpdated, onRefresh }) {
  if (!prediction) return (
    <div className="card emotion-card">
      <p className="card-label">Emotion Classification · Raspberry Pi TFLite</p>
      <p style={{ color: "var(--muted)", fontSize: 13, textAlign: "center", padding: "20px 0" }}>
        Waiting for first prediction from Raspberry Pi... <br />
      </p>
    </div>
  );

  const emotion    = prediction.emotion || prediction.label || "-";
  const confidence = prediction.confidence || 0;

  const formatFeatureValue = (value) => value == null ? "-" : Number(value).toFixed(4);

  const colorMap = { stress: "#ef4444", baseline: "#3b82f6", amusement: "#22c55e", meditation: "#a855f7" };
  const iconMap  = { stress: "😰", baseline: "😐", amusement: "😄", meditation: "🧘" };
  const color = colorMap[emotion?.toLowerCase()] || "#64748b";

  return (
    <div className="card emotion-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <p className="card-label" style={{ margin: 0 }}>Emotion · Raspberry Pi</p>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {lastUpdated && (
            <span style={{ fontSize: 10, color: "var(--muted)" }}>
              {lastUpdated.toLocaleTimeString()}
            </span>
          )}
          {onRefresh && (
            <button
              className="playlist-toggle"
              onClick={(e) => { e.stopPropagation(); onRefresh(); }}
              type="button"
              title="Refresh prediction from Raspberry Pi"
            >
              ↻ Refresh
            </button>
          )}
        </div>
      </div>

      <div className="emotion-main">
        <span className="emotion-icon">{iconMap[emotion] || "🧠"}</span>
        <div>
          <span className="emotion-label" style={{ color, textTransform: "capitalize" }}>{emotion}</span>

          {/*<span className="emotion-conf">{confidence.toFixed(1)}% confidence</span>*/}
        </div>
      </div>

      <hr style={{ border: "none", borderTop: "1px solid var(--border, rgba(255,255,255,0.1))", margin: "12px 0" }} />

      <div className="feature-grid">
        <div className="feat-item">
          <span className="feat-key"><span className="feat-icon">❤️</span> HR Mean</span>
          <span className="feat-val">{formatFeatureValue(prediction.hr_mean)} <span style={{ fontSize: 11, color: "var(--muted)" }}>BPM</span></span>
        </div>
        <div className="feat-item">
          <span className="feat-key"><span className="feat-icon">⚡</span> EDA Mean</span>
          <span className="feat-val">{formatFeatureValue(prediction.eda_mean)} <span style={{ fontSize: 11, color: "var(--muted)" }}>μS</span></span>
        </div>
        <div className="feat-item">
          <span className="feat-key"><span className="feat-icon">🏃</span> ACTIVITY MEAN</span>
          <span className="feat-val">{formatFeatureValue(prediction.acc_mag_mean)} <span style={{ fontSize: 11, color: "var(--muted)" }}>g</span></span>
        </div>
      </div>

      {emotion === "stress" && (
        <div className="alert-banner">Stress Detected - Personalised Response Triggered</div>
      )}
    </div>
  );
}
