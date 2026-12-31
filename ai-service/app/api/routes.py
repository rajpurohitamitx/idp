import time
import uuid
from fastapi import APIRouter, UploadFile, Form, File, HTTPException
from ..config import settings
from ..preprocessing.image_io import decode_image
from ..postprocessing.format import to_json
from ..inference.factory import build_detector

router = APIRouter()
_detector = build_detector()


@router.get("/health")
def health():
    # Heuristic mode is intentionally reported as degraded: it is not a
    # trained PPE/hazard model and must never look production-ready.
    trained = _detector.name != "heuristic-opencv"
    capabilities = {
        "ppe_detection": "pretrained_model_loaded_unvalidated" if trained else "heuristic_only",
        "fall_detection": "single_frame_class_unvalidated" if trained else "unavailable",
        "fire_detection": "unavailable",
        "smoke_detection": "unavailable",
        "safety_shoes": "unavailable",
        "restricted_zones": "zone_configuration_only",
        "opencv_preprocessing": "available",
    }
    return {
        "success": True,
        "status": "healthy" if trained else "degraded",
        "ready": True,
        "model": _detector.name,
        "modelVersion": _detector.version,
        "trainedModelLoaded": trained,
        "capabilities": capabilities,
        "safetyNotice": "Decision support only; not a certified safety control.",
        "timestamp": time.time(),
    }


@router.post("/analyze")
async def analyze(image: UploadFile = File(...), imageId: str | None = Form(default=None)):
    if image.content_type not in {"image/jpeg", "image/png", "image/webp"}:
        raise HTTPException(status_code=415, detail="Only JPEG, PNG and WebP images are accepted")
    raw = await image.read(settings.max_upload_bytes + 1)
    if not raw:
        raise HTTPException(status_code=400, detail="Image is empty")
    if len(raw) > settings.max_upload_bytes:
        raise HTTPException(status_code=413, detail="Image exceeds configured upload limit")
    t0 = time.time()
    frame = decode_image(raw)
    detections = _detector.detect(frame)
    return {
        "imageId": imageId or f"IMG-{uuid.uuid4().hex[:10].upper()}",
        "modelName": _detector.name, "modelVersion": _detector.version,
        "processingTimeMs": int((time.time() - t0) * 1000),
        "detections": to_json(detections),
        "trainedModelLoaded": _detector.name != "heuristic-opencv",
        "capabilities": {
            "ppe_detection": "model_loaded" if _detector.name != "heuristic-opencv" else "heuristic_only",
            "fire_detection": "unavailable",
            "smoke_detection": "unavailable",
            "safety_shoes": "unavailable",
        },
    }
