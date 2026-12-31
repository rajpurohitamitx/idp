"""Run a held-out YOLO validation and write a machine-readable metrics report.

This script never declares a model production-safe. Thresholds are configurable
release gates, not universal safety standards.
"""
from __future__ import annotations
import argparse, json
from datetime import datetime, timezone
from pathlib import Path


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument('--weights', type=Path, required=True)
    p.add_argument('--data', type=Path, required=True, help='Held-out dataset YAML; do not use training data')
    p.add_argument('--split', choices=['val', 'test'], default='test')
    p.add_argument('--imgsz', type=int, default=640)
    p.add_argument('--device', default='')
    p.add_argument('--min-map50', type=float, default=0.0, help='Optional project release gate, not a safety certification')
    p.add_argument('--report', type=Path, default=Path('runs/industrial-guardian/evaluation.json'))
    a = p.parse_args()
    if not a.weights.is_file(): raise SystemExit(f'Weights not found: {a.weights}')
    if not a.data.is_file(): raise SystemExit(f'Dataset YAML not found: {a.data}')
    try:
        from ultralytics import YOLO
    except ImportError as exc:
        raise SystemExit('Install ml/vision/requirements-training.txt before evaluating model weights') from exc
    model = YOLO(str(a.weights))
    metrics = model.val(data=str(a.data), split=a.split, imgsz=a.imgsz, device=a.device or None, plots=True)
    values = {str(k): float(v) for k, v in metrics.results_dict.items() if isinstance(v, (int, float))}
    map50 = values.get('metrics/mAP50(B)', values.get('metrics/mAP50', 0.0))
    report = {
        'evaluated_at_utc': datetime.now(timezone.utc).isoformat(),
        'weights': str(a.weights.resolve()), 'dataset_yaml': str(a.data.resolve()),
        'split': a.split, 'image_size': a.imgsz, 'metrics': values,
        'configured_min_map50_gate': a.min_map50,
        'gate_passed': map50 >= a.min_map50,
        'limitations': [
            'A benchmark metric is not a guarantee of field accuracy or safety.',
            'Review per-class precision/recall, confusion matrix, false negatives, camera/site holdouts and lighting/weather slices.',
            'Do not release until representative site acceptance tests and independent safety review are complete.'
        ]
    }
    a.report.parent.mkdir(parents=True, exist_ok=True)
    a.report.write_text(json.dumps(report, indent=2), encoding='utf-8')
    print(json.dumps(report, indent=2))
    return 0 if report['gate_passed'] else 2

if __name__ == '__main__': raise SystemExit(main())
