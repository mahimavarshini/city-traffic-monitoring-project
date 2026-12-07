import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, Car, Clock, FileText, Gauge, MapPin, Navigation } from 'lucide-react';
import { api } from './api/client';
import { AccidentsView } from './components/AccidentsView';
import { ForecastReportsView } from './components/ForecastReportsView';
import { VehiclesView } from './components/VehiclesView';
import { Card, StatCard, StatusBadge, formatTimeAgo } from './components/ui';

const NAV_TABS = [
  { id: 'home', label: 'Live Traffic & Route Finder', icon: Navigation },
  { id: 'vehicles', label: 'Vehicles', icon: Car },
  { id: 'accidents', label: 'Accidents & Alerts', icon: AlertTriangle },
  { id: 'reports', label: 'Forecast & Reports', icon: FileText },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('home');
  const [sysStatus, setSysStatus] = useState(null);
  const [overview, setOverview] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [accidents, setAccidents] = useState([]);
  const [authorities, setAuthorities] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  // Commuter Route Finder State
  const [originId, setOriginId] = useState(1);
  const [destId, setDestId] = useState(5);
  const [priority, setPriority] = useState('fastest');
  const [routeResult, setRouteResult] = useState(null);
  const [findingRoute, setFindingRoute] = useState(false);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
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
      notify(err.message || 'Unable to reach backend server.', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const zones = overview?.zones || [];

  const handleFindRoute = async (e) => {
    e.preventDefault();
    if (Number(originId) === Number(destId)) {
      notify('Please select two different zones.', 'error');
      return;
    }
    setFindingRoute(true);
    try {
      const res = await api.getRouteAdvice({
        origin_zone_id: Number(originId),
        destination_zone_id: Number(destId),
        priority,
      });
      setRouteResult(res);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setFindingRoute(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f8f9fc] text-slate-800">
      {/* Pastel Purple (#C5ADC5) & Light Steel Blue (#B2B5E0) Header */}
      <header className="bg-gradient-to-r from-[#C5ADC5] to-[#B2B5E0] text-slate-900 shadow-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight">City Traffic Monitoring</h1>
            <p className="text-xs text-slate-700">
              Live Road Status, Route Finder & Traffic Management · Guide: Karunakar Eede
            </p>
          </div>
          <span className="rounded-full bg-white/75 border border-slate-300/60 px-3 py-1 text-xs font-medium text-slate-800">
            {sysStatus?.database_mode === 'supabase' ? 'Supabase Connected' : 'Local Database'}
          </span>
        </div>

        {/* Simple Navigation Tabs */}
        <nav className="bg-white border-b border-slate-200">
          <div className="mx-auto flex max-w-6xl flex-wrap gap-1 px-4">
            {NAV_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition cursor-pointer ${
                    isActive
                      ? 'border-[#C5ADC5] bg-[#C5ADC5]/15 text-slate-900 font-semibold'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        {loading ? (
          <Card className="p-10 text-center text-sm text-slate-500">
            Loading live city traffic data...
          </Card>
        ) : (
          <>
            {activeTab === 'home' && overview && (
              <div className="space-y-6">
                {/* Summary Stats */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <StatCard
                    title="Active Vehicles"
                    value={overview.total_active_vehicles}
                    subtitle={`Across ${zones.length} city zones`}
                    icon={Car}
                  />
                  <StatCard
                    title="Active Road Incidents"
                    value={overview.active_accidents}
                    subtitle={`${overview.total_accidents} total logged`}
                    icon={AlertTriangle}
                  />
                  <StatCard
                    title="Average City Speed"
                    value={`${overview.avg_city_speed_kmh} km/h`}
                    subtitle="Current traffic flow speed"
                    icon={Gauge}
                  />
                  <StatCard
                    title="Congestion Index"
                    value={`${overview.avg_congestion_score}/100`}
                    subtitle={`${overview.critical_zones_count} zone(s) busy`}
                    icon={Clock}
                  />
                </div>

                {/* Useful Customer Feature: Smart Route Finder */}
                <Card className="p-5 border-t-4 border-t-[#B2B5E0]">
                  <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                    <Navigation className="h-5 w-5 text-slate-700" />
                    Smart Route & Travel Time Finder (AI)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Find the best route between city zones avoiding heavy traffic and active road accidents.
                  </p>

                  <form onSubmit={handleFindRoute} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">From Zone</label>
                      <select
                        value={originId}
                        onChange={(e) => setOriginId(Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
                      >
                        {zones.map((z) => (
                          <option key={z.zone_id} value={z.zone_id}>{z.zone_name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">To Zone</label>
                      <select
                        value={destId}
                        onChange={(e) => setDestId(Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
                      >
                        {zones.map((z) => (
                          <option key={z.zone_id} value={z.zone_id}>{z.zone_name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Preference</label>
                      <select
                        value={priority}
                        onChange={(e) => setPriority(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
                      >
                        <option value="fastest">Fastest Route</option>
                        <option value="safest">Safest (Avoid Accidents)</option>
                        <option value="freight">Heavy Vehicle Route</option>
                      </select>
                    </div>
                    <div className="flex items-end">
                      <button
                        type="submit"
                        disabled={findingRoute}
                        className="w-full rounded-lg bg-[#C5ADC5] px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-[#b79bb7] disabled:opacity-50 cursor-pointer"
                      >
                        {findingRoute ? 'Finding Route...' : 'Find Best Route'}
                      </button>
                    </div>
                  </form>

                  {routeResult && (
                    <div className="mt-4 rounded-lg border border-[#B2B5E0] bg-[#B2B5E0]/15 p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          Estimated Travel Time: <span className="text-slate-900 underline decoration-[#C5ADC5] decoration-2">{routeResult.estimated_minutes} min</span>
                        </span>
                        <span className="rounded-full bg-white border border-[#C5ADC5] px-3 py-0.5 text-xs font-medium text-slate-800">
                          Saves {routeResult.time_saved_minutes} min vs alternate ({routeResult.alternate_minutes} min)
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {routeResult.recommended_path.map((step, idx) => (
                          <React.Fragment key={`${step.zone_id}-${idx}`}>
                            <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800">
                              {step.zone_name} ({step.avg_speed_kmh} km/h)
                            </span>
                            {idx < routeResult.recommended_path.length - 1 && (
                              <ArrowRight className="h-3.5 w-3.5 text-slate-600" />
                            )}
                          </React.Fragment>
                        ))}
                      </div>
                      <p className="text-xs text-slate-700">{routeResult.advisory}</p>
                    </div>
                  )}
                </Card>

                {/* Live Traffic by Zone + Active Road Alerts */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <Card className="p-5 lg:col-span-7">
                    <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2 mb-3">
                      <MapPin className="h-4 w-4 text-slate-700" />
                      Live Traffic by City Zone
                    </h2>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {zones.map((z) => (
                        <div key={z.zone_id} className="rounded-lg border border-slate-200 p-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold text-sm text-slate-900">{z.zone_name}</p>
                            <StatusBadge level={z.congestion_level} />
                          </div>
                          <p className="mt-1 text-xs text-slate-500">{z.area_details}</p>
                          <div className="mt-2.5 flex items-center justify-between text-xs text-slate-700 border-t border-slate-100 pt-2">
                            <span>{z.active_vehicles} vehicles</span>
                            <span>{z.avg_speed_kmh} km/h</span>
                            <span>{z.active_accidents} alert(s)</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>

                  <Card className="p-5 lg:col-span-5">
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-slate-700" />
                        Active Road Alerts
                      </h2>
                      <button
                        onClick={() => setActiveTab('accidents')}
                        className="text-xs font-medium text-slate-700 hover:underline cursor-pointer"
                      >
                        View All →
                      </button>
                    </div>
                    <div className="space-y-3">
                      {(overview.recent_accidents || []).slice(0, 4).map((a) => (
                        <div key={a.accident_id} className="rounded-lg border border-slate-200 p-3">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-slate-900">{a.location}</p>
                            <StatusBadge level={a.status} />
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                            <span>Severity: <strong className="text-slate-700">{a.severity}</strong></span>
                            <span>{formatTimeAgo(a.time)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              </div>
            )}

            {activeTab === 'vehicles' && (
              <VehiclesView vehicles={vehicles} zones={zones} onRefresh={loadAll} notify={notify} />
            )}

            {activeTab === 'accidents' && (
              <AccidentsView accidents={accidents} zones={zones} onRefresh={loadAll} notify={notify} />
            )}

            {activeTab === 'reports' && (
              <ForecastReportsView
                authorities={authorities}
                reports={reports}
                onRefresh={loadAll}
                notify={notify}
              />
            )}
          </>
        )}
      </main>

      {/* Simple Footer */}
      <footer className="border-t border-slate-200 bg-white py-3 text-center text-xs text-slate-500">
        City Traffic Monitoring System · Built with React, FastAPI & Supabase
      </footer>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-lg border px-4 py-2.5 text-sm font-medium shadow-lg ${
            toast.type === 'error'
              ? 'border-rose-300 bg-rose-50 text-rose-800'
              : 'border-[#C5ADC5] bg-white text-slate-900'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
