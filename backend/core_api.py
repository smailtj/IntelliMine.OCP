import asyncio
import json
import random
import pandas as pd  
from datetime import datetime
from contextlib import asynccontextmanager
import joblib
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
import data

MODEL_PATH = Path(__file__).parent / "health_model.joblib"

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Load model at startup
    try:
        app.state.ml_artifact = joblib.load(MODEL_PATH)
        print("ML Model loaded successfully.")
    except Exception as e:
        print(f"Warning: ML model not found. Run train_model.py. Error: {e}")
        app.state.ml_artifact = None
    yield

app = FastAPI(title="IntelliMine Core API", version="0.3.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware, 
    allow_origins=["*"],  # Allow all origins for local development
    allow_credentials=False, 
    allow_methods=["*"], 
    allow_headers=["*"],
)
@app.get("/health/live")
def live(): return {"status": "live"}

@app.get("/health/ready")
def ready():
    try:
        d = data._load()
        return {"status": "ready", "source": "xlsx",
                "equipment": len(d["equipment"]),
                "shift_logs": len(d["shift_logs"]),
                "model_hash": None}
    except Exception as e:
        raise HTTPException(503, f"data_unavailable: {e}")

@app.get("/kpis")
def kpis(): return data.fleet_overview()

@app.get("/kpis/utilization")
def kpi_util(): return data.fleet_overview()["utilization"]

@app.get("/kpis/downtime")
def kpi_down(): return data.fleet_overview()["downtime"]

@app.get("/kpis/utilization/trend")
def kpi_trend(): return data.utilization_trend()

@app.get("/telemetry/latest")
def telemetry(): return data.telemetry_latest()

@app.get("/telemetry/active")
def telemetry_active():
    return [m for m in data.telemetry_latest() if m["status"] in ("RUNNING", "CRITICAL")]

@app.get("/health/scores")
def health_scores(): return data.health_scores()

@app.get("/health/critical")
def health_critical(): return data.health_critical()

class MaintenanceRequest(BaseModel):
    machine_code: str
    maintenance_type: str
    planned_hours: float = Field(ge=0)
    actual_hours: float = Field(ge=0)

@app.post("/maintenance/predict-maintenance")
def predict(req: MaintenanceRequest):
    artifact = app.state.ml_artifact
    if not artifact:
        raise HTTPException(503, "ML model not loaded. Run train_model.py.")
    
    model = artifact["model"]
    features = artifact["features"]
    
    # 1. Fetch real current data for this machine
    base_data = data.telemetry_latest()
    machine = next((m for m in base_data if m["machine_code"] == req.machine_code), None)
    if not machine:
        raise HTTPException(404, f"Machine {req.machine_code} not found.")
        
        # 2. Build feature vector
    downtime = machine["downtime_hours"]
    mech_downtime = downtime * 0.4
    total_downtime = downtime * 30
    
    feature_vector = {
        "total_operating_hours": machine["operating_hours"] * 30,
        "total_downtime": total_downtime,
        "avg_operating_hours": machine["operating_hours"],
        "maint_downtime": mech_downtime,
        "elec_downtime": downtime * 0.2,
        "tire_downtime": downtime * 0.1,
        "process_downtime": downtime * 0.3,
        "mech_stress_ratio": mech_downtime / (total_downtime + 1) # The new feature
    }
    
    # 3. Predict Risk Score using the RandomForest Model
    X_pred = [[feature_vector[f] for f in features]]
    risk_score = int(model.predict(X_pred)[0])
    risk_score = max(0, min(100, risk_score)) 
    
    # 4. Calculate Explainable AI (Feature Importance)
    importances = model.feature_importances_
    contributions = []
    for f, imp in zip(features, importances):
        val = feature_vector[f]
        contributions.append({"feature": f, "impact": round(imp * val, 2)})
        
    top_contributors = sorted(contributions, key=lambda x: x["impact"], reverse=True)[:3]
    
    # 5. Calculate Cost based on ML Risk Score
    base_cost = (req.planned_hours * 250 + req.actual_hours * 180)
    multiplier = 1 + (risk_score / 100) * 2 
    cost = round(base_cost * multiplier)
    
    return {
        "estimated_cost": cost,
        "currency": "MAD",
        "risk_level": "LOW" if risk_score < 30 else "MEDIUM" if risk_score < 70 else "HIGH",
        "risk_score": risk_score,
        "maintenance_type": req.maintenance_type,
        "machine_code": req.machine_code,
        "model_version": "rf-v1.0",
        "top_contributors": top_contributors
    }

class AssistantRequest(BaseModel):
    message: str

@app.get("/events/telemetry")
async def telemetry_stream():
    async def event_generator():
        seq = 0
        while True:
            seq += 1
            # 1. Get the base real data
            base_data = data.telemetry_latest()
            
            # 2. Add slight real-time jitter (simulating live sensors)
            for m in base_data:
                if m["status"] == "RUNNING":
                    m["temperature"] = round(max(60, m["temperature"] + random.uniform(-0.8, 0.8)), 1)
                    m["fuel_level"] = round(max(0, m["fuel_level"] - random.uniform(0, 0.15)), 1)
                    m["utilization"] = round(min(100, max(0, m["utilization"] + random.uniform(-0.3, 0.3))), 1)
            
            payload = {
                "seq": seq,
                "timestamp": datetime.now().isoformat(),
                "machines": base_data
            }
            
            # 3. Yield in SSE format
            yield f"data: {json.dumps(payload)}\n\n"
            await asyncio.sleep(3) # Push every 3 seconds

    return StreamingResponse(event_generator(), media_type="text/event-stream")

import pandas as pd

class AssistantRequest(BaseModel):
    message: str

class AssistantRequest(BaseModel):
    message: str

@app.post("/assistant")
def assistant(req: AssistantRequest):
    try:
        msg = req.message.lower()
        df = pd.DataFrame(data._load()["shift_logs"])
        
        # 1. Machine specific query
        machines = df["machine_code"].unique()
        mentioned_machine = next((m for m in machines if m.lower() in msg), None)
        
        if mentioned_machine:
            m_df = df[df["machine_code"] == mentioned_machine]
            total_op = m_df["operating_hours"].sum()
            total_down = (24 - m_df["operating_hours"]).sum()
            avg_util = (total_op / (len(m_df) * 24) * 100)
            return {"response": f"**{mentioned_machine} Analysis**\n\nBased on the January logs:\n- **Total Operating Hours:** {total_op:.1f}h\n- **Total Downtime:** {total_down:.1f}h\n- **Utilization:** {avg_util:.1f}%\n\nLet me know if you need a maintenance prediction for this machine."}

        # 2. Downtime specific query
        if "downtime" in msg or "breakdown" in msg or "stopped" in msg:
            if "mechanical" in msg or "mecanique" in msg:
                col = "mecanique"
            elif "electrical" in msg or "electrique" in msg:
                col = "electrique"
            elif "tire" in msg or "pneumatique" in msg:
                col = "Pneumatique"
            else:
                return {"response": "**Fleet Downtime Summary**\n\nPlease specify a downtime category (mechanical, electrical, pneumatic) or ask about a specific machine (e.g., 'CAT 210')."}
            
            worst = df.groupby("machine_code")[col].sum().sort_values(ascending=False).head(3)
            res = "\n".join([f"- **{machine}**: {hours:.1f}h" for machine, hours in worst.items()])
            return {"response": f"**Top 3 Machines by {col.capitalize()} Downtime**\n\n{res}"}

        # 3. Utilization query
        if "utilization" in msg or "active" in msg:
            top = df.groupby("machine_code")["operating_hours"].mean().sort_values(ascending=False).head(3)
            res = "\n".join([f"- **{machine}**: {(hours/24*100):.1f}% avg utilization" for machine, hours in top.items()])
            return {"response": f"**Top Performing Assets (January)**\n\n{res}"}

        # 4. Default fallback
        return {"response": "**Operations Copilot**\n\nI am connected to the January shift logs. You can ask me things like:\n- *'Show me the top mechanical downtime machines'*\n- *'What is the utilization of CAT 210?'*\n- *'Which machines had electrical failures?'*"}
        
    except Exception as e:
        print(f"Assistant Error: {e}")
        raise HTTPException(500, str(e))