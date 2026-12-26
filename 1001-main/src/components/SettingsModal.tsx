import React, { useState } from 'react';
import {
  Download,
  Gamepad2,
  Monitor,
  Settings as SettingsIcon,
  SlidersHorizontal,
  Volume2,
  X,
} from 'lucide-react';
import { HUD_LAYOUT_SLOTS, type HudLayoutSlotId } from '../game/hudLayout';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type {
  CameraMode,
  GameSettings,
  GraphicsQuality,
  SaveData,
  TouchMode,
} from '../game/types';

type SettingsTab = 'general' | 'graphics' | 'controls' | 'audio' | 'gameplay';

interface SettingsModalProps {
  save: SaveData;
  onClose: () => void;
  onChangeSettings: (patch: Partial<GameSettings>) => void;
  onChangePlayerName: (name: string) => void;
  onOpenCustomHud: () => void;
  onResetSave: () => void;
}

const TABS: Array<{ id: SettingsTab; label: string; icon: React.ReactNode }> = [
  { id: 'general', label: 'General', icon: <SettingsIcon className="h-3.5 w-3.5" /> },
  { id: 'graphics', label: 'Graphics', icon: <Monitor className="h-3.5 w-3.5" /> },
  { id: 'controls', label: 'Controls', icon: <SlidersHorizontal className="h-3.5 w-3.5" /> },
  { id: 'audio', label: 'Audio', icon: <Volume2 className="h-3.5 w-3.5" /> },
  { id: 'gameplay', label: 'Gameplay', icon: <Gamepad2 className="h-3.5 w-3.5" /> },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  save,
  onClose,
  onChangeSettings,
  onChangePlayerName,
  onOpenCustomHud,
  onResetSave,
}) => {
  const { settings } = save;
  const [tab, setTab] = useState<SettingsTab>('controls');
  const [nameDraft, setNameDraft] = useState(save.playerName);
  const [confirmReset, setConfirmReset] = useState(false);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const gyroSupported = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;

  const renderToggle = (label: string, hint: string, checked: boolean, onToggle: () => void) => (
    <div className="flex items-center justify-between gap-3 border border-white/10 bg-[#0d1118] px-3.5 py-2.5">
      <div className="min-w-0">
        <div className="text-xs font-medium text-[#e2e8f0]">{label}</div>
        <div className="text-[10px] text-[#7c8798]">{hint}</div>
      </div>
      <button
        type="button"
        onClick={onToggle}
        className={`shrink-0 border px-3 py-1 text-[11px] font-semibold uppercase tracking-wide ${
          checked
            ? 'border-emerald-400/60 bg-[#0c261d] text-emerald-200'
            : 'border-white/15 bg-[#141820] text-[#94a3b8]'
        }`}
      >
        {checked ? 'On' : 'Off'}
      </button>
    </div>
  );

  const renderSlider = (
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    format: (v: number) => string,
    onChange: (v: number) => void
  ) => (
    <div>
      <div className="flex justify-between text-xs">
        <span className="font-medium text-[#cbd5e1]">{label}</span>
        <span className="font-mono-num text-[#e5be5c]">{format(value)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="mt-1.5 w-full accent-[#b52828]"
      />
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/84 p-2 sm:p-5"
    >
      <div className="flex h-[88vh] max-h-[640px] w-full max-w-4xl flex-col overflow-hidden border border-[#d4a437]/25 bg-[#090c11]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#07090d] px-4 py-3">
          <div>
            <h2 className="font-display text-base font-bold tracking-[0.14em] text-white uppercase sm:text-lg">
              Settings
            </h2>
            <p className="text-[10px] text-[#7c8798]">
              Changes save automatically to your device profile.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-9 w-9 items-center justify-center border border-white/15 bg-[#0f131a] text-[#cbd5e1] hover:border-[#d4a437] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body: Left Category Rail + Right Content Panel */}
        <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
          <nav className="flex shrink-0 gap-1 overflow-x-auto border-b border-white/10 bg-[#07090d]/85 p-2 sm:w-44 sm:flex-col sm:border-r sm:border-b-0">
            {TABS.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`flex h-10 shrink-0 items-center gap-2 border px-3 text-left text-xs font-semibold uppercase tracking-wide transition-colors ${
                    active
                      ? 'border-[#d4a437]/70 bg-[#1a150b] text-[#f3cf70]'
                      : 'border-transparent bg-transparent text-[#94a3b8] hover:border-white/15 hover:text-white'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="horror-scroll flex-1 space-y-4 overflow-y-auto p-4 text-xs sm:p-5">
            {/* ==================== GENERAL ==================== */}
            {tab === 'general' && (
              <>
                <div className="space-y-2 border border-white/10 bg-[#0d1118] p-3.5">
                  <div className="text-xs font-medium text-[#e2e8f0]">Survivor Display Name</div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={nameDraft}
                      maxLength={24}
                      onChange={(e) => setNameDraft(e.target.value)}
                      className="h-9 flex-1 border border-white/20 bg-[#07090d] px-3 text-xs text-white focus:border-[#d4a437] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => onChangePlayerName(nameDraft)}
                      className="h-9 border border-[#d4a437]/50 bg-[#1a1409] px-4 text-xs font-semibold text-[#f3cf70] hover:border-[#f0c75e]"
                    >
                      Save
                    </button>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-medium text-[#cbd5e1]">Language</div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {([
                      ['en', 'English'],
                      ['bn', 'বাংলা (Bengali)'],
                    ] as const).map(([lang, label]) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => onChangeSettings({ language: lang })}
                        className={`h-9 border text-xs font-medium ${
                          settings.language === lang
                            ? 'border-[#d4a437]/60 bg-[#1a150b] text-[#f3cf70]'
                            : 'border-white/12 bg-[#0d1118] text-[#94a3b8] hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {renderToggle(
                  'Squad & Match Notifications',
                  'Show in-lobby invites and extraction alerts.',
                  settings.notificationsEnabled,
                  () => onChangeSettings({ notificationsEnabled: !settings.notificationsEnabled })
                )}

                {renderToggle(
                  'Online Presence Privacy',
                  'Allow squad rooms to display your active status.',
                  settings.privacyOnlineVisible,
                  () => onChangeSettings({ privacyOnlineVisible: !settings.privacyOnlineVisible })
                )}

                {!isInstalled && (isInstallable || isIOS) && (
                  <div className="border-t border-white/10 pt-3">
                    {isInstallable ? (
                      <button
                        type="button"
                        onClick={install}
                        className="flex h-10 w-full items-center justify-center gap-2 border border-white/25 bg-[#161c24] font-semibold text-white hover:border-[#d4a437]"
                      >
                        <Download className="h-4 w-4" /> Install App (Auto Landscape)
                      </button>
                    ) : (
                      <p className="text-[11px] text-[#9aa3b2]">
                        iOS install: tap Share in Safari and choose Add to Home Screen.
                      </p>
                    )}
                  </div>
                )}

                <div className="border-t border-white/10 pt-3">
                  {!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="border border-[#c23030]/45 px-4 py-2 text-xs font-medium text-[#e08282] hover:border-[#c23030] hover:text-white"
                    >
                      Reset Local Save Data
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3 border border-[#c23030]/60 bg-[#1e0d0d] p-3">
                      <span className="text-xs text-[#ffd7d7]">
                        Erase all XP, Ghost Cores, Diamonds, and layouts?
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="border border-white/20 px-3 py-1.5 text-xs text-[#cbd5e1]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmReset(false);
                            onResetSave();
                          }}
                          className="bg-[#c23030] px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Confirm Erase
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* ==================== GRAPHICS ==================== */}
            {tab === 'graphics' && (
              <>
                <div>
                  <div className="text-xs font-medium text-[#cbd5e1]">Graphics Quality</div>
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => onChangeSettings({ graphicsQuality: q })}
                        className={`h-9 border text-xs font-semibold capitalize ${
                          settings.graphicsQuality === q
                            ? 'border-[#d4a437]/65 bg-[#1a150b] text-[#f3cf70]'
                            : 'border-white/12 bg-[#0d1118] text-[#94a3b8] hover:text-white'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-medium text-[#cbd5e1]">Target FPS</div>
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {([
                      [30, '30 FPS'],
                      [45, '45 FPS'],
                      [60, '60 FPS'],
                      [0, 'Max'],
                    ] as const).map(([cap, label]) => (
                      <button
                        key={cap}
                        type="button"
                        onClick={() => onChangeSettings({ fpsCap: cap })}
                        className={`h-9 border font-mono-num text-xs font-semibold ${
                          settings.fpsCap === cap
                            ? 'border-emerald-400/60 bg-[#0c261d] text-emerald-200'
                            : 'border-white/12 bg-[#0d1118] text-[#94a3b8] hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-medium text-[#cbd5e1]">Shadow Quality</div>
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {(['off', 'low', 'medium', 'high'] as const).map((sq) => (
                      <button
                        key={sq}
                        type="button"
                        onClick={() => onChangeSettings({ shadowQuality: sq })}
                        className={`h-9 border text-xs font-medium capitalize ${
                          settings.shadowQuality === sq
                            ? 'border-white/45 bg-[#18202c] text-white'
                            : 'border-white/12 bg-[#0d1118] text-[#94a3b8] hover:text-white'
                        }`}
                      >
                        {sq}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-medium text-[#cbd5e1]">Texture Quality</div>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {(['low', 'medium', 'high'] as const).map((tq) => (
                      <button
                        key={tq}
                        type="button"
                        onClick={() => onChangeSettings({ textureQuality: tq })}
                        className={`h-9 border text-xs font-medium capitalize ${
                          settings.textureQuality === tq
                            ? 'border-white/45 bg-[#18202c] text-white'
                            : 'border-white/12 bg-[#0d1118] text-[#94a3b8] hover:text-white'
                        }`}
                      >
                        {tq}
                      </button>
                    ))}
                  </div>
                </div>

                {renderSlider(
                  'Render Resolution Scale',
                  settings.renderResolution,
                  0.6,
                  1.0,
                  0.05,
                  (v) => `${Math.round(v * 100)}%`,
                  (v) => onChangeSettings({ renderResolution: v })
                )}

                {renderToggle(
                  'Anti-Aliasing',
                  'Smooth jagged edges (takes effect on next world reload).',
                  settings.antiAliasing,
                  () => onChangeSettings({ antiAliasing: !settings.antiAliasing })
                )}

                <div>
                  <div className="text-xs font-medium text-[#cbd5e1]">Atmosphere & Weather</div>
                  <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {([
                      ['night', 'Midnight'],
                      ['dusk', 'Dusk'],
                      ['foggy_dawn', 'Dawn Fog'],
                      ['day', 'Daylight'],
                      ['storm', 'Storm'],
                    ] as const).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onChangeSettings({ dayNightMode: mode })}
                        className={`h-9 border text-xs font-medium ${
                          settings.dayNightMode === mode
                            ? 'border-[#d4a437]/60 bg-[#1a150b] text-[#f3cf70]'
                            : 'border-white/12 bg-[#0d1118] text-[#94a3b8] hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* ==================== CONTROLS ==================== */}
            {tab === 'controls' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border border-[#d4a437]/45 bg-[#161209] p-4">
                  <div>
                    <div className="font-display text-sm font-bold uppercase tracking-wider text-[#f3cf70]">
                      Custom HUD Editor
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#cbd5e1]">
                      Drag, resize, change opacity, hide/show buttons, and save up to 3 custom Free Fire-style layouts.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenCustomHud}
                    className="h-10 bg-[#b52828] px-5 font-display text-xs font-bold uppercase tracking-widest text-white hover:bg-[#992020]"
                  >
                    Open Custom HUD
                  </button>
                </div>

                <div>
                  <div className="text-xs font-medium text-[#cbd5e1]">Active Layout Preset</div>
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {HUD_LAYOUT_SLOTS.map((slot) => (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() =>
                          onChangeSettings({ activeHudLayoutId: slot.id as HudLayoutSlotId })
                        }
                        className={`h-9 border text-xs font-semibold ${
                          settings.activeHudLayoutId === slot.id
                            ? 'border-[#d4a437] bg-[#1a150b] text-[#f3cf70]'
                            : 'border-white/12 bg-[#0d1118] text-[#94a3b8] hover:text-white'
                        }`}
                      >
                        {slot.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-medium text-[#cbd5e1]">Mobile Touch Controls</div>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {(['auto', 'always', 'off'] as TouchMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => onChangeSettings({ touchMode: m })}
                        className={`h-9 border text-xs font-medium capitalize ${
                          settings.touchMode === m
                            ? 'border-white/45 bg-[#18202c] text-white'
                            : 'border-white/12 bg-[#0d1118] text-[#94a3b8] hover:text-white'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                {renderSlider(
                  'Global Control Scale',
                  settings.touchScale,
                  0.8,
                  1.25,
                  0.05,
                  (v) => `${Math.round(v * 100)}%`,
                  (v) => onChangeSettings({ touchScale: v })
                )}

                {renderSlider(
                  'Camera Sensitivity',
                  settings.cameraSensitivity,
                  0.3,
                  2.0,
                  0.05,
                  (v) => `${v.toFixed(2)}x`,
                  (v) => onChangeSettings({ cameraSensitivity: v })
                )}

                {renderSlider(
                  'Aim / ADS Sensitivity',
                  settings.adsSensitivity,
                  0.3,
                  1.5,
                  0.05,
                  (v) => `${v.toFixed(2)}x`,
                  (v) => onChangeSettings({ adsSensitivity: v })
                )}

                {renderToggle(
                  'Gyroscope Aim',
                  gyroSupported
                    ? 'Use device motion sensors when supported on Android/iOS.'
                    : 'Not supported on this browser or desktop device.',
                  settings.gyroscopeEnabled && gyroSupported,
                  () => {
                    if (!gyroSupported) return;
                    onChangeSettings({ gyroscopeEnabled: !settings.gyroscopeEnabled });
                  }
                )}
              </>
            )}

            {/* ==================== AUDIO ==================== */}
            {tab === 'audio' && (
              <>
                {renderToggle(
                  'Mute All Audio',
                  'Silence game audio and ambient horror drones.',
                  settings.muted,
                  () => onChangeSettings({ muted: !settings.muted })
                )}

                {renderSlider(
                  'Master Volume',
                  settings.masterVolume,
                  0,
                  1,
                  0.05,
                  (v) => `${Math.round(v * 100)}%`,
                  (v) => onChangeSettings({ masterVolume: v })
                )}

                {renderSlider(
                  'Music & Ambience',
                  settings.musicVolume,
                  0,
                  1,
                  0.05,
                  (v) => `${Math.round(v * 100)}%`,
                  (v) => onChangeSettings({ musicVolume: v })
                )}

                {renderSlider(
                  'Sound Effects (SFX)',
                  settings.sfxVolume,
                  0,
                  1,
                  0.05,
                  (v) => `${Math.round(v * 100)}%`,
                  (v) => onChangeSettings({ sfxVolume: v })
                )}

                {renderSlider(
                  'Ghost & Horror Audio',
                  settings.ghostVolume,
                  0,
                  1,
                  0.05,
                  (v) => `${Math.round(v * 100)}%`,
                  (v) => onChangeSettings({ ghostVolume: v })
                )}

                {renderSlider(
                  'Voice Chat Volume',
                  settings.voiceVolume,
                  0,
                  1,
                  0.05,
                  (v) => `${Math.round(v * 100)}%`,
                  (v) => onChangeSettings({ voiceVolume: v })
                )}

                {renderSlider(
                  'Microphone Level',
                  settings.micVolume,
                  0,
                  1,
                  0.05,
                  (v) => `${Math.round(v * 100)}%`,
                  (v) => onChangeSettings({ micVolume: v })
                )}
              </>
            )}

            {/* ==================== GAMEPLAY ==================== */}
            {tab === 'gameplay' && (
              <>
                <div>
                  <div className="text-xs font-medium text-[#cbd5e1]">Camera Perspective</div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {([
                      ['third-person', 'Third-Person'],
                      ['first-person', 'First-Person'],
                    ] as Array<[CameraMode, string]>).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onChangeSettings({ cameraMode: mode })}
                        className={`h-9 border text-xs font-semibold ${
                          settings.cameraMode === mode
                            ? 'border-[#d4a437]/65 bg-[#1a150b] text-[#f3cf70]'
                            : 'border-white/12 bg-[#0d1118] text-[#94a3b8] hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {renderToggle(
                  'Auto Pickup Loot',
                  'Automatically collect nearby ammo, medkits, and Ghost Cores.',
                  settings.autoPickup,
                  () => onChangeSettings({ autoPickup: !settings.autoPickup })
                )}

                {renderToggle(
                  'Aim Assistance',
                  'Subtle target magnetism for mobile touchscreen aiming.',
                  settings.aimAssist,
                  () => onChangeSettings({ aimAssist: !settings.aimAssist })
                )}

                {renderToggle(
                  'Quick Interact Button',
                  'Display contextual interact & revive triggers automatically.',
                  settings.quickInteract,
                  () => onChangeSettings({ quickInteract: !settings.quickInteract })
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
