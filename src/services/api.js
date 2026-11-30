const BASE_URL = "http://localhost:8000";

async function request(path, options = {}) {
  const config = {
    headers: { "Content-Type": "application/json" },
    ...options,
  };
  if (options.body && typeof options.body === "object") {
    config.body = JSON.stringify(options.body);
  }
  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, config);
  } catch {
    throw new Error(`Cannot reach backend at ${BASE_URL}. Is uvicorn running?`);
  }
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`API ${res.status}: ${text || res.statusText}`);
  }
  return res.json();
}

export const getHealth = () => request("/health/ready");
export const getKpis = () => request("/kpis");
export const getUtilizationTrend = () => request("/kpis/utilization/trend");
export const getTelemetryLatest = () => request("/telemetry/latest");
export const getTelemetryActive = () => request("/telemetry/active");
export const getHealthCritical = () => request("/health/critical");
export const getHealthScores = () => request("/health/scores");
export const predictMaintenance = (payload) =>
  request("/maintenance/predict-maintenance", { method: "POST", body: payload });
export const askAssistant = (message) =>
  request("/assistant", { method: "POST", body: { message } });