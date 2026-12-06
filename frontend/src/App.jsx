import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  Car,
  Database,
  FileBarChart2,
  Gauge,
  LayoutDashboard,
  Radio,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { api } from './api/client';
import { AccidentsView } from './components/AccidentsView';
import { AILabView } from './components/AILabView';
import { CityNetworkMap } from './components/CityNetworkMap';
import { CongestionTrendChart } from './components/CongestionTrendChart';
import { ReportsZonesView } from './components/ReportsZonesView';
import { VehiclesView } from './components/VehiclesView';
import { GlassCard, KpiCard, LevelBadge, Modal, formatTimeAgo } from './components/ui';

const NAV_TABS = [
  { id: 'overview', label: 'Command Overview', icon: LayoutDashboard },
  { id: 'vehicles', label: 'Vehicle Telemetry', icon: Car },
  { id: 'accidents', label: 'Accident Reports', icon: ShieldAlert },
  { id: 'ai', label: 'AI Traffic Lab', icon: BrainCircuit },
  { id: 'reports', label: 'Zones & Reports', icon: FileBarChart2 },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [sysStatus, setSysStatus] = useState(null);
  const [overview, setOverview] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [accidents, setAccidents] = useState([]);
  const [authorities, setAuthorities] = useState([]);
  const [reports, setReports] = useState([]);
  const [selectedZoneId, setSelectedZoneId] = useState(1);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [autoPulse, setAutoPulse] = useState(false);
  const [archModalOpen, setArchModalOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3800);
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const [sys, ov, veh, acc, auth, rep] = await Promise.all([
        api.getSystemStatus(),
        api.getOverview(),
        api.listVehicles(),
        api.listAccidents(),
        api.listAuthorities(),
        api.listReports(),
      ]);
      setSysStatus(sys);
      setOverview(ov);
      setVehicles(veh);
      setAccidents(acc);
      setAuthorities(auth);
      setReports(rep);
    } catch (err) {
      notify(err.message || 'Unable to connect to FastAPI backend on port 8000.', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSensorPulse = useCallback(async () => {
    setSimulating(true);
    try {
      await api.simulateSensorTick();
      await loadAll();
      notify('Live IoT & GPS sensor telemetry pulse ingested.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSimulating(false);
    }
  }, [loadAll, notify]);

  useEffect(() => {
    if (!autoPulse) return undefined;
    const timer = setInterval(() => {
      handleSensorPulse();
    }, 10000);
    return () => clearInterval(timer);
  }, [autoPulse, handleSensorPulse]);

  const zones = overview?.zones || [];
  const vehicleBreakdown = overview?.vehicle_type_breakdown || {};
  const totalFleetUnits = Object.values(vehicleBreakdown).reduce((a, b) => a + b, 0) || 1;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Command Header */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#060b14]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/40 bg-gradient-to-br from-cyan-500/25 to-emerald-500/15 text-cyan-300 shadow-lg shadow-cyan-500/10">
              <Radio className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">
                  City Traffic Monitoring
                </h1>
                <span className="hidden sm:inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                  3-Tier Live
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Smart Urban Mobility Command · Mentor: Karunakar Eede
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setArchModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/40 cursor-pointer"
            >
              <Database className="h-3.5 w-3.5 text-cyan-400" />
              {sysStatus?.database_mode === 'supabase' ? 'Supabase Connected' : 'Local SQLite (Supabase Ready)'}
            </button>

            <button
              onClick={() => setAutoPulse((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                autoPulse
                  ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700/80 bg-slate-900/80 text-slate-300 hover:text-white'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${autoPulse ? 'bg-emerald-400 animate-ping' : 'bg-slate-500'}`} />
              Auto-Telemetry {autoPulse ? 'ON' : 'OFF'}
            </button>

            <button
              onClick={handleSensorPulse}
              disabled={simulating}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${simulating ? 'animate-spin' : ''}`} />
              Simulate IoT Pulse
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex gap-1 overflow-x-auto pb-2">
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium transition cursor-pointer ${
                  active
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/35'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200 border border-transparent'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {loading ? (
          <GlassCard className="p-12 text-center text-slate-400">
            Connecting Presentation Tier (React) → Application Tier (FastAPI) → Data Tier...
          </GlassCard>
        ) : (
          <>
            {activeTab === 'overview' && overview && (
              <div className="space-y-6">
                {/* KPI Strip */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <KpiCard
                    title="Active Vehicles"
                    value={overview.total_active_vehicles}
                    subtitle={`Across ${zones.length} city zones (${overview.total_vehicle_records} records)`}
                    icon={Car}
                    accent="cyan"
                  />
                  <KpiCard
                    title="Active Incidents"
                    value={overview.active_accidents}
                    subtitle={`${overview.total_accidents} total logged incidents`}
                    icon={AlertTriangle}
                    accent="rose"
                  />
                  <KpiCard
                    title="Congestion Index"
                    value={`${overview.avg_congestion_score}/100`}
                    subtitle={`${overview.critical_zones_count} zone(s) in High/Severe state`}
                    icon={Activity}
                    accent="amber"
                  />
                  <KpiCard
                    title="Mean Network Speed"
                    value={`${overview.avg_city_speed_kmh} km/h`}
                    subtitle="Live GPS & sensor velocity mean"
                    icon={Gauge}
                    accent="emerald"
                  />
                </div>

                {/* Map + Trends */}
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                  <div className="xl:col-span-7">
                    <CityNetworkMap
                      zones={zones}
                      selectedZoneId={selectedZoneId}
                      onSelectZone={setSelectedZoneId}
                    />
                  </div>
                  <div className="xl:col-span-5 space-y-6">
                    <CongestionTrendChart zones={zones} history={overview.congestion_history || []} />

                    <GlassCard className="p-5">
                      <h3 className="text-sm font-semibold text-white mb-3">Active Vehicle Mix</h3>
                      <div className="space-y-2.5">
                        {Object.entries(vehicleBreakdown).map(([vType, count]) => {
                          const pct = Math.round((count / totalFleetUnits) * 100);
                          return (
                            <div key={vType}>
                              <div className="flex justify-between text-xs mb-1">
                                <span className="text-slate-300">{vType}</span>
                                <span className="font-mono-num text-slate-300">
                                  {count} ({pct}%)
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </GlassCard>
                  </div>
                </div>

                {/* Zone Matrix & Recent Incidents */}
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                  <GlassCard className="p-5 xl:col-span-7">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-base font-semibold text-white">Zone Congestion Matrix</h3>
                      <button
                        onClick={() => setActiveTab('ai')}
                        className="text-xs font-medium text-cyan-300 hover:underline cursor-pointer"
                      >
                        Open AI Signal Optimizer →
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {zones.map((z) => (
                        <div
                          key={z.zone_id}
                          onClick={() => setSelectedZoneId(z.zone_id)}
                          className={`rounded-xl border p-3.5 transition cursor-pointer ${
                            selectedZoneId === z.zone_id
                              ? 'border-cyan-500/50 bg-cyan-500/5'
                              : 'border-slate-800 bg-slate-950/55 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm text-white">{z.zone_name}</span>
                            <LevelBadge level={z.congestion_level} />
                          </div>
                          <div className="mt-2.5 flex items-center justify-between text-xs text-slate-400 font-mono-num">
                            <span>Score: <strong className="text-white">{z.congestion_score}</strong></span>
                            <span>{z.active_vehicles} veh</span>
                            <span>{z.avg_speed_kmh} km/h</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </GlassCard>

                  <GlassCard className="p-5 xl:col-span-5">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-base font-semibold text-white">Recent Incidents</h3>
                      <button
                        onClick={() => setActiveTab('accidents')}
                        className="text-xs font-medium text-rose-300 hover:underline cursor-pointer"
                      >
                        Manage All →
                      </button>
                    </div>
                    <div className="space-y-2.5">
                      {(overview.recent_accidents || []).slice(0, 4).map((a) => (
                        <div key={a.accident_id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-white">{a.location}</p>
                            <LevelBadge level={a.status} />
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                            <span>Severity: <strong className="text-slate-200">{a.severity}</strong></span>
                            <span>{formatTimeAgo(a.time)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </GlassCard>
                </div>
              </div>
            )}

            {activeTab === 'vehicles' && (
              <VehiclesView vehicles={vehicles} zones={zones} onRefresh={loadAll} notify={notify} />
            )}

            {activeTab === 'accidents' && (
              <AccidentsView accidents={accidents} zones={zones} onRefresh={loadAll} notify={notify} />
            )}

            {activeTab === 'ai' && (
              <AILabView zones={zones} onRefresh={loadAll} notify={notify} />
            )}

            {activeTab === 'reports' && (
              <ReportsZonesView
                zones={zones}
                authorities={authorities}
                reports={reports}
                onRefresh={loadAll}
                notify={notify}
              />
            )}
          </>
        )}
      </main>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-xl border px-4 py-3 text-sm font-medium shadow-2xl backdrop-blur-md ${
            toast.type === 'error'
              ? 'border-rose-500/40 bg-rose-950/90 text-rose-200'
              : 'border-emerald-500/40 bg-emerald-950/90 text-emerald-200'
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* 3-Tier & Supabase Architecture Info Modal */}
      <Modal
        open={archModalOpen}
        title="3-Tier Architecture & Supabase Connection"
        onClose={() => setArchModalOpen(false)}
        maxWidth="max-w-xl"
      >
        <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3">
              <p className="font-semibold text-cyan-300">Tier 1: Presentation</p>
              <p className="mt-1 text-slate-400">React 19 + Vite + Tailwind CSS Command Center UI</p>
            </div>
            <div className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-3">
              <p className="font-semibold text-violet-300">Tier 2: Application & AI</p>
              <p className="mt-1 text-slate-400">FastAPI Service Layer + Predictive ML, Route & Copilot AI</p>
            </div>
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3">
              <p className="font-semibold text-emerald-300">Tier 3: Data Access</p>
              <p className="mt-1 text-slate-400">
                Active Mode: <strong className="text-white">{sysStatus?.database_mode || 'sqlite_local'}</strong>
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-2">
            <p className="font-semibold text-white">Connect Your Live Supabase Project in 3 Steps:</p>
            <ol className="list-decimal pl-4 space-y-1 text-slate-300">
              <li>Create a project in Supabase and open the <strong>SQL Editor</strong>.</li>
              <li>Run <code className="text-cyan-300">supabase/schema.sql</code> followed by <code className="text-cyan-300">supabase/seed.sql</code>.</li>
              <li>
                Copy <code className="text-cyan-300">backend/.env.example</code> to <code className="text-cyan-300">backend/.env</code>,
                paste <code className="text-cyan-300">SUPABASE_URL</code> & <code className="text-cyan-300">SUPABASE_KEY</code>, and restart FastAPI.
              </li>
            </ol>
          </div>
        </div>
      </Modal>
    </div>
  );
}
