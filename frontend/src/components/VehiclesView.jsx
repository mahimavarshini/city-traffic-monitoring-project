import React, { useMemo, useState } from 'react';
import { Car, CheckCircle2, Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { GlassCard, LevelBadge, Modal, formatTimeAgo } from './ui';

const VEHICLE_TYPES = ['Car', 'Bus', 'Truck', 'Motorcycle', 'EV', 'Emergency'];

export function VehiclesView({ vehicles, zones, onRefresh, notify }) {
  const [search, setSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    vehicle_type: 'Car',
    license_plate: '',
    vehicle_count: 1,
    zone_id: zones[0]?.zone_id || 1,
    speed_kmh: 36,
    status: 'active',
  });

  const filtered = useMemo(() => {
    return vehicles.filter((v) => {
      const q = search.trim().toLowerCase();
      const matchQ =
        !q ||
        v.license_plate.toLowerCase().includes(q) ||
        v.vehicle_type.toLowerCase().includes(q) ||
        (v.zone_name || '').toLowerCase().includes(q);
      const matchZone = zoneFilter === 'all' || String(v.zone_id) === zoneFilter;
      const matchStatus = statusFilter === 'all' || v.status === statusFilter;
      return matchQ && matchZone && matchStatus;
    });
  }, [vehicles, search, zoneFilter, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      vehicle_type: 'Car',
      license_plate: '',
      vehicle_count: 1,
      zone_id: zones[0]?.zone_id || 1,
      speed_kmh: 36,
      status: 'active',
    });
    setModalOpen(true);
  };

  const openEdit = (v) => {
    setEditing(v);
    setForm({
      vehicle_type: v.vehicle_type,
      license_plate: v.license_plate,
      vehicle_count: v.vehicle_count,
      zone_id: v.zone_id,
      speed_kmh: v.speed_kmh,
      status: v.status,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        vehicle_count: Number(form.vehicle_count),
        zone_id: Number(form.zone_id),
        speed_kmh: Number(form.speed_kmh),
      };
      if (editing) {
        await api.updateVehicle(editing.vehicle_id, payload);
        notify('Vehicle record updated & zone congestion recalculated.');
      } else {
        await api.createVehicle(payload);
        notify('Vehicle record logged & zone congestion updated.');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickExit = async (v) => {
    try {
      await api.updateVehicle(v.vehicle_id, { status: 'exited' });
      notify(`${v.license_plate} marked exited; congestion score refreshed.`);
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDelete = async (v) => {
    if (!window.confirm(`Delete vehicle record ${v.license_plate}?`)) return;
    try {
      await api.deleteVehicle(v.vehicle_id);
      notify(`Deleted record ${v.license_plate}.`);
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
              <Car className="h-5 w-5 text-cyan-400" />
              Vehicle Telemetry & Fleet Registry
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Adding, updating, or exiting vehicle batches automatically recalculates live zone congestion scores.
            </p>
          </div>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Vehicle Record
          </button>
        </div>

        {/* Filters */}
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search license plate, type, or zone..."
              className="w-full rounded-xl border border-slate-800 bg-slate-950/70 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-cyan-500/60 focus:outline-none"
            />
          </div>
          <select
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm text-slate-200 focus:border-cyan-500/60 focus:outline-none"
          >
            <option value="all">All Zones</option>
            {zones.map((z) => (
              <option key={z.zone_id} value={String(z.zone_id)}>
                {z.zone_name}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm text-slate-200 focus:border-cyan-500/60 focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active in Zone</option>
            <option value="exited">Exited</option>
          </select>
        </div>

        {/* Table */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                <th className="py-3 pr-4">Plate / Batch ID</th>
                <th className="py-3 pr-4">Type</th>
                <th className="py-3 pr-4">Count</th>
                <th className="py-3 pr-4">Zone</th>
                <th className="py-3 pr-4">Speed</th>
                <th className="py-3 pr-4">Entry</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map((v) => (
                <tr key={v.vehicle_id} className="hover:bg-slate-800/30 transition">
                  <td className="py-3 pr-4 font-mono-num font-semibold text-white">{v.license_plate}</td>
                  <td className="py-3 pr-4 text-slate-300">{v.vehicle_type}</td>
                  <td className="py-3 pr-4 font-mono-num text-cyan-300">{v.vehicle_count}</td>
                  <td className="py-3 pr-4 text-slate-300">{v.zone_name || `Zone #${v.zone_id}`}</td>
                  <td className="py-3 pr-4 font-mono-num text-slate-300">{v.speed_kmh} km/h</td>
                  <td className="py-3 pr-4 text-xs text-slate-400">{formatTimeAgo(v.entry_time)}</td>
                  <td className="py-3 pr-4">
                    <LevelBadge level={v.status} />
                  </td>
                  <td className="py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {v.status === 'active' && (
                        <button
                          onClick={() => handleQuickExit(v)}
                          title="Mark Exited"
                          className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-1.5 text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        onClick={() => openEdit(v)}
                        title="Edit Record"
                        className="rounded-lg border border-slate-700 bg-slate-800/70 p-1.5 text-slate-300 hover:text-white cursor-pointer"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(v)}
                        title="Delete Record"
                        className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    No vehicle records match your current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>

      <Modal
        open={modalOpen}
        title={editing ? `Edit Vehicle — ${editing.license_plate}` : 'Register New Vehicle Telemetry'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Vehicle Type</label>
              <select
                value={form.vehicle_type}
                onChange={(e) => setForm({ ...form, vehicle_type: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                {VEHICLE_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">License Plate / Batch</label>
              <input
                required
                value={form.license_plate}
                onChange={(e) => setForm({ ...form, license_plate: e.target.value })}
                placeholder="TS09-AB-1234"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white uppercase"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Vehicle Count</label>
              <input
                type="number"
                min={1}
                max={500}
                required
                value={form.vehicle_count}
                onChange={(e) => setForm({ ...form, vehicle_count: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Avg Speed (km/h)</label>
              <input
                type="number"
                min={0}
                max={160}
                step="0.5"
                required
                value={form.speed_kmh}
                onChange={(e) => setForm({ ...form, speed_kmh: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Assigned Zone</label>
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
              <label className="block text-xs font-medium text-slate-300 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                <option value="active">Active</option>
                <option value="exited">Exited</option>
              </select>
            </div>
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
              className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Register Vehicle'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
