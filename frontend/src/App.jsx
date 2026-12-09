import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Car,
  Clock,
  FileText,
  Gauge,
  Globe,
  LocateFixed,
  LogOut,
  MapPin,
  MessageSquare,
  Navigation,
  PhoneCall,
  ShieldCheck,
} from 'lucide-react';
import { api, getStoredAuth, setStoredAuth } from './api/client';
import { AccidentsView } from './components/AccidentsView';
import { AuthPage } from './components/AuthPage';
import { ForecastReportsView } from './components/ForecastReportsView';
import { VehicleMixDonutChart, VijayawadaLiveMap } from './components/TrafficCharts';
import { VehiclesView } from './components/VehiclesView';
import { Card, StatCard, StatusBadge, formatTimeAgo } from './components/ui';
import {
  FAREWELL_BY_LANG,
  LANGUAGES,
  getSavedLanguage,
  getText,
  saveLanguage,
  translateZoneDetails,
  translateZoneName,
} from './i18n/translations';

const NAV_TABS = [
  { id: 'home', label: 'LIVE TRAFFIC', icon: Navigation },
  { id: 'vehicles', label: 'VEHICLES', icon: Car },
  { id: 'accidents', label: 'ACCIDENTS', icon: AlertTriangle },
  { id: 'signals', label: 'SIGNALS & FORECAST', icon: Clock },
  { id: 'copilot', label: 'AI ASSISTANT', icon: MessageSquare },
  { id: 'reports', label: 'REPORTS', icon: FileText },
];

export default function App() {
  const [authUser, setAuthUser] = useState(() => getStoredAuth()?.user || null);
  const [checkingAuth, setCheckingAuth] = useState(() => Boolean(getStoredAuth()?.token));
  const [activeTab, setActiveTab] = useState('home');
  const [tabTransitionClass, setTabTransitionClass] = useState('animate-tab-swipe-up');
  const [overview, setOverview] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [accidents, setAccidents] = useState([]);
  const [authorities, setAuthorities] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [language, setLanguage] = useState(() => getSavedLanguage());
  const [showFarewell, setShowFarewell] = useState(false);
  const farewellTimerRef = useRef(null);

  // Route Finder & Zone Filter State
  const [originId, setOriginId] = useState(1);
  const [destId, setDestId] = useState(5);
  const [mapPickMode, setMapPickMode] = useState('from');
  const [locatingGps, setLocatingGps] = useState(false);
  const [priority, setPriority] = useState('fastest');
  const [zoneFilter, setZoneFilter] = useState('all'); // 'all' | 'smooth' | 'busy'
  const [routeResult, setRouteResult] = useState(null);
  const [findingRoute, setFindingRoute] = useState(false);
  const [routeFlash, setRouteFlash] = useState(false);
  const routeCardRef = useRef(null);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const [ov, veh, acc, auth, rep] = await Promise.all([
        api.getOverview(),
        api.listVehicles(),
        api.listAccidents(),
        api.listAuthorities(),
        api.listReports(),
      ]);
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
    const stored = getStoredAuth();
    if (!stored?.token) {
      setCheckingAuth(false);
      return;
    }
    api
      .me()
      .then((user) => {
        setAuthUser(user);
        setStoredAuth({ token: stored.token, user });
      })
      .catch(() => {
        setStoredAuth(null);
        setAuthUser(null);
      })
      .finally(() => setCheckingAuth(false));
  }, []);

  useEffect(() => {
    if (authUser) {
      loadAll();
    }
  }, [authUser, loadAll]);

  useEffect(() => {
    const syncAuthFromStorage = (event) => {
      if (event && event.key && event.key !== 'vjd_traffic_auth') return;
      const stored = getStoredAuth();
      setAuthUser(stored?.user || null);
      if (!stored?.token) {
        setRouteResult(null);
      }
    };
    const handleExpired = () => {
      setStoredAuth(null);
      setAuthUser(null);
      setRouteResult(null);
    };
    window.addEventListener('storage', syncAuthFromStorage);
    window.addEventListener('vjd-auth-expired', handleExpired);
    return () => {
      window.removeEventListener('storage', syncAuthFromStorage);
      window.removeEventListener('vjd-auth-expired', handleExpired);
    };
  }, []);

  const handleAuthSuccess = (authRes) => {
    setStoredAuth(authRes);
    setAuthUser(authRes.user);
    setActiveTab('home');
    setLoading(true);
    notify(`Welcome, ${authRes.user.name}!`);
  };

  const handleLogout = () => {
    setStoredAuth(null);
    setAuthUser(null);
    setRouteResult(null);
    setActiveTab('home');
    setShowFarewell(true);
    if (farewellTimerRef.current) clearTimeout(farewellTimerRef.current);
    farewellTimerRef.current = setTimeout(() => {
      setShowFarewell(false);
    }, 2600);
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#eff0f8] text-sm text-slate-500">
        Checking session...
      </div>
    );
  }

  if (showFarewell && !authUser) {
    const fw = FAREWELL_BY_LANG[language] || FAREWELL_BY_LANG.en;
    return (
      <div
        className="min-h-screen flex items-center justify-center p-4"
        style={{ background: 'linear-gradient(155deg, #c9e0fa 0%, #e7f0fd 48%, #d7e7fb 100%)' }}
      >
        <div className="animate-page-enter w-full max-w-md rounded-[28px] bg-white border border-white p-7 text-center shadow-[0_24px_60px_rgba(30,58,138,0.16)]">
          <div className="flex justify-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#182138] text-white shadow-[0_12px_26px_rgba(24,33,56,0.28)]">
              <ShieldCheck className="h-8 w-8 text-[#93c5fd]" />
            </div>
          </div>
          <h2 className="mt-4 text-2xl font-bold text-slate-900">
            👋 {fw.title}
          </h2>
          <p className="mt-2 text-sm text-slate-500 leading-relaxed">{fw.subtitle}</p>
          <button
            type="button"
            onClick={() => {
              if (farewellTimerRef.current) clearTimeout(farewellTimerRef.current);
              setShowFarewell(false);
            }}
            className="mt-5 rounded-xl bg-[#182138] hover:bg-[#232f4f] px-6 py-2.5 text-xs font-semibold text-white shadow-[0_8px_20px_rgba(24,33,56,0.22)] cursor-pointer"
          >
            {fw.backBtn}
          </button>
        </div>
      </div>
    );
  }

  if (!authUser) {
    return (
      <AuthPage
        onAuthSuccess={handleAuthSuccess}
        language={language}
        onLanguageChange={(next) => {
          setLanguage(next);
          saveLanguage(next);
        }}
      />
    );
  }

  const t = getText(language);
  const th = t.home;
  const ts = t.sidebar;
  const isAdmin = authUser.role === 'Admin';
  const zones = overview?.zones || [];

  const handleLanguageChange = (nextLang) => {
    setLanguage(nextLang);
    saveLanguage(nextLang);
    if (routeResult) {
      api
        .getRouteAdvice({
          origin_zone_id: Number(originId),
          destination_zone_id: Number(destId),
          priority,
          language: nextLang,
        })
        .then((res) => setRouteResult(res))
        .catch(() => {});
    }
  };

  const filteredZones = zones.filter((z) => {
    if (zoneFilter === 'busy') return z.congestion_level === 'High' || z.congestion_level === 'Severe';
    if (zoneFilter === 'smooth') return z.congestion_level === 'Low' || z.congestion_level === 'Moderate';
    return true;
  });

  const runRouteSearch = async (oId = originId, dId = destId, pref = priority) => {
    if (Number(oId) === Number(dId)) {
      notify('Please select two different Vijayawada zones.', 'error');
      return;
    }
    setFindingRoute(true);
    try {
      const res = await api.getRouteAdvice({
        origin_zone_id: Number(oId),
        destination_zone_id: Number(dId),
        priority: pref,
        language,
      });
      setRouteResult(res);
      setRouteFlash(true);
      setTimeout(() => setRouteFlash(false), 900);
      notify(`Route ready: ${res.origin} → ${res.destination} (~${res.estimated_minutes} min)`);
      setTimeout(() => {
        routeCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setFindingRoute(false);
    }
  };

  const handleSwapZones = () => {
    const nextOrigin = destId;
    const nextDest = originId;
    setOriginId(nextOrigin);
    setDestId(nextDest);
    runRouteSearch(nextOrigin, nextDest, priority);
  };

  const handleDetectCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      notify('Location detection is unavailable in this browser. Pick From Zone manually or on the map.', 'error');
      return;
    }
    if (!zones.length) return;
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const toRad = (deg) => (deg * Math.PI) / 180;
        const haversineKm = (lat1, lon1, lat2, lon2) => {
          const R = 6371;
          const dLat = toRad(lat2 - lat1);
          const dLon = toRad(lon2 - lon1);
          const a =
            Math.sin(dLat / 2) ** 2 +
            Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
          return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        };

        let nearest = zones[0];
        let minKm = Infinity;
        for (const z of zones) {
          if (typeof z.lat !== 'number' || typeof z.lng !== 'number') continue;
          const d = haversineKm(latitude, longitude, z.lat, z.lng);
          if (d < minKm) {
            minKm = d;
            nearest = z;
          }
        }
        setOriginId(nearest.zone_id);
        setMapPickMode('to');
        if (Number(destId) === nearest.zone_id) {
          const alt = zones.find((z) => z.zone_id !== nearest.zone_id);
          if (alt) setDestId(alt.zone_id);
        }
        const zName = translateZoneName(nearest.zone_name, language);
        notify(`Current location matched near ${zName} (~${minKm.toFixed(1)} km). Now select To Zone!`);
        setLocatingGps(false);
      },
      () => {
        notify('Location access denied. Select From Zone manually or click Set From on the map.', 'error');
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleMapZoneClick = (zid) => {
    const clickedName = translateZoneName(
      zones.find((z) => z.zone_id === zid)?.zone_name || '',
      language
    );
    if (mapPickMode === 'from') {
      setOriginId(zid);
      setMapPickMode('to');
      notify(`From set: ${clickedName}. Now click destination dot on map (To Zone).`);
      return;
    }

    if (Number(originId) === zid) {
      notify('From and To cannot be the same zone. Please select a different destination dot.', 'error');
      return;
    }

    setDestId(zid);
    setMapPickMode('from');
    runRouteSearch(Number(originId), zid, priority);
  };

  const selectTab = (nextId) => {
    const prevIdx = NAV_TABS.findIndex((item) => item.id === activeTab);
    const nextIdx = NAV_TABS.findIndex((item) => item.id === nextId);
    setTabTransitionClass(nextIdx < prevIdx ? 'animate-tab-swipe-down' : 'animate-tab-swipe-up');
    setActiveTab(nextId);
  };

  const originZone = zones.find((z) => z.zone_id === Number(originId));
  const destZone = zones.find((z) => z.zone_id === Number(destId));

  return (
    <div className="min-h-screen sm:h-screen bg-gradient-to-br from-[#c9e0fa] via-[#e7f0fd] to-[#d7e7fb] p-2 sm:p-4 text-slate-800 sm:overflow-hidden">
      <div className="animate-page-enter mx-auto max-w-[1360px] h-full rounded-[28px] bg-[#f4f8fe] border border-white shadow-[0_24px_60px_rgba(30,58,138,0.14)] overflow-hidden flex flex-col sm:flex-row">
        {/* LEFT SIDEBAR: Clean White Navigation matching Sky-Blue & Midnight Navy Login */}
        <aside className="w-full sm:w-56 md:w-60 lg:w-64 shrink-0 bg-white/95 border-b sm:border-b-0 sm:border-r border-[#dce8fa] text-slate-700 flex flex-col justify-between py-4 sm:overflow-y-auto shadow-[4px_0_24px_rgba(30,58,138,0.05)]">
          <div>
            {/* Logged-in User Profile at Top */}
            <div className="px-4 pb-3.5 flex flex-col items-center text-center border-b border-slate-100">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#182138] text-white text-base font-bold shadow-[0_8px_20px_rgba(24,33,56,0.22)]">
                {(authUser.name || 'U').slice(0, 2).toUpperCase()}
              </div>
              <h2 className="mt-2.5 text-sm font-bold tracking-wide text-slate-900 uppercase">
                {authUser.name}
              </h2>
              <p className="text-[11px] text-slate-500 truncate max-w-full mt-0.5">
                {authUser.email}
              </p>
              <span
                className={`mt-1.5 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                  isAdmin
                    ? 'bg-[#e8f1fd] text-[#182138] border-[#c7ddf9]'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                <ShieldCheck className="h-3 w-3 text-[#2563eb]" />
                {isAdmin ? ts.adminAccess : ts.commuterViewOnly}
              </span>
            </div>

            {/* 6 Vertical Feature Tabs (Soft Sky-Blue Active Pill) */}
            <nav className="mt-3.5 px-3 space-y-1">
              {NAV_TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => selectTab(tab.id)}
                    className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold tracking-wide transition cursor-pointer rounded-xl ${
                      isActive
                        ? 'bg-gradient-to-r from-[#e8f1fd] to-[#dbeafe] text-[#182138] border border-[#bfdbfe] shadow-[0_6px_16px_rgba(37,99,235,0.10)]'
                        : 'text-slate-600 hover:bg-[#f1f6fd] hover:text-slate-900 border border-transparent'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#2563eb]' : 'text-slate-400'}`} />
                    <span className="truncate">{t.nav[tab.id] || tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom Sidebar Footer: Language Switcher + Emergency Helplines + Sleek Dark Navy LOGOUT */}
          <div className="px-3.5 space-y-2.5 mt-4 sm:mt-0">
            {/* Language Switcher Pill */}
            <div className="rounded-xl bg-[#f1f6fd] border border-[#dce8fa] px-2.5 py-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#1e3a8a] flex items-center gap-1 mb-1.5">
                <Globe className="h-3 w-3 text-[#2563eb]" />
                {ts.language}
              </p>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-white border border-[#dce8fa] p-0.5">
                {LANGUAGES.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => handleLanguageChange(l.id)}
                    className={`rounded-md px-1.5 py-1 text-[11px] font-bold transition cursor-pointer truncate ${
                      language === l.id
                        ? 'bg-[#182138] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-[#f1f6fd] border border-[#dce8fa] px-3 py-2">
              <p className="text-[10px] font-bold tracking-wider uppercase text-[#1e3a8a] flex items-center gap-1 mb-1">
                <PhoneCall className="h-3 w-3 text-[#2563eb]" />
                {ts.emergencyHelplines}
              </p>
              <div className="flex items-center justify-between text-[10px] font-semibold text-slate-700">
                <span>{ts.police}</span>
                <span>{ts.patrol}</span>
                <span>{ts.ems}</span>
              </div>
            </div>

            <div className="pt-1.5 border-t border-slate-100">
              <button
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#182138] hover:bg-[#232f4f] px-3 py-2.5 text-xs font-bold tracking-wider text-white transition cursor-pointer shadow-[0_8px_18px_rgba(24,33,56,0.20)]"
              >
                <LogOut className="h-4 w-4 shrink-0 text-[#93c5fd]" />
                <span>{ts.logout}</span>
              </button>
            </div>
          </div>
        </aside>

        {/* RIGHT MAIN CONTENT WORKSPACE */}
        <main className="flex-1 min-w-0 p-4 sm:p-5 lg:p-6 overflow-y-auto">
          {loading ? (
            <Card className="p-12 text-center text-sm text-slate-500">
              {th.loadingDashboard}
            </Card>
          ) : (
            <div key={activeTab} className={tabTransitionClass}>
              {activeTab === 'home' && overview && (
                <div className="space-y-4">
                  {/* Top Horizontal Route Search Pill Card */}
                  <Card className="p-4 sm:p-5">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        runRouteSearch();
                      }}
                      className="space-y-3"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                        {/* From / GPS Detect / Swap / To */}
                        <div className="md:col-span-7 flex items-center gap-2 rounded-full bg-[#f1f6fd] border border-[#dce8fa] px-3 py-1.5 min-w-0">
                          <button
                            type="button"
                            onClick={handleDetectCurrentLocation}
                            disabled={locatingGps}
                            title="Detect Current Location (GPS)"
                            aria-label="Detect Current Location"
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white border border-[#c7ddf9] text-[#2563eb] hover:bg-[#e8f1fd] disabled:opacity-50 cursor-pointer"
                          >
                            <LocateFixed className={`h-3.5 w-3.5 ${locatingGps ? 'animate-spin' : ''}`} />
                          </button>
                          <select
                            aria-label="From Zone"
                            value={originId}
                            onChange={(e) => setOriginId(Number(e.target.value))}
                            className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-slate-800 focus:outline-none py-1 truncate"
                          >
                            {zones.map((z) => (
                              <option key={z.zone_id} value={z.zone_id}>
                                {translateZoneName(z.zone_name, language)}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={handleSwapZones}
                            title="Swap Origin & Destination"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#182138] hover:bg-[#232f4f] text-white cursor-pointer shadow-xs"
                          >
                            <ArrowLeftRight className="h-3.5 w-3.5" />
                          </button>
                          <MapPin className="h-4 w-4 text-[#182138] shrink-0" />
                          <select
                            aria-label="To Zone"
                            value={destId}
                            onChange={(e) => setDestId(Number(e.target.value))}
                            className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-slate-800 focus:outline-none py-1 truncate"
                          >
                            {zones.map((z) => (
                              <option key={z.zone_id} value={z.zone_id}>
                                {translateZoneName(z.zone_name, language)}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Live Summary Pills */}
                        <div className="md:col-span-5 grid grid-cols-2 gap-2.5">
                          <div className="flex items-center justify-center gap-1.5 rounded-full bg-[#f1f6fd] border border-[#dce8fa] px-3 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap">
                            <Car className="h-4 w-4 text-[#2563eb] shrink-0" />
                            <span>{overview.total_active_vehicles} {th.vehiclesCount}</span>
                          </div>
                          <div className="flex items-center justify-center gap-1.5 rounded-full bg-[#f1f6fd] border border-[#dce8fa] px-3 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap">
                            <Gauge className="h-4 w-4 text-[#182138] shrink-0" />
                            <span>{overview.avg_city_speed_kmh} km/h {th.avgLabel}</span>
                          </div>
                        </div>
                      </div>

                      {/* Second Row: Route Preference Segmented Pills + Search Button */}
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex rounded-full bg-[#f1f6fd] border border-[#dce8fa] p-1">
                          {[
                            { id: 'fastest', label: th.fastestRoute },
                            { id: 'safest', label: th.safestRoute },
                            { id: 'freight', label: th.heavyVehicle },
                          ].map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setPriority(opt.id);
                                runRouteSearch(originId, destId, opt.id);
                              }}
                              className={`rounded-full px-3.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                                priority === opt.id
                                  ? 'bg-white text-[#182138] shadow-sm border border-[#c7ddf9]'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => selectTab('accidents')}
                            title={th.viewAll}
                            className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-100 px-3.5 py-1.5 text-xs font-semibold text-rose-700 transition cursor-pointer"
                          >
                            <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
                            {overview.active_accidents} {th.activeAlerts}
                          </button>
                          <button
                            type="submit"
                            disabled={findingRoute}
                            className="rounded-full bg-[#182138] hover:bg-[#232f4f] px-7 py-2 text-xs font-bold uppercase tracking-wider text-white shadow-[0_8px_18px_rgba(24,33,56,0.20)] disabled:opacity-50 cursor-pointer"
                          >
                            {findingRoute ? th.finding : th.findRoute}
                          </button>
                        </div>
                      </div>
                    </form>
                  </Card>

                  {/* AI ROUTE RESULT CARD — Appears directly below FIND ROUTE */}
                  {routeResult && (
                    <div
                      ref={routeCardRef}
                      className={`animate-route-reveal rounded-[24px] bg-gradient-to-r from-[#182138] via-[#1f2c4d] to-[#283a63] text-white p-4 sm:p-5 shadow-[0_18px_40px_rgba(24,33,56,0.24)] transition duration-300 ${
                        routeFlash ? 'ring-4 ring-sky-200/80' : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/15">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                            {routeResult.origin !== originZone?.zone_name ||
                            routeResult.destination !== destZone?.zone_name
                              ? th.clickFindRouteUpdate
                              : th.aiRoute}
                          </span>
                          <p className="text-sm sm:text-base font-bold">
                            {translateZoneName(routeResult.origin, language)} → {translateZoneName(routeResult.destination, language)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setRouteResult(null)}
                          className="rounded-full bg-white/15 hover:bg-white/25 px-3 py-1 text-[11px] font-semibold text-white transition cursor-pointer"
                        >
                          {th.close}
                        </button>
                      </div>

                      <div className="mt-3.5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                        {/* Dotted Corridor Preview */}
                        <div className="md:col-span-4 rounded-2xl bg-white/10 p-2.5">
                          <svg viewBox="0 0 260 100" className="w-full h-24">
                            <defs>
                              <pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse">
                                <circle cx="3" cy="3" r="1" fill="rgba(255,255,255,0.2)" />
                              </pattern>
                            </defs>
                            <rect width="260" height="100" fill="url(#dots)" rx="12" />
                            <path
                              d="M36 68 Q130 12 224 60"
                              fill="none"
                              stroke="#fde68a"
                              strokeWidth="2.5"
                              strokeDasharray="5 4"
                            />
                            <circle cx="36" cy="68" r="6" fill="#fde68a" />
                            <circle cx="130" cy="40" r="4.5" fill="#ffffff" />
                            <circle cx="224" cy="60" r="6" fill="#fde68a" />
                            <text x="14" y="90" fill="#ffffff" fontSize="9.5" fontWeight="600">
                              {translateZoneName(routeResult.origin, language).split(' ').slice(0, 2).join(' ')}
                            </text>
                            <text x="246" y="84" textAnchor="end" fill="#ffffff" fontSize="9.5" fontWeight="600">
                              {translateZoneName(routeResult.destination, language).split(' ').slice(0, 2).join(' ')}
                            </text>
                          </svg>
                        </div>

                        {/* Metrics */}
                        <div className="md:col-span-3 grid grid-cols-2 md:grid-cols-1 gap-2.5">
                          <div className="rounded-xl bg-white/15 px-3.5 py-2.5">
                            <p className="text-[10px] uppercase text-white/75 font-semibold">{th.estTime}</p>
                            <p className="text-lg font-bold text-amber-200">{routeResult.estimated_minutes} min</p>
                          </div>
                          <div className="rounded-xl bg-white/15 px-3.5 py-2.5">
                            <p className="text-[10px] uppercase text-white/75 font-semibold">{th.timeSaved}</p>
                            <p className="text-lg font-bold text-white">{routeResult.time_saved_minutes} min</p>
                          </div>
                        </div>

                        {/* Recommended Path & Advisory */}
                        <div className="md:col-span-5 space-y-2">
                          <p className="text-[10px] uppercase tracking-wider text-white/75 font-semibold">
                            {th.recommendedPath}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {routeResult.recommended_path.map((step, idx) => (
                              <React.Fragment key={`${step.zone_id}-${idx}`}>
                                <span className="rounded-lg bg-white/20 px-2.5 py-1 text-[11px] font-medium">
                                  {translateZoneName(step.zone_name, language)}
                                </span>
                                {idx < routeResult.recommended_path.length - 1 && (
                                  <ArrowRight className="h-3 w-3 text-amber-200" />
                                )}
                              </React.Fragment>
                            ))}
                          </div>
                          <p className="text-xs text-white/85 leading-relaxed">{routeResult.advisory}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Row 2: Live Vijayawada Map (Left) + Vehicles Currently on Road (Right) */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                    <div className="lg:col-span-8 flex flex-col [&>*]:flex-1">
                      <VijayawadaLiveMap
                        zones={zones}
                        originId={originId}
                        destId={destId}
                        mapPickMode={mapPickMode}
                        onMapPickModeChange={setMapPickMode}
                        language={language}
                        onSelectZone={handleMapZoneClick}
                      />
                    </div>
                    <div className="lg:col-span-4 flex flex-col [&>*]:flex-1">
                      <VehicleMixDonutChart breakdown={overview.vehicle_type_breakdown} language={language} />
                    </div>
                  </div>

                  {/* Row 3: Spacious 2-Column Vijayawada Zones Grid */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h1 className="text-sm font-bold tracking-wide uppercase text-slate-800">
                        {th.zonesHeading} ({filteredZones.length})
                      </h1>
                      <div className="flex items-center gap-2">
                        {[
                          { id: 'all', label: th.allZones },
                          { id: 'smooth', label: th.smoothFlow },
                          { id: 'busy', label: th.highTraffic },
                        ].map((f) => (
                          <button
                            key={f.id}
                            onClick={() => setZoneFilter(f.id)}
                            className={`rounded-full px-3.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                              zoneFilter === f.id
                                ? 'bg-[#182138] text-white shadow-xs'
                                : 'bg-white text-slate-600 border border-[#dce8fa] hover:bg-[#f1f6fd]'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {filteredZones.map((z) => (
                        <div
                          key={z.zone_id}
                          className="rounded-2xl bg-white/95 px-5 py-4 shadow-[0_8px_22px_rgba(30,58,138,0.06)] border border-white flex flex-col justify-between gap-3 hover:border-[#bfdbfe] transition"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#2563eb]" />
                                <p className="text-sm font-bold text-slate-900 truncate">
                                  {translateZoneName(z.zone_name, language)}
                                </p>
                              </div>
                              <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                                {translateZoneDetails(z.zone_id, z.area_details, language)}
                              </p>
                            </div>
                            <StatusBadge level={z.congestion_level} lang={language} />
                          </div>

                          <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-slate-100">
                            <div className="flex items-center justify-between w-full gap-4">
                              <div>
                                <p className="text-sm font-bold text-slate-900">{z.active_vehicles}</p>
                                <p className="text-[10px] uppercase text-slate-400 font-semibold">{th.vehiclesUpper}</p>
                              </div>
                              <div>
                                <p className="text-sm font-bold text-slate-800">{z.avg_speed_kmh} km/h</p>
                                <p className="text-[10px] uppercase text-slate-400 font-semibold">{th.avgSpeedUpper}</p>
                              </div>
                              <div>
                                <p className="text-sm font-bold text-slate-900">{z.congestion_score}%</p>
                                <p className="text-[10px] uppercase text-slate-400 font-semibold">{th.scoreUpper}</p>
                              </div>
                            </div>
                          </div>

                          <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                z.congestion_score >= 70
                                  ? 'bg-rose-500'
                                  : z.congestion_score >= 45
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-500'
                              }`}
                              style={{ width: `${Math.min(100, Math.max(5, z.congestion_score))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'vehicles' && (
                <VehiclesView
                  vehicles={vehicles}
                  zones={zones}
                  isAdmin={isAdmin}
                  language={language}
                  onRefresh={loadAll}
                  notify={notify}
                />
              )}

              {activeTab === 'accidents' && (
                <AccidentsView
                  accidents={accidents}
                  zones={zones}
                  isAdmin={isAdmin}
                  language={language}
                  onRefresh={loadAll}
                  notify={notify}
                />
              )}

              {(activeTab === 'signals' || activeTab === 'copilot' || activeTab === 'reports') && (
                <ForecastReportsView
                  mode={activeTab}
                  authorities={authorities}
                  reports={reports}
                  zones={zones}
                  accidents={accidents}
                  authUser={authUser}
                  isAdmin={isAdmin}
                  language={language}
                  onRefresh={loadAll}
                  notify={notify}
                />
              )}
            </div>
          )}
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-xl border px-4 py-2.5 text-sm font-medium shadow-lg ${
            toast.type === 'error'
              ? 'border-rose-300 bg-rose-50 text-rose-800'
              : 'border-[#c7ddf9] bg-white text-slate-900'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
