# Demo simulations: deployment and troubleshooting

Demo actions are synthetic test events. They are not physical sensor readings, camera frames, verified AI detections, or evidence of a real safety incident.

## How to use

1. Set `DEMO_MODE_ENABLED=true` in the Vercel environment used by the deployed API.
2. Redeploy after changing the environment variable.
3. Sign in with an Admin account.
4. Open Settings and use any individual simulation. Each simulation now ensures its own demo fixtures exist, so it does not depend on clicking **Seed Demo Data** first.
5. **Run All Simulations** seeds fixtures and runs PPE, fusion, RFID access and heartbeat scenarios in sequence.

All synthetic records are marked `isDemo=true` where the relevant model supports it. Demo worker records do not create login accounts.

## If an action fails

The API now returns specific safe error codes for common database failures:

- `DATABASE_SCHEMA_MISMATCH`: the deployed Prisma schema and database schema differ. Check the Vercel Build Logs for `prisma db push` and verify `DATABASE_URL` is the intended database connection string.
- `DATABASE_UNAVAILABLE`: the deployed API cannot reach the database. Check `DATABASE_URL` and provider availability.
- `CONFLICT` / `RELATION_CONFLICT`: an identifier already exists or a referenced record is still linked.
- `FORBIDDEN`: the request is not authenticated as an Admin.
- `Demo mode is disabled`: `DEMO_MODE_ENABLED=true` is missing from the environment used by the API deployment, or the deployment was not restarted after changing it.

For any remaining `INTERNAL_ERROR`, open Vercel → Project → Logs, filter to the failed `/api/demo/...` request, and inspect the associated server error stack. The API response may include a request ID to correlate the log entry.

## What each scenario creates

- **PPE violation:** a synthetic PPE check and a `NO_HELMET` hazard, alert and incident. No fake image file or AI inference is created.
- **Fusion hazard:** synthetic smoke sensor telemetry plus camera evidence in the same location/time window, sent through the existing hazard correlation engine.
- **RFID access:** a synthetic access log for the demo worker/card.
- **Device heartbeat:** a synthetic heartbeat update for the demo controller.

The simulations are intended for software workflow testing only. They must never be used to validate real-world safety performance.
