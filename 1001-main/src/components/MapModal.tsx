import React, { useState } from 'react';
import { Lock, MapPin, ShieldAlert, X } from 'lucide-react';
import { CURSED_REGIONS } from '../game/constants';
import { HOSPITAL_ROOMS } from '../game/hospitalMap';
import type { LiveHudSnapshot, SaveData } from '../game/types';

interface MapModalProps {
  save: SaveData;
  hud: LiveHudSnapshot | null;
  inRun: boolean;
  onClose: () => void;
  onDeployRegion: (regionId: string) => void;
}

export const MapModal: React.FC<MapModalProps> = ({
  save,
  hud,
  inRun,
  onClose,
  onDeployRegion,
}) => {
  const [tab, setTab] = useState<'hospital' | 'world'>(inRun ? 'hospital' : 'world');

  const discovered = new Set(hud?.discoveredRooms ?? ['lobby']);
  const revealedSecrets = new Set(hud?.revealedSecretDoors ?? []);

  // SVG world space: [-28..28] -> [0..560]
  const toSvg = (v: number) => (v + 28) * 10;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-3 sm:p-6">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col border border-white/15 bg-[#0b0e13]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-wide text-[#eceef2]">
              {tab === 'hospital' ? 'Chapter 1 Floorplan' : 'World Map · Ten Cursed Regions'}
            </h2>
            <p className="mt-0.5 text-xs text-[#8e99aa]">
              {tab === 'hospital'
                ? 'Undiscovered wings stay shrouded until explored or pinged with Ghost Sense.'
                : 'Region 1 is fully playable. Regions 2–10 unlock across future chapters.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close map"
            className="flex h-9 w-9 items-center justify-center border border-white/15 text-[#cbd5e1] hover:border-white/40 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Segmented Tab Bar */}
        <div className="flex items-center gap-1 border-b border-white/10 bg-[#080a0d] px-5 py-2">
          <button
            type="button"
            onClick={() => setTab('hospital')}
            className={`px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              tab === 'hospital'
                ? 'bg-[#19202a] text-white border border-white/20'
                : 'text-[#8e99aa] hover:text-white border border-transparent'
            }`}
          >
            Hospital Map
          </button>
          <button
            type="button"
            onClick={() => setTab('world')}
            className={`px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              tab === 'world'
                ? 'bg-[#19202a] text-white border border-white/20'
                : 'text-[#8e99aa] hover:text-white border border-transparent'
            }`}
          >
            All 10 Regions
          </button>
        </div>

        {/* Body */}
        <div className="horror-scroll flex-1 p-5">
          {tab === 'hospital' ? (
            <div className="grid gap-5 lg:grid-cols-[1fr_250px]">
              <div className="border border-white/10 bg-[#07090c] p-2">
                <svg viewBox="0 0 560 560" className="h-auto w-full max-h-[58vh]">
                  <rect x="0" y="0" width="560" height="560" fill="#07090c" />
                  {/* Subtle coordinate grid */}
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <React.Fragment key={i}>
                      <line x1={i * 80} y1="0" x2={i * 80} y2="560" stroke="#141920" strokeWidth="1" />
                      <line x1="0" y1={i * 80} x2="560" y2={i * 80} stroke="#141920" strokeWidth="1" />
                    </React.Fragment>
                  ))}

                  {/* Rooms with progressive fog-of-war */}
                  {HOSPITAL_ROOMS.map((room) => {
                    const isFound = discovered.has(room.id) || (room.id === 'secret_tunnel' && revealedSecrets.size > 0);
                    const isSecretHidden = room.secret && !isFound;
                    if (isSecretHidden) return null;

                    const fill =
                      room.kind === 'lab'
                        ? isFound ? '#122c31' : '#0e151a'
                        : room.kind === 'morgue' || room.kind === 'secret'
                          ? '#241b2e'
                          : isFound
                            ? '#182028'
                            : '#0e1217';
                    const stroke =
                      room.lockedBy && !isFound
                        ? '#c23030'
                        : isFound
                          ? '#4a5568'
                          : '#262f3b';

                    return (
                      <g key={room.id}>
                        <rect
                          x={toSvg(room.x)}
                          y={toSvg(room.z)}
                          width={room.w * 10}
                          height={room.d * 10}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth="2"
                        />
                        <text
                          x={toSvg(room.x + room.w / 2)}
                          y={toSvg(room.z + room.d / 2)}
                          textAnchor="middle"
                          fill={isFound ? '#dbe2ea' : '#586375'}
                          fontSize="11"
                          fontFamily="Manrope, sans-serif"
                        >
                          {isFound ? room.shortName : room.lockedBy ? 'Locked' : '???'}
                        </text>
                      </g>
                    );
                  })}

                  {/* Extraction Points */}
                  <g>
                    <circle cx={toSvg(0)} cy={toSvg(24.1)} r="8" fill="#10b981" fillOpacity="0.28" stroke="#34d399" strokeWidth="2" />
                    <text x={toSvg(0)} y={toSvg(24.1) + 18} textAnchor="middle" fill="#6ee7b7" fontSize="9">
                      Extract Gate
                    </text>
                    {discovered.has('lab') && (
                      <>
                        <circle cx={toSvg(23.2)} cy={toSvg(-23)} r="8" fill="#10b981" fillOpacity="0.28" stroke="#34d399" strokeWidth="2" />
                        <text x={toSvg(23.2)} y={toSvg(-23) + 18} textAnchor="middle" fill="#6ee7b7" fontSize="9">
                          Lab Hatch
                        </text>
                      </>
                    )}
                  </g>

                  {/* Diamond Radar Signal (only when close / Ghost Sense / carried) */}
                  {hud?.diamondRadar && !hud.diamondRadar.collected && (
                    <g>
                      <polygon
                        points={`${toSvg(hud.diamondRadar.x)},${toSvg(hud.diamondRadar.z) - 8} ${toSvg(hud.diamondRadar.x) + 7},${toSvg(hud.diamondRadar.z)} ${toSvg(hud.diamondRadar.x)},${toSvg(hud.diamondRadar.z) + 8} ${toSvg(hud.diamondRadar.x) - 7},${toSvg(hud.diamondRadar.z)}`}
                        fill="#7dd3fc"
                        stroke="#e0f2fe"
                        strokeWidth="1.5"
                      />
                    </g>
                  )}

                  {/* Enemies detected via Ghost Sense / close range */}
                  {hud?.enemiesOnRadar.map((e, idx) => (
                    <circle
                      key={idx}
                      cx={toSvg(e.x)}
                      cy={toSvg(e.z)}
                      r="5.5"
                      fill="#e03e3e"
                      stroke="#ffd7d7"
                      strokeWidth="1.2"
                    />
                  ))}

                  {/* Player Position & Heading */}
                  {inRun && hud && (
                    <g
                      transform={`translate(${toSvg(hud.playerX)}, ${toSvg(hud.playerZ)}) rotate(${(-hud.playerYaw * 180) / Math.PI})`}
                    >
                      <polygon points="0,-10 7,7 0,3 -7,7" fill="#eceef2" stroke="#080a0d" strokeWidth="1" />
                    </g>
                  )}
                </svg>
              </div>

              {/* Legend & Telemetry Sidebar */}
              <div className="space-y-4 text-xs">
                <div className="border-b border-white/10 pb-3">
                  <div className="text-[#8e99aa]">Explored Wings</div>
                  <div className="mt-1 font-mono-num text-xl font-semibold text-white">
                    {discovered.size} / {HOSPITAL_ROOMS.length}
                  </div>
                </div>

                <div className="border-b border-white/10 pb-3">
                  <div className="text-[#8e99aa]">Keys Carried</div>
                  <div className="mt-1.5 space-y-1 text-[#cbd5e1]">
                    <div>Ward 304 Brass Key: {hud?.hasWardKey ? 'Acquired' : 'Missing'}</div>
                    <div>Sub-Level Keycard: {hud?.hasLabKey ? 'Acquired' : 'Missing'}</div>
                  </div>
                </div>

                <div className="border-b border-white/10 pb-3 space-y-1.5 text-[#9aa3b2]">
                  <div className="text-[#eceef2] font-medium">Map Key</div>
                  <div>White arrow · Your position & heading</div>
                  <div>Emerald ring · Extraction points</div>
                  <div>Blue diamond · Target signal (when near)</div>
                  <div>Red circle · Detected supernatural threat</div>
                </div>

                {!inRun && (
                  <button
                    type="button"
                    onClick={() => onDeployRegion('hospital')}
                    className="w-full bg-[#c23030] py-2.5 text-xs font-semibold text-white hover:bg-[#a82626] transition-colors"
                  >
                    Enter Chapter 1 Hospital
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {CURSED_REGIONS.map((region) => {
                const isPlayable = region.playable;
                const unlocked = save.unlockedRegions.includes(region.id);
                return (
                  <div
                    key={region.id}
                    className={`flex flex-col justify-between border p-4 ${
                      isPlayable
                        ? 'border-[#c23030]/60 bg-[#120d10]'
                        : 'border-white/10 bg-[#0d1016]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#8e99aa]">
                        <span>Chapter {region.chapter} · {region.difficulty}</span>
                        <span className="font-mono-num">
                          {region.rewardRange[0]}–{region.rewardRange[1]} Diamond
                        </span>
                      </div>
                      <h3 className="mt-1 font-display text-base font-semibold text-[#eceef2] flex items-center gap-2">
                        {region.name}
                        {!isPlayable && <Lock className="h-3.5 w-3.5 text-[#687385]" />}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#9aa3b2]">{region.subtitle}</p>
                      <p className="mt-2 text-xs leading-relaxed text-[#7c8798]">
                        {region.environment}
                      </p>
                      <div className="mt-3 text-[11px] text-[#8e99aa]">
                        Hazards: {region.hazards.join(' · ')}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                      <span className="text-[11px] text-[#7c8798] flex items-center gap-1.5">
                        {isPlayable ? (
                          <>
                            <MapPin className="h-3 w-3 text-emerald-400" /> Playable Now
                          </>
                        ) : (
                          <>
                            <ShieldAlert className="h-3 w-3 text-[#687385]" /> {region.unlockRequirement}
                          </>
                        )}
                      </span>
                      {isPlayable && unlocked && (
                        <button
                          type="button"
                          onClick={() => onDeployRegion(region.id)}
                          className="bg-[#c23030] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#a82626] whitespace-nowrap"
                        >
                          {inRun ? 'Restart Run' : 'Play Chapter 1'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
