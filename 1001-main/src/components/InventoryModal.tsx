import React from 'react';
import { X } from 'lucide-react';
import { ITEM_CATALOG } from '../game/constants';
import type { ItemId, SaveData } from '../game/types';

interface InventoryModalProps {
  save: SaveData;
  inRun: boolean;
  onClose: () => void;
  onUseItem: (itemId: 'medkit' | 'battery' | 'ghost_salt') => void;
  onCraftSupply: (itemId: 'medkit' | 'battery' | 'ghost_salt') => void;
}

const CRAFT_COSTS: Record<'medkit' | 'battery' | 'ghost_salt', number> = {
  medkit: 20,
  battery: 15,
  ghost_salt: 25,
};

export const InventoryModal: React.FC<InventoryModalProps> = ({
  save,
  inRun,
  onClose,
  onUseItem,
  onCraftSupply,
}) => {
  const itemIds = Object.keys(ITEM_CATALOG) as ItemId[];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Inventory and Equipment"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-3 sm:p-6"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col border border-white/15 bg-[#0b0e13]">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-wide text-[#eceef2]">
              Inventory & Equipment
            </h2>
            <p className="mt-0.5 text-xs text-[#9aa3b2] font-mono-num">
              Ghost Cores: {save.ghostCores} · Diamond Wallet: {save.diamondWallet}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inventory"
            className="flex h-10 w-10 items-center justify-center border border-white/15 text-[#cbd5e1] hover:border-white/40 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="horror-scroll flex-1 p-5 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {itemIds.map((id) => {
              const def = ITEM_CATALOG[id];
              const qty = save.inventory[id] ?? 0;
              const isCraftable = id === 'medkit' || id === 'battery' || id === 'ghost_salt';
              const craftCost = isCraftable ? CRAFT_COSTS[id] : 0;

              return (
                <div
                  key={id}
                  className="flex flex-col justify-between border border-white/10 bg-[#0e1218] p-4"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold text-white">{def.name}</h3>
                      <span className="font-mono-num text-xs text-[#cbd5e1]">x{qty}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#7c8798] capitalize">
                      {def.category}
                    </div>
                    <p className="mt-2 text-xs text-[#9aa3b2]">{def.description}</p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                    {def.usableInRun && isCraftable && (
                      <button
                        type="button"
                        disabled={!inRun || qty <= 0}
                        onClick={() => onUseItem(id)}
                        className={`px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          inRun && qty > 0
                            ? 'bg-[#c23030] text-white hover:bg-[#a82626]'
                            : 'bg-white/5 text-[#687385] cursor-not-allowed'
                        }`}
                      >
                        {inRun ? 'Use Now' : 'In Run Only'}
                      </button>
                    )}

                    {isCraftable && (
                      <button
                        type="button"
                        disabled={save.ghostCores < craftCost}
                        onClick={() => onCraftSupply(id)}
                        className={`px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap font-mono-num ${
                          save.ghostCores >= craftCost
                            ? 'border-[#47c1d6]/60 text-[#7fe4f2] hover:bg-[#0f2930]'
                            : 'border-white/10 text-[#687385] cursor-not-allowed'
                        }`}
                      >
                        Buy ({craftCost} Cores)
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
