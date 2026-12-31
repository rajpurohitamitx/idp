from ..config import settings
from .base import Detector
from .heuristic_detector import HeuristicDetector


def build_detector() -> Detector:
    backend = settings.model_backend.strip().lower()
    if backend == "yolo":
        from .yolo_detector import YoloDetector
        return YoloDetector(settings.model_path)
    if backend == "heuristic":
        return HeuristicDetector()
    raise ValueError(f"Unsupported MODEL_BACKEND={settings.model_backend!r}; use 'heuristic' or 'yolo'")
