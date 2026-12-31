"""Fine-tune a YOLO detector on a legally obtained, manually labelled dataset."""
from pathlib import Path
import argparse


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", type=Path, required=True, help="dataset YAML")
    ap.add_argument("--base", default="yolo11n.pt", help="base checkpoint; check its licence")
    ap.add_argument("--epochs", type=int, default=100)
    ap.add_argument("--imgsz", type=int, default=640)
    ap.add_argument("--batch", type=int, default=8)
    ap.add_argument("--device", default="", help="e.g. 0 for CUDA GPU; blank for auto")
    ap.add_argument("--project", default="runs/industrial-guardian")
    ap.add_argument("--name", default="site-detector")
    ap.add_argument("--skip-audit", action="store_true", help="Only for controlled debugging; never use for release training")
    args = ap.parse_args()
    if not args.data.is_file(): raise SystemExit(f"Dataset YAML not found: {args.data}")
    if args.epochs < 1 or args.imgsz < 128 or args.batch < 1:
        raise SystemExit("epochs and batch must be positive; imgsz must be at least 128")
    if not args.skip_audit:
        import subprocess, sys
        audit = Path(__file__).with_name("audit_dataset.py")
        result = subprocess.run([sys.executable, str(audit), str(args.data),
                                 "--report", str(args.data.parent / "audit-report.json")])
        if result.returncode:
            raise SystemExit("Dataset audit failed. Fix the errors before training.")
    try:
        from ultralytics import YOLO
    except ImportError as exc:
        raise SystemExit("Install ml/vision/requirements-training.txt before training") from exc
    model = YOLO(args.base)
    model.train(data=str(args.data), epochs=args.epochs, imgsz=args.imgsz,
                batch=args.batch, device=args.device or None,
                project=args.project, name=args.name, patience=25,
                plots=True, save=True, workers=4)
    metrics = model.val(data=str(args.data), imgsz=args.imgsz)
    print("Validation metrics:", metrics.results_dict)
    print("Best weights are normally under the run's weights/best.pt. Export only after review.")

if __name__ == "__main__": main()
