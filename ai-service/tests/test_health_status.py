import os
import sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

from app.api.routes import health


def test_health_never_labels_heuristic_as_fully_healthy():
    result = health()
    assert result["success"] is True
    assert result["ready"] is True
    assert result["trainedModelLoaded"] is False
    assert result["status"] == "degraded"
    assert "certified safety control" in result["safetyNotice"]
