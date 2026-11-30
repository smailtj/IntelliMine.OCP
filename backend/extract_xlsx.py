"""Parse OCP Z4_KM03.xlsx into normalized JSON fixtures."""
import json, sys
from pathlib import Path
import pandas as pd

XLSX = sys.argv[1] if len(sys.argv) > 1 else "Z4_KM03.xlsx"
OUT = Path(__file__).parent / "data"
OUT.mkdir(exist_ok=True)

# --- EQUIPEMENTS (header row 2, cols A-D) ---
eq = pd.read_excel(XLSX, sheet_name="EQUIPEMENTS", header=1).iloc[:, :4]
eq.columns = ["code", "sap_id", "zone", "designation"]
eq = eq.dropna(subset=["code", "sap_id"])
eq = eq[eq["code"].astype(str).str.strip() != ""]
eq["sap_id"] = eq["sap_id"].astype(int)
eq["code"] = eq["code"].astype(str).str.strip()
equipment = eq.to_dict(orient="records")
(OUT / "equipment.json").write_text(json.dumps(equipment, indent=2, ensure_ascii=False))
print(f"equipment: {len(equipment)} rows")

# --- CODES_ARRET ---
raw = pd.read_excel(XLSX, sheet_name="CODES_ARRET", header=1)
groups = (raw.iloc[:, :2]
          .dropna(subset=[raw.columns[0]])
          .set_axis(["group_code", "group_label"], axis=1)
          .to_dict(orient="records"))
codes = (raw.iloc[:, 3:5]
         .dropna(subset=[raw.columns[3], raw.columns[4]])
         .set_axis(["group_code", "stop_code"], axis=1)
         .to_dict(orient="records"))
(OUT / "stop_codes.json").write_text(
    json.dumps({"groups": groups, "codes": codes}, indent=2, ensure_ascii=False))
print(f"stop_codes: {len(groups)} groups, {len(codes)} codes")

# --- Janvier ---
DOWNTIME_CATS = [
    "Pneumatique", "electrique", "mecanique", "arret_decide", "controle",
    "releve_interposte", "Briquet", "deplacement", "Gasoil", "sautage",
    "mq_conducteur", "mq_camion", "amenagement", "coupure_generale",
    "intemperie", "arret_if_stock", "rh_jf", "arret_installation",
]
COLS = ["date", "machine_short", "operating_hours"] + DOWNTIME_CATS
jan = pd.read_excel(XLSX, sheet_name="Janvier", header=2).iloc[:, 1:22]
jan.columns = COLS
jan = jan.dropna(subset=["date", "machine_short"])
jan["date"] = pd.to_datetime(jan["date"]).dt.strftime("%Y-%m-%d")
jan["machine_short"] = jan["machine_short"].astype(str).str.strip()

known_codes = {e["code"] for e in equipment}
hit_map = {f"H{i}": f"HIT 0{i}" for i in range(1, 5)}

def resolve(short: str):
    if short in hit_map:
        return hit_map[short]
    for p in ("CAT", "KOM", "PELLE CAT", "PELLE KOM"):
        candidate = f"{p} {short}"
        if candidate in known_codes:
            return candidate
    return None

jan["machine_code"] = jan["machine_short"].apply(resolve)
unresolved = jan.loc[jan["machine_code"].isna(), "machine_short"].unique()
if len(unresolved):
    print(f"WARN unresolved machines: {unresolved}", file=sys.stderr)
jan = jan.dropna(subset=["machine_code"])

for c in ["operating_hours"] + DOWNTIME_CATS:
    jan[c] = pd.to_numeric(jan[c], errors="coerce").fillna(0)

shift_logs = jan.to_dict(orient="records")
(OUT / "shift_logs.json").write_text(json.dumps(shift_logs, indent=2, ensure_ascii=False))
print(f"shift_logs: {len(shift_logs)} rows, {jan['date'].min()} → {jan['date'].max()}")
print(f"dates: {jan['date'].nunique()} | machines: {jan['machine_code'].nunique()}")
