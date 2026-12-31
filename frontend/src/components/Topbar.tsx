import { Bell, ChevronDown, Command, LogOut, Search } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

const TITLES: Record<string,string> = {'/':'Overview','/live-monitoring':'Live monitoring','/image-analysis':'Vision studio','/cameras':'Cameras','/sensors':'Sensors & telemetry','/workers':'Workforce','/access':'Access events','/alerts':'Alerts','/incidents':'Incidents','/restricted-zones':'Safety zones','/devices':'Devices','/hardware':'Hardware centre','/analytics':'Analytics','/settings':'Settings'};
export function Topbar() {
  const {user,logout}=useAuth(); const socket=useSocket(); const location=useLocation();
  return <header className="topbar"><div className="topbar-title"><div className="eyebrow">CONTROL ROOM <span>/</span> FACILITY OPERATIONS</div><div className="topbar-page">{TITLES[location.pathname] ?? 'Workspace'}</div></div>
    <div className="topbar-actions"><div className="connection-pill"><span className={socket?.connected?'health-pulse':'connection-muted'}/>{socket?.connected?'Live connection':'Auto refresh'}</div><button className="icon-button" aria-label="Search"><Search size={17}/><span className="search-shortcut"><Command size={10}/> K</span></button><button className="icon-button notification-button" aria-label="Notifications"><Bell size={17}/><i/></button><div className="user-menu"><div className="user-avatar">{(user?.name||'U').slice(0,1).toUpperCase()}</div><div className="user-meta"><span>{user?.name||'Operator'}</span><small>{user?.role||'ADMIN'}</small></div><ChevronDown size={14} className="text-slate-500"/><button className="logout-button" onClick={logout} title="Log out"><LogOut size={15}/></button></div></div>
  </header>;
}
