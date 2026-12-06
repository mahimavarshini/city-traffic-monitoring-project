import React from 'react';
import { X } from 'lucide-react';

export function GlassCard({ children, className = '' }) {
  return (
    <div
      className={`rounded-2xl border border-slate-800/90 bg-slate-900/65 backdrop-blur-md shadow-[0_8px_32px_rgba(0,0,0,0.35)] ${className}`}
    >
      {children}
    </div>
  );
}

export function LevelBadge({ level }) {
  const styles = {
    Low: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    Moderate: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    High: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    Severe: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
    Medium: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    Critical: 'bg-rose-500/20 text-rose-200 border-rose-500/45',
    Active: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
    Responding: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    Resolved: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    active: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    exited: 'bg-slate-700/40 text-slate-400 border-slate-600/40',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-wide ${
        styles[level] || 'bg-slate-800 text-slate-300 border-slate-700'
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {level}
    </span>
  );
}

export function KpiCard({ title, value, subtitle, icon: Icon, accent = 'cyan' }) {
  const accentMap = {
    cyan: 'from-cyan-500/20 to-sky-500/5 text-cyan-300 border-cyan-500/25',
    emerald: 'from-emerald-500/20 to-teal-500/5 text-emerald-300 border-emerald-500/25',
    amber: 'from-amber-500/20 to-orange-500/5 text-amber-300 border-amber-500/25',
    rose: 'from-rose-500/20 to-pink-500/5 text-rose-300 border-rose-500/25',
  };

  return (
    <GlassCard className="p-5 transition-all duration-200 hover:border-slate-700/90">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{title}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-white font-mono-num">{value}</p>
          {subtitle && <p className="mt-1.5 text-xs text-slate-400">{subtitle}</p>}
        </div>
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border bg-gradient-to-br ${accentMap[accent]}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </GlassCard>
  );
}

export function Modal({ open, title, onClose, children, maxWidth = 'max-w-lg' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className={`w-full ${maxWidth} rounded-2xl border border-slate-700/80 bg-[#0b1220] shadow-2xl`}>
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <h3 className="text-base font-semibold text-white">{title}</h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[82vh] overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
}

export function formatTimeAgo(isoStr) {
  if (!isoStr) return '—';
  const date = new Date(isoStr);
  if (Number.isNaN(date.getTime())) return isoStr;
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return date.toLocaleDateString();
}
