import React, { useEffect, useState } from 'react';
import { ArrowRight, Bot, Cpu, Navigation, Send, Sparkles, TrendingDown, TrendingUp, Zap } from 'lucide-react';
import { api } from '../api/client';
import { GlassCard, LevelBadge } from './ui';

const QUICK_PROMPTS = [
  'Which zone needs signal optimization right now?',
  'Summarize active accidents and incident risk',
  'Suggest the best diversion route for peak congestion',
  'Give an executive citywide traffic briefing',
];

export function AILabView({ zones, onRefresh, notify }) {
  const [predictions, setPredictions] = useState([]);
  const [loadingPreds, setLoadingPreds] = useState(true);
  const [optimizingId, setOptimizingId] = useState(null);

  // Route Advisor State
  const [originId, setOriginId] = useState(zones[0]?.zone_id || 1);
  const [destId, setDestId] = useState(zones[4]?.zone_id || zones[1]?.zone_id || 2);
  const [priority, setPriority] = useState('fastest');
  const [routeResult, setRouteResult] = useState(null);
  const [loadingRoute, setLoadingRoute] = useState(false);

  // AI Copilot State
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'AI Traffic Operations Copilot online. Ask me about congestion forecasts, active accidents, signal cycle tuning, or optimal diversion corridors.',
      metrics: [],
      actions: [],
      engine: 'smart-traffic-ml',
    },
  ]);
  const [asking, setAsking] = useState(false);

  const loadPredictions = async () => {
    setLoadingPreds(true);
    try {
      const data = await api.getAIPredictions();
      setPredictions(data);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoadingPreds(false);
    }
  };

  useEffect(() => {
    loadPredictions();
  }, []);

  const handleOptimizeSignal = async (zoneId) => {
    setOptimizingId(zoneId);
    try {
      const res = await api.optimizeSignal(zoneId);
      notify(
        `AI tuned ${res.zone_name} signal cycle to ${res.applied_signal_cycle_sec}s (est. -${res.estimated_delay_reduction_pct}% delay).`
      );
      await Promise.all([loadPredictions(), onRefresh()]);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setOptimizingId(null);
    }
  };

  const handleComputeRoute = async (e) => {
    e?.preventDefault();
    if (originId === destId) {
      notify('Select two different zones for origin and destination.', 'error');
      return;
    }
    setLoadingRoute(true);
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
      setLoadingRoute(false);
    }
  };

  const sendCopilotQuery = async (promptText) => {
    const q = (promptText ?? question).trim();
    if (!q) return;
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    if (!promptText) setQuestion('');
    setAsking(true);
    try {
      const res = await api.askCopilot(q);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.answer,
          metrics: res.key_metrics || [],
          actions: res.recommended_actions || [],
          engine: res.engine,
        },
      ]);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. AI Predictive Congestion & Signal Optimizer */}
      <GlassCard className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Cpu className="h-5 w-5 text-cyan-400" />
              AI Congestion Forecast & Adaptive Signal Optimizer
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Multi-factor forecasting (+1h / +2h / +4h) combining historical slope, rush-hour curve, vehicle saturation & incident risk.
            </p>
          </div>
          <button
            onClick={loadPredictions}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            Re-run AI Forecast
          </button>
        </div>

        {loadingPreds ? (
          <div className="py-10 text-center text-sm text-slate-400">Running predictive traffic model...</div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {predictions.map((p) => {
              const needsTune = p.recommended_signal_cycle_sec !== p.current_signal_cycle_sec;
              return (
                <div
                  key={p.zone_id}
                  className="rounded-xl border border-slate-800 bg-slate-950/65 p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-white text-sm">{p.zone_name}</h3>
                        <span className="text-[11px] text-slate-400">
                          Model confidence: <span className="font-mono-num text-cyan-300">{Math.round(p.confidence * 100)}%</span>
                        </span>
                      </div>
                      <LevelBadge level={p.predicted_level} />
                    </div>

                    <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                      <div className="rounded-lg bg-slate-900/90 p-2 border border-slate-800">
                        <span className="text-[10px] text-slate-400 block">Now</span>
                        <span className="text-sm font-bold font-mono-num text-white">{p.current_score}</span>
                      </div>
                      <div className="rounded-lg bg-slate-900/90 p-2 border border-slate-800">
                        <span className="text-[10px] text-slate-400 block">+1h AI</span>
                        <span className="text-sm font-bold font-mono-num text-cyan-300">{p.predicted_1h_score}</span>
                      </div>
                      <div className="rounded-lg bg-slate-900/90 p-2 border border-slate-800">
                        <span className="text-[10px] text-slate-400 block">+2h AI</span>
                        <span className="text-sm font-bold font-mono-num text-slate-200">{p.predicted_2h_score}</span>
                      </div>
                      <div className="rounded-lg bg-slate-900/90 p-2 border border-slate-800">
                        <span className="text-[10px] text-slate-400 block">Risk</span>
                        <span className="text-sm font-bold font-mono-num text-rose-300">{p.accident_risk_pct}%</span>
                      </div>
                    </div>

                    <p className="mt-3 text-xs text-slate-400 leading-relaxed">{p.rationale}</p>
                  </div>

                  <div className="border-t border-slate-800/80 pt-3 flex items-center justify-between gap-2">
                    <div className="text-xs">
                      <span className="text-slate-400 flex items-center gap-1">
                        {p.trend === 'Rising' ? (
                          <TrendingUp className="h-3.5 w-3.5 text-amber-400" />
                        ) : (
                          <TrendingDown className="h-3.5 w-3.5 text-emerald-400" />
                        )}
                        Signal: <strong className="text-white font-mono-num">{p.current_signal_cycle_sec}s → {p.recommended_signal_cycle_sec}s</strong>
                      </span>
                    </div>
                    <button
                      onClick={() => handleOptimizeSignal(p.zone_id)}
                      disabled={optimizingId === p.zone_id || !needsTune}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        needsTune
                          ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                          : 'bg-slate-800/80 text-slate-400 cursor-default'
                      }`}
                    >
                      <Zap className="h-3.5 w-3.5" />
                      {optimizingId === p.zone_id ? 'Applying...' : needsTune ? 'Apply AI Timing' : 'Balanced'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </GlassCard>

      {/* 2. AI Smart Route Advisor + AI Operations Copilot */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Route Advisor */}
        <GlassCard className="p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Navigation className="h-5 w-5 text-emerald-400" />
              AI Smart Route & Detour Advisor
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Weighted Dijkstra corridor optimizer factoring live speed, congestion, and active accident penalties.
            </p>

            <form onSubmit={handleComputeRoute} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Origin Zone</label>
                <select
                  value={originId}
                  onChange={(e) => setOriginId(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                >
                  {zones.map((z) => <option key={z.zone_id} value={z.zone_id}>{z.zone_name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Destination Zone</label>
                <select
                  value={destId}
                  onChange={(e) => setDestId(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                >
                  {zones.map((z) => <option key={z.zone_id} value={z.zone_id}>{z.zone_name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Routing Mode</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                >
                  <option value="fastest">Fastest Flow</option>
                  <option value="safest">Safest (Avoid Incidents)</option>
                  <option value="freight">Heavy Freight</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={loadingRoute}
                className="sm:col-span-3 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition cursor-pointer"
              >
                {loadingRoute ? 'Computing Optimal Corridor...' : 'Compute AI Optimal Route'}
              </button>
            </form>

            {routeResult && (
              <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-emerald-300">
                    Recommended ETA: <span className="font-mono-num text-base text-white">{routeResult.estimated_minutes} min</span>
                  </span>
                  <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                    Saves {routeResult.time_saved_minutes} min vs alternate ({routeResult.alternate_minutes} min)
                  </span>
                </div>

                <div>
                  <p className="text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">Recommended Corridor</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {routeResult.recommended_path.map((step, i) => (
                      <React.Fragment key={`${step.zone_id}-${i}`}>
                        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs">
                          <p className="font-semibold text-white">{step.zone_name}</p>
                          <p className="text-[10px] text-slate-300 font-mono-num">
                            Score {step.congestion_score} · {step.avg_speed_kmh} km/h
                          </p>
                        </div>
                        {i < routeResult.recommended_path.length - 1 && (
                          <ArrowRight className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed border-t border-slate-800 pt-2.5">
                  {routeResult.advisory}
                </p>
              </div>
            )}
          </div>
        </GlassCard>

        {/* AI Operations Copilot */}
        <GlassCard className="p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <Bot className="h-5 w-5 text-violet-400" />
                AI Traffic Operations Copilot
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-0.5 text-[11px] text-violet-300">
                <Sparkles className="h-3 w-3" /> Live Telemetry Grounded
              </span>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((p) => (
                <button
                  key={p}
                  onClick={() => sendCopilotQuery(p)}
                  className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1 text-[11px] text-slate-300 hover:border-violet-500/40 hover:text-white transition cursor-pointer"
                >
                  {p}
                </button>
              ))}
            </div>

            <div className="mt-3 h-64 overflow-y-auto space-y-3 rounded-xl border border-slate-800 bg-[#040811] p-3">
              {messages.map((m, idx) => (
                <div key={idx} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-cyan-500/20 border border-cyan-500/35 text-cyan-100'
                        : 'bg-slate-900 border border-slate-800 text-slate-200'
                    }`}
                  >
                    <p>{m.text}</p>
                    {m.metrics && m.metrics.length > 0 && (
                      <div className="mt-2 grid grid-cols-2 gap-1.5">
                        {m.metrics.map((km) => (
                          <div key={km.label} className="rounded bg-slate-950/80 px-2 py-1 border border-slate-800">
                            <span className="text-[10px] text-slate-400 block">{km.label}</span>
                            <span className="font-mono-num font-semibold text-white">{km.value}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {m.actions && m.actions.length > 0 && (
                      <ul className="mt-2 list-disc pl-4 space-y-1 text-[11px] text-violet-200">
                        {m.actions.map((act, i) => <li key={i}>{act}</li>)}
                      </ul>
                    )}
                  </div>
                </div>
              ))}
              {asking && <p className="text-xs text-slate-400 italic">Analyzing live traffic database...</p>}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendCopilotQuery();
            }}
            className="mt-3 flex gap-2"
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask AI Copilot about congestion, signals, or incidents..."
              className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-violet-500/60 focus:outline-none"
            />
            <button
              type="submit"
              disabled={asking}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-500 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-400 disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              Ask
            </button>
          </form>
        </GlassCard>
      </div>
    </div>
  );
}
