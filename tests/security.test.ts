import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';

vi.hoisted(() => { process.env.DATABASE_URL = 'postgresql://x'; process.env.JWT_SECRET = 'x'.repeat(40); });
vi.mock('../src/config/db', () => ({ prisma: {
  device: { findFirst: vi.fn(async () => ({ id: '1', deviceId: 'ESP32-001' })), findMany: vi.fn(async () => []), update: vi.fn(async () => ({})) },
  camera: { findMany: vi.fn(async () => []), findUnique: vi.fn(async () => ({ deviceId: 'other' })) },
  sensor: { findUnique: vi.fn(async () => ({ device: { deviceId: 'OTHER' } })) },
  systemSetting: { findMany: vi.fn(async () => []), findUnique: vi.fn(async () => null) },
} }));
import { createApp } from '../src/app';

const app = createApp();
const auth = { Authorization: 'Bearer igd_test' };

describe('hardware security', () => {
  it('rejects a heartbeat without a token', async () => {
    expect((await request(app).post('/api/v1/devices/heartbeat').send({ deviceId: 'ESP32-001' })).status).toBe(401);
  });
  it('rejects config and camera heartbeat without a token', async () => {
    expect((await request(app).get('/api/v1/devices/ESP32-001/config')).status).toBe(401);
    expect((await request(app).post('/api/cameras/C1/heartbeat')).status).toBe(401);
  });
  it('rejects a camera owned by another device', async () => {
    expect((await request(app).post('/api/cameras/C1/heartbeat').set(auth)).status).toBe(403);
  });
  it('rejects readings for another device\'s sensor', async () => {
    const res = await request(app).post('/api/v1/sensors/readings').set(auth).send({ deviceId: 'ESP32-001', readings: [{ eventId: 'e-1', sensorId: 'S1', value: 1, timestamp: new Date().toISOString() }] });
    expect(res.body.data).toMatchObject({ accepted: 0, rejected: 1 });
  });
});
