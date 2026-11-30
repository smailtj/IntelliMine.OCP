# IntelliMine.OCP — Industrial IoT Command Center

**IntelliMine.OCP** is a real-time, AI-driven Digital Twin and Spatial Command Center designed for OCP Group’s Sidi Chennane Zone 4 mining operations. It unifies live fleet telemetry, spatial topology, predictive machine learning, and an Agentic Data Copilot into a single glassmorphic interface.

## 🚀 Core Features
- **Spatial Digital Twin:** An interactive, path-bound Leaflet map of the Khouribga mine circuit. Features live truck tracking, geofenced zones (`Crusher 01`, `Maint Bay`), and a route-tracing tool.
- **Real-Time Streaming:** Server-Sent Events (SSE) push live telemetry (temperature, utilization) from the backend to the React client every 3 seconds.
- **Predictive Maintenance (ML):** A hyperparameter-tuned `RandomForestRegressor` (Scikit-Learn) predicts machine risk scores and maintenance costs based on historical downtime features.
- **Explainable AI (XAI):** The ML engine returns feature importances, allowing the UI to display exactly *why* a machine is at risk.
- **Agentic Operations Copilot:** A natural language assistant powered by a Pandas data engine that queries actual historical shift logs to answer operational questions.
- **Live Shift Supervisor:** Tracks operator duty statuses, safety scores, and machine assignments.

## 🛠 Tech Stack
- **Frontend:** React 19, Vite, Tailwind CSS, Leaflet, Recharts, Lucide Icons.
- **Backend:** Python 3.12, FastAPI, Uvicorn, Pandas.
- **Machine Learning:** Scikit-Learn, Joblib, GridSearchCV.

## ⚙️ Architecture
```text
[Excel Spreadsheets] 
       │
       ▼
[ETL Pipeline (Pandas)] ──► [JSON Data Store]
                                 │
                                 ▼
                       [FastAPI Backend]
                     /         │         \
            (SSE Stream)  (REST API)  (ML Engine)
                 │             │           │
                 ▼             ▼           ▼
[React Frontend] ◄─── [Leaflet Map] ◄─ [Random Forest]