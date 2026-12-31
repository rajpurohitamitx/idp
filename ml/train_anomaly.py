"""Train per-sensor IsolationForest models from Hardware Centre CSV exports.

Usage: python ml/train_anomaly.py readings.csv --output-dir ml/models
Only non-demo NORMAL readings are used. At least 2,000 valid rows per sensor
are required. This produces offline artifacts; it does NOT activate live
anomaly alerts until a separately tested inference integration is deployed.
"""
import argparse
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.metrics import classification_report

REQUIRED = {"timestamp", "sensorId", "value", "level", "isDemo"}


def feature_frame(group: pd.DataFrame) -> pd.DataFrame:
    values = group["value"].astype(float)
    return pd.DataFrame({
        "value": values,
        "delta": values.diff().fillna(0.0),
        "spread": values.rolling(12, min_periods=2).std().fillna(0.0),
    }).replace([np.inf, -np.inf], np.nan).fillna(0.0)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("csv", type=Path)
    parser.add_argument("--output-dir", type=Path, default=Path("ml/models"))
    args = parser.parse_args()

    df = pd.read_csv(args.csv)
    missing = REQUIRED - set(df.columns)
    if missing:
        raise SystemExit(f"CSV missing required columns: {', '.join(sorted(missing))}")
    df["timestamp"] = pd.to_datetime(df["timestamp"], errors="coerce", utc=True)
    df["value"] = pd.to_numeric(df["value"], errors="coerce")
    df["isDemo"] = df["isDemo"].astype(str).str.lower().isin({"true", "1", "yes"})
    df = df.dropna(subset=["timestamp", "sensorId", "value"])
    df = df[(df["level"].astype(str).str.upper() == "NORMAL") & (~df["isDemo"])]
    df = df.sort_values("timestamp")
    args.output_dir.mkdir(parents=True, exist_ok=True)

    manifest = {"algorithm": "IsolationForest", "feature_order": ["value", "delta", "spread"], "sensors": {}}
    for sensor_id, group in df.groupby("sensorId"):
        features = feature_frame(group)
        if len(features) < 2000:
            print(f"{sensor_id}: {len(features)} normal rows; need 2000; skipped")
            continue
        split = int(len(features) * 0.8)
        train, validation = features.iloc[:split], features.iloc[split:]
        model = IsolationForest(n_estimators=300, contamination=0.01, random_state=42, n_jobs=-1)
        model.fit(train)
        predictions = model.predict(validation)
        anomaly_rate = float((predictions == -1).mean()) if len(predictions) else 0.0
        safe_id = "".join(c if c.isalnum() or c in "-_" else "_" for c in str(sensor_id))
        filename = f"{safe_id}.joblib"
        joblib.dump(model, args.output_dir / filename)
        manifest["sensors"][str(sensor_id)] = {
            "file": filename, "training_rows": len(train),
            "validation_rows": len(validation), "normal_validation_flag_rate": anomaly_rate,
        }
        print(f"{sensor_id}: trained={len(train)} validation={len(validation)} flagged-normal={anomaly_rate:.2%}")

    (args.output_dir / "manifest.json").write_text(json.dumps(manifest, indent=2))
    if not manifest["sensors"]:
        print("No models trained. Collect at least 2,000 valid NORMAL readings per sensor.")


if __name__ == "__main__":
    main()
