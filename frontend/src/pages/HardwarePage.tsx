import { useEffect, useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { Cable, Wifi, Camera, Cpu, ShieldCheck, ArrowRight } from 'lucide-react';
import { api, unwrap } from '../services/api';
import { useLive } from '../hooks/useLive';
import { useAuth } from '../context/AuthContext';
import { AddHardware } from '../components/AddHardware';

export function HardwarePage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [devices, setDevices] = useState<any[]>([]);
  const [sensors, setSensors] = useState<any[]>([]);
  const [cameras, setCameras] = useState<any[]>([]);
  const [id, setId] = useState('');
  const [diag, setDiag] = useState<any>(null);
  const [note, setNote] = useState('');
  const [showGuide, setShowGuide] = useState(true);
  const [loading, setLoading] = useState(true);
  const load = () => Promise.all([unwrap<any[]>(api.get('/devices')), unwrap<any[]>(api.get('/sensors')), unwrap<any[]>(api.get('/cameras'))]).then(([d, s, c]) => { const rows = Array.isArray(d) ? d : []; setDevices(rows); setSensors(Array.isArray(s) ? s : []); setCameras(Array.isArray(c) ? c : []); setId((v) => v || rows[0]?.deviceId || ''); }).catch((e) => setNote(e?.response?.data?.error?.message ?? 'Could not load hardware inventory. Check the API connection and Admin session.')).finally(() => setLoading(false));
  const loadDiag = () => {
    if (!id || !isAdmin) { setDiag(null); return Promise.resolve(); }
    return unwrap<any>(api.get(`/v1/hardware/${encodeURIComponent(id)}/diagnostics`)).then((value) => {
      setDiag(value && typeof value === 'object' ? value : null);
    }).catch((e) => { setDiag(null); setNote(e?.response?.data?.error?.message ?? 'Could not load controller diagnostics. Check that the API deployment is up to date.'); });
  };
  useEffect(() => { void load(); }, []);
  useEffect(() => { setDiag(null); if (id) void loadDiag(); }, [id, isAdmin]);
  useLive(() => { void load(); if (id && isAdmin) void loadDiag(); });

  const run = async (fn: () => Promise<unknown>) => {
    try { await fn(); await load(); await loadDiag(); } catch (e: any) { setNote(e?.response?.data?.error?.message ?? 'Request failed'); }
  };
  const pair = () => run(async () => {
    if (!window.confirm('This revokes the current token of ' + id + '. Continue?')) return;
    const r = await api.post(`/v1/hardware/${encodeURIComponent(id)}/pairing-code`);
    setNote(`Pairing code for ${id}: ${r.data.data.code} (valid 10 minutes, one use)`);
  });
  const calibrate = (s: any) => run(async () => {
    const raw = window.prompt('Zero offset (raw value that should read 0)', String(s.calOffset));
    const scale = raw === null ? null : window.prompt('Scale (units per raw step)', String(s.calScale));
    if (raw === null || scale === null) return;
    await api.put(`/sensors/${s.sensorId}`, { calOffset: Number(raw), calScale: Number(scale) });
    setNote('Calibration saved; it applies to new readings. Review this sensor\'s warning levels.');
  });
  const place = (e: MouseEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const map = { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height };
    if (id) run(() => api.put(`/devices/${encodeURIComponent(id)}`, { config: { ...diag?.device?.config, map } }));
  };
  const download = () => run(async () => {
    const r = await api.get('/v1/hardware/dataset.csv', { responseType: 'blob' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(r.data), download: 'readings.csv' });
    a.click();
  });
  const d = diag?.device;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-xl font-semibold">Hardware Centre</h1><p className="text-xs text-slate-500 mt-1">Pair controllers, verify live telemetry and diagnose connected equipment.</p></div><button className="btn btn-primary" onClick={() => document.getElementById('hardware-registration')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}><Cable size={14}/> Register / connect hardware</button><button className="btn btn-ghost" onClick={() => setShowGuide(v => !v)}>{showGuide ? 'Hide guide' : 'Show guide'}</button></div>
      {showGuide && <section className="card p-4 space-y-4"><div className="flex items-center gap-2"><Wifi size={17} className="text-safety"/><h2 className="font-semibold">How to connect your factory hardware</h2></div><div className="grid md:grid-cols-3 gap-3 text-sm"><div className="rounded-lg bg-panel2 p-3"><div className="text-safety font-semibold mb-1">01 · Register controller</div><p className="text-xs text-slate-400 mb-3">Use one ESP32 / industrial gateway per machine, panel or sensor cluster. Add it in Devices and copy its one-time device token.</p><Link className="btn btn-ghost" to="/devices">Add controller <ArrowRight size={13}/></Link></div><div className="rounded-lg bg-panel2 p-3"><div className="text-safety font-semibold mb-1">02 · Wire and configure sensors</div><p className="text-xs text-slate-400">Connect compatible sensors to the controller, then register each sensor ID, unit and calibrated warning/critical thresholds under Devices.</p></div><div className="rounded-lg bg-panel2 p-3"><div className="text-safety font-semibold mb-1">03 · Pair and verify</div><p className="text-xs text-slate-400">For initial setup, use the one-time token shown when you add the controller. If you need to rotate/re-pair later, generate a pairing code, claim it through the pairing endpoint, then flash the newly returned token.</p></div></div><div className="border-t border-line pt-3 grid md:grid-cols-2 gap-3 text-xs text-slate-400"><p><Cpu size={14} className="inline mr-1 text-safety"/> ESP32 is the recommended low-cost prototype controller. For production, use an industrial-rated gateway/PLC interface with electrical isolation and suitable enclosures.</p><p><Camera size={14} className="inline mr-1 text-safety"/> IP cameras connect over the network as camera devices; they do not connect through the ESP32. Never wire safety-critical shutdowns through this software.</p></div><p className="text-[11px] text-amber-300/80"><ShieldCheck size={13} className="inline mr-1"/> Pairing only authenticates the device. Commissioning, sensor calibration, electrical protection and independent certified alarms remain mandatory.</p></section>}
      <section id="hardware-registration" className="space-y-3 scroll-mt-6"><div><h2 className="text-base font-semibold">Register hardware</h2><p className="text-xs text-slate-500 mt-1">Create the controller first, then add its sensors and cameras. The controller token is shown once after registration.</p></div><AddHardware devices={devices} onDone={load} /></section>
      <section className="grid md:grid-cols-3 gap-3">
        <div className="card p-3"><div className="text-xs text-slate-500">Controllers / gateways</div><div className="text-2xl font-semibold">{devices.length}</div><div className="text-xs text-slate-400">{devices.filter((x) => x.status === 'ONLINE').length} online</div></div>
        <div className="card p-3"><div className="text-xs text-slate-500">Registered sensors</div><div className="text-2xl font-semibold">{sensors.length}</div><div className="text-xs text-slate-400">{sensors.filter((x) => x.status === 'ONLINE').length} reporting</div></div>
        <div className="card p-3"><div className="text-xs text-slate-500">Registered cameras</div><div className="text-2xl font-semibold">{cameras.length}</div><div className="text-xs text-slate-400">{cameras.filter((x) => x.status === 'ONLINE').length} online</div></div>
      </section>
      {sensors.length > 0 && <section className="card p-3 space-y-2"><h2 className="font-semibold text-sm">Sensor connections</h2>{sensors.map((s) => <div key={s.sensorId} className="flex flex-wrap justify-between gap-2 border-t border-line pt-2 text-xs"><span><b>{s.name}</b> · {s.sensorId} · {s.type}</span><span>{s.lastValue ?? 'Waiting for first reading'} {s.unit} · {s.status} · Controller: {devices.find((d) => d.id === s.deviceId)?.deviceId ?? 'Unlinked'}</span></div>)}</section>}
      {cameras.length > 0 && <section className="card p-3 space-y-2"><h2 className="font-semibold text-sm">Camera connections</h2>{cameras.map((c) => <div key={c.cameraId} className="flex flex-wrap justify-between gap-2 border-t border-line pt-2 text-xs"><span><b>{c.name}</b> · {c.cameraId}</span><span>{c.status} · {c.streamUrl ? 'Stream URL configured' : 'No stream URL'} · {c.isEntryCamera ? 'Entry camera' : 'Monitoring camera'}</span></div>)}</section>}
      {loading && <div className="card p-4 text-sm text-slate-400" role="status">Loading registered hardware…</div>}
      {!loading && !devices.length && <div className="card p-5 text-sm"><p className="font-medium mb-1">No controller is registered yet.</p><p className="text-xs text-slate-500 mb-3">Start by adding an ESP32 or gateway. Sensors are then registered individually under that controller.</p><Link className="btn btn-primary" to="/devices">Add first controller <ArrowRight size={14}/></Link></div>}
      <div className="flex gap-2 flex-wrap">
        <select aria-label="Device" className="field !w-auto" value={id} onChange={(e) => setId(e.target.value)}><option value="">Select controller</option>{devices.map((x) => <option key={x.deviceId} value={x.deviceId}>{x.deviceId}</option>)}</select>
        {isAdmin ? <><button className="btn btn-primary" onClick={pair} disabled={!id}>Get pairing code</button><button className="btn btn-ghost" onClick={download}>Download readings</button>{['TEST_LED', 'TEST_BUZZER', 'DIAGNOSTICS', 'RESTART'].map((c) => <button key={c} className="btn btn-ghost" disabled={!id} onClick={() => run(() => api.post(`/v1/hardware/${id}/commands`, { command: c }))}>{c.replace('_', ' ')}</button>)}</> : <span className="text-xs text-slate-500 self-center">Pairing, diagnostics and controller commands require an Admin account.</span>}
      </div>
      {note && <div role="status" className="card p-3 text-sm">{note}</div>}
      {d && <div className="card p-4 text-sm grid sm:grid-cols-3 gap-2">
        <div className="sm:col-span-3 text-xs text-slate-500">Controller diagnostics</div>
        <div>Status: {d.status}</div><div>Signal: {d.signalStrength ?? '—'} dBm</div><div>Uptime: {d.uptimeSeconds ?? '—'} s</div>
        <div>Firmware: {d.firmwareVersion ?? '—'}</div><div className="sm:col-span-2">Last heartbeat: {d.lastHeartbeat ? new Date(d.lastHeartbeat).toLocaleString() : 'never'}</div>
      </div>}
      {(Array.isArray(diag?.sensors) ? diag.sensors : []).map((s: any) => <div key={s.id} className="card p-3 text-sm flex justify-between items-center">
        <span>{s.sensorId}: {s.lastValue ?? 'no data'} {s.unit} ({s.status})</span>{isAdmin && <button className="btn btn-ghost" onClick={() => calibrate(s)}>Calibrate</button>}
      </div>)}
      {(Array.isArray(diag?.commands) ? diag.commands : []).map((c: any) => <div key={c.id} className="text-xs text-slate-500">{new Date(c.issuedAt).toLocaleTimeString()} {c.command}: {c.status}</div>)}
      <h2 className="font-medium">Facility map (click to place the selected device)</h2>
      <div onClick={place} className="card relative h-80 cursor-crosshair overflow-hidden">
        {devices.map((x) => <Pin key={x.deviceId} device={x} selected={x.deviceId === id} diag={diag} />)}
      </div>
    </div>
  );
}

function Pin({ device, selected, diag }: { device: any; selected: boolean; diag: any }) {
  const map = (selected ? diag?.device?.config : device.config)?.map;
  if (!map || !Number.isFinite(Number(map.x)) || !Number.isFinite(Number(map.y))) return null;
  return <span className={`absolute -translate-x-1/2 -translate-y-1/2 badge ${device.status === 'ONLINE' ? 'badge-ok' : 'badge-high'} ${selected ? 'ring-1 ring-safety' : ''}`} style={{ left: `${map.x * 100}%`, top: `${map.y * 100}%` }}>{device.deviceId}</span>;
}
