import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { HorrorAudioEngine } from './audio';
import {
  BD_DISTRICTS,
  getBangladeshTerrainHeight,
  getBridgeDeckHeightAt,
  resolveBridgeRails,
  getWalkableHeightAt,
} from './bangladeshGeo';
import {
  buildBattleRoyaleWorld,
  getDistrictAt,
  type BrLootSpawnDef,
  type BrWorld,
} from './battleRoyaleMap';
import { CHARACTER_MAP } from './characters';
import { GAME_MODES, getEvolutionTier } from './constants';
import {
  applyCharacterOutfit,
  applyHumanoidEvolution,
  buildHumanoidRig,
  DEFAULT_OUTFIT,
  updateHumanoidAnimation,
  type HumanoidRig,
} from './humanoidRig';
import { buildBangladeshLobby, type BangladeshLobbyRig, type LobbySlotStatus } from './lobbyScene';
import {
  buildAirdropMesh,
  buildDiamondMesh,
  buildEnemyRig,
  buildGhostCoreMesh,
  buildLootMesh,
  type EnemyRig,
} from './models';
import { createHospitalMaterials, type HospitalMaterials } from './textures';
import type {
  BrHudSnapshot,
  CameraMode,
  CharacterOutfit,
  EnemyTypeId,
  EquippedWeaponState,
  GameModeId,
  GameScreen,
  GameSettings,
  GraphicsQuality,
  KillFeedItem,
  SaveData,
  SquadMemberDTO,
} from './types';
import { createWaterSkySystem, type WaterSkyRig } from './waterAndSky';
import { buildDetailedWeaponMesh } from './weaponModels';
import {
  getEffectiveAntiGhostMult,
  getEffectiveMagSize,
  getEffectiveRecoil,
  getEffectiveSpread,
  RARITY_COLORS,
  WEAPON_CATALOG,
} from './weapons';

interface BrCallbacks {
  onHudUpdate: (snap: BrHudSnapshot) => void;
  onMatchEnded: (stats: {
    matchId: string;
    mode: GameModeId;
    placement: number;
    totalPlayers: number;
    victory: boolean;
    playerKills: number;
    monsterKills: number;
    damageDealt: number;
    survivalSeconds: number;
    headshots: number;
    revives: number;
    diamondCarried: boolean;
    diamondValue: number;
    ghostCoresEarned: number;
    xpEarned: number;
    causeOfDeath?: string;
    isOfflineBots: boolean;
  }) => void;
  onPauseRequested: () => void;
  onToggleModal: (panel: 'map' | 'inventory' | 'weapons') => void;
  onCameraModeChange: (mode: CameraMode) => void;
  onLobbySlotsProjected?: (
    slots: Array<{ slotIndex: number; xPct: number; yHeadPct: number; yFeetPct: number; visible: boolean }>
  ) => void;
  onLoadProgress?: (pct: number, label: string) => void;
}

interface BotSurvivor {
  id: string;
  name: string;
  teamId: number; // 0 = player team
  isTeammate: boolean;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  armor: number;
  alive: boolean;
  downed: boolean;
  downedTimer: number;
  weaponId: string;
  fireCd: number;
  rig: HumanoidRig;
  targetX: number;
  targetZ: number;
  retargetTimer: number;
  kills: number;
  movingSpeed: number;
}

interface MonsterEntity {
  id: string;
  type: EnemyTypeId;
  name: string;
  hp: number;
  maxHp: number;
  armor: number;
  damage: number;
  speed: number;
  ghostWeakness: number;
  isBoss: boolean;
  x: number;
  z: number;
  yaw: number;
  patrol: Array<[number, number]>;
  patrolIdx: number;
  attackCd: number;
  walkPhase: number;
  hitFlash: number;
  stunTimer: number;
  alive: boolean;
  rig: EnemyRig;
}

interface ActiveLootItem {
  def: BrLootSpawnDef;
  mesh: THREE.Group;
  collected: boolean;
}

interface TracerEffect {
  line: THREE.Line;
  ttl: number;
  maxTtl: number;
}

interface BurstEffect {
  mesh: THREE.Mesh;
  ttl: number;
  maxTtl: number;
  maxScale: number;
}

interface GrenadeProj {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuse: number;
}

interface AirdropEntity {
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  landed: boolean;
  opened: boolean;
}

const BOT_CALLSIGNS = [
  'Kestrel-04', 'Ash_Hunter', 'NightOwl', 'Valkyr_9', 'Crowline', 'BlightFixer', 'Wardens_Eye',
  'Sable07', 'GraveStep', 'Cipher_V', 'HexBreaker', 'RiftWalker', 'Marrow_12', 'ColdPulse',
  'StJude_X', 'SilentSalt', 'PaleSpecter', 'IronLoom', 'Echo_44', 'RedExit', 'DreadScout',
  'BoneYard', 'GhostLine', 'Cinder_2', 'CryoVoss', 'ZeroMercy', 'BlackPine', 'GaleForce',
  'Phantom_K', 'SignalLost', 'Ward_88', 'HollowMan', 'RustKing', 'DeadEnd', 'MorgueTech',
  'Vesper_1', 'NoReturn', 'FlareDrop', 'LastTorch', 'DustDevil', 'FogRunner', 'Rook_19',
  'BunkerDog', 'AshenOne', 'StaticEye', 'Pulse_03', 'ShroudX', 'GrimBolt', 'FinalRing',
];

const MONSTER_STATS: Record<
  EnemyTypeId,
  { name: string; hp: number; armor: number; damage: number; speed: number; weakness: number; isBoss: boolean }
> = {
  shadow_stalker: { name: 'Shadow Stalker', hp: 135, armor: 0, damage: 18, speed: 4.5, weakness: 1.4, isBoss: false },
  cursed_nurse: { name: 'Cursed Nurse', hp: 115, armor: 10, damage: 15, speed: 3.7, weakness: 1.25, isBoss: false },
  faceless_patient: { name: 'Faceless Patient', hp: 105, armor: 0, damage: 14, speed: 4.1, weakness: 1.2, isBoss: false },
  crawling_creature: { name: 'Crawling Creature', hp: 95, armor: 0, damage: 16, speed: 5.0, weakness: 1.3, isBoss: false },
  the_watcher: { name: 'The Watcher', hp: 220, armor: 35, damage: 14, speed: 1.6, weakness: 1.5, isBoss: false },
  invisible_entity: { name: 'Invisible Entity', hp: 145, armor: 0, damage: 20, speed: 4.4, weakness: 1.5, isBoss: false },
  mutated_experiment: { name: 'Mutated Experiment', hp: 380, armor: 80, damage: 24, speed: 3.1, weakness: 1.15, isBoss: true },
  ancient_demon: { name: 'Ancient Demon', hp: 950, armor: 140, damage: 32, speed: 3.3, weakness: 1.35, isBoss: true },
};

const ZONE_PHASES = [
  { radius: 155, wait: 32, shrink: 26, dmg: 2 },
  { radius: 105, wait: 26, shrink: 24, dmg: 4 },
  { radius: 62, wait: 22, shrink: 20, dmg: 7 },
  { radius: 28, wait: 18, shrink: 18, dmg: 12 },
  { radius: 8, wait: 14, shrink: 16, dmg: 18 },
];

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function disposeObjectTree(root: THREE.Object3D, shared?: Set<THREE.Material>): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  root.traverse((obj) => {
    const m = obj as THREE.Mesh & { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
    if (m.geometry) geos.add(m.geometry);
    if (Array.isArray(m.material)) {
      m.material.forEach((mat) => mat && !shared?.has(mat) && mats.add(mat));
    } else if (m.material && !shared?.has(m.material)) {
      mats.add(m.material);
    }
  });
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
}

export class BattleRoyaleEngine {
  private container: HTMLElement;
  private callbacks: BrCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private mats: HospitalMaterials;
  private sharedMaterials = new Set<THREE.Material>();
  private world: BrWorld;
  private lobby: BangladeshLobbyRig;
  private waterSky: WaterSkyRig;
  private audio = new HorrorAudioEngine();
  private clock = new THREE.Clock();

  private playerRig: HumanoidRig;
  private weaponMesh: THREE.Group | null = null;
  private muzzleFlashMesh: THREE.Mesh;
  private muzzleLight: THREE.PointLight;
  private muzzleTimer = 0;

  private zoneMesh: THREE.Mesh;
  private hemiLight: THREE.HemisphereLight;
  private sunKey: THREE.DirectionalLight;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private remotePlayers = new Map<
    string,
    {
      rig: HumanoidRig;
      x: number;
      y: number;
      z: number;
      yaw: number;
      targetX: number;
      targetY: number;
      targetZ: number;
      targetYaw: number;
      hp: number;
      alive: boolean;
      speed: number;
    }
  >();

  private frameId = 0;
  private disposed = false;
  private hiddenPaused = false;
  private screen: GameScreen = 'menu';
  private saveSnapshot: SaveData;
  private settings: GameSettings;
  private hudTimer = 0;
  private lastFrameRenderMs = 0;
  private squadLobbyMembers: SquadMemberDTO[] = [];
  private squadLobbyLocalId: string | null = null;
  private squadLobbyRigs = new Map<string, { rig: HumanoidRig; characterId: string; slotIndex: number; ready: boolean }>();
  private lobbyProjTimer = 0;
  private lobbyProjVec = new THREE.Vector3();
  private lobbyOrbit = 0.0;
  private lobbyAutoSpin = true;
  private lobbyDragPtr: number | null = null;
  private lightningBoost = 0;
  private lightningCd = 7;
  private swimming = false;
  private healingAnimTimer = 0;

  // Match state
  private matchId = '';
  private mode: GameModeId = 'br_solo';
  private matchEnded = false;
  private matchElapsed = 0;
  private totalPlayers = 50;
  private kills = 0;
  private monsterKills = 0;
  private headshots = 0;
  private revives = 0;
  private damageDealt = 0;
  private ghostCoresEarned = 0;
  private xpEarned = 0;
  private diamondCarried = false;
  private diamondValue = 420;
  private waveNumber = 1;
  private waveTimer = 0;

  // Player state
  private px = 0;
  private py = 0;
  private pz = 34;
  private pvy = 0;
  private grounded = true;
  private pyaw = 0;
  private camYaw = 0;
  private camPitch = 0.14;
  private health = 100;
  private maxHealth = 100;
  private armor = 0;
  private maxArmor = 100;
  private armorLevel = 0;
  private stamina = 100;
  private maxStamina = 100;
  private crouching = false;
  private sprinting = false;
  private aiming = false;
  private firingHeld = false;
  private fireCd = 0;
  private reloading = false;
  private reloadTimer = 0;
  private reloadDuration = 1.8;
  private hitMarker = 0;
  private killMarker = 0;
  private hurtFlash = 0;
  /** Seconds of damage immunity left after spawning. */
  private spawnShield = 0;
  private camBoom = 3.75;
  private slowFrames = 0;
  private sampledFrames = 0;
  private autoScale = 1;
  private camShake = 0;
  private inCover = false;
  private skillCooldown = 0;
  private skillActiveTimer = 0;
  private scanActive = false;

  // Weapon slots & reserves
  private weaponSlots: Array<EquippedWeaponState | null> = [null, null, null];
  private activeSlot = 0;
  private ammoReserves: Record<'light' | 'heavy' | 'shell' | 'sniper' | 'spectral' | 'none', number> = {
    light: 90,
    heavy: 60,
    shell: 24,
    sniper: 18,
    spectral: 30,
    none: 999,
  };
  private grenades = 2;

  // Entities
  private bots: BotSurvivor[] = [];
  private monsters: MonsterEntity[] = [];
  private loots: ActiveLootItem[] = [];
  private tracers: TracerEffect[] = [];
  private bursts: BurstEffect[] = [];
  private sharedBurstGeo = new THREE.SphereGeometry(0.28, 10, 10);
  private grenadesInFlight: GrenadeProj[] = [];
  private airdrop: AirdropEntity | null = null;
  private airdropTimer = 38;
  private killFeed: KillFeedItem[] = [];
  private killFeedSeq = 1;
  private lootSeq = 1;

  // Cursed Zone state
  private zonePhase = 0;
  private zoneCenterX = 0;
  private zoneCenterZ = 0;
  private zoneTargetX = 0;
  private zoneTargetZ = 0;
  private zoneRadius = 155;
  private zoneNextRadius = 105;
  private zoneTimer = 32;
  private zoneShrinking = false;
  private zoneDmgAccum = 0;
  private outsideZone = false;

  // Interaction & feedback
  private promptText = '';
  private promptSubtext = '';
  private canInteract = false;
  private interactAction:
    | { type: 'loot'; item: ActiveLootItem }
    | { type: 'airdrop'; drop: AirdropEntity }
    | { type: 'revive'; mate: BotSurvivor }
    | null = null;
  private toastText = '';
  private toastTimer = 0;

  // Inputs
  private keys = new Set<string>();
  private joystick = { x: 0, y: 0 };
  private touchSprint = false;
  private lookPointerId: number | null = null;
  private lastPX = 0;
  private lastPY = 0;

  // Bound events
  private onResizeB: () => void;
  private onKeyDownB: (e: KeyboardEvent) => void;
  private onKeyUpB: (e: KeyboardEvent) => void;
  private onPointerDownB: (e: PointerEvent) => void;
  private onPointerMoveB: (e: PointerEvent) => void;
  private onPointerUpB: (e: PointerEvent) => void;
  private onMouseDownB: (e: MouseEvent) => void;
  private onMouseUpB: (e: MouseEvent) => void;
  private onContextMenuB: (e: MouseEvent) => void;
  private onVisChangeB: () => void;
  private onContextLostB: (e: Event) => void;
  private onContextRestoredB: () => void;

  constructor(container: HTMLElement, initialSave: SaveData, callbacks: BrCallbacks) {
    this.container = container;
    this.saveSnapshot = initialSave;
    this.settings = { ...initialSave.settings };
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0e14);
    this.scene.fog = new THREE.FogExp2(0x0a0e14, 0.011);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.12, 950);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.graphicsQuality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(w, h);
    this.applyPixelRatio(this.settings.graphicsQuality);
    container.appendChild(this.renderer.domElement);

    callbacks.onLoadProgress?.(6, 'Initializing ocean, sky & lighting...');

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight(0x88a4c2, 0x26292e, 0.85);
    this.scene.add(this.hemiLight);
    this.sunKey = new THREE.DirectionalLight(0xc8dcf5, 1.05);
    this.sunKey.position.set(55, 82, 48);
    this.sunKey.castShadow = !this.isSoftwareGl && this.settings.graphicsQuality !== 'low';
    if (this.sunKey.castShadow) {
      const smSize = this.settings.graphicsQuality === 'high' || this.settings.graphicsQuality === 'ultra' ? 2048 : 1024;
      this.sunKey.shadow.mapSize.set(smSize, smSize);
      this.sunKey.shadow.camera.left = -65;
      this.sunKey.shadow.camera.right = 65;
      this.sunKey.shadow.camera.top = 65;
      this.sunKey.shadow.camera.bottom = -65;
      this.sunKey.shadow.camera.near = 10;
      this.sunKey.shadow.camera.far = 260;
      this.sunKey.shadow.bias = -0.0005;
      this.sunKey.shadow.normalBias = 0.025;
    }
    this.scene.add(this.sunKey);
    this.scene.add(this.sunKey.target);

    const isMobileTouch =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);
    if (
      !this.isSoftwareGl &&
      !isMobileTouch &&
      (this.settings.graphicsQuality === 'high' || this.settings.graphicsQuality === 'ultra')
    ) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))),
        this.settings.graphicsQuality === 'ultra' ? 0.34 : 0.26,
        0.38,
        0.88
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    this.waterSky = createWaterSkySystem(this.isSoftwareGl);
    this.scene.add(this.waterSky.skyMesh);
    this.scene.add(this.waterSky.oceanMesh);
    this.scene.add(this.waterSky.rainPoints);

    this.mats = createHospitalMaterials(this.renderer, this.isSoftwareGl);
    Object.values(this.mats).forEach((v) => {
      if (v instanceof THREE.Material) this.sharedMaterials.add(v);
    });

    this.world = buildBattleRoyaleWorld(
      this.mats,
      this.settings.graphicsQuality,
      callbacks.onLoadProgress
    );
    this.world.group.visible = false; // Show Padma Survivor Base Lobby on initial menu
    this.scene.add(this.world.group);

    callbacks.onLoadProgress?.(92, 'Preparing Padma Riverside survivor base...');

    const maxAniso = this.isSoftwareGl ? 1 : this.renderer.capabilities.getMaxAnisotropy();
    this.lobby = buildBangladeshLobby(maxAniso);
    this.scene.add(this.lobby.group);

    // Towering translucent Cursed Zone storm wall
    const zoneGeo = new THREE.CylinderGeometry(1, 1, 56, 48, 1, true);
    const zoneMat = new THREE.MeshBasicMaterial({
      color: 0xdc2626,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.zoneMesh = new THREE.Mesh(zoneGeo, zoneMat);
    this.zoneMesh.position.y = 22;
    this.zoneMesh.scale.set(155, 1, 155);
    this.zoneMesh.visible = false;
    this.scene.add(this.zoneMesh);

    // Anatomical rigged survivor + detailed composite weapon socket
    const initChar = CHARACTER_MAP[initialSave.selectedCharacter] ?? CHARACTER_MAP.vex;
    this.playerRig = buildHumanoidRig(
      initChar,
      this.mats.contactShadow,
      initialSave.outfit ?? DEFAULT_OUTFIT
    );
    this.scene.add(this.playerRig.root);

    this.muzzleFlashMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9 })
    );
    this.muzzleFlashMesh.visible = false;
    this.scene.add(this.muzzleFlashMesh);

    this.muzzleLight = new THREE.PointLight(0xffb84d, 0, 12, 2);
    this.scene.add(this.muzzleLight);

    this.applyDayNight(this.settings.dayNightMode);
    this.applyPlayerCharacterVisuals(initialSave);
    this.audio.applySettings(this.settings);
    this.resetMatch('br_solo', false);
    callbacks.onLoadProgress?.(100, 'Ready');

    // Events
    this.onResizeB = this.handleResize.bind(this);
    this.onKeyDownB = this.handleKeyDown.bind(this);
    this.onKeyUpB = this.handleKeyUp.bind(this);
    this.onPointerDownB = this.handlePointerDown.bind(this);
    this.onPointerMoveB = this.handlePointerMove.bind(this);
    this.onPointerUpB = this.handlePointerUp.bind(this);
    this.onMouseDownB = this.handleMouseDown.bind(this);
    this.onMouseUpB = this.handleMouseUp.bind(this);
    this.onContextMenuB = (e: MouseEvent) => e.preventDefault();
    this.onVisChangeB = () => {
      if (this.disposed) return;
      if (document.hidden) {
        this.hiddenPaused = true;
        this.firingHeld = false;
        cancelAnimationFrame(this.frameId);
        clearTimeout(this.frameId);
        this.audio.setPaused(true);
      } else {
        this.hiddenPaused = false;
        this.clock.getDelta();
        if (this.screen === 'playing') this.audio.setPaused(false);
        this.scheduleNextFrame();
      }
    };
    this.onContextLostB = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
    };
    this.onContextRestoredB = () => {
      this.clock.getDelta();
      if (!this.hiddenPaused) this.scheduleNextFrame();
    };

    window.addEventListener('resize', this.onResizeB);
    window.addEventListener('keydown', this.onKeyDownB);
    window.addEventListener('keyup', this.onKeyUpB);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDownB);
    window.addEventListener('pointermove', this.onPointerMoveB);
    window.addEventListener('pointerup', this.onPointerUpB);
    window.addEventListener('pointercancel', this.onPointerUpB);
    window.addEventListener('blur', this.releaseInputs);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDownB);
    window.addEventListener('mouseup', this.onMouseUpB);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenuB);
    document.addEventListener('visibilitychange', this.onVisChangeB);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostB);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredB);

    this.clock.getDelta();
    this.tick();
  }

  private applyPixelRatio(q: GraphicsQuality): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      return;
    }
    const isMobileTouch =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);
    const dpr = window.devicePixelRatio || 1;
    let cap = 1.5;
    if (q === 'low') cap = 1;
    else if (q === 'medium') cap = isMobileTouch ? 1.15 : 1.35;
    else if (q === 'high') cap = isMobileTouch ? 1.25 : 1.75;
    else if (q === 'ultra') cap = isMobileTouch ? 1.5 : 2.0;
    const resScale = Math.max(0.6, Math.min(1.0, this.settings.renderResolution ?? 1.0));
    this.renderer.setPixelRatio(Math.max(0.6, Math.min(dpr, cap) * resScale * this.autoScale));
  }

  private applyDayNight(mode: GameSettings['dayNightMode']): void {
    this.waterSky.setMood(mode, this.scene, this.hemiLight, this.sunKey);
    const expMap: Record<GameSettings['dayNightMode'], number> = {
      day: 1.02,
      foggy_dawn: 1.08,
      dusk: 1.14,
      night: 1.24,
      storm: 1.18,
    };
    this.renderer.toneMappingExposure = expMap[mode] ?? 1.15;
    if (this.bloomPass) {
      this.bloomPass.strength = mode === 'day' ? 0.18 : mode === 'storm' ? 0.42 : 0.34;
    }
  }

  public syncRemotePlayer(snap: {
    playerId: string;
    characterId?: string;
    x?: number;
    y?: number;
    z?: number;
    yaw?: number;
    hp?: number;
    alive?: boolean;
  }): void {
    if (!snap.playerId) return;
    let entry = this.remotePlayers.get(snap.playerId);
    if (!entry) {
      const ch = CHARACTER_MAP[(snap.characterId as keyof typeof CHARACTER_MAP) ?? 'vex'] ?? CHARACTER_MAP.vex;
      const rig = buildHumanoidRig(ch, this.mats.contactShadow, DEFAULT_OUTFIT);
      const sx = snap.x ?? 0;
      const sy = snap.y ?? getWalkableHeightAt(sx, snap.z ?? 0);
      const sz = snap.z ?? 0;
      rig.root.position.set(sx, sy, sz);
      rig.root.visible = this.screen === 'playing' && (snap.alive ?? true);
      this.scene.add(rig.root);
      entry = {
        rig,
        x: sx,
        y: sy,
        z: sz,
        yaw: snap.yaw ?? 0,
        targetX: sx,
        targetY: sy,
        targetZ: sz,
        targetYaw: snap.yaw ?? 0,
        hp: snap.hp ?? 100,
        alive: snap.alive ?? true,
        speed: 0,
      };
      this.remotePlayers.set(snap.playerId, entry);
      return;
    }
    if (typeof snap.x === 'number') entry.targetX = snap.x;
    if (typeof snap.y === 'number') entry.targetY = snap.y;
    if (typeof snap.z === 'number') entry.targetZ = snap.z;
    if (typeof snap.yaw === 'number') entry.targetYaw = snap.yaw;
    if (typeof snap.hp === 'number') entry.hp = snap.hp;
    if (typeof snap.alive === 'boolean') entry.alive = snap.alive;
  }

  public removeRemotePlayer(playerId: string): void {
    const entry = this.remotePlayers.get(playerId);
    if (!entry) return;
    this.scene.remove(entry.rig.root);
    disposeObjectTree(entry.rig.root, this.sharedMaterials);
    this.remotePlayers.delete(playerId);
  }

  public clearRemotePlayers(): void {
    for (const id of Array.from(this.remotePlayers.keys())) {
      this.removeRemotePlayer(id);
    }
  }

  public syncSquadLobbyMembers(members: SquadMemberDTO[], localPlayerId: string | null): void {
    this.squadLobbyMembers = members;
    this.squadLobbyLocalId = localPlayerId;

    const remoteIds = new Set<string>();
    const slotStates: LobbySlotStatus[] = ['empty', 'empty', 'empty', 'empty'];

    for (const m of members) {
      const idx = Math.max(0, Math.min(3, m.slotIndex));
      if (localPlayerId && m.playerId === localPlayerId) {
        slotStates[idx] = 'local';
        continue;
      }
      slotStates[idx] = m.ready ? 'ready' : 'occupied';
      remoteIds.add(m.playerId);

      const existing = this.squadLobbyRigs.get(m.playerId);
      if (existing && existing.characterId !== m.characterId) {
        this.scene.remove(existing.rig.root);
        disposeObjectTree(existing.rig.root, this.sharedMaterials);
        this.squadLobbyRigs.delete(m.playerId);
      }

      let entry = this.squadLobbyRigs.get(m.playerId);
      if (!entry) {
        const ch = CHARACTER_MAP[m.characterId] ?? CHARACTER_MAP.vex;
        const rig = buildHumanoidRig(ch, this.mats.contactShadow, DEFAULT_OUTFIT);
        rig.root.visible = this.screen === 'menu';
        this.scene.add(rig.root);
        entry = { rig, characterId: m.characterId, slotIndex: idx, ready: m.ready };
        this.squadLobbyRigs.set(m.playerId, entry);
      } else {
        entry.slotIndex = idx;
        entry.ready = m.ready;
      }
    }

    if (members.length === 0) {
      slotStates[0] = 'local';
    }
    this.lobby.setSlotStates(slotStates);

    for (const [pid, entry] of this.squadLobbyRigs.entries()) {
      if (!remoteIds.has(pid)) {
        this.scene.remove(entry.rig.root);
        disposeObjectTree(entry.rig.root, this.sharedMaterials);
        this.squadLobbyRigs.delete(pid);
      }
    }
  }

  public spawnRemoteTracer(origin: [number, number, number], dir: [number, number, number]): void {
    if (this.screen !== 'playing') return;
    const from = new THREE.Vector3(origin[0], origin[1], origin[2]);
    const to = from.clone().add(new THREE.Vector3(dir[0], dir[1], dir[2]).multiplyScalar(42));
    const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
    const mat = new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, ttl: 0.14, maxTtl: 0.14 });
  }

  public getPlayerNetState() {
    const slot = this.weaponSlots[this.activeSlot];
    return {
      x: Number(this.px.toFixed(2)),
      y: Number(this.py.toFixed(2)),
      z: Number(this.pz.toFixed(2)),
      yaw: Number(this.camYaw.toFixed(3)),
      crouch: this.crouching,
      sprint: this.sprinting,
      ads: this.aiming,
      hp: Math.round(this.health),
      weaponId: slot?.weaponId ?? 'm4_spector',
    };
  }

  private applyPlayerCharacterVisuals(save: SaveData): void {
    const ch = CHARACTER_MAP[save.selectedCharacter] ?? CHARACTER_MAP.vex;
    this.maxHealth = 100 + ch.baseHpBonus + (save.upgrades.health ?? 0) * 18;
    this.maxStamina = 100 + (save.upgrades.stamina ?? 0) * 18;
    const tierInfo = getEvolutionTier(save.upgrades);
    applyCharacterOutfit(this.playerRig, ch, save.outfit ?? DEFAULT_OUTFIT);
    applyHumanoidEvolution(this.playerRig, tierInfo.tier);
  }

  public setOutfit(outfit: CharacterOutfit): void {
    this.saveSnapshot = { ...this.saveSnapshot, outfit };
    this.applyPlayerCharacterVisuals(this.saveSnapshot);
  }

  public syncSave(save: SaveData): void {
    this.saveSnapshot = save;
    this.settings = { ...save.settings };
    this.audio.applySettings(this.settings);
    this.applyPixelRatio(this.settings.graphicsQuality);
    this.applyDayNight(this.settings.dayNightMode);
    const shadowsOn =
      !this.isSoftwareGl &&
      this.settings.graphicsQuality !== 'low' &&
      this.settings.shadowQuality !== 'off';
    this.renderer.shadowMap.enabled = shadowsOn;
    this.sunKey.castShadow = shadowsOn;
    this.applyPlayerCharacterVisuals(save);
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    const inLobby = screen === 'menu';
    this.lobby.group.visible = inLobby;
    this.world.group.visible = !inLobby;
    this.zoneMesh.visible = !inLobby && this.mode !== 'training';
    if (screen === 'playing') {
      this.audio.unlock();
      if (!this.hiddenPaused) this.audio.setPaused(false);
      this.clock.getDelta();
    } else if (screen === 'paused') {
      this.firingHeld = false;
      this.aiming = false;
      this.audio.setPaused(true);
    } else {
      this.firingHeld = false;
      this.aiming = false;
    }
  }

  public startMatch(mode: GameModeId): void {
    this.audio.unlock();
    this.resetMatch(mode, true);
    this.setScreen('playing');
    const modeDef = GAME_MODES.find((m) => m.id === mode);
    this.showToast(`${modeDef?.name ?? mode} — Offline AI Match started!`);
    this.emitHudSnapshot();
  }

  private clearDynamicEntities(): void {
    this.bots.forEach((b) => {
      this.scene.remove(b.rig.root);
      disposeObjectTree(b.rig.root, this.sharedMaterials);
    });
    this.bots = [];

    this.monsters.forEach((m) => {
      this.scene.remove(m.rig.root);
      disposeObjectTree(m.rig.root, this.sharedMaterials);
    });
    this.monsters = [];

    this.loots.forEach((l) => {
      this.scene.remove(l.mesh);
      disposeObjectTree(l.mesh, this.sharedMaterials);
    });
    this.loots = [];

    this.tracers.forEach((t) => {
      this.scene.remove(t.line);
      t.line.geometry.dispose();
      (t.line.material as THREE.Material).dispose();
    });
    this.tracers = [];

    this.bursts.forEach((b) => {
      this.scene.remove(b.mesh);
      (b.mesh.material as THREE.Material).dispose();
    });
    this.bursts = [];

    this.grenadesInFlight.forEach((g) => {
      this.scene.remove(g.mesh);
      g.mesh.geometry.dispose();
      (g.mesh.material as THREE.Material).dispose();
    });
    this.grenadesInFlight = [];

    if (this.airdrop) {
      this.scene.remove(this.airdrop.mesh);
      disposeObjectTree(this.airdrop.mesh, this.sharedMaterials);
      this.airdrop = null;
    }
  }

  private resetMatch(mode: GameModeId, isLiveStart: boolean): void {
    this.releaseInputs();
    this.clearDynamicEntities();
    this.mode = mode;
    this.matchId = `br_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    this.matchEnded = false;
    this.matchElapsed = 0;
    this.kills = 0;
    this.monsterKills = 0;
    this.headshots = 0;
    this.revives = 0;
    this.damageDealt = 0;
    this.ghostCoresEarned = 0;
    this.xpEarned = 0;
    this.diamondCarried = false;
    this.diamondValue = mode === 'ranked_survival' ? 520 : 420;
    this.waveNumber = 1;
    this.waveTimer = 18;
    this.killFeed = [];
    this.hitMarker = 0;
    this.killMarker = 0;
    this.hurtFlash = 0;
    this.camShake = 0;
    this.skillCooldown = 0;
    this.skillActiveTimer = 0;
    this.scanActive = false;
    this.firingHeld = false;
    this.aiming = false;
    this.reloading = false;
    this.airdropTimer = 34;

    // Reset Cursed Zone over full Bangladesh landmass
    const dhaka = BD_DISTRICTS.find((d) => d.id === 'dhaka') ?? { x: 0, z: 0 };
    this.zonePhase = 0;
    this.zoneCenterX = dhaka.x;
    this.zoneCenterZ = dhaka.z;
    this.zoneTargetX = dhaka.x + (Math.random() - 0.5) * 60;
    this.zoneTargetZ = dhaka.z + (Math.random() - 0.5) * 70;
    this.zoneRadius = ZONE_PHASES[0].radius;
    this.zoneNextRadius = ZONE_PHASES[1].radius;
    this.zoneTimer = ZONE_PHASES[0].wait;
    this.zoneShrinking = false;
    this.outsideZone = false;
    this.zoneMesh.visible = isLiveStart && mode !== 'training';
    this.zoneMesh.position.set(this.zoneCenterX, 22, this.zoneCenterZ);
    this.zoneMesh.scale.set(this.zoneRadius, 1, this.zoneRadius);

    // Player stats & spawn on dry land near Hospital / Dhaka
    this.applyPlayerCharacterVisuals(this.saveSnapshot);
    const primarySpawn = this.world.playerSpawnPoints[0] ?? { x: dhaka.x, z: dhaka.z + 18 };
    this.px = primarySpawn.x;
    this.pz = primarySpawn.z;
    this.py = getWalkableHeightAt(this.px, this.pz);
    this.pvy = 0;
    this.grounded = true;
    this.swimming = false;
    this.pyaw = 0;
    this.camYaw = 0;
    this.camPitch = 0.14;
    this.health = this.maxHealth;
    this.spawnShield = mode === 'training' ? 0 : 10;
    if (isLiveStart && mode !== 'training') this.showToast('Spawn protection: 10 seconds. Find a weapon!');
    this.armor = mode === 'training' ? 100 : 25;
    this.armorLevel = mode === 'training' ? 3 : 1;
    this.stamina = this.maxStamina;
    this.crouching = false;
    this.sprinting = false;
    this.grenades = mode === 'training' ? 99 : 2;

    // Starting weapons based on mode
    if (mode === 'training') {
      this.weaponSlots = [
        { weaponId: 'exorcist_coil', ammoInMag: 22, attachments: ['scope', 'extended_mag', 'supernatural_ammo'] },
        { weaponId: 'raven_sniper', ammoInMag: 6, attachments: ['scope', 'silencer'] },
        { weaponId: 'ritual_blade', ammoInMag: 1, attachments: [] },
      ];
      this.ammoReserves = { light: 999, heavy: 999, shell: 999, sniper: 999, spectral: 999, none: 999 };
    } else if (mode === 'boss_survival') {
      this.weaponSlots = [
        { weaponId: 'nightfall_ar', ammoInMag: 32, attachments: ['supernatural_ammo'] },
        { weaponId: 'grim_shotty', ammoInMag: 8, attachments: ['extended_mag'] },
        { weaponId: 'ritual_blade', ammoInMag: 1, attachments: [] },
      ];
      this.ammoReserves = { light: 120, heavy: 160, shell: 48, sniper: 20, spectral: 40, none: 999 };
    } else {
      const fav = this.saveSnapshot.favoriteLoadout[0] ?? 'ash_carbine';
      const wDef = WEAPON_CATALOG[fav] ?? WEAPON_CATALOG.ash_carbine;
      this.weaponSlots = [
        { weaponId: 'ward_pistol', ammoInMag: WEAPON_CATALOG.ward_pistol.magSize, attachments: [] },
        { weaponId: mode === 'ghost_hunt' ? wDef.id : 'ritual_blade', ammoInMag: mode === 'ghost_hunt' ? wDef.magSize : 1, attachments: [] },
        mode === 'ghost_hunt'
          ? { weaponId: 'exorcist_coil', ammoInMag: WEAPON_CATALOG.exorcist_coil.magSize, attachments: [] }
          : null,
      ];
      this.ammoReserves = { light: 90, heavy: 45, shell: 16, sniper: 12, spectral: 30, none: 999 };
    }
    this.activeSlot = 0;
    this.rebuildEquippedWeaponMesh();

    // Populate loot around map
    this.world.lootSpawns.forEach((def) => {
      this.spawnLootObject(def);
    });

    this.camYaw = this.mostOpenYaw();
    this.pyaw = this.camYaw;
    this.camBoom = 3.75;

    // Spawn combatants based on mode
    const isBr = mode === 'br_solo' || mode === 'br_duo' || mode === 'br_squad' || mode === 'ranked_survival';
    const teamSize = mode === 'br_squad' || mode === 'boss_survival' ? 4 : mode === 'br_duo' ? 2 : 1;
    const totalCount = isBr ? 50 : teamSize;
    this.totalPlayers = totalCount;

    if (isLiveStart || mode === 'br_solo') {
      const botCount = totalCount - 1;
      const charIds = Object.keys(CHARACTER_MAP) as Array<keyof typeof CHARACTER_MAP>;
      const rivalDyes = ['#59342d', '#3e473a', '#2c3a47', '#4a3d33', '#38303d'];
      const headgearChoices: CharacterOutfit['headgear'][] = ['none', 'combat_helmet', 'boonie_hat', 'bandana_mask', 'gas_mask'];
      const backpackChoices: CharacterOutfit['backpack'][] = ['none', 'field_pack', 'assault_rig', 'medic_bag'];
      for (let i = 0; i < botCount; i++) {
        const isMate = i < teamSize - 1;
        const teamId = isMate ? 0 : Math.floor((i - (teamSize - 1)) / teamSize) + 1;
        const sp = isMate
          ? { x: this.px + (i + 1) * 2.5, z: this.pz + 1.5 }
          : this.pickBotSpawn(i);
        const cDef = CHARACTER_MAP[charIds[i % charIds.length]];
        const botOutfit: CharacterOutfit = isMate
          ? { jacket: 'ranger_vest', headgear: 'combat_helmet', backpack: 'medic_bag', dyeColor: '#1f5e3b' }
          : {
              jacket: i % 3 === 0 ? 'urban_hoodie' : i % 3 === 1 ? 'ranger_vest' : 'tactical_coat',
              headgear: headgearChoices[i % headgearChoices.length],
              backpack: backpackChoices[i % backpackChoices.length],
              dyeColor: rivalDyes[i % rivalDyes.length],
            };
        const rig = buildHumanoidRig(cDef, this.mats.contactShadow, botOutfit);
        const gunChoices = ['ash_carbine', 'viper_smg', 'grim_shotty', 'nightfall_ar'];
        const gunId = isMate ? 'nightfall_ar' : gunChoices[i % gunChoices.length];
        const gDef = WEAPON_CATALOG[gunId];
        const gunMesh = buildDetailedWeaponMesh(gunId, gDef.color, gDef.accentColor, gDef.barrelLength, false);
        rig.weaponSocket.add(gunMesh);
        const sy = getWalkableHeightAt(sp.x, sp.z);
        rig.root.position.set(sp.x, sy, sp.z);
        this.scene.add(rig.root);

        this.bots.push({
          id: `bot_${i}`,
          name: isMate ? `Squad_${i + 1}` : BOT_CALLSIGNS[i % BOT_CALLSIGNS.length],
          teamId,
          isTeammate: isMate,
          x: sp.x,
          z: sp.z,
          yaw: Math.random() * Math.PI * 2,
          hp: isMate ? 120 : mode === 'ranked_survival' ? 105 : 85,
          maxHp: isMate ? 120 : mode === 'ranked_survival' ? 105 : 85,
          armor: isMate ? 40 : i % 2 === 0 ? 25 : 0,
          alive: true,
          downed: false,
          downedTimer: 22,
          weaponId: gunId,
          fireCd: 0.4 + Math.random() * 0.8,
          rig,
          targetX: dhaka.x + (Math.random() - 0.5) * 90,
          targetZ: dhaka.z + (Math.random() - 0.5) * 90,
          retargetTimer: 2 + Math.random() * 4,
          kills: 0,
          movingSpeed: 0,
        });
      }
    }

    // Spawn killable monsters based on mode (positioned relative to player on Bangladesh map)
    if (mode === 'boss_survival') {
      const bx = this.px;
      const bz = this.pz - 18;
      this.spawnMonster('ancient_demon', bx, bz, [[bx - 8, bz - 4], [bx + 8, bz - 4], [bx + 8, bz + 6], [bx - 8, bz + 6]]);
      this.spawnMonster('mutated_experiment', bx - 10, bz + 2, [[bx - 12, bz - 6], [bx - 4, bz + 6]]);
      this.spawnMonster('mutated_experiment', bx + 10, bz + 2, [[bx + 12, bz - 6], [bx + 4, bz + 6]]);
      this.spawnMonster('shadow_stalker', bx, bz - 10, [[bx - 6, bz - 10], [bx + 6, bz - 10]]);
    } else if (mode === 'training') {
      this.spawnMonster('shadow_stalker', this.px - 6, this.pz - 12, [[this.px - 6, this.pz - 12]]);
      this.spawnMonster('cursed_nurse', this.px, this.pz - 14, [[this.px, this.pz - 14]]);
      this.spawnMonster('mutated_experiment', this.px + 6, this.pz - 12, [[this.px + 6, this.pz - 12]]);
    } else if (mode === 'ghost_hunt') {
      this.spawnGhostWave(1);
    } else {
      this.world.monsterSpawns.forEach((m) => {
        // Monsters authored next to the drop point are moved well away from it
        const shift = this.safeShift(m.x, m.z, 45);
        const patrol = m.patrol.map(([wx, wz]): [number, number] => [wx + shift.dx, wz + shift.dz]);
        this.spawnMonster(m.type, m.x + shift.dx, m.z + shift.dz, patrol);
      });
    }
  }

  private pickBotSpawn(i: number): { x: number; z: number } {
    const points = this.world.playerSpawnPoints;
    const far = points.filter((p) => Math.hypot(p.x - this.px, p.z - this.pz) > 40);
    const pool = far.length > 0 ? far : points;
    return pool[i % pool.length];
  }

  /** Offset that moves (x, z) onto dry land at least `minDist` from the player. */
  private safeShift(x: number, z: number, minDist: number): { dx: number; dz: number } {
    const d = Math.hypot(x - this.px, z - this.pz);
    if (d >= minDist) return { dx: 0, dz: 0 };
    const base = Math.atan2(z - this.pz, x - this.px);
    for (let k = 0; k < 16; k++) {
      const a = base + (k * Math.PI) / 8;
      const nx = this.px + Math.cos(a) * minDist;
      const nz = this.pz + Math.sin(a) * minDist;
      if (getBangladeshTerrainHeight(nx, nz) > 0.7) return { dx: nx - x, dz: nz - z };
    }
    return { dx: 0, dz: 0 };
  }

  private spawnLootObject(def: BrLootSpawnDef): void {
    let mesh: THREE.Group;
    if (def.kind === 'diamond') {
      mesh = buildDiamondMesh(this.mats.contactShadow);
    } else if (def.kind === 'ghost_core') {
      mesh = buildGhostCoreMesh(this.mats.contactShadow);
    } else if (def.kind === 'weapon') {
      const w = WEAPON_CATALOG[def.weaponId ?? 'ash_carbine'];
      mesh = new THREE.Group();
      const col = RARITY_COLORS[def.rarity].hex;
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.56, 20),
        new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })
      );
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.05;
      mesh.add(halo);
      const gm = buildDetailedWeaponMesh(w.id, w.color, w.accentColor, w.barrelLength, w.category === 'melee');
      gm.position.y = 0.58;
      gm.scale.setScalar(1.35);
      mesh.add(gm);
    } else {
      const k = def.kind === 'medkit' ? 'medkit' : def.kind === 'ammo' ? 'battery' : def.kind === 'armor' ? 'lab_key' : def.kind === 'grenade' ? 'ghost_salt' : 'cursed_charm';
      mesh = buildLootMesh(k, this.mats.contactShadow);
    }
    mesh.position.set(def.x, getWalkableHeightAt(def.x, def.z), def.z);
    this.scene.add(mesh);
    this.loots.push({ def, mesh, collected: false });
  }

  private spawnMonster(type: EnemyTypeId, x: number, z: number, patrol: Array<[number, number]>): void {
    const st = MONSTER_STATS[type];
    const rig = buildEnemyRig(type, this.mats.contactShadow);
    rig.root.position.set(x, getWalkableHeightAt(x, z), z);
    this.scene.add(rig.root);
    this.monsters.push({
      id: `m_${type}_${this.lootSeq++}`,
      type,
      name: st.name,
      hp: st.hp,
      maxHp: st.hp,
      armor: st.armor,
      damage: st.damage,
      speed: st.speed,
      ghostWeakness: st.weakness,
      isBoss: st.isBoss,
      x,
      z,
      yaw: 0,
      patrol,
      patrolIdx: 0,
      attackCd: 0,
      walkPhase: Math.random() * Math.PI * 2,
      hitFlash: 0,
      stunTimer: 0,
      alive: true,
      rig,
    });
  }

  private spawnGhostWave(wave: number): void {
    const types: EnemyTypeId[] = ['shadow_stalker', 'cursed_nurse', 'faceless_patient', 'crawling_creature', 'invisible_entity'];
    const count = Math.min(10, 4 + wave * 2);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const dist = 16 + Math.random() * 14;
      const tx = THREE.MathUtils.clamp(this.px + Math.cos(a) * dist, -68, 68);
      const tz = THREE.MathUtils.clamp(this.pz + Math.sin(a) * dist, -68, 68);
      const type = wave >= 3 && i === 0 ? 'ancient_demon' : wave >= 2 && i === 1 ? 'mutated_experiment' : types[i % types.length];
      this.spawnMonster(type, tx, tz, [[tx, tz]]);
    }
    this.showToast(`Ghost Wave ${wave} incoming!`);
  }

  private rebuildEquippedWeaponMesh(): void {
    if (this.weaponMesh) {
      this.playerRig.weaponSocket.remove(this.weaponMesh);
      disposeObjectTree(this.weaponMesh, this.sharedMaterials);
      this.weaponMesh = null;
    }
    const slot = this.weaponSlots[this.activeSlot];
    if (!slot) return;
    const def = WEAPON_CATALOG[slot.weaponId];
    if (!def) return;
    this.weaponMesh = buildDetailedWeaponMesh(
      def.id,
      def.color,
      def.accentColor,
      def.barrelLength,
      def.category === 'melee',
      slot.attachments
    );
    this.playerRig.weaponSocket.add(this.weaponMesh);
    this.playerRig.animState.switchTimer = 0.25;
  }

  private pushKillFeed(killer: string, victim: string, weapon: string, isMonster: boolean, isLocalKill: boolean): void {
    this.killFeed.unshift({ id: this.killFeedSeq++, killer, victim, weapon, isMonster, isLocalKill, ttl: 6.0 });
    if (this.killFeed.length > 5) this.killFeed.pop();
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, color: number): void {
    if (this.tracers.length >= 36) {
      const old = this.tracers.shift()!;
      this.scene.remove(old.line);
      old.line.geometry.dispose();
      (old.line.material as THREE.Material).dispose();
    }
    const geo = new THREE.BufferGeometry().setFromPoints([start.clone(), end.clone()]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, ttl: 0.08, maxTtl: 0.08 });
  }

  private spawnBurst(x: number, y: number, z: number, color: number, maxScale = 0.7, duration = 0.28): void {
    if (this.bursts.length >= 24) {
      const old = this.bursts.shift()!;
      this.scene.remove(old.mesh);
      (old.mesh.material as THREE.Material).dispose();
    }
    const mesh = new THREE.Mesh(
      this.sharedBurstGeo,
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 })
    );
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.bursts.push({ mesh, ttl: duration, maxTtl: duration, maxScale });
  }

  // === PUBLIC CONTROLS (Keyboard + Touch UI) ===
  public setJoystick(x: number, y: number): void {
    const len = Math.hypot(x, y);
    this.joystick.x = len > 1 ? x / len : x;
    this.joystick.y = len > 1 ? y / len : y;
  }

  public setTouchSprint(active: boolean): void {
    this.touchSprint = active;
  }

  public setFiring(active: boolean): void {
    this.firingHeld = active;
    if (active && this.screen === 'playing') this.tryFireWeapon();
  }

  public toggleAim(): void {
    this.aiming = !this.aiming;
  }

  public setAiming(active: boolean): void {
    this.aiming = active;
  }

  public toggleCrouch(): void {
    this.crouching = !this.crouching;
  }

  public triggerJump(): void {
    if (this.screen !== 'playing' || !this.grounded || this.stamina < 10) return;
    this.pvy = 6.0;
    this.grounded = false;
    this.crouching = false;
    this.stamina = Math.max(0, this.stamina - 8);
  }

  public switchSlot(slotIdx?: number): void {
    if (typeof slotIdx === 'number' && slotIdx >= 0 && slotIdx <= 2 && this.weaponSlots[slotIdx]) {
      if (this.activeSlot !== slotIdx) {
        this.activeSlot = slotIdx;
        this.reloading = false;
        this.rebuildEquippedWeaponMesh();
        this.audio.playFlashlightClick(true);
      }
      return;
    }
    for (let i = 1; i <= 3; i++) {
      const next = (this.activeSlot + i) % 3;
      if (this.weaponSlots[next]) {
        this.activeSlot = next;
        this.reloading = false;
        this.rebuildEquippedWeaponMesh();
        this.audio.playFlashlightClick(true);
        return;
      }
    }
  }

  public triggerReload(): void {
    if (this.screen !== 'playing' || this.reloading) return;
    const slot = this.weaponSlots[this.activeSlot];
    if (!slot) return;
    const def = WEAPON_CATALOG[slot.weaponId];
    if (!def || def.category === 'melee') return;
    const maxMag = getEffectiveMagSize(def, slot.attachments);
    if (slot.ammoInMag >= maxMag) return;
    if (this.mode !== 'training' && (this.ammoReserves[def.ammoType] ?? 0) <= 0) {
      this.showToast('No reserve ammo — loot an ammo crate!');
      return;
    }
    this.reloading = true;
    const ch = CHARACTER_MAP[this.saveSnapshot.selectedCharacter] ?? CHARACTER_MAP.vex;
    const spdBonus = ch.id === 'dante' && this.skillActiveTimer > 0 ? 0.65 : 1.0;
    this.reloadDuration = def.reloadTime * spdBonus;
    this.reloadTimer = this.reloadDuration;
    this.audio.playReload();
  }

  public throwGrenade(): void {
    if (this.screen !== 'playing' || this.grenades <= 0) {
      this.showToast('No Warding Frag grenades left.');
      return;
    }
    if (this.mode !== 'training') this.grenades -= 1;
    const dirX = -Math.sin(this.camYaw) * Math.cos(this.camPitch);
    const dirY = -Math.sin(this.camPitch) + 0.35;
    const dirZ = -Math.cos(this.camYaw) * Math.cos(this.camPitch);
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.7 })
    );
    mesh.position.set(this.px, this.py + 1.5, this.pz);
    this.scene.add(mesh);
    this.grenadesInFlight.push({
      mesh,
      x: this.px,
      y: this.py + 1.5,
      z: this.pz,
      vx: dirX * 16.5,
      vy: dirY * 11.5,
      vz: dirZ * 16.5,
      fuse: 1.45,
    });
    this.audio.playFlashlightClick(true);
    this.showToast('Frag out!');
  }

  public useMedkit(): void {
    if (this.screen !== 'playing') return;
    if (this.health >= this.maxHealth) {
      this.showToast('Health already full.');
      return;
    }
    const cur = this.saveSnapshot.inventory.medkit ?? 0;
    if (this.mode !== 'training' && cur <= 0) {
      this.showToast('No medkits remaining — loot medical crates.');
      return;
    }
    this.health = Math.min(this.maxHealth, this.health + 48);
    if (this.mode !== 'training') {
      this.saveSnapshot.inventory.medkit = Math.max(0, cur - 1);
    }
    this.audio.playPickup('item');
    this.healingAnimTimer = 1.1;
    this.showToast('Field Medkit applied (+48 HP).');
  }

  public triggerSkill(): void {
    if (this.screen !== 'playing' || this.skillCooldown > 0) return;
    const ch = CHARACTER_MAP[this.saveSnapshot.selectedCharacter] ?? CHARACTER_MAP.vex;
    this.skillCooldown = ch.skillCooldown;
    if (ch.id === 'vex') {
      this.spawnBurst(this.px, 1.0, this.pz, 0x22d3ee, 10, 0.45);
      this.audio.playSaltPulse();
      let hits = 0;
      this.monsters.forEach((m) => {
        if (!m.alive) return;
        const d = Math.hypot(m.x - this.px, m.z - this.pz);
        if (d <= 12) {
          this.damageMonster(m, 90, false, 'Ward Pulse');
          m.stunTimer = 3.5;
          hits++;
        }
      });
      this.bots.forEach((b) => {
        if (!b.alive || b.isTeammate) return;
        if (Math.hypot(b.x - this.px, b.z - this.pz) <= 10) {
          this.damageBot(b, 35, false, 'Ward Pulse');
        }
      });
      this.showToast(`Ward Pulse struck ${hits} hostiles!`);
    } else if (ch.id === 'mara') {
      this.health = Math.min(this.maxHealth, this.health + 45);
      this.armor = Math.min(this.maxArmor, this.armor + 25);
      this.bots.forEach((b) => {
        if (b.isTeammate && b.alive) {
          b.hp = Math.min(b.maxHp, b.hp + 45);
          b.downed = false;
        }
      });
      this.audio.playPickup('core');
      this.showToast('Trauma Surge restored HP & Armor!');
    } else if (ch.id === 'kael') {
      this.scanActive = true;
      this.skillActiveTimer = 7.0;
      this.audio.playPickup('core');
      this.showToast('Spectral Scan active — threats revealed (7s).');
    } else if (ch.id === 'dante') {
      this.skillActiveTimer = 6.0;
      this.audio.playAlertSting();
      this.showToast('Iron Overdrive engaged (6s)!');
    }
  }

  public triggerInteract(): void {
    if (this.screen !== 'playing' || !this.interactAction) return;
    const act = this.interactAction;
    if (act.type === 'loot') {
      const l = act.item;
      l.collected = true;
      l.mesh.visible = false;
      const d = l.def;
      if (d.kind === 'weapon' && d.weaponId) {
        const w = WEAPON_CATALOG[d.weaponId];
        let targetSlot = this.weaponSlots.findIndex((s) => s === null);
        if (targetSlot === -1) targetSlot = this.activeSlot;
        this.weaponSlots[targetSlot] = { weaponId: w.id, ammoInMag: w.magSize, attachments: [] };
        this.activeSlot = targetSlot;
        this.ammoReserves[w.ammoType] = (this.ammoReserves[w.ammoType] ?? 0) + w.magSize * 2;
        this.rebuildEquippedWeaponMesh();
        this.audio.playPickup('key');
        this.showToast(`Equipped ${w.name}`);
      } else if (d.kind === 'ammo') {
        this.ammoReserves.light += 45;
        this.ammoReserves.heavy += 40;
        this.ammoReserves.shell += 14;
        this.ammoReserves.sniper += 10;
        this.ammoReserves.spectral += 18;
        this.audio.playPickup('item');
        this.showToast('Ammo replenished!');
      } else if (d.kind === 'armor') {
        this.armorLevel = Math.max(this.armorLevel, d.armorLevel ?? 1);
        this.armor = Math.min(this.maxArmor, this.armor + d.amount);
        this.audio.playPickup('item');
        this.showToast(`Equipped ${d.label}`);
      } else if (d.kind === 'medkit') {
        this.saveSnapshot.inventory.medkit = (this.saveSnapshot.inventory.medkit ?? 0) + d.amount;
        this.audio.playPickup('item');
        this.showToast(`Picked up ${d.label}`);
      } else if (d.kind === 'grenade') {
        this.grenades += d.amount;
        this.audio.playPickup('item');
        this.showToast(`Picked up ${d.label}`);
      } else if (d.kind === 'attachment' && d.attachment) {
        const slot = this.weaponSlots[this.activeSlot];
        if (slot && !slot.attachments.includes(d.attachment)) {
          slot.attachments.push(d.attachment);
          this.rebuildEquippedWeaponMesh();
          this.audio.playPickup('key');
          this.showToast(`Attached ${d.label} to ${WEAPON_CATALOG[slot.weaponId].shortName}`);
        } else {
          this.showToast(`${d.label} already attached.`);
        }
      } else if (d.kind === 'ghost_core') {
        this.ghostCoresEarned += d.amount;
        this.xpEarned += 35;
        this.audio.playPickup('core');
        this.showToast(`+${d.amount} Ghost Cores`);
      } else if (d.kind === 'diamond') {
        this.diamondCarried = true;
        this.diamondValue = d.amount;
        this.xpEarned += 100;
        this.audio.playPickup('diamond');
        this.showToast(`Cursed Diamond secured (${d.amount})! Win to keep 100%, fall to keep 50%.`);
      }
    } else if (act.type === 'airdrop' && !act.drop.opened) {
      act.drop.opened = true;
      act.drop.mesh.visible = false;
      this.armorLevel = 3;
      this.armor = 100;
      this.grenades += 3;
      this.ghostCoresEarned += 55;
      this.ammoReserves.spectral += 44;
      this.ammoReserves.heavy += 65;
      const rewardGun = Math.random() > 0.5 ? 'exorcist_coil' : 'spectral_minigun';
      const w = WEAPON_CATALOG[rewardGun];
      this.weaponSlots[0] = { weaponId: w.id, ammoInMag: w.magSize, attachments: ['scope', 'extended_mag', 'supernatural_ammo'] };
      this.activeSlot = 0;
      this.rebuildEquippedWeaponMesh();
      this.audio.playPickup('diamond');
      this.showToast(`Haunted Airdrop looted: ${w.name} + Level 3 Armor + 55 Cores!`);
    } else if (act.type === 'revive') {
      const m = act.mate;
      m.downed = false;
      m.hp = Math.round(m.maxHp * 0.55);
      m.downedTimer = 22;
      this.revives += 1;
      this.xpEarned += 60;
      this.ghostCoresEarned += 15;
      this.audio.playPickup('core');
      this.showToast(`Revived ${m.name}! (+60 XP)`);
    }
  }

  public toggleCameraMode(): void {
    const next: CameraMode = this.settings.cameraMode === 'third-person' ? 'first-person' : 'third-person';
    this.settings.cameraMode = next;
    this.callbacks.onCameraModeChange(next);
  }

  public equipTrainingWeapon(weaponId: string): void {
    const w = WEAPON_CATALOG[weaponId];
    if (!w) return;
    this.weaponSlots[this.activeSlot] = { weaponId: w.id, ammoInMag: w.magSize, attachments: ['scope', 'extended_mag', 'supernatural_ammo'] };
    this.rebuildEquippedWeaponMesh();
    this.showToast(`Equipped ${w.name}`);
  }

  /** Gentle mobile-shooter aim magnetism toward the enemy nearest the crosshair. */
  private applyAimAssist(dt: number): void {
    if (!window.matchMedia?.('(pointer: coarse)').matches) return;
    let bestErr = 0.12;
    let bestTurn = 0;
    const consider = (x: number, z: number) => {
      const dist = Math.hypot(x - this.px, z - this.pz);
      if (dist < 1 || dist > 40) return;
      const want = Math.atan2(-(x - this.px), -(z - this.pz));
      const turn = Math.atan2(Math.sin(want - this.camYaw), Math.cos(want - this.camYaw));
      if (Math.abs(turn) < bestErr) {
        bestErr = Math.abs(turn);
        bestTurn = turn;
      }
    };
    for (const b of this.bots) if (b.alive && !b.isTeammate) consider(b.x, b.z);
    for (const m of this.monsters) if (m.alive) consider(m.x, m.z);
    this.camYaw += bestTurn * Math.min(1, dt * 5);
  }

  /** Lowers render resolution when frames run slow, and restores it when there is headroom. */
  private adaptResolution(rawDt: number): void {
    if (this.isSoftwareGl) return;
    this.sampledFrames += 1;
    if (rawDt > 1 / 38) this.slowFrames += 1;
    if (this.sampledFrames < 90) return;
    const ratio = this.slowFrames / this.sampledFrames;
    this.sampledFrames = 0;
    this.slowFrames = 0;
    const capped = this.settings.fpsCap > 0 && this.settings.fpsCap < 45;
    const next = capped ? 1 : ratio > 0.4 ? Math.max(0.6, this.autoScale - 0.1) : ratio < 0.05 ? Math.min(1, this.autoScale + 0.05) : this.autoScale;
    if (next === this.autoScale) return;
    this.autoScale = next;
    this.applyPixelRatio(this.settings.graphicsQuality);
    this.composer?.setPixelRatio(this.renderer.getPixelRatio());
  }

  private tryFireWeapon(): void {
    if (this.screen !== 'playing' || this.matchEnded || this.reloading || this.fireCd > 0) return;
    const slot = this.weaponSlots[this.activeSlot];
    if (!slot) return;
    const def = WEAPON_CATALOG[slot.weaponId];
    if (!def) return;

    if (def.category !== 'melee' && slot.ammoInMag <= 0) {
      this.triggerReload();
      return;
    }

    const ch = CHARACTER_MAP[this.saveSnapshot.selectedCharacter] ?? CHARACTER_MAP.vex;
    const rateMult = ch.id === 'dante' && this.skillActiveTimer > 0 ? 1.3 : 1.0;
    this.fireCd = 1 / (def.fireRate * rateMult);

    if (def.category !== 'melee' && this.mode !== 'training') {
      slot.ammoInMag -= 1;
    }

    // Audio & muzzle flash
    const silenced = slot.attachments.includes('silencer');
    if (def.category === 'melee') {
      this.audio.playDoor(false);
    } else {
      this.audio.playGunshot(def.category, silenced);
      this.muzzleFlashMesh.visible = !silenced;
      this.muzzleLight.intensity = silenced ? 3 : 12;
      this.muzzleTimer = 0.045;
    }

    // Camera recoil kick + anatomical rig kick impulse
    const recoilKick = getEffectiveRecoil(def, slot.attachments) * (this.aiming ? 0.65 : 1.0);
    this.camPitch = THREE.MathUtils.clamp(this.camPitch - recoilKick, -0.58, 0.72);
    this.camShake = Math.max(this.camShake, recoilKick * 4.5);
    this.playerRig.animState.recoilImpulse = Math.min(1, this.playerRig.animState.recoilImpulse + 0.85);

    const origin = new THREE.Vector3(this.px, this.py + (this.crouching ? 1.15 : 1.55), this.pz);
    const baseDir = new THREE.Vector3(
      -Math.sin(this.camYaw) * Math.cos(this.camPitch),
      -Math.sin(this.camPitch),
      -Math.cos(this.camYaw) * Math.cos(this.camPitch)
    ).normalize();

    const spread = getEffectiveSpread(def, slot.attachments, this.aiming);
    const antiGhostMult = getEffectiveAntiGhostMult(def, slot.attachments);

    for (let p = 0; p < def.pellets; p++) {
      const dir = baseDir.clone();
      if (spread > 0) {
        dir.x += (Math.random() - 0.5) * spread * 2;
        dir.y += (Math.random() - 0.5) * spread * 1.4;
        dir.z += (Math.random() - 0.5) * spread * 2;
        dir.normalize();
      }

      // Raymarch hit detection against walls, monsters, and enemy bots
      let bestDist = def.range;
      let hitKind: 'none' | 'wall' | 'monster' | 'bot' = 'none';
      let hitMonster: MonsterEntity | null = null;
      let hitBot: BotSurvivor | null = null;
      let headshot = false;

      // Wall clipping distance
      const wallStep = 1.25;
      for (let d = wallStep; d < bestDist; d += wallStep) {
        const sx = origin.x + dir.x * d;
        const sy = origin.y + dir.y * d;
        const sz = origin.z + dir.z * d;
        if (sy <= getWalkableHeightAt(sx, sz) + 0.05) {
          bestDist = d;
          hitKind = 'wall';
          break;
        }
        let blocked = false;
        for (let i = 0; i < this.world.colliders.length; i++) {
          const c = this.world.colliders[i];
          if (sx >= c.minX && sx <= c.maxX && sz >= c.minZ && sz <= c.maxZ && sy <= (c.height ?? 4)) {
            blocked = true;
            break;
          }
        }
        if (blocked) {
          bestDist = d;
          hitKind = 'wall';
          break;
        }
      }

      // Check Monsters
      for (const m of this.monsters) {
        if (!m.alive) continue;
        const radius = m.isBoss ? 1.15 : 0.72;
        const hitH = m.isBoss ? 3.2 : 2.1;
        const my = getWalkableHeightAt(m.x, m.z);
        const t = this.raySphereDist(origin, dir, m.x, my + hitH * 0.5, m.z, radius);
        if (t !== null && t < bestDist) {
          bestDist = t;
          hitKind = 'monster';
          hitMonster = m;
          const hy = origin.y + dir.y * t;
          headshot = hy > hitH * 0.74;
        }
      }

      // Check Enemy AI Survivors
      for (const b of this.bots) {
        if (!b.alive || b.isTeammate) continue;
        const by = getWalkableHeightAt(b.x, b.z);
        const t = this.raySphereDist(origin, dir, b.x, by + 1.0, b.z, 0.58);
        if (t !== null && t < bestDist) {
          bestDist = t;
          hitKind = 'bot';
          hitBot = b;
          const hy = origin.y + dir.y * t;
          headshot = hy > 1.45;
        }
      }

      const end = origin.clone().addScaledVector(dir, bestDist);
      if (def.category !== 'melee') {
        const muzzlePos = origin.clone().addScaledVector(dir, 0.85);
        muzzlePos.y -= 0.14;
        this.spawnTracer(muzzlePos, end, def.category === 'anti_ghost' ? 0x22d3ee : 0xffe09c);
      }

      if (hitKind === 'monster' && hitMonster) {
        const dmg = Math.round(def.damage * (headshot ? def.headshotMult : 1) * antiGhostMult * hitMonster.ghostWeakness);
        this.damageMonster(hitMonster, dmg, headshot, def.shortName);
        this.spawnBurst(end.x, end.y, end.z, 0x38bdf8, 0.55, 0.2);
      } else if (hitKind === 'bot' && hitBot) {
        const dmg = Math.round(def.damage * (headshot ? def.headshotMult : 1));
        this.damageBot(hitBot, dmg, headshot, def.shortName);
        this.spawnBurst(end.x, end.y, end.z, 0xef4444, 0.5, 0.18);
      } else if (hitKind === 'wall') {
        this.spawnBurst(end.x, end.y, end.z, 0xd4d4d8, 0.28, 0.14);
      }
    }
  }

  private raySphereDist(
    o: THREE.Vector3,
    d: THREE.Vector3,
    cx: number,
    cy: number,
    cz: number,
    r: number
  ): number | null {
    const ocX = o.x - cx;
    const ocY = o.y - cy;
    const ocZ = o.z - cz;
    const proj = -(ocX * d.x + ocY * d.y + ocZ * d.z);
    if (proj < 0) return null;
    const closestSq = ocX * ocX + ocY * ocY + ocZ * ocZ - proj * proj;
    if (closestSq > r * r) return null;
    return Math.max(0.2, proj - Math.sqrt(r * r - closestSq));
  }

  private damageMonster(m: MonsterEntity, rawDamage: number, headshot: boolean, weaponName: string): void {
    if (!m.alive) return;
    const mitigated = Math.max(1, rawDamage - Math.floor(m.armor * 0.18));
    m.hp = Math.max(0, m.hp - mitigated);
    m.armor = Math.max(0, m.armor - Math.floor(rawDamage * 0.2));
    m.hitFlash = 1.0;
    this.damageDealt += mitigated;
    this.hitMarker = 1.0;
    if (headshot) this.headshots += 1;

    if (m.hp <= 0) {
      m.alive = false;
      m.rig.root.visible = false;
      this.monsterKills += 1;
      this.killMarker = 1.0;
      const coreDrop = m.isBoss ? 75 : 22;
      this.ghostCoresEarned += coreDrop;
      this.xpEarned += m.isBoss ? 220 : 65;
      this.audio.playHitMarker(true);
      this.audio.playMonsterDeath();
      this.spawnBurst(m.x, 1.2, m.z, m.isBoss ? 0xf97316 : 0x22d3ee, m.isBoss ? 3.2 : 1.5, 0.45);
      this.pushKillFeed('You', m.name, weaponName, true, true);

      // Drop loot orb on ground
      this.spawnLootObject({
        id: `drop_${this.lootSeq++}`,
        x: m.x,
        z: m.z,
        kind: m.isBoss ? 'weapon' : 'ghost_core',
        weaponId: m.isBoss ? 'exorcist_coil' : undefined,
        amount: coreDrop,
        rarity: m.isBoss ? 'legendary' : 'rare',
        label: m.isBoss ? 'Arc Exorcist Rifle' : `Ghost Core (+${coreDrop})`,
      });
      if (this.mode === 'training') {
        setTimeout(() => {
          if (this.disposed) return;
          m.hp = m.maxHp;
          m.alive = true;
          m.rig.root.visible = true;
        }, 2500);
      }
    } else {
      this.audio.playHitMarker(false);
    }
  }

  private damageBot(b: BotSurvivor, rawDamage: number, headshot: boolean, weaponName: string): void {
    if (!b.alive) return;
    let rem = rawDamage;
    if (b.armor > 0) {
      const absorbed = Math.min(b.armor, Math.round(rem * 0.45));
      b.armor -= absorbed;
      rem -= absorbed;
    }
    b.hp = Math.max(0, b.hp - rem);
    this.damageDealt += rem;
    this.hitMarker = 1.0;
    if (headshot) this.headshots += 1;

    if (b.hp <= 0) {
      b.alive = false;
      b.rig.root.visible = false;
      this.kills += 1;
      this.killMarker = 1.0;
      this.ghostCoresEarned += 18;
      this.xpEarned += 95;
      this.audio.playHitMarker(true);
      this.pushKillFeed('You', b.name, weaponName, false, true);
      // Drop ammo & medkit
      this.spawnLootObject({
        id: `loot_bot_${this.lootSeq++}`,
        x: b.x,
        z: b.z,
        kind: Math.random() > 0.45 ? 'ammo' : 'medkit',
        amount: 2,
        rarity: 'uncommon',
        label: Math.random() > 0.45 ? 'Looted Ammo' : 'Field Medkit',
      });
    } else {
      this.audio.playHitMarker(false);
    }
  }

  private damagePlayer(raw: number, source: string): void {
    if (this.matchEnded || this.mode === 'training') return;
    if (this.spawnShield > 0 && source !== 'The Cursed Zone') return;
    const ch = CHARACTER_MAP[this.saveSnapshot.selectedCharacter] ?? CHARACTER_MAP.vex;
    const resMult = Math.max(0.45, 1 - (this.saveSnapshot.upgrades.resistance ?? 0) * 0.06);
    const skillMult = ch.id === 'dante' && this.skillActiveTimer > 0 ? 0.6 : 1.0;
    let dmg = Math.max(1, Math.round(raw * resMult * skillMult));
    if (this.armor > 0) {
      const abs = Math.min(this.armor, Math.round(dmg * 0.42));
      this.armor -= abs;
      dmg -= abs;
    }
    this.health = Math.max(0, this.health - dmg);
    this.hurtFlash = 1.0;
    this.camShake = Math.max(this.camShake, 0.55);
    this.audio.playHurt();
    if (this.health <= 0) {
      const aliveEnemies = this.bots.filter((b) => b.alive && !b.isTeammate).length;
      this.finishMatch(false, aliveEnemies + 1, source);
    }
  }

  private finishMatch(victory: boolean, placement: number, causeOfDeath?: string): void {
    if (this.matchEnded) return;
    this.matchEnded = true;
    this.firingHeld = false;
    this.audio.playOutcome(victory ? 'extracted' : 'died');
    const modeDef = GAME_MODES.find((m) => m.id === this.mode);
    const baseXp = victory ? 320 : Math.max(45, (50 - placement) * 6);
    const totalXp = Math.round((this.xpEarned + baseXp) * (modeDef?.xpMult ?? 1));
    const totalCores = this.ghostCoresEarned + (victory ? 65 : 10);

    this.callbacks.onMatchEnded({
      matchId: this.matchId,
      mode: this.mode,
      placement,
      totalPlayers: this.totalPlayers,
      victory,
      playerKills: this.kills,
      monsterKills: this.monsterKills,
      damageDealt: this.damageDealt,
      survivalSeconds: Math.floor(this.matchElapsed),
      headshots: this.headshots,
      revives: this.revives,
      diamondCarried: this.diamondCarried,
      diamondValue: this.diamondValue,
      ghostCoresEarned: totalCores,
      xpEarned: totalXp,
      causeOfDeath,
      isOfflineBots: true,
    });
  }

  /** Camera yaw with the longest unobstructed view from the player's position. */
  private mostOpenYaw(): number {
    let bestYaw = 0;
    let bestOpen = -1;
    for (let k = 0; k < 16; k++) {
      const yaw = (k * Math.PI) / 8;
      let open = 0;
      // Sum the clear length of the view ray and of the camera boom behind
      for (const dir of [yaw - 0.25, yaw, yaw + 0.25, yaw + Math.PI]) {
        const max = dir === yaw + Math.PI ? 5 : 30;
        let d = 1;
        while (d < max) {
          const x = this.px - Math.sin(dir) * d;
          const z = this.pz - Math.cos(dir) * d;
          if (getBangladeshTerrainHeight(x, z) < 0) break;
          if (this.world.colliders.some((c) => x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ)) break;
          d += 1;
        }
        open += dir === yaw + Math.PI ? d * 4 : d;
      }
      if (open > bestOpen) {
        bestOpen = open;
        bestYaw = yaw;
      }
    }
    return bestYaw;
  }

  private clearCameraDistance(rx: number, rz: number, lx: number, lz: number, want: number): number {
    for (let d = 0.6; d <= want; d += 0.3) {
      const x = this.px + rx - lx * d;
      const z = this.pz + rz - lz * d;
      for (const c of this.world.colliders) {
        if (x > c.minX - 0.15 && x < c.maxX + 0.15 && z > c.minZ - 0.15 && z < c.maxZ + 0.15) {
          return Math.max(0.7, d - 0.35);
        }
      }
    }
    return want;
  }

  private resolveCircle(x: number, z: number, r: number): { x: number; z: number } {
    let rx = THREE.MathUtils.clamp(x, -162 + r, 162 - r);
    let rz = THREE.MathUtils.clamp(z, -192 + r, 192 - r);
    for (let i = 0; i < this.world.colliders.length; i++) {
      const c = this.world.colliders[i];
      const cx = THREE.MathUtils.clamp(rx, c.minX, c.maxX);
      const cz = THREE.MathUtils.clamp(rz, c.minZ, c.maxZ);
      const dx = rx - cx;
      const dz = rz - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        const d = Math.sqrt(d2);
        if (d > 0.0001) {
          rx += (dx / d) * (r - d);
          rz += (dz / d) * (r - d);
        } else {
          rx = c.minX - r;
        }
      }
    }
    return { x: rx, z: rz };
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.applyPixelRatio(this.settings.graphicsQuality);
    if (this.composer) {
      this.composer.setSize(w, h);
      this.bloomPass?.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    this.keys.add(e.code);
    if (this.screen !== 'playing') return;
    if (e.code === 'KeyR') this.triggerReload();
    else if (e.code === 'KeyE') this.triggerInteract();
    else if (e.code === 'KeyG') this.throwGrenade();
    else if (e.code === 'KeyQ') this.useMedkit();
    else if (e.code === 'KeyX') this.triggerSkill();
    else if (e.code === 'KeyC' || e.code === 'ControlLeft') this.toggleCrouch();
    else if (e.code === 'Space') {
      e.preventDefault();
      this.triggerJump();
    } else if (e.code === 'Digit1') this.switchSlot(0);
    else if (e.code === 'Digit2') this.switchSlot(1);
    else if (e.code === 'Digit3') this.switchSlot(2);
    else if (e.code === 'KeyV') this.toggleCameraMode();
    else if (e.code === 'KeyM') this.callbacks.onToggleModal('map');
    else if (e.code === 'KeyI' || e.code === 'Tab') {
      e.preventDefault();
      this.callbacks.onToggleModal('inventory');
    } else if (e.code === 'Escape') this.callbacks.onPauseRequested();
  }

  private releaseInputs = (): void => {
    this.keys.clear();
    this.joystick.x = 0;
    this.joystick.y = 0;
    this.touchSprint = false;
    this.firingHeld = false;
    this.lookPointerId = null;
  };

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleMouseDown(e: MouseEvent): void {
    if (this.screen !== 'playing') return;
    if (e.button === 0) {
      this.setFiring(true);
    } else if (e.button === 2) {
      this.setAiming(true);
    }
  }

  private handleMouseUp(e: MouseEvent): void {
    if (e.button === 0) this.setFiring(false);
    else if (e.button === 2) this.setAiming(false);
  }

  private handlePointerDown(e: PointerEvent): void {
    this.audio.unlock();
    if (this.screen === 'menu') {
      this.lobbyDragPtr = e.pointerId;
      this.lobbyAutoSpin = false;
      this.lastPX = e.clientX;
      return;
    }
    if (this.screen !== 'playing') return;
    if (this.lookPointerId === null && (e.pointerType === 'touch' || e.pointerType === 'mouse')) {
      this.lookPointerId = e.pointerId;
      this.lastPX = e.clientX;
      this.lastPY = e.clientY;
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    if (this.screen === 'menu' && e.pointerId === this.lobbyDragPtr) {
      const dx = e.clientX - this.lastPX;
      this.lastPX = e.clientX;
      this.lobbyOrbit -= dx * 0.008;
      return;
    }
    if (this.screen !== 'playing' || e.pointerId !== this.lookPointerId) return;
    const dx = e.clientX - this.lastPX;
    const dy = e.clientY - this.lastPY;
    this.lastPX = e.clientX;
    this.lastPY = e.clientY;
    const sens = 0.0046 * this.settings.cameraSensitivity * (this.aiming ? this.settings.adsSensitivity : 1);
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, -0.58, 0.72);
  }

  private handlePointerUp(e: PointerEvent): void {
    if (e.pointerId === this.lobbyDragPtr) this.lobbyDragPtr = null;
    if (e.pointerId === this.lookPointerId) this.lookPointerId = null;
  }

  public adjustLookDelta(dx: number, dy: number): void {
    if (this.screen !== 'playing') return;
    const sens = 0.0048 * this.settings.cameraSensitivity * (this.aiming ? this.settings.adsSensitivity : 1);
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, -0.58, 0.72);
  }

  private showToast(text: string): void {
    this.toastText = text;
    this.toastTimer = 3.0;
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed || this.hiddenPaused) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextFrame(): void {
    if (this.disposed || this.hiddenPaused) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private tick(): void {
    if (this.disposed || this.hiddenPaused) return;
    if (!this.isSoftwareGl && this.settings.fpsCap > 0) {
      const nowMs = performance.now();
      const minFrameMs = 1000 / this.settings.fpsCap - 1.5;
      if (this.lastFrameRenderMs > 0 && nowMs - this.lastFrameRenderMs < minFrameMs) {
        this.scheduleNextFrame();
        return;
      }
      this.lastFrameRenderMs = nowMs;
    }
    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.08);
    if (this.screen === 'playing') this.adaptResolution(rawDt);
    const elapsed = this.clock.elapsedTime;

    this.updateLightsAndEffects(dt, elapsed);

    if (this.screen === 'playing' && !this.matchEnded) {
      this.updatePlaying(dt, elapsed);
      // Track tight shadow camera frustum snapped to texel grid (eliminates shadow crawling/shimmer glitches!)
      if (this.sunKey.castShadow) {
        const sDir = this.waterSky.sunDir;
        const smSize = this.sunKey.shadow.mapSize.x || 1024;
        const texelWorld = 130 / smSize;
        const snappedX = Math.round(this.px / texelWorld) * texelWorld;
        const snappedZ = Math.round(this.pz / texelWorld) * texelWorld;
        this.sunKey.position.set(snappedX + sDir.x * 110, sDir.y * 110, snappedZ + sDir.z * 110);
        this.sunKey.target.position.set(snappedX, 0, snappedZ);
      }
      // Smoothly interpolate live remote multiplayer survivor avatars with safe height clamping
      for (const rp of this.remotePlayers.values()) {
        const prevX = rp.x;
        const prevZ = rp.z;
        const k = 1 - Math.exp(-12 * dt);
        if (Number.isFinite(rp.targetX)) rp.x += (rp.targetX - rp.x) * k;
        if (Number.isFinite(rp.targetZ)) rp.z += (rp.targetZ - rp.z) * k;
        const floorY = getWalkableHeightAt(rp.x, rp.z);
        const safeTargetY = Number.isFinite(rp.targetY) ? Math.max(floorY - 0.1, rp.targetY) : floorY;
        rp.y += (safeTargetY - rp.y) * k;
        rp.yaw += Math.atan2(Math.sin(rp.targetYaw - rp.yaw), Math.cos(rp.targetYaw - rp.yaw)) * k;
        rp.speed = Math.hypot(rp.x - prevX, rp.z - prevZ) / Math.max(dt, 0.001);
        rp.rig.root.position.set(rp.x, rp.y, rp.z);
        rp.rig.root.rotation.y = rp.yaw;
        rp.rig.root.visible = rp.alive;
        updateHumanoidAnimation(rp.rig, {
          dt,
          elapsed,
          speed: rp.speed,
          sprinting: rp.speed > 5.2,
          crouching: false,
          grounded: true,
          aiming: false,
          swimming: rp.y < -0.15,
          reloading: false,
          healing: false,
          dead: !rp.alive,
          pitch: 0,
        });
      }
    } else {
      this.updateLobbyCamera(dt, elapsed);
      for (const rp of this.remotePlayers.values()) rp.rig.root.visible = false;
    }

    if (
      this.composer &&
      !this.isSoftwareGl &&
      (this.settings.graphicsQuality === 'high' || this.settings.graphicsQuality === 'ultra')
    ) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    this.hudTimer += dt;
    if (this.hudTimer >= 0.09 && this.screen === 'playing') {
      this.hudTimer = 0;
      this.emitHudSnapshot();
    }

    this.scheduleNextFrame();
  }

  private updateLightsAndEffects(dt: number, elapsed: number): void {
    for (const fl of this.world.flickerLights) {
      const w = Math.sin(elapsed * fl.rate + fl.phase) * Math.sin(elapsed * fl.rate * 2.7);
      fl.light.intensity = fl.base * (w > 0.7 ? 0.25 : 1.0);
    }
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) {
        this.muzzleFlashMesh.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.ttl -= dt;
      if (t.ttl <= 0) {
        this.scene.remove(t.line);
        t.line.geometry.dispose();
        (t.line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      } else {
        (t.line.material as THREE.LineBasicMaterial).opacity = t.ttl / t.maxTtl;
      }
    }
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.ttl -= dt;
      if (b.ttl <= 0) {
        this.scene.remove(b.mesh);
        (b.mesh.material as THREE.Material).dispose();
        this.bursts.splice(i, 1);
      } else {
        const k = 1 - b.ttl / b.maxTtl;
        b.mesh.scale.setScalar(1 + k * b.maxScale * 2.2);
        (b.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.85;
      }
    }
    // Storm lightning flash cycle
    if (this.settings.dayNightMode === 'storm') {
      this.lightningCd -= dt;
      if (this.lightningCd <= 0) {
        this.lightningBoost = 1.0;
        this.lightningCd = 5.5 + Math.random() * 8.5;
      }
      this.lightningBoost = Math.max(0, this.lightningBoost - dt * 3.8);
    } else {
      this.lightningBoost = 0;
    }

    const focusX = this.screen === 'playing' ? this.px : 0;
    const focusZ = this.screen === 'playing' ? this.pz : 0;
    this.waterSky.update(elapsed, dt, focusX, focusZ, this.lightningBoost);

    if (this.screen === 'playing') {
      const viewDist =
        this.settings.graphicsQuality === 'low'
          ? 115
          : this.settings.graphicsQuality === 'medium'
          ? 155
          : this.settings.graphicsQuality === 'high'
          ? 220
          : 280;
      this.world.updateWorld(elapsed, this.px, this.pz, viewDist);
      for (const entry of this.squadLobbyRigs.values()) entry.rig.root.visible = false;
    } else {
      this.lobby.update(elapsed);
    }

    for (const l of this.loots) {
      if (!l.collected) l.mesh.rotation.y += dt * 1.4;
    }
  }

  private updateLobbyCamera(dt: number, elapsed: number): void {
    if (this.lobbyAutoSpin) this.lobbyOrbit += dt * (this.squadLobbyRigs.size > 0 ? 0.08 : 0.14);

    // Determine local player's assigned slot (0 when solo or host)
    const localMember = this.squadLobbyLocalId
      ? this.squadLobbyMembers.find((m) => m.playerId === this.squadLobbyLocalId)
      : undefined;
    const localSlotIdx = localMember ? Math.max(0, Math.min(3, localMember.slotIndex)) : 0;
    const localSlotPos = this.lobby.squadSlots[localSlotIdx] ?? this.lobby.daisCenter;

    this.playerRig.root.visible = true;
    this.playerRig.root.position.copy(localSlotPos);
    this.playerRig.root.rotation.y = Math.sin(elapsed * 0.42) * 0.14;
    updateHumanoidAnimation(this.playerRig, {
      dt,
      elapsed,
      speed: 0,
      sprinting: false,
      crouching: false,
      grounded: true,
      aiming: false,
      swimming: false,
      reloading: false,
      healing: false,
      dead: false,
      pitch: 0,
    });

    // Position and animate every real connected remote squad member on their podium slot
    let phase = 1.2;
    for (const entry of this.squadLobbyRigs.values()) {
      const slotPos = this.lobby.squadSlots[Math.max(0, Math.min(3, entry.slotIndex))] ?? this.lobby.daisCenter;
      entry.rig.root.visible = true;
      entry.rig.root.position.copy(slotPos);
      entry.rig.root.rotation.y = (entry.slotIndex === 2 ? -0.22 : 0.2) + Math.sin(elapsed * 0.36 + phase) * 0.08;
      updateHumanoidAnimation(entry.rig, {
        dt,
        elapsed: elapsed + phase,
        speed: 0,
        sprinting: false,
        crouching: false,
        grounded: true,
        aiming: entry.ready,
        swimming: false,
        reloading: false,
        healing: false,
        dead: false,
        pitch: 0,
      });
      phase += 1.4;
    }

    // Smooth, subtle cinematic sway showing all 4 side-by-side full-body positions head-to-feet
    const aspect = this.camera.aspect || 16 / 9;
    const widthBoost = aspect < 1.35 ? (1.35 - aspect) * 4.2 : 0;
    const dist = 7.45 + widthBoost;
    const camAngle = Math.sin(this.lobbyOrbit) * 0.12;
    this.camera.position.set(
      Math.sin(camAngle) * dist,
      this.lobby.daisCenter.y + 1.58,
      Math.cos(camAngle) * dist + 0.35
    );
    this.camera.lookAt(0, this.lobby.daisCenter.y + 0.96, 0.12);

    // Emit 3D-to-2D projected positions (~20 Hz) so usernames & + INVITE float cleanly over each slot
    this.lobbyProjTimer += dt;
    if (this.callbacks.onLobbySlotsProjected && this.lobbyProjTimer >= 0.05) {
      this.lobbyProjTimer = 0;
      const projected = this.lobby.squadSlots.map((slotPos, slotIndex) => {
        this.lobbyProjVec.set(slotPos.x, slotPos.y + 2.02, slotPos.z);
        this.lobbyProjVec.project(this.camera);
        const headX = (this.lobbyProjVec.x * 0.5 + 0.5) * 100;
        const headY = (-this.lobbyProjVec.y * 0.5 + 0.5) * 100;
        const visible = this.lobbyProjVec.z >= -1 && this.lobbyProjVec.z <= 1;

        this.lobbyProjVec.set(slotPos.x, slotPos.y, slotPos.z);
        this.lobbyProjVec.project(this.camera);
        const feetY = (-this.lobbyProjVec.y * 0.5 + 0.5) * 100;

        return { slotIndex, xPct: headX, yHeadPct: headY, yFeetPct: feetY, visible };
      });
      this.callbacks.onLobbySlotsProjected(projected);
    }
  }

  private updatePlaying(dt: number, elapsed: number): void {
    this.matchElapsed += dt;
    if (this.spawnShield > 0) this.spawnShield -= dt;
    if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);
    if (this.hitMarker > 0) this.hitMarker = Math.max(0, this.hitMarker - dt * 5);
    if (this.killMarker > 0) this.killMarker = Math.max(0, this.killMarker - dt * 2.5);
    if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.2);
    if (this.camShake > 0) this.camShake = Math.max(0, this.camShake - dt * 4);
    if (this.fireCd > 0) this.fireCd = Math.max(0, this.fireCd - dt);
    if (this.skillCooldown > 0) this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    if (this.skillActiveTimer > 0) {
      this.skillActiveTimer = Math.max(0, this.skillActiveTimer - dt);
      if (this.skillActiveTimer <= 0) this.scanActive = false;
    }

    // Kill feed TTL
    for (let i = this.killFeed.length - 1; i >= 0; i--) {
      this.killFeed[i].ttl -= dt;
      if (this.killFeed[i].ttl <= 0) this.killFeed.splice(i, 1);
    }

    // Reload tick
    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        const slot = this.weaponSlots[this.activeSlot];
        if (slot) {
          const def = WEAPON_CATALOG[slot.weaponId];
          const maxMag = getEffectiveMagSize(def, slot.attachments);
          const needed = maxMag - slot.ammoInMag;
          if (this.mode === 'training') {
            slot.ammoInMag = maxMag;
          } else {
            const take = Math.min(needed, this.ammoReserves[def.ammoType] ?? 0);
            slot.ammoInMag += take;
            this.ammoReserves[def.ammoType] -= take;
          }
        }
      }
    }

    if (this.firingHeld || this.aiming) this.applyAimAssist(dt);

    // Hold-to-fire automatic weapons
    if (this.firingHeld) {
      const slot = this.weaponSlots[this.activeSlot];
      if (slot && WEAPON_CATALOG[slot.weaponId]?.auto) this.tryFireWeapon();
    }

    // --- MOVEMENT ---
    let fwd = 0;
    let right = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fwd += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fwd -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) right += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) right -= 1;
    fwd += this.joystick.y;
    right += this.joystick.x;
    const len = Math.hypot(fwd, right);
    const moving = len > 0.08;
    if (len > 1) {
      fwd /= len;
      right /= len;
    }

    this.sprinting =
      (this.keys.has('ShiftLeft') || this.touchSprint || len > 0.92) &&
      moving &&
      !this.crouching &&
      !this.aiming &&
      this.stamina > 2;

    const ch = CHARACTER_MAP[this.saveSnapshot.selectedCharacter] ?? CHARACTER_MAP.vex;
    const speedMult = 1 + (this.saveSnapshot.upgrades.speed ?? 0) * 0.05 + ch.baseSpeedBonus;
    const baseSpd = this.crouching ? 3.2 : this.aiming ? 3.8 : this.sprinting ? 8.2 : 5.4;
    const spd = baseSpd * speedMult;

    if (this.sprinting) this.stamina = Math.max(0, this.stamina - 18 * dt);
    else this.stamina = Math.min(this.maxStamina, this.stamina + 20 * dt);

    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    const vx = (-sinY * fwd + cosY * right) * spd;
    const vz = (-cosY * fwd - sinY * right) * spd;
    const walled = this.resolveCircle(this.px + vx * dt, this.pz + vz * dt, 0.44);
    const res = resolveBridgeRails(this.px, this.pz, walled.x, walled.z, this.py, 0.44);
    this.px = res.x;
    this.pz = res.z;

    if (this.healingAnimTimer > 0) this.healingAnimTimer = Math.max(0, this.healingAnimTimer - dt);

    // Terrain & bridge elevation + swimming detection
    const bridgeH = getBridgeDeckHeightAt(this.px, this.pz, this.py);
    const terrainH = getBangladeshTerrainHeight(this.px, this.pz);
    const groundY = bridgeH !== null && bridgeH > terrainH ? bridgeH : terrainH;
    this.swimming = bridgeH === null && terrainH < -0.25;

    if (this.swimming) {
      this.py = THREE.MathUtils.lerp(this.py, -0.35, Math.min(1, dt * 8));
      this.pvy = 0;
      this.grounded = true;
    } else if (!this.grounded) {
      this.pvy -= 16 * dt;
      this.py += this.pvy * dt;
      if (this.py <= groundY) {
        this.py = groundY;
        this.pvy = 0;
        this.grounded = true;
        this.playerRig.animState.landSquash = 0.9;
      }
    } else {
      this.py = groundY;
    }

    // Smooth cover detection near barricades
    this.inCover = this.world.coverSpots.some((s) => Math.hypot(this.px - s.x, this.pz - s.z) < 2.2) && this.crouching;

    this.pyaw = this.camYaw;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.pyaw;
    this.playerRig.root.visible = this.settings.cameraMode === 'third-person';
    updateHumanoidAnimation(this.playerRig, {
      dt,
      elapsed,
      speed: moving ? spd * (this.swimming ? 0.55 : 1.0) : 0,
      sprinting: this.sprinting && !this.swimming,
      crouching: this.crouching && !this.swimming,
      grounded: this.grounded,
      aiming: this.aiming,
      swimming: this.swimming,
      reloading: this.reloading,
      healing: this.healingAnimTimer > 0,
      dead: this.health <= 0,
      pitch: this.camPitch,
    });

    // Muzzle world position
    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    this.muzzleFlashMesh.position.set(this.px + fwdX * 0.9, this.py + 1.35, this.pz + fwdZ * 0.9);
    this.muzzleLight.position.copy(this.muzzleFlashMesh.position);

    // --- THIRD-PERSON / FIRST-PERSON SHOOTER CAMERA (terrain-safe!) ---
    const targetFov = this.aiming ? 44 : this.sprinting ? 70 : 62;
    if (Math.abs(this.camera.fov - targetFov) > 0.15) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, dt);
      this.camera.updateProjectionMatrix();
    }
    const eyeY = this.py + (this.crouching ? 1.15 : 1.62);
    const lx = -Math.sin(this.camYaw) * Math.cos(this.camPitch);
    const ly = -Math.sin(this.camPitch);
    const lz = -Math.cos(this.camYaw) * Math.cos(this.camPitch);

    if (this.settings.cameraMode === 'first-person') {
      this.camera.position.set(this.px, eyeY, this.pz);
      this.camera.lookAt(this.px + lx * 14, eyeY + ly * 14, this.pz + lz * 14);
    } else {
      const wantDist = this.aiming ? 2.15 : 3.75;
      const sideOffset = this.aiming ? 0.72 : 0.65;
      const rx = Math.cos(this.camYaw) * sideOffset;
      const rz = -Math.sin(this.camYaw) * sideOffset;
      // Pull in instantly before a wall, ease back out; follow the player with no lag
      const clear = this.clearCameraDistance(rx, rz, lx, lz, wantDist);
      this.camBoom = clear < this.camBoom ? clear : THREE.MathUtils.damp(this.camBoom, clear, 8, dt);
      const cx = this.px + rx - lx * this.camBoom;
      const cz = this.pz + rz - lz * this.camBoom;
      const camFloor = Math.max(0.15, getWalkableHeightAt(cx, cz, this.py)) + 0.68;
      const cy = Math.max(camFloor, eyeY - ly * this.camBoom + 0.35);
      this.camera.position.set(cx, cy, cz);
      const sh = this.camShake * 0.08;
      this.camera.lookAt(
        this.px + lx * 18 + (Math.random() - 0.5) * sh,
        eyeY + ly * 18 + (Math.random() - 0.5) * sh,
        this.pz + lz * 18
      );
    }

    // --- CURSED ZONE SHRINK ---
    if (this.mode !== 'training') {
      const ph = ZONE_PHASES[Math.min(this.zonePhase, ZONE_PHASES.length - 1)];
      this.zoneTimer -= dt;
      if (this.zoneShrinking) {
        this.zoneRadius = Math.max(ph.radius * 0.68, this.zoneRadius - (this.zoneRadius - this.zoneNextRadius) * (dt / Math.max(1, this.zoneTimer + dt)));
        this.zoneCenterX = THREE.MathUtils.lerp(this.zoneCenterX, this.zoneTargetX, dt * 0.08);
        this.zoneCenterZ = THREE.MathUtils.lerp(this.zoneCenterZ, this.zoneTargetZ, dt * 0.08);
        if (this.zoneTimer <= 0) {
          this.zoneShrinking = false;
          this.zonePhase = Math.min(ZONE_PHASES.length - 1, this.zonePhase + 1);
          const nph = ZONE_PHASES[this.zonePhase];
          this.zoneNextRadius = nph.radius;
          this.zoneTimer = nph.wait;
          this.zoneTargetX = THREE.MathUtils.clamp(this.zoneCenterX + (Math.random() - 0.5) * 32, -80, 80);
          this.zoneTargetZ = THREE.MathUtils.clamp(this.zoneCenterZ + (Math.random() - 0.5) * 36, -95, 95);
        }
      } else if (this.zoneTimer <= 0) {
        this.zoneShrinking = true;
        this.zoneTimer = ph.shrink;
        this.showToast('The Cursed Zone is closing in!');
      }
      this.zoneMesh.position.set(this.zoneCenterX, 22, this.zoneCenterZ);
      this.zoneMesh.scale.set(Math.max(2, this.zoneRadius), 1, Math.max(2, this.zoneRadius));

      const distZone = Math.hypot(this.px - this.zoneCenterX, this.pz - this.zoneCenterZ);
      this.outsideZone = distZone > this.zoneRadius;
      if (this.outsideZone) {
        this.zoneDmgAccum += dt;
        if (this.zoneDmgAccum >= 1.0) {
          this.zoneDmgAccum = 0;
          this.damagePlayer(ph.dmg, 'The Cursed Zone');
        }
      }
    }

    // --- HAUNTED AIRDROP ---
    if (this.mode !== 'training' && this.mode !== 'hospital_extraction') {
      this.airdropTimer -= dt;
      if (!this.airdrop && this.airdropTimer <= 0) {
        const ax = THREE.MathUtils.clamp(this.zoneCenterX + (Math.random() - 0.5) * 44, -120, 120);
        const az = THREE.MathUtils.clamp(this.zoneCenterZ + (Math.random() - 0.5) * 44, -140, 140);
        const mesh = buildAirdropMesh(this.mats.contactShadow);
        const landY = Math.max(0.5, getWalkableHeightAt(ax, az));
        mesh.position.set(ax, landY + 38, az);
        this.scene.add(mesh);
        this.airdrop = { mesh, x: ax, y: landY + 38, z: az, landed: false, opened: false };
        this.airdropTimer = 55;
        this.showToast('Haunted Airdrop descending! Look for the orange beacon.');
      }
      if (this.airdrop && !this.airdrop.landed) {
        const targetY = Math.max(0.5, getWalkableHeightAt(this.airdrop.x, this.airdrop.z));
        this.airdrop.y = Math.max(targetY, this.airdrop.y - dt * 5.2);
        this.airdrop.mesh.position.y = this.airdrop.y;
        if (this.airdrop.y <= targetY + 0.05) this.airdrop.landed = true;
      }
    }

    // --- GRENADE PROJECTILES ---
    for (let i = this.grenadesInFlight.length - 1; i >= 0; i--) {
      const g = this.grenadesInFlight[i];
      g.fuse -= dt;
      g.vy -= 18 * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.z += g.vz * dt;
      const gFloor = getWalkableHeightAt(g.x, g.z, g.y) + 0.14;
      if (g.y < gFloor) {
        g.y = gFloor;
        g.vy *= -0.35;
        g.vx *= 0.65;
        g.vz *= 0.65;
      }
      g.mesh.position.set(g.x, g.y, g.z);
      if (g.fuse <= 0) {
        this.scene.remove(g.mesh);
        g.mesh.geometry.dispose();
        (g.mesh.material as THREE.Material).dispose();
        this.grenadesInFlight.splice(i, 1);
        this.audio.playExplosion();
        this.spawnBurst(g.x, Math.max(0.2, gFloor) + 0.65, g.z, 0xf97316, 4.6, 0.42);
        this.camShake = Math.max(this.camShake, 0.7);
        const blastR = 8.5;
        this.monsters.forEach((m) => {
          if (!m.alive) return;
          const d = Math.hypot(m.x - g.x, m.z - g.z);
          if (d <= blastR) this.damageMonster(m, Math.round(145 * (1 - d / (blastR * 1.2))), false, 'Warding Frag');
        });
        this.bots.forEach((b) => {
          if (!b.alive || b.isTeammate) return;
          const d = Math.hypot(b.x - g.x, b.z - g.z);
          if (d <= blastR) this.damageBot(b, Math.round(110 * (1 - d / (blastR * 1.2))), false, 'Warding Frag');
        });
      }
    }

    // --- UPDATE AI SURVIVOR BOTS & TEAMMATES ---
    let aliveEnemies = 0;
    for (const b of this.bots) {
      if (!b.alive) continue;
      if (!b.isTeammate) aliveEnemies++;
      b.fireCd = Math.max(0, b.fireCd - dt);
      if (b.downed) {
        b.downedTimer -= dt;
        updateHumanoidAnimation(b.rig, {
          dt,
          elapsed,
          speed: 0,
          sprinting: false,
          crouching: true,
          grounded: true,
          aiming: false,
          swimming: false,
          reloading: false,
          healing: true,
          dead: false,
          pitch: 0,
        });
        if (b.downedTimer <= 0) {
          b.alive = false;
          b.rig.root.visible = false;
        }
        continue;
      }

      // Zone damage on bots
      if (this.mode !== 'training' && Math.hypot(b.x - this.zoneCenterX, b.z - this.zoneCenterZ) > this.zoneRadius) {
        b.hp -= 2.2 * dt;
        if (b.hp <= 0) {
          b.alive = false;
          b.rig.root.visible = false;
          this.pushKillFeed('Cursed Zone', b.name, 'Storm', true, false);
          continue;
        }
      }

      // Movement AI
      b.retargetTimer -= dt;
      if (b.isTeammate) {
        const dp = Math.hypot(b.x - this.px, b.z - this.pz);
        if (dp > 8.5) {
          b.targetX = this.px + (Math.random() - 0.5) * 4;
          b.targetZ = this.pz + (Math.random() - 0.5) * 4;
        }
      } else if (b.retargetTimer <= 0) {
        b.retargetTimer = 3.5 + Math.random() * 4;
        const angle = Math.random() * Math.PI * 2;
        const dist = Math.random() * Math.max(8, this.zoneRadius * 0.72);
        b.targetX = this.zoneCenterX + Math.cos(angle) * dist;
        b.targetZ = this.zoneCenterZ + Math.sin(angle) * dist;
      }

      // Find nearest hostile
      let tgtX = b.targetX;
      let tgtZ = b.targetZ;
      let targetKind: 'none' | 'player' | 'bot' | 'monster' = 'none';
      let targetBot: BotSurvivor | null = null;
      let targetMon: MonsterEntity | null = null;
      let nearestDist = b.isTeammate ? 26 : 24;

      if (!b.isTeammate && this.spawnShield <= 0) {
        const dp = Math.hypot(this.px - b.x, this.pz - b.z);
        if (dp < nearestDist) {
          nearestDist = dp;
          targetKind = 'player';
          tgtX = this.px;
          tgtZ = this.pz;
        }
      }
      for (const other of this.bots) {
        if (!other.alive || other.teamId === b.teamId || other.id === b.id) continue;
        const d = Math.hypot(other.x - b.x, other.z - b.z);
        if (d < nearestDist) {
          nearestDist = d;
          targetKind = 'bot';
          targetBot = other;
          tgtX = other.x;
          tgtZ = other.z;
        }
      }
      for (const m of this.monsters) {
        if (!m.alive) continue;
        const d = Math.hypot(m.x - b.x, m.z - b.z);
        if (d < Math.min(18, nearestDist)) {
          nearestDist = d;
          targetKind = 'monster';
          targetMon = m;
          tgtX = m.x;
          tgtZ = m.z;
        }
      }

      // Move
      const dx = tgtX - b.x;
      const dz = tgtZ - b.z;
      const d = Math.hypot(dx, dz);
      const stopDist = targetKind !== 'none' ? 10.5 : 1.5;
      if (d > stopDist) {
        const bSpd = b.isTeammate ? 5.2 : 3.9;
        const walled = this.resolveCircle(b.x + (dx / d) * bSpd * dt, b.z + (dz / d) * bSpd * dt, 0.44);
        const next = resolveBridgeRails(b.x, b.z, walled.x, walled.z, b.rig.root.position.y, 0.44);
        b.x = next.x;
        b.z = next.z;
        b.movingSpeed = bSpd;
      } else {
        b.movingSpeed = 0;
      }
      b.yaw = Math.atan2(-dx, -dz);
      const bGroundY = getWalkableHeightAt(b.x, b.z, b.rig.root.position.y);
      b.rig.root.position.set(b.x, bGroundY, b.z);
      b.rig.root.rotation.y = b.yaw;
      const bVisible = Math.hypot(b.x - this.px, b.z - this.pz) < 115;
      b.rig.root.visible = bVisible;
      if (bVisible) {
        updateHumanoidAnimation(b.rig, {
          dt,
          elapsed,
          speed: b.movingSpeed,
          sprinting: false,
          crouching: false,
          grounded: true,
          aiming: targetKind !== 'none',
          swimming: bGroundY < -0.2,
          reloading: false,
          healing: false,
          dead: false,
          pitch: 0,
        });
      }

      // Bot shooting
      if (targetKind !== 'none' && b.fireCd <= 0 && nearestDist < 25 && this.spawnShield <= 0) {
        b.fireCd = b.isTeammate ? 0.55 : 0.72 + Math.random() * 0.65;
        if (targetKind === 'player' && !b.isTeammate) {
          this.spawnTracer(new THREE.Vector3(b.x, 1.35, b.z), new THREE.Vector3(this.px, 1.25, this.pz), 0xfca5a5);
          if (Math.random() < (this.inCover ? 0.22 : 0.42)) {
            this.damagePlayer(this.mode === 'ranked_survival' ? 11 : 7, b.name);
          }
        } else if (targetKind === 'bot' && targetBot) {
          if (Math.hypot(b.x - this.px, b.z - this.pz) < 42) {
            this.spawnTracer(new THREE.Vector3(b.x, 1.35, b.z), new THREE.Vector3(targetBot.x, 1.25, targetBot.z), 0xfde68a);
          }
          // Bot duels resolve slowly so the match lasts long enough to play
          if (Math.random() < 0.14) {
            targetBot.hp -= 16;
            if (targetBot.hp <= 0) {
              if (targetBot.isTeammate) {
                targetBot.downed = true;
                targetBot.downedTimer = 22;
                targetBot.hp = 1;
                this.showToast(`${targetBot.name} is DOWN! Rush over to revive!`);
              } else {
                targetBot.alive = false;
                targetBot.rig.root.visible = false;
                b.kills++;
                this.pushKillFeed(b.name, targetBot.name, WEAPON_CATALOG[b.weaponId].shortName, false, false);
              }
            }
          }
        } else if (targetKind === 'monster' && targetMon) {
          if (Math.hypot(b.x - this.px, b.z - this.pz) < 42) {
            this.spawnTracer(new THREE.Vector3(b.x, 1.35, b.z), new THREE.Vector3(targetMon.x, 1.25, targetMon.z), 0x67e8f9);
          }
          targetMon.hp -= b.isTeammate ? 14 : 3;
          if (targetMon.hp <= 0) {
            targetMon.alive = false;
            targetMon.rig.root.visible = false;
            this.pushKillFeed(b.name, targetMon.name, WEAPON_CATALOG[b.weaponId].shortName, true, false);
          }
        }
      }

      // Cull distant bot mesh updates smoothly for Android FPS
      b.rig.root.visible = Math.hypot(b.x - this.px, b.z - this.pz) < 115;
    }

    // --- UPDATE KILLABLE MONSTERS ---
    let aliveMonsters = 0;
    for (const m of this.monsters) {
      if (!m.alive) continue;
      aliveMonsters++;
      m.attackCd = Math.max(0, m.attackCd - dt);
      if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt * 5);
      if (m.stunTimer > 0) {
        m.stunTimer -= dt;
        m.rig.body.rotation.z = Math.sin(elapsed * 22) * 0.14;
        continue;
      }
      m.rig.body.rotation.z = 0;

      const dx = this.px - m.x;
      const dz = this.pz - m.z;
      const dist = Math.hypot(dx, dz);
      const chaseRange = m.isBoss ? 36 : 22;

      // Invisible entity shimmer opacity
      if (m.type === 'invisible_entity') {
        const op = this.scanActive || m.hitFlash > 0.1 ? 0.85 : dist < 8 ? 0.55 : 0.2;
        m.rig.root.traverse((o) => {
          const mm = (o as THREE.Mesh).material;
          if (mm instanceof THREE.MeshPhysicalMaterial) mm.opacity = op;
        });
      }

      let tx = m.x;
      let tz = m.z;
      if (dist < chaseRange && this.mode !== 'training' && this.spawnShield <= 0) {
        tx = this.px;
        tz = this.pz;
      } else if (m.patrol.length > 0) {
        const wp = m.patrol[m.patrolIdx % m.patrol.length];
        tx = wp[0];
        tz = wp[1];
        if (Math.hypot(tx - m.x, tz - m.z) < 1.2) m.patrolIdx = (m.patrolIdx + 1) % m.patrol.length;
      }

      const mdx = tx - m.x;
      const mdz = tz - m.z;
      const md = Math.hypot(mdx, mdz);
      if (md > 0.3 && this.mode !== 'training') {
        const mr = m.isBoss ? 0.9 : 0.5;
        const walled = this.resolveCircle(m.x + (mdx / md) * m.speed * dt, m.z + (mdz / md) * m.speed * dt, mr);
        const next = resolveBridgeRails(m.x, m.z, walled.x, walled.z, m.rig.root.position.y, mr);
        m.x = next.x;
        m.z = next.z;
        m.yaw = Math.atan2(-mdx, -mdz);
        m.walkPhase += dt * m.speed * 2.5;
        m.rig.legL.rotation.x = Math.sin(m.walkPhase) * 0.45;
        m.rig.legR.rotation.x = -Math.sin(m.walkPhase) * 0.45;
      }
      m.rig.root.position.set(m.x, getWalkableHeightAt(m.x, m.z, m.rig.root.position.y), m.z);
      m.rig.root.rotation.y = m.yaw;

      if (dist < (m.isBoss ? 2.6 : 1.7) && m.attackCd <= 0 && this.mode !== 'training') {
        m.attackCd = 1.45;
        this.damagePlayer(m.damage, m.name);
      }
    }

    // --- VICTORY / WAVE PROGRESSION ---
    const isBr = this.mode === 'br_solo' || this.mode === 'br_duo' || this.mode === 'br_squad' || this.mode === 'ranked_survival';
    if (isBr && aliveEnemies === 0) {
      this.finishMatch(true, 1);
      return;
    }
    if (this.mode === 'boss_survival' && aliveMonsters === 0) {
      this.finishMatch(true, 1);
      return;
    }
    if (this.mode === 'ghost_hunt' && aliveMonsters === 0) {
      this.waveTimer -= dt;
      if (this.waveNumber >= 4) {
        this.finishMatch(true, 1);
        return;
      }
      if (this.waveTimer <= 0) {
        this.waveNumber += 1;
        this.waveTimer = 10;
        this.spawnGhostWave(this.waveNumber);
      }
    }

    // --- INTERACTION PROMPTS (Loot / Airdrop / Revive) ---
    this.updateInteractables();

    this.audio.update(dt, {
      isPlaying: true,
      moving,
      sprinting: this.sprinting,
      crouching: this.crouching,
      staminaRatio: this.stamina / this.maxStamina,
      fearLevel: this.outsideZone ? 0.8 : 0.15,
      nearestEnemyDist: 24,
    });
  }

  private updateInteractables(): void {
    this.canInteract = false;
    this.promptText = '';
    this.promptSubtext = '';
    this.interactAction = null;

    // 1. Revive downed teammate
    for (const b of this.bots) {
      if (b.isTeammate && b.alive && b.downed) {
        const d = Math.hypot(b.x - this.px, b.z - this.pz);
        if (d < 3.2) {
          this.canInteract = true;
          this.promptText = `Revive ${b.name}`;
          this.promptSubtext = 'Restore teammate (+60 XP)';
          this.interactAction = { type: 'revive', mate: b };
          return;
        }
      }
    }
    // 2. Haunted Airdrop
    if (this.airdrop && this.airdrop.landed && !this.airdrop.opened) {
      if (Math.hypot(this.airdrop.x - this.px, this.airdrop.z - this.pz) < 3.2) {
        this.canInteract = true;
        this.promptText = 'Loot Haunted Airdrop';
        this.promptSubtext = 'Legendary Anti-Ghost Weapon + Armor Lv3';
        this.interactAction = { type: 'airdrop', drop: this.airdrop };
        return;
      }
    }
    // 3. Nearest loot
    let best: ActiveLootItem | null = null;
    let bestD = 2.6;
    for (const l of this.loots) {
      if (l.collected) continue;
      const d = Math.hypot(l.def.x - this.px, l.def.z - this.pz);
      if (d < bestD) {
        bestD = d;
        best = l;
      }
    }
    if (best) {
      this.canInteract = true;
      this.promptText = `Pick up ${best.def.label}`;
      this.promptSubtext = best.def.rarity.toUpperCase();
      this.interactAction = { type: 'loot', item: best };
    }
  }

  private emitHudSnapshot(): void {
    const ch = CHARACTER_MAP[this.saveSnapshot.selectedCharacter] ?? CHARACTER_MAP.vex;
    const aliveBots = this.bots.filter((b) => b.alive && !b.isTeammate).length;
    const aliveMates = this.bots.filter((b) => b.alive && b.isTeammate);
    const activeMon = this.monsters.filter((m) => m.alive);
    const downedMate = aliveMates.find((m) => m.downed);
    const boss = activeMon.find((m) => m.isBoss) ?? null;

    const radar: BrHudSnapshot['radarEntities'] = [];
    const scanR = this.scanActive ? 140 : 48;
    for (const b of this.bots) {
      if (!b.alive) continue;
      if (b.isTeammate) {
        radar.push({ x: b.x, z: b.z, kind: 'teammate', label: b.name });
      } else if (Math.hypot(b.x - this.px, b.z - this.pz) < scanR) {
        radar.push({ x: b.x, z: b.z, kind: 'enemy' });
      }
    }
    for (const m of activeMon) {
      if (Math.hypot(m.x - this.px, m.z - this.pz) < scanR || m.isBoss) {
        radar.push({ x: m.x, z: m.z, kind: m.isBoss ? 'boss' : 'monster' });
      }
    }
    if (this.airdrop && !this.airdrop.opened) {
      radar.push({ x: this.airdrop.x, z: this.airdrop.z, kind: 'airdrop' });
    }
    if (!this.diamondCarried) {
      const dm = this.loots.find((l) => !l.collected && l.def.kind === 'diamond');
      if (dm) radar.push({ x: dm.def.x, z: dm.def.z, kind: 'diamond' });
    }

    const district = getDistrictAt(this.px, this.pz);

    this.callbacks.onHudUpdate({
      mode: this.mode,
      phase: this.matchEnded ? 'ended' : 'active',
      aliveCount: this.mode === 'training' || this.mode === 'ghost_hunt' || this.mode === 'boss_survival' ? 1 + aliveMates.length : aliveBots + 1,
      totalPlayers: this.totalPlayers,
      monstersAlive: activeMon.length,
      kills: this.kills,
      monsterKills: this.monsterKills,
      damageDealt: this.damageDealt,
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      armor: Math.round(this.armor),
      maxArmor: this.maxArmor,
      armorLevel: this.armorLevel,
      stamina: Math.round(this.stamina),
      maxStamina: this.maxStamina,
      crouching: this.crouching,
      sprinting: this.sprinting,
      aiming: this.aiming,
      reloading: this.reloading,
      reloadProgress: this.reloading ? 1 - Math.max(0, this.reloadTimer / Math.max(0.1, this.reloadDuration)) : 0,
      inCover: this.inCover,
      downedTeammate: downedMate
        ? { id: downedMate.id, name: downedMate.name, dist: Math.round(Math.hypot(downedMate.x - this.px, downedMate.z - this.pz)), reviveProgress: 0 }
        : null,
      teammates: aliveMates.map((m) => ({
        id: m.id,
        name: m.name,
        hp: Math.round(m.hp),
        maxHp: m.maxHp,
        downed: m.downed,
        alive: m.alive,
        x: m.x,
        z: m.z,
      })),
      weaponSlots: this.weaponSlots.map((s) => {
        if (!s) return null;
        const d = WEAPON_CATALOG[s.weaponId];
        return {
          weaponId: d.id,
          name: d.name,
          shortName: d.shortName,
          ammoInMag: s.ammoInMag,
          magSize: getEffectiveMagSize(d, s.attachments),
          reserve: this.mode === 'training' ? 999 : this.ammoReserves[d.ammoType] ?? 0,
          attachments: s.attachments,
          category: d.category,
          rarity: d.rarity,
        };
      }),
      activeSlot: this.activeSlot,
      grenades: this.grenades,
      medkits: this.saveSnapshot.inventory.medkit ?? 0,
      ghostSalt: this.saveSnapshot.inventory.ghost_salt ?? 0,
      diamondCarried: this.diamondCarried,
      diamondValue: this.diamondValue,
      ghostCoresEarned: this.ghostCoresEarned,
      skillName: ch.skillName,
      skillCooldown: this.skillCooldown,
      skillMaxCooldown: ch.skillCooldown,
      skillActive: this.skillActiveTimer > 0,
      hitMarker: this.hitMarker,
      killMarker: this.killMarker,
      hurtFlash: this.hurtFlash,
      outsideZone: this.outsideZone,
      zonePhase: this.zonePhase + 1,
      zoneRadius: Math.round(this.zoneRadius),
      zoneNextRadius: Math.round(this.zoneNextRadius),
      zoneCenterX: this.zoneCenterX,
      zoneCenterZ: this.zoneCenterZ,
      zoneTimer: Math.max(0, Math.ceil(this.zoneTimer)),
      zoneShrinking: this.zoneShrinking,
      districtName: district.name,
      playerX: this.px,
      playerZ: this.pz,
      playerYaw: this.camYaw,
      cameraMode: this.settings.cameraMode,
      promptText: this.promptText,
      promptSubtext: this.promptSubtext,
      canInteract: this.canInteract,
      toastText: this.toastTimer > 0 ? this.toastText : '',
      elapsedSeconds: Math.floor(this.matchElapsed),
      killFeed: [...this.killFeed],
      radarEntities: radar,
      airdropActive: Boolean(this.airdrop && !this.airdrop.opened),
      airdropTimer: Math.max(0, Math.ceil(this.airdropTimer)),
      bossInfo: boss
        ? {
            name: boss.name,
            hp: Math.round(boss.hp),
            maxHp: boss.maxHp,
            dist: Math.round(Math.hypot(boss.x - this.px, boss.z - this.pz)),
          }
        : null,
      isOfflineBots: true,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResizeB);
    window.removeEventListener('keydown', this.onKeyDownB);
    window.removeEventListener('keyup', this.onKeyUpB);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDownB);
    window.removeEventListener('pointermove', this.onPointerMoveB);
    window.removeEventListener('pointerup', this.onPointerUpB);
    window.removeEventListener('pointercancel', this.onPointerUpB);
    window.removeEventListener('blur', this.releaseInputs);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDownB);
    window.removeEventListener('mouseup', this.onMouseUpB);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenuB);
    document.removeEventListener('visibilitychange', this.onVisChangeB);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostB);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredB);

    this.clearDynamicEntities();
    this.clearRemotePlayers();
    for (const entry of this.squadLobbyRigs.values()) {
      this.scene.remove(entry.rig.root);
      disposeObjectTree(entry.rig.root, this.sharedMaterials);
    }
    this.squadLobbyRigs.clear();
    disposeObjectTree(this.playerRig.root, this.sharedMaterials);
    this.world.dispose();
    this.lobby.dispose();
    this.waterSky.dispose();
    this.composer?.dispose();
    this.zoneMesh.geometry.dispose();
    (this.zoneMesh.material as THREE.Material).dispose();
    this.sharedBurstGeo.dispose();
    this.muzzleFlashMesh.geometry.dispose();
    (this.muzzleFlashMesh.material as THREE.Material).dispose();
    if (this.scene.environment) {
      this.scene.environment.dispose();
      this.scene.environment = null;
    }
    this.audio.dispose();
    this.mats.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
