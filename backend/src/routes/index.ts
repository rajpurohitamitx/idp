import { Router } from 'express';
import hardware from './hardware';
import { sweepOfflineDevices } from '../services/device/deviceService';
import auth from './auth';
import users from './users';
import devices from './devices';
import cameras from './cameras';
import images from './images';
import sensors from './sensors';
import sensorsV1 from './sensorsV1';
import access from './access';
import accessEventsV1 from './access-events-v1';
import workers from './workers';
import zones from './zones';
import hazards from './hazards';
import alerts from './alerts';
import incidents from './incidents';
import analytics from './analytics';
import settings from './settings';
import audit from './audit';
import health from './health';
import demo from './demo';

const r = Router();
// Serverless hosts never run server.ts, so also sweep for offline devices when the app is read.
let lastSweep = 0;
r.use(async (req, _res, next) => {
  if (req.method === 'GET' && Date.now() - lastSweep > 15_000) {
    lastSweep = Date.now();
    await sweepOfflineDevices().catch(() => undefined);
  }
  next();
});
r.use('/auth', auth);
r.use('/users', users);
r.use('/devices', devices);
r.use('/cameras', cameras);
r.use('/images', images);
r.use('/sensors', sensors);
r.use('/access-events', access);
r.use('/workers', workers);
r.use('/restricted-zones', zones);
r.use('/hazards', hazards);
r.use('/alerts', alerts);
r.use('/incidents', incidents);
r.use('/analytics', analytics);
r.use('/settings', settings);
r.use('/audit-logs', audit);
r.use('/health', health);
r.use('/demo', demo);
r.use('/v1/hardware', hardware);
r.use('/v1/devices', devices);
r.use('/v1/cameras', cameras);
r.use('/v1/sensors', sensorsV1);
r.use('/v1/access-events', accessEventsV1);
export default r;
