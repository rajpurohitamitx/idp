"""Download the public Cognisight PPE dataset archive from Hugging Face.

The dataset card declares CC BY 4.0 and reports 16,014 labelled objects in six
classes. This script preserves the source archive and writes provenance; it does
not independently clear the upstream image rights or validate labels.
"""
from __future__ import annotations
import argparse, hashlib, json, zipfile, shutil
from datetime import datetime, timezone
from pathlib import Path
from huggingface_hub import hf_hub_download

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "datasets" / "downloads" / "cognisight_ppe"
REPO = "cognisightlabs/PPE_Detection"
FILENAME = "PPE.zip"
URL = f"https://huggingface.co/datasets/{REPO}"


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def safe_extract(archive: Path, destination: Path) -> None:
    base = destination.resolve()
    with zipfile.ZipFile(archive) as zf:
        for member in zf.infolist():
            target = (destination / member.filename).resolve()
            if target != base and base not in target.parents:
                raise SystemExit(f"Unsafe archive path rejected: {member.filename}")
        zf.extractall(destination)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--extract", action="store_true", help="extract after download")
    parser.add_argument("--confirm-license", action="store_true", help="confirm you reviewed the current dataset card and source lineage")
    args = parser.parse_args()
    if not args.confirm_license:
        raise SystemExit("Review the current dataset card and rights first; then pass --confirm-license")
    DATA.mkdir(parents=True, exist_ok=True)
    archive = Path(hf_hub_download(repo_id=REPO, repo_type="dataset", filename=FILENAME))
    stored = DATA / FILENAME
    if archive.resolve() != stored.resolve():
        shutil.copy2(archive, stored)
    record = {
        "source_id": "cognisight_ppe", "source_url": URL,
        "repository": REPO, "filename": FILENAME,
        "declared_license": "CC BY 4.0 (dataset card; verify source lineage and attribution)",
        "downloaded_at_utc": datetime.now(timezone.utc).isoformat(),
        "archive_path": str(stored.relative_to(ROOT)), "sha256": sha256(stored),
        "reported_labelled_objects": 16014,
        "classes_reported": ["vest", "safety_shoe", "mask", "helmet", "goggles", "gloves"],
    }
    manifest = DATA / "download-manifest.json"
    manifest.write_text(json.dumps(record, indent=2), encoding="utf-8")
    if args.extract:
        safe_extract(stored, DATA / "extracted")
    print(json.dumps(record, indent=2))
    print("Next: inspect the extracted structure, class IDs, labels, duplicates, splits and per-image rights before training.")


if __name__ == "__main__":
    main()
