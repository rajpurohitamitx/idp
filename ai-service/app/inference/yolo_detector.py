"""ONNX PPE detector for the SafetyVision YOLOv8 13-class model.

The model is a screening aid only. It is not a certified safety control.
Input images are letterboxed (not stretched), then detections are mapped back
into original image coordinates. Fire/smoke heuristics are deliberately kept
separate from learned PPE classes and must be validated at each site.
"""
import ast
import os
from typing import Dict, List, Mapping

import cv2
import numpy as np

from ..config import settings
from .base import BoundingBox, Detection

# Model-card class order for ayushgupta7777/safetyvision-yolov8 v2.
DEFAULT_NAMES = {
    0: "Fall-Detected", 1: "Gloves", 2: "Goggles", 3: "Hardhat",
    4: "Mask", 5: "NO-Gloves", 6: "NO-Goggles", 7: "NO-Hardhat",
    8: "NO-Mask", 9: "NO-Safety Vest", 10: "No_Harness",
    11: "Person", 12: "Safety Vest",
}
LABELS = {
    "person": "PERSON", "hardhat": "HELMET", "helmet": "HELMET",
    "nohardhat": "NO_HELMET", "nohelmet": "NO_HELMET",
    "safetyvest": "SAFETY_VEST", "vest": "SAFETY_VEST",
    "nosafetyvest": "NO_SAFETY_VEST", "novest": "NO_SAFETY_VEST",
    "gloves": "GLOVES", "nogloves": "NO_GLOVES",
    "goggles": "GOGGLES", "nogoggles": "NO_GOGGLES",
    "mask": "MASK", "nomask": "NO_MASK",
    "falldetected": "FALL_DETECTED", "noharness": "NO_HARNESS",
}


def _normalise_name(value: str) -> str:
    return "".join(ch for ch in value.lower() if ch.isalpha())


def _read_names(session) -> Dict[int, str]:
    metadata = session.get_modelmeta().custom_metadata_map or {}
    raw = metadata.get("names")
    if raw:
        try:
            parsed = ast.literal_eval(raw)
            if isinstance(parsed, dict):
                return {int(k): str(v) for k, v in parsed.items()}
            if isinstance(parsed, (list, tuple)):
                return {i: str(v) for i, v in enumerate(parsed)}
        except (ValueError, SyntaxError, TypeError):
            pass
    return DEFAULT_NAMES.copy()


def letterbox(image: np.ndarray, size: int = 640):
    """Return RGB CHW float input plus scale and padding for reverse mapping."""
    h, w = image.shape[:2]
    scale = min(size / w, size / h)
    nw, nh = int(round(w * scale)), int(round(h * scale))
    resized = cv2.resize(image, (nw, nh), interpolation=cv2.INTER_LINEAR)
    canvas = np.full((size, size, 3), 114, dtype=np.uint8)
    left, top = (size - nw) // 2, (size - nh) // 2
    canvas[top:top + nh, left:left + nw] = resized
    blob = canvas[:, :, ::-1].transpose(2, 0, 1)[None].astype(np.float32) / 255.0
    return blob, scale, left, top


def decode(output: np.ndarray, names: Mapping[int, str], scale: float,
           pad_x: int = 0, pad_y: int = 0, image_width: int = 640,
           image_height: int = 640, conf: float = 0.35,
           iou: float = 0.45) -> List[Detection]:
    """Decode YOLOv8 output shaped (1, 4 + classes, anchors)."""
    if output.ndim != 3 or output.shape[0] != 1:
        raise ValueError(f"Unsupported YOLO output shape: {output.shape}")
    # ONNX exports may expose either (1, channels, anchors) or
    # (1, anchors, channels). Infer orientation from the model class map.
    expected_channels = 4 + len(names)
    raw = output[0]
    if raw.ndim != 2:
        raise ValueError(f"Unsupported YOLO output rank: {raw.shape}")
    if raw.shape[0] == expected_channels:
        pred = raw.T
    elif raw.shape[1] == expected_channels:
        pred = raw
    else:
        raise ValueError(
            f"YOLO output shape {output.shape} does not match {expected_channels} channels "
            f"for {len(names)} classes; verify model export and class metadata"
        )
    if pred.shape[1] < 5:
        raise ValueError(f"YOLO output has too few channels: {pred.shape}")
    scores = pred[:, 4:]
    cls = scores.argmax(axis=1)
    best = scores[np.arange(len(cls)), cls]
    selected = np.where(best >= conf)[0]
    if not len(selected):
        return []

    detections: List[Detection] = []
    for class_id in np.unique(cls[selected]):
        indexes = selected[cls[selected] == class_id]
        raw_name = names.get(int(class_id), "")
        label = LABELS.get(_normalise_name(raw_name))
        if not label:
            continue
        boxes = []
        valid_indexes = []
        for index in indexes:
            cx, cy, bw, bh = map(float, pred[index, :4])
            x1 = (cx - bw / 2 - pad_x) / scale
            y1 = (cy - bh / 2 - pad_y) / scale
            x2 = (cx + bw / 2 - pad_x) / scale
            y2 = (cy + bh / 2 - pad_y) / scale
            x1 = max(0.0, min(float(image_width), x1))
            y1 = max(0.0, min(float(image_height), y1))
            x2 = max(0.0, min(float(image_width), x2))
            y2 = max(0.0, min(float(image_height), y2))
            if x2 <= x1 or y2 <= y1:
                continue
            boxes.append([x1, y1, x2 - x1, y2 - y1])
            valid_indexes.append(index)
        if not boxes:
            continue
        kept = cv2.dnn.NMSBoxes(boxes, [float(best[i]) for i in valid_indexes], conf, iou)
        for k in np.asarray(kept).reshape(-1):
            x, y, w, h = boxes[int(k)]
            detections.append(Detection(label, float(best[valid_indexes[int(k)]]),
                BoundingBox(int(x), int(y), max(1, int(w)), max(1, int(h)))))
    return detections


class YoloDetector:
    name = "safetyvision-yolov8-onnx"
    version = "v2-640"

    def __init__(self, model_path: str, input_size: int = 640):
        import onnxruntime as ort
        weights = os.path.join(model_path, "model.onnx")
        if not os.path.isfile(weights):
            raise FileNotFoundError(f"Missing {weights}. Run: python scripts/get_model.py")
        self.session = ort.InferenceSession(weights, providers=["CPUExecutionProvider"])
        self.input_name = self.session.get_inputs()[0].name
        self.names = _read_names(self.session)
        self.size = input_size
        self.conf = settings.confidence_threshold
        self.iou = settings.iou_threshold

    def detect(self, image: np.ndarray) -> List[Detection]:
        h, w = image.shape[:2]
        blob, scale, pad_x, pad_y = letterbox(image, self.size)
        raw = self.session.run(None, {self.input_name: blob})[0]
        found = decode(raw, self.names, scale, pad_x, pad_y, w, h, self.conf, self.iou)
        # Fire/smoke are not inferred by this PPE-only model.
        return found
