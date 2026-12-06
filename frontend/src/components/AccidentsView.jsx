import React, { useMemo, useState } from 'react';
import { AlertTriangle, Edit3, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { GlassCard, LevelBadge, Modal, formatTimeAgo } from './ui';

const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
const STATUSES = ['Active', 'Responding', 'Resolved'];

export function AccidentsView({ accidents, zones, onRefresh, notify }) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    location: '',
    severity: 'High',
    reported_by: 'Inspector Karunakar Eede',
    zone_id: zones[0]?.zone_id || 1,
    status: 'Active',
    description: '',
  });

  const filtered = useMemo(() => {
    return accidents.filter((a) => {
      const matchS = statusFilter === 'all' || a.status === statusFilter;
      const matchSev = severityFilter === 'all' || a.severity === severityFilter;
      return matchS && matchSev;
    });
  }, [accidents, statusFilter, severityFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      location: '',
      severity: 'High',
      reported_by: 'Inspector Karunakar Eede',
      zone_id: zones[0]?.zone_id || 1,
      status: 'Active',
      description: '',
    });
    setModalOpen(true);
  };

  const openEdit = (a) => {
    setEditing(a);
    setForm({
      location: a.location,
      severity: a.severity,
      reported_by: a.reported_by,
      zone_id: a.zone_id || zones[0]?.zone_id || 1,
      status: a.status,
      description: a.description || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, zone_id: Number(form.zone_id) };
      if (editing) {
        await api.updateAccident(editing.accident_id, payload);
        notify('Accident report updated & zone congestion synced.');
      } else {
        await api.createAccident(payload);
        notify('New accident logged & congestion impact calculated.');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (a, nextStatus) => {
    try {
      await api.updateAccident(a.accident_id, { status: nextStatus });
      notify(`Incident #${a.accident_id} marked ${nextStatus}.`);
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDelete = async (a) => {
    if (!window.confirm(`Delete accident record #${a.accident_id} (${a.location})?`)) return;
    try {
      await api.deleteAccident(a.accident_id);
      notify(`Deleted incident #${a.accident_id}.`);
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <GlassCard className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-rose-400" />
              Accident & Emergency Incident Log
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Track collisions, dispatch responders, and resolve bottlenecks with automatic zone impact scoring.
            </p>
          </div>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-400 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Report Incident
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm text-slate-200"
          >
            <option value="all">All Statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm text-slate-200"
          >
            <option value="all">All Severities</option>
            {SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((a) => (
            <div
              key={a.accident_id}
              className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 flex flex-col justify-between gap-3 hover:border-slate-700 transition"
            >
              <div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
                    <h3 className="font-semibold text-white text-sm">{a.location}</h3>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <LevelBadge level={a.severity} />
                    <LevelBadge level={a.status} />
                  </div>
                </div>
                <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                  {a.description || 'No additional field notes recorded.'}
                </p>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-400">
                  <span>Zone: <strong className="text-slate-200">{a.zone_name || 'Unassigned'}</strong></span>
                  <span>Reported by: <strong className="text-slate-200">{a.reported_by}</strong></span>
                  <span>Time: <strong className="text-slate-200">{formatTimeAgo(a.time)}</strong></span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
                <div className="flex items-center gap-1.5">
                  {STATUSES.map((st) => (
                    <button
                      key={st}
                      onClick={() => handleStatusChange(a, st)}
                      disabled={a.status === st}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                        a.status === st
                          ? 'bg-slate-800 text-white border border-slate-600'
                          : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-white border border-slate-800'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openEdit(a)}
                    className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-white cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(a)}
                    className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="col-span-full py-10 text-center text-sm text-slate-400">
              No incident records found for the selected filters.
            </div>
          )}
        </div>
      </GlassCard>

      <Modal
        open={modalOpen}
        title={editing ? `Update Incident #${editing.accident_id}` : 'Report New Traffic Accident'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Exact Location / Landmark</label>
            <input
              required
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="e.g. Tech Corridor East - Flyover Exit 2"
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Zone</label>
              <select
                value={form.zone_id}
                onChange={(e) => setForm({ ...form, zone_id: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                {zones.map((z) => (
                  <option key={z.zone_id} value={z.zone_id}>{z.zone_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Severity</label>
              <select
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                {SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Reported By</label>
              <input
                required
                value={form.reported_by}
                onChange={(e) => setForm({ ...form, reported_by: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Incident Details</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe lane blockage, emergency units needed, etc."
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Save Incident' : 'Submit Incident'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
