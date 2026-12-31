"""Validate a YOLO detection dataset before training; does not invent labels."""
from pathlib import Path
import argparse
import yaml
from PIL import Image


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("dataset_yaml", type=Path)
    args = ap.parse_args()
    cfg = yaml.safe_load(args.dataset_yaml.read_text(encoding="utf-8"))
    root = (args.dataset_yaml.parent / cfg.get("path", ".")).resolve()
    names = cfg["names"]
    nclasses = len(names)
    errors, images_seen, boxes_seen = [], 0, 0
    for split in ("train", "val"):
        rel = cfg[split]
        image_dir = (root / rel).resolve()
        if not image_dir.exists():
            errors.append(f"Missing {split} image directory: {image_dir}")
            continue
        for image_path in sorted(p for p in image_dir.rglob("*") if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}):
            images_seen += 1
            try:
                with Image.open(image_path) as im:
                    im.verify()
            except Exception as exc:
                errors.append(f"Unreadable image {image_path}: {exc}")
                continue
            label_path = root / "labels" / split / (image_path.stem + ".txt")
            if not label_path.exists():
                errors.append(f"Missing label file: {label_path}")
                continue
            for line_no, line in enumerate(label_path.read_text(encoding="utf-8").splitlines(), 1):
                if not line.strip():
                    continue
                parts = line.split()
                if len(parts) != 5:
                    errors.append(f"{label_path}:{line_no}: expected 5 values")
                    continue
                try:
                    cls = int(parts[0]); vals = list(map(float, parts[1:]))
                    if not 0 <= cls < nclasses: raise ValueError("class id outside names range")
                    if any(v < 0 or v > 1 for v in vals): raise ValueError("normalized box values must be in [0,1]")
                    if vals[2] <= 0 or vals[3] <= 0: raise ValueError("box width/height must be positive")
                    boxes_seen += 1
                except Exception as exc:
                    errors.append(f"{label_path}:{line_no}: {exc}")
    print(f"Images checked: {images_seen}; boxes checked: {boxes_seen}; errors: {len(errors)}")
    for err in errors[:200]: print("ERROR:", err)
    if not images_seen or not boxes_seen or errors: raise SystemExit(1)
    print("Dataset structure and labels passed basic validation. This does not verify annotation quality or class balance.")

if __name__ == "__main__": main()
