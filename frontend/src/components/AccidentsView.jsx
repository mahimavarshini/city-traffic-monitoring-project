import React, { useMemo, useState } from 'react';
import { AlertTriangle, Edit3, Plus, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { Card, Modal, StatusBadge, formatTimeAgo } from './ui';

const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
const STATUSES = ['Active', 'Responding', 'Resolved'];

export function AccidentsView({ accidents, zones, onRefresh, notify }) {
  const [statusFilter, setStatusFilter] = useState('all');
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
    return accidents.filter((a) => statusFilter === 'all' || a.status === statusFilter);
  }, [accidents, statusFilter]);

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
        notify('Accident report updated.');
      } else {
        await api.createAccident(payload);
        notify('Accident reported and alert posted.');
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
      notify(`Incident #${a.accident_id} marked as ${nextStatus}.`);
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDelete = async (a) => {
    if (!window.confirm(`Delete accident record at ${a.location}?`)) return;
    try {
      await api.deleteAccident(a.accident_id);
      notify('Accident record deleted.');
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-slate-700" />
              Accident & Road Alerts
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Report road accidents so commuters can avoid blocked lanes and authorities can dispatch help.
            </p>
          </div>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C5ADC5] px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-[#b79bb7] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Report Accident
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {['all', ...STATUSES].map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                statusFilter === s
                  ? 'border-[#B2B5E0] bg-[#B2B5E0] text-slate-900'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {s === 'all' ? 'All Incidents' : s}
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((a) => (
            <div
              key={a.accident_id}
              className="rounded-lg border border-slate-200 bg-white p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="font-semibold text-slate-900 text-sm">{a.location}</h3>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge level={a.severity} />
                    <StatusBadge level={a.status} />
                  </div>
                </div>
                <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                  {a.description || 'No extra description provided.'}
                </p>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span>Zone: <strong className="text-slate-800">{a.zone_name || 'General'}</strong></span>
                  <span>Reported by: <strong className="text-slate-800">{a.reported_by}</strong></span>
                  <span>{formatTimeAgo(a.time)}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="flex items-center gap-1.5">
                  {STATUSES.map((st) => (
                    <button
                      key={st}
                      onClick={() => handleStatusChange(a, st)}
                      disabled={a.status === st}
                      className={`rounded px-2.5 py-1 text-xs font-medium border cursor-pointer ${
                        a.status === st
                          ? 'border-[#C5ADC5] bg-[#C5ADC5]/35 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openEdit(a)}
                    title="Edit"
                    className="rounded border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(a)}
                    title="Delete"
                    className="rounded border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="col-span-full py-8 text-center text-sm text-slate-500">
              No accident records in this category.
            </div>
          )}
        </div>
      </Card>

      <Modal
        open={modalOpen}
        title={editing ? `Edit Accident #${editing.accident_id}` : 'Report Road Accident'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Location / Landmark</label>
            <input
              required
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="e.g. Tech Corridor East - Main Gate"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Zone</label>
              <select
                value={form.zone_id}
                onChange={(e) => setForm({ ...form, zone_id: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              >
                {zones.map((z) => (
                  <option key={z.zone_id} value={z.zone_id}>{z.zone_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Severity</label>
              <select
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              >
                {SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Reported By</label>
              <input
                required
                value={form.reported_by}
                onChange={(e) => setForm({ ...form, reported_by: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              >
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Details</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe what happened..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#C5ADC5] px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-[#b79bb7] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Submit Report'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
