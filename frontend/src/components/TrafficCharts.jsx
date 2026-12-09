import React from 'react';
import { Card } from './ui';
import { getText, translateMapNodeLabel, translateZoneName } from '../i18n/translations';

const DONUT_COLORS = ['#182138', '#1d4ed8', '#2563eb', '#3b82f6', '#0ea5e9', '#60a5fa'];

const MAP_NODES = {
  3: { x: 105, y: 215, label: 'Varadhi', lx: 105, ly: 244, anchor: 'middle' },
  2: { x: 135, y: 118, label: 'PNBS', lx: 135, ly: 93, anchor: 'middle' },
  6: { x: 255, y: 66, label: 'Besant Rd', lx: 255, ly: 40, anchor: 'middle' },
  1: { x: 325, y: 152, label: 'Benz Circle', lx: 325, ly: 182, anchor: 'middle' },
  4: { x: 465, y: 215, label: 'Patamata', lx: 465, ly: 244, anchor: 'middle' },
  5: { x: 505, y: 74, label: 'Airport Rd', lx: 505, ly: 48, anchor: 'middle' },
};

const MAP_EDGES = [
  [3, 2],
  [2, 6],
  [6, 1],
  [2, 1],
  [3, 1],
  [3, 4],
  [1, 4],
  [1, 5],
  [4, 5],
  [6, 5],
];

function nodeStatusStyle(level) {
  if (level === 'Severe') return { dot: '#ef4444', ring: '#fecaca', text: 'text-rose-700' };
  if (level === 'High') return { dot: '#f97316', ring: '#fed7aa', text: 'text-orange-700' };
  if (level === 'Moderate') return { dot: '#f59e0b', ring: '#fef08a', text: 'text-amber-700' };
  return { dot: '#10b981', ring: '#a7f3d0', text: 'text-emerald-700' };
}

export function VijayawadaLiveMap({
  zones,
  onSelectZone,
  originId,
  destId,
  mapPickMode = 'from',
  onMapPickModeChange,
  language = 'en',
}) {
  const byId = Object.fromEntries((zones || []).map((z) => [z.zone_id, z]));
  const tc = getText(language).charts;

  return (
    <Card className="p-5 flex flex-col justify-between">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">{tc.mapTitle}</h3>
          <p className="text-xs text-slate-500">{tc.mapSubtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* Interactive From / To Map Selector Toggle */}
          <div className="inline-flex rounded-full bg-[#f1f6fd] border border-[#dce8fa] p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => onMapPickModeChange?.('from')}
              className={`rounded-full px-2.5 py-0.5 transition cursor-pointer ${
                mapPickMode === 'from'
                  ? 'bg-[#182138] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tc.pickFrom || 'Set From'}
            </button>
            <button
              type="button"
              onClick={() => onMapPickModeChange?.('to')}
              className={`rounded-full px-2.5 py-0.5 transition cursor-pointer ${
                mapPickMode === 'to'
                  ? 'bg-[#2563eb] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tc.pickTo || 'Set To'}
            </button>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-[11px] font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> {tc.smooth}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> {tc.moderate}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> {tc.heavyJam}
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#dce8fa] bg-gradient-to-br from-[#eef5fe] via-[#f7fafe] to-[#e6f0fd] p-2 sm:p-3 overflow-hidden">
        <svg viewBox="0 0 600 270" className="w-full h-56 sm:h-64 select-none">
          <defs>
            <pattern id="vjd-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1" fill="#bdd6f7" />
            </pattern>
          </defs>
          <rect width="600" height="270" fill="url(#vjd-grid)" rx="16" />

          {/* Krishna River Band across South-West */}
          <path
            d="M0 175 Q140 155 280 205 T600 248 L600 270 L0 270 Z"
            fill="#dbeafe"
            opacity="0.55"
          />
          <text x="285" y="254" textAnchor="middle" fill="#64748b" fontSize="10" fontWeight="600" opacity="0.8">
            {tc.river}
          </text>

          {/* Connecting Vijayawada Roads */}
          {MAP_EDGES.map(([a, b]) => {
            const p1 = MAP_NODES[a];
            const p2 = MAP_NODES[b];
            const z1 = byId[a];
            const z2 = byId[b];
            const worst = Math.max(z1?.congestion_score || 0, z2?.congestion_score || 0);
            const stroke = worst >= 80 ? '#fda4af' : worst >= 60 ? '#fdba74' : '#cbd5e1';
            return (
              <line
                key={`${a}-${b}`}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={stroke}
                strokeWidth="4"
                strokeLinecap="round"
              />
            );
          })}

          {/* Interactive Junction Nodes */}
          {Object.entries(MAP_NODES).map(([idStr, pos]) => {
            const zid = Number(idStr);
            const z = byId[zid];
            if (!z) return null;
            const st = nodeStatusStyle(z.congestion_level);
            const nodeLabel = translateMapNodeLabel(zid, pos.label, language);
            const localizedZone = translateZoneName(z.zone_name, language);
            const isFrom = zid === Number(originId);
            const isTo = zid === Number(destId);
            return (
              <g
                key={zid}
                onClick={() => onSelectZone?.(zid)}
                className="cursor-pointer group"
              >
                <title>{`${localizedZone}: ${z.avg_speed_kmh} km/h · ${z.congestion_score}%`}</title>
                {(isFrom || isTo) && (
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r="19"
                    fill="none"
                    stroke={isFrom ? '#182138' : '#2563eb'}
                    strokeWidth="2.5"
                    strokeDasharray="4 2"
                  />
                )}
                <circle cx={pos.x} cy={pos.y} r="15" fill={st.ring} opacity="0.85" />
                <circle cx={pos.x} cy={pos.y} r="8.5" fill={st.dot} stroke="#ffffff" strokeWidth="2.5" />
                {(isFrom || isTo) && (
                  <g
                    transform={`translate(${pos.x - (isFrom ? 17 : 12)}, ${
                      pos.ly < pos.y ? pos.y + 12 : pos.y - 27
                    })`}
                  >
                    <rect
                      x="0"
                      y="0"
                      width={isFrom ? '34' : '24'}
                      height="14"
                      rx="7"
                      fill={isFrom ? '#182138' : '#2563eb'}
                    />
                    <text
                      x={isFrom ? '17' : '12'}
                      y="9.8"
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="7.2"
                      fontWeight="800"
                    >
                      {isFrom ? (tc.fromTag || 'FROM') : (tc.toTag || 'TO')}
                    </text>
                  </g>
                )}

                <rect
                  x={pos.lx - 58}
                  y={pos.ly - 13}
                  width="116"
                  height="26"
                  rx="8"
                  fill="#ffffff"
                  stroke="#e2e8f0"
                  strokeWidth="1"
                />
                <text
                  x={pos.lx}
                  y={pos.ly - 2}
                  textAnchor={pos.anchor}
                  fill="#1e293b"
                  fontSize="9.5"
                  fontWeight="700"
                >
                  {nodeLabel}
                </text>
                <text
                  x={pos.lx}
                  y={pos.ly + 9}
                  textAnchor={pos.anchor}
                  fill={st.dot}
                  fontSize="8.5"
                  fontWeight="700"
                >
                  {z.avg_speed_kmh} km/h · {z.congestion_score}%
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </Card>
  );
}

export function VehicleMixDonutChart({ breakdown, language = 'en' }) {
  const entries = Object.entries(breakdown || {}).sort((a, b) => b[1] - a[1]);
  const rawTotal = entries.reduce((sum, [, count]) => sum + count, 0);
  const total = rawTotal || 1;
  const fullT = getText(language);
  const tc = fullT.charts;

  return (
    <Card className="p-5 flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">{tc.vehiclesTitle}</h3>
          <p className="text-xs text-slate-500">{tc.vehiclesSubtitle}</p>
        </div>
        <span className="shrink-0 rounded-full bg-[#e8f1fd] border border-[#c7ddf9] px-3 py-1 text-xs font-bold text-[#182138]">
          {rawTotal} {tc.total}
        </span>
      </div>

      <div className="space-y-3 my-auto">
        {entries.map(([type, count], idx) => {
          const pct = Math.round((count / total) * 100);
          const color = DONUT_COLORS[idx % DONUT_COLORS.length];
          return (
            <div key={type} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">{fullT.vehicleTypes?.[type] || type}</span>
                <span className="font-semibold text-slate-700">
                  {count} {tc.vehiclesWord}{' '}
                  <span className="text-slate-500 font-normal">({pct}%)</span>
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.max(4, pct)}%`, backgroundColor: color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
