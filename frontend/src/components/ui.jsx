import React from 'react';
import { X } from 'lucide-react';
import { getText } from '../i18n/translations';

export function Card({ children, className = '' }) {
  return (
    <div className={`rounded-2xl border border-slate-200/80 bg-white shadow-[0_6px_20px_rgba(148,163,184,0.12)] ${className}`}>
      {children}
    </div>
  );
}

export function StatusBadge({ level, lang = 'en' }) {
  const styles = {
    Low: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Moderate: 'bg-[#B2B5E0]/30 text-slate-800 border-[#B2B5E0]',
    High: 'bg-amber-50 text-amber-800 border-amber-200',
    Severe: 'bg-rose-50 text-rose-700 border-rose-200',
    Medium: 'bg-amber-50 text-amber-800 border-amber-200',
    Critical: 'bg-rose-100 text-rose-800 border-rose-300',
    Active: 'bg-rose-50 text-rose-700 border-rose-200',
    Responding: 'bg-amber-50 text-amber-800 border-amber-200',
    Resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    active: 'bg-[#C5ADC5]/30 text-slate-800 border-[#C5ADC5]',
    exited: 'bg-slate-100 text-slate-600 border-slate-200',
  };
  const label = getText(lang).badges?.[level] || level;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        styles[level] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {label}
    </span>
  );
}

export function StatCard({ title, value, subtitle, icon: Icon, tint = 'purple' }) {
  const tints = {
    purple: 'bg-[#f4eef5] border-[#C5ADC5]/45 icon-bg:bg-[#C5ADC5]/40',
    rose: 'bg-[#fdf2f4] border-rose-200/70',
    amber: 'bg-[#fef9ec] border-amber-200/70',
    blue: 'bg-[#eff1fa] border-[#B2B5E0]/55',
  };
  const iconTints = {
    purple: 'bg-[#C5ADC5]/45 text-slate-800',
    rose: 'bg-rose-200/65 text-rose-800',
    amber: 'bg-amber-200/65 text-amber-900',
    blue: 'bg-[#B2B5E0]/55 text-slate-800',
  };
  return (
    <div className={`rounded-2xl border p-4 shadow-[0_6px_18px_rgba(148,163,184,0.10)] ${tints[tint] || tints.purple}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-600">{title}</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconTints[tint] || iconTints.purple}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}

export function Modal({ open, title, onClose, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#C5ADC5]/25 px-5 py-3.5 rounded-t-2xl">
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          <button
            onClick={onClose}
            className="rounded p-1 text-slate-500 hover:bg-white/60 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[82vh] overflow-y-auto p-5">{children}</div>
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
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;
  return date.toLocaleDateString();
}
