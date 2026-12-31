import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Activity, BarChart3, Bell, Camera, ChevronRight, Cpu, DoorOpen, FileWarning, HardDrive, LayoutDashboard, Radio, Settings2, ShieldAlert, Users, Video, Waves } from 'lucide-react';

const GROUPS = [
  { label: 'WORKSPACE', items: [
    { to: '/', label: 'Overview', icon: LayoutDashboard },
    { to: '/live-monitoring', label: 'Live monitoring', icon: Video },
    { to: '/image-analysis', label: 'Vision studio', icon: Camera },
  ]},
  { label: 'OPERATIONS', items: [
    { to: '/cameras', label: 'Cameras', icon: Camera },
    { to: '/sensors', label: 'Sensors & telemetry', icon: Radio },
    { to: '/workers', label: 'Workforce', icon: Users },
    { to: '/access', label: 'Access events', icon: DoorOpen },
    { to: '/restricted-zones', label: 'Safety zones', icon: ShieldAlert },
  ]},
  { label: 'RESPONSE & INSIGHTS', items: [
    { to: '/alerts', label: 'Alerts', icon: Bell },
    { to: '/incidents', label: 'Incidents', icon: FileWarning },
    { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  ]},
  { label: 'SYSTEM', items: [
    { to: '/devices', label: 'Devices', icon: HardDrive },
    { to: '/hardware', label: 'Hardware centre', icon: Cpu },
    { to: '/settings', label: 'Settings', icon: Settings2 },
  ]},
];

export function Sidebar() {
  const { user } = useAuth();
  const navigate = useNavigate();
  return <aside className="sidebar">
    <div className="brand-lockup"><div className="brand-mark"><Activity size={20}/></div><div><div className="brand-name">INDUSTRIAL<span>GUARDIAN</span></div><div className="brand-caption">SAFETY INTELLIGENCE</div></div></div>
    <button type="button" className="site-switcher site-switcher-button" onClick={() => navigate("/")} aria-label="Open Main facility overview" title="Open facility overview"><span className="site-avatar">IG</span><span className="min-w-0 site-switcher-copy"><span className="site-name">Main facility</span><span className="site-subtitle">Operations workspace</span></span><ChevronRight size={15} className="ml-auto text-slate-500"/></button>
    <nav className="sidebar-nav">{GROUPS.map(group => <div className="nav-group" key={group.label}><div className="nav-heading">{group.label}</div>{group.items.map(({to,label,icon:Icon}) => <NavLink key={to} to={to} end={to==='/'} className={({isActive})=>`nav-item ${isActive?'nav-item-active':''}`}><Icon size={17}/><span>{label}</span>{label==='Alerts'&&<span className="nav-live-dot"/>}</NavLink>)}{group.label==='SYSTEM' && user?.role==='ADMIN' && <NavLink to="/users" className={({isActive})=>`nav-item ${isActive?'nav-item-active':''}`}><Users size={17}/><span>Users & roles</span></NavLink>}</div>)}</nav>
    <div className="sidebar-footer"><div className="system-health"><span className="health-pulse"/><div><div className="health-title">System monitoring</div><div className="health-caption">Platform API connected</div></div><Waves size={16} className="ml-auto text-emerald-400"/></div><div className="sidebar-version">INDUSTRIAL GUARDIAN <span>·</span> CONTROL ROOM</div></div>
  </aside>;
}
