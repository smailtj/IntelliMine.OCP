"""Server-side computed KPIs from real extracted shift logs."""
import json
from pathlib import Path
from functools import lru_cache

DATA = Path(__file__).parent / "data"

@lru_cache(maxsize=1)
def _load():
    return {
        "equipment":  json.loads((DATA / "equipment.json").read_text()),
        "stop_codes": json.loads((DATA / "stop_codes.json").read_text()),
        "shift_logs": json.loads((DATA / "shift_logs.json").read_text()),
    }

DOWNTIME_CATS = [
    "Pneumatique","electrique","mecanique","arret_decide","controle",
    "releve_interposte","Briquet","deplacement","Gasoil","sautage",
    "mq_conducteur","mq_camion","amenagement","coupure_generale",
    "intemperie","arret_if_stock","rh_jf","arret_installation",
]

def _status_from_hours(op):
    if op >= 18: return "RUNNING"
    if op >= 8:  return "IDLE"
    if op >= 1:  return "MAINTENANCE"
    return "CRITICAL"

def _day(logs, date):
    return [l for l in logs if l["date"] == date]

def _utilization(rows):
    if not rows: return 0.0
    return round(sum(r["operating_hours"] for r in rows) / (len(rows) * 24) * 100, 1)

def fleet_overview():
    d = _load(); logs = d["shift_logs"]
    dates = sorted({l["date"] for l in logs}); latest = dates[-1]
    today = _day(logs, latest)
    yday  = _day(logs, dates[-2]) if len(dates) > 1 else []
    tu, yu = _utilization(today), _utilization(yday)
    active   = sum(1 for r in today if r["operating_hours"] >= 18)
    critical = sum(1 for r in today if r["operating_hours"] < 1)
    total_down_h = round(sum(24 - r["operating_hours"] for r in today), 1)
    return {
        "as_of": latest,
        "utilization": {"value": tu, "unit": "%", "trend": round(tu - yu, 1),
                        "machines": len(today), "active": active},
        "downtime": {"value": int(total_down_h * 60), "unit": "min",
                     "trend": 0, "incidents": len(today) - active},
        "active_machines": {"value": active, "unit": "machines",
                            "total": len(today), "detail": ">=18h operating today"},
        "critical_machines": {"value": critical, "unit": "machines",
                              "detail": "<1h operating today"},
    }

def utilization_trend():
    by_day = {}
    for l in _load()["shift_logs"]:
        by_day.setdefault(l["date"], []).append(l)
    return [{"label": d, "utilization": _utilization(rows)}
            for d, rows in sorted(by_day.items())]

def telemetry_latest():
    logs = _load()["shift_logs"]
    dates = sorted({l["date"] for l in logs}); latest = dates[-1]
    today = _day(logs, latest)
    by_code = {e["code"]: e for e in _load()["equipment"]}
    out = []
    for i, r in enumerate(today):
        util = r["operating_hours"] / 24
        
        # Deterministic Grid Layout (5 cols x 4 rows) with jitter
        col = i % 5
        row = i // 5
        x = 120 + (col * 180) + ((hash(r["machine_code"] + "x") % 40) - 20)
        y = 100 + (row * 120) + ((hash(r["machine_code"] + "y") % 40) - 20)

        out.append({
            "machine_code": r["machine_code"],
            "machine_name": by_code.get(r["machine_code"], {}).get("designation", r["machine_code"]),
            "utilization": round(util * 100, 1),
            "operating_hours": r["operating_hours"],
            "downtime_hours": round(24 - r["operating_hours"], 1),
            "status": _status_from_hours(r["operating_hours"]),
            "pos": {"x": x, "y": y},
            "temperature": round(70 + util * 25, 1),
            "fuel_level": round(max(5, 100 - util * 80), 1),
            "temperature_source": "SIMULATED",
            "fuel_level_source": "SIMULATED",
        })
    return out

def health_scores():
    logs = _load()["shift_logs"]
    latest = sorted({l["date"] for l in logs})[-1]
    by_code = {e["code"]: e for e in _load()["equipment"]}
    return [{"machine_code": r["machine_code"],
             "machine_name": by_code.get(r["machine_code"], {}).get("designation", r["machine_code"]),
             "health_score": max(0, round(100 - (24 - r["operating_hours"]) / 24 * 100)),
             "status": _status_from_hours(r["operating_hours"])}
            for r in _day(logs, latest)]

def health_critical():
    scores = health_scores()
    logs = _load()["shift_logs"]
    latest = sorted({l["date"] for l in logs})[-1]
    today = _day(logs, latest)
    by_code = {e["code"]: e for e in _load()["equipment"]}
    h_by = {r["machine_code"]: r for r in today}
    out = []
    for s in scores:
        if s["health_score"] >= 40: continue
        r = h_by[s["machine_code"]]
        cats = [(c, r.get(c, 0)) for c in DOWNTIME_CATS]
        top_cat, top_h = max(cats, key=lambda x: x[1])
        out.append({
            "machine_code": s["machine_code"],
            "machine_name": by_code.get(s["machine_code"], {}).get("designation", s["machine_code"]),
            "health_score": s["health_score"],
            "status": s["status"],
            "downtime_hours": round(24 - r["operating_hours"], 1),
            "anomaly": f"Top downtime cause: {top_cat} ({top_h}h)",
        })
    return out
