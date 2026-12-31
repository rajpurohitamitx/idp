import type { ReactNode, CSSProperties } from 'react';
export function StatCard({label,value,icon,tone,foot}:{label:string;value:ReactNode;icon?:ReactNode;tone?:'ok'|'warn'|'bad';foot?:string}){
 const toneClass=tone==='bad'?'text-rose-300':tone==='warn'?'text-amber-300':'text-slate-100';
 return <div className="card stat-card card-hover" style={{'--glow':tone==='bad'?'#fb7185':tone==='warn'?'#fbbf24':'#3ed6a2'} as CSSProperties}><div className="flex items-center justify-between gap-2"><div className="stat-label">{label}</div>{icon&&<div className="stat-icon">{icon}</div>}</div><div className={`stat-value ${toneClass}`}>{value}</div>{foot&&<div className="stat-foot">{foot}</div>}</div>;
}
