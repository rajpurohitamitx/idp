# Vision training protocol

## Current status

No third-party image dataset or trained checkpoint is bundled with this release. The Roboflow downloader in `download_public_datasets.py` requires a user API key; this execution environment has no Roboflow credential and its container runtime has no outbound network. Therefore no genuine image-model training or accuracy claim is made in this build.

## Required sequence

1. Obtain written permission/verify current licence and attribution requirements for every dataset and every pretrained checkpoint.
2. Download each dataset into its own folder; never merge class IDs by position.
3. Inspect each `data.yaml`, label definitions, image provenance, and train/val/test split methodology.
4. Run `python ml/vision/audit_dataset.py path/to/data.yaml --report datasets/<name>-audit.json`.
5. Visually sample labels, remove duplicates, and split by site/video/worker/session before training. Exact duplicate detection is automated; near-duplicate and source leakage still require review.
6. Train PPE and fire/smoke models separately until a documented taxonomy and balanced merged dataset are established.
7. Evaluate on a held-out site/camera/time period. Report per-class precision, recall, mAP50, mAP50-95, confusion matrix, false-negative rate, and confidence intervals. Select thresholds against site-specific risk requirements.
8. Run shadow mode at a real site, compare alerts with human-reviewed ground truth, then conduct a formal safety review before operational use.

## Example commands

```bash
pip install -r ml/vision/requirements-training.txt
python ml/vision/audit_dataset.py datasets/downloads/ppe_hardhat_vest/data.yaml
python ml/vision/train_detector.py --data datasets/downloads/ppe_hardhat_vest/data.yaml --epochs 100
```

Training requires an installed compatible PyTorch/Ultralytics stack and sufficient compute. The existing Ultralytics-based training path is AGPL-3.0 by default; a closed-source commercial deployment requires a separately reviewed commercial licence or a different independently licensed stack. Dataset licences do not license the training framework or model weights.

Fire/smoke model output must not replace certified fire alarm systems. This software is advisory only until independently validated.
