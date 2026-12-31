import { useEffect, useState, type MouseEvent } from 'react';
import { api, unwrap } from '../services/api';
import { useLive } from '../hooks/useLive';

export function HardwarePage() {
  const [devices, setDevices] = useState<any[]>([]);
  const [id, setId] = useState('');
  const [diag, setDiag] = useState<any>(null);
  const [note, setNote] = useState('');
  const load = () => unwrap<any[]>(api.get('/devices')).then((d) => { setDevices(d); setId((v) => v || d[0]?.deviceId || ''); }).catch(() => setNote('Could not load devices'));
  const loadDiag = () => id && unwrap<any>(api.get(`/v1/hardware/${id}/diagnostics`)).then(setDiag).catch(() => setNote('Diagnostics need an admin login'));
  useEffect(() => { load(); }, []);
  useEffect(() => { setDiag(null); loadDiag(); }, [id]);
  useLive(() => { load(); loadDiag(); });

  const run = async (fn: () => Promise<unknown>) => {
    try { await fn(); await load(); await loadDiag(); } catch (e: any) { setNote(e?.response?.data?.error?.message ?? 'Request failed'); }
  };
  const pair = () => run(async () => {
    if (!window.confirm('This revokes the current token of ' + id + '. Continue?')) return;
    const r = await api.post(`/v1/hardware/${id}/pairing-code`);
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
    if (id) run(() => api.put(`/devices/${id}`, { config: { ...diag?.device?.config, map } }));
  };
  const download = () => run(async () => {
    const r = await api.get('/v1/hardware/dataset.csv', { responseType: 'blob' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(r.data), download: 'readings.csv' });
    a.click();
  });
  const d = diag?.device;
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Hardware Centre</h1>
      <div className="flex gap-2 flex-wrap">
        <select aria-label="Device" className="field !w-auto" value={id} onChange={(e) => setId(e.target.value)}>{devices.map((x) => <option key={x.deviceId}>{x.deviceId}</option>)}</select>
        <button className="btn btn-primary" onClick={pair} disabled={!id}>Get pairing code</button>
        <button className="btn btn-ghost" onClick={download}>Download readings</button>
        {['TEST_LED', 'TEST_BUZZER', 'DIAGNOSTICS', 'RESTART'].map((c) => <button key={c} className="btn btn-ghost" disabled={!id} onClick={() => run(() => api.post(`/v1/hardware/${id}/commands`, { command: c }))}>{c.replace('_', ' ')}</button>)}
      </div>
      {note && <div role="status" className="card p-3 text-sm">{note}</div>}
      {d && <div className="card p-4 text-sm grid sm:grid-cols-3 gap-2">
        <div>Status: {d.status}</div><div>Signal: {d.signalStrength ?? '—'} dBm</div><div>Uptime: {d.uptimeSeconds ?? '—'} s</div>
        <div>Firmware: {d.firmwareVersion ?? '—'}</div><div className="sm:col-span-2">Last heartbeat: {d.lastHeartbeat ? new Date(d.lastHeartbeat).toLocaleString() : 'never'}</div>
      </div>}
      {diag?.sensors.map((s: any) => <div key={s.id} className="card p-3 text-sm flex justify-between items-center">
        <span>{s.sensorId}: {s.lastValue ?? 'no data'} {s.unit} ({s.status})</span><button className="btn btn-ghost" onClick={() => calibrate(s)}>Calibrate</button>
      </div>)}
      {diag?.commands.map((c: any) => <div key={c.id} className="text-xs text-slate-500">{new Date(c.issuedAt).toLocaleTimeString()} {c.command}: {c.status}</div>)}
      <h2 className="font-medium">Facility map (click to place the selected device)</h2>
      <div onClick={place} className="card relative h-80 cursor-crosshair overflow-hidden">
        {devices.map((x) => <Pin key={x.deviceId} device={x} selected={x.deviceId === id} diag={diag} />)}
      </div>
    </div>
  );
}

function Pin({ device, selected, diag }: { device: any; selected: boolean; diag: any }) {
  const map = (selected ? diag?.device?.config : device.config)?.map;
  if (!map) return null;
  return <span className={`absolute -translate-x-1/2 -translate-y-1/2 badge ${device.status === 'ONLINE' ? 'badge-ok' : 'badge-high'} ${selected ? 'ring-1 ring-safety' : ''}`} style={{ left: `${map.x * 100}%`, top: `${map.y * 100}%` }}>{device.deviceId}</span>;
}
