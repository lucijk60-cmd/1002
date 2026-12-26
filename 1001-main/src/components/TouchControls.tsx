import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Backpack,
  Bomb,
  Crosshair,
  Eye,
  Flame,
  Flashlight,
  Hand,
  Heart,
  Map as MapIcon,
  RefreshCw,
  RotateCw,
  ShieldPlus,
  Zap,
} from 'lucide-react';
import {
  createDefaultHudLayout,
  type HudControlConfig,
  type HudLayoutProfile,
} from '../game/hudLayout';

interface TouchControlsProps {
  visible: boolean;
  canInteract: boolean;
  canRevive?: boolean;
  flashlightOn: boolean;
  crouching: boolean;
  ghostSenseReady: boolean;
  onMove: (x: number, y: number) => void;
  onSprintChange: (active: boolean) => void;
  onToggleCrouch: () => void;
  onJump: () => void;
  onInteract: () => void;
  onRevive?: () => void;
  onToggleFlashlight: () => void;
  onOpenInventory: () => void;
  onOpenMap?: () => void;
  onGhostSense: () => void;
  // Shooter mode extensions
  shooterMode?: boolean;
  touchScale?: number;
  hudLayout?: HudLayoutProfile;
  aiming?: boolean;
  skillReady?: boolean;
  grenades?: number;
  medkits?: number;
  onFireChange?: (firing: boolean) => void;
  onToggleAim?: () => void;
  onReload?: () => void;
  onSwitchWeapon?: () => void;
  onGrenade?: () => void;
  onHeal?: () => void;
  onSkill?: () => void;
  onLookDelta?: (dx: number, dy: number) => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  visible,
  canInteract,
  canRevive = false,
  flashlightOn,
  crouching,
  ghostSenseReady,
  onMove,
  onSprintChange,
  onToggleCrouch,
  onJump,
  onInteract,
  onRevive,
  onToggleFlashlight,
  onOpenInventory,
  onOpenMap,
  onGhostSense,
  shooterMode = false,
  touchScale = 1.0,
  hudLayout,
  aiming = false,
  skillReady = true,
  grenades = 0,
  medkits = 0,
  onFireChange,
  onToggleAim,
  onReload,
  onSwitchWeapon,
  onGrenade,
  onHeal,
  onSkill,
  onLookDelta,
}) => {
  const baseRef = useRef<HTMLDivElement>(null);
  const activePointer = useRef<number | null>(null);
  const firePtrRef = useRef<number | null>(null);
  const fireLastRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookPtrRef = useRef<number | null>(null);
  const lookLastRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprinting, setSprinting] = useState(false);
  const [firing, setFiring] = useState(false);
  const [leftFiring, setLeftFiring] = useState(false);

  const tapHaptic = (ms = 10) => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch {
      // Ignore on unsupported devices
    }
  };

  if (!visible) return null;

  const layout = hudLayout ?? createDefaultHudLayout();
  const controls = layout.controls;
  const globalScale = Math.max(0.8, Math.min(1.25, touchScale));
  const lookMult = Math.max(0.3, Math.min(2.0, layout.cameraAreaSensitivity ?? 1.0));

  const placeStyle = (cfg: HudControlConfig): React.CSSProperties => ({
    left: `${cfg.xPct}%`,
    top: `${cfg.yPct}%`,
    opacity: cfg.opacity,
    transform: `translate(-50%, -50%) scale(${cfg.scale * globalScale})`,
  });

  const isShown = (cfg: HudControlConfig) => {
    if (!cfg.visible && !cfg.lockedVisible) return false;
    if (cfg.mode === 'both') return true;
    return shooterMode ? cfg.mode === 'shooter' : cfg.mode === 'hospital';
  };

  const updateStick = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / maxR, -dy / maxR);
  };

  const resetStick = () => {
    activePointer.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none">
      {/* Right-half dedicated camera rotation touch area (Free Fire style) */}
      {onLookDelta && (
        <div
          aria-hidden="true"
          className="pointer-events-auto absolute top-0 right-0 bottom-0 left-[38%] touch-none"
          onPointerDown={(e) => {
            if (lookPtrRef.current !== null) return;
            lookPtrRef.current = e.pointerId;
            lookLastRef.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerMove={(e) => {
            if (lookPtrRef.current !== e.pointerId) return;
            const dx = (e.clientX - lookLastRef.current.x) * lookMult;
            const dy = (e.clientY - lookLastRef.current.y) * lookMult;
            lookLastRef.current = { x: e.clientX, y: e.clientY };
            onLookDelta(dx, dy);
          }}
          onPointerUp={(e) => {
            if (lookPtrRef.current === e.pointerId) lookPtrRef.current = null;
          }}
          onPointerCancel={() => {
            lookPtrRef.current = null;
          }}
        />
      )}

      {/* Virtual Movement Joystick */}
      {isShown(controls.joystick) && (
        <div
          ref={baseRef}
          style={placeStyle(controls.joystick)}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            activePointer.current = e.pointerId;
            updateStick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (activePointer.current !== e.pointerId) return;
            e.stopPropagation();
            updateStick(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (activePointer.current !== e.pointerId) return;
            e.stopPropagation();
            resetStick();
          }}
          onPointerCancel={resetStick}
          className="pointer-events-auto absolute flex h-24 w-24 items-center justify-center rounded-full border border-white/30 bg-black/48 touch-none sm:h-28 sm:w-28"
        >
          <div className="h-2 w-2 rounded-full bg-white/30" />
          <div
            className="absolute h-10 w-10 rounded-full border border-white/55 bg-white/24 sm:h-11 sm:w-11"
            style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          />
        </div>
      )}

      {/* Left Fire Trigger */}
      {isShown(controls.fireLeft) && (
        <button
          type="button"
          aria-label="Left Fire Weapon"
          style={placeStyle(controls.fireLeft)}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            setLeftFiring(true);
            tapHaptic(12);
            onFireChange?.(true);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            setLeftFiring(false);
            if (!firing) onFireChange?.(false);
          }}
          onPointerCancel={() => {
            setLeftFiring(false);
            if (!firing) onFireChange?.(false);
          }}
          className={`pointer-events-auto absolute flex h-12 w-12 items-center justify-center rounded-full border-2 touch-none ${
            leftFiring
              ? 'border-amber-200 bg-[#d93838]/95 text-white'
              : 'border-[#ef4444]/85 bg-[#6b1515]/82 text-[#ffe4e4]'
          }`}
        >
          <Flame className="h-5 w-5" />
        </button>
      )}

      {/* Primary Right Fire Button (supports Free Fire drag-to-aim while firing) */}
      {isShown(controls.fireRight) && (
        <button
          type="button"
          aria-label="Fire Weapon"
          style={placeStyle(controls.fireRight)}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            firePtrRef.current = e.pointerId;
            fireLastRef.current = { x: e.clientX, y: e.clientY };
            setFiring(true);
            tapHaptic(14);
            onFireChange?.(true);
          }}
          onPointerMove={(e) => {
            if (firePtrRef.current !== e.pointerId) return;
            e.stopPropagation();
            const dx = (e.clientX - fireLastRef.current.x) * lookMult;
            const dy = (e.clientY - fireLastRef.current.y) * lookMult;
            fireLastRef.current = { x: e.clientX, y: e.clientY };
            onLookDelta?.(dx, dy);
          }}
          onPointerUp={(e) => {
            if (firePtrRef.current !== e.pointerId) return;
            e.stopPropagation();
            firePtrRef.current = null;
            setFiring(false);
            if (!leftFiring) onFireChange?.(false);
          }}
          onPointerCancel={() => {
            firePtrRef.current = null;
            setFiring(false);
            if (!leftFiring) onFireChange?.(false);
          }}
          className={`pointer-events-auto absolute flex h-16 w-16 items-center justify-center rounded-full border-2 font-bold touch-none ${
            firing
              ? 'border-amber-200 bg-[#d93838]/95 text-white'
              : 'border-[#ef4444]/85 bg-[#6b1515]/82 text-[#ffe4e4]'
          }`}
        >
          <Flame className="h-7 w-7" />
        </button>
      )}

      {/* Aim / ADS */}
      {isShown(controls.aim) && (
        <button
          type="button"
          aria-label="Aim Down Sights"
          style={placeStyle(controls.aim)}
          onPointerDown={(e) => {
            e.stopPropagation();
            tapHaptic(8);
            onToggleAim?.();
          }}
          className={`pointer-events-auto absolute flex h-12 w-12 items-center justify-center rounded-full border transition-colors ${
            aiming
              ? 'border-amber-300 bg-amber-900/75 text-amber-100'
              : 'border-white/30 bg-black/58 text-white'
          }`}
        >
          <Crosshair className="h-5 w-5" />
        </button>
      )}

      {/* Reload */}
      {isShown(controls.reload) && (
        <button
          type="button"
          aria-label="Reload"
          style={placeStyle(controls.reload)}
          onPointerDown={(e) => {
            e.stopPropagation();
            tapHaptic(8);
            onReload?.();
          }}
          className="pointer-events-auto absolute flex h-11 w-11 items-center justify-center rounded-full border border-amber-300/55 bg-black/62 text-amber-200"
        >
          <RotateCw className="h-4 w-4" />
        </button>
      )}

      {/* Switch Weapon */}
      {isShown(controls.switchWeapon) && (
        <button
          type="button"
          aria-label="Switch Weapon"
          style={placeStyle(controls.switchWeapon)}
          onPointerDown={(e) => {
            e.stopPropagation();
            tapHaptic(8);
            onSwitchWeapon?.();
          }}
          className="pointer-events-auto absolute flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/62 text-white"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      )}

      {/* Skill / Ghost Sense */}
      {isShown(controls.skill) && (
        <button
          type="button"
          aria-label={shooterMode ? 'Character Skill' : 'Ghost Sense'}
          style={placeStyle(controls.skill)}
          onPointerDown={(e) => {
            e.stopPropagation();
            tapHaptic(10);
            if (shooterMode) onSkill?.();
            else onGhostSense();
          }}
          className={`pointer-events-auto absolute flex h-11 w-11 items-center justify-center rounded-full border ${
            (shooterMode ? skillReady : ghostSenseReady)
              ? 'border-cyan-400/75 bg-[#08242c]/88 text-cyan-200'
              : 'border-white/15 bg-black/48 text-white/35'
          }`}
        >
          {shooterMode ? <Zap className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      )}

      {/* Crouch */}
      {isShown(controls.crouch) && (
        <button
          type="button"
          aria-label="Crouch"
          style={placeStyle(controls.crouch)}
          onPointerDown={(e) => {
            e.stopPropagation();
            tapHaptic(8);
            onToggleCrouch();
          }}
          className={`pointer-events-auto absolute flex h-11 w-11 items-center justify-center rounded-full border ${
            crouching
              ? 'border-[#47c1d6] bg-[#102930]/90 text-[#91eaf6]'
              : 'border-white/25 bg-black/58 text-white/90'
          }`}
        >
          <ArrowDown className="h-4 w-4" />
        </button>
      )}

      {/* Jump */}
      {isShown(controls.jump) && (
        <button
          type="button"
          aria-label="Jump"
          style={placeStyle(controls.jump)}
          onPointerDown={(e) => {
            e.stopPropagation();
            tapHaptic(8);
            onJump();
          }}
          className="pointer-events-auto absolute flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/58 text-white/90 active:bg-white/20"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}

      {/* Sprint */}
      {isShown(controls.sprint) && (
        <button
          type="button"
          aria-label="Sprint"
          style={placeStyle(controls.sprint)}
          onPointerDown={(e) => {
            e.stopPropagation();
            setSprinting(true);
            tapHaptic(8);
            onSprintChange(true);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            setSprinting(false);
            onSprintChange(false);
          }}
          onPointerCancel={() => {
            setSprinting(false);
            onSprintChange(false);
          }}
          className={`pointer-events-auto absolute flex h-11 w-11 items-center justify-center rounded-full border ${
            sprinting
              ? 'border-[#c23030] bg-[#5c1616]/92 text-white'
              : 'border-white/25 bg-black/58 text-white/90'
          }`}
        >
          <Zap className="h-4 w-4" />
        </button>
      )}

      {/* Medkit */}
      {isShown(controls.medkit) && (
        <button
          type="button"
          aria-label="Heal with Medkit"
          style={placeStyle(controls.medkit)}
          onPointerDown={(e) => {
            e.stopPropagation();
            tapHaptic(10);
            onHeal?.();
          }}
          className="pointer-events-auto absolute flex h-11 w-11 flex-col items-center justify-center rounded-full border border-emerald-400/60 bg-[#082118]/88 text-emerald-200"
        >
          <Heart className="h-4 w-4" />
          <span className="font-mono-num text-[9px] leading-none">{medkits}</span>
        </button>
      )}

      {/* Grenade */}
      {isShown(controls.grenade) && (
        <button
          type="button"
          aria-label="Throw Grenade"
          style={placeStyle(controls.grenade)}
          onPointerDown={(e) => {
            e.stopPropagation();
            tapHaptic(10);
            onGrenade?.();
          }}
          className="pointer-events-auto absolute flex h-11 w-11 flex-col items-center justify-center rounded-full border border-amber-400/60 bg-[#231908]/88 text-amber-200"
        >
          <Bomb className="h-4 w-4" />
          <span className="font-mono-num text-[9px] leading-none">{grenades}</span>
        </button>
      )}

      {/* Interact */}
      {isShown(controls.interact) && (canInteract || !shooterMode) && (
        <button
          type="button"
          aria-label="Interact"
          style={placeStyle(controls.interact)}
          onPointerDown={(e) => {
            e.stopPropagation();
            tapHaptic(10);
            onInteract();
          }}
          className={`pointer-events-auto absolute flex h-12 w-12 items-center justify-center rounded-full border ${
            canInteract
              ? 'border-emerald-300/85 bg-emerald-950/90 text-emerald-200'
              : 'border-white/20 bg-black/50 text-white/45'
          }`}
        >
          <Hand className="h-5 w-5" />
        </button>
      )}

      {/* Revive Teammate */}
      {isShown(controls.revive) && canRevive && (
        <button
          type="button"
          aria-label="Revive Teammate"
          style={placeStyle(controls.revive)}
          onPointerDown={(e) => {
            e.stopPropagation();
            tapHaptic(14);
            if (onRevive) onRevive();
            else onInteract();
          }}
          className="pointer-events-auto absolute flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#d4a437] bg-[#241c09]/92 text-[#f3cf70]"
        >
          <ShieldPlus className="h-5 w-5" />
        </button>
      )}

      {/* Flashlight (Hospital mode) */}
      {isShown(controls.flashlight) && (
        <button
          type="button"
          aria-label="Flashlight"
          style={placeStyle(controls.flashlight)}
          onPointerDown={(e) => {
            e.stopPropagation();
            tapHaptic(8);
            onToggleFlashlight();
          }}
          className={`pointer-events-auto absolute flex h-11 w-11 items-center justify-center rounded-full border ${
            flashlightOn
              ? 'border-amber-300/75 bg-amber-900/60 text-amber-100'
              : 'border-white/25 bg-black/58 text-white/70'
          }`}
        >
          <Flashlight className="h-4 w-4" />
        </button>
      )}

      {/* Backpack / Inventory */}
      {isShown(controls.backpack) && (
        <button
          type="button"
          aria-label="Backpack"
          style={placeStyle(controls.backpack)}
          onPointerDown={(e) => {
            e.stopPropagation();
            tapHaptic(8);
            onOpenInventory();
          }}
          className="pointer-events-auto absolute flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/58 text-[#eceef2]"
        >
          <Backpack className="h-4 w-4" />
        </button>
      )}

      {/* Map */}
      {isShown(controls.map) && onOpenMap && (
        <button
          type="button"
          aria-label="Map"
          style={placeStyle(controls.map)}
          onPointerDown={(e) => {
            e.stopPropagation();
            tapHaptic(8);
            onOpenMap();
          }}
          className="pointer-events-auto absolute flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/58 text-[#eceef2]"
        >
          <MapIcon className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};
