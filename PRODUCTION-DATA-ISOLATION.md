# Production data isolation

The production UI and analytics must never treat demo fixtures as physical facility data.

- Production list APIs exclude rows with `isDemo = true` for devices, cameras, sensors, workers, restricted zones, access logs, alerts, hazards and incidents.
- Sensor history and dashboard latest telemetry exclude demo readings and readings belonging to demo sensors.
- Dashboard counts and analytics exclude demo alerts, hazards, incidents, PPE checks, devices, cameras and sensors.
- An empty PPE sample is returned as unavailable (`null`), not 0% compliance.
- Demo records are retained in the database for audit/reuse but are hidden from normal production views. Do not reset or truncate the database to hide them.

Set `DEMO_MODE_ENABLED=false` in the Vercel Production environment and redeploy. This blocks future demo actions. The `isDemo=false` query filters in this release hide existing demo fixtures from production views without deleting genuine records.

The sidebar's "Platform API connected" status only means the web app can reach its backend. It does not mean any physical camera, sensor or controller is connected. Hardware availability must be determined from device heartbeats and actual telemetry.
