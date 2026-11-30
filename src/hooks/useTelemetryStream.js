import { useEffect, useState } from "react";

export function useTelemetryStream() {
  const [data, setData] = useState({ machines: [], status: "CONNECTING" });

  useEffect(() => {
    const es = new EventSource("http://localhost:8000/events/telemetry");
    
    es.onmessage = (event) => {
      const payload = JSON.parse(event.data);
      setData({ machines: payload.machines, status: "LIVE" });
    };
    
    es.onerror = () => {
      setData((prev) => ({ ...prev, status: "OFFLINE" }));
      es.close();
    };

    return () => es.close();
  }, []);

  return data;
}