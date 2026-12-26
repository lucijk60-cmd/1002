import React, { useState } from 'react';
import { X } from 'lucide-react';
import { ATTACHMENT_DEFS, RARITY_COLORS, WEAPON_LIST } from '../game/weapons';
import type { AttachmentType, WeaponCategory } from '../game/types';

interface LoadoutModalProps {
  inTraining: boolean;
  onClose: () => void;
  onEquipTrainingWeapon?: (weaponId: string) => void;
}

const CATEGORIES: Array<{ id: 'all' | WeaponCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'ar', label: 'AR' },
  { id: 'smg', label: 'SMG' },
  { id: 'shotgun', label: 'Shotgun' },
  { id: 'sniper', label: 'Sniper' },
  { id: 'anti_ghost', label: 'Anti-Ghost' },
  { id: 'heavy', label: 'Heavy' },
  { id: 'pistol', label: 'Pistol' },
  { id: 'melee', label: 'Melee' },
  { id: 'explosive', label: 'Explosive' },
];

export const LoadoutModal: React.FC<LoadoutModalProps> = ({
  inTraining,
  onClose,
  onEquipTrainingWeapon,
}) => {
  const [filter, setFilter] = useState<'all' | WeaponCategory>('all');
  const weapons =
    filter === 'all' ? WEAPON_LIST : WEAPON_LIST.filter((w) => w.category === filter);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Armory and Attachments"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/84 p-3 sm:p-6"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col border border-white/15 bg-[#0b0e13]">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-wide text-white">
              Armory & Attachments
            </h2>
            <p className="text-xs text-[#9aa3b2]">
              {inTraining
                ? 'Training Ground active — click any weapon to equip it immediately.'
                : 'Loot weapons across the 13 Bangladesh sectors or claim Legendary gear from Haunted Airdrops.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close armory"
            className="flex h-10 w-10 items-center justify-center border border-white/15 text-[#cbd5e1] hover:border-white/40 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category Filter Strip */}
        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-white/10 bg-[#080a0d] px-5 py-2">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setFilter(c.id)}
              className={`border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === c.id
                  ? 'border-white/35 bg-[#19202a] text-white'
                  : 'border-transparent text-[#9aa3b2] hover:text-white'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="horror-scroll flex-1 space-y-5 p-5">
          <div className="grid gap-3 md:grid-cols-2">
            {weapons.map((w) => {
              const rc = RARITY_COLORS[w.rarity];
              const dmgPct = Math.min(100, ((w.damage * w.pellets) / 115) * 100);
              const ratePct = Math.min(100, (w.fireRate / 12.5) * 100);
              const rangePct = Math.min(100, (w.range / 145) * 100);
              return (
                <div
                  key={w.id}
                  className="flex flex-col justify-between border bg-[#0e1218] p-4"
                  style={{ borderColor: `${rc.border}66` }}
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-sm font-semibold text-white">
                        {w.name}
                      </h3>
                      <span
                        className="text-[10px] font-semibold uppercase tracking-wider"
                        style={{ color: rc.text }}
                      >
                        {w.rarity}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#94a3b8]">{w.description}</p>

                    <div className="mt-3 space-y-1.5 text-[10px] font-mono-num">
                      <div className="flex items-center gap-2">
                        <span className="w-16 text-[#94a3b8]">DAMAGE</span>
                        <div className="h-1.5 flex-1 bg-white/10">
                          <div className="h-full bg-[#c23030]" style={{ width: `${dmgPct}%` }} />
                        </div>
                        <span className="w-14 text-right text-white">
                          {w.pellets > 1 ? `${w.damage}×${w.pellets}` : w.damage}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-16 text-[#94a3b8]">FIRE RATE</span>
                        <div className="h-1.5 flex-1 bg-white/10">
                          <div className="h-full bg-amber-400" style={{ width: `${ratePct}%` }} />
                        </div>
                        <span className="w-14 text-right text-white">{w.fireRate.toFixed(1)}/s</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-16 text-[#94a3b8]">RANGE</span>
                        <div className="h-1.5 flex-1 bg-white/10">
                          <div className="h-full bg-slate-300" style={{ width: `${rangePct}%` }} />
                        </div>
                        <span className="w-14 text-right text-white">{w.range}m</span>
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-2 text-[10px] font-mono-num text-[#cbd5e1]">
                      <span>Mag: {w.category === 'melee' ? '∞' : w.magSize}</span>
                      <span>·</span>
                      <span>Reload: {w.reloadTime}s</span>
                      <span>·</span>
                      <span className="text-cyan-300">Ghost: {w.antiGhostMult.toFixed(2)}×</span>
                    </div>
                  </div>

                  {inTraining && onEquipTrainingWeapon && (
                    <button
                      type="button"
                      onClick={() => {
                        onEquipTrainingWeapon(w.id);
                        onClose();
                      }}
                      className="mt-3 w-full bg-[#c23030] py-1.5 text-xs font-semibold text-white hover:bg-[#a82626]"
                    >
                      Equip in Training
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Attachments Reference */}
          <div className="border-t border-white/10 pt-4">
            <h3 className="font-display text-sm font-semibold text-white">
              Weapon Attachments (Lootable in Match)
            </h3>
            <div className="mt-2.5 grid gap-2 sm:grid-cols-2 md:grid-cols-3">
              {(Object.keys(ATTACHMENT_DEFS) as AttachmentType[]).map((key) => {
                const att = ATTACHMENT_DEFS[key];
                return (
                  <div key={key} className="border border-white/10 bg-[#0d1117] p-3">
                    <div className="text-xs font-semibold" style={{ color: att.color }}>
                      {att.name}
                    </div>
                    <p className="mt-1 text-[11px] text-[#94a3b8]">{att.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
