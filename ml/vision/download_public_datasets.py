"""Download listed Roboflow datasets with a provenance record.

Requires a Roboflow API key supplied via ROBOFLOW_API_KEY. No key is stored.
This script does not certify labels, image rights, or model performance.
"""
from __future__ import annotations
import argparse
import json
import os
from datetime import datetime, timezone
from pathlib import Path

SOURCES = {
    "ppe_hardhat_vest": {
        "workspace": "ppe-kit-detection",
        "project": "hardhat-safetyvest",
        "version": 1,
        "format": "yolov8",
        "license": "CC BY 4.0 (dataset page declaration; re-check before use)",
        "url": "https://universe.roboflow.com/ppe-kit-detection/hardhat-safetyvest/dataset/1",
        "published_images": 22068,
        "purpose": "hardhat and safety vest detection seed",
    },
    "fire_smoke_small": {
        "workspace": "data2",
        "project": "fire-smoke-detection-ua3dm",
        "version": 1,
        "format": "yolov8",
        "license": "CC BY 4.0 (dataset page declaration; re-check before use)",
        "url": "https://universe.roboflow.com/data2/fire-smoke-detection-ua3dm/dataset/1",
        "published_images": 855,
        "purpose": "fire and smoke research seed; not sufficient alone for safety deployment",
    },
}
ROOT = Path(__file__).resolve().parents[2]
DATASETS = ROOT / "datasets"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", choices=sorted(SOURCES), required=True)
    parser.add_argument("--confirm-licenses", action="store_true",
                        help="confirm you reviewed the current source page and licence")
    args = parser.parse_args()
    if not args.confirm_licenses:
        raise SystemExit("Review the dataset page/licence first, then add --confirm-licenses")
    api_key = os.environ.get("ROBOFLOW_API_KEY")
    if not api_key:
        raise SystemExit("Set ROBOFLOW_API_KEY in your shell; do not put it in source code")
    try:
        from roboflow import Roboflow
    except ImportError as exc:
        raise SystemExit("Install training requirements: pip install -r ml/vision/requirements-training.txt") from exc

    source = SOURCES[args.source]
    rf = Roboflow(api_key=api_key)
    project = rf.workspace(source["workspace"]).project(source["project"])
    version = project.version(source["version"])
    target = DATASETS / "downloads" / args.source
    target.parent.mkdir(parents=True, exist_ok=True)
    dataset = version.download(source["format"], location=str(target))
    location = Path(getattr(dataset, "location", target)).resolve()

    manifest_path = DATASETS / "provenance.json"
    manifest = json.loads(manifest_path.read_text()) if manifest_path.exists() else {"downloads": []}
    manifest["downloads"].append({
        "source_id": args.source,
        "source_url": source["url"],
        "workspace": source["workspace"],
        "project": source["project"],
        "version": source["version"],
        "format": source["format"],
        "declared_license": source["license"],
        "published_image_count_at_registry_review": source["published_images"],
        "purpose": source["purpose"],
        "downloaded_at_utc": datetime.now(timezone.utc).isoformat(),
        "local_path": str(location),
        "reviewed_by_operator": True,
    })
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Downloaded dataset to: {location}")
    print(f"Provenance updated: {manifest_path}")
    print("Next: inspect data.yaml, classes, labels, duplicates and split leakage before training.")


if __name__ == "__main__":
    main()
