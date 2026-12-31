#!/usr/bin/env python3
"""Check a registered device token and optionally submit one real sensor test reading."""
import argparse
from datetime import datetime, timezone
import os
import uuid
import requests


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--backend', required=True, help='Base URL, e.g. https://your-project.vercel.app')
    p.add_argument('--device-id', required=True)
    p.add_argument('--token', default=os.getenv('IG_DEVICE_TOKEN'))
    p.add_argument('--sensor-id', help='Optional already-registered sensor ID to test')
    p.add_argument('--value', type=float, help='Value in the registered sensor unit; use only a known test/reference input')
    p.add_argument('--unit', help='Unit matching the registered sensor')
    args = p.parse_args()
    if not args.token:
        p.error('Pass --token or set IG_DEVICE_TOKEN')
    base = args.backend.rstrip('/')
    headers = {'Authorization': f'Bearer {args.token}'}
    now = datetime.now(timezone.utc).isoformat(timespec='seconds').replace('+00:00', 'Z')
    heartbeat = requests.post(f'{base}/api/devices/heartbeat', headers=headers, json={
        'deviceId': args.device_id, 'timestamp': now, 'firmwareVersion': 'connection-check-1.0', 'uptimeSeconds': 1,
    }, timeout=15)
    print('Heartbeat:', heartbeat.status_code, heartbeat.text[:500])
    if not heartbeat.ok:
        raise SystemExit('Device authentication/heartbeat failed. Check device ID, token, backend URL and deployment.')
    print('Device token and heartbeat accepted.')
    if args.sensor_id:
        if args.value is None or not args.unit:
            p.error('--sensor-id requires --value and --unit')
        event_id = 'IG-CHECK-' + uuid.uuid4().hex[:16]
        result = requests.post(f'{base}/api/v1/sensors/readings', headers=headers, json={
            'deviceId': args.device_id,
            'readings': [{'eventId': event_id, 'sensorId': args.sensor_id, 'value': args.value, 'unit': args.unit, 'timestamp': now}],
        }, timeout=15)
        print('Sensor test:', result.status_code, result.text[:1000])
        if not result.ok:
            raise SystemExit('Sensor test failed. Verify sensor ID, controller association and unit.')


if __name__ == '__main__':
    main()
