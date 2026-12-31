import { useEffect, useState } from 'react';
import { api, unwrap } from '../services/api';
import * as demoService from '../services/demoService';

type DemoStatus = { enabled: boolean };

export function SettingsPage() {
  const [config, setConfig] = useState<any>(null);
  const [demoEnabled, setDemoEnabled] = useState<boolean | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    unwrap<any>(api.get('/settings')).then((d) => setConfig(d.effective)).catch((e) => setMsg(e?.response?.data?.error?.message ?? 'Could not load effective configuration'));
    demoService.getDemoStatus().then((d: DemoStatus) => setDemoEnabled(d.enabled)).catch((e) => {
      setDemoEnabled(false);
      setMsg(e?.response?.data?.error?.message ?? 'Could not check demo mode status');
    });
  }, []);

  const runDemo = async (label: string, fn: () => Promise<any>) => {
    if (busy) return;
    setBusy(true);
    setMsg(`${label}: running…`);
    try {
      const result = await fn();
      setMsg(`${label}: completed successfully. ${result?.message ?? ''}`.trim());
    } catch (e: any) {
      setMsg(`${label}: ${e?.response?.data?.error?.message ?? e?.response?.data?.message ?? e?.message ?? 'Simulation failed'}`);
    } finally { setBusy(false); }
  };

  const refreshStatus = async () => {
    setMsg('Checking backend demo-mode configuration…');
    try { const d = await demoService.getDemoStatus(); setDemoEnabled(d.enabled); setMsg(d.enabled ? 'Demo mode is enabled. Simulations are available.' : 'The backend reports DEMO_MODE_ENABLED=false. Add it to the environment used by the API deployment and redeploy.'); }
    catch (e: any) { setDemoEnabled(false); setMsg(`Could not read demo status: ${e?.response?.data?.error?.message ?? e?.message ?? 'API request failed'}`); }
  };

  const runAll = async () => {
    if (busy) return;
    setBusy(true);
    setMsg('Preparing demo facility data…');
    try {
      await demoService.seedDemo();
      const steps: Array<[string, () => Promise<any>]> = [
        ['PPE violation', demoService.simulatePpe],
        ['Fusion hazard', demoService.simulateFusion],
        ['RFID access', demoService.simulateAccess],
        ['Device heartbeat', demoService.simulateHeartbeat],
      ];
      const completed: string[] = [];
      for (const [label, action] of steps) {
        setMsg(`Running ${label}…`);
        await action();
        completed.push(label);
      }
      setMsg(`All simulations completed: ${completed.join(', ')}. All generated records are marked as demo data.`);
    } catch (e: any) {
      setMsg(`Simulation stopped: ${e?.response?.data?.error?.message ?? e?.response?.data?.message ?? e?.message ?? 'Unknown error'}. Any earlier demo steps may already have completed.`);
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="text-xl font-semibold">Settings</h1>
      <div className="card p-4 space-y-3">
        <div><h2 className="text-sm font-medium text-slate-300">Demo Mode & simulations</h2><p className="text-xs text-slate-500 mt-1">Simulated data is clearly marked and must never be treated as real hardware telemetry.</p></div>
        <div className={`rounded-lg p-3 text-xs ${demoEnabled ? 'bg-emerald-950/40 text-emerald-300' : 'bg-amber-950/30 text-amber-300'}`}>
          {demoEnabled === null ? 'Checking backend demo-mode setting…' : demoEnabled ? 'Demo mode is enabled on the backend.' : 'Demo mode is disabled. Set DEMO_MODE_ENABLED=true in the backend environment and restart/redeploy the backend to enable simulations. Keep this enabled only in a controlled demo/test environment.'}
        </div>
        <div className="flex gap-2 flex-wrap">
          <button className="btn btn-ghost" disabled={busy} onClick={refreshStatus}>Recheck backend status</button>
          <button className="btn btn-primary" disabled={busy} onClick={() => runDemo('Seed demo data', demoService.seedDemo)}>{busy ? 'Working…' : 'Seed Demo Data'}</button>
          <button className="btn btn-primary" disabled={busy} onClick={runAll}>{busy ? 'Running simulations…' : 'Run All Simulations'}</button>
          <button className="btn btn-ghost" disabled={busy} onClick={() => runDemo('PPE violation', demoService.simulatePpe)}>Simulate PPE Violation</button>
          <button className="btn btn-ghost" disabled={busy} onClick={() => runDemo('Fusion hazard', demoService.simulateFusion)}>Simulate Fusion Hazard</button>
          <button className="btn btn-ghost" disabled={busy} onClick={() => runDemo('RFID access', demoService.simulateAccess)}>Simulate RFID Access</button>
          <button className="btn btn-ghost" disabled={busy} onClick={() => runDemo('Device heartbeat', demoService.simulateHeartbeat)}>Simulate Device Heartbeat</button>
        </div>
        {msg && <div role="status" aria-live="polite" className="rounded-lg border border-line bg-panel2 p-3 text-sm text-slate-200">{msg}</div>}
      </div>
      <div className="card p-4">
        <h2 className="text-sm font-medium text-slate-300 mb-3">Effective Configuration</h2>
        <pre className="text-xs text-slate-400 overflow-x-auto">{config ? JSON.stringify(config, null, 2) : 'Loading…'}</pre>
      </div>
    </div>
  );
}
