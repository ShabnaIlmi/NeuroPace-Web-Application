import { useState, useEffect, useCallback, useRef } from "react";

const BASE = process.env.REACT_APP_API_URL || "http://localhost:4000";
const POLL_INTERVAL = 2 * 60 * 1000; // 2 minutes

export default function useLatestPrediction(token) {
  const [prediction, setPrediction] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const intervalRef = useRef(null);

  const fetchPrediction = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${BASE}/api/latest-prediction`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.prediction) {
        setPrediction(data.prediction);
        setLastUpdated(new Date());
        console.log(`[NeuroPace] Prediction: ${data.prediction.emotion} at ${data.prediction.timestamp}`);
      }
    } catch (err) {
      console.error("[NeuroPace] Prediction fetch failed:", err.message);
    }
  }, [token]);

  // Fetch on mount, on refreshTick change, and every 2 mins
  useEffect(() => {
    fetchPrediction();
    clearInterval(intervalRef.current);
    intervalRef.current = setInterval(fetchPrediction, POLL_INTERVAL);
    return () => clearInterval(intervalRef.current);
  }, [fetchPrediction, refreshTick]);

  function refetch() {
    setRefreshTick((t) => t + 1); // triggers useEffect above
  }

  return { prediction, lastUpdated, refetch };
}
