import { useEffect, useRef, useState, useCallback } from "react";

const WS_BASE = process.env.REACT_APP_WS_URL || "ws://localhost:4000/ws";
const MAX_POINTS = 60;

export default function useLiveData(token) {
  const [records, setRecords]       = useState([]);
  const [connected, setConnected]   = useState(false);
  const [wsPrediction, setWsPrediction] = useState(null);
  const wsRef = useRef(null);

  const connect = useCallback(() => {
    if (!token) return;
    const ws = new WebSocket(`${WS_BASE}?token=${token}`);
    wsRef.current = ws;

    ws.onopen = () => setConnected(true);
    ws.onclose = () => { setConnected(false); setTimeout(connect, 3000); };

    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.type === "history") {
        setRecords(msg.data || []);
      } else if (msg.type === "sensor") {
        setRecords((prev) => [...prev.slice(-(MAX_POINTS - 1)), msg.data]);
        console.log(`[NeuroPace] ESP32 data at ${msg.data.timestamp}`);
      } else if (msg.type === "prediction") {
        setWsPrediction(msg.data);
        console.log(`[NeuroPace] WS prediction: ${msg.data.emotion} (${msg.data.confidence.toFixed(1)}%)`);
      }
    };
  }, [token]);

  useEffect(() => {
    connect();
    return () => wsRef.current?.close();
  }, [connect]);

  return { records, connected, wsPrediction };
}
