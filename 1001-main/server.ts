import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

// Safe data directory strictly confined to workspace root
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const LEADERBOARD_PATH = path.resolve(DATA_DIR, 'leaderboard.json');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');

const VALID_MODES = new Set([
  'solo',
  'duo',
  'squad',
  'ranked',
  'ghost_hunting',
  'boss_survival',
  'training',
  'custom',
  'br_solo',
  'br_duo',
  'br_squad',
  'ranked_survival',
  'ghost_hunt',
  'hospital_extraction',
]);
const VALID_CHARACTERS = new Set(['vex', 'mara', 'kael', 'dante']);
const DIAMOND_SPAWN_SECTORS = [
  'old_dhaka',
  'padma_bridge',
  'sundarban_edge',
  'haunted_hospital',
  'chittagong_port',
  'sylhet_tea',
  'coxs_coast',
  'railway_yard',
  'zamindar_estate',
];
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_ROOMS = 48;
const MAX_PLAYERS_PER_ROOM = 50;
const MAX_SQUAD_ROOM_PLAYERS = 4;
const MAX_LEADERBOARD_ENTRIES = 50;
const MAX_WS_PAYLOAD_BYTES = 16 * 1024;
const MAX_MSGS_PER_SECOND = 45;
const MAX_VOICE_PACKET_BYTES = 5 + 960 * 2;
const MAX_VOICE_PACKETS_PER_SECOND = 55;
const VOICE_PROXIMITY_RADIUS = 18;

interface PlayerState {
  playerId: string;
  playerName: string;
  teamId: number;
  slotIndex: number;
  ready: boolean;
  characterId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  armor: number;
  weaponId: string;
  alive: boolean;
  downed: boolean;
  crouch: boolean;
  sprint: boolean;
  ads: boolean;
  kills: number;
  lastSeenMs: number;
}

interface RoomState {
  roomId: string;
  roomCode: string;
  mode: string;
  hostId: string;
  isSquadRoom: boolean;
  maxPlayers: number;
  inMatch: boolean;
  seed: number;
  diamondRoom: string;
  diamondValue: number;
  createdAtMs: number;
  players: Map<string, PlayerState>;
  sockets: Map<string, WebSocket>;
  dirtyPlayers: Set<string>;
  zone: {
    phase: number;
    centerX: number;
    centerZ: number;
    radius: number;
    nextRadius: number;
    shrinking: boolean;
  };
}

interface LeaderboardEntry {
  matchId: string;
  playerName: string;
  mode: string;
  placement: number;
  kills: number;
  monsterKills: number;
  damageDealt: number;
  survivalSeconds: number;
  diamondExtracted: number;
  victory: boolean;
  isOfflineBots: boolean;
  recordedAt: string;
}

interface ClientSession {
  playerId: string;
  roomId: string | null;
  msgWindowStart: number;
  msgCount: number;
  voiceWindowStart: number;
  voiceCount: number;
}

const rooms = new Map<string, RoomState>();
const roomsByCode = new Map<string, string>();
const settledMatchIds = new Set<string>();
const settledExtractionRunIds = new Set<string>();
const MAX_SETTLED_IDS = 500;
const lbRateLimits = new Map<string, { windowStart: number; count: number }>();
const LB_MAX_PER_MINUTE = 6;
const extractionRateLimits = new Map<string, { windowStart: number; count: number }>();
const EXTRACTION_MAX_PER_MINUTE = 12;
let leaderboard: LeaderboardEntry[] = [];

function recordSettledMatch(matchId: string): void {
  settledMatchIds.add(matchId);
  if (settledMatchIds.size > MAX_SETTLED_IDS) {
    const oldest = settledMatchIds.values().next().value;
    if (oldest) settledMatchIds.delete(oldest);
  }
}

function isAllowedOrigin(req: express.Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true; // Non-browser / same-origin CLI or health probe
  const fwdHost = req.headers['x-forwarded-host'];
  const expectedHost = (Array.isArray(fwdHost) ? fwdHost[0] : fwdHost || req.headers.host || '').split(',')[0].trim().toLowerCase();
  if (!expectedHost) return true;
  try {
    const parsed = new URL(origin);
    return parsed.host.toLowerCase() === expectedHost;
  } catch {
    return false;
  }
}

function checkLeaderboardRateLimit(ip: string): boolean {
  const now = Date.now();
  if (lbRateLimits.size > 2000) {
    for (const [k, v] of lbRateLimits.entries()) {
      if (now - v.windowStart > 60000) lbRateLimits.delete(k);
    }
  }
  const existing = lbRateLimits.get(ip);
  if (!existing || now - existing.windowStart >= 60000) {
    lbRateLimits.set(ip, { windowStart: now, count: 1 });
    return true;
  }
  if (existing.count >= LB_MAX_PER_MINUTE) return false;
  existing.count += 1;
  return true;
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeText(v: unknown, maxLen: number, fallback: string): string {
  if (typeof v !== 'string') return fallback;
  const cleaned = v.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeId(v: unknown, maxLen: number): string {
  if (typeof v !== 'string') return '';
  return v.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, maxLen);
}

function loadLeaderboard(): void {
  try {
    if (!LEADERBOARD_PATH.startsWith(DATA_DIR + path.sep)) return;
    if (!fs.existsSync(LEADERBOARD_PATH)) return;
    const raw = fs.readFileSync(LEADERBOARD_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      leaderboard = parsed.slice(0, MAX_LEADERBOARD_ENTRIES).filter((item) => {
        return (
          item &&
          typeof item.matchId === 'string' &&
          typeof item.playerName === 'string' &&
          typeof item.kills === 'number'
        );
      });
      for (const e of leaderboard) settledMatchIds.add(e.matchId);
    }
  } catch {
    leaderboard = [];
  }
}

let saveInFlight = false;
let saveQueued = false;

function saveLeaderboard(): void {
  if (!LEADERBOARD_PATH.startsWith(DATA_DIR + path.sep)) return;
  if (saveInFlight) {
    saveQueued = true;
    return;
  }
  saveInFlight = true;
  const payload = JSON.stringify(leaderboard, null, 2);
  const tmp = `${LEADERBOARD_PATH}.tmp`;
  void fs.promises
    .mkdir(DATA_DIR, { recursive: true })
    .then(() => fs.promises.writeFile(tmp, payload, 'utf8'))
    .then(() => fs.promises.rename(tmp, LEADERBOARD_PATH))
    .catch(() => {
      // Non-fatal in read-only runtimes; in-memory state stays valid
    })
    .finally(() => {
      saveInFlight = false;
      if (saveQueued) {
        saveQueued = false;
        saveLeaderboard();
      }
    });
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 40; attempt++) {
    const bytes = crypto.randomBytes(6);
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
    }
    if (!roomsByCode.has(code)) return code;
  }
  return `SQ${crypto.randomInt(1000, 9999)}`;
}

function sanitizeRoomCode(v: unknown): string {
  if (typeof v !== 'string') return '';
  return v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function findNextFreeSlot(room: RoomState): number {
  const used = new Set<number>();
  for (const p of room.players.values()) used.add(p.slotIndex);
  for (let i = 0; i < room.maxPlayers; i++) {
    if (!used.has(i)) return i;
  }
  return room.players.size;
}

function pickDiamondSpawn(): { diamondRoom: string; diamondValue: number } {
  const diamondRoom = DIAMOND_SPAWN_SECTORS[crypto.randomInt(0, DIAMOND_SPAWN_SECTORS.length)];
  const diamondValue = crypto.randomInt(300, 560);
  return { diamondRoom, diamondValue };
}

function serializeSquadRoom(room: RoomState) {
  const members = Array.from(room.players.values())
    .sort((a, b) => a.slotIndex - b.slotIndex)
    .map((p) => ({
      playerId: p.playerId,
      playerName: p.playerName,
      characterId: p.characterId,
      slotIndex: p.slotIndex,
      ready: p.ready,
      hp: p.hp,
      maxHp: p.maxHp,
      alive: p.alive,
    }));
  return {
    roomId: room.roomId,
    roomCode: room.roomCode,
    mode: room.mode,
    hostId: room.hostId,
    inMatch: room.inMatch,
    maxPlayers: room.maxPlayers,
    seed: room.seed,
    diamondRoom: room.diamondRoom,
    diamondValue: room.diamondValue,
    members,
  };
}

function broadcastRoomUpdate(room: RoomState): void {
  broadcastToRoom(room, {
    type: 'room:update',
    room: serializeSquadRoom(room),
  });
}

function getOrCreateRoom(
  requestedRoomId: string,
  requestedMode: string,
  options?: { isSquadRoom?: boolean; maxPlayers?: number; hostId?: string }
): RoomState | null {
  const mode = VALID_MODES.has(requestedMode) ? requestedMode : 'br_squad';
  const cleanId = sanitizeId(requestedRoomId, 28) || `bd-${mode}`;
  const existing = rooms.get(cleanId);
  if (existing) return existing;
  if (rooms.size >= MAX_ROOMS) return null;

  const isSquadRoom = Boolean(options?.isSquadRoom);
  const maxPlayers = Math.max(
    1,
    Math.min(MAX_PLAYERS_PER_ROOM, options?.maxPlayers ?? (isSquadRoom ? MAX_SQUAD_ROOM_PLAYERS : MAX_PLAYERS_PER_ROOM))
  );
  const roomCode = generateRoomCode();
  const spawn = pickDiamondSpawn();

  const created: RoomState = {
    roomId: cleanId,
    roomCode,
    mode,
    hostId: options?.hostId ?? '',
    isSquadRoom,
    maxPlayers,
    inMatch: false,
    seed: crypto.randomInt(100000, 999999),
    diamondRoom: spawn.diamondRoom,
    diamondValue: spawn.diamondValue,
    createdAtMs: Date.now(),
    players: new Map(),
    sockets: new Map(),
    dirtyPlayers: new Set(),
    zone: {
      phase: 1,
      centerX: 0,
      centerZ: 0,
      radius: 155,
      nextRadius: 105,
      shrinking: false,
    },
  };
  rooms.set(cleanId, created);
  roomsByCode.set(roomCode, cleanId);
  return created;
}

function broadcastToRoom(room: RoomState, payload: unknown, excludePlayerId?: string): void {
  const text = JSON.stringify(payload);
  for (const [pid, sock] of room.sockets.entries()) {
    if (excludePlayerId && pid === excludePlayerId) continue;
    if (sock.readyState === WebSocket.OPEN) {
      sock.send(text);
    }
  }
}

function safeSend(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function getOnlineSummary() {
  let onlinePlayers = 0;
  const roomList: Array<{ roomId: string; roomCode: string; mode: string; players: number; maxPlayers: number; inMatch: boolean }> = [];
  for (const r of rooms.values()) {
    onlinePlayers += r.players.size;
    roomList.push({
      roomId: r.roomId,
      roomCode: r.roomCode,
      mode: r.mode,
      players: r.players.size,
      maxPlayers: r.maxPlayers,
      inMatch: r.inMatch,
    });
  }
  return { onlinePlayers, roomCount: rooms.size, rooms: roomList };
}

function deleteRoomIfEmpty(room: RoomState): void {
  if (room.players.size === 0) {
    roomsByCode.delete(room.roomCode);
    rooms.delete(room.roomId);
  }
}

function removePlayerFromRoom(session: ClientSession): void {
  if (!session.roomId) return;
  const room = rooms.get(session.roomId);
  if (!room) {
    session.roomId = null;
    return;
  }
  room.players.delete(session.playerId);
  room.sockets.delete(session.playerId);
  room.dirtyPlayers.delete(session.playerId);

  if (room.hostId === session.playerId) {
    const nextMember = Array.from(room.players.values()).sort((a, b) => a.slotIndex - b.slotIndex)[0];
    room.hostId = nextMember ? nextMember.playerId : '';
  }

  broadcastToRoom(room, {
    type: 'state:delta',
    tick: Date.now(),
    players: [],
    removedIds: [session.playerId],
  });
  if (room.players.size > 0) {
    broadcastRoomUpdate(room);
  } else {
    deleteRoomIfEmpty(room);
  }
  session.roomId = null;
}

function recordExtractionRun(runId: string): void {
  settledExtractionRunIds.add(runId);
  if (settledExtractionRunIds.size > MAX_SETTLED_IDS) {
    const oldest = settledExtractionRunIds.values().next().value;
    if (oldest) settledExtractionRunIds.delete(oldest);
  }
}

function checkExtractionRateLimit(ip: string): boolean {
  const now = Date.now();
  if (extractionRateLimits.size > 2000) {
    for (const [k, v] of extractionRateLimits.entries()) {
      if (now - v.windowStart > 60000) extractionRateLimits.delete(k);
    }
  }
  const existing = extractionRateLimits.get(ip);
  if (!existing || now - existing.windowStart >= 60000) {
    extractionRateLimits.set(ip, { windowStart: now, count: 1 });
    return true;
  }
  if (existing.count >= EXTRACTION_MAX_PER_MINUTE) return false;
  existing.count += 1;
  return true;
}

function joinRoomAsPlayer(
  ws: WebSocket,
  session: ClientSession,
  room: RoomState,
  playerName: string,
  characterId: string,
  now: number,
  coords?: { x?: unknown; y?: unknown; z?: unknown; yaw?: unknown }
): boolean {
  if (session.roomId && session.roomId !== room.roomId) {
    removePlayerFromRoom(session);
  }
  if (room.players.size >= room.maxPlayers && !room.players.has(session.playerId)) {
    safeSend(ws, { type: 'error', code: 'ROOM_FULL', message: 'Squad room is full (4/4)' });
    return false;
  }

  const existing = room.players.get(session.playerId);
  const slotIndex = existing ? existing.slotIndex : findNextFreeSlot(room);
  if (!room.hostId) room.hostId = session.playerId;

  const player: PlayerState = existing
    ? {
        ...existing,
        playerName,
        characterId,
        lastSeenMs: now,
      }
    : {
        playerId: session.playerId,
        playerName,
        teamId: room.isSquadRoom ? 0 : slotIndex % (room.mode === 'squad' || room.mode === 'br_squad' ? 4 : 2),
        slotIndex,
        ready: room.hostId === session.playerId,
        characterId,
        x: clampNum(coords?.x, -220, 220, -4 + slotIndex * 2),
        y: clampNum(coords?.y, -10, 40, 2),
        z: clampNum(coords?.z, -240, 240, 8),
        yaw: clampNum(coords?.yaw, -Math.PI * 4, Math.PI * 4, 0),
        hp: 100,
        maxHp: 100,
        armor: 0,
        weaponId: 'm4_spector',
        alive: true,
        downed: false,
        crouch: false,
        sprint: false,
        ads: false,
        kills: 0,
        lastSeenMs: now,
      };

  room.players.set(session.playerId, player);
  room.sockets.set(session.playerId, ws);
  session.roomId = room.roomId;

  safeSend(ws, {
    type: 'room:init',
    roomId: room.roomId,
    roomCode: room.roomCode,
    hostId: room.hostId,
    inMatch: room.inMatch,
    maxPlayers: room.maxPlayers,
    diamondRoom: room.diamondRoom,
    diamondValue: room.diamondValue,
    seed: room.seed,
    mode: room.mode,
    players: Array.from(room.players.values()),
    zone: room.zone,
  });

  broadcastRoomUpdate(room);
  broadcastToRoom(
    room,
    {
      type: 'state:delta',
      tick: now,
      players: [player],
    },
    session.playerId
  );
  return true;
}

loadLeaderboard();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '32kb' }));

// Security headers for iframe-compatible Express serving
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.get('/api/health', (_req, res) => {
  const summary = getOnlineSummary();
  res.json({
    ok: true,
    runtime: `Node.js ${process.version}`,
    uptimeSeconds: Math.floor(process.uptime()),
    wsPath: '/ws',
    ...summary,
  });
});

app.get('/api/rooms', (_req, res) => {
  res.json(getOnlineSummary());
});

app.get('/api/leaderboard', (_req, res) => {
  res.json({
    entries: leaderboard.slice(0, 25),
    totalRecorded: leaderboard.length,
  });
});

app.post('/api/leaderboard', (req, res) => {
  if (!isAllowedOrigin(req)) {
    res.status(403).json({ error: 'Origin not allowed' });
    return;
  }
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkLeaderboardRateLimit(clientIp)) {
    res.status(429).json({ error: 'Too many submissions. Please wait a minute.' });
    return;
  }

  const body = req.body as Record<string, unknown> | undefined;
  if (!body || typeof body !== 'object') {
    res.status(400).json({ error: 'Invalid payload' });
    return;
  }
  const matchId = sanitizeId(body.matchId, 64);
  if (!matchId || matchId.length < 6) {
    res.status(400).json({ error: 'Invalid matchId' });
    return;
  }
  if (settledMatchIds.has(matchId)) {
    res.status(409).json({ error: 'Match already recorded', duplicate: true });
    return;
  }

  const mode = sanitizeText(body.mode, 24, 'solo');
  const entry: LeaderboardEntry = {
    matchId,
    playerName: sanitizeText(body.playerName, 24, 'Survivor'),
    mode: VALID_MODES.has(mode) ? mode : 'solo',
    placement: Math.round(clampNum(body.placement, 1, 50, 50)),
    kills: Math.round(clampNum(body.kills, 0, 50, 0)),
    monsterKills: Math.round(clampNum(body.monsterKills, 0, 60, 0)),
    damageDealt: Math.round(clampNum(body.damageDealt, 0, 25000, 0)),
    survivalSeconds: Math.round(clampNum(body.survivalSeconds, 0, 7200, 0)),
    diamondExtracted: Math.round(clampNum(body.diamondExtracted, 0, 2000, 0)),
    victory: Boolean(body.victory),
    isOfflineBots: Boolean(body.isOfflineBots),
    recordedAt: new Date().toISOString(),
  };

  recordSettledMatch(matchId);
  leaderboard.push(entry);
  leaderboard.sort((a, b) => {
    if (a.victory !== b.victory) return a.victory ? -1 : 1;
    if (a.placement !== b.placement) return a.placement - b.placement;
    if (a.kills !== b.kills) return b.kills - a.kills;
    return b.survivalSeconds - a.survivalSeconds;
  });
  leaderboard = leaderboard.slice(0, MAX_LEADERBOARD_ENTRIES);
  saveLeaderboard();

  res.status(201).json({ ok: true, entry, totalRecorded: leaderboard.length });
});

// Authoritative Diamond Extraction settlement validation (exact 100% / 50% / 0% rule + anti-duplication)
app.post('/api/extraction/settle', (req, res) => {
  if (!isAllowedOrigin(req)) {
    res.status(403).json({ error: 'Origin not allowed' });
    return;
  }
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkExtractionRateLimit(clientIp)) {
    res.status(429).json({ error: 'Too many extraction settlements. Please wait.' });
    return;
  }

  const body = req.body as Record<string, unknown> | undefined;
  if (!body || typeof body !== 'object') {
    res.status(400).json({ error: 'Invalid payload' });
    return;
  }
  const runId = sanitizeId(body.runId, 64);
  if (!runId || runId.length < 6) {
    res.status(400).json({ error: 'Invalid runId' });
    return;
  }
  if (settledExtractionRunIds.has(runId)) {
    res.status(409).json({ ok: false, duplicate: true, error: 'Run already settled' });
    return;
  }

  const outcome = body.outcome === 'extracted' ? 'extracted' : body.outcome === 'died' ? 'died' : null;
  if (!outcome) {
    res.status(400).json({ error: 'Invalid outcome' });
    return;
  }
  const diamondCollected = body.diamondCollected === true;
  const diamondRunValue = Math.floor(clampNum(body.diamondValue, 0, 1500, 0));
  const ghostCoresEarned = Math.floor(clampNum(body.ghostCoresEarned, 0, 2500, 0));

  let diamondRetained = 0;
  let diamondLost = 0;
  if (diamondCollected && diamondRunValue > 0) {
    if (outcome === 'extracted') {
      diamondRetained = diamondRunValue;
      diamondLost = 0;
    } else {
      diamondRetained = Math.floor(diamondRunValue * 0.5);
      diamondLost = diamondRunValue - diamondRetained;
    }
  }

  recordExtractionRun(runId);
  res.status(200).json({
    ok: true,
    runId,
    outcome,
    diamondCollected,
    diamondRunValue,
    diamondRetained,
    diamondLost,
    ghostCoresEarned,
  });
});

async function startServer() {
  const httpServer = http.createServer(app);

  // Real-time WebSocket multiplayer server on the same HTTP port (/ws)
  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws',
    maxPayload: MAX_WS_PAYLOAD_BYTES,
  });

  wss.on('connection', (ws) => {
    const session: ClientSession = {
      playerId: `p_${crypto.randomBytes(6).toString('hex')}`,
      roomId: null,
      msgWindowStart: Date.now(),
      msgCount: 0,
      voiceWindowStart: Date.now(),
      voiceCount: 0,
    };

    safeSend(ws, {
      type: 'server:welcome',
      playerId: session.playerId,
      runtime: `Node.js ${process.version}`,
      ...getOnlineSummary(),
    });

    ws.on('message', (raw, isBinary) => {
      const now = Date.now();
      if (isBinary) {
        if (now - session.voiceWindowStart >= 1000) {
          session.voiceWindowStart = now;
          session.voiceCount = 0;
        }
        session.voiceCount += 1;
        if (session.voiceCount > MAX_VOICE_PACKETS_PER_SECOND) return;
        const packet = Buffer.isBuffer(raw)
          ? raw
          : Array.isArray(raw)
            ? Buffer.concat(raw)
            : Buffer.from(raw as ArrayBuffer);
        // Voice v1: version byte, little-endian sequence, then 960 mono PCM16 samples.
        if (packet.length !== MAX_VOICE_PACKET_BYTES || packet[0] !== 1) return;
        if (!session.roomId) return;
        const room = rooms.get(session.roomId);
        const self = room?.players.get(session.playerId);
        if (!room || !self) return;
        const senderId = Buffer.from(self.playerId, 'utf8');
        if (senderId.length > 40) return;
        const envelope = Buffer.allocUnsafe(1 + senderId.length + packet.length);
        envelope[0] = senderId.length;
        senderId.copy(envelope, 1);
        packet.copy(envelope, 1 + senderId.length);
        for (const [targetId, targetSocket] of room.sockets) {
          if (targetId === self.playerId || targetSocket.readyState !== WebSocket.OPEN) continue;
          const target = room.players.get(targetId);
          if (!target) continue;
          const distance = Math.hypot(target.x - self.x, target.y - self.y, target.z - self.z);
          if (distance <= VOICE_PROXIMITY_RADIUS) targetSocket.send(envelope, { binary: true });
        }
        return;
      }
      if (now - session.msgWindowStart >= 1000) {
        session.msgWindowStart = now;
        session.msgCount = 0;
      }
      session.msgCount += 1;
      if (session.msgCount > MAX_MSGS_PER_SECOND) {
        return; // Drop excess burst frames safely
      }

      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString('utf8')) as Record<string, unknown>;
      } catch {
        safeSend(ws, { type: 'error', code: 'BAD_JSON', message: 'Malformed message' });
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'room:create') {
        const mode = typeof msg.mode === 'string' && VALID_MODES.has(msg.mode) ? msg.mode : 'br_squad';
        const playerName = sanitizeText(msg.playerName, 22, 'Survivor');
        const characterId =
          typeof msg.characterId === 'string' && VALID_CHARACTERS.has(msg.characterId)
            ? msg.characterId
            : 'vex';
        const requestedMax = Math.round(clampNum(msg.maxPlayers, 2, MAX_SQUAD_ROOM_PLAYERS, MAX_SQUAD_ROOM_PLAYERS));
        const roomId = `sq_${crypto.randomBytes(4).toString('hex')}`;
        const room = getOrCreateRoom(roomId, mode, {
          isSquadRoom: true,
          maxPlayers: requestedMax,
          hostId: session.playerId,
        });
        if (!room) {
          safeSend(ws, { type: 'error', code: 'ROOM_LIMIT', message: 'Server room capacity reached' });
          return;
        }
        joinRoomAsPlayer(ws, session, room, playerName, characterId, now);
        return;
      }

      if (msg.type === 'room:join') {
        const playerName = sanitizeText(msg.playerName, 22, 'Survivor');
        const characterId =
          typeof msg.characterId === 'string' && VALID_CHARACTERS.has(msg.characterId)
            ? msg.characterId
            : 'vex';
        const code = sanitizeRoomCode(msg.roomCode);
        const targetId = code ? roomsByCode.get(code) ?? '' : sanitizeId(msg.roomId, 28);
        const room = targetId ? rooms.get(targetId) : undefined;
        if (!room) {
          safeSend(ws, { type: 'error', code: 'ROOM_NOT_FOUND', message: `No active room found for code ${code || targetId}` });
          return;
        }
        joinRoomAsPlayer(ws, session, room, playerName, characterId, now);
        return;
      }

      if (msg.type === 'room:matchmake') {
        const mode = typeof msg.mode === 'string' && VALID_MODES.has(msg.mode) ? msg.mode : 'br_squad';
        const playerName = sanitizeText(msg.playerName, 22, 'Survivor');
        const characterId =
          typeof msg.characterId === 'string' && VALID_CHARACTERS.has(msg.characterId)
            ? msg.characterId
            : 'vex';
        let targetRoom: RoomState | null = null;
        for (const r of rooms.values()) {
          if (r.isSquadRoom && !r.inMatch && r.mode === mode && r.players.size < r.maxPlayers) {
            targetRoom = r;
            break;
          }
        }
        if (!targetRoom) {
          targetRoom = getOrCreateRoom(`sq_${crypto.randomBytes(4).toString('hex')}`, mode, {
            isSquadRoom: true,
            maxPlayers: MAX_SQUAD_ROOM_PLAYERS,
            hostId: session.playerId,
          });
        }
        if (!targetRoom) {
          safeSend(ws, { type: 'error', code: 'ROOM_LIMIT', message: 'Server room capacity reached' });
          return;
        }
        joinRoomAsPlayer(ws, session, targetRoom, playerName, characterId, now);
        return;
      }

      if (msg.type === 'auth:hello' || msg.type === 'queue:join') {
        const mode = typeof msg.mode === 'string' && VALID_MODES.has(msg.mode) ? msg.mode : 'br_solo';
        const roomId = sanitizeId(msg.roomId, 28) || `bd-${mode}`;
        const playerName = sanitizeText(msg.playerName, 22, 'Survivor');
        const characterId =
          typeof msg.characterId === 'string' && VALID_CHARACTERS.has(msg.characterId)
            ? msg.characterId
            : 'vex';

        const room = getOrCreateRoom(roomId, mode);
        if (!room) {
          safeSend(ws, { type: 'error', code: 'ROOM_LIMIT', message: 'Server room capacity reached' });
          return;
        }
        joinRoomAsPlayer(ws, session, room, playerName, characterId, now, {
          x: msg.x,
          y: msg.y,
          z: msg.z,
          yaw: msg.yaw,
        });
        return;
      }

      if (msg.type === 'queue:leave') {
        removePlayerFromRoom(session);
        return;
      }

      if (!session.roomId) return;
      const room = rooms.get(session.roomId);
      if (!room) return;
      const self = room.players.get(session.playerId);
      if (!self) return;
      self.lastSeenMs = now;

      if (msg.type === 'room:ready') {
        self.ready = Boolean(msg.ready);
        broadcastRoomUpdate(room);
        return;
      }

      if (msg.type === 'room:character') {
        if (typeof msg.characterId === 'string' && VALID_CHARACTERS.has(msg.characterId)) {
          self.characterId = msg.characterId;
        }
        if (typeof msg.playerName === 'string') {
          self.playerName = sanitizeText(msg.playerName, 22, self.playerName);
        }
        broadcastRoomUpdate(room);
        return;
      }

      if (msg.type === 'room:start') {
        if (room.hostId !== session.playerId) {
          safeSend(ws, { type: 'error', code: 'NOT_HOST', message: 'Only the squad host can start the match' });
          return;
        }
        const spawn = pickDiamondSpawn();
        room.seed = crypto.randomInt(100000, 999999);
        room.diamondRoom = spawn.diamondRoom;
        room.diamondValue = spawn.diamondValue;
        room.inMatch = true;
        const snapshot = serializeSquadRoom(room);
        broadcastToRoom(room, {
          type: 'match:start',
          room: snapshot,
          seed: room.seed,
          diamondRoom: room.diamondRoom,
          diamondValue: room.diamondValue,
          mode: room.mode,
        });
        return;
      }

      if (msg.type === 'room:chat') {
        const text = sanitizeText(msg.text, 180, '');
        if (!text) return;
        broadcastToRoom(room, {
          type: 'room:chat',
          message: {
            id: `m_${crypto.randomBytes(4).toString('hex')}`,
            playerId: self.playerId,
            playerName: self.playerName,
            text,
            ts: now,
          },
        });
        return;
      }

      if (msg.type === 'rtc:signal') {
        const targetId = sanitizeId(msg.targetPlayerId, 40);
        if (!targetId || targetId === self.playerId) return;
        const targetSock = room.sockets.get(targetId);
        if (!targetSock || !msg.signal || typeof msg.signal !== 'object') return;
        safeSend(targetSock, {
          type: 'rtc:signal',
          fromPlayerId: self.playerId,
          signal: msg.signal,
        });
        return;
      }

      if (msg.type === 'input:move') {
        self.x = clampNum(msg.x, -240, 240, self.x);
        self.y = clampNum(msg.y, -10, 45, self.y);
        self.z = clampNum(msg.z, -260, 260, self.z);
        self.yaw = clampNum(msg.yaw, -Math.PI * 4, Math.PI * 4, self.yaw);
        self.crouch = Boolean(msg.crouch);
        self.sprint = Boolean(msg.sprint);
        self.ads = Boolean(msg.ads);
        if (typeof msg.weaponId === 'string') {
          self.weaponId = sanitizeId(msg.weaponId, 32) || self.weaponId;
        }
        if (typeof msg.hp === 'number') {
          self.hp = clampNum(msg.hp, 0, self.maxHp, self.hp);
          self.alive = self.hp > 0;
        }

        // Coalesce movement into dirtyPlayers so 15 Hz server tick batches once per room (zero broadcast storm!)
        room.dirtyPlayers.add(self.playerId);
        return;
      }

      if (msg.type === 'combat:fire') {
        const origin = Array.isArray(msg.origin) ? msg.origin : [self.x, self.y + 1.4, self.z];
        const dir = Array.isArray(msg.dir) ? msg.dir : [0, 0, -1];
        const targetId = typeof msg.targetId === 'string' ? sanitizeId(msg.targetId, 40) : '';
        const weaponId = sanitizeId(msg.weaponId, 32) || self.weaponId;

        broadcastToRoom(
          room,
          {
            type: 'combat:fire',
            shooterId: self.playerId,
            weaponId,
            origin: [
              clampNum(origin[0], -240, 240, self.x),
              clampNum(origin[1], -10, 45, self.y + 1.4),
              clampNum(origin[2], -260, 260, self.z),
            ],
            dir: [
              clampNum(dir[0], -1, 1, 0),
              clampNum(dir[1], -1, 1, 0),
              clampNum(dir[2], -1, 1, -1),
            ],
          },
          session.playerId
        );

        // Optional validated PvP hit notification
        if (targetId && room.players.has(targetId) && targetId !== self.playerId) {
          const victim = room.players.get(targetId)!;
          const dist = Math.hypot(victim.x - self.x, victim.z - self.z);
          if (victim.alive && dist <= 165) {
            const dmg = Math.round(clampNum(msg.damage, 1, 85, 16));
            const headshot = Boolean(msg.headshot);
            victim.hp = Math.max(0, victim.hp - dmg);
            broadcastToRoom(room, {
              type: 'combat:hit',
              attackerId: self.playerId,
              targetId: victim.playerId,
              damage: dmg,
              hpAfter: victim.hp,
              headshot,
            });
            if (victim.hp <= 0) {
              victim.alive = false;
              self.kills += 1;
              broadcastToRoom(room, {
                type: 'combat:elim',
                killerId: self.playerId,
                victimId: victim.playerId,
                weaponId,
              });
            }
          }
        }
      }
    });

    ws.on('close', () => {
      removePlayerFromRoom(session);
    });
    ws.on('error', () => {
      removePlayerFromRoom(session);
    });
  });

  // Coalesced 15 Hz room delta broadcast tick (smooth networking, minimal CPU/JSON overhead)
  const deltaTickTimer = setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (room.dirtyPlayers.size === 0) continue;
      const updates: Array<Partial<PlayerState>> = [];
      for (const pid of room.dirtyPlayers) {
        const p = room.players.get(pid);
        if (!p) continue;
        updates.push({
          playerId: p.playerId,
          playerName: p.playerName,
          characterId: p.characterId,
          x: p.x,
          y: p.y,
          z: p.z,
          yaw: p.yaw,
          hp: p.hp,
          maxHp: p.maxHp,
          weaponId: p.weaponId,
          alive: p.alive,
          downed: p.downed,
        });
      }
      room.dirtyPlayers.clear();
      if (updates.length > 0) {
        broadcastToRoom(room, {
          type: 'state:delta',
          tick: now,
          players: updates,
        });
      }
    }
  }, 66);
  deltaTickTimer.unref();

  // Periodic room cleanup for stale sockets (every 30s)
  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - 120000;
    for (const [rid, room] of rooms.entries()) {
      for (const [pid, p] of room.players.entries()) {
        const sock = room.sockets.get(pid);
        if (!sock || sock.readyState !== WebSocket.OPEN || p.lastSeenMs < cutoff) {
          room.players.delete(pid);
          room.sockets.delete(pid);
          room.dirtyPlayers.delete(pid);
        }
      }
      if (room.players.size === 0) {
        deleteRoomIfEmpty(room);
      }
    }
  }, 30000);
  cleanupTimer.unref();

  if (IS_PROD) {
    app.use(express.static(DIST_DIR));
    app.get(/^(?!\/api|\/ws).*/, (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  } else {
    app.use(express.static(path.resolve(ROOT_DIR, 'public')));
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, HOST, () => {
    console.log(`[DON'T LOOK BEHIND] Node.js ${process.version} server listening on http://${HOST}:${PORT}`);
    console.log(`[DON'T LOOK BEHIND] WebSocket multiplayer endpoint active at ws://${HOST}:${PORT}/ws`);
  });

  const shutdown = () => {
    clearInterval(deltaTickTimer);
    clearInterval(cleanupTimer);
    wss.clients.forEach((sock) => {
      try {
        sock.close(1001, 'Server shutting down');
      } catch {
        sock.terminate();
      }
    });
    wss.close(() => {
      httpServer.close(() => process.exit(0));
    });
    setTimeout(() => process.exit(0), 2500).unref();
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
