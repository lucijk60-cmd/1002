/**
 * Authoritative Node.js WebSocket Multiplayer Client & REST API helpers.
 * Connects automatically to the built-in Node.js Express + WebSocket server
 * on the same origin (`/ws`), or to `VITE_MP_SERVER_URL` when overridden.
 */

import type {
  ExtractionSettlementReceipt,
  SquadChatMessage,
  SquadRoomSnapshot,
} from './types';

export type MultiplayerStatus = 'not_configured' | 'disconnected' | 'connecting' | 'connected' | 'error';

export type ClientNetMessage =
  | {
      type: 'auth:hello';
      playerName: string;
      characterId: string;
      mode: string;
      roomId?: string;
      x?: number;
      y?: number;
      z?: number;
      yaw?: number;
    }
  | {
      type: 'room:create';
      mode: string;
      playerName: string;
      characterId: string;
      maxPlayers?: number;
    }
  | {
      type: 'room:join';
      roomCode?: string;
      roomId?: string;
      playerName: string;
      characterId: string;
    }
  | {
      type: 'room:matchmake';
      mode: string;
      playerName: string;
      characterId: string;
    }
  | { type: 'room:ready'; ready: boolean }
  | { type: 'room:character'; characterId: string; playerName?: string }
  | { type: 'room:start' }
  | { type: 'room:chat'; text: string }
  | {
      type: 'rtc:signal';
      targetPlayerId: string;
      signal: Record<string, unknown>;
    }
  | {
      type: 'queue:join';
      mode: string;
      roomId?: string;
      playerName?: string;
      characterId?: string;
      partyIds?: string[];
    }
  | { type: 'queue:leave' }
  | {
      type: 'input:move';
      seq: number;
      x: number;
      y: number;
      z: number;
      yaw: number;
      crouch: boolean;
      sprint: boolean;
      ads: boolean;
      hp?: number;
      weaponId?: string;
    }
  | {
      type: 'combat:fire';
      seq: number;
      weaponId: string;
      origin: [number, number, number];
      dir: [number, number, number];
      targetId?: string;
      damage?: number;
      headshot?: boolean;
      clientTime: number;
    }
  | { type: 'combat:reload'; weaponId: string }
  | { type: 'combat:grenade'; origin: [number, number, number]; velocity: [number, number, number] }
  | { type: 'loot:pickup'; lootId: string }
  | { type: 'squad:revive'; targetId: string };

export type ServerNetMessage =
  | {
      type: 'server:welcome';
      playerId: string;
      runtime: string;
      onlinePlayers: number;
      roomCount: number;
      rooms: Array<{ roomId: string; roomCode?: string; mode: string; players: number; maxPlayers: number; inMatch?: boolean }>;
    }
  | {
      type: 'room:init';
      roomId: string;
      roomCode?: string;
      hostId?: string;
      inMatch?: boolean;
      maxPlayers?: number;
      diamondRoom?: string;
      diamondValue?: number;
      seed: number;
      mode: string;
      players: RemotePlayerSnapshot[];
      zone: ZoneSnapshot;
    }
  | { type: 'room:update'; room: SquadRoomSnapshot }
  | { type: 'room:chat'; message: SquadChatMessage }
  | {
      type: 'match:start';
      room: SquadRoomSnapshot;
      seed: number;
      diamondRoom: string;
      diamondValue: number;
      mode: string;
    }
  | {
      type: 'rtc:signal';
      fromPlayerId: string;
      signal: Record<string, unknown>;
    }
  | { type: 'state:delta'; tick: number; players: Partial<RemotePlayerSnapshot>[]; removedIds?: string[]; zone?: ZoneSnapshot }
  | {
      type: 'combat:fire';
      shooterId: string;
      weaponId: string;
      origin: [number, number, number];
      dir: [number, number, number];
    }
  | { type: 'combat:hit'; attackerId: string; targetId: string; damage: number; hpAfter: number; headshot: boolean }
  | { type: 'combat:elim'; killerId: string; victimId: string; weaponId: string }
  | { type: 'match:end'; placements: Array<{ playerId: string; placement: number; kills: number; damage: number }> }
  | { type: 'error'; code: string; message: string };

export interface RemotePlayerSnapshot {
  playerId: string;
  playerName: string;
  teamId: number;
  slotIndex?: number;
  ready?: boolean;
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
}

export interface ZoneSnapshot {
  phase: number;
  centerX: number;
  centerZ: number;
  radius: number;
  nextRadius: number;
  shrinking: boolean;
}

export interface ServerHealthInfo {
  ok: boolean;
  runtime: string;
  uptimeSeconds: number;
  onlinePlayers: number;
  roomCount: number;
  rooms: Array<{ roomId: string; mode: string; players: number; maxPlayers: number }>;
}

export interface LeaderboardEntryDTO {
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

function getDefaultWsUrl(): string {
  if (typeof window === 'undefined' || !window.location) return '';
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private status: MultiplayerStatus = 'disconnected';
  private serverUrl: string;
  private localPlayerId: string | null = null;
  private manualClose = false;
  private reconnectTimer: number | null = null;
  private reconnectAttempt = 0;
  private listeners = new Set<(msg: ServerNetMessage) => void>();
  private statusListeners = new Set<(status: MultiplayerStatus) => void>();

  constructor(serverUrl?: string) {
    const envUrl =
      typeof import.meta !== 'undefined'
        ? (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_MP_SERVER_URL
        : undefined;
    this.serverUrl = (serverUrl ?? envUrl ?? getDefaultWsUrl()).trim();
    this.status = this.serverUrl ? 'disconnected' : 'not_configured';
  }

  public isConfigured(): boolean {
    return this.serverUrl.length > 0;
  }

  public getServerUrl(): string {
    return this.serverUrl;
  }

  public getLocalPlayerId(): string | null {
    return this.localPlayerId;
  }

  public getStatus(): MultiplayerStatus {
    return this.status;
  }

  private setStatus(next: MultiplayerStatus): void {
    this.status = next;
    this.statusListeners.forEach((cb) => cb(next));
  }

  public onMessage(cb: (msg: ServerNetMessage) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  public onStatus(cb: (status: MultiplayerStatus) => void): () => void {
    this.statusListeners.add(cb);
    cb(this.status);
    return () => this.statusListeners.delete(cb);
  }

  private clearReconnect(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.manualClose || !this.isConfigured()) return;
    this.clearReconnect();
    const delay = Math.min(10000, 1200 * Math.pow(1.6, this.reconnectAttempt));
    this.reconnectAttempt += 1;
    this.reconnectTimer = window.setTimeout(() => {
      this.connect();
    }, delay);
  }

  public connect(): void {
    if (!this.isConfigured()) {
      this.setStatus('not_configured');
      return;
    }
    this.manualClose = false;
    this.clearReconnect();
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.setStatus('connecting');
    try {
      const ws = new WebSocket(this.serverUrl);
      this.ws = ws;
      ws.onopen = () => {
        this.reconnectAttempt = 0;
        this.setStatus('connected');
      };
      ws.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(String(evt.data)) as ServerNetMessage;
          if (parsed && typeof parsed.type === 'string') {
            if (parsed.type === 'server:welcome') {
              this.localPlayerId = parsed.playerId;
            }
            this.listeners.forEach((cb) => cb(parsed));
          }
        } catch {
          // Ignore malformed packet
        }
      };
      ws.onerror = () => {
        this.setStatus('error');
      };
      ws.onclose = () => {
        this.ws = null;
        this.setStatus(this.isConfigured() ? 'disconnected' : 'not_configured');
        this.scheduleReconnect();
      };
    } catch {
      this.setStatus('error');
      this.scheduleReconnect();
    }
  }

  public send(msg: ClientNetMessage): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  public disconnect(): void {
    this.manualClose = true;
    this.clearReconnect();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.setStatus(this.isConfigured() ? 'disconnected' : 'not_configured');
  }
}

export async function fetchServerHealth(): Promise<ServerHealthInfo | null> {
  try {
    const res = await fetch('/api/health', { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()) as ServerHealthInfo;
  } catch {
    return null;
  }
}

export async function fetchLeaderboard(): Promise<LeaderboardEntryDTO[]> {
  try {
    const res = await fetch('/api/leaderboard', { cache: 'no-store' });
    if (!res.ok) return [];
    const data = (await res.json()) as { entries?: LeaderboardEntryDTO[] };
    return Array.isArray(data.entries) ? data.entries : [];
  } catch {
    return [];
  }
}

export async function submitLeaderboardEntry(entry: {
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
}): Promise<boolean> {
  try {
    const res = await fetch('/api/leaderboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function settleExtractionOnServer(payload: {
  runId: string;
  outcome: 'extracted' | 'died';
  diamondCollected: boolean;
  diamondValue: number;
  ghostCoresEarned: number;
}): Promise<ExtractionSettlementReceipt | null> {
  try {
    const res = await fetch('/api/extraction/settle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.status === 409) {
      return {
        ok: false,
        duplicate: true,
        runId: payload.runId,
        outcome: payload.outcome,
        diamondCollected: payload.diamondCollected,
        diamondRunValue: payload.diamondValue,
        diamondRetained: 0,
        diamondLost: 0,
        ghostCoresEarned: 0,
      };
    }
    if (!res.ok) return null;
    return (await res.json()) as ExtractionSettlementReceipt;
  } catch {
    return null;
  }
}

export const MULTIPLAYER_SPEC_SUMMARY = {
  transport: 'Built-in Node.js WebSocket (/ws) with JSON delta sync & WebRTC voice signaling',
  authority: 'Server-validated 4-player squad rooms, room codes, host start, PvP hit distance checks & duplicate extraction rejection',
  tickRate: '10 Hz client sends · 15 Hz coalesced server room delta broadcasts with smooth interpolation',
  squadSupport: '4-player real squad lobby (Create/Join/Invite/Matchmake/Ready/Voice Chat) + optional AI fill',
  envVar: 'VITE_MP_SERVER_URL',
};
