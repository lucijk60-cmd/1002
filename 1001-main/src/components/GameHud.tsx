import React from 'react';
import {
  Backpack,
  Camera,
  Eye,
  Flashlight,
  Map as MapIcon,
  Pause,
  ShieldAlert,
  Target,
} from 'lucide-react';
import type { LiveHudSnapshot } from '../game/types';

interface GameHudProps {
  hud: LiveHudSnapshot;
  rank: number;
  rankName: string;
  xp: number;
  ghostCoresWallet: number;
  diamondWallet: number;
  showTouchHints: boolean;
  onOpenMap: () => void;
  onOpenInventory: () => void;
  onToggleCamera: () => void;
  onPause: () => void;
  onQuickInteract: () => void;
  onQuickHeal: () => void;
  onQuickSalt: () => void;
  onGhostSense: () => void;
  onToggleFlashlight: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  rank,
  rankName,
  xp,
  ghostCoresWallet,
  diamondWallet,
  showTouchHints,
  onOpenMap,
  onOpenInventory,
  onToggleCamera,
  onPause,
  onQuickInteract,
  onQuickHeal,
  onQuickSalt,
  onGhostSense,
  onToggleFlashlight,
}) => {
  const hpPct = Math.max(0, Math.min(100, (hud.health / Math.max(1, hud.maxHealth)) * 100));
  const stPct = Math.max(0, Math.min(100, (hud.stamina / Math.max(1, hud.maxStamina)) * 100));
  const dangerOpacity = Math.min(0.62, hud.fearLevel * 0.42 + hud.hurtFlash * 0.55);
  const watcherOpacity = Math.min(0.55, hud.watcherGaze * 0.55);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Fear & Damage Vignette Overlays (compositor opacity only, no backdrop-filter) */}
      <div
        className="pointer-events-none fixed inset-0 transition-opacity duration-150"
        style={{
          opacity: dangerOpacity,
          background:
            'radial-gradient(ellipse at center, transparent 48%, rgba(120, 14, 14, 0.72) 100%)',
        }}
      />
      {watcherOpacity > 0.04 && (
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            opacity: watcherOpacity,
            background:
              'radial-gradient(ellipse at center, transparent 36%, rgba(18, 28, 38, 0.88) 100%)',
          }}
        />
      )}
      {hud.saltFlash > 0.04 && (
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            opacity: hud.saltFlash * 0.35,
            background: 'radial-gradient(circle at center, rgba(165, 243, 252, 0.85), transparent 65%)',
          }}
        />
      )}

      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left Vitals & Rank */}
        <div className="w-40 bg-[#090c10]/85 border border-white/10 p-2 sm:w-60 sm:p-3">
          <div className="flex items-baseline justify-between text-[10px] sm:text-[11px] text-[#9aa3b2]">
            <span className="truncate font-medium text-[#eceef2]">{hud.currentRoomName}</span>
            <span className="font-mono-num shrink-0 pl-1.5 sm:pl-2">
              R{rank}
            </span>
          </div>

          {/* Health */}
          <div className="mt-2">
            <div className="flex justify-between text-[11px] text-[#b4bcc9] font-mono-num">
              <span>Health</span>
              <span>
                {hud.health}/{hud.maxHealth}
              </span>
            </div>
            <div className="mt-0.5 h-1.5 w-full bg-white/10">
              <div
                className="h-full bg-[#c23030] transition-transform duration-150 origin-left"
                style={{ transform: `scaleX(${hpPct / 100})` }}
              />
            </div>
          </div>

          {/* Stamina */}
          <div className="mt-1.5">
            <div className="flex justify-between text-[11px] text-[#b4bcc9] font-mono-num">
              <span>{hud.staminaExhausted ? 'Stamina (Exhausted)' : 'Stamina'}</span>
              <span>{hud.stamina}</span>
            </div>
            <div className="mt-0.5 h-1.5 w-full bg-white/10">
              <div
                className={`h-full transition-transform duration-100 origin-left ${
                  hud.staminaExhausted ? 'bg-amber-600' : 'bg-[#d4dbe3]'
                }`}
                style={{ transform: `scaleX(${stPct / 100})` }}
              />
            </div>
          </div>

          {/* Flashlight Battery & XP inline metadata */}
          <div className="mt-2 flex items-center justify-between text-[11px] text-[#9aa3b2] font-mono-num">
            <span>Light {hud.battery}% {hud.flashlightOn ? 'On' : 'Off'}</span>
            <span>{xp} XP</span>
          </div>
        </div>

        {/* Top-Right Currency, Extraction & Action Buttons */}
        <div className="flex flex-col items-end gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={onOpenMap}
              title="Map (M)"
              className="flex h-8 w-8 items-center justify-center border border-white/15 bg-[#090c10]/85 text-[#eceef2] hover:border-white/35 transition-colors sm:h-9 sm:w-9"
            >
              <MapIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
            <button
              type="button"
              onClick={onOpenInventory}
              title="Inventory (I)"
              className="flex h-8 w-8 items-center justify-center border border-white/15 bg-[#090c10]/85 text-[#eceef2] hover:border-white/35 transition-colors sm:h-9 sm:w-9"
            >
              <Backpack className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
            <button
              type="button"
              onClick={onToggleCamera}
              title="Camera Mode (V)"
              className="flex h-8 w-8 items-center justify-center border border-white/15 bg-[#090c10]/85 text-[#eceef2] hover:border-white/35 transition-colors sm:h-9 sm:w-9"
            >
              <Camera className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
            <button
              type="button"
              onClick={onPause}
              title="Pause (Esc)"
              className="flex h-8 w-8 items-center justify-center border border-white/15 bg-[#090c10]/85 text-[#eceef2] hover:border-white/35 transition-colors sm:h-9 sm:w-9"
            >
              <Pause className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          </div>

          <div className="bg-[#090c10]/85 border border-white/10 px-2.5 py-1.5 text-right text-[10px] sm:px-3 sm:py-2 sm:text-[11px] font-mono-num">
            <div className="flex items-center justify-end gap-2 text-[#7fe4f2]">
              <span>Cores</span>
              <span className="font-semibold text-[#eceef2]">{ghostCoresWallet + hud.runGhostCores}</span>
              {hud.runGhostCores > 0 && (
                <span className="text-[#47c1d6]">(+{hud.runGhostCores})</span>
              )}
            </div>
            <div className="mt-1 flex items-center justify-end gap-2 text-[#cbd5e1]">
              <span>Wallet</span>
              <span className="font-semibold text-white">{diamondWallet}</span>
            </div>
            <div className="mt-1 flex items-center justify-end gap-2">
              <span className="text-[#9aa3b2]">Run Diamond</span>
              <span className={hud.diamondCollected ? 'font-semibold text-emerald-300' : 'text-[#cbd5e1]'}>
                {hud.diamondCollected ? `${hud.runDiamondValue} Carried` : `${hud.runDiamondValue} Unfound`}
              </span>
            </div>
            <div className="mt-0.5 text-[10px] text-[#7c8798]">
              {hud.diamondCollected
                ? 'Extract: 100% · Death: 50% kept'
                : '1 Diamond in Hospital'}
            </div>
          </div>
        </div>
      </div>

      {/* Subtle Threat / Watcher Notice */}
      {(hud.nearestEnemyState === 'chase' || hud.watcherGaze > 0.2) && (
        <div className="pointer-events-none mx-auto flex items-center gap-2 bg-[#2b0c0c]/85 border border-[#c23030]/60 px-3 py-1.5 text-xs text-[#ffd7d7]">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          <span>
            {hud.watcherGaze > 0.2
              ? 'Look away from The Watcher'
              : `${hud.nearestEnemyName} pursuing · ${hud.nearestEnemyDist}m`}
          </span>
        </div>
      )}

      {/* Subtle Center Aim Dot */}
      <div className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <div className="h-1 w-1 rounded-full bg-white/45" />
      </div>

      {/* BOTTOM REGION: Toast, Interaction Prompt, Objective & Desktop Key Strip */}
      <div className="mx-auto flex w-full max-w-[92vw] sm:max-w-xl flex-col items-center gap-2 pb-1">
        {hud.toastText && (
          <div className="bg-[#090c10]/90 border border-white/15 px-3 py-1.5 text-center text-[11px] sm:text-xs text-[#eceef2]">
            {hud.toastText}
          </div>
        )}

        {/* Extraction Progress Bar */}
        {hud.extractionProgress > 0.01 && (
          <div className="w-64 bg-[#090c10]/90 border border-emerald-400/50 p-2 text-center">
            <div className="text-[11px] font-medium text-emerald-300 font-mono-num">
              Extracting Diamond · {Math.round(hud.extractionProgress * 100)}%
            </div>
            <div className="mt-1 h-1.5 w-full bg-white/10">
              <div
                className="h-full bg-emerald-400 origin-left"
                style={{ transform: `scaleX(${hud.extractionProgress})` }}
              />
            </div>
          </div>
        )}

        {/* Context Interaction Prompt */}
        {hud.canInteract && hud.promptText && (
          <button
            type="button"
            onClick={onQuickInteract}
            className="pointer-events-auto bg-[#0b0e13]/92 border border-white/25 px-4 py-2 text-center transition-colors hover:border-white/50"
          >
            <div className="text-xs font-semibold text-white">
              {showTouchHints ? hud.promptText : `[E] ${hud.promptText}`}
            </div>
            {hud.promptSubtext && (
              <div className="mt-0.5 text-[11px] text-[#9aa3b2]">{hud.promptSubtext}</div>
            )}
          </button>
        )}

        {/* Compact Objective + Quick Utility Row (Hidden on touch to leave joystick room) */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="bg-[#090c10]/82 border border-white/10 px-3 py-1 text-center text-[10px] sm:text-[11px] text-[#cbd5e1] flex items-center gap-1.5 sm:gap-2">
            <Target className="h-3 w-3 text-[#47c1d6] shrink-0" />
            <span>{hud.objectiveText}</span>
          </div>

          {!showTouchHints && (
            <div className="pointer-events-auto hidden md:flex items-center gap-3 text-[11px] text-[#8994a5] bg-[#090c10]/78 border border-white/10 px-3 py-1">
              <span>WASD Move</span>
              <span aria-hidden="true">·</span>
              <span>Drag Look</span>
              <span aria-hidden="true">·</span>
              <span>Shift Sprint</span>
              <span aria-hidden="true">·</span>
              <span>C Crouch</span>
              <span aria-hidden="true">·</span>
              <button type="button" onClick={onToggleFlashlight} className="hover:text-white inline-flex items-center gap-1">
                <Flashlight className="h-3 w-3" /> F Light
              </button>
              <span aria-hidden="true">·</span>
              <button type="button" onClick={onQuickHeal} className="hover:text-white">
                Q Med ({hud.medkits})
              </button>
              <span aria-hidden="true">·</span>
              <button type="button" onClick={onQuickSalt} className="hover:text-white">
                G Salt ({hud.ghostSalt})
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onGhostSense}
                className="hover:text-white inline-flex items-center gap-1"
              >
                <Eye className="h-3 w-3" /> X Sense {hud.ghostSenseCooldown > 0 ? `${Math.ceil(hud.ghostSenseCooldown)}s` : 'Ready'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
