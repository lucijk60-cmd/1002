import React from 'react';
import { Check, X } from 'lucide-react';
import classicImg from '../assets/images/mode_classic_survival_1798282463111.jpg';
import villageImg from '../assets/images/mode_haunted_village_1798282462337.jpg';
import nightImg from '../assets/images/mode_night_hunt_1798282465065.jpg';
import diamondImg from '../assets/images/mode_diamond_extraction_1798282464965.jpg';
import { GAME_MODES } from '../game/constants';
import type { GameModeId } from '../game/types';

export interface FeaturedModeCard {
  modeId: GameModeId;
  title: string;
  subtitle: string;
  description: string;
  image: string;
  badge: string;
}

export const FEATURED_MODE_CARDS: FeaturedModeCard[] = [
  {
    modeId: 'br_squad',
    title: 'Classic Survival',
    subtitle: '4-Player Squad · 50 Combatants',
    description: 'Drop into the Bangladeshi open world, loot weapons, outlast rival squads and survive The Cursed Zone.',
    image: classicImg,
    badge: 'Squad',
  },
  {
    modeId: 'boss_survival',
    title: 'Haunted Village',
    subtitle: '4-Player Co-Op · Boss Raid',
    description: 'Fight through the cursed zamindar mansion and abandoned village against the Ancient Demon and mutated horrors.',
    image: villageImg,
    badge: 'Horror Boss',
  },
  {
    modeId: 'ghost_hunt',
    title: 'Night Hunt',
    subtitle: 'Wave Survival · High Core Bounty',
    description: 'Purge escalating midnight waves of killable spirits across foggy canals and mangrove trails for Ghost Cores.',
    image: nightImg,
    badge: 'PvE Night',
  },
  {
    modeId: 'hospital_extraction',
    title: 'Diamond Extraction',
    subtitle: 'High-Stakes Stealth Run',
    description: 'Recover the single cursed Diamond inside St. Jude Hospital. Extract for 100% credit or retain 50% on death.',
    image: diamondImg,
    badge: 'Extraction',
  },
];

export function getModePreviewImage(modeId: GameModeId): string {
  if (modeId === 'boss_survival') return villageImg;
  if (modeId === 'ghost_hunt') return nightImg;
  if (modeId === 'hospital_extraction') return diamondImg;
  return classicImg;
}

export function getModeDisplayTitle(modeId: GameModeId): string {
  const featured = FEATURED_MODE_CARDS.find((m) => m.modeId === modeId);
  if (featured) return featured.title;
  return GAME_MODES.find((m) => m.id === modeId)?.name ?? 'Classic Survival';
}

interface ModeSelectModalProps {
  selectedMode: GameModeId;
  onSelectMode: (modeId: GameModeId) => void;
  onClose: () => void;
}

export const ModeSelectModal: React.FC<ModeSelectModalProps> = ({
  selectedMode,
  onSelectMode,
  onClose,
}) => {
  const secondaryModes = GAME_MODES.filter(
    (m) => !FEATURED_MODE_CARDS.some((f) => f.modeId === m.id)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Game Mode Selection"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/86 p-3 sm:p-6"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col border border-[#d4a437]/25 bg-[#090c11]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-wider text-white uppercase">
              Select Game Mode
            </h2>
            <p className="mt-0.5 text-xs text-[#94a3b8]">
              Choose your battlefield. Connected squadmates sync live through the Node.js WebSocket server.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close game modes"
            className="flex h-10 w-10 items-center justify-center border border-white/15 bg-[#10141c] text-[#cbd5e1] hover:border-[#d4a437]/60 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Featured 4 Modes with Generated Art */}
        <div className="horror-scroll flex-1 space-y-5 p-5">
          <div className="grid gap-3.5 sm:grid-cols-2">
            {FEATURED_MODE_CARDS.map((card) => {
              const active = selectedMode === card.modeId;
              return (
                <button
                  key={card.modeId}
                  type="button"
                  onClick={() => {
                    onSelectMode(card.modeId);
                    onClose();
                  }}
                  className={`group relative overflow-hidden border text-left transition-colors ${
                    active
                      ? 'border-[#d4a437] bg-[#14100b]'
                      : 'border-white/15 bg-[#0d1117] hover:border-[#c23030]/75'
                  }`}
                >
                  <div className="relative h-36 w-full overflow-hidden sm:h-40">
                    <img
                      src={card.image}
                      alt={card.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#090c11] via-[#090c11]/45 to-transparent" />
                    <div className="absolute top-2.5 left-2.5 border border-[#d4a437]/45 bg-[#090c11]/88 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#e5be5c]">
                      {card.badge}
                    </div>
                    {active && (
                      <div className="absolute top-2.5 right-2.5 flex items-center gap-1 border border-[#d4a437] bg-[#1f1709]/95 px-2 py-0.5 text-[10px] font-semibold uppercase text-[#f3cf70]">
                        <Check className="h-3 w-3" /> Selected
                      </div>
                    )}
                  </div>
                  <div className="p-3.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-base font-semibold tracking-wide text-white">
                        {card.title}
                      </h3>
                      <span className="text-[10px] font-mono-num text-[#94a3b8]">
                        {card.subtitle}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#b8c2d1]">
                      {card.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Additional Preserved Modes */}
          <div>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#7e8b9d]">
              Additional Formats
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {secondaryModes.map((m) => {
                const active = selectedMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onSelectMode(m.id);
                      onClose();
                    }}
                    className={`border px-3 py-2.5 text-left transition-colors ${
                      active
                        ? 'border-[#d4a437] bg-[#19140c] text-white'
                        : 'border-white/12 bg-[#0c1016] text-[#cbd5e1] hover:border-white/35'
                    }`}
                  >
                    <div className="text-xs font-semibold text-white">{m.shortName}</div>
                    <div className="mt-0.5 text-[10px] text-[#8b98aa]">{m.playersLabel}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
