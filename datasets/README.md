# Industrial Guardian — dataset acquisition and provenance

This folder intentionally contains **no copied third-party images**. The project keeps source links, licence notes and reproducible download steps instead of silently redistributing datasets whose terms may change or require account access.

## Approved public starting sources (verify terms again before each use)

| ID | Scope | Published size | Published licence | Access | Use in this project |
|---|---|---:|---|---|---|
| `ppe_hardhat_vest` | Hardhat and safety-vest object detection | 22,068 images | CC BY 4.0 (as stated on the dataset page) | Roboflow account/API key required | PPE training seed; audit class names and annotations after download |
| `fire_smoke_small` | Fire and smoke object detection | 855 images | CC BY 4.0 (as stated on the dataset page) | Roboflow account/API key required | Research/seed set only; too small by itself for safety-critical deployment |
| `construction_ppe_ultralytics` | Construction PPE, people, forklifts and PPE/missing-PPE classes | 1,000 images | CC BY 4.0 (as stated in the dataset documentation) | Official Ultralytics dataset documentation | Candidate additional PPE source; reconcile taxonomy before combining |

Dataset pages:
- https://universe.roboflow.com/ppe-kit-detection/hardhat-safetyvest/dataset/1
- https://universe.roboflow.com/data2/fire-smoke-detection-ua3dm/dataset/1
- https://github.com/ultralytics/ultralytics/blob/main/docs/en/datasets/detect/construction-ppe.md

### Important exclusions / licence cautions

- MVTec AD and MVTec AD 2 are CC BY-NC-SA 4.0. Their terms prohibit commercial use. Do **not** use them to train a commercial Industrial Guardian model unless you obtain separate written permission/licensing from the rights holder.
- The existing SafetyVision YOLOv8 ONNX weights and Ultralytics training stack have AGPL-3.0 obligations according to their published materials. For a proprietary/commercial deployment, obtain an appropriate commercial licence or replace the stack with a separately reviewed permissively licensed architecture and weights. Dataset CC BY 4.0 does not change model/code licensing.
- A dataset being publicly viewable or downloadable does not mean its images may be used for any purpose. Preserve attribution and source/version records. Review all terms before redistribution or customer deployment.

## Additional PPE dataset acquisition

The Cognisight PPE dataset card declares CC BY 4.0 and reports 16,014 labelled objects across six PPE classes (vest, safety shoe, mask, helmet, goggles and gloves). Its image count is not specified in the card, and source lineage still needs review. To acquire the published archive (approximately 668 MB at the time reviewed), install the training requirements and run:

```bash
python ml/vision/download_hf_ppe.py --confirm-license --extract
```

The script saves the original archive, SHA-256 and a local provenance manifest. It does not verify every image's rights or label quality. See `catalog.json`.

## Download

1. Create a Roboflow account and an API key. Keep the key in an environment variable; never commit it.
2. From `idp-main/`, install `pip install -r ml/vision/requirements-training.txt`.
3. Set `ROBOFLOW_API_KEY` in your shell, then run:

```bash
python ml/vision/download_public_datasets.py --source ppe_hardhat_vest --confirm-licenses
python ml/vision/download_public_datasets.py --source fire_smoke_small --confirm-licenses
```

The script records source, version, declared licence, download time and local path in `datasets/provenance.json`. It does not merge datasets or rewrite labels because their taxonomies can differ. Review each downloaded `data.yaml` and inspect labels visually before training.

## Training policy

- Never merge class IDs based only on similar names. Check the actual annotation definitions.
- Split by source video/site/worker/session, not adjacent frames, to prevent leakage.
- Keep a held-out test set that is never used for training or threshold tuning.
- Report per-class precision, recall, mAP, confusion matrix and especially false-negative rates.
- The small fire/smoke source is not sufficient evidence of reliable fire detection. Keep certified independent fire detection and alarm systems in place.
- Do not use generated/synthetic images as the only evidence of real-world performance.

## Additional public sources reviewed in V10

- **D-Fire:** the repository LICENSE states CC0 for the collection, but the README explicitly warns that third-party images remain subject to their original providers' terms. Treat it as a source requiring per-image/source rights review, not blanket commercial clearance. See `ADDITIONAL-DATASETS.md`.
- **Google Open Images:** annotation files are CC BY 4.0, but the repository describes image-level licence metadata and recommends checking each image's licence. It is a broad general dataset, not a PPE bounding-box corpus. See `ADDITIONAL-DATASETS.md`.
- **SH17 and MVTec AD/AD2:** remain excluded from commercial training under their stated non-commercial terms unless separate permission is obtained.

No third-party data was downloaded in this environment. The network runtime cannot resolve external hosts, and no Roboflow API key was supplied. `provenance.json` intentionally remains empty rather than recording fictional downloads.
