import React from 'react';
import { Activity } from 'lucide-react';
import { GlassCard } from './ui';

const ZONE_COLORS = ['#38bdf8', '#fb7185', '#fbbf24', '#34d399', '#a78bfa', '#f97316'];

export function CongestionTrendChart({ zones, history }) {
  // Group last 6 points per top 4 congested zones
  const topZones = [...zones]
    .sort((a, b) => b.congestion_score - a.congestion_score)
    .slice(0, 4);

  const series = topZones.map((z, idx) => {
    const pts = history
      .filter((h) => h.zone_id === z.zone_id)
      .slice(0, 6)
      .reverse();
    return {
      zone: z,
      color: ZONE_COLORS[idx % ZONE_COLORS.length],
      points: pts.length > 0 ? pts : [{ congestion_score: z.congestion_score, timestamp: new Date().toISOString() }],
    };
  });

  const width = 460;
  const height = 190;
  const padL = 32;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxPts = Math.max(2, ...series.map((s) => s.points.length));

  return (
    <GlassCard className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-emerald-400" />
            <h2 className="text-base font-semibold text-white">Congestion Trend History</h2>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">Time-series congestion score (0–100) across peak corridors</p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800/80 bg-[#040811] p-3">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[185px]">
          {[0, 25, 50, 75, 100].map((tick) => {
            const y = padT + plotH - (tick / 100) * plotH;
            return (
              <g key={tick}>
                <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" />
                <text x={padL - 6} y={y + 3} textAnchor="end" fill="#64748b" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                  {tick}
                </text>
              </g>
            );
          })}

          {series.map((s) => {
            const coords = s.points.map((p, idx) => {
              const denom = Math.max(1, s.points.length - 1);
              const x = s.points.length === 1 ? padL + plotW / 2 : padL + (idx / denom) * plotW;
              const y = padT + plotH - (p.congestion_score / 100) * plotH;
              return { x, y, score: p.congestion_score };
            });
            const pathD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
            return (
              <g key={s.zone.zone_id}>
                {coords.length > 1 && (
                  <path d={pathD} fill="none" stroke={s.color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                )}
                {coords.map((c, idx) => (
                  <circle key={idx} cx={c.x} cy={c.y} r="3.4" fill="#060b14" stroke={s.color} strokeWidth="2" />
                ))}
              </g>
            );
          })}

          <text x={padL} y={height - 6} fill="#64748b" fontSize="9.5">Earlier</text>
          <text x={width - padR} y={height - 6} textAnchor="end" fill="#64748b" fontSize="9.5">
            Latest ({maxPts} samples)
          </text>
        </svg>
      </div>

      <div className="mt-3 flex flex-wrap gap-2.5">
        {series.map((s) => (
          <div key={s.zone.zone_id} className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1 text-xs">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
            <span className="text-slate-300">{s.zone.zone_name}</span>
            <span className="font-mono-num font-semibold text-white">{s.zone.congestion_score}</span>
          </div>
        ))}
      </div>
    </GlassCard>
  );
}
