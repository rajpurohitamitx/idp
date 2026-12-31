import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware/auth';
import { prisma } from '../config/db';
import { h, ok, notFound, badRequest } from '../utils/http';
import { generateDeviceToken, sha256 } from '../utils/crypto';
import { imageStorage } from '../utils/storage';
import { newId } from '../utils/ids';
import { newPairing, pairingValid } from '../services/device/pairing';

const r = Router();
const find = async (deviceId: string) => {
  const d = await prisma.device.findUnique({ where: { deviceId } });
  if (!d) throw notFound('Unknown device');
  return d;
};

// The device calls this once with its code and receives its own token.
r.post('/claim', rateLimit({ windowMs: 60_000, limit: 10 }), h(async (req, res) => {
  const { deviceId, code } = z.object({ deviceId: z.string(), code: z.string() }).parse(req.body);
  const d = await find(deviceId);
  if (!d.authorized || !pairingValid(d.tokenHash, code)) throw badRequest('Invalid or expired pairing code');
  const token = generateDeviceToken();
  const done = await prisma.device.updateMany({ where: { id: d.id, tokenHash: d.tokenHash }, data: { tokenHash: sha256(token) } });
  if (!done.count) throw badRequest('Pairing code already used');
  ok(res, { deviceToken: token }, 'Paired', 201);
}));

r.use(authenticate, authorize('ADMIN'));

r.get('/dataset.csv', h(async (_req, res) => {
  const rows = await prisma.sensorReading.findMany({ orderBy: { timestamp: 'desc' }, take: 20000, include: { sensor: true } });
  const lines = rows.map((x) => [x.sensor.sensorId, x.timestamp.toISOString(), x.value, x.level, x.isDemo ? 'True' : 'False'].join(','));
  res.type('text/csv').send(['sensorId,timestamp,value,level,isDemo', ...lines].join('\n'));
}));

r.get('/images/:imageId', h(async (req, res) => {
  const img = await prisma.image.findUnique({ where: { imageId: req.params.imageId } });
  if (!img) throw notFound('Unknown image');
  res.type(img.mimeType).send(await imageStorage.read(img.storagePath));
}));

// Issues a new code and immediately revokes the current token.
r.post('/:deviceId/pairing-code', h(async (req, res) => {
  const d = await find(req.params.deviceId);
  const p = newPairing();
  await prisma.device.update({ where: { id: d.id }, data: { tokenHash: p.stored, authorized: true } });
  ok(res, { code: p.code, expiresAt: new Date(p.expires) });
}));

r.get('/:deviceId/diagnostics', h(async (req, res) => {
  const d = await find(req.params.deviceId);
  const sensors = await prisma.sensor.findMany({ where: { deviceId: d.id } });
  const commands = await prisma.deviceCommand.findMany({ where: { deviceId: d.id }, orderBy: { issuedAt: 'desc' }, take: 10 });
  const { tokenHash: _hidden, ...device } = d;
  ok(res, { device, sensors, commands, serverTime: new Date() });
}));

r.post('/:deviceId/commands', h(async (req, res) => {
  const { command } = z.object({ command: z.enum(['TEST_LED', 'TEST_BUZZER', 'RESTART', 'DIAGNOSTICS']) }).parse(req.body);
  const d = await find(req.params.deviceId);
  const c = await prisma.deviceCommand.create({ data: { commandId: newId('CMD'), deviceId: d.id, command, status: 'QUEUED', expiresAt: new Date(Date.now() + 60_000) } });
  ok(res, { commandId: c.commandId, status: c.status }, 'Queued', 202);
}));
export default r;
