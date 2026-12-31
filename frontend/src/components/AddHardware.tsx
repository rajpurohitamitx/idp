import { useState, type FormEvent } from 'react';
import { api } from '../services/api';
import type { Device } from '../types';

const msg = (e: any) => e?.response?.data?.error?.message ?? e?.response?.data?.message ?? 'Request failed';

export function AddHardware({ devices, onDone }: { devices: Device[]; onDone: () => void }) {
  const [note, setNote] = useState('');
  const [token, setToken] = useState('');
  const submit = (path: string, extra: object) => async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const body: Record<string, unknown> = { ...Object.fromEntries(new FormData(form)), ...extra };
    if ('isEntryCamera' in body) body.isEntryCamera = body.isEntryCamera === 'true';
    if (body.streamUrl === '') delete body.streamUrl;
    for (const k of ['warningThreshold', 'criticalThreshold', 'lowWarningThreshold']) if (k in body) body[k] = body[k] === '' ? null : Number(body[k]);
    if (path !== '/devices') body.location = devices.find((d) => d.deviceId === body.deviceId)?.location;
    try {
      const res = await api.post(path, body);
      if (res.data.data.deviceToken) setToken(res.data.data.deviceToken);
      setNote('Saved'); form.reset(); onDone();
    } catch (err) { setNote(msg(err)); }
  };
  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <form onSubmit={submit('/devices', {})} className="card p-4 space-y-2">
        <h2 className="font-medium">1. Add controller</h2>
        <select name="type" className="field"><option value="ESP32">ESP32 controller</option><option value="SENSOR_CONTROLLER">Industrial sensor controller</option><option value="GATEWAY">Industrial gateway</option><option value="RFID_READER">RFID reader</option><option value="CAMERA">Camera gateway</option></select>
        <input name="deviceId" required minLength={2} placeholder="Device ID, e.g. ESP32-001" className="field" />
        <input name="name" required placeholder="Name" className="field" />
        <input name="location" required placeholder="Location" className="field" />
        <button className="btn btn-primary">Add device</button>
      </form>
      <form onSubmit={submit('/sensors', {})} className="card p-4 space-y-2">
        <h2 className="font-medium">2. Add sensor</h2>
        <select name="deviceId" required className="field">{devices.map((d) => <option key={d.deviceId}>{d.deviceId}</option>)}</select>
        <input name="sensorId" required minLength={2} placeholder="Sensor ID, e.g. GAS-001" className="field" />
        <input name="name" required placeholder="Name" className="field" />
        <select name="type" className="field"><option>GAS</option><option>SMOKE</option><option>TEMPERATURE</option><option>HUMIDITY</option><option>ELECTRICAL</option><option>THERMAL</option><option>OTHER</option></select>
        <input name="unit" required defaultValue="mV" className="field" />
        <input name="warningThreshold" type="number" step="any" placeholder="Warning level (optional)" className="field" />
        <input name="criticalThreshold" type="number" step="any" placeholder="Critical level (optional)" className="field" />
        <input name="lowWarningThreshold" type="number" step="any" placeholder="Warn below (flame sensor)" className="field" />
        <button className="btn btn-primary" disabled={!devices.length}>Add sensor</button>
      </form>
      <form onSubmit={submit('/cameras', {})} className="card p-4 space-y-2">
        <h2 className="font-medium">3. Add camera</h2>
        <select name="deviceId" required className="field">{devices.map((d) => <option key={d.deviceId}>{d.deviceId}</option>)}</select>
        <input name="cameraId" required minLength={2} placeholder="Camera ID, e.g. CAMERA-04" className="field" />
        <input name="name" required placeholder="Name" className="field" />
        <input name="streamUrl" type="url" placeholder="RTSP/HTTP stream URL (optional)" className="field" />
        <label className="flex items-center gap-2 text-xs text-slate-400"><input name="isEntryCamera" type="checkbox" value="true"/> Entry camera</label>
        <button className="btn btn-primary" disabled={!devices.length}>Add camera</button>
      </form>
      {token && <div className="card p-4 lg:col-span-2 border-safety">Device token (shown once, copy it into the firmware): <code className="break-all text-safety">{token}</code></div>}
      {note && <div role="status" className="text-sm text-slate-400 lg:col-span-2">{note}</div>}
    </div>
  );
}
