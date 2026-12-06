import React, { useState } from 'react';
import { Download, FileText, MapPin, Plus, Users } from 'lucide-react';
import { api } from '../api/client';
import { GlassCard, LevelBadge, Modal, formatTimeAgo } from './ui';

const REPORT_TYPES = [
  'Full Traffic & Safety Audit',
  'Congestion Trend Report',
  'Accident Summary Report',
  'Signal Optimization Brief',
];

export function ReportsZonesView({ zones, authorities, reports, onRefresh, notify }) {
  const [reportType, setReportType] = useState(REPORT_TYPES[0]);
  const [generatedBy, setGeneratedBy] = useState('Inspector Karunakar Eede');
  const [zoneScope, setZoneScope] = useState('all');
  const [generating, setGenerating] = useState(false);

  const [zoneModal, setZoneModal] = useState(false);
  const [zoneForm, setZoneForm] = useState({
    zone_name: '',
    area_details: '',
    signal_cycle_sec: 90,
    capacity_vehicles: 150,
  });

  const [authModal, setAuthModal] = useState(false);
  const [authForm, setAuthForm] = useState({
    name: '',
    contact_info: '',
    role: 'Traffic Inspector',
    assigned_zone_id: zones[0]?.zone_id || 1,
  });

  const handleGenerateReport = async (e) => {
    e.preventDefault();
    setGenerating(true);
    try {
      await api.generateReport({
        report_type: reportType,
        generated_by: generatedBy,
        zone_id: zoneScope === 'all' ? null : Number(zoneScope),
      });
      notify('Authority report compiled & saved to database.');
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const downloadReportCsv = (r) => {
    const headers = ['report_id', 'type', 'generated_on', 'generated_by', 'content'];
    const row = [
      r.report_id,
      `"${(r.type || '').replace(/"/g, '""')}"`,
      `"${r.generated_on}"`,
      `"${(r.generated_by || '').replace(/"/g, '""')}"`,
      `"${(r.content || '').replace(/"/g, '""')}"`,
    ];
    const blob = new Blob([`${headers.join(',')}\n${row.join(',')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `traffic-report-${r.report_id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateZone = async (e) => {
    e.preventDefault();
    try {
      await api.createZone({
        ...zoneForm,
        signal_cycle_sec: Number(zoneForm.signal_cycle_sec),
        capacity_vehicles: Number(zoneForm.capacity_vehicles),
      });
      setZoneModal(false);
      setZoneForm({ zone_name: '', area_details: '', signal_cycle_sec: 90, capacity_vehicles: 150 });
      notify('New city monitoring zone added.');
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleCreateAuth = async (e) => {
    e.preventDefault();
    try {
      await api.createAuthority({
        ...authForm,
        assigned_zone_id: authForm.assigned_zone_id ? Number(authForm.assigned_zone_id) : null,
      });
      setAuthModal(false);
      setAuthForm({ name: '', contact_info: '', role: 'Traffic Inspector', assigned_zone_id: zones[0]?.zone_id || 1 });
      notify('Traffic authority officer registered.');
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Authority Report Generator */}
      <GlassCard className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <FileText className="h-5 w-5 text-cyan-400" />
              Traffic Authority Reports & Audits
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Compile real-time analytical summaries from Vehicles, Accidents, and Congestion records and export CSV.
            </p>
          </div>
        </div>

        <form onSubmit={handleGenerateReport} className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-4">
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white"
          >
            {REPORT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select
            value={zoneScope}
            onChange={(e) => setZoneScope(e.target.value)}
            className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white"
          >
            <option value="all">All City Zones</option>
            {zones.map((z) => <option key={z.zone_id} value={String(z.zone_id)}>{z.zone_name}</option>)}
          </select>
          <input
            required
            value={generatedBy}
            onChange={(e) => setGeneratedBy(e.target.value)}
            placeholder="Officer Name"
            className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white"
          />
          <button
            type="submit"
            disabled={generating}
            className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer"
          >
            {generating ? 'Compiling...' : 'Generate New Report'}
          </button>
        </form>

        <div className="mt-5 space-y-3">
          {reports.map((r) => (
            <div key={r.report_id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-semibold text-white">#{r.report_id} · {r.type}</span>
                  <p className="text-xs text-slate-400">
                    Compiled by <strong className="text-slate-200">{r.generated_by}</strong> · {formatTimeAgo(r.generated_on)}
                  </p>
                </div>
                <button
                  onClick={() => downloadReportCsv(r)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              </div>
              <p className="mt-2.5 text-xs text-slate-300 leading-relaxed">{r.content}</p>
            </div>
          ))}
        </div>
      </GlassCard>

      {/* Zones & Traffic Authorities */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <GlassCard className="p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <MapPin className="h-4 w-4 text-emerald-400" />
              City Monitoring Zones ({zones.length})
            </h3>
            <button
              onClick={() => setZoneModal(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Zone
            </button>
          </div>
          <div className="space-y-2.5">
            {zones.map((z) => (
              <div key={z.zone_id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">{z.zone_name}</p>
                  <p className="text-xs text-slate-400">{z.area_details}</p>
                  <p className="text-[11px] text-slate-400 mt-1 font-mono-num">
                    Cycle: {z.signal_cycle_sec}s · Capacity: {z.capacity_vehicles} · Speed: {z.avg_speed_kmh} km/h
                  </p>
                </div>
                <LevelBadge level={z.congestion_level} />
              </div>
            ))}
          </div>
        </GlassCard>

        <GlassCard className="p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Users className="h-4 w-4 text-amber-400" />
              Traffic Authority Roster ({authorities.length})
            </h3>
            <button
              onClick={() => setAuthModal(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Officer
            </button>
          </div>
          <div className="space-y-2.5">
            {authorities.map((a) => (
              <div key={a.authority_id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-white">{a.name}</p>
                  <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-[11px] text-cyan-300">
                    {a.role}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">{a.contact_info}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Assigned Zone: <strong className="text-slate-200">{a.zone_name || 'Citywide'}</strong>
                </p>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      <Modal open={zoneModal} title="Add City Monitoring Zone" onClose={() => setZoneModal(false)}>
        <form onSubmit={handleCreateZone} className="space-y-3">
          <input
            required
            placeholder="Zone Name (e.g. Airport Expressway)"
            value={zoneForm.zone_name}
            onChange={(e) => setZoneForm({ ...zoneForm, zone_name: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
          />
          <textarea
            required
            rows={2}
            placeholder="Area details & junction description"
            value={zoneForm.area_details}
            onChange={(e) => setZoneForm({ ...zoneForm, area_details: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-400 block mb-1">Signal Cycle (sec)</label>
              <input
                type="number"
                value={zoneForm.signal_cycle_sec}
                onChange={(e) => setZoneForm({ ...zoneForm, signal_cycle_sec: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Capacity (vehicles)</label>
              <input
                type="number"
                value={zoneForm.capacity_vehicles}
                onChange={(e) => setZoneForm({ ...zoneForm, capacity_vehicles: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setZoneModal(false)} className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300">Cancel</button>
            <button type="submit" className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950">Create Zone</button>
          </div>
        </form>
      </Modal>

      <Modal open={authModal} title="Register Traffic Authority Officer" onClose={() => setAuthModal(false)}>
        <form onSubmit={handleCreateAuth} className="space-y-3">
          <input
            required
            placeholder="Officer Full Name"
            value={authForm.name}
            onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
          />
          <input
            required
            placeholder="Contact Info (Phone | Email)"
            value={authForm.contact_info}
            onChange={(e) => setAuthForm({ ...authForm, contact_info: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
          />
          <input
            required
            placeholder="Role"
            value={authForm.role}
            onChange={(e) => setAuthForm({ ...authForm, role: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
          />
          <select
            value={authForm.assigned_zone_id}
            onChange={(e) => setAuthForm({ ...authForm, assigned_zone_id: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
          >
            {zones.map((z) => <option key={z.zone_id} value={z.zone_id}>{z.zone_name}</option>)}
          </select>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAuthModal(false)} className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300">Cancel</button>
            <button type="submit" className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950">Register Officer</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
