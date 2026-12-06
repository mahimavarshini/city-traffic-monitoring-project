import React from 'react';
import { AlertTriangle, Car, Gauge, Radio } from 'lucide-react';
import { GlassCard, LevelBadge } from './ui';

const NODE_POSITIONS = {
  1: { x: 280, y: 175 },
  2: { x: 485, y: 95 },
  3: { x: 465, y: 270 },
  4: { x: 255, y: 65 },
  5: { x: 95, y: 155 },
  6: { x: 145, y: 275 },
};

const CORRIDOR_EDGES = [
  [1, 2],
  [1, 3],
  [1, 4],
  [1, 5],
  [1, 6],
  [2, 4],
  [2, 5],
  [3, 5],
  [3, 6],
  [4, 5],
  [5, 6],
];

function scoreColor(score) {
  if (score >= 80) return '#fb7185';
  if (score >= 60) return '#fbbf24';
  if (score >= 35) return '#38bdf8';
  return '#34d399';
}

export function CityNetworkMap({ zones, selectedZoneId, onSelectZone }) {
  const zoneById = Object.fromEntries(zones.map((z) => [z.zone_id, z]));
  const selected = zoneById[selectedZoneId] || zones[0];

  const getPos = (zone, idx) => {
    if (NODE_POSITIONS[zone.zone_id]) return NODE_POSITIONS[zone.zone_id];
    const angle = (idx * 1.1) % (Math.PI * 2);
    return { x: 280 + Math.cos(angle) * 140, y: 170 + Math.sin(angle) * 100 };
  };

  return (
    <GlassCard className="p-5 flex flex-col justify-between">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-cyan-400 animate-pulse" />
            <h2 className="text-base font-semibold text-white">Live City Zone Topology</h2>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">Click any corridor node to inspect live telemetry & signal cycles</p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-400">
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-400" /> Low</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sky-400" /> Moderate</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-400" /> High</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-400" /> Severe</span>
        </div>
      </div>

      <div className="relative rounded-xl border border-slate-800/80 bg-[#040811] overflow-hidden">
        <svg viewBox="0 0 580 340" className="w-full h-[290px]">
          <defs>
            <pattern id="cityGrid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(148,163,184,0.06)" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="580" height="340" fill="url(#cityGrid)" />

          {/* Road Corridors */}
          {CORRIDOR_EDGES.map(([a, b]) => {
            const za = zoneById[a];
            const zb = zoneById[b];
            if (!za || !zb) return null;
            const pa = getPos(za, a);
            const pb = getPos(zb, b);
            const maxScore = Math.max(za.congestion_score, zb.congestion_score);
            const stroke = scoreColor(maxScore);
            return (
              <g key={`${a}-${b}`}>
                <line
                  x1={pa.x}
                  y1={pa.y}
                  x2={pb.x}
                  y2={pb.y}
                  stroke={stroke}
                  strokeOpacity="0.22"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <line
                  x1={pa.x}
                  y1={pa.y}
                  x2={pb.x}
                  y2={pb.y}
                  stroke={stroke}
                  strokeOpacity="0.65"
                  strokeWidth="1.4"
                  strokeDasharray="5 5"
                />
              </g>
            );
          })}

          {/* Zone Nodes */}
          {zones.map((z, idx) => {
            const pos = getPos(z, idx);
            const color = scoreColor(z.congestion_score);
            const isSelected = selected && selected.zone_id === z.zone_id;
            return (
              <g
                key={z.zone_id}
                onClick={() => onSelectZone(z.zone_id)}
                className="cursor-pointer group"
              >
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={isSelected ? 31 : 25}
                  fill={color}
                  fillOpacity={isSelected ? 0.22 : 0.12}
                  stroke={color}
                  strokeOpacity={isSelected ? 0.9 : 0.4}
                  strokeWidth={isSelected ? 2 : 1}
                />
                <circle cx={pos.x} cy={pos.y} r="14" fill="#0b1324" stroke={color} strokeWidth="2.5" />
                <text
                  x={pos.x}
                  y={pos.y + 4}
                  textAnchor="middle"
                  fill="#f8fafc"
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {z.congestion_score}
                </text>

                {z.active_accidents > 0 && (
                  <g transform={`translate(${pos.x + 14}, ${pos.y - 16})`}>
                    <circle r="8" fill="#e11d48" stroke="#060b14" strokeWidth="1.5" />
                    <text y="3" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="800">
                      !
                    </text>
                  </g>
                )}

                <text
                  x={pos.x}
                  y={pos.y + 38}
                  textAnchor="middle"
                  fill={isSelected ? '#67e8f9' : '#cbd5e1'}
                  fontSize="10.5"
                  fontWeight={isSelected ? '700' : '500'}
                >
                  {z.zone_name.length > 20 ? `${z.zone_name.slice(0, 19)}…` : z.zone_name}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {selected && (
        <div className="mt-3.5 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-white">{selected.zone_name}</p>
              <p className="text-xs text-slate-400">{selected.area_details}</p>
            </div>
            <LevelBadge level={selected.congestion_level} />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
            <div className="rounded-lg bg-slate-900/90 px-3 py-2 border border-slate-800/80">
              <div className="flex items-center gap-1.5 text-slate-400"><Car className="h-3.5 w-3.5 text-cyan-400" /> Active Vehicles</div>
              <p className="mt-0.5 text-sm font-semibold text-white font-mono-num">
                {selected.active_vehicles} <span className="text-[11px] font-normal text-slate-400">/ {selected.capacity_vehicles}</span>
              </p>
            </div>
            <div className="rounded-lg bg-slate-900/90 px-3 py-2 border border-slate-800/80">
              <div className="flex items-center gap-1.5 text-slate-400"><Gauge className="h-3.5 w-3.5 text-emerald-400" /> Flow Speed</div>
              <p className="mt-0.5 text-sm font-semibold text-white font-mono-num">{selected.avg_speed_kmh} km/h</p>
            </div>
            <div className="rounded-lg bg-slate-900/90 px-3 py-2 border border-slate-800/80">
              <div className="flex items-center gap-1.5 text-slate-400"><AlertTriangle className="h-3.5 w-3.5 text-rose-400" /> Signal Cycle</div>
              <p className="mt-0.5 text-sm font-semibold text-white font-mono-num">{selected.signal_cycle_sec}s</p>
            </div>
          </div>
        </div>
      )}
    </GlassCard>
  );
}
