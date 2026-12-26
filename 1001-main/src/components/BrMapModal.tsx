import React from 'react';
import { X } from 'lucide-react';
import {
  BANGLADESH_BRIDGES,
  BANGLADESH_OUTLINE,
  BANGLADESH_RIVERS,
  BD_DISTRICTS,
} from '../game/bangladeshGeo';
import type { BrHudSnapshot } from '../game/types';

interface BrMapModalProps {
  hud: BrHudSnapshot | null;
  onClose: () => void;
}

export const BrMapModal: React.FC<BrMapModalProps> = ({ hud, onClose }) => {
  const width = 460;
  const height = 520;
  // Map world bounds X ∈ [-190, +190], Z ∈ [-215, +215] to preserve Bangladesh proportions
  const minX = -190;
  const maxX = 190;
  const minZ = -215;
  const maxZ = 215;
  const spanX = maxX - minX;
  const spanZ = maxZ - minZ;

  const toSvg = (wx: number, wz: number): [number, number] => [
    ((wx - minX) / spanX) * width,
    ((wz - minZ) / spanZ) * height,
  ];

  const outlinePoints = BANGLADESH_OUTLINE.map((p) => {
    const [sx, sy] = toSvg(p.x, p.z);
    return `${sx.toFixed(1)},${sy.toFixed(1)}`;
  }).join(' ');

  const [zcx, zcz] = hud ? toSvg(hud.zoneCenterX, hud.zoneCenterZ) : [width / 2, height / 2];
  const scaleAvg = width / spanX;
  const zoneR = hud ? hud.zoneRadius * scaleAvg : 0;
  const nextR = hud ? hud.zoneNextRadius * scaleAvg : 0;
  const [px, pz] = hud ? toSvg(hud.playerX, hud.playerZ) : [width / 2, height / 2];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bangladesh Tactical Map"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/84 p-3 sm:p-6"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col border border-white/15 bg-[#0b0e13]">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-wide text-white">
              Bangladesh Tactical Map · 13 Sectors
            </h2>
            <p className="text-xs text-[#9aa3b2] font-mono-num">
              10 Rivers · 3 Bridges · Bay of Bengal
              {hud ? ` · Zone Phase ${hud.zonePhase} (${hud.zoneShrinking ? 'Closing' : `${Math.ceil(hud.zoneTimer)}s`})` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tactical map"
            className="flex h-10 w-10 items-center justify-center border border-white/15 text-[#cbd5e1] hover:border-white/40 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="horror-scroll flex flex-col items-center gap-4 p-4 sm:flex-row sm:items-start sm:p-5">
          <div className="relative w-full max-w-[420px] border border-cyan-900/60 bg-[#071f2e]">
            <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full block">
              {/* Bay of Bengal & Border Ocean Grid */}
              <rect x={0} y={0} width={width} height={height} fill="#072233" />
              {[1, 2, 3, 4].map((i) => (
                <g key={i}>
                  <line
                    x1={(width / 5) * i}
                    y1={0}
                    x2={(width / 5) * i}
                    y2={height}
                    stroke="rgba(125,211,252,0.06)"
                  />
                  <line
                    x1={0}
                    y1={(height / 5) * i}
                    x2={width}
                    y2={(height / 5) * i}
                    stroke="rgba(125,211,252,0.06)"
                  />
                </g>
              ))}

              {/* Recognizable Bangladesh Landmass Polygon */}
              <polygon
                points={outlinePoints}
                fill="#1d442b"
                stroke="#64b58b"
                strokeWidth={2}
                strokeLinejoin="round"
              />

              {/* District Biome Zones */}
              {BD_DISTRICTS.map((d) => {
                const [dx, dz] = toSvg(d.x, d.z);
                return (
                  <g key={d.id}>
                    <circle
                      cx={dx}
                      cy={dz}
                      r={d.id === 'dhaka' ? 12 : d.id === 'hospital' ? 10 : 8}
                      fill={`${d.color}88`}
                      stroke="rgba(255,255,255,0.28)"
                      strokeWidth={1}
                    />
                  </g>
                );
              })}

              {/* 10 Major Rivers */}
              {BANGLADESH_RIVERS.map((r) => {
                const pathData = r.points
                  .map((p, idx) => {
                    const [sx, sy] = toSvg(p.x, p.z);
                    return `${idx === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`;
                  })
                  .join(' ');
                return (
                  <path
                    key={r.id}
                    d={pathData}
                    fill="none"
                    stroke="#38bdf8"
                    strokeOpacity={0.72}
                    strokeWidth={Math.max(2, (r.widthEnd / 15) * 7.5)}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                );
              })}

              {/* Walkable 3D Bridges */}
              {BANGLADESH_BRIDGES.map((b) => {
                const [bx, bz] = toSvg(b.x, b.z);
                return (
                  <g key={b.id} transform={`translate(${bx}, ${bz}) rotate(${(-b.angle * 180) / Math.PI})`}>
                    <rect x={-7} y={-2} width={14} height={4} fill="#fbbf24" stroke="#111" strokeWidth={0.7} />
                  </g>
                );
              })}

              {/* District Labels */}
              {BD_DISTRICTS.map((d) => {
                const [dx, dz] = toSvg(d.x, d.z);
                return (
                  <text
                    key={`lbl_${d.id}`}
                    x={dx}
                    y={dz - 11}
                    textAnchor="middle"
                    fill={d.id === 'hospital' ? '#fecaca' : '#f1f5f9'}
                    fontSize="10"
                    fontWeight="600"
                    paintOrder="stroke"
                    stroke="#06140c"
                    strokeWidth={3}
                  >
                    {d.shortName}
                  </text>
                );
              })}

              {/* Bay of Bengal label */}
              <text
                x={width * 0.44}
                y={height - 26}
                textAnchor="middle"
                fill="rgba(186,230,253,0.55)"
                fontSize="11"
                letterSpacing="3"
                fontWeight="600"
              >
                BAY OF BENGAL
              </text>

              {/* Cursed Zone & Next Circle */}
              {hud && (
                <>
                  <circle
                    cx={zcx}
                    cy={zcz}
                    r={Math.max(4, nextR)}
                    fill="none"
                    stroke="rgba(226,232,240,0.68)"
                    strokeWidth={1.5}
                    strokeDasharray="6 5"
                  />
                  <circle
                    cx={zcx}
                    cy={zcz}
                    r={Math.max(4, zoneR)}
                    fill="rgba(220,38,38,0.09)"
                    stroke="#ef4444"
                    strokeWidth={2.2}
                  />
                </>
              )}

              {/* Radar Entities */}
              {hud?.radarEntities.map((ent, idx) => {
                const [ex, ez] = toSvg(ent.x, ent.z);
                if (ent.kind === 'airdrop') {
                  return <rect key={idx} x={ex - 4.5} y={ez - 4.5} width={9} height={9} fill="#f97316" stroke="#fff" strokeWidth={1} />;
                }
                if (ent.kind === 'diamond') {
                  return <polygon key={idx} points={`${ex},${ez - 7} ${ex + 6},${ez} ${ex},${ez + 7} ${ex - 6},${ez}`} fill="#22d3ee" />;
                }
                if (ent.kind === 'boss') {
                  return <circle key={idx} cx={ex} cy={ez} r={6.5} fill="#ef4444" stroke="#fde68a" strokeWidth={1.8} />;
                }
                if (ent.kind === 'teammate') {
                  return <circle key={idx} cx={ex} cy={ez} r={4} fill="#4ade80" />;
                }
                if (ent.kind === 'monster') {
                  return <circle key={idx} cx={ex} cy={ez} r={3.5} fill="#a855f7" />;
                }
                if (ent.kind === 'enemy') {
                  return <circle key={idx} cx={ex} cy={ez} r={3.2} fill="#f87171" />;
                }
                return null;
              })}

              {/* Player Position */}
              {hud && (
                <g transform={`translate(${px}, ${pz}) rotate(${(-hud.playerYaw * 180) / Math.PI})`}>
                  <polygon points="0,-8 6,6 0,3 -6,6" fill="#ffffff" stroke="#000" strokeWidth={1} />
                </g>
              )}
            </svg>
          </div>

          {/* Legend */}
          <div className="w-full space-y-3 text-xs sm:w-52">
            <div className="border border-white/10 bg-[#0e1218] p-3 space-y-2">
              <div className="font-semibold text-white">Bangladesh Legend</div>
              <div className="flex items-center gap-2 text-[#cbd5e1]">
                <span className="inline-block h-2.5 w-4 bg-[#38bdf8]" /> 10 Rivers & Channels
              </div>
              <div className="flex items-center gap-2 text-[#cbd5e1]">
                <span className="inline-block h-2 w-4 bg-[#fbbf24]" /> 3 Walkable Bridges
              </div>
              <div className="flex items-center gap-2 text-[#cbd5e1]">
                <span className="inline-block h-2.5 w-2.5 bg-white" /> You
              </div>
              <div className="flex items-center gap-2 text-[#cbd5e1]">
                <span className="inline-block h-2.5 w-2.5 bg-[#4ade80]" /> Teammate
              </div>
              <div className="flex items-center gap-2 text-[#cbd5e1]">
                <span className="inline-block h-2.5 w-2.5 bg-[#f87171]" /> Rival Bot (Scanned)
              </div>
              <div className="flex items-center gap-2 text-[#cbd5e1]">
                <span className="inline-block h-2.5 w-2.5 bg-[#a855f7]" /> Horror Monster
              </div>
              <div className="flex items-center gap-2 text-[#cbd5e1]">
                <span className="inline-block h-2.5 w-2.5 border border-amber-200 bg-[#ef4444]" /> Boss
              </div>
              <div className="flex items-center gap-2 text-[#cbd5e1]">
                <span className="inline-block h-2.5 w-2.5 bg-[#f97316]" /> Haunted Airdrop
              </div>
              <div className="flex items-center gap-2 text-[#cbd5e1]">
                <span className="inline-block h-2.5 w-2.5 bg-[#22d3ee]" /> Cursed Diamond (Hospital)
              </div>
              <div className="flex items-center gap-2 text-[#cbd5e1]">
                <span className="inline-block h-1 w-4 bg-[#ef4444]" /> Cursed Zone Wall
              </div>
            </div>
            <p className="text-[11px] leading-relaxed text-[#7c8798]">
              Procedural game-scale Bangladesh geography built with Padma, Jamuna, Meghna, Buriganga, Surma, Kushiara, Teesta, Brahmaputra, Gorai–Passur & Karnaphuli rivers.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
