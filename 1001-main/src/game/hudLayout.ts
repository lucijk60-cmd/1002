export type HudControlId =
  | 'joystick'
  | 'fireRight'
  | 'fireLeft'
  | 'aim'
  | 'jump'
  | 'crouch'
  | 'sprint'
  | 'reload'
  | 'switchWeapon'
  | 'interact'
  | 'medkit'
  | 'grenade'
  | 'skill'
  | 'flashlight'
  | 'backpack'
  | 'map'
  | 'revive';

export type HudLayoutSlotId = 'default' | 'custom1' | 'custom2' | 'custom3';

export interface HudControlConfig {
  id: HudControlId;
  label: string;
  /** Normalized horizontal center position (0..100% of screen width). */
  xPct: number;
  /** Normalized vertical center position (0..100% of screen height). */
  yPct: number;
  /** Scale multiplier (0.6..1.6). */
  scale: number;
  /** Opacity multiplier (0.2..1.0). */
  opacity: number;
  /** Whether the button is visible (joystick/fireRight stay always visible). */
  visible: boolean;
  /** Which mode shows this button. */
  mode: 'both' | 'shooter' | 'hospital';
  /** Essential controls cannot be hidden. */
  lockedVisible?: boolean;
}

export interface HudLayoutProfile {
  id: HudLayoutSlotId;
  name: string;
  controls: Record<HudControlId, HudControlConfig>;
  cameraAreaSensitivity: number; // 0.3..2.0
}

export const HUD_SAFE_MIN_X = 5;
export const HUD_SAFE_MAX_X = 95;
export const HUD_SAFE_MIN_Y = 10;
export const HUD_SAFE_MAX_Y = 90;

export const HUD_LAYOUT_SLOTS: Array<{ id: HudLayoutSlotId; name: string }> = [
  { id: 'default', name: 'Default' },
  { id: 'custom1', name: 'Custom 1' },
  { id: 'custom2', name: 'Custom 2' },
  { id: 'custom3', name: 'Custom 3' },
];

export const HUD_CONTROL_ORDER: HudControlId[] = [
  'joystick',
  'fireRight',
  'fireLeft',
  'aim',
  'jump',
  'crouch',
  'sprint',
  'reload',
  'switchWeapon',
  'interact',
  'revive',
  'medkit',
  'grenade',
  'skill',
  'flashlight',
  'backpack',
  'map',
];

export function createDefaultHudControls(): Record<HudControlId, HudControlConfig> {
  return {
    joystick: { id: 'joystick', label: 'Joystick', xPct: 12, yPct: 76, scale: 1.0, opacity: 0.85, visible: true, mode: 'both', lockedVisible: true },
    fireLeft: { id: 'fireLeft', label: 'Fire (L)', xPct: 12, yPct: 48, scale: 0.95, opacity: 0.85, visible: true, mode: 'shooter' },
    medkit: { id: 'medkit', label: 'Medkit', xPct: 22, yPct: 62, scale: 0.9, opacity: 0.85, visible: true, mode: 'shooter' },
    grenade: { id: 'grenade', label: 'Grenade', xPct: 22, yPct: 78, scale: 0.9, opacity: 0.85, visible: true, mode: 'shooter' },
    backpack: { id: 'backpack', label: 'Backpack', xPct: 90, yPct: 22, scale: 0.88, opacity: 0.82, visible: true, mode: 'both' },
    map: { id: 'map', label: 'Map', xPct: 80, yPct: 18, scale: 0.85, opacity: 0.82, visible: true, mode: 'both' },
    flashlight: { id: 'flashlight', label: 'Torch', xPct: 76, yPct: 50, scale: 0.95, opacity: 0.85, visible: true, mode: 'hospital' },
    skill: { id: 'skill', label: 'Skill', xPct: 73, yPct: 46, scale: 0.92, opacity: 0.85, visible: true, mode: 'both' },
    switchWeapon: { id: 'switchWeapon', label: 'Switch', xPct: 82, yPct: 40, scale: 0.9, opacity: 0.85, visible: true, mode: 'shooter' },
    reload: { id: 'reload', label: 'Reload', xPct: 91, yPct: 44, scale: 0.95, opacity: 0.88, visible: true, mode: 'shooter' },
    interact: { id: 'interact', label: 'Interact', xPct: 71, yPct: 62, scale: 1.0, opacity: 0.9, visible: true, mode: 'both' },
    revive: { id: 'revive', label: 'Revive', xPct: 62, yPct: 62, scale: 1.0, opacity: 0.92, visible: true, mode: 'shooter' },
    aim: { id: 'aim', label: 'Aim / ADS', xPct: 78, yPct: 66, scale: 1.0, opacity: 0.88, visible: true, mode: 'shooter' },
    fireRight: { id: 'fireRight', label: 'Fire (R)', xPct: 89, yPct: 66, scale: 1.15, opacity: 0.92, visible: true, mode: 'shooter', lockedVisible: true },
    crouch: { id: 'crouch', label: 'Crouch', xPct: 72, yPct: 82, scale: 0.95, opacity: 0.85, visible: true, mode: 'both' },
    jump: { id: 'jump', label: 'Jump', xPct: 81, yPct: 83, scale: 0.95, opacity: 0.85, visible: true, mode: 'both' },
    sprint: { id: 'sprint', label: 'Sprint', xPct: 91, yPct: 84, scale: 0.95, opacity: 0.85, visible: true, mode: 'both' },
  };
}

export function createDefaultHudLayout(
  id: HudLayoutSlotId = 'default',
  name = 'Default'
): HudLayoutProfile {
  return {
    id,
    name,
    controls: createDefaultHudControls(),
    cameraAreaSensitivity: 1.0,
  };
}

export function createAllDefaultHudLayouts(): Record<HudLayoutSlotId, HudLayoutProfile> {
  return {
    default: createDefaultHudLayout('default', 'Default'),
    custom1: createDefaultHudLayout('custom1', 'Custom 1'),
    custom2: createDefaultHudLayout('custom2', 'Custom 2'),
    custom3: createDefaultHudLayout('custom3', 'Custom 3'),
  };
}

export function clampControlConfig(cfg: HudControlConfig): HudControlConfig {
  const clampNum = (v: unknown, fallback: number, min: number, max: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;
  return {
    ...cfg,
    xPct: clampNum(cfg.xPct, 50, HUD_SAFE_MIN_X, HUD_SAFE_MAX_X),
    yPct: clampNum(cfg.yPct, 50, HUD_SAFE_MIN_Y, HUD_SAFE_MAX_Y),
    scale: clampNum(cfg.scale, 1.0, 0.6, 1.6),
    opacity: clampNum(cfg.opacity, 0.85, 0.2, 1.0),
    visible: cfg.lockedVisible ? true : Boolean(cfg.visible),
  };
}

export function sanitizeHudLayouts(raw: unknown): Record<HudLayoutSlotId, HudLayoutProfile> {
  const defaults = createAllDefaultHudLayouts();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, Partial<HudLayoutProfile> | undefined>;

  for (const slot of HUD_LAYOUT_SLOTS) {
    const incoming = obj[slot.id];
    if (!incoming || typeof incoming !== 'object') continue;
    const mergedControls = createDefaultHudControls();
    if (incoming.controls && typeof incoming.controls === 'object') {
      for (const cid of HUD_CONTROL_ORDER) {
        const rawCtrl = incoming.controls[cid];
        if (rawCtrl && typeof rawCtrl === 'object') {
          mergedControls[cid] = clampControlConfig({
            ...mergedControls[cid],
            ...rawCtrl,
            id: cid,
            label: mergedControls[cid].label,
            mode: mergedControls[cid].mode,
            lockedVisible: mergedControls[cid].lockedVisible,
          });
        }
      }
    }
    const camSens =
      typeof incoming.cameraAreaSensitivity === 'number' &&
      Number.isFinite(incoming.cameraAreaSensitivity)
        ? Math.max(0.3, Math.min(2.0, incoming.cameraAreaSensitivity))
        : 1.0;

    defaults[slot.id] = {
      id: slot.id,
      name: slot.name,
      controls: mergedControls,
      cameraAreaSensitivity: camSens,
    };
  }
  return defaults;
}
