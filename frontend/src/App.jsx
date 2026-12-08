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
        style={{ background: 'linear-gradient(160deg, #d7c3e2 0%, #cbb8dc 48%, #B2B5E0 100%)' }}
      >
        <div
          className="w-full max-w-md rounded-[36px] p-7 text-center"
          style={{
            background: 'linear-gradient(155deg, #fffbf6 0%, #f9f1e8 60%, #f1e5d9 100%)',
            boxShadow:
              '0 30px 65px rgba(72, 48, 108, 0.34), inset 5px 6px 14px rgba(255, 255, 255, 0.96)',
          }}
        >
          <div className="flex justify-center">
            <img
              src="/images/login-character-cutout.png"
              alt="Safe Drive"
              className="w-32 h-32 object-contain drop-shadow-md"
            />
          </div>
          <h2 className="mt-2 text-2xl font-extrabold text-[#8469a6]">
            👋 {fw.title}
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">{fw.subtitle}</p>
          <button
            type="button"
            onClick={() => {
              if (farewellTimerRef.current) clearTimeout(farewellTimerRef.current);
              setShowFarewell(false);
            }}
            className="mt-5 rounded-full px-6 py-2.5 text-xs font-bold text-white shadow-md hover:brightness-105 cursor-pointer"
            style={{
              background: 'linear-gradient(180deg, #cbb3dc 0%, #b195cf 55%, #9985c6 100%)',
            }}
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
      routeCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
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

  const originZone = zones.find((z) => z.zone_id === Number(originId));
  const destZone = zones.find((z) => z.zone_id === Number(destId));

  return (
    <div className="min-h-screen sm:h-screen bg-gradient-to-br from-[#ece4f0] via-[#f3f2f8] to-[#e4e6f5] p-2 sm:p-4 text-slate-800 sm:overflow-hidden">
      <div className="mx-auto max-w-[1360px] h-full rounded-[28px] bg-[#f6f5fa] border-2 border-white shadow-[0_24px_60px_rgba(110,95,145,0.18)] overflow-hidden flex flex-col sm:flex-row">
        {/* LEFT SIDEBAR: Fixed to viewport height on desktop with Logout pinned at bottom */}
        <aside className="w-full sm:w-56 md:w-60 lg:w-64 shrink-0 bg-gradient-to-b from-[#9c81a9] via-[#9285b3] to-[#7e84bc] text-white flex flex-col justify-between py-4 sm:overflow-y-auto">
          <div>
            {/* Logged-in User Profile at Top */}
            <div className="px-4 pb-3.5 flex flex-col items-center text-center border-b border-white/15">
              <div className="relative h-14 w-14 rounded-full p-0.5 bg-gradient-to-tr from-[#f7d8b5] via-white to-[#C5ADC5] shadow-md">
                <img
                  src="/images/login-character-cutout.png"
                  alt={authUser.name}
                  className="h-full w-full rounded-full object-cover object-top bg-[#faf3eb]"
                />
              </div>
              <h2 className="mt-2.5 text-sm font-bold tracking-wider uppercase text-white">
                {authUser.name}
              </h2>
              <p className="text-[11px] text-white/80 truncate max-w-full mt-0.5">
                {authUser.email}
              </p>
              <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                <ShieldCheck className="h-3 w-3" />
                {isAdmin ? ts.adminAccess : ts.commuterViewOnly}
              </span>
            </div>

            {/* 6 Vertical Feature Tabs (Curved White Cut-out Active Pill) */}
            <nav className="mt-3.5 pl-3.5 space-y-1">
              {NAV_TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold tracking-wide transition cursor-pointer ${
                      isActive
                        ? 'bg-[#f6f5fa] text-slate-900 rounded-l-full shadow-sm'
                        : 'text-white/90 hover:bg-white/15 rounded-l-full'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#8469a6]' : 'text-white/85'}`} />
                    <span className="truncate">{t.nav[tab.id] || tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom Sidebar Footer: Language Switcher + Emergency Helplines + Pinned LOGOUT */}
          <div className="px-4 space-y-2.5">
            {/* Language Switcher Pill */}
            <div className="rounded-xl bg-white/10 border border-white/15 px-2.5 py-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-200 flex items-center gap-1 mb-1.5">
                <Globe className="h-3 w-3" />
                {ts.language}
              </p>
              <div className="grid grid-cols-3 gap-1 rounded-full bg-white/15 p-0.5">
                {LANGUAGES.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => handleLanguageChange(l.id)}
                    className={`rounded-full px-1.5 py-1 text-[11px] font-bold transition cursor-pointer truncate ${
                      language === l.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-white/90 hover:text-white'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-white/10 border border-white/15 px-3 py-2">
              <p className="text-[10px] font-bold tracking-wider uppercase text-amber-200 flex items-center gap-1 mb-1">
                <PhoneCall className="h-3 w-3" />
                {ts.emergencyHelplines}
              </p>
              <div className="flex items-center justify-between text-[10px] font-semibold text-white/90">
                <span>{ts.police}</span>
                <span>{ts.patrol}</span>
                <span>{ts.ems}</span>
              </div>
            </div>

            <div className="pt-2 border-t border-white/15">
              <button
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-white/12 hover:bg-white/22 px-3 py-2 text-xs font-bold tracking-wider text-white transition cursor-pointer shadow-xs"
              >
                <LogOut className="h-4 w-4 shrink-0 text-amber-200" />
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
            <>
              {activeTab === 'home' && overview && (
                <div className="space-y-4">
                  {/* Top Horizontal Route Search Pill Card (matching top search bar of screenshot) */}
                  <Card className="p-4 sm:p-5 border-0 shadow-[0_10px_28px_rgba(120,105,155,0.10)]">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        runRouteSearch();
                      }}
                      className="space-y-3"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                        {/* From / Swap / To */}
                        <div className="md:col-span-7 flex items-center gap-2 rounded-full bg-[#eef0f7] px-3 py-1.5 min-w-0">
                          <MapPin className="h-4 w-4 text-[#8469a6] shrink-0 ml-1" />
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
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#8d749f] text-white hover:opacity-90 cursor-pointer"
                          >
                            <ArrowLeftRight className="h-3.5 w-3.5" />
                          </button>
                          <MapPin className="h-4 w-4 text-[#6d71ab] shrink-0" />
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
                          <div className="flex items-center justify-center gap-1.5 rounded-full bg-[#eef0f7] px-3 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap">
                            <Car className="h-4 w-4 text-[#8469a6] shrink-0" />
                            <span>{overview.total_active_vehicles} {th.vehiclesCount}</span>
                          </div>
                          <div className="flex items-center justify-center gap-1.5 rounded-full bg-[#eef0f7] px-3 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap">
                            <Gauge className="h-4 w-4 text-[#6d71ab] shrink-0" />
                            <span>{overview.avg_city_speed_kmh} km/h {th.avgLabel}</span>
                          </div>
                        </div>
                      </div>

                      {/* Second Row: Route Preference Segmented Pills + Search Button */}
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex rounded-full bg-[#eef0f7] p-1">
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
                                  ? 'bg-[#8d749f] text-white shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-2.5">
                          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#f4eef6] px-3.5 py-1.5 text-xs font-semibold text-slate-700">
                            <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
                            {overview.active_accidents} {th.activeAlerts}
                          </span>
                          <button
                            type="submit"
                            disabled={findingRoute}
                            className="rounded-full bg-gradient-to-r from-[#C5ADC5] to-[#B2B5E0] px-7 py-2 text-xs font-bold uppercase tracking-wider text-slate-900 shadow-sm hover:opacity-95 disabled:opacity-50 cursor-pointer"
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
                      className={`rounded-3xl bg-gradient-to-r from-[#7d6896] via-[#7674a6] to-[#686da3] text-white p-4 sm:p-5 shadow-[0_18px_40px_rgba(105,90,145,0.24)] transition duration-300 ${
                        routeFlash ? 'ring-4 ring-amber-200/80' : ''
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

                  {/* 2-Column Workspace: Zone Results List (Left) + Alerts & Charts (Right) */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* Left Column: Zone Results + Charts */}
                    <div className="lg:col-span-8 space-y-5">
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
                                  ? 'bg-[#8d749f] text-white'
                                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Ticket-style Horizontal Zone Cards */}
                      <div className="space-y-3">
                        {filteredZones.map((z) => (
                          <div
                            key={z.zone_id}
                            className="rounded-2xl bg-white px-5 py-4 shadow-[0_6px_20px_rgba(130,115,165,0.08)] border border-slate-100 flex flex-wrap items-center justify-between gap-4 hover:border-[#B2B5E0] transition"
                          >
                            <div className="min-w-[180px] flex-1">
                              <div className="flex items-center gap-2">
                                <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-r from-[#C5ADC5] to-[#B2B5E0]" />
                                <p className="text-sm font-bold text-slate-900">
                                  {translateZoneName(z.zone_name, language)}
                                </p>
                              </div>
                              <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                                {translateZoneDetails(z.zone_id, z.area_details, language)}
                              </p>
                            </div>

                            <div className="flex items-center gap-6 text-center">
                              <div>
                                <p className="text-sm font-bold text-slate-900">{z.active_vehicles}</p>
                                <p className="text-[10px] uppercase text-slate-400 font-semibold">{th.vehiclesUpper}</p>
                              </div>
                              <div className="text-xs text-slate-400 font-medium">
                                <p className="text-slate-800 font-bold text-sm">{z.avg_speed_kmh} km/h</p>
                                <p className="text-[10px] uppercase text-slate-400 font-semibold">{th.avgSpeedUpper}</p>
                              </div>
                              <div>
                                <p className="text-sm font-bold text-slate-900">{z.congestion_score}/100</p>
                                <p className="text-[10px] uppercase text-slate-400 font-semibold">{th.scoreUpper}</p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2.5">
                              <StatusBadge level={z.congestion_level} lang={language} />
                              <button
                                onClick={() => {
                                  setOriginId(z.zone_id);
                                  const nextDest = z.zone_id === 5 ? 1 : 5;
                                  setDestId(nextDest);
                                  runRouteSearch(z.zone_id, nextDest, priority);
                                }}
                                className="rounded-full bg-[#C5ADC5]/40 hover:bg-[#C5ADC5]/70 px-3.5 py-1.5 text-[11px] font-bold text-slate-900 transition cursor-pointer"
                              >
                                {th.routeBtn}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Live Vijayawada Junction Map */}
                      <VijayawadaLiveMap
                        zones={zones}
                        language={language}
                        onSelectZone={(zid) => {
                          setOriginId(zid);
                          const nextDest = zid === 5 ? 1 : 5;
                          setDestId(nextDest);
                          runRouteSearch(zid, nextDest, priority);
                        }}
                      />
                    </div>

                    {/* Right Column: Active Road Alerts & Vehicle Mix */}
                    <div className="lg:col-span-4 space-y-4">
                      <Card className="p-4">
                        <div className="flex items-center justify-between mb-3">
                          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                            <AlertTriangle className="h-4 w-4 text-rose-500" />
                            {th.activeRoadAlerts}
                          </h3>
                          <button
                            onClick={() => setActiveTab('accidents')}
                            className="text-xs font-semibold text-[#8469a6] hover:underline cursor-pointer"
                          >
                            {th.viewAll}
                          </button>
                        </div>
                        <div className="space-y-2.5">
                          {(overview.recent_accidents || []).slice(0, 3).map((a) => (
                            <div key={a.accident_id} className="rounded-xl border border-slate-200 p-2.5">
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-xs font-semibold text-slate-900">{a.location}</p>
                                <StatusBadge level={a.status} lang={language} />
                              </div>
                              <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                                <span>{t.badges?.[a.severity] || a.severity}</span>
                                <span>{formatTimeAgo(a.time)}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </Card>

                      <VehicleMixDonutChart breakdown={overview.vehicle_type_breakdown} language={language} />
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
            </>
          )}
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-xl border px-4 py-2.5 text-sm font-medium shadow-lg ${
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
