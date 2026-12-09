import React, { useMemo, useState } from 'react';
import { Car, Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { Card, Modal, StatusBadge, formatTimeAgo } from './ui';
import { getText, translateZoneName } from '../i18n/translations';

const VEHICLE_TYPES = ['Car', 'Bus', 'Truck', 'Motorcycle', 'EV', 'Emergency'];

export function VehiclesView({ vehicles, zones, isAdmin, language = 'en', onRefresh, notify }) {
  const tv = getText(language).vehicles;
  const fullT = getText(language);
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
        notify('Vehicle record updated.');
      } else {
        await api.createVehicle(payload);
        notify('Vehicle record added.');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkExited = async (v) => {
    try {
      await api.updateVehicle(v.vehicle_id, { status: 'exited' });
      notify(`${v.license_plate} marked as exited.`);
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDelete = async (v) => {
    if (!window.confirm(`Delete vehicle record ${v.license_plate}?`)) return;
    try {
      await api.deleteVehicle(v.vehicle_id);
      notify(`Deleted ${v.license_plate}.`);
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
              <Car className="h-5 w-5 text-slate-700" />
              {tv.title}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAdmin ? tv.adminSub : tv.userSub}
            </p>
          </div>
          {isAdmin ? (
            <button
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#182138] hover:bg-[#232f4f] px-4 py-2 text-sm font-semibold text-white shadow-[0_6px_16px_rgba(24,33,56,0.20)] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {tv.addVehicle}
            </button>
          ) : (
            <span className="rounded-full border border-[#c7ddf9] bg-[#e8f1fd] px-3 py-1 text-xs font-medium text-[#182138]">
              {tv.viewOnly}
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tv.searchPlaceholder}
              className="w-full rounded-lg border border-slate-200 bg-[#f1f6fd] py-2 pl-9 pr-3 text-sm text-slate-800 placeholder-slate-400 focus:border-[#2563eb] focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-[#f1f6fd] px-3 py-2 text-sm text-slate-800 focus:border-[#2563eb] focus:bg-white focus:outline-none"
          >
            <option value="all">{tv.allZones}</option>
            {zones.map((z) => (
              <option key={z.zone_id} value={String(z.zone_id)}>
                {translateZoneName(z.zone_name, language)}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-[#f1f6fd] px-3 py-2 text-sm text-slate-800 focus:border-[#2563eb] focus:bg-white focus:outline-none"
          >
            <option value="all">{tv.allStatuses}</option>
            <option value="active">{tv.active}</option>
            <option value="exited">{tv.exited}</option>
          </select>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#dce8fa] bg-[#f1f6fd] text-xs font-semibold uppercase text-slate-700">
                <th className="py-2.5 px-3">{tv.plate}</th>
                <th className="py-2.5 px-3">{tv.type}</th>
                <th className="py-2.5 px-3">{tv.count}</th>
                <th className="py-2.5 px-3">{tv.zone}</th>
                <th className="py-2.5 px-3">{tv.speed}</th>
                <th className="py-2.5 px-3">{tv.time}</th>
                <th className="py-2.5 px-3">{tv.status}</th>
                {isAdmin && <th className="py-2.5 px-3 text-right">{tv.actions}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.map((v) => (
                <tr key={v.vehicle_id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-medium text-slate-900">{v.license_plate}</td>
                  <td className="py-2.5 px-3 text-slate-700">{fullT.vehicleTypes?.[v.vehicle_type] || v.vehicle_type}</td>
                  <td className="py-2.5 px-3 text-slate-700">{v.vehicle_count}</td>
                  <td className="py-2.5 px-3 text-slate-700">
                    {translateZoneName(v.zone_name, language) || `Zone #${v.zone_id}`}
                  </td>
                  <td className="py-2.5 px-3 text-slate-700">{v.speed_kmh} km/h</td>
                  <td className="py-2.5 px-3 text-xs text-slate-500">{formatTimeAgo(v.entry_time)}</td>
                  <td className="py-2.5 px-3">
                    <StatusBadge level={v.status} lang={language} />
                  </td>
                  {isAdmin && (
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {v.status === 'active' && (
                          <button
                            onClick={() => handleMarkExited(v)}
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            {tv.markExited}
                          </button>
                        )}
                        <button
                          onClick={() => openEdit(v)}
                          title="Edit"
                          className="rounded border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(v)}
                          title="Delete"
                          className="rounded border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={isAdmin ? 8 : 7} className="py-8 text-center text-slate-500">
                    {tv.empty}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={modalOpen}
        title={editing ? `Edit Vehicle — ${editing.license_plate}` : 'Add New Vehicle'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Vehicle Type</label>
              <select
                value={form.vehicle_type}
                onChange={(e) => setForm({ ...form, vehicle_type: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              >
                {VEHICLE_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">License Plate</label>
              <input
                required
                value={form.license_plate}
                onChange={(e) => setForm({ ...form, license_plate: e.target.value })}
                placeholder="TS09-AB-1234"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 uppercase"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Vehicle Count</label>
              <input
                type="number"
                min={1}
                max={500}
                required
                value={form.vehicle_count}
                onChange={(e) => setForm({ ...form, vehicle_count: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Speed (km/h)</label>
              <input
                type="number"
                min={0}
                max={160}
                step="0.5"
                required
                value={form.speed_kmh}
                onChange={(e) => setForm({ ...form, speed_kmh: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              />
            </div>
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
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
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#182138] hover:bg-[#232f4f] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Vehicle'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
