import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HorrorAudioEngine } from './audio';
import { getEvolutionTier, ITEM_CATALOG } from './constants';
import {
  buildHospitalWorld,
  getRoomAt,
  type DoorEntity,
  type HospitalWorld,
  type LootSpawnDef,
} from './hospitalMap';
import {
  applyEvolutionTierVisuals,
  buildDiamondMesh,
  buildEnemyRig,
  buildGhostCoreMesh,
  buildLootMesh,
  buildPlayerRig,
  type EnemyRig,
  type PlayerRig,
} from './models';
import { createHospitalMaterials, type HospitalMaterials } from './textures';
import type {
  ActiveRunState,
  CameraMode,
  EnemyTypeId,
  GameScreen,
  GameSettings,
  GraphicsQuality,
  ItemId,
  LiveHudSnapshot,
  SaveData,
} from './types';

interface EnemyState {
  id: string;
  type: EnemyTypeId;
  name: string;
  rig: EnemyRig;
  x: number;
  z: number;
  yaw: number;
  patrol: Array<[number, number]>;
  patrolIdx: number;
  aiState: 'patrol' | 'search' | 'chase' | 'stunned';
  stateTimer: number;
  lastSeenX: number;
  lastSeenZ: number;
  attackCooldown: number;
  walkPhase: number;
  flashBurnTimer: number;
  alertedOnce: boolean;
}

interface ActiveLoot {
  def: LootSpawnDef;
  mesh: THREE.Group;
  collected: boolean;
}

interface EngineCallbacks {
  onHudUpdate: (snap: LiveHudSnapshot) => void;
  onDiamondCollected: (roomId: string) => void;
  onLootCollected: (kind: ItemId | 'ghost_core', amount: number, label: string, roomId: string) => void;
  onRoomDiscovered: (roomId: string, secret: boolean) => void;
  onRunEnded: (outcome: 'extracted' | 'died', stats: {
    diamondCollected: boolean;
    diamondRunValue: number;
    ghostCoresEarned: number;
    xpEarned: number;
    secretsFound: string[];
    survivalSeconds: number;
    causeOfDeath?: string;
  }) => void;
  onPauseRequested: () => void;
  onToggleModal: (panel: 'map' | 'inventory') => void;
  onInventoryConsumed: (itemId: 'medkit' | 'battery' | 'ghost_salt') => void;
  onCameraModeChange: (mode: CameraMode) => void;
}

// Pre-allocated math helpers for zero GC pressure in the loop
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();

const ENEMY_DISPLAY_NAMES: Record<EnemyTypeId, string> = {
  shadow_stalker: 'Shadow Stalker',
  cursed_nurse: 'Cursed Nurse',
  faceless_patient: 'Faceless Patient',
  crawling_creature: 'Crawling Creature',
  the_watcher: 'The Watcher',
  invisible_entity: 'Invisible Entity',
  mutated_experiment: 'Mutated Experiment',
  ancient_demon: 'Ancient Demon',
};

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

function disposeObjectTree(root: THREE.Object3D, sharedMaterials?: Set<THREE.Material>): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh & { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
    if (mesh.geometry) geometries.add(mesh.geometry);
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((m) => {
        if (m && !sharedMaterials?.has(m)) materials.add(m);
      });
    } else if (mesh.material && !sharedMaterials?.has(mesh.material)) {
      materials.add(mesh.material);
    }
  });
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}

export class HorrorGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private mats: HospitalMaterials;
  private world: HospitalWorld;
  private playerRig: PlayerRig;
  private flashlight: THREE.SpotLight;
  private flashlightTarget: THREE.Object3D;
  private audio = new HorrorAudioEngine();
  private clock = new THREE.Clock();

  private frameId = 0;
  private disposed = false;
  private hiddenPaused = false;
  private hudTimer = 0;
  private menuOrbitTime = 0;
  private sharedMaterialSet = new Set<THREE.Material>();

  private screen: GameScreen = 'menu';
  private saveSnapshot: SaveData;
  private settings: GameSettings;

  // Player state
  private px = 0;
  private py = 0;
  private pz = 22;
  private pvy = 0;
  private pyaw = 0; // facing direction (0 = -Z)
  private camYaw = 0;
  private camPitch = 0.2;
  private grounded = true;
  private health = 100;
  private maxHealth = 100;
  private stamina = 100;
  private maxStamina = 100;
  private staminaExhausted = false;
  private battery = 100;
  private flashlightOn = true;
  private crouching = false;
  private sprinting = false;
  private walkPhase = 0;
  private fearLevel = 0;
  private watcherGaze = 0;
  private hurtFlash = 0;
  private saltFlash = 0;
  private cameraShake = 0;
  private ghostSenseActive = false;
  private ghostSenseTimer = 0;
  private ghostSenseCooldown = 0;

  // Run state
  private runDiamondValue = 320;
  private runDiamondCollected = false;
  private runDiamondPos = { x: -22.5, z: -5.5, roomId: 'or_1' };
  private diamondMesh: THREE.Group | null = null;
  private runGhostCores = 0;
  private runXp = 0;
  private runElapsed = 0;
  private extractionProgress = 0;
  private discoveredRooms = new Set<string>(['lobby']);
  private revealedSecretDoors = new Set<string>();
  private secretsFound = new Set<string>();
  private currentRoomId = 'lobby';
  private currentRoomName = 'Main Lobby & Reception';
  private hasWardKey = false;
  private hasLabKey = false;
  private activeLoots: ActiveLoot[] = [];
  private enemies: EnemyState[] = [];
  private runSettled = false;

  // Interaction & feedback
  private promptText = '';
  private promptSubtext = '';
  private canInteract = false;
  private activeInteractTarget:
    | { type: 'door'; door: DoorEntity }
    | { type: 'loot'; loot: ActiveLoot }
    | { type: 'diamond' }
    | { type: 'extract' }
    | null = null;
  private toastText = '';
  private toastTimer = 0;

  // Input state
  private keys = new Set<string>();
  private joystickInput = { x: 0, y: 0 };
  private touchSprint = false;
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private lookPointerId: number | null = null;

  // Dust particles
  private dustPoints: THREE.Points | null = null;

  // Bound event listeners
  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;
  private onVisibilityChangeBound: () => void;

  constructor(container: HTMLElement, initialSave: SaveData, callbacks: EngineCallbacks) {
    this.container = container;
    this.saveSnapshot = initialSave;
    this.settings = { ...initialSave.settings };
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x07090d);
    this.scene.fog = new THREE.FogExp2(0x07090d, 0.044);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(65, w / h, 0.12, 85);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.graphicsQuality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(w, h);
    this.applyQualityPixelRatio(this.settings.graphicsQuality);

    container.appendChild(this.renderer.domElement);

    // Mandatory studio environment reflection map for realistic metal/glass PBR
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Balanced warm/cool ambient + moonlight key + fill
    const hemi = new THREE.HemisphereLight(0x8aa3bd, 0x26292e, 0.62);
    this.scene.add(hemi);

    const moonKey = new THREE.DirectionalLight(0xc2d8f0, 0.55);
    moonKey.position.set(16, 28, 22);
    moonKey.castShadow = !this.isSoftwareGl && this.settings.graphicsQuality === 'high';
    if (moonKey.castShadow) {
      moonKey.shadow.mapSize.set(1024, 1024);
      moonKey.shadow.camera.left = -28;
      moonKey.shadow.camera.right = 28;
      moonKey.shadow.camera.top = 28;
      moonKey.shadow.camera.bottom = -28;
      moonKey.shadow.bias = -0.0005;
      moonKey.shadow.normalBias = 0.02;
    }
    this.scene.add(moonKey);

    this.mats = createHospitalMaterials(this.renderer, this.isSoftwareGl);
    Object.values(this.mats).forEach((val) => {
      if (val instanceof THREE.Material) this.sharedMaterialSet.add(val);
    });
    this.world = buildHospitalWorld(this.mats);
    this.scene.add(this.world.group);

    this.playerRig = buildPlayerRig(this.mats.contactShadow);
    this.scene.add(this.playerRig.root);

    // Player flashlight SpotLight
    this.flashlight = new THREE.SpotLight(0xfff1cf, 28, 26, Math.PI / 5.2, 0.48, 1.45);
    this.flashlight.castShadow = !this.isSoftwareGl && this.settings.graphicsQuality !== 'low';
    if (this.flashlight.castShadow) {
      this.flashlight.shadow.mapSize.set(512, 512);
      this.flashlight.shadow.bias = -0.0004;
    }
    this.flashlightTarget = new THREE.Object3D();
    this.scene.add(this.flashlight);
    this.scene.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Subtle floating dust motes
    this.createDustMotes();

    this.applySaveStats(initialSave);
    this.audio.applySettings(this.settings);
    this.prepareRunWorld(initialSave.activeRun?.diamondSpawnRoom ?? 'or_1', initialSave.activeRun?.diamondValue ?? 320);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.onResizeBound = this.handleResize.bind(this);
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onPointerDownBound = this.handlePointerDown.bind(this);
    this.onPointerMoveBound = this.handlePointerMove.bind(this);
    this.onPointerUpBound = this.handlePointerUp.bind(this);
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
    };
    this.onContextRestoredBound = () => {
      this.clock.getDelta();
      if (!this.hiddenPaused) this.scheduleNextFrame();
    };
    this.onVisibilityChangeBound = () => {
      if (this.disposed) return;
      if (document.hidden) {
        this.hiddenPaused = true;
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

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    window.addEventListener('pointercancel', this.onPointerUpBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);
    document.addEventListener('visibilitychange', this.onVisibilityChangeBound);

    this.clock.getDelta();
    this.tick();
  }

  private createDustMotes(): void {
    const count = 180;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 48;
      positions[i * 3 + 1] = 0.4 + Math.random() * 3.2;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 48;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xaab4be,
      size: 0.06,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.scene.add(this.dustPoints);
  }

  private applyQualityPixelRatio(quality: GraphicsQuality): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      return;
    }
    const dpr = window.devicePixelRatio || 1;
    const cap = quality === 'low' ? 1.0 : quality === 'medium' ? 1.5 : Math.min(2.0, dpr);
    this.renderer.setPixelRatio(Math.min(dpr, cap));
  }

  public syncSave(save: SaveData): void {
    this.saveSnapshot = save;
    this.settings = { ...save.settings };
    this.audio.applySettings(this.settings);
    this.applyQualityPixelRatio(this.settings.graphicsQuality);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.graphicsQuality !== 'low';
    this.flashlight.castShadow = !this.isSoftwareGl && this.settings.graphicsQuality !== 'low';
    this.applySaveStats(save);
  }

  private applySaveStats(save: SaveData): void {
    this.maxHealth = 100 + (save.upgrades.health ?? 0) * 22;
    this.maxStamina = 100 + (save.upgrades.stamina ?? 0) * 20;
    this.health = Math.min(this.health, this.maxHealth);
    this.stamina = Math.min(this.stamina, this.maxStamina);
    const tierInfo = getEvolutionTier(save.upgrades);
    applyEvolutionTierVisuals(this.playerRig, tierInfo.tier);
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    if (screen === 'playing') {
      this.audio.unlock();
      if (!this.hiddenPaused) this.audio.setPaused(false);
      this.clock.getDelta();
    } else if (screen === 'paused') {
      this.audio.setPaused(true);
    } else {
      if (!this.hiddenPaused) this.audio.setPaused(false);
    }
  }

  public startRun(
    diamondRoomId: string,
    diamondValue: number,
    resetPlayer = true,
    restoreState?: ActiveRunState
  ): void {
    this.audio.unlock();
    this.runSettled = false;
    this.runDiamondCollected = Boolean(restoreState?.diamondCollected);
    this.runGhostCores = restoreState?.ghostCoresEarned ?? 0;
    this.runXp = restoreState?.xpEarned ?? 0;
    this.runElapsed = 0;
    this.extractionProgress = 0;
    this.fearLevel = 0;
    this.watcherGaze = 0;
    this.hurtFlash = 0;
    this.saltFlash = 0;
    this.ghostSenseActive = false;
    this.ghostSenseTimer = 0;
    this.ghostSenseCooldown = 0;
    this.discoveredRooms = new Set(
      restoreState?.discoveredRooms?.length ? restoreState.discoveredRooms : ['lobby']
    );
    this.revealedSecretDoors = new Set(restoreState?.revealedSecretDoors ?? []);
    this.secretsFound = new Set(restoreState?.secretsFound ?? []);
    this.hasWardKey = Boolean(restoreState?.hasWardKey) || this.saveSnapshot.inventory.ward_key > 0;
    this.hasLabKey = Boolean(restoreState?.hasLabKey) || this.saveSnapshot.inventory.lab_key > 0;

    if (resetPlayer) {
      this.px = this.world.playerSpawn.x;
      this.py = 0;
      this.pz = this.world.playerSpawn.z;
      this.pvy = 0;
      this.pyaw = this.world.playerSpawn.yaw;
      this.camYaw = this.world.playerSpawn.yaw;
      this.camPitch = 0.2;
      this.health = this.maxHealth;
      this.stamina = this.maxStamina;
      this.staminaExhausted = false;
      this.battery = 100;
      this.flashlightOn = true;
      this.crouching = false;
      this.sprinting = false;
    }

    this.prepareRunWorld(diamondRoomId, diamondValue, restoreState);
    this.setScreen('playing');
    this.showToast(
      restoreState?.diamondCollected
        ? 'Run resumed — Diamond secured. Reach an Extraction Point!'
        : restoreState
          ? 'Run resumed — progress restored.'
          : 'Locate the single Diamond and extract alive.'
    );
    this.emitHudSnapshot();
  }

  private prepareRunWorld(
    diamondRoomId: string,
    diamondValue: number,
    restoreState?: ActiveRunState
  ): void {
    this.runDiamondValue = diamondValue;
    const openedDoorSet = new Set(restoreState?.openedDoors ?? []);
    const revealedSecretSet = new Set(restoreState?.revealedSecretDoors ?? []);
    const collectedLootSet = new Set(restoreState?.collectedLootIds ?? []);

    // Reset doors (preserving restored open/revealed state if resuming)
    this.world.doors.forEach((d) => {
      const isOpen = openedDoorSet.has(d.id);
      d.open = isOpen;
      d.openProgress = isOpen ? 1 : 0;
      d.collider.open = isOpen;
      d.collider.blocksSight = !isOpen;
      d.revealed = !d.isSecret || revealedSecretSet.has(d.id) || isOpen;
      if (d.isSecret) {
        d.mesh.position.x = isOpen ? 2.55 : 0;
        d.mesh.rotation.y = 0;
      } else {
        d.mesh.position.x = 0;
        d.mesh.rotation.y = isOpen ? Math.PI * 0.56 : 0;
      }
    });

    // Dispose and clear old loot meshes
    this.activeLoots.forEach((l) => {
      this.scene.remove(l.mesh);
      disposeObjectTree(l.mesh, this.sharedMaterialSet);
    });
    this.activeLoots = [];
    this.world.lootSpawns.forEach((def) => {
      const mesh =
        def.kind === 'ghost_core'
          ? buildGhostCoreMesh(this.mats.contactShadow)
          : buildLootMesh(def.kind, this.mats.contactShadow);
      const alreadyCollected = collectedLootSet.has(def.id);
      mesh.position.set(def.x, 0, def.z);
      mesh.visible = !alreadyCollected;
      this.scene.add(mesh);
      this.activeLoots.push({ def, mesh, collected: alreadyCollected });
    });

    // Spawn exactly ONE Diamond for this run (hidden if already carried in restored run)
    if (this.diamondMesh) {
      this.scene.remove(this.diamondMesh);
      disposeObjectTree(this.diamondMesh, this.sharedMaterialSet);
      this.diamondMesh = null;
    }
    const chosen =
      this.world.diamondCandidates.find((c) => c.roomId === diamondRoomId) ??
      this.world.diamondCandidates[0];
    this.runDiamondPos = { x: chosen.x, z: chosen.z, roomId: chosen.roomId };
    this.diamondMesh = buildDiamondMesh(this.mats.contactShadow);
    this.diamondMesh.position.set(chosen.x, 0, chosen.z);
    this.diamondMesh.visible = !restoreState?.diamondCollected;
    this.scene.add(this.diamondMesh);

    // Dispose, clear & rebuild enemies
    this.enemies.forEach((e) => {
      this.scene.remove(e.rig.root);
      disposeObjectTree(e.rig.root, this.sharedMaterialSet);
    });
    this.enemies = this.world.enemySpawns.map((sp, i) => {
      const rig = buildEnemyRig(sp.type, this.mats.contactShadow);
      rig.root.position.set(sp.x, 0, sp.z);
      this.scene.add(rig.root);
      return {
        id: `enemy_${i}_${sp.type}`,
        type: sp.type,
        name: ENEMY_DISPLAY_NAMES[sp.type],
        rig,
        x: sp.x,
        z: sp.z,
        yaw: 0,
        patrol: sp.patrol,
        patrolIdx: 0,
        aiState: 'patrol',
        stateTimer: 0,
        lastSeenX: sp.x,
        lastSeenZ: sp.z,
        attackCooldown: 0,
        walkPhase: Math.random() * Math.PI * 2,
        flashBurnTimer: 0,
        alertedOnce: false,
      };
    });
  }

  public setJoystick(x: number, y: number): void {
    const len = Math.hypot(x, y);
    if (len > 1) {
      this.joystickInput.x = x / len;
      this.joystickInput.y = y / len;
    } else {
      this.joystickInput.x = x;
      this.joystickInput.y = y;
    }
  }

  public setTouchSprint(active: boolean): void {
    this.touchSprint = active;
  }

  public toggleCrouch(): void {
    this.crouching = !this.crouching;
  }

  public triggerJump(): void {
    if (this.screen !== 'playing' || !this.grounded) return;
    if (this.stamina < 10) return;
    this.pvy = 5.4;
    this.grounded = false;
    this.crouching = false;
    this.stamina = Math.max(0, this.stamina - 8);
  }

  public toggleFlashlight(): void {
    if (this.screen !== 'playing') return;
    if (!this.flashlightOn && this.battery <= 0.5) {
      this.showToast('Battery depleted — use a Lithium Cell.');
      this.audio.playDoor(true);
      return;
    }
    this.flashlightOn = !this.flashlightOn;
    this.audio.playFlashlightClick(this.flashlightOn);
  }

  public toggleCameraMode(): void {
    const next: CameraMode =
      this.settings.cameraMode === 'third-person' ? 'first-person' : 'third-person';
    this.settings.cameraMode = next;
    this.callbacks.onCameraModeChange(next);
    this.showToast(next === 'first-person' ? 'First-person camera' : 'Third-person camera');
  }

  public triggerGhostSense(): void {
    if (this.screen !== 'playing' || this.ghostSenseCooldown > 0) return;
    this.ghostSenseActive = true;
    this.ghostSenseTimer = 4.5 + (this.saveSnapshot.upgrades.supernatural ?? 0) * 0.8;
    this.ghostSenseCooldown = 14;
    this.audio.playPickup('core');
    this.showToast('Ghost Sense pulsing nearby threats & secrets.');
  }

  public useInventoryItem(itemId: 'medkit' | 'battery' | 'ghost_salt'): boolean {
    if (this.screen !== 'playing') return false;
    if ((this.saveSnapshot.inventory[itemId] ?? 0) <= 0) {
      this.showToast(`No ${ITEM_CATALOG[itemId].name} left.`);
      return false;
    }

    if (itemId === 'medkit') {
      if (this.health >= this.maxHealth) {
        this.showToast('Health is already full.');
        return false;
      }
      this.health = Math.min(this.maxHealth, this.health + 45);
      this.audio.playPickup('item');
      this.showToast('Medkit applied (+45 HP).');
    } else if (itemId === 'battery') {
      this.battery = Math.min(100, this.battery + 55);
      this.flashlightOn = true;
      this.audio.playPickup('item');
      this.showToast('Lithium Cell installed (+55% charge).');
    } else if (itemId === 'ghost_salt') {
      this.saltFlash = 1.0;
      const stunBonus = (this.saveSnapshot.upgrades.strength ?? 0) * 0.7;
      const radius = 8.5 + (this.saveSnapshot.upgrades.strength ?? 0) * 1.1;
      let stunnedCount = 0;
      this.enemies.forEach((e) => {
        const d = Math.hypot(e.x - this.px, e.z - this.pz);
        if (d <= radius && e.type !== 'the_watcher') {
          e.aiState = 'stunned';
          e.stateTimer = 4.2 + stunBonus;
          stunnedCount++;
        }
      });
      this.audio.playSaltPulse();
      this.showToast(
        stunnedCount > 0 ? `Ward pulse stunned ${stunnedCount} entity!` : 'Consecrated Salt dispersed.'
      );
    }

    this.callbacks.onInventoryConsumed(itemId);
    this.emitHudSnapshot();
    return true;
  }

  public triggerInteract(): void {
    if (this.screen !== 'playing' || !this.activeInteractTarget) return;
    const t = this.activeInteractTarget;

    if (t.type === 'door') {
      const door = t.door;
      if (door.lockedBy === 'ward_key' && !this.hasWardKey) {
        this.audio.playDoor(true);
        this.showToast('Locked — find the Ward 304 Brass Key in Patient Ward A.');
        return;
      }
      if (door.lockedBy === 'lab_key' && !this.hasLabKey) {
        this.audio.playDoor(true);
        this.showToast('Locked — find the Sub-Level Keycard in Recovery Wing.');
        return;
      }
      if (door.isSecret && !this.revealedSecretDoors.has(door.id)) {
        this.revealedSecretDoors.add(door.id);
        this.secretsFound.add(door.id);
        this.runGhostCores += 20;
        this.runXp += 65;
        this.callbacks.onRoomDiscovered('secret_tunnel', true);
        this.showToast('Secret tunnel revealed! (+20 Ghost Cores, +65 XP)');
      }
      door.open = !door.open;
      door.collider.open = door.open;
      door.collider.blocksSight = !door.open;
      this.audio.playDoor(false);
    } else if (t.type === 'loot') {
      const loot = t.loot;
      loot.collected = true;
      loot.mesh.visible = false;
      if (loot.def.kind === 'ghost_core') {
        this.runGhostCores += loot.def.amount;
        this.runXp += 40;
        this.audio.playPickup('core');
      } else {
        if (loot.def.kind === 'ward_key') this.hasWardKey = true;
        if (loot.def.kind === 'lab_key') this.hasLabKey = true;
        if (loot.def.kind === 'evidence_file' || loot.def.kind === 'surgical_log' || loot.def.kind === 'cursed_charm') {
          this.runGhostCores += 18;
          this.runXp += 55;
          this.secretsFound.add(loot.def.id);
        } else {
          this.runXp += 20;
        }
        this.audio.playPickup(loot.def.kind.includes('key') ? 'key' : 'item');
      }
      this.showToast(`Collected ${loot.def.label}`);
      this.callbacks.onLootCollected(loot.def.kind, loot.def.amount, loot.def.label, loot.def.roomId);
    } else if (t.type === 'diamond') {
      if (!this.runDiamondCollected) {
        this.runDiamondCollected = true;
        if (this.diamondMesh) this.diamondMesh.visible = false;
        this.runXp += 110;
        this.runGhostCores += 30;
        this.fearLevel = Math.max(this.fearLevel, 0.45);
        this.audio.playPickup('diamond');
        this.audio.playAlertSting();
        this.showToast(`Diamond secured (${this.runDiamondValue} value). Reach an Extraction Point!`);
        this.callbacks.onDiamondCollected(this.runDiamondPos.roomId);
        // Alert Shadow Stalker mildly to raise extraction tension!
        const stalker = this.enemies.find((e) => e.type === 'shadow_stalker');
        if (stalker && stalker.aiState === 'patrol') {
          stalker.aiState = 'search';
          stalker.lastSeenX = this.px;
          stalker.lastSeenZ = this.pz;
          stalker.stateTimer = 8;
        }
      }
    } else if (t.type === 'extract') {
      if (!this.runDiamondCollected) {
        this.showToast('Locate the Diamond before extracting.');
      } else {
        this.extractionProgress = Math.min(1, this.extractionProgress + 0.36);
      }
    }
  }

  private showToast(text: string): void {
    this.toastText = text;
    this.toastTimer = 3.4;
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.applyQualityPixelRatio(this.settings.graphicsQuality);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    this.keys.add(code);
    if (this.screen !== 'playing') return;

    if (code === 'KeyF') this.toggleFlashlight();
    else if (code === 'KeyC' || code === 'ControlLeft') this.toggleCrouch();
    else if (code === 'Space') {
      e.preventDefault();
      this.triggerJump();
    } else if (code === 'KeyE') this.triggerInteract();
    else if (code === 'KeyQ') this.useInventoryItem('medkit');
    else if (code === 'KeyR') this.useInventoryItem('battery');
    else if (code === 'KeyG') this.useInventoryItem('ghost_salt');
    else if (code === 'KeyX') this.triggerGhostSense();
    else if (code === 'KeyV') this.toggleCameraMode();
    else if (code === 'KeyM') this.callbacks.onToggleModal('map');
    else if (code === 'KeyI' || code === 'Tab') {
      e.preventDefault();
      this.callbacks.onToggleModal('inventory');
    } else if (code === 'Escape') {
      this.callbacks.onPauseRequested();
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handlePointerDown(e: PointerEvent): void {
    this.audio.unlock();
    if (this.screen !== 'playing') return;
    if (this.lookPointerId !== null) return;
    this.lookPointerId = e.pointerId;
    this.draggingLook = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.draggingLook || e.pointerId !== this.lookPointerId || this.screen !== 'playing') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    const sens = 0.0048 * this.settings.cameraSensitivity;
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, -0.45, 0.72);
  }

  private handlePointerUp(e: PointerEvent): void {
    if (e.pointerId === this.lookPointerId) {
      this.draggingLook = false;
      this.lookPointerId = null;
    }
  }

  private resolveCircleVsWorld(x: number, z: number, radius: number): { x: number; z: number } {
    let rx = THREE.MathUtils.clamp(x, -25.4 + radius, 25.4 - radius);
    let rz = THREE.MathUtils.clamp(z, -25.4 + radius, 25.4 - radius);

    for (let i = 0; i < this.world.colliders.length; i++) {
      const c = this.world.colliders[i];
      if (c.isDoor && c.open) continue;
      const closestX = THREE.MathUtils.clamp(rx, c.minX, c.maxX);
      const closestZ = THREE.MathUtils.clamp(rz, c.minZ, c.maxZ);
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        } else {
          // Inside box fallback: push out smallest axis
          const dl = Math.abs(rx - c.minX);
          const dr = Math.abs(c.maxX - rx);
          const dt = Math.abs(rz - c.minZ);
          const db = Math.abs(c.maxZ - rz);
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) rx = c.minX - radius;
          else if (m === dr) rx = c.maxX + radius;
          else if (m === dt) rz = c.minZ - radius;
          else rz = c.maxZ + radius;
        }
      }
    }
    return { x: rx, z: rz };
  }

  private hasLineOfSight(x1: number, z1: number, x2: number, z2: number): boolean {
    const steps = 16;
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const sx = x1 + (x2 - x1) * t;
      const sz = z1 + (z2 - z1) * t;
      for (let i = 0; i < this.world.colliders.length; i++) {
        const c = this.world.colliders[i];
        if (!c.blocksSight || (c.isDoor && c.open)) continue;
        if (sx >= c.minX && sx <= c.maxX && sz >= c.minZ && sz <= c.maxZ) {
          return false;
        }
      }
    }
    return true;
  }

  private scheduleNextFrame(): void {
    if (this.disposed || this.hiddenPaused) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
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
      if (this.disposed || this.hiddenPaused) return;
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

  private tick(): void {
    if (this.disposed || this.hiddenPaused) return;
    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.08);
    const elapsed = this.clock.elapsedTime;

    this.updateAtmosphere(dt, elapsed);

    if (this.screen === 'playing' && !this.runSettled) {
      this.updatePlaying(dt, elapsed);
    } else {
      this.updateMenuCamera(dt, elapsed);
    }

    this.renderer.render(this.scene, this.camera);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.09 && this.screen === 'playing') {
      this.hudTimer = 0;
      this.emitHudSnapshot();
    }

    this.scheduleNextFrame();
  }

  private updateAtmosphere(dt: number, elapsed: number): void {
    // Flickering fluorescent hospital lights
    for (const fl of this.world.flickerLights) {
      const wave = Math.sin(elapsed * fl.rate + fl.phase) * Math.sin(elapsed * fl.rate * 3.1 + fl.phase * 0.7);
      const dip = wave > 0.72 ? 0.14 : wave > 0.55 ? 0.52 : 1.0;
      fl.light.intensity = fl.baseIntensity * dip;
      (fl.bulb.material as THREE.MeshBasicMaterial).opacity = dip;
    }

    // Rotate diamond & ghost cores
    if (this.diamondMesh && this.diamondMesh.visible) {
      const gem = this.diamondMesh.children[1];
      const halo = this.diamondMesh.children[2];
      if (gem) {
        gem.rotation.y += dt * 1.1;
        gem.position.y = 1.15 + Math.sin(elapsed * 2.2) * 0.08;
      }
      if (halo) {
        halo.rotation.z += dt * 0.6;
        halo.rotation.x = Math.PI / 2 + Math.sin(elapsed * 1.4) * 0.18;
      }
    }

    for (const l of this.activeLoots) {
      if (l.collected) continue;
      if (l.def.kind === 'ghost_core') {
        l.mesh.rotation.y += dt * 1.4;
      } else if (l.def.kind === 'ward_key' || l.def.kind === 'lab_key' || l.def.kind === 'cursed_charm') {
        l.mesh.rotation.y += dt * 1.2;
      }
    }

    // Subtle extraction ring pulse
    this.world.extractionPoints.forEach((ep, idx) => {
      const scale = 1 + Math.sin(elapsed * 2.8 + idx) * 0.05;
      ep.padMesh.scale.set(scale, scale, 1);
      ep.beaconLight.intensity = this.runDiamondCollected ? 11 + Math.sin(elapsed * 5) * 4 : 3.5;
    });

    // Drift dust motes
    if (this.dustPoints) {
      this.dustPoints.position.y = Math.sin(elapsed * 0.3) * 0.18;
      this.dustPoints.rotation.y = elapsed * 0.015;
    }

    // Smoothly animate doors
    for (const d of this.world.doors) {
      const target = d.open ? 1 : 0;
      if (Math.abs(d.openProgress - target) > 0.005) {
        d.openProgress = THREE.MathUtils.damp(d.openProgress, target, 8, dt);
        if (d.isSecret) {
          d.mesh.position.x = d.openProgress * 2.55;
        } else {
          d.mesh.rotation.y = d.openProgress * (Math.PI * 0.56);
        }
      }
    }
  }

  private updateMenuCamera(dt: number, elapsed: number): void {
    this.menuOrbitTime += dt * 0.18;
    const tx = Math.sin(this.menuOrbitTime) * 2.4;
    const tz = 18.2 + Math.cos(this.menuOrbitTime * 0.6) * 2.2;
    this.camera.position.set(tx, 2.15 + Math.sin(elapsed * 0.4) * 0.08, tz);
    this.camera.lookAt(0, 1.35, 3.0);

    // Subtle flashlight sweep in menu background
    this.playerRig.root.position.set(-1.6, 0, 19.6);
    this.playerRig.root.rotation.y = 0.25 + Math.sin(elapsed * 0.35) * 0.15;
    this.playerRig.root.visible = true;
    this.flashlight.position.set(-1.2, 1.3, 19.2);
    this.flashlightTarget.position.set(Math.sin(elapsed * 0.45) * 4, 1.1, 7.0);
    this.flashlight.intensity = 22;
    this.playerRig.beamCone.visible = true;
    this.audio.update(dt, {
      isPlaying: false,
      moving: false,
      sprinting: false,
      crouching: false,
      staminaRatio: 1,
      fearLevel: 0.1,
      nearestEnemyDist: 25,
    });
  }

  private updatePlaying(dt: number, elapsed: number): void {
    this.runElapsed += dt;
    if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);
    if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.1);
    if (this.saltFlash > 0) this.saltFlash = Math.max(0, this.saltFlash - dt * 2.4);
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 3.0);

    if (this.ghostSenseActive) {
      this.ghostSenseTimer -= dt;
      if (this.ghostSenseTimer <= 0) this.ghostSenseActive = false;
    }
    if (this.ghostSenseCooldown > 0) {
      this.ghostSenseCooldown = Math.max(0, this.ghostSenseCooldown - dt);
    }

    // --- MOVEMENT INPUT ---
    let moveForward = 0;
    let moveRight = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;

    if (Math.abs(this.joystickInput.x) > 0.08 || Math.abs(this.joystickInput.y) > 0.08) {
      moveRight += this.joystickInput.x;
      moveForward += this.joystickInput.y;
    }

    const inputLen = Math.hypot(moveForward, moveRight);
    const moving = inputLen > 0.08;
    if (inputLen > 1) {
      moveForward /= inputLen;
      moveRight /= inputLen;
    }

    const wantsSprint =
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint) &&
      moving &&
      !this.crouching &&
      !this.staminaExhausted;

    this.sprinting = wantsSprint && this.stamina > 2;
    const speedMult = 1 + (this.saveSnapshot.upgrades.speed ?? 0) * 0.06;
    const baseSpeed = this.crouching ? 2.15 : this.sprinting ? 6.05 : 3.85;
    const speed = baseSpeed * speedMult;

    if (this.sprinting) {
      this.stamina = Math.max(0, this.stamina - 22 * dt);
      if (this.stamina <= 1) {
        this.staminaExhausted = true;
      }
    } else {
      const regenRate = (14 + (this.saveSnapshot.upgrades.stamina ?? 0) * 2.5) * (moving ? 0.65 : 1.0);
      this.stamina = Math.min(this.maxStamina, this.stamina + regenRate * dt);
      if (this.staminaExhausted && this.stamina > this.maxStamina * 0.25) {
        this.staminaExhausted = false;
      }
    }

    // Camera-relative horizontal movement
    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    const vx = (-sinY * moveForward + cosY * moveRight) * speed;
    const vz = (-cosY * moveForward - sinY * moveRight) * speed;

    const resolved = this.resolveCircleVsWorld(this.px + vx * dt, this.pz + vz * dt, 0.42);
    this.px = resolved.x;
    this.pz = resolved.z;

    // Vertical jump & gravity
    if (!this.grounded) {
      this.pvy -= 14.5 * dt;
      this.py += this.pvy * dt;
      if (this.py <= 0) {
        this.py = 0;
        this.pvy = 0;
        this.grounded = true;
      }
    }

    // Character yaw smoothing
    const targetYaw = this.settings.cameraMode === 'first-person'
      ? this.camYaw
      : moving
        ? Math.atan2(-vx, -vz)
        : this.camYaw;
    // Shortest-angle damping
    let diff = targetYaw - this.pyaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.pyaw += diff * (1 - Math.exp(-10 * dt));

    // Update room discovery
    const room = getRoomAt(this.world.rooms, this.px, this.pz);
    if (room) {
      this.currentRoomId = room.id;
      this.currentRoomName = room.name;
      if (!this.discoveredRooms.has(room.id)) {
        this.discoveredRooms.add(room.id);
        this.runXp += room.secret ? 60 : 22;
        if (room.secret) {
          this.secretsFound.add(room.id);
          this.runGhostCores += 15;
        }
        this.callbacks.onRoomDiscovered(room.id, Boolean(room.secret));
      }
    }

    // Flashlight battery drain
    const drainMult = Math.max(0.45, 1 - (this.saveSnapshot.upgrades.supernatural ?? 0) * 0.1);
    if (this.flashlightOn) {
      this.battery = Math.max(0, this.battery - 0.68 * drainMult * dt);
      if (this.battery <= 0.1) {
        this.flashlightOn = false;
        this.showToast('Flashlight battery exhausted.');
      }
    }

    // Update player 3D rig animation
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.pyaw;
    this.playerRig.root.visible = this.settings.cameraMode === 'third-person';
    this.playerRig.body.position.y = THREE.MathUtils.damp(
      this.playerRig.body.position.y,
      this.crouching ? -0.34 : 0,
      10,
      dt
    );
    if (moving && this.grounded) {
      this.walkPhase += dt * (this.sprinting ? 13 : this.crouching ? 5.5 : 8.5);
      const amp = this.sprinting ? 0.62 : this.crouching ? 0.24 : 0.42;
      this.playerRig.legL.rotation.x = Math.sin(this.walkPhase) * amp;
      this.playerRig.legR.rotation.x = -Math.sin(this.walkPhase) * amp;
      this.playerRig.armL.rotation.x = -Math.sin(this.walkPhase) * amp * 0.6;
      this.playerRig.body.position.y += Math.abs(Math.sin(this.walkPhase)) * 0.035;
    } else {
      this.playerRig.legL.rotation.x = THREE.MathUtils.damp(this.playerRig.legL.rotation.x, 0, 10, dt);
      this.playerRig.legR.rotation.x = THREE.MathUtils.damp(this.playerRig.legR.rotation.x, 0, 10, dt);
      this.playerRig.armL.rotation.x = THREE.MathUtils.damp(this.playerRig.armL.rotation.x, 0, 10, dt);
    }
    this.playerRig.armR.rotation.x = THREE.MathUtils.damp(
      this.playerRig.armR.rotation.x,
      this.flashlightOn ? 0.14 : -0.1,
      8,
      dt
    );

    // --- UPDATE THIRD-PERSON / FIRST-PERSON CAMERA WITH COLLISION ---
    const targetFov = this.sprinting ? 72 : this.fearLevel > 0.6 ? 69 : 65;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    const eyeY = this.py + (this.crouching ? 1.15 : 1.62);
    const lookDirX = -Math.sin(this.camYaw) * Math.cos(this.camPitch);
    const lookDirY = -Math.sin(this.camPitch);
    const lookDirZ = -Math.cos(this.camYaw) * Math.cos(this.camPitch);

    if (this.settings.cameraMode === 'first-person') {
      const bob = moving && this.grounded ? Math.sin(this.walkPhase * 1.0) * 0.035 : 0;
      const shakeX = this.cameraShake > 0 ? (Math.random() - 0.5) * 0.14 * this.cameraShake : 0;
      const shakeY = this.cameraShake > 0 ? (Math.random() - 0.5) * 0.12 * this.cameraShake : 0;
      this.camera.position.set(this.px + shakeX, eyeY + bob + shakeY, this.pz);
      _vecA.set(this.px + lookDirX * 8, eyeY + lookDirY * 8, this.pz + lookDirZ * 8);
      this.camera.lookAt(_vecA);
    } else {
      const pivotX = this.px;
      const pivotY = eyeY + 0.12;
      const pivotZ = this.pz;
      const desiredDist = 3.55;
      // Shoulder offset slightly right for cinematic survival horror framing
      const rightX = Math.cos(this.camYaw) * 0.52;
      const rightZ = -Math.sin(this.camYaw) * 0.52;

      const rawCamX = pivotX + rightX - lookDirX * desiredDist;
      const rawCamY = THREE.MathUtils.clamp(pivotY - lookDirY * desiredDist + 0.3, 0.65, 3.55);
      const rawCamZ = pivotZ + rightZ - lookDirZ * desiredDist;

      // Camera collision ray-step against wall AABBs
      let hitT = 1.0;
      const samples = 12;
      for (let s = 1; s <= samples; s++) {
        const t = s / samples;
        const sx = pivotX + (rawCamX - pivotX) * t;
        const sz = pivotZ + (rawCamZ - pivotZ) * t;
        let blocked = Math.abs(sx) > 25.4 || Math.abs(sz) > 25.4;
        if (!blocked) {
          for (let i = 0; i < this.world.colliders.length; i++) {
            const c = this.world.colliders[i];
            if (!c.blocksSight || (c.isDoor && c.open)) continue;
            if (sx >= c.minX - 0.18 && sx <= c.maxX + 0.18 && sz >= c.minZ - 0.18 && sz <= c.maxZ + 0.18) {
              blocked = true;
              break;
            }
          }
        }
        if (blocked) {
          hitT = Math.max(0.18, (s - 1) / samples);
          break;
        }
      }

      const targetCamX = pivotX + (rawCamX - pivotX) * hitT;
      const targetCamY = pivotY + (rawCamY - pivotY) * hitT;
      const targetCamZ = pivotZ + (rawCamZ - pivotZ) * hitT;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 14, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetCamY, 14, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetCamZ, 14, dt);

      const shake = this.cameraShake * 0.12;
      _vecA.set(
        pivotX + lookDirX * 9 + (Math.random() - 0.5) * shake,
        pivotY + lookDirY * 9 + (Math.random() - 0.5) * shake,
        pivotZ + lookDirZ * 9
      );
      this.camera.lookAt(_vecA);
    }

    // Update flashlight beam aligned with aim
    const flicker = this.battery < 18 && Math.sin(elapsed * 29) > 0.68 ? 0.25 : 1.0;
    this.flashlight.intensity = this.flashlightOn ? (28 + (this.saveSnapshot.upgrades.strength ?? 0) * 3) * flicker : 0;
    this.playerRig.beamCone.visible = this.flashlightOn && flicker > 0.5 && this.settings.cameraMode === 'third-person';
    this.flashlight.position.set(this.px, eyeY - 0.12, this.pz);
    this.flashlightTarget.position.set(
      this.px + lookDirX * 12,
      eyeY - 0.12 + lookDirY * 12,
      this.pz + lookDirZ * 12
    );

    // --- UPDATE ENEMY AI ---
    const noiseRadius = this.sprinting ? 14.5 : this.crouching ? 2.6 : moving ? 7.8 : 1.5;
    let nearestDist = 999;
    let nearestName = '';
    let nearestState = '';
    let gazeAccum = 0;

    for (const e of this.enemies) {
      e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      const dx = this.px - e.x;
      const dz = this.pz - e.z;
      const dist = Math.hypot(dx, dz);

      if (dist < nearestDist) {
        nearestDist = dist;
        nearestName = e.name;
        nearestState = e.aiState;
      }

      // Check player flashlight cone hitting enemy
      _vecB.set(e.x - this.px, 0, e.z - this.pz).normalize();
      _vecC.set(lookDirX, 0, lookDirZ).normalize();
      const playerLookingDot = _vecB.dot(_vecC);
      const los = dist < 18 ? this.hasLineOfSight(e.x, e.z, this.px, this.pz) : false;
      const inFlashBeam = this.flashlightOn && los && dist < 12 && playerLookingDot > 0.86;

      // Special Sentinel AI: The Watcher
      if (e.type === 'the_watcher') {
        e.rig.root.rotation.y = Math.atan2(-dx, -dz);
        if (los && dist < 14 && playerLookingDot > 0.72) {
          gazeAccum = Math.max(gazeAccum, THREE.MathUtils.clamp((1 - dist / 14) * 1.4, 0.25, 1));
          const resMult = Math.max(0.45, 1 - (this.saveSnapshot.upgrades.resistance ?? 0) * 0.08);
          this.health -= 8.5 * resMult * dt;
          this.cameraShake = Math.max(this.cameraShake, 0.35);
          if (this.health <= 0) {
            this.finishRun('died', 'Consumed by The Watcher');
            return;
          }
        }
        continue;
      }

      if (e.aiState === 'stunned') {
        e.stateTimer -= dt;
        e.rig.body.rotation.z = Math.sin(elapsed * 24) * 0.14;
        if (e.stateTimer <= 0) {
          e.rig.body.rotation.z = 0;
          e.aiState = 'search';
          e.stateTimer = 4.0;
        }
        continue;
      }

      // Shadow Stalker is slowed/burned back by sustained flashlight beam!
      if (e.type === 'shadow_stalker' && inFlashBeam) {
        e.flashBurnTimer += dt * (1 + (this.saveSnapshot.upgrades.strength ?? 0) * 0.22);
        if (e.flashBurnTimer > 1.8) {
          e.aiState = 'stunned';
          e.stateTimer = 2.6;
          e.flashBurnTimer = 0;
          this.runGhostCores += 8;
          this.runXp += 25;
          this.showToast('Shadow Stalker repelled by your beam! (+8 Cores)');
          continue;
        }
      } else {
        e.flashBurnTimer = Math.max(0, e.flashBurnTimer - dt * 0.8);
      }

      // Detection logic: noise + sight + flashlight exposure
      const detectRange = e.type === 'crawling_creature' ? 10 : this.flashlightOn ? 12.5 : 7.5;
      const canSeePlayer = los && dist < detectRange;
      const hearsPlayer = dist < noiseRadius * (e.type === 'cursed_nurse' ? 1.15 : 0.95);

      if (canSeePlayer || (hearsPlayer && los)) {
        if (e.aiState !== 'chase' && !e.alertedOnce) {
          e.alertedOnce = true;
          this.audio.playAlertSting();
        }
        e.aiState = 'chase';
        e.lastSeenX = this.px;
        e.lastSeenZ = this.pz;
        e.stateTimer = 4.5;
      } else if (e.aiState === 'chase') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.aiState = 'search';
          e.stateTimer = 4.5;
        }
      } else if (e.aiState === 'search') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.aiState = 'patrol';
          e.alertedOnce = false;
        }
      }

      // Choose movement target & speed
      let tx = e.x;
      let tz = e.z;
      let spd = 1.45;
      if (e.aiState === 'chase') {
        tx = e.lastSeenX;
        tz = e.lastSeenZ;
        if (e.type === 'shadow_stalker') {
          spd = inFlashBeam ? 1.15 : playerLookingDot < 0.25 ? 4.3 : 3.05;
        } else if (e.type === 'faceless_patient') {
          spd = Math.sin(elapsed * 2.2) > 0.3 ? 4.4 : 2.1;
        } else if (e.type === 'crawling_creature') {
          spd = 3.85;
        } else {
          spd = 2.95;
        }
      } else if (e.aiState === 'search') {
        tx = e.lastSeenX;
        tz = e.lastSeenZ;
        spd = 2.1;
      } else if (e.patrol.length > 0) {
        const wp = e.patrol[e.patrolIdx % e.patrol.length];
        tx = wp[0];
        tz = wp[1];
        if (Math.hypot(tx - e.x, tz - e.z) < 0.8) {
          e.patrolIdx = (e.patrolIdx + 1) % e.patrol.length;
        }
      }

      const mdx = tx - e.x;
      const mdz = tz - e.z;
      const md = Math.hypot(mdx, mdz);
      if (md > 0.15) {
        // Allow roaming/chasing monsters to push open unlocked, non-secret doors
        for (const d of this.world.doors) {
          if (!d.open && !d.lockedBy && !d.isSecret) {
            if (Math.hypot(e.x - d.x, e.z - d.z) < 1.65) {
              d.open = true;
              d.collider.open = true;
              d.collider.blocksSight = false;
            }
          }
        }

        const stepX = (mdx / md) * spd * dt;
        const stepZ = (mdz / md) * spd * dt;
        const intended = Math.hypot(stepX, stepZ);
        let nextPos = this.resolveCircleVsWorld(e.x + stepX, e.z + stepZ, 0.44);
        const moved = Math.hypot(nextPos.x - e.x, nextPos.z - e.z);
        // Perpendicular wall-slide fallback if stalled against a corner/frame
        if (intended > 0.001 && moved < intended * 0.25) {
          const slideX = this.resolveCircleVsWorld(e.x + Math.sign(stepX || 1) * intended * 0.85, e.z, 0.44);
          const slideZ = this.resolveCircleVsWorld(e.x, e.z + Math.sign(stepZ || 1) * intended * 0.85, 0.44);
          const distX = Math.hypot(slideX.x - e.x, slideX.z - e.z);
          const distZ = Math.hypot(slideZ.x - e.x, slideZ.z - e.z);
          if (distX > moved && distX >= distZ) nextPos = slideX;
          else if (distZ > moved) nextPos = slideZ;
        }
        e.x = nextPos.x;
        e.z = nextPos.z;
        const targetYaw = Math.atan2(-mdx, -mdz);
        let dYaw = targetYaw - e.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        e.yaw += dYaw * (1 - Math.exp(-8 * dt));

        // Limb animation
        e.walkPhase += dt * spd * 3.4;
        const amp = e.aiState === 'chase' ? 0.58 : 0.32;
        e.rig.legL.rotation.x = Math.sin(e.walkPhase) * amp;
        e.rig.legR.rotation.x = -Math.sin(e.walkPhase) * amp;
        e.rig.armL.rotation.x = e.aiState === 'chase' ? -0.95 + Math.sin(e.walkPhase) * 0.2 : -Math.sin(e.walkPhase) * 0.3;
        e.rig.armR.rotation.x = e.aiState === 'chase' ? -0.95 - Math.sin(e.walkPhase) * 0.2 : Math.sin(e.walkPhase) * 0.3;
      }

      e.rig.root.position.set(e.x, 0, e.z);
      e.rig.root.rotation.y = e.yaw;

      // Melee attack
      if (dist < 1.38 && e.attackCooldown <= 0 && Math.abs(this.py) < 0.8) {
        const rawDmg = e.type === 'shadow_stalker' ? 28 : e.type === 'crawling_creature' ? 24 : 20;
        const resMult = Math.max(0.45, 1 - (this.saveSnapshot.upgrades.resistance ?? 0) * 0.08);
        this.health = Math.max(0, this.health - Math.round(rawDmg * resMult));
        e.attackCooldown = 1.65;
        this.hurtFlash = 1.0;
        this.cameraShake = 1.0;
        this.audio.playHurt();
        if (this.health <= 0) {
          this.finishRun('died', `Slain by ${e.name}`);
          return;
        }
      }
    }

    this.watcherGaze = THREE.MathUtils.damp(this.watcherGaze, gazeAccum, 7, dt);
    const targetFear = Math.max(
      this.watcherGaze,
      THREE.MathUtils.clamp(1 - nearestDist / 13.5, 0, 1) * (nearestState === 'chase' ? 1 : 0.6)
    );
    this.fearLevel = THREE.MathUtils.damp(this.fearLevel, targetFear, 4, dt);

    // --- UPDATE INTERACTION PROMPT & EXTRACTION PROGRESS ---
    this.updateInteractionTargets(dt);

    this.audio.update(dt, {
      isPlaying: true,
      moving,
      sprinting: this.sprinting,
      crouching: this.crouching,
      staminaRatio: this.stamina / this.maxStamina,
      fearLevel: this.fearLevel,
      nearestEnemyDist: nearestDist,
    });
  }

  private updateInteractionTargets(dt: number): void {
    this.promptText = '';
    this.promptSubtext = '';
    this.canInteract = false;
    this.activeInteractTarget = null;

    // 1. Check Extraction Point proximity
    for (const ep of this.world.extractionPoints) {
      const d = Math.hypot(this.px - ep.x, this.pz - ep.z);
      if (d <= ep.radius) {
        this.canInteract = true;
        this.activeInteractTarget = { type: 'extract' };
        if (this.runDiamondCollected) {
          this.extractionProgress = Math.min(1, this.extractionProgress + dt / 3.0);
          this.promptText = `Extracting… ${Math.round(this.extractionProgress * 100)}%`;
          this.promptSubtext = `${ep.name} · Hold position to keep 100% Diamond value`;
          if (this.extractionProgress >= 1) {
            this.finishRun('extracted');
            return;
          }
          return;
        } else {
          this.extractionProgress = 0;
          this.promptText = ep.name;
          this.promptSubtext = 'Secure the hospital Diamond first to extract';
          return;
        }
      }
    }
    this.extractionProgress = Math.max(0, this.extractionProgress - dt * 0.5);

    // 2. Check Diamond
    if (!this.runDiamondCollected) {
      const dd = Math.hypot(this.px - this.runDiamondPos.x, this.pz - this.runDiamondPos.z);
      if (dd < 2.2) {
        this.canInteract = true;
        this.activeInteractTarget = { type: 'diamond' };
        this.promptText = `Collect Diamond (${this.runDiamondValue})`;
        this.promptSubtext = 'Extract alive to keep 100% · Death retains 50%';
        return;
      }
    }

    // 3. Check Loot
    let bestLoot: ActiveLoot | null = null;
    let bestLootDist = 2.0;
    for (const l of this.activeLoots) {
      if (l.collected) continue;
      const d = Math.hypot(this.px - l.def.x, this.pz - l.def.z);
      if (d < bestLootDist) {
        bestLootDist = d;
        bestLoot = l;
      }
    }
    if (bestLoot) {
      this.canInteract = true;
      this.activeInteractTarget = { type: 'loot', loot: bestLoot };
      this.promptText = `Take ${bestLoot.def.label}`;
      this.promptSubtext = bestLoot.def.kind === 'ghost_core' ? 'Supernatural upgrade currency' : 'Added to inventory';
      return;
    }

    // 4. Check Doors
    let bestDoor: DoorEntity | null = null;
    let bestDoorDist = 2.6;
    for (const d of this.world.doors) {
      const dist = Math.hypot(this.px - d.x, this.pz - d.z);
      if (dist < bestDoorDist) {
        bestDoorDist = dist;
        bestDoor = d;
      }
    }
    if (bestDoor) {
      this.canInteract = true;
      this.activeInteractTarget = { type: 'door', door: bestDoor };
      if (bestDoor.isSecret && !bestDoor.open) {
        this.promptText = 'Push Cracked Partition';
        this.promptSubtext = 'Hidden passage detected';
      } else if (bestDoor.lockedBy === 'ward_key' && !this.hasWardKey) {
        this.promptText = 'Ward 304 (Locked)';
        this.promptSubtext = 'Requires Ward 304 Brass Key';
      } else if (bestDoor.lockedBy === 'lab_key' && !this.hasLabKey) {
        this.promptText = 'Research Lab (Locked)';
        this.promptSubtext = 'Requires Sub-Level Keycard';
      } else {
        this.promptText = bestDoor.open ? `Close ${bestDoor.label}` : `Open ${bestDoor.label}`;
        this.promptSubtext = '';
      }
    }
  }

  private finishRun(outcome: 'extracted' | 'died', causeOfDeath?: string): void {
    if (this.runSettled) return;
    this.runSettled = true;
    this.audio.playOutcome(outcome);
    const bonusXp = outcome === 'extracted' ? 120 : 25;
    const bonusCores = outcome === 'extracted' ? 20 : 0;
    this.callbacks.onRunEnded(outcome, {
      diamondCollected: this.runDiamondCollected,
      diamondRunValue: this.runDiamondValue,
      ghostCoresEarned: this.runGhostCores + bonusCores,
      xpEarned: this.runXp + bonusXp,
      secretsFound: Array.from(this.secretsFound),
      survivalSeconds: this.runElapsed,
      causeOfDeath,
    });
  }

  private emitHudSnapshot(): void {
    const senseRange = this.ghostSenseActive
      ? 26 + (this.saveSnapshot.upgrades.supernatural ?? 0) * 5
      : 10 + (this.saveSnapshot.upgrades.supernatural ?? 0) * 2.5;

    let nearestEnemyDist = 999;
    let nearestEnemyName = '';
    let nearestEnemyState = '';
    const enemiesOnRadar: LiveHudSnapshot['enemiesOnRadar'] = [];
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - this.px, e.z - this.pz);
      if (d < nearestEnemyDist) {
        nearestEnemyDist = d;
        nearestEnemyName = e.name;
        nearestEnemyState = e.aiState;
      }
      if (d <= senseRange || this.ghostSenseActive) {
        enemiesOnRadar.push({ x: e.x, z: e.z, type: e.type, state: e.aiState });
      }
    }

    const roomObj = this.world.rooms.find((r) => r.id === this.runDiamondPos.roomId);
    const diamondDist = Math.round(Math.hypot(this.px - this.runDiamondPos.x, this.pz - this.runDiamondPos.z));

    const objectiveText = this.runDiamondCollected
      ? 'Reach Lobby Gate or Lab Hatch to Extract'
      : `Find the Diamond · ${roomObj?.shortName ?? 'Hospital'} (${diamondDist}m)`;

    this.callbacks.onHudUpdate({
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      stamina: Math.round(this.stamina),
      maxStamina: this.maxStamina,
      battery: Math.round(this.battery),
      flashlightOn: this.flashlightOn,
      crouching: this.crouching,
      sprinting: this.sprinting,
      ghostSenseCooldown: this.ghostSenseCooldown,
      ghostSenseActive: this.ghostSenseActive,
      runDiamondValue: this.runDiamondValue,
      diamondCollected: this.runDiamondCollected,
      extractionActive: this.runDiamondCollected,
      extractionProgress: this.extractionProgress,
      runGhostCores: this.runGhostCores,
      nearestEnemyDist: Math.round(nearestEnemyDist),
      nearestEnemyName,
      nearestEnemyState,
      fearLevel: this.fearLevel,
      watcherGaze: this.watcherGaze,
      hurtFlash: this.hurtFlash,
      saltFlash: this.saltFlash,
      currentRoomId: this.currentRoomId,
      currentRoomName: this.currentRoomName,
      discoveredRooms: Array.from(this.discoveredRooms),
      revealedSecretDoors: Array.from(this.revealedSecretDoors),
      promptText: this.promptText,
      promptSubtext: this.promptSubtext,
      canInteract: this.canInteract,
      objectiveText,
      diamondHintText: roomObj ? `Signal near ${roomObj.name}` : 'Signal detected',
      playerX: this.px,
      playerZ: this.pz,
      playerYaw: this.camYaw,
      cameraMode: this.settings.cameraMode,
      enemiesOnRadar,
      diamondRadar:
        this.ghostSenseActive || this.runDiamondCollected || diamondDist < 12
          ? { x: this.runDiamondPos.x, z: this.runDiamondPos.z, collected: this.runDiamondCollected }
          : null,
      toastText: this.toastTimer > 0 ? this.toastText : '',
      elapsedSeconds: Math.floor(this.runElapsed),
      hasWardKey: this.hasWardKey,
      hasLabKey: this.hasLabKey,
      medkits: this.saveSnapshot.inventory.medkit ?? 0,
      batteries: this.saveSnapshot.inventory.battery ?? 0,
      ghostSalt: this.saveSnapshot.inventory.ghost_salt ?? 0,
      openedDoors: this.world.doors.filter((d) => d.open).map((d) => d.id),
      collectedLootIds: this.activeLoots.filter((l) => l.collected).map((l) => l.def.id),
      staminaExhausted: this.staminaExhausted,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('pointercancel', this.onPointerUpBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);
    document.removeEventListener('visibilitychange', this.onVisibilityChangeBound);

    this.activeLoots.forEach((l) => disposeObjectTree(l.mesh, this.sharedMaterialSet));
    this.activeLoots = [];
    if (this.diamondMesh) {
      disposeObjectTree(this.diamondMesh, this.sharedMaterialSet);
      this.diamondMesh = null;
    }
    this.enemies.forEach((e) => disposeObjectTree(e.rig.root, this.sharedMaterialSet));
    this.enemies = [];
    disposeObjectTree(this.playerRig.root, this.sharedMaterialSet);
    disposeObjectTree(this.world.group, this.sharedMaterialSet);
    if (this.dustPoints) {
      this.dustPoints.geometry.dispose();
      (this.dustPoints.material as THREE.Material).dispose();
      this.dustPoints = null;
    }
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
