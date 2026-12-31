import os
import sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.inference.heuristic_detector import HeuristicDetector
from app.api.routes import health


def test_heuristic_detector_never_emits_colour_fire_or_smoke():
    import numpy as np
    image = np.zeros((240, 320, 3), dtype=np.uint8)
    found = HeuristicDetector().detect(image)
    assert all(d.type not in {"FIRE", "SMOKE"} for d in found)


def test_health_exposes_unavailable_capabilities():
    payload = health()
    assert payload["capabilities"]["fire_detection"] == "unavailable"
    assert payload["capabilities"]["smoke_detection"] == "unavailable"
    assert payload["capabilities"]["safety_shoes"] == "unavailable"
    assert payload["safetyNotice"]
