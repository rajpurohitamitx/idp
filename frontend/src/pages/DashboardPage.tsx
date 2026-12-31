import { useEffect, useState } from 'react';
import { Activity, AlertOctagon, ArrowUpRight, BellRing, Camera, CheckCircle2, Clock3, Cpu, RadioTower, RefreshCw, ShieldCheck, Users, Wifi } from 'lucide-react';
import { StatCard } from '../components/StatCard';
import * as analyticsService from '../services/analyticsService';
import type { DashboardSnapshot } from '../types';
import { useLive } from '../hooks/useLive';
import { useSocketEvent } from '../hooks/useSocketEvent';
import { Link } from 'react-router-dom';
import { getSystemHealth, type SystemHealth } from '../services/systemService';

export function DashboardPage() {
  const [data,setData]=useState<DashboardSnapshot|null>(null); const [loading,setLoading]=useState(true); const [error,setError]=useState(false); const [updated,setUpdated]=useState<Date|null>(null); const [system,setSystem]=useState<SystemHealth|null>(null);
  const refresh=()=>analyticsService.getDashboard().then(d=>{setData(d);setError(false);setUpdated(new Date());}).catch(()=>setError(true)).finally(()=>setLoading(false));
  useEffect(()=>{void refresh(); void getSystemHealth().then(setSystem).catch(()=>setSystem(null));},[]); useLive(refresh); useSocketEvent('new_alert',refresh); useSocketEvent('hazard_detected',refresh); useSocketEvent('device_status',refresh);
  if(loading&&!data)return <div className="empty-state">Connecting to your facility telemetry…</div>;
  if(error&&!data)return <div className="card p-8 text-center"><AlertOctagon className="mx-auto mb-3 text-amber-400"/><div className="section-title">Dashboard data unavailable</div><p className="section-caption mb-4">The API did not return a facility snapshot. Check the backend connection and try again.</p><button className="btn btn-primary" onClick={()=>{setLoading(true);void refresh()}}><RefreshCw size={13}/> Retry connection</button></div>;
  if(!data)return null;
  const blind=data.onlineSensors===0&&data.onlineCameras===0; const risk=data.activeHazards>0||data.activeAlerts>0;
  return <div className="space-y-5">
    <div className="page-heading"><div><div className="page-kicker">FACILITY OVERVIEW</div><h1 className="page-title">Good operations start with visibility.</h1><p className="page-subtitle">Your safety operations, connected devices and latest intelligence in one place.</p></div><div className="flex items-center gap-2"><span className="text-[10px] text-slate-500">Updated {updated?updated.toLocaleTimeString(): '—'}</span><button className="btn btn-ghost" onClick={()=>{setLoading(true);void refresh()}}><RefreshCw size={13}/> Refresh</button></div></div>
    <section className="dashboard-hero"><div className="hero-content"><div><div className="hero-status"><span className="health-pulse"/>{blind?'AWAITING LIVE FACILITY DATA':risk?'ATTENTION REQUIRED':'MONITORING ACTIVE'}</div><div className="hero-title">{blind?'Your control room is ready.':risk?'Safety events need your attention.':'Your facility is being monitored.'}</div><div className="hero-description">{blind?'Connect a camera or sensor to begin receiving operational intelligence. Empty readings are shown as unavailable — no activity is simulated.':risk?`${data.activeHazards} active hazard(s) and ${data.activeAlerts} alert(s) are currently reported. Review the event queue and follow your site response procedures.`:'No active hazards are currently reported by connected devices. Continue following your facility safety procedures.'}</div><div className="flex gap-2 mt-4"><Link className="btn btn-primary" to="/live-monitoring"><Activity size={14}/> Open live monitoring</Link><Link className="btn btn-ghost" to="/alerts">Review alerts <ArrowUpRight size={13}/></Link></div></div><div className="hero-orbit"><ShieldCheck size={35}/></div></div></section>
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
      <StatCard label="Active alerts" value={data.activeAlerts} icon={<BellRing size={17}/>} tone={data.activeAlerts?'bad':undefined} foot="Requires operator review"/>
      <StatCard label="Active hazards" value={data.activeHazards} icon={<AlertOctagon size={17}/>} tone={data.activeHazards?'warn':undefined} foot="Currently open hazards"/>
      <StatCard label="PPE compliance" value={data.ppeCompliance!=null?`${data.ppeCompliance}%`:'—'} icon={<ShieldCheck size={17}/>} tone={data.ppeCompliance!=null&&data.ppeCompliance<90?'warn':undefined} foot={data.ppeCompliance==null?'No evaluated sample':'Based on recorded analysis'}/>
      <StatCard label="Workers monitored" value={data.workersMonitored} icon={<Users size={17}/>} foot="Registered workforce"/>
    </div>
    <section className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4"><div><div className="section-title">AI capability status</div><div className="section-caption">Live service-reported capability boundaries — unavailable features are not simulated.</div></div><span className={`badge ${system?.aiService==='model_loaded'?'badge-ok':'badge-medium'}`}>{system?.aiService==='model_loaded'?'MODEL LOADED':system?.aiService==='degraded'?'DEGRADED MODE':'AI STATUS UNAVAILABLE'}</span></div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {[
          ['PPE detection',system?.aiCapabilities.ppe_detection??'status_unavailable'],
          ['Fall detection',system?.aiCapabilities.fall_detection??'status_unavailable'],
          ['Fire detection',system?.aiCapabilities.fire_detection??'status_unavailable'],
          ['Smoke detection',system?.aiCapabilities.smoke_detection??'status_unavailable'],
          ['Safety shoes',system?.aiCapabilities.safety_shoes??'status_unavailable'],
          ['Restricted zones',system?.aiCapabilities.restricted_zones??'status_unavailable'],
          ['Camera + sensor fusion', 'correlation_rules_active'],
          ['Predictive maintenance', 'not_implemented'],
          ['OpenCV',system?.aiCapabilities.opencv_preprocessing??'status_unavailable'],
          ['Sensor ML', 'statistical_rules_only'],
        ].map(([label,value])=><div key={label} className="rounded-lg border border-[#243744] bg-[#0d1923] p-3"><div className="text-[10px] text-slate-400">{label}</div><div className={`text-[10px] font-semibold mt-2 ${value==='unavailable'||value==='status_unavailable'||value==='heuristic_only'||value==='statistical_rules_only'||value==='not_implemented'||value.includes('unvalidated')||value.includes('configuration_only')||value.includes('single_frame')?'text-amber-300':'text-emerald-300'}`}>{value.replaceAll('_',' ').toUpperCase()}</div></div>)}
      </div>
      <div className="text-[10px] text-slate-500 mt-3">{system?.aiModel?`Model: ${system.aiModel} · ${system.aiModelVersion??'version unknown'}`:'No model metadata received.'} {system?.aiSafetyNotice??'AI service status could not be retrieved.'}</div>
    </section>
    <div className="grid grid-cols-1 xl:grid-cols-[1.1fr_.9fr] gap-4">
      <section className="card p-5"><div className="flex items-start justify-between mb-4"><div><div className="section-title">Connected infrastructure</div><div className="section-caption">Current device availability reported by the platform</div></div><span className="badge badge-ok"><Wifi size={11}/> LIVE STATUS</span></div>
        <div className="grid grid-cols-3 gap-3">{[{label:'Cameras',value:data.onlineCameras,icon:Camera,to:'/cameras'},{label:'Sensors',value:data.onlineSensors,icon:RadioTower,to:'/sensors'},{label:'Devices',value:data.onlineDevices,icon:Cpu,to:'/devices'}].map(item=><Link key={item.label} to={item.to} className="rounded-xl border border-[#243744] bg-[#0d1923] p-4 hover:border-[#347766] transition"><div className="flex justify-between items-center"><item.icon size={17} className="text-emerald-300"/><ArrowUpRight size={13} className="text-slate-600"/></div><div className="font-['Space_Grotesk'] text-2xl font-semibold mt-4 text-slate-100">{item.value}</div><div className="text-[10px] text-slate-500 mt-1">{item.label} online</div></Link>)}</div>
        <div className="mt-4 flex items-center justify-between border-t border-[#20313d] pt-3"><span className="text-[10px] text-slate-500">Availability is based on the latest device heartbeat.</span><Link to="/hardware" className="text-[10px] text-emerald-300 hover:text-emerald-200">Hardware centre →</Link></div>
      </section>
      <section className="card p-5"><div className="flex items-start justify-between mb-4"><div><div className="section-title">Latest vision analysis</div><div className="section-caption">Most recent camera result stored by the system</div></div><Camera size={17} className="text-emerald-300"/></div>
        {data.latestImage?<><div className="flex items-center justify-between gap-3"><div><div className="text-xs font-semibold text-slate-200">{data.latestImage.camera?.name||'Camera'}</div><div className="text-[10px] text-slate-500 mt-1">{data.latestImage.location||'Location not specified'}</div></div><span className="badge badge-medium">RECORDED ANALYSIS</span></div><div className="text-[10px] text-slate-500 mt-3"><Clock3 size={11} className="inline mr-1"/>{new Date(data.latestImage.capturedAt).toLocaleString()}</div>{data.latestImage.analysis?.detections?.length?<div className="flex flex-wrap gap-1.5 mt-4">{data.latestImage.analysis.detections.map((d,i)=><span key={`${d.type}-${i}`} className={`badge ${d.type.startsWith('NO_')||d.type==='FIRE'||d.type==='SMOKE'?'badge-high':'badge-ok'}`}>{d.type} · {Math.round(d.confidence*100)}%</span>)}</div>:<div className="section-caption mt-3">No object detections were recorded for this analysis.</div>}<Link to="/image-analysis" className="inline-flex mt-4 text-[10px] text-emerald-300">Open vision studio <ArrowUpRight size={12} className="ml-1"/></Link></>:<div className="empty-state"><Camera size={22} className="mx-auto mb-2 opacity-50"/>No camera analysis yet.<div className="mt-2"><Link to="/image-analysis" className="text-emerald-300">Run image analysis →</Link></div></div>}
      </section>
    </div>
    <section className="card p-5"><div className="flex items-start justify-between mb-3"><div><div className="section-title">Latest sensor telemetry</div><div className="section-caption">Most recent readings received from registered sensors</div></div><Link to="/sensors" className="text-[10px] text-emerald-300">View all sensors →</Link></div>
      {data.latestReadings.length?<div className="overflow-x-auto"><table className="w-full text-left"><thead><tr className="mini-label"><th className="pb-3 font-semibold">SENSOR</th><th className="pb-3 font-semibold">LOCATION</th><th className="pb-3 font-semibold">LATEST VALUE</th><th className="pb-3 font-semibold">RECEIVED</th><th className="pb-3 font-semibold">STATUS</th></tr></thead><tbody>{data.latestReadings.slice(0,6).map((r,i)=><tr key={`${r.sensorId}-${i}`} className="table-row text-[11px]"><td className="py-3 text-slate-200 font-medium">{r.sensor?.name??r.sensorId}</td><td className="py-3 text-slate-500">{r.sensor?.location??'—'}</td><td className="py-3 text-slate-200 font-semibold">{r.value??'—'} <span className="text-slate-500 font-normal">{r.unit}</span></td><td className="py-3 text-slate-500">{r.timestamp?new Date(r.timestamp).toLocaleTimeString():'—'}</td><td className="py-3"><span className="badge badge-ok"><CheckCircle2 size={10}/> RECEIVED</span></td></tr>)}</tbody></table></div>:<div className="empty-state"><RadioTower size={22} className="mx-auto mb-2 opacity-50"/>No sensor readings received yet. Connect and register a sensor to populate this feed.</div>}
    </section>
    <div className="text-[9px] text-slate-600 flex items-center gap-2"><ShieldCheck size={12}/> Industrial Guardian is a decision-support system. It does not replace certified alarms, emergency stops or site safety procedures.</div>
  </div>;
}
