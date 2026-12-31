#!/usr/bin/env python3
"""Bridge an RTSP/IP camera to Industrial Guardian from a PC or edge gateway.

The bridge must run on a computer that can reach both the camera on the local
network and the Industrial Guardian API. It does not expose the camera to the
public internet. Install: pip install opencv-python requests
"""
import argparse
import os
import time
from datetime import datetime, timezone

import cv2
import requests


def utc_now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--backend", required=True, help="Base URL, e.g. https://your-project.vercel.app")
    p.add_argument("--token", default=os.getenv("IG_DEVICE_TOKEN"), help="Camera gateway device token; prefer IG_DEVICE_TOKEN env var")
    p.add_argument("--device-id", required=True, help="Registered camera gateway device ID")
    p.add_argument("--camera-id", required=True, help="Camera ID registered under that gateway")
    p.add_argument("--rtsp-url", default=os.getenv("IG_RTSP_URL"), help="RTSP URL; prefer IG_RTSP_URL env var")
    p.add_argument("--interval", type=float, default=5.0)
    p.add_argument("--jpeg-quality", type=int, default=82)
    p.add_argument("--timeout", type=float, default=15.0)
    args = p.parse_args()
    if not args.token or not args.rtsp_url:
        p.error("--token/IG_DEVICE_TOKEN and --rtsp-url/IG_RTSP_URL are required")
    backend = args.backend.rstrip("/")
    headers = {"Authorization": f"Bearer {args.token}"}
    session = requests.Session()
    capture = None
    last_heartbeat = 0.0
    print(f"Industrial Guardian RTSP bridge: {args.camera_id} -> {backend}; Ctrl+C to stop")
    try:
        while True:
            if capture is None or not capture.isOpened():
                if capture:
                    capture.release()
                capture = cv2.VideoCapture(args.rtsp_url, cv2.CAP_FFMPEG)
                capture.set(cv2.CAP_PROP_BUFFERSIZE, 1)
                if not capture.isOpened():
                    print("RTSP stream unavailable; retrying in 5 seconds")
                    time.sleep(5)
                    continue
                print("RTSP stream connected")
            ok, frame = capture.read()
            if not ok or frame is None:
                print("Frame read failed; reconnecting")
                capture.release()
                capture = None
                time.sleep(2)
                continue
            ok, encoded = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, args.jpeg_quality])
            if not ok:
                print("JPEG encoding failed; skipping frame")
                time.sleep(args.interval)
                continue
            data = {"cameraId": args.camera_id, "deviceId": args.device_id, "timestamp": utc_now()}
            files = {"image": ("frame.jpg", encoded.tobytes(), "image/jpeg")}
            try:
                response = session.post(f"{backend}/api/images/analyze", headers=headers, data=data, files=files, timeout=args.timeout)
                if response.ok:
                    payload = response.json().get("data", {})
                    print(f"{utc_now()} image accepted: {payload.get('overallResult', 'processed')} | hazards={payload.get('hazardsCreated', 0)}")
                else:
                    print(f"Upload rejected HTTP {response.status_code}: {response.text[:300]}")
                if time.monotonic() - last_heartbeat >= 30:
                    device_hb = session.post(
                        f"{backend}/api/devices/heartbeat",
                        headers=headers,
                        json={"deviceId": args.device_id, "timestamp": utc_now(), "firmwareVersion": "rtsp-bridge-1.0", "uptimeSeconds": int(time.monotonic())},
                        timeout=args.timeout,
                    )
                    camera_hb = session.post(f"{backend}/api/cameras/{args.camera_id}/heartbeat", headers=headers, timeout=args.timeout)
                    print(f"Gateway heartbeat HTTP {device_hb.status_code}; camera heartbeat HTTP {camera_hb.status_code}")
                    last_heartbeat = time.monotonic()
            except requests.RequestException as exc:
                print(f"Backend connection error: {exc}")
            time.sleep(max(0.5, args.interval))
    except KeyboardInterrupt:
        print("Stopped by operator")
    finally:
        if capture:
            capture.release()
        session.close()


if __name__ == "__main__":
    main()
