import json
import pandas as pd
import numpy as np
from pathlib import Path
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split, GridSearchCV, TimeSeriesSplit
from sklearn.metrics import mean_absolute_error, r2_score
import joblib

DATA_DIR = Path(__file__).parent / "data"
MODEL_PATH = Path(__file__).parent / "health_model.joblib"

def generate_training_data():
    with open(DATA_DIR / "shift_logs.json", "r") as f:
        logs = json.load(f)
        
    df = pd.DataFrame(logs)
    
    # 1. ADVANCED FEATURE ENGINEERING
    # We calculate standard aggregates + create new stress indicators
    features = df.groupby("machine_code").agg(
        total_operating_hours=("operating_hours", "sum"),
        total_downtime=("operating_hours", lambda x: (24 - x).sum()),
        avg_operating_hours=("operating_hours", "mean"),
        maint_downtime=("mecanique", "sum"),
        elec_downtime=("electrique", "sum"),
        tire_downtime=("Pneumatique", "sum"),
        process_downtime=("arret_decide", "sum"),
    ).reset_index()

    # Add a feature: Ratio of mechanical downtime to total downtime (Stress Index)
    features["mech_stress_ratio"] = features["maint_downtime"] / (features["total_downtime"] + 1)

    # 2. COMPLEX TARGET GENERATION (The "Ground Truth" Risk)
    # We make the target heavily non-linear. Severe mechanical downtime is penalized 3x more than process downtime.
    max_down = features["total_downtime"].max() or 1
    max_mech = features["maint_downtime"].max() or 1
    
    features["risk_score"] = (
        (features["total_downtime"] / max_down) ** 1.5 * 40 +   # Non-linear penalty for total downtime
        (features["maint_downtime"] / max_mech) * 40 +          # Heavy penalty for mechanical failure
        (features["mech_stress_ratio"]) * 20                    # Penalty for mechanical stress
    ).clip(0, 100)
    
    features["risk_score"] = features["risk_score"].round().astype(int)
    return features

def train():
    print("Extracting training data...")
    df = generate_training_data()
    
    X = df.drop(columns=["machine_code", "risk_score"])
    y = df["risk_score"]
    
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    
    # 3. HYPERPARAMETER TUNING (GridSearchCV)
    print("Running GridSearchCV to find optimal Random Forest parameters...")
    
    param_grid = {
        'n_estimators': [50, 100, 200, 300],
        'max_depth': [3, 5, 8, 12],
        'min_samples_split': [2, 4, 6]
    }
    
    rf = RandomForestRegressor(random_state=42)
    # Use TimeSeriesSplit for temporal cross-validation (more realistic for industrial data)
    tscv = TimeSeriesSplit(n_splits=3)
    
    grid_search = GridSearchCV(
        estimator=rf, 
        param_grid=param_grid, 
        cv=tscv, 
        scoring='neg_mean_absolute_error',
        n_jobs=-1
    )
    
    grid_search.fit(X_train, y_train)
    
    best_model = grid_search.best_estimator_
    print(f"Best Parameters Found: {grid_search.best_params_}")
    
    # Evaluate
    preds = best_model.predict(X_test)
    mae = mean_absolute_error(y_test, preds)
    r2 = r2_score(y_test, preds) if len(y_test) > 1 else 0
    
    print(f"Model MAE (Mean Absolute Error): {mae:.2f}")
    print(f"Model R2 (Variance Explained):  {r2:.2f}")
    
    # Feature Importances
    importances = best_model.feature_importances_
    for col, imp in zip(X.columns, importances):
        print(f"Feature: {col:20s} | Importance: {imp:.4f}")
        
    # Save model and metadata
    artifact = {
        "model": best_model,
        "features": list(X.columns),
        "metrics": {"mae": mae, "r2": r2, "best_params": grid_search.best_params_}
    }
    joblib.dump(artifact, MODEL_PATH)
    print(f"SUCCESS: Optimized model saved to {MODEL_PATH}")

if __name__ == "__main__":
    train()