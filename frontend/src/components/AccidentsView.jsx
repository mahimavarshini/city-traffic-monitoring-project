import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Camera, Edit3, Image as ImageIcon, Lock, Plus, Trash2, Upload, X } from 'lucide-react';
import { api } from '../api/client';
import { Card, Modal, StatusBadge, formatTimeAgo } from './ui';
import { getText, translateZoneName } from '../i18n/translations';

const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
const STATUSES = ['Active', 'Responding', 'Resolved'];

function compressImageElement(img, maxDim = 720, quality = 0.74) {
  const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
  const w = Math.max(1, Math.round((img.width || 640) * scale));
  const h = Math.max(1, Math.round((img.height || 480) * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', quality);
}

export function AccidentsView({ accidents, zones, isAdmin, language = 'en', onRefresh, notify }) {
  const ta = getText(language).accidents;
  const fullT = getText(language);

  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  const [form, setForm] = useState({
    location: '',
    severity: 'High',
    reported_by: 'Inspector Karunakar Eede',
    zone_id: zones[0]?.zone_id || 1,
    status: 'Active',
    description: '',
    photo_url: '',
  });

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const filtered = useMemo(() => {
    return accidents.filter((a) => statusFilter === 'all' || a.status === statusFilter);
  }, [accidents, statusFilter]);

  const openCreate = () => {
    stopCamera();
    setEditing(null);
    setForm({
      location: '',
      severity: 'High',
      reported_by: 'Inspector Karunakar Eede',
      zone_id: zones[0]?.zone_id || 1,
      status: 'Active',
      description: '',
      photo_url: '',
    });
    setModalOpen(true);
  };

  const openEdit = (a) => {
    stopCamera();
    setEditing(a);
    setForm({
      location: a.location,
      severity: a.severity,
      reported_by: a.reported_by,
      zone_id: a.zone_id || zones[0]?.zone_id || 1,
      status: a.status,
      description: a.description || '',
      photo_url: a.photo_url || '',
    });
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    stopCamera();
    setModalOpen(false);
  };

  const handleFilePick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const compressed = compressImageElement(img);
        setForm((prev) => ({ ...prev, photo_url: compressed }));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleOpenCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      notify('Camera is unavailable in this browser. Please use Upload Photo instead.', 'error');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      notify('Camera access denied or no camera found. Please use Upload Photo instead.', 'error');
    }
  };

  const handleCaptureSnapshot = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.74);
    setForm((prev) => ({ ...prev, photo_url: dataUrl }));
    stopCamera();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        zone_id: Number(form.zone_id),
        photo_url: form.photo_url || null,
      };
      if (editing) {
        await api.updateAccident(editing.accident_id, payload);
        notify('Accident report updated.');
      } else {
        await api.createAccident(payload);
        notify('Accident reported and alert posted.');
      }
      handleCloseModal();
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
              {ta.title}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAdmin ? ta.adminSub : ta.userSub}
            </p>
          </div>
          {isAdmin ? (
            <button
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#182138] hover:bg-[#232f4f] px-4 py-2 text-sm font-semibold text-white shadow-[0_6px_16px_rgba(24,33,56,0.20)] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {ta.reportAccident}
            </button>
          ) : (
            <span className="rounded-full border border-[#c7ddf9] bg-[#e8f1fd] px-3 py-1 text-xs font-medium text-[#182138]">
              {ta.viewOnly}
            </span>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {['all', ...STATUSES].map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                statusFilter === s
                  ? 'border-[#182138] bg-[#182138] text-white font-semibold'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-[#f1f6fd]'
              }`}
            >
              {s === 'all' ? ta.allIncidents : fullT.badges?.[s] || s}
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
                    <StatusBadge level={a.severity} lang={language} />
                    <StatusBadge level={a.status} lang={language} />
                  </div>
                </div>

                {isAdmin && a.photo_url ? (
                  <button
                    type="button"
                    onClick={() => setPreviewPhoto({ url: a.photo_url, title: a.location })}
                    className="mt-2.5 block w-full overflow-hidden rounded-lg border border-slate-200 hover:opacity-95 cursor-pointer group relative"
                    title={ta.scenePhoto}
                  >
                    <img
                      src={a.photo_url}
                      alt={a.location}
                      className="h-40 w-full object-cover"
                    />
                    <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-slate-900/70 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                      <ImageIcon className="h-3 w-3" />
                      {ta.scenePhoto}
                    </span>
                  </button>
                ) : (
                  !isAdmin &&
                  a.has_photo && (
                    <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-[#c7ddf9] bg-[#f1f6fd] px-3 py-1.5 text-[11px] font-semibold text-[#182138]">
                      <Lock className="h-3.5 w-3.5 text-[#2563eb]" />
                      <span>{ta.photoRestricted}</span>
                    </div>
                  )
                )}

                <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                  {a.description || '—'}
                </p>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span>{ta.zoneLabel}: <strong className="text-slate-800">{translateZoneName(a.zone_name, language) || 'General'}</strong></span>
                  <span>{ta.reportedBy}: <strong className="text-slate-800">{a.reported_by}</strong></span>
                  <span>{formatTimeAgo(a.time)}</span>
                </div>
              </div>

              {isAdmin && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="flex items-center gap-1.5">
                    {STATUSES.map((st) => (
                      <button
                        key={st}
                        onClick={() => handleStatusChange(a, st)}
                        disabled={a.status === st}
                        className={`rounded px-2.5 py-1 text-xs font-medium border cursor-pointer ${
                          a.status === st
                            ? 'border-[#c7ddf9] bg-[#e8f1fd] text-[#182138]'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-[#f1f6fd]'
                        }`}
                      >
                        {fullT.badges?.[st] || st}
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
              )}
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="col-span-full py-8 text-center text-sm text-slate-500">
              No accident records in this category.
            </div>
          )}
        </div>
      </Card>

      {/* Report / Edit Accident Modal with Scene Photo Upload & Camera Capture */}
      <Modal
        open={modalOpen}
        title={editing ? `#${editing.accident_id}` : ta.reportAccident}
        onClose={handleCloseModal}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Location / Landmark</label>
            <input
              required
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="e.g. Benz Circle - MG Road Signal"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{ta.zoneLabel}</label>
              <select
                value={form.zone_id}
                onChange={(e) => setForm({ ...form, zone_id: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              >
                {zones.map((z) => (
                  <option key={z.zone_id} value={z.zone_id}>
                    {translateZoneName(z.zone_name, language)}
                  </option>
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
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>{fullT.badges?.[s] || s}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{ta.reportedBy}</label>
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
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{fullT.badges?.[s] || s}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Details</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe what happened..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            />
          </div>

          {/* Accident Scene Photo (Upload or Live Camera Snap) */}
          <div className="rounded-xl border border-dashed border-[#bfdbfe] bg-[#f1f6fd] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">{ta.photoLabel}</span>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFilePick}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#c7ddf9] bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-[#e8f1fd] cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5 text-[#2563eb]" />
                  {ta.uploadPhoto}
                </button>
                <button
                  type="button"
                  onClick={cameraOpen ? stopCamera : handleOpenCamera}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#c7ddf9] bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-[#e8f1fd] cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5 text-[#182138]" />
                  {ta.cameraSnap}
                </button>
              </div>
            </div>

            {cameraOpen && (
              <div className="space-y-2">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full max-h-48 rounded-lg bg-slate-900 object-cover"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    {ta.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={handleCaptureSnapshot}
                    className="rounded-lg bg-[#182138] hover:bg-[#232f4f] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                  >
                    {ta.capture}
                  </button>
                </div>
              </div>
            )}

            {form.photo_url && !cameraOpen && (
              <div className="relative">
                <img
                  src={form.photo_url}
                  alt="Accident preview"
                  className="max-h-40 w-full rounded-lg object-cover border border-slate-200"
                />
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, photo_url: '' }))}
                  className="mt-1.5 inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                  {ta.removePhoto}
                </button>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleCloseModal}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              {ta.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#182138] hover:bg-[#232f4f] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer"
            >
              {saving ? '...' : editing ? ta.saveChanges : ta.submitReport}
            </button>
          </div>
        </form>
      </Modal>

      {/* Full-Size Accident Scene Photo Viewer */}
      <Modal
        open={Boolean(previewPhoto)}
        title={previewPhoto?.title || ta.scenePhoto}
        onClose={() => setPreviewPhoto(null)}
      >
        {previewPhoto && (
          <img
            src={previewPhoto.url}
            alt={previewPhoto.title}
            className="w-full max-h-[68vh] rounded-xl object-contain bg-slate-50"
          />
        )}
      </Modal>
    </div>
  );
}
