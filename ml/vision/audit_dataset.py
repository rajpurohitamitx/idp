"""Audit a YOLO-format dataset before any training.

Checks image readability, matching label files, YOLO box bounds, class IDs,
class balance, and exact-image leakage across train/val/test splits. It does
not certify labels, rights, representativeness, or model safety.
"""
from __future__ import annotations
import argparse, hashlib, json
from collections import Counter
from pathlib import Path
import yaml
from PIL import Image

IMAGE_EXTS = {'.jpg', '.jpeg', '.png', '.webp', '.bmp'}

def sha(path: Path) -> str:
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()

def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('dataset_yaml', type=Path)
    ap.add_argument('--report', type=Path, default=Path('datasets/audit-report.json'))
    args = ap.parse_args()
    cfg = yaml.safe_load(args.dataset_yaml.read_text(encoding='utf-8'))
    root = (args.dataset_yaml.parent / cfg.get('path', '.')).resolve()
    if 'names' not in cfg:
        raise SystemExit('Dataset YAML must define names')
    names_cfg = cfg['names']
    names = {int(k): str(v) for k, v in names_cfg.items()} if isinstance(names_cfg, dict) else dict(enumerate(map(str, names_cfg)))
    if sorted(names) != list(range(len(names))):
        raise SystemExit('Class IDs must be contiguous and start at zero')
    errors, warnings, splits, hashes = [], [], {}, {}
    class_counts, split_counts = Counter(), Counter()
    image_hashes_by_split = Counter()
    for split in ('train', 'val', 'test'):
        rel = cfg.get(split)
        if not rel: continue
        image_dir = (root / rel).resolve()
        if not image_dir.exists():
            errors.append(f'{split}: image directory missing: {image_dir}'); continue
        images = sorted(p for p in image_dir.rglob('*') if p.suffix.lower() in IMAGE_EXTS)
        splits[split] = len(images)
        for image in images:
            try:
                with Image.open(image) as im: im.verify()
                digest = sha(image)
            except Exception as e:
                errors.append(f'{image}: unreadable image ({e})'); continue
            if digest in hashes and hashes[digest] != split:
                errors.append(f'Exact duplicate image leakage: {image} also appears in {hashes[digest]}')
            elif digest in hashes and hashes[digest] == split:
                warnings.append(f'Exact duplicate within {split}: {image}')
            hashes[digest] = split
            image_hashes_by_split[split] += 1
            label = root / 'labels' / split / (image.stem + '.txt')
            if not label.exists():
                errors.append(f'{image}: missing label file {label}'); continue
            for n, line in enumerate(label.read_text(encoding='utf-8').splitlines(), 1):
                if not line.strip(): continue
                p = line.split()
                if len(p) != 5:
                    errors.append(f'{label}:{n}: expected class x_center y_center width height'); continue
                try:
                    cid = int(p[0]); x, y, w, h = map(float, p[1:])
                    if cid not in names: raise ValueError(f'class id {cid} not in names')
                    if not all(0 <= v <= 1 for v in (x,y,w,h)) or w <= 0 or h <= 0:
                        raise ValueError('box coordinates must be normalized to [0,1], with positive width/height')
                    if x-w/2 < -1e-6 or y-h/2 < -1e-6 or x+w/2 > 1+1e-6 or y+h/2 > 1+1e-6:
                        raise ValueError('box extends outside image bounds')
                    class_counts[names[cid]] += 1; split_counts[f'{split}:{names[cid]}'] += 1
                except Exception as e: errors.append(f'{label}:{n}: {e}')
    if not splits.get('train') or not splits.get('val'):
        errors.append('Both train and val splits are required')
    if not class_counts: errors.append('No valid bounding boxes found')
    report = {'dataset_yaml': str(args.dataset_yaml.resolve()), 'class_names': names,
              'images_per_split': splits, 'unique_image_hashes_per_split': dict(image_hashes_by_split), 'boxes_per_class': dict(class_counts),
              'boxes_per_split_and_class': dict(split_counts), 'errors': errors,
              'warnings': warnings,
              'limitations': ['This audit cannot verify annotation correctness, dataset licensing, site diversity, or safety performance.']}
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps(report, indent=2), encoding='utf-8')
    print(json.dumps(report, indent=2))
    return 1 if errors else 0

if __name__ == '__main__': raise SystemExit(main())
