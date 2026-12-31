import { useEffect, useMemo, useState } from 'react';
import { Bell, ChevronDown, Command, LogOut, Search, X, ArrowRight } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

const PAGES = [
  { path: '/', title: 'Overview', terms: 'dashboard facility summary' },
  { path: '/live-monitoring', title: 'Live monitoring', terms: 'live cameras sensors status' },
  { path: '/image-analysis', title: 'Vision studio', terms: 'upload analyse image ppe' },
  { path: '/cameras', title: 'Cameras', terms: 'camera capture video' },
  { path: '/sensors', title: 'Sensors & telemetry', terms: 'sensor readings gas temperature humidity' },
  { path: '/workers', title: 'Workforce', terms: 'workers employees' },
  { path: '/access', title: 'Access events', terms: 'rfid entry access' },
  { path: '/alerts', title: 'Alerts', terms: 'notifications hazards' },
  { path: '/incidents', title: 'Incidents', terms: 'incident response' },
  { path: '/restricted-zones', title: 'Safety zones', terms: 'restricted zones geofence' },
  { path: '/devices', title: 'Devices', terms: 'add controller esp32 gateway' },
  { path: '/hardware', title: 'Hardware centre', terms: 'connect pair diagnostics hardware' },
  { path: '/analytics', title: 'Analytics', terms: 'reports trends' },
  { path: '/settings', title: 'Settings', terms: 'configuration demo' },
  { path: '/users', title: 'Users & roles', terms: 'staff accounts permissions admin supervisor operator' },
];
const TITLES = Object.fromEntries(PAGES.map(p => [p.path, p.title]));
export function Topbar() {
  const { user, logout } = useAuth(); const socket = useSocket(); const location = useLocation(); const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false); const [query, setQuery] = useState('');
  const results = useMemo(() => { const q = query.trim().toLowerCase(); return (q ? PAGES.filter(p => `${p.title} ${p.terms}`.toLowerCase().includes(q)) : PAGES.slice(0, 6)).slice(0, 8); }, [query]);
  useEffect(() => { const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearchOpen(true); } if (e.key === 'Escape') setSearchOpen(false); }; window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, []);
  const go = (path: string) => { navigate(path); setSearchOpen(false); setQuery(''); };
  return <>
    <header className="topbar"><div className="topbar-title"><div className="eyebrow">CONTROL ROOM <span>/</span> FACILITY OPERATIONS</div><div className="topbar-page">{TITLES[location.pathname] ?? 'Workspace'}</div></div>
      <div className="topbar-actions"><div className="connection-pill"><span className={socket?.connected ? 'health-pulse' : 'connection-muted'}/>{socket?.connected ? 'Live connection' : 'Auto refresh'}</div><button className="icon-button" aria-label="Open search" title="Search (Ctrl+K)" onClick={() => setSearchOpen(true)}><Search size={17}/><span className="search-shortcut"><Command size={10}/> K</span></button><button className="icon-button notification-button" aria-label="Open alerts" title="Open alerts" onClick={() => go('/alerts')}><Bell size={17}/><i/></button><div className="user-menu"><div className="user-avatar">{(user?.name || 'U').slice(0,1).toUpperCase()}</div><div className="user-meta"><span>{user?.name || 'Operator'}</span><small>{user?.role || 'OPERATOR'}</small></div><ChevronDown size={14} className="text-slate-500"/><button className="logout-button" onClick={logout} title="Log out"><LogOut size={15}/></button></div></div>
    </header>
    {searchOpen && <div className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm p-4 flex items-start justify-center" role="dialog" aria-modal="true" aria-label="Search workspace" onMouseDown={e => { if (e.target === e.currentTarget) setSearchOpen(false); }}><div className="card w-full max-w-xl mt-[12vh] overflow-hidden shadow-2xl"><div className="flex items-center gap-3 p-4 border-b border-line"><Search size={18} className="text-safety"/><input autoFocus value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && results[0]) go(results[0].path); }} placeholder="Search pages, devices, sensors…" className="bg-transparent outline-none flex-1 text-sm text-slate-100"/><button className="icon-button" onClick={() => setSearchOpen(false)} aria-label="Close search"><X size={16}/></button></div><div className="p-2">{results.length ? results.map(p => <button key={p.path} onClick={() => go(p.path)} className="w-full flex items-center justify-between rounded-lg px-3 py-3 text-left hover:bg-panel2"><span className="text-sm">{p.title}<small className="block text-xs text-slate-500">{p.terms}</small></span><ArrowRight size={15} className="text-slate-500"/></button>) : <p className="p-4 text-sm text-slate-500">No matching pages. Try “sensor”, “camera”, “hardware” or “alerts”.</p>}</div><div className="border-t border-line px-4 py-2 text-[10px] text-slate-500">Search navigates to workspace sections · Esc to close</div></div></div>}
  </>;
}
