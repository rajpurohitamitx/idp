import { prisma } from '../../config/db';
import { newId } from '../../utils/ids';
import { ingestAccessEvent } from '../access/accessService';
import { createHazard } from '../hazard/hazardService';
import { emit } from '../../sockets';

/** Create the complete, clearly-labelled demo fixture. Safe to call repeatedly. */
export async function seedDemoData() {
  const now = new Date();
  const device = await prisma.device.upsert({
    where: { deviceId: 'DEMO-ESP32-001' },
    update: { name: 'Demo Safety Controller', status: 'ONLINE', lastHeartbeat: now, isDemo: true },
    create: { deviceId: 'DEMO-ESP32-001', name: 'Demo Safety Controller', type: 'SENSOR_CONTROLLER', location: 'Production Floor A', status: 'ONLINE', lastHeartbeat: now, isDemo: true },
  });
  const camera = await prisma.camera.upsert({
    where: { cameraId: 'DEMO-CAMERA-04' },
    update: { name: 'Camera 04', location: 'Production Floor A', status: 'ONLINE', deviceId: device.id, isDemo: true, lastHeartbeat: now },
    create: { cameraId: 'DEMO-CAMERA-04', name: 'Camera 04', location: 'Production Floor A', status: 'ONLINE', deviceId: device.id, isDemo: true, lastHeartbeat: now },
  });
  const entryCamera = await prisma.camera.upsert({
    where: { cameraId: 'DEMO-CAMERA-ENTRY' },
    update: { name: 'Entry Gate Camera', location: 'Main Entrance', status: 'ONLINE', deviceId: device.id, isEntryCamera: true, isDemo: true, lastHeartbeat: now },
    create: { cameraId: 'DEMO-CAMERA-ENTRY', name: 'Entry Gate Camera', location: 'Main Entrance', status: 'ONLINE', deviceId: device.id, isEntryCamera: true, isDemo: true, lastHeartbeat: now },
  });
  const gas = await prisma.sensor.upsert({ where: { sensorId: 'DEMO-GAS-01' }, update: { deviceId: device.id, isDemo: true }, create: { sensorId: 'DEMO-GAS-01', name: 'Gas Sensor 01', type: 'GAS', unit: 'ppm', location: 'Chemical Area', warningThreshold: 40, criticalThreshold: 70, deviceId: device.id, status: 'ONLINE', isDemo: true } });
  const temp = await prisma.sensor.upsert({ where: { sensorId: 'DEMO-TEMP-01' }, update: { deviceId: device.id, isDemo: true }, create: { sensorId: 'DEMO-TEMP-01', name: 'Temperature Sensor 01', type: 'TEMPERATURE', unit: 'C', location: 'Production Floor A', warningThreshold: 45, criticalThreshold: 60, deviceId: device.id, status: 'ONLINE', isDemo: true } });
  const elec = await prisma.sensor.upsert({ where: { sensorId: 'DEMO-ELEC-01' }, update: { deviceId: device.id, isDemo: true }, create: { sensorId: 'DEMO-ELEC-01', name: 'Electrical Monitor 01', type: 'ELECTRICAL', unit: 'A', location: 'Panel Room', warningThreshold: 15, criticalThreshold: 25, rateOfChangeLimit: 10, deviceId: device.id, status: 'ONLINE', isDemo: true } });
  const smoke = await prisma.sensor.upsert({ where: { sensorId: 'DEMO-SMOKE-01' }, update: { deviceId: device.id, isDemo: true }, create: { sensorId: 'DEMO-SMOKE-01', name: 'Smoke Sensor 01', type: 'SMOKE', unit: 'pct_obscuration', location: 'Production Floor A', warningThreshold: 20, criticalThreshold: 40, deviceId: device.id, status: 'ONLINE', isDemo: true } });
  const worker = await prisma.worker.upsert({ where: { employeeId: 'DEMO-EMP-001' }, update: { name: 'Demo Worker', rfidUid: 'DEMOA1B2C3', isDemo: true }, create: { employeeId: 'DEMO-EMP-001', name: 'Demo Worker', department: 'Production', designation: 'Technician', rfidUid: 'DEMOA1B2C3', isDemo: true } });

  const zoneExists = await prisma.restrictedZone.findFirst({ where: { name: 'Chemical Storage', cameraId: camera.id, isDemo: true } });
  if (!zoneExists) await prisma.restrictedZone.create({ data: { name: 'Chemical Storage', location: 'Chemical Area', cameraId: camera.id, active: true, isDemo: true } });

  // Seed a small historical series directly. These are demo-only rows and do
  // not pass through the live-device ingestion path.
  const series = [30, 31, 31, 32, 31, 30, 31, 32];
  const base = Date.now() - 20 * 60_000;
  for (let i = 0; i < series.length; i++) {
    const eventId = `DEMO-SEED-TEMP-${i}`;
    await prisma.sensorReading.upsert({
      where: { eventId },
      update: {},
      create: { eventId, sensorId: temp.id, value: series[i], rawValue: series[i], unit: 'C', timestamp: new Date(base + i * 90_000), level: 'NORMAL', isDemo: true },
    });
  }
  return { device: device.deviceId, cameras: [camera.cameraId, entryCamera.cameraId], sensors: [gas.sensorId, temp.sensorId, elec.sensorId, smoke.sensorId], worker: worker.employeeId, note: 'Demo records only; no user accounts were created.' };
}

export async function simulatePpeViolation() {
  await seedDemoData();
  const camera = await prisma.camera.findUniqueOrThrow({ where: { cameraId: 'DEMO-CAMERA-04' } });
  // No fake image file is written: the simulation is an event record, not a
  // claim that a real camera frame or AI inference occurred.
  const ppe = await prisma.pPECheck.create({
    data: { cameraId: camera.cameraId, purpose: 'MONITORING', result: 'VIOLATION', items: { helmet: 'MISSING', vest: 'PRESENT', gloves: 'PRESENT', shoes: 'PRESENT', goggles: 'UNKNOWN', mask: 'UNKNOWN', harness: 'UNKNOWN' }, isDemo: true },
  });
  const result = await createHazard({ type: 'NO_HELMET', severity: 'HIGH', location: camera.location, source: 'CAMERA', cameraId: camera.id, confidence: 0.93, details: { isDemo: true, simulation: 'synthetic-ppe-event', ppeCheckId: ppe.id } });
  emit('image_analysis_complete', { cameraId: camera.cameraId, location: camera.location, overallResult: 'VIOLATION', detections: [{ type: 'NO_HELMET', confidence: 0.93 }], isDemo: true, synthetic: true });
  return { ppeCheckId: ppe.id, ...result, message: 'Synthetic PPE event created; no real image or AI inference was used.' };
}

export async function simulateSmokeAndGasFusion() {
  await seedDemoData();
  const smoke = await prisma.sensor.findUniqueOrThrow({ where: { sensorId: 'DEMO-SMOKE-01' } });
  const camera = await prisma.camera.findUniqueOrThrow({ where: { cameraId: 'DEMO-CAMERA-04' } });
  const now = new Date();
  const value = 45;
  await prisma.sensorReading.create({ data: { eventId: newId('DEMO-READ'), sensorId: smoke.id, value, rawValue: value, unit: smoke.unit, timestamp: now, level: 'WARNING', isDemo: true } });
  await prisma.sensor.update({ where: { id: smoke.id }, data: { status: 'ONLINE', lastReadingAt: now, lastValue: value } });
  emit('sensor_update', { sensorId: smoke.sensorId, value, unit: smoke.unit, level: 'WARNING', timestamp: now, isDemo: true });
  const sensorHazard = await createHazard({ type: 'SMOKE', severity: 'HIGH', location: camera.location, source: 'SENSOR', sensorId: smoke.id, confidence: 0.9, details: { isDemo: true, simulation: 'synthetic-sensor-smoke' } });
  const cameraHazard = await createHazard({ type: 'SMOKE', severity: 'HIGH', location: camera.location, source: 'CAMERA', cameraId: camera.id, confidence: 0.91, details: { isDemo: true, simulation: 'synthetic-camera-smoke' } });
  return { sensorHazard, cameraHazard, message: 'Synthetic sensor and camera evidence correlated; no real sensor or camera was used.' };
}

export async function simulateAccessAndEntry() {
  await seedDemoData();
  const worker = await prisma.worker.findUniqueOrThrow({ where: { employeeId: 'DEMO-EMP-001' } });
  return ingestAccessEvent({ eventId: newId('DEMO-ACCESS'), deviceId: 'DEMO-ESP32-001', readerId: 'DEMO-RFID-001', rfidUid: worker.rfidUid!, timestamp: new Date(), isDemo: true });
}

export async function simulateDeviceHeartbeat() {
  await seedDemoData();
  const device = await prisma.device.update({ where: { deviceId: 'DEMO-ESP32-001' }, data: { status: 'ONLINE', lastHeartbeat: new Date(), lastCommunication: new Date(), isDemo: true } });
  emit('device_status', { deviceId: device.deviceId, status: 'ONLINE', isDemo: true });
  return { deviceId: device.deviceId, status: device.status, message: 'Synthetic heartbeat recorded; no physical controller was contacted.' };
}
