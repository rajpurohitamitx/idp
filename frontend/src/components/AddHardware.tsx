import { useMemo, useState, type FormEvent } from 'react';
import { api } from '../services/api';
import type { Device } from '../types';
import { Check, Copy, Cpu, Wifi, Camera, Cable, AlertTriangle } from 'lucide-react';

const msg = (e: any) => e?.response?.data?.error?.message ?? e?.response?.data?.message ?? e?.message ?? 'Request failed';
const sensorPresets = [
  { label: 'Gas sensor', type: 'GAS', unit: 'mV' },
  { label: 'Smoke sensor', type: 'SMOKE', unit: 'mV' },
  { label: 'Temperature', type: 'TEMPERATURE', unit: '°C' },
  { label: 'Humidity', type: 'HUMIDITY', unit: '%' },
  { label: 'Electrical', type: 'ELECTRICAL', unit: 'A' },
  { label: 'Thermal', type: 'THERMAL', unit: '°C' },
] as const;

export function AddHardware({ devices, onDone }: { devices: Device[]; onDone: () => void }) {
  const [note, setNote] = useState('');
  const [token, setToken] = useState('');
  const [newDeviceId, setNewDeviceId] = useState('');
  const [busy, setBusy] = useState('');
  const [copied, setCopied] = useState(false);
  const [sensorType, setSensorType] = useState('GAS');
  const [sensorUnit, setSensorUnit] = useState('mV');
  const [selectedDevice, setSelectedDevice] = useState('');
  const [cameraMode, setCameraMode] = useState<'IP' | 'ESP32CAM'>('IP');
  const controllers = useMemo(() => devices.filter((d) => ['ESP32', 'SENSOR_CONTROLLER', 'GATEWAY', 'RFID_READER', 'CAMERA'].includes(String(d.type))), [devices]);
  const copy = async (value: string) => {
    try { await navigator.clipboard.writeText(value); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }
    catch { setNote('Clipboard access was blocked. Select and copy the text manually.'); }
  };
  const submit = (path: string, extra: object, after?: (data: any) => void) => async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const body: Record<string, unknown> = { ...Object.fromEntries(new FormData(form)), ...extra };
    if ('isEntryCamera' in body) body.isEntryCamera = body.isEntryCamera === 'true';
    if (body.streamUrl === '') delete body.streamUrl;
    if (body.deviceId === '') delete body.deviceId;
    for (const k of ['warningThreshold', 'criticalThreshold', 'lowWarningThreshold']) if (k in body) body[k] = body[k] === '' ? null : Number(body[k]);
    if (path === '/sensors' && body.deviceId) body.location = controllers.find((d) => d.deviceId === body.deviceId)?.location;
    setBusy(path); setNote('');
    try {
      const res = await api.post(path, body);
      const data = res.data?.data ?? {};
      after?.(data);
      if (data.deviceToken) { setToken(data.deviceToken); setNewDeviceId(data.deviceId ?? String(body.deviceId ?? '')); }
      setNote(res.data?.message ?? 'Saved successfully.');
      form.reset();
      if (path === '/sensors') { setSelectedDevice(String(body.deviceId ?? '')); setSensorType('GAS'); setSensorUnit('mV'); }
      onDone();
    } catch (err) { setNote(msg(err)); }
    finally { setBusy(''); }
  };
  const firmwareConfig = `// Industrial Guardian device configuration\nconst char* WIFI_SSID = "YOUR_WIFI_NAME";\nconst char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";\nconst char* BACKEND_URL = "${window.location.origin}";\nconst char* DEVICE_ID = "${newDeviceId}";\nconst char* DEVICE_TOKEN = "${token}";`;
  return (
    <div className="space-y-4">
      <div className="grid lg:grid-cols-3 gap-4">
        <form onSubmit={submit('/devices', {}, (d) => { if (!d.deviceToken) setNote('Device was created, but no token was returned. Check whether this ID already exists.'); })} className="card p-4 space-y-2">
          <div className="flex items-center gap-2"><Cpu size={17} className="text-safety"/><h2 className="font-medium">1. Register controller</h2></div>
          <p className="text-xs text-slate-500">One controller per machine, panel or sensor cluster. The token is shown once.</p>
          <label className="text-xs text-slate-400">Controller type</label>
          <select name="type" className="field" defaultValue="ESP32"><option value="ESP32">ESP32 sensor controller</option><option value="SENSOR_CONTROLLER">Industrial sensor controller</option><option value="GATEWAY">Industrial gateway / PLC bridge</option><option value="RFID_READER">RFID reader</option><option value="CAMERA">Camera / ESP32-CAM gateway</option></select>
          <input name="deviceId" required minLength={2} maxLength={64} placeholder="Device ID, e.g. ESP32-LINE1" className="field" />
          <input name="name" required placeholder="Display name" className="field" />
          <input name="location" required placeholder="Location / production line" className="field" />
          <button className="btn btn-primary w-full" disabled={!!busy}>{busy === '/devices' ? 'Registering…' : 'Register controller'}</button>
        </form>

        <form onSubmit={submit('/sensors', {})} className="card p-4 space-y-2">
          <div className="flex items-center gap-2"><Cable size={17} className="text-safety"/><h2 className="font-medium">2. Add a sensor</h2></div>
          <p className="text-xs text-slate-500">Register each physical sensor once and use the exact same Sensor ID in firmware.</p>
          <label className="text-xs text-slate-400">Connected controller</label>
          <select name="deviceId" required className="field" value={selectedDevice} onChange={(e) => setSelectedDevice(e.target.value)}>
            <option value="">{controllers.length ? 'Choose a registered controller' : 'Register a controller first'}</option>
            {controllers.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.deviceId} · {d.name}</option>)}
          </select>
          <input name="sensorId" required minLength={2} placeholder="Unique sensor ID, e.g. GAS-LINE1" className="field" />
          <input name="name" required placeholder="Sensor display name" className="field" />
          <label className="text-xs text-slate-400">Sensor type</label>
          <select name="type" className="field" value={sensorType} onChange={(e) => { const p = sensorPresets.find((x) => x.type === e.target.value); setSensorType(e.target.value); if (p) setSensorUnit(p.unit); }}>
            {sensorPresets.map((p) => <option key={p.type} value={p.type}>{p.label}</option>)}<option value="OTHER">Other</option>
          </select>
          <input name="unit" required maxLength={16} value={sensorUnit} onChange={(e) => setSensorUnit(e.target.value)} placeholder="Unit, e.g. °C, %, mV" className="field" />
          <div className="grid grid-cols-2 gap-2"><input name="warningThreshold" type="number" step="any" placeholder="Warning threshold" className="field"/><input name="criticalThreshold" type="number" step="any" placeholder="Critical threshold" className="field"/></div>
          <input name="lowWarningThreshold" type="number" step="any" placeholder="Low warning threshold (optional)" className="field" />
          <button className="btn btn-primary w-full" disabled={!controllers.length || !selectedDevice || !!busy}>{busy === '/sensors' ? 'Adding…' : 'Add sensor'}</button>
          {!controllers.length && <p className="text-xs text-amber-300">Register a controller first. It will appear in this list automatically.</p>}
        </form>

        <form onSubmit={submit('/cameras', {})} className="card p-4 space-y-2">
          <div className="flex items-center gap-2"><Camera size={17} className="text-safety"/><h2 className="font-medium">3. Add a camera</h2></div>
          <p className="text-xs text-slate-500">IP cameras are network devices. ESP32-CAM uses a camera gateway/controller.</p>
          <label className="text-xs text-slate-400">Camera connection type</label>
          <select className="field" value={cameraMode} onChange={(e) => setCameraMode(e.target.value as 'IP' | 'ESP32CAM')}><option value="IP">Network IP camera / RTSP</option><option value="ESP32CAM">ESP32-CAM controller</option></select>
          <label className="text-xs text-slate-400">Controller / camera gateway (required for live upload)</label>
          <select name="deviceId" className="field" defaultValue=""><option value="">Inventory only — no live upload</option>{controllers.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.deviceId} · {d.name}</option>)}</select>
          <input name="cameraId" required minLength={2} placeholder="Camera ID, e.g. CAM-LINE1" className="field" />
          <input name="name" required placeholder="Camera name" className="field" />
          <input name="location" required placeholder="Camera location" className="field" />
          <input name="streamUrl" type="url" placeholder={cameraMode === 'IP' ? 'rtsp://camera-address/stream (optional)' : 'http://camera-address (optional)'} className="field" />
          <label className="flex items-center gap-2 text-xs text-slate-400"><input name="isEntryCamera" type="checkbox" value="true"/> Entry camera</label>
          <button className="btn btn-primary w-full" disabled={!!busy}>{busy === '/cameras' ? 'Adding…' : 'Register camera'}</button>
          <p className="text-[11px] text-amber-300/80">Registering a stream URL does not itself pull video. Run the included camera bridge on a computer/gateway that can reach the camera and backend.</p>
        </form>
      </div>

      {token && <section className="card p-4 border border-safety/60 space-y-3">
        <div className="flex items-center gap-2 text-safety"><Check size={17}/><h3 className="font-semibold">Controller registered — save this token now</h3></div>
        <p className="text-xs text-slate-400">Device: {newDeviceId}. The server stores only a hash and will not display this token again.</p>
        <div className="rounded-lg bg-panel2 p-3"><code className="break-all text-xs">{token}</code><button className="btn btn-ghost ml-2" type="button" onClick={() => copy(token)}><Copy size={13}/> Copy token</button></div>
        <div className="text-xs font-medium">Paste these values into the ESP32 firmware configuration:</div>
        <pre className="rounded-lg bg-panel2 p-3 overflow-x-auto text-[11px] text-slate-300">{firmwareConfig}</pre>
        <button type="button" className="btn btn-primary" onClick={() => copy(firmwareConfig)}><Copy size={13}/>{copied ? 'Copied' : 'Copy firmware settings'}</button>
        <p className="text-xs text-amber-300"><AlertTriangle size={13} className="inline mr-1"/>Do not share this token or commit it to a public GitHub repository. If lost, rotate the device token in Devices and update the firmware.</p>
      </section>}
      {note && <div role="status" className="card p-3 text-sm" aria-live="polite">{note}</div>}
    </div>
  );
}
