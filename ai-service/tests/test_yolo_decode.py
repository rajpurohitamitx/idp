import numpy as np
from app.inference.yolo_detector import decode, letterbox, DEFAULT_NAMES


def test_decodes_maps_and_suppresses_duplicates():
    out = np.zeros((1, 6, 3), dtype=np.float32)
    out[0, :4, 0] = [100, 100, 40, 40]
    out[0, :4, 1] = [101, 101, 40, 40]
    out[0, 4, 0], out[0, 4, 1] = 0.9, 0.8
    out[0, 5, 2] = 0.1
    found = decode(out, {0: "NO-Hardhat", 1: "Person"}, 0.5,
                   image_width=400, image_height=200, conf=0.4)
    assert [d.type for d in found] == ["NO_HELMET"]
    assert found[0].boundingBox.x == 160
    assert found[0].boundingBox.width == 80


def test_default_model_class_map_covers_all_13_classes():
    assert len(DEFAULT_NAMES) == 13
    assert decode(np.zeros((1, 17, 2), dtype=np.float32), DEFAULT_NAMES, 1.0) == []


def test_letterbox_preserves_aspect_ratio_and_returns_padding():
    image = np.zeros((300, 600, 3), dtype=np.uint8)
    blob, scale, pad_x, pad_y = letterbox(image, 640)
    assert blob.shape == (1, 3, 640, 640)
    assert scale == 640 / 600
    assert pad_x == 0
    assert pad_y > 0


def test_decodes_transposed_anchor_major_output():
    # Same six-channel toy output as above, but exported as (1, anchors, channels).
    out = np.zeros((1, 2, 6), dtype=np.float32)
    out[0, 0, :4] = [320, 320, 80, 80]
    out[0, 0, 4] = 0.95
    found = decode(out, {0: "Hardhat", 1: "Person"}, 1.0,
                   image_width=640, image_height=640, conf=0.4)
    assert len(found) == 1
    assert found[0].type == "HELMET"


def test_rejects_output_with_unexpected_class_dimension():
    import pytest
    with pytest.raises(ValueError, match="does not match"):
        decode(np.zeros((1, 15, 10), dtype=np.float32), DEFAULT_NAMES, 1.0)
