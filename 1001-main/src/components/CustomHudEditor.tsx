import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Backpack,
  Bomb,
  Check,
  Crosshair,
  Eye,
  EyeOff,
  Flame,
  Flashlight,
  Hand,
  Heart,
  Map as MapIcon,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Save,
  ShieldPlus,
  X,
  Zap,
} from 'lucide-react';
import {
  clampControlConfig,
  createDefaultHudLayout,
  HUD_CONTROL_ORDER,
  HUD_LAYOUT_SLOTS,
  HUD_SAFE_MAX_X,
  HUD_SAFE_MAX_Y,
  HUD_SAFE_MIN_X,
  HUD_SAFE_MIN_Y,
  type HudControlConfig,
  type HudControlId,
  type HudLayoutProfile,
  type HudLayoutSlotId,
} from '../game/hudLayout';

interface CustomHudEditorProps {
  layouts: Record<HudLayoutSlotId, HudLayoutProfile>;
  activeSlotId: HudLayoutSlotId;
  onSaveAndApply: (slotId: HudLayoutSlotId, layout: HudLayoutProfile) => void;
  onCancel: () => void;
}

function renderControlIcon(id: HudControlId) {
  switch (id) {
    case 'fireRight':
    case 'fireLeft':
      return <Flame className="h-5 w-5" />;
    case 'aim':
      return <Crosshair className="h-4 w-4" />;
    case 'jump':
      return <ArrowUp className="h-4 w-4" />;
    case 'crouch':
      return <ArrowDown className="h-4 w-4" />;
    case 'sprint':
    case 'skill':
      return <Zap className="h-4 w-4" />;
    case 'reload':
      return <RotateCw className="h-4 w-4" />;
    case 'switchWeapon':
      return <RefreshCw className="h-4 w-4" />;
    case 'interact':
      return <Hand className="h-4 w-4" />;
    case 'revive':
      return <ShieldPlus className="h-4 w-4" />;
    case 'medkit':
      return <Heart className="h-4 w-4" />;
    case 'grenade':
      return <Bomb className="h-4 w-4" />;
    case 'flashlight':
      return <Flashlight className="h-4 w-4" />;
    case 'backpack':
      return <Backpack className="h-4 w-4" />;
    case 'map':
      return <MapIcon className="h-4 w-4" />;
    case 'joystick':
      return <span className="h-8 w-8 rounded-full border border-white/60 bg-white/25" />;
  }
}

export const CustomHudEditor: React.FC<CustomHudEditorProps> = ({
  layouts,
  activeSlotId,
  onSaveAndApply,
  onCancel,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const dragPtrRef = useRef<{ id: HudControlId; pointerId: number } | null>(null);

  const [slotId, setSlotId] = useState<HudLayoutSlotId>(activeSlotId);
  const [draft, setDraft] = useState<HudLayoutProfile>(() =>
    JSON.parse(JSON.stringify(layouts[activeSlotId] ?? createDefaultHudLayout(activeSlotId)))
  );
  const [selectedId, setSelectedId] = useState<HudControlId>('fireRight');
  const [previewMode, setPreviewMode] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const flashToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 1500);
  };

  const switchSlot = (nextSlot: HudLayoutSlotId) => {
    setSlotId(nextSlot);
    const source = layouts[nextSlot] ?? createDefaultHudLayout(nextSlot);
    setDraft(JSON.parse(JSON.stringify(source)));
    flashToast(`Loaded ${source.name}`);
  };

  const updateSelected = (patch: Partial<HudControlConfig>) => {
    setDraft((prev) => ({
      ...prev,
      controls: {
        ...prev.controls,
        [selectedId]: clampControlConfig({
          ...prev.controls[selectedId],
          ...patch,
        }),
      },
    }));
  };

  const handleReset = () => {
    const slotMeta = HUD_LAYOUT_SLOTS.find((s) => s.id === slotId);
    setDraft(createDefaultHudLayout(slotId, slotMeta?.name ?? 'Default'));
    flashToast('Reset to Default positions');
  };

  const handleSaveOnly = () => {
    onSaveAndApply(slotId, draft);
    flashToast(`Saved ${draft.name}`);
  };

  const handleApplyAndClose = () => {
    onSaveAndApply(slotId, draft);
    onCancel();
  };

  const selected = draft.controls[selectedId];

  const handlePointerMoveStage = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragPtrRef.current;
    if (!drag || drag.pointerId !== e.pointerId || previewMode) return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;

    const xPct = Math.max(HUD_SAFE_MIN_X, Math.min(HUD_SAFE_MAX_X, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(HUD_SAFE_MIN_Y, Math.min(HUD_SAFE_MAX_Y, ((e.clientY - rect.top) / rect.height) * 100));

    setDraft((prev) => ({
      ...prev,
      controls: {
        ...prev.controls,
        [drag.id]: clampControlConfig({
          ...prev.controls[drag.id],
          xPct,
          yPct,
        }),
      },
    }));
  };

  const endDrag = () => {
    dragPtrRef.current = null;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Custom HUD Editor"
      className="fixed inset-0 z-50 select-none overflow-hidden bg-[#05070a]/90"
    >
      {/* Interactive Drag Canvas */}
      <div
        ref={stageRef}
        onPointerMove={handlePointerMoveStage}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className="relative h-full w-full touch-none"
      >
        {/* Safe-zone guide border so buttons never clip display cutouts */}
        {!previewMode && (
          <div
            style={{
              left: `${HUD_SAFE_MIN_X}%`,
              top: `${HUD_SAFE_MIN_Y}%`,
              right: `${100 - HUD_SAFE_MAX_X}%`,
              bottom: `${100 - HUD_SAFE_MAX_Y}%`,
            }}
            className="pointer-events-none absolute border border-dashed border-[#d4a437]/25"
          />
        )}

        {/* Right camera-look area hint */}
        {!previewMode && (
          <div className="pointer-events-none absolute top-14 right-[5%] bottom-[12%] left-[38%] flex items-start justify-end border border-dashed border-white/10 p-2 text-[10px] uppercase tracking-widest text-white/30">
            Camera Look Area
          </div>
        )}

        {/* Draggable Controls */}
        {HUD_CONTROL_ORDER.map((cid) => {
          const cfg = draft.controls[cid];
          const isSelected = cid === selectedId;
          const isJoystick = cid === 'joystick';
          const isFire = cid === 'fireRight';
          if (previewMode && !cfg.visible && !cfg.lockedVisible) return null;

          return (
            <button
              key={cid}
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                setSelectedId(cid);
                if (!previewMode) {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  dragPtrRef.current = { id: cid, pointerId: e.pointerId };
                }
              }}
              style={{
                left: `${cfg.xPct}%`,
                top: `${cfg.yPct}%`,
                opacity: cfg.visible || cfg.lockedVisible ? cfg.opacity : 0.2,
                transform: `translate(-50%, -50%) scale(${cfg.scale})`,
              }}
              className={`absolute flex flex-col items-center justify-center rounded-full border-2 touch-none transition-colors ${
                isJoystick ? 'h-24 w-24' : isFire ? 'h-16 w-16' : 'h-11 w-11'
              } ${
                isSelected && !previewMode
                  ? 'border-[#d4a437] bg-[#241b0b]/92 text-[#f3cf70]'
                  : isFire || cid === 'fireLeft'
                    ? 'border-[#ef4444]/85 bg-[#6b1515]/80 text-[#ffe4e4]'
                    : 'border-white/35 bg-[#0d1118]/85 text-white'
              }`}
            >
              {renderControlIcon(cid)}
              {!previewMode && (
                <span className="pointer-events-none absolute -bottom-4 whitespace-nowrap bg-[#07090d]/90 px-1 text-[9px] font-medium text-[#cbd5e1]">
                  {cfg.label}
                </span>
              )}
            </button>
          );
        })}

        {/* Floating Toast */}
        {toast && (
          <div className="pointer-events-none fixed top-14 left-1/2 z-20 -translate-x-1/2 border border-emerald-400/50 bg-[#0b2119] px-3 py-1 text-xs font-medium text-emerald-200">
            {toast}
          </div>
        )}

        {/* Top Control Bar */}
        <div className="pointer-events-auto fixed top-2 left-1/2 z-30 flex -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 border border-white/15 bg-[#07090d]/95 px-2.5 py-1.5">
          {HUD_LAYOUT_SLOTS.map((slot) => (
            <button
              key={slot.id}
              type="button"
              onClick={() => switchSlot(slot.id)}
              className={`h-8 border px-2.5 text-[11px] font-semibold transition-colors ${
                slotId === slot.id
                  ? 'border-[#d4a437] bg-[#1e170a] text-[#f3cf70]'
                  : 'border-white/15 bg-[#0f131a] text-[#cbd5e1] hover:text-white'
              }`}
            >
              {slot.name}
            </button>
          ))}
          <span className="mx-1 h-5 w-px bg-white/15" />
          <button
            type="button"
            onClick={() => setPreviewMode((v) => !v)}
            className={`flex h-8 items-center gap-1 border px-2.5 text-[11px] font-medium ${
              previewMode
                ? 'border-emerald-400 bg-[#0b2119] text-emerald-200'
                : 'border-white/15 bg-[#0f131a] text-[#cbd5e1]'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            {previewMode ? 'Exit Preview' : 'Preview'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="flex h-8 items-center gap-1 border border-white/15 bg-[#0f131a] px-2.5 text-[11px] font-medium text-[#cbd5e1] hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={handleSaveOnly}
            className="flex h-8 items-center gap-1 border border-[#d4a437]/50 bg-[#1a1409] px-2.5 text-[11px] font-semibold text-[#f3cf70]"
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="flex h-8 items-center gap-1 border border-white/20 bg-[#12161d] px-2.5 text-[11px] font-medium text-[#cbd5e1]"
          >
            <X className="h-3.5 w-3.5" />
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApplyAndClose}
            className="flex h-8 items-center gap-1 bg-[#b52828] px-3 text-[11px] font-bold uppercase tracking-wide text-white hover:bg-[#992020]"
          >
            <Check className="h-3.5 w-3.5" />
            Apply
          </button>
        </div>

        {/* Selected Control Inspector Panel (Bottom Center) */}
        {!previewMode && (
          <div className="pointer-events-auto fixed bottom-2 left-1/2 z-30 flex w-[94vw] max-w-2xl -translate-x-1/2 flex-wrap items-center justify-between gap-3 border border-[#d4a437]/35 bg-[#07090d]/96 px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2">
              <span className="border border-[#d4a437]/50 bg-[#1b150a] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#f3cf70]">
                {selected.label}
              </span>
              <span className="font-mono-num text-[10px] text-[#94a3b8]">
                X:{Math.round(selected.xPct)}% Y:{Math.round(selected.yPct)}%
              </span>
              {!selected.lockedVisible && (
                <button
                  type="button"
                  onClick={() => updateSelected({ visible: !selected.visible })}
                  className={`flex h-7 items-center gap-1 border px-2 text-[10px] font-medium ${
                    selected.visible
                      ? 'border-emerald-400/50 bg-[#0b2119] text-emerald-200'
                      : 'border-white/15 bg-[#12161e] text-[#94a3b8]'
                  }`}
                >
                  {selected.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                  {selected.visible ? 'Visible' : 'Hidden'}
                </button>
              )}
            </div>

            <div className="flex flex-1 flex-wrap items-center justify-end gap-4">
              <label className="flex items-center gap-2">
                <span className="text-[10px] uppercase text-[#94a3b8]">Size</span>
                <input
                  type="range"
                  min={0.6}
                  max={1.6}
                  step={0.05}
                  value={selected.scale}
                  onChange={(e) => updateSelected({ scale: parseFloat(e.target.value) })}
                  className="w-24 accent-[#d4a437]"
                />
                <span className="w-9 font-mono-num text-[10px] text-white">
                  {Math.round(selected.scale * 100)}%
                </span>
              </label>

              <label className="flex items-center gap-2">
                <span className="text-[10px] uppercase text-[#94a3b8]">Opacity</span>
                <input
                  type="range"
                  min={0.2}
                  max={1.0}
                  step={0.05}
                  value={selected.opacity}
                  onChange={(e) => updateSelected({ opacity: parseFloat(e.target.value) })}
                  className="w-24 accent-[#b52828]"
                />
                <span className="w-9 font-mono-num text-[10px] text-white">
                  {Math.round(selected.opacity * 100)}%
                </span>
              </label>

              <label className="flex items-center gap-2">
                <span className="text-[10px] uppercase text-[#94a3b8]">Look Sens</span>
                <input
                  type="range"
                  min={0.3}
                  max={2.0}
                  step={0.05}
                  value={draft.cameraAreaSensitivity}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      cameraAreaSensitivity: parseFloat(e.target.value),
                    }))
                  }
                  className="w-20 accent-[#cbd5e1]"
                />
                <span className="w-8 font-mono-num text-[10px] text-white">
                  {draft.cameraAreaSensitivity.toFixed(1)}x
                </span>
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
