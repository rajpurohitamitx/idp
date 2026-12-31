import { useEffect, useState } from 'react';
import * as cameraService from '../services/cameraService';
import type { Camera } from '../types';
import { StatusDot } from '../components/StatusDot';

export function CamerasPage() {
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const refresh = () => cameraService.listCameras().then(setCameras).catch(() => setNotice('Could not load cameras. Check the API connection.'));
  useEffect(() => { void refresh(); }, []);
  const capture = async (id: string) => { setBusy(id); setNotice(''); try { const result = await cameraService.requestCapture(id); setNotice(result?.message || `Capture request queued for ${id}. The camera must be online and support capture.`); } catch (e:any) { setNotice(e?.response?.data?.error?.message || 'Capture request failed. Check camera connectivity and configuration.'); } finally { setBusy(null); } };
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Cameras</h1>
      {notice && <div role="status" className="card p-3 text-sm text-slate-300">{notice}</div>}
      <div className="card divide-y divide-line">
        {cameras.map((c) => (
          <div key={c.cameraId} className="p-4 flex items-center justify-between">
            <div>
              <div className="font-medium text-sm">{c.name} <span className="text-slate-500 font-normal">· {c.cameraId}</span></div>
              <div className="text-xs text-slate-500">{c.location}{c.isEntryCamera ? ' · Entry Camera' : ''}</div>
            </div>
            <div className="flex items-center gap-4">
              <StatusDot status={c.status} />
              <button className="btn btn-ghost" onClick={() => capture(c.cameraId)} disabled={busy === c.cameraId}>{busy === c.cameraId ? 'Requesting…' : 'Capture Now'}</button>
            </div>
          </div>
        ))}
        {cameras.length === 0 && <div className="p-4 text-sm text-slate-500">No cameras registered yet.</div>}
      </div>
    </div>
  );
}
