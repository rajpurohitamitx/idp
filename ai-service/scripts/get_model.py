"""Download the published 640px ONNX PPE model without installing PyTorch.

Model card: https://huggingface.co/ayushgupta7777/safetyvision-yolov8
Weights are AGPL-3.0. Review licensing before proprietary/commercial deployment.
"""
from pathlib import Path
from huggingface_hub import hf_hub_download
import shutil

REPO = "ayushgupta7777/safetyvision-yolov8"
FILENAME = "v2/best_640.onnx"
DEST = Path(__file__).resolve().parents[1] / "models" / "model.onnx"


def main():
    DEST.parent.mkdir(parents=True, exist_ok=True)
    cached = hf_hub_download(repo_id=REPO, filename=FILENAME)
    shutil.copy2(cached, DEST)
    print(f"Model saved: {DEST}")
    print("Set MODEL_BACKEND=yolo and MODEL_PATH=./models")
    print("IMPORTANT: AGPL-3.0 model. Review obligations before commercial/proprietary use.")


if __name__ == "__main__":
    main()
