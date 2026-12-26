import { useEffect, useMemo, useRef, useState } from 'react';
import {
  RotateCcw,
  X,
} from 'lucide-react';
import { BrMapModal } from './components/BrMapModal';
import { CharacterModal } from './components/CharacterModal';
import { CreditsModal } from './components/CreditsModal';
import { CustomHudEditor } from './components/CustomHudEditor';
import {
  FreeFireLobbyOverlay,
  type ProjectedLobbySlot,
} from './components/FreeFireLobbyOverlay';
import { GameHud } from './components/GameHud';
import { InventoryModal } from './components/InventoryModal';
import { LoadoutModal } from './components/LoadoutModal';
import { MapModal } from './components/MapModal';
import { MatchSummaryModal } from './components/MatchSummaryModal';
import { ModeSelectModal } from './components/ModeSelectModal';
import { MultiplayerModal } from './components/MultiplayerModal';
import { RunSummaryModal } from './components/RunSummaryModal';
import { SettingsModal } from './components/SettingsModal';
import { ShooterHud } from './components/ShooterHud';
import { TouchControls } from './components/TouchControls';
import { BattleRoyaleEngine } from './game/brEngine';
import { CHARACTER_MAP } from './game/characters';
import { CURSED_REGIONS, GAME_MODES } from './game/constants';
import { HorrorGameEngine } from './game/engine';
import {
  MultiplayerClient,
  settleExtractionOnServer,
  submitLeaderboardEntry,
  type MultiplayerStatus,
} from './game/multiplayer';
import {
  craftSupplyWithCores,
  getRankForXp,
  loadSave,
  persistSave,
  purchaseUpgrade,
  resetSave,
  saveHudLayout,
  selectCharacter,
  selectMode,
  settleBrMatch,
  settleRun,
  startNewActiveRun,
  unlockCharacter,
  updateOutfit,
  updatePlayerName,
  updateSettings,
} from './game/saveSystem';
import type {
  BrHudSnapshot,
  BrMatchSummary,
  CharacterId,
  CharacterOutfit,
  GameModeId,
  GameScreen,
  GameSettings,
  LiveHudSnapshot,
  ModalPanel,
  RunSummary,
  SaveData,
  SquadChatMessage,
  SquadRoomSnapshot,
  UpgradeKey,
} from './game/types';
import { usePWAInstall } from './hooks/usePWAInstall';

const DIAMOND_ROOM_POOL = ['or_1', 'ward_304', 'morgue', 'lab'];

function pickDiamondSpawn(): { roomId: string; baseValue: number } {
  const roomId = DIAMOND_ROOM_POOL[Math.floor(Math.random() * DIAMOND_ROOM_POOL.length)];
  const baseValue =
    roomId === 'lab' ? 460 : roomId === 'morgue' ? 410 : roomId === 'ward_304' ? 370 : 300;
  return { roomId, baseValue };
}

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const brEngineRef = useRef<BattleRoyaleEngine | null>(null);
  const hospitalEngineRef = useRef<HorrorGameEngine | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSave());
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const [engineKind, setEngineKind] = useState<'br' | 'hospital'>('br');
  const [screen, setScreen] = useState<GameScreen>('menu');
  const screenRef = useRef<GameScreen>(screen);
  screenRef.current = screen;

  const [modal, setModal] = useState<ModalPanel>(null);
  const modalRef = useRef<ModalPanel>(modal);
  modalRef.current = modal;

  const [brHud, setBrHud] = useState<BrHudSnapshot | null>(null);
  const [hospHud, setHospHud] = useState<LiveHudSnapshot | null>(null);
  const [brSummary, setBrSummary] = useState<BrMatchSummary | null>(null);
  const [hospSummary, setHospSummary] = useState<RunSummary | null>(null);
  const [mpStatus, setMpStatus] = useState<MultiplayerStatus>('disconnected');
  const [onlineCount, setOnlineCount] = useState<number>(0);
  const [localPlayerId, setLocalPlayerId] = useState<string | null>(null);
  const [squadRoom, setSquadRoom] = useState<SquadRoomSnapshot | null>(null);
  const squadRoomRef = useRef<SquadRoomSnapshot | null>(null);
  squadRoomRef.current = squadRoom;
  const [chatMessages, setChatMessages] = useState<SquadChatMessage[]>([]);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [projectedSlots, setProjectedSlots] = useState<ProjectedLobbySlot[]>([]);
  const [localReadySolo, setLocalReadySolo] = useState(false);
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voicePeerCount, setVoicePeerCount] = useState(0);
  const voiceStreamRef = useRef<MediaStream | null>(null);
  const voicePeersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const voiceAudiosRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const pendingRoomCodeRef = useRef<string | null>(
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('room')?.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || null
      : null
  );
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [loadState, setLoadState] = useState<{ active: boolean; pct: number; label: string }>({
    active: true,
    pct: 0,
    label: 'Preparing Bangladesh world...',
  });
  const runSyncSigRef = useRef('');
  const netSeqRef = useRef(0);

  const [isMobileRoute, setIsMobileRoute] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.location.pathname.toLowerCase().startsWith('/mobile') ||
      new URLSearchParams(window.location.search).get('mobile') === '1'
    );
  });
  const [isPortraitPhone, setIsPortraitPhone] = useState(false);
  const [rotateHintDismissed, setRotateHintDismissed] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  useEffect(() => {
    const updateDevice = () => {
      const mq = window.matchMedia('(pointer: coarse)');
      const touch = mq.matches || navigator.maxTouchPoints > 0;
      setIsTouchDevice(touch);
      setIsPortraitPhone(window.innerWidth < 680 && window.innerHeight > window.innerWidth);
    };
    updateDevice();
    window.addEventListener('resize', updateDevice);
    window.addEventListener('orientationchange', updateDevice);
    return () => {
      window.removeEventListener('resize', updateDevice);
      window.removeEventListener('orientationchange', updateDevice);
    };
  }, []);

  // Automatically attempt landscape orientation lock & immersive view on first mobile gesture (no root required)
  useEffect(() => {
    if (!isTouchDevice) return;
    let tried = false;
    const lockLandscapeOnGesture = () => {
      if (tried) return;
      tried = true;
      const orientation = window.screen.orientation as unknown as {
        lock?: (o: string) => Promise<void>;
      };
      orientation?.lock?.('landscape').catch(() => {});
    };
    window.addEventListener('pointerdown', lockLandscapeOnGesture, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', lockLandscapeOnGesture);
    };
  }, [isTouchDevice]);

  // Keep remote WebRTC voice audio volume synchronized with settings
  useEffect(() => {
    const vol = save.settings.muted ? 0 : save.settings.masterVolume * save.settings.voiceVolume;
    voiceAudiosRef.current.forEach((audio) => {
      audio.volume = Math.max(0, Math.min(1, vol));
    });
  }, [save.settings.muted, save.settings.masterVolume, save.settings.voiceVolume]);

  // Close open modals with Escape key even when in the lobby or summary screens
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showIOSGuide) {
        setShowIOSGuide(false);
        return;
      }
      if (modalRef.current !== null && screenRef.current !== 'playing') {
        setModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showIOSGuide]);

  const toggleMobileFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
        const orientation = window.screen.orientation as unknown as { lock?: (o: string) => Promise<void> };
        await orientation?.lock?.('landscape').catch(() => {});
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Fullscreen may be restricted in embedded previews
    }
  };

  const toggleMobileRouteMode = () => {
    const nextMobile = !isMobileRoute;
    setIsMobileRoute(nextMobile);
    if (typeof window !== 'undefined' && window.history?.replaceState) {
      window.history.replaceState({}, '', nextMobile ? '/mobile' : '/');
    }
    commitSave(
      updateSettings(saveRef.current, {
        touchMode: nextMobile ? 'always' : 'auto',
      })
    );
  };

  // WebRTC voice helpers (real audio relay signaled over /ws)
  const closeVoicePeer = (peerId: string) => {
    const pc = voicePeersRef.current.get(peerId);
    if (pc) {
      pc.close();
      voicePeersRef.current.delete(peerId);
    }
    const audio = voiceAudiosRef.current.get(peerId);
    if (audio) {
      audio.srcObject = null;
      audio.remove();
      voiceAudiosRef.current.delete(peerId);
    }
    setVoicePeerCount(voicePeersRef.current.size);
  };

  const stopVoiceChat = () => {
    for (const pid of Array.from(voicePeersRef.current.keys())) {
      closeVoicePeer(pid);
    }
    if (voiceStreamRef.current) {
      voiceStreamRef.current.getTracks().forEach((t) => t.stop());
      voiceStreamRef.current = null;
    }
    setVoiceActive(false);
    setVoiceMuted(false);
    setVoicePeerCount(0);
  };

  const ensureVoicePeer = (peerId: string, initiateOffer: boolean): RTCPeerConnection | null => {
    const existing = voicePeersRef.current.get(peerId);
    if (existing) return existing;
    const stream = voiceStreamRef.current;
    if (!stream || typeof RTCPeerConnection === 'undefined') return null;

    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        mpClientRef.current?.send({
          type: 'rtc:signal',
          targetPlayerId: peerId,
          signal: { type: 'candidate', candidate: ev.candidate.toJSON() },
        });
      }
    };
    pc.ontrack = (ev) => {
      let audio = voiceAudiosRef.current.get(peerId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        audio.style.display = 'none';
        document.body.appendChild(audio);
        voiceAudiosRef.current.set(peerId, audio);
      }
      audio.srcObject = ev.streams[0];
      const v = saveRef.current.settings.muted
        ? 0
        : saveRef.current.settings.masterVolume * saveRef.current.settings.voiceVolume;
      audio.volume = Math.max(0, Math.min(1, v));
      void audio.play().catch(() => {});
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed' || pc.connectionState === 'disconnected') {
        closeVoicePeer(peerId);
      }
    };

    voicePeersRef.current.set(peerId, pc);
    setVoicePeerCount(voicePeersRef.current.size);

    if (initiateOffer) {
      void pc
        .createOffer()
        .then((offer) => pc.setLocalDescription(offer).then(() => offer))
        .then((offer) => {
          mpClientRef.current?.send({
            type: 'rtc:signal',
            targetPlayerId: peerId,
            signal: { type: 'offer', sdp: offer.sdp },
          });
        })
        .catch(() => {});
    }
    return pc;
  };

  // Sync live squad room members onto the 3D Padma Riverside podium whenever roster or engine changes
  useEffect(() => {
    brEngineRef.current?.syncSquadLobbyMembers(squadRoom?.members ?? [], localPlayerId);
  }, [squadRoom, localPlayerId, engineKind]);

  // Connect to the built-in Node.js WebSocket multiplayer server (/ws)
  useEffect(() => {
    const client = new MultiplayerClient();
    mpClientRef.current = client;
    const unsubStatus = client.onStatus((st) => setMpStatus(st));
    const unsubMsg = client.onMessage((msg) => {
      if (msg.type === 'server:welcome') {
        setOnlineCount(msg.onlinePlayers);
        setLocalPlayerId(msg.playerId);
        // Auto-join invite link ?room=CODE once connected
        if (pendingRoomCodeRef.current) {
          const code = pendingRoomCodeRef.current;
          pendingRoomCodeRef.current = null;
          const chId = saveRef.current.selectedCharacter;
          client.send({
            type: 'room:join',
            roomCode: code,
            playerName: saveRef.current.playerName || CHARACTER_MAP[chId]?.name || 'Survivor',
            characterId: chId,
          });
        }
        return;
      }
      if (msg.type === 'error') {
        setRoomError(msg.message);
        return;
      }
      if (msg.type === 'room:update') {
        setSquadRoom(msg.room);
        setOnlineCount(msg.room.members.length);
        setRoomError(null);
        if (voiceStreamRef.current) {
          const myId = client.getLocalPlayerId();
          const activeIds = new Set(msg.room.members.map((m) => m.playerId));
          for (const pid of Array.from(voicePeersRef.current.keys())) {
            if (!activeIds.has(pid)) closeVoicePeer(pid);
          }
          for (const m of msg.room.members) {
            if (myId && m.playerId !== myId && myId < m.playerId) {
              ensureVoicePeer(m.playerId, true);
            }
          }
        }
        return;
      }
      if (msg.type === 'room:chat') {
        setChatMessages((prev) => [...prev.slice(-39), msg.message]);
        return;
      }
      if (msg.type === 'match:start') {
        setSquadRoom(msg.room);
        setRoomError(null);
        const targetMode = (
          msg.mode === 'br_solo' ||
          msg.mode === 'br_duo' ||
          msg.mode === 'br_squad' ||
          msg.mode === 'ghost_hunt' ||
          msg.mode === 'boss_survival' ||
          msg.mode === 'ranked_survival' ||
          msg.mode === 'training'
            ? msg.mode
            : 'br_squad'
        ) as GameModeId;
        setModal(null);
        setBrSummary(null);
        setHospSummary(null);
        setScreen('playing');
        if (brEngineRef.current) {
          brEngineRef.current.startMatch(targetMode);
        } else {
          setEngineKind('br');
          window.setTimeout(() => brEngineRef.current?.startMatch(targetMode), 60);
        }
        return;
      }
      if (msg.type === 'rtc:signal') {
        const sig = msg.signal as { type?: string; sdp?: string; candidate?: RTCIceCandidateInit };
        if (!voiceStreamRef.current) return;
        const pc = ensureVoicePeer(msg.fromPlayerId, false);
        if (!pc) return;
        if (sig.type === 'offer' && sig.sdp) {
          void pc
            .setRemoteDescription({ type: 'offer', sdp: sig.sdp })
            .then(() => pc.createAnswer())
            .then((ans) => pc.setLocalDescription(ans).then(() => ans))
            .then((ans) => {
              client.send({
                type: 'rtc:signal',
                targetPlayerId: msg.fromPlayerId,
                signal: { type: 'answer', sdp: ans.sdp },
              });
            })
            .catch(() => {});
        } else if (sig.type === 'answer' && sig.sdp) {
          void pc.setRemoteDescription({ type: 'answer', sdp: sig.sdp }).catch(() => {});
        } else if (sig.type === 'candidate' && sig.candidate) {
          void pc.addIceCandidate(sig.candidate).catch(() => {});
        }
        return;
      }

      const eng = brEngineRef.current;
      if (!eng) return;
      const myId = client.getLocalPlayerId();
      if (msg.type === 'room:init') {
        eng.clearRemotePlayers();
        setOnlineCount(msg.players.length);
        for (const p of msg.players) {
          if (p.playerId !== myId) eng.syncRemotePlayer(p);
        }
      } else if (msg.type === 'state:delta') {
        if (msg.removedIds) {
          for (const rid of msg.removedIds) eng.removeRemotePlayer(rid);
        }
        for (const p of msg.players) {
          if (p.playerId && p.playerId !== myId) {
            eng.syncRemotePlayer({
              playerId: p.playerId,
              characterId: p.characterId,
              x: p.x,
              y: p.y,
              z: p.z,
              yaw: p.yaw,
              hp: p.hp,
              alive: p.alive,
            });
          }
        }
      } else if (msg.type === 'combat:fire' && msg.shooterId !== myId) {
        eng.spawnRemoteTracer(msg.origin, msg.dir);
      }
    });
    client.connect();

    // Sync local player movement state to Node.js room at 10 Hz during gameplay
    const syncId = window.setInterval(() => {
      if (screenRef.current !== 'playing') return;
      const eng = brEngineRef.current;
      if (!eng || client.getStatus() !== 'connected') return;
      const st = eng.getPlayerNetState();
      netSeqRef.current += 1;
      client.send({
        type: 'input:move',
        seq: netSeqRef.current,
        ...st,
      });
    }, 100);

    return () => {
      window.clearInterval(syncId);
      stopVoiceChat();
      unsubStatus();
      unsubMsg();
      client.disconnect();
      mpClientRef.current = null;
    };
  }, []);

  const showTouchControls = useMemo(() => {
    if (screen !== 'playing' || modal !== null) return false;
    if (isMobileRoute) return true;
    if (save.settings.touchMode === 'always') return true;
    if (save.settings.touchMode === 'off') return false;
    return isTouchDevice;
  }, [screen, modal, isMobileRoute, save.settings.touchMode, isTouchDevice]);

  const commitSave = (next: SaveData) => {
    saveRef.current = next;
    persistSave(next);
    setSave(next);
    brEngineRef.current?.syncSave(next);
    hospitalEngineRef.current?.syncSave(next);
  };

  // Mount either BattleRoyaleEngine (primary) or legacy HorrorGameEngine (Chapter 1 Extraction)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    if (engineKind === 'br') {
      const engine = new BattleRoyaleEngine(container, saveRef.current, {
        onHudUpdate: (snap) => setBrHud(snap),
        onMatchEnded: (stats) => {
          const settled = settleBrMatch(saveRef.current, stats);
          saveRef.current = settled.save;
          setSave(settled.save);
          engine.syncSave(settled.save);
          setBrSummary(settled.summary);
          setHospSummary(null);
          setModal(null);
          setScreen('summary');
          engine.setScreen('summary');
          mpClientRef.current?.send({ type: 'queue:leave' });
          engine.clearRemotePlayers();
          const chName = CHARACTER_MAP[saveRef.current.selectedCharacter]?.name ?? 'Survivor';
          void submitLeaderboardEntry({
            matchId: stats.matchId,
            playerName: chName,
            mode: stats.mode,
            placement: stats.placement,
            kills: stats.playerKills,
            monsterKills: stats.monsterKills,
            damageDealt: stats.damageDealt,
            survivalSeconds: stats.survivalSeconds,
            diamondExtracted: settled.summary.diamondRetained,
            victory: stats.victory,
            isOfflineBots: stats.isOfflineBots,
          });
        },
        onPauseRequested: () => {
          if (modalRef.current) {
            setModal(null);
            if (screenRef.current === 'playing') engine.setScreen('playing');
            return;
          }
          if (screenRef.current === 'playing') {
            setScreen('paused');
            engine.setScreen('paused');
          } else if (screenRef.current === 'paused') {
            setScreen('playing');
            engine.setScreen('playing');
          }
        },
        onToggleModal: (panel) => {
          if (modalRef.current === panel) {
            setModal(null);
            if (screenRef.current === 'playing') engine.setScreen('playing');
          } else {
            setModal(panel);
            engine.setScreen('paused');
          }
        },
        onCameraModeChange: (mode) => {
          const next = updateSettings(saveRef.current, { cameraMode: mode });
          commitSave(next);
        },
        onLoadProgress: (pct, label) => {
          setLoadState({ active: pct < 100, pct, label });
        },
        onLobbySlotsProjected: (slots) => {
          setProjectedSlots(slots);
        },
      });
      brEngineRef.current = engine;
      return () => {
        engine.dispose();
        brEngineRef.current = null;
      };
    }

    // Legacy Chapter 1 Hospital Extraction Engine
    const engine = new HorrorGameEngine(container, saveRef.current, {
      onHudUpdate: (snap) => {
        setHospHud(snap);
        const cur = saveRef.current;
        if (screenRef.current === 'playing' && cur.activeRun && !cur.activeRun.settlementProcessed) {
          const sig = `${snap.hasWardKey ? 1 : 0}|${snap.hasLabKey ? 1 : 0}|${snap.openedDoors.join(',')}|${snap.collectedLootIds.join(',')}|${snap.revealedSecretDoors.join(',')}|${snap.discoveredRooms.join(',')}|${snap.runGhostCores}`;
          if (sig !== runSyncSigRef.current) {
            runSyncSigRef.current = sig;
            const updated: SaveData = {
              ...cur,
              activeRun: {
                ...cur.activeRun,
                hasWardKey: snap.hasWardKey,
                hasLabKey: snap.hasLabKey,
                openedDoors: snap.openedDoors,
                collectedLootIds: snap.collectedLootIds,
                revealedSecretDoors: snap.revealedSecretDoors,
                discoveredRooms: snap.discoveredRooms,
                ghostCoresEarned: Math.max(cur.activeRun.ghostCoresEarned, snap.runGhostCores),
              },
              lastPlayedAt: Date.now(),
            };
            saveRef.current = updated;
            persistSave(updated);
          }
        }
      },
      onDiamondCollected: (roomId) => {
        const cur = saveRef.current;
        if (!cur.activeRun) return;
        commitSave({
          ...cur,
          activeRun: {
            ...cur.activeRun,
            diamondCollected: true,
            extractionActive: true,
            diamondSpawnRoom: roomId,
          },
          lastPlayedAt: Date.now(),
        });
      },
      onLootCollected: (kind, amount, _label, roomId) => {
        const cur = saveRef.current;
        const nextInv = { ...cur.inventory };
        let nextCores = cur.activeRun?.ghostCoresEarned ?? 0;
        if (kind === 'ghost_core') {
          nextCores += amount;
        } else {
          nextInv[kind] = (nextInv[kind] ?? 0) + amount;
        }
        commitSave({
          ...cur,
          inventory: nextInv,
          activeRun: cur.activeRun
            ? {
                ...cur.activeRun,
                ghostCoresEarned: nextCores,
                discoveredRooms: Array.from(new Set([...cur.activeRun.discoveredRooms, roomId])),
              }
            : null,
          lastPlayedAt: Date.now(),
        });
      },
      onRoomDiscovered: (roomId, secret) => {
        const cur = saveRef.current;
        if (!cur.activeRun) return;
        commitSave({
          ...cur,
          discoveredSecretsGlobal: secret
            ? Array.from(new Set([...cur.discoveredSecretsGlobal, roomId]))
            : cur.discoveredSecretsGlobal,
          activeRun: {
            ...cur.activeRun,
            discoveredRooms: Array.from(new Set([...cur.activeRun.discoveredRooms, roomId])),
            secretsFound: secret
              ? Array.from(new Set([...cur.activeRun.secretsFound, roomId]))
              : cur.activeRun.secretsFound,
          },
        });
      },
      onInventoryConsumed: (itemId) => {
        const cur = saveRef.current;
        commitSave({
          ...cur,
          inventory: {
            ...cur.inventory,
            [itemId]: Math.max(0, (cur.inventory[itemId] ?? 0) - 1),
          },
        });
      },
      onCameraModeChange: (mode) => {
        commitSave(updateSettings(saveRef.current, { cameraMode: mode }));
      },
      onPauseRequested: () => {
        if (modalRef.current) {
          setModal(null);
          if (screenRef.current === 'playing') engine.setScreen('playing');
          return;
        }
        if (screenRef.current === 'playing') {
          setScreen('paused');
          engine.setScreen('paused');
        } else if (screenRef.current === 'paused') {
          setScreen('playing');
          engine.setScreen('playing');
        }
      },
      onToggleModal: (panel) => {
        if (modalRef.current === panel) {
          setModal(null);
          if (screenRef.current === 'playing') engine.setScreen('playing');
        } else {
          setModal(panel);
          engine.setScreen('paused');
        }
      },
      onRunEnded: (outcome, stats) => {
        const cur = saveRef.current;
        const region =
          CURSED_REGIONS.find((r) => r.id === (cur.activeRun?.regionId ?? 'hospital')) ??
          CURSED_REGIONS[0];
        const runId = cur.activeRun?.runId ?? `fallback_${Date.now()}`;
        const settled = settleRun(cur, {
          runId,
          outcome,
          regionName: region.name,
          diamondCollected: stats.diamondCollected,
          diamondRunValue: stats.diamondRunValue,
          ghostCoresEarned: stats.ghostCoresEarned,
          xpEarned: stats.xpEarned,
          secretsFound: stats.secretsFound,
          survivalSeconds: stats.survivalSeconds,
          causeOfDeath: stats.causeOfDeath,
        });
        saveRef.current = settled.save;
        setSave(settled.save);
        engine.syncSave(settled.save);
        setHospSummary(settled.summary);
        setBrSummary(null);
        setModal(null);
        setScreen('summary');
        engine.setScreen('summary');
        void settleExtractionOnServer({
          runId,
          outcome,
          diamondCollected: stats.diamondCollected,
          diamondValue: stats.diamondRunValue,
          ghostCoresEarned: stats.ghostCoresEarned,
        });
      },
    });
    hospitalEngineRef.current = engine;

    // Immediately start the pending hospital run after swapping engines
    const pick = pickDiamondSpawn();
    const cur = saveRef.current;
    if (
      cur.activeRun &&
      !cur.activeRun.settlementProcessed &&
      !cur.settledRunIds.includes(cur.activeRun.runId)
    ) {
      runSyncSigRef.current = '';
      engine.startRun(
        cur.activeRun.diamondSpawnRoom,
        cur.activeRun.diamondValue,
        true,
        cur.activeRun
      );
    } else {
      const { save: nextSave, run } = startNewActiveRun(
        cur,
        'hospital',
        pick.roomId,
        pick.baseValue
      );
      saveRef.current = nextSave;
      runSyncSigRef.current = '';
      setSave(nextSave);
      engine.syncSave(nextSave);
      engine.startRun(run.diamondSpawnRoom, run.diamondValue, true);
    }

    return () => {
      engine.dispose();
      hospitalEngineRef.current = null;
    };
  }, [engineKind]);

  const setActiveEngineScreen = (next: GameScreen) => {
    setScreen(next);
    if (engineKind === 'br') {
      brEngineRef.current?.setScreen(next);
    } else {
      hospitalEngineRef.current?.setScreen(next);
    }
  };

  const handleLaunchMode = (modeId: GameModeId) => {
    const updated = selectMode(saveRef.current, modeId);
    commitSave(updated);
    setModal(null);
    setBrSummary(null);
    setHospSummary(null);

    if (modeId === 'hospital_extraction') {
      setScreen('playing');
      setEngineKind('hospital');
      return;
    }

    if (engineKind !== 'br') {
      setEngineKind('br');
      // Small tick to let BR engine mount before starting match
      window.setTimeout(() => {
        setScreen('playing');
        brEngineRef.current?.startMatch(modeId);
      }, 40);
      return;
    }
    setScreen('playing');
    brEngineRef.current?.startMatch(modeId);
    const chId = saveRef.current.selectedCharacter;
    const chName = CHARACTER_MAP[chId]?.name ?? 'Survivor';
    const netMode =
      modeId === 'br_duo'
        ? 'duo'
        : modeId === 'br_squad'
          ? 'squad'
          : modeId === 'ranked_survival'
            ? 'ranked'
            : modeId === 'ghost_hunt'
              ? 'ghost_hunting'
              : modeId === 'boss_survival'
                ? 'boss_survival'
                : modeId === 'training'
                  ? 'training'
                  : 'solo';
    mpClientRef.current?.send({
      type: 'queue:join',
      mode: netMode,
      roomId: `bd-${netMode}`,
      playerName: chName,
      characterId: chId,
    });
  };

  const handleReturnToLobby = () => {
    setModal(null);
    setBrSummary(null);
    setHospSummary(null);
    setScreen('menu');
    mpClientRef.current?.send({ type: 'queue:leave' });
    setSquadRoom(null);
    setChatMessages([]);
    stopVoiceChat();
    brEngineRef.current?.clearRemotePlayers();
    brEngineRef.current?.syncSquadLobbyMembers([], localPlayerId);
    if (engineKind === 'hospital') {
      setEngineKind('br');
    } else {
      brEngineRef.current?.setScreen('menu');
    }
  };

  const handleCreateSquadRoom = () => {
    setRoomError(null);
    const chId = saveRef.current.selectedCharacter;
    mpClientRef.current?.send({
      type: 'room:create',
      mode: 'br_squad',
      playerName: saveRef.current.playerName || CHARACTER_MAP[chId]?.name || 'Survivor',
      characterId: chId,
      maxPlayers: 4,
    });
  };

  const handleJoinSquadByCode = (code: string) => {
    setRoomError(null);
    const chId = saveRef.current.selectedCharacter;
    mpClientRef.current?.send({
      type: 'room:join',
      roomCode: code,
      playerName: saveRef.current.playerName || CHARACTER_MAP[chId]?.name || 'Survivor',
      characterId: chId,
    });
  };

  const handleRandomSquadMatch = () => {
    setRoomError(null);
    const chId = saveRef.current.selectedCharacter;
    mpClientRef.current?.send({
      type: 'room:matchmake',
      mode: 'br_squad',
      playerName: saveRef.current.playerName || CHARACTER_MAP[chId]?.name || 'Survivor',
      characterId: chId,
    });
  };

  const handleLeaveSquadRoom = () => {
    mpClientRef.current?.send({ type: 'queue:leave' });
    setSquadRoom(null);
    setChatMessages([]);
    setRoomError(null);
    stopVoiceChat();
    brEngineRef.current?.syncSquadLobbyMembers([], localPlayerId);
  };

  const handleToggleSquadReady = () => {
    const me = squadRoomRef.current?.members.find((m) => m.playerId === localPlayerId);
    if (!me) return;
    mpClientRef.current?.send({ type: 'room:ready', ready: !me.ready });
  };

  const handleStartSquadMatch = () => {
    mpClientRef.current?.send({ type: 'room:start' });
  };

  const handleSendSquadChat = (text: string) => {
    mpClientRef.current?.send({ type: 'room:chat', text });
  };

  const handleToggleVoice = async () => {
    setVoiceError(null);
    if (voiceActive) {
      stopVoiceChat();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError('Voice chat requires HTTPS microphone access in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceStreamRef.current = stream;
      setVoiceActive(true);
      setVoiceMuted(false);
      const members = squadRoomRef.current?.members ?? [];
      for (const m of members) {
        if (localPlayerId && m.playerId !== localPlayerId) {
          ensureVoicePeer(m.playerId, true);
        }
      }
    } catch {
      setVoiceError('Microphone permission denied or no mic detected.');
      setVoiceActive(false);
    }
  };

  const handleToggleVoiceMute = () => {
    const stream = voiceStreamRef.current;
    if (!stream) return;
    const nextMuted = !voiceMuted;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setVoiceMuted(nextMuted);
  };

  const handleResume = () => {
    setModal(null);
    setActiveEngineScreen('playing');
  };

  const handleOpenModal = (panel: ModalPanel) => {
    setModal(panel);
    if (screen === 'playing') {
      brEngineRef.current?.setScreen('paused');
      hospitalEngineRef.current?.setScreen('paused');
    }
  };

  const handleCloseModal = () => {
    setModal(null);
    if (screen === 'playing') {
      brEngineRef.current?.setScreen('playing');
      hospitalEngineRef.current?.setScreen('playing');
    }
  };

  const handleBuyUpgrade = (key: UpgradeKey) => {
    const next = purchaseUpgrade(saveRef.current, key);
    if (next) commitSave(next);
  };

  const handleSelectCharacter = (id: CharacterId) => {
    const next = selectCharacter(saveRef.current, id);
    commitSave(next);
    if (squadRoomRef.current) {
      mpClientRef.current?.send({
        type: 'room:character',
        characterId: id,
        playerName: next.playerName || CHARACTER_MAP[id]?.name || 'Survivor',
      });
    }
  };

  const handleUnlockCharacter = (id: CharacterId) => {
    const next = unlockCharacter(saveRef.current, id);
    if (next) commitSave(next);
  };

  const handleUpdateOutfit = (patch: Partial<CharacterOutfit>) => {
    const next = updateOutfit(saveRef.current, patch);
    saveRef.current = next;
    setSave(next);
    brEngineRef.current?.setOutfit(next.outfit);
  };

  const handleCraftSupply = (itemId: 'medkit' | 'battery' | 'ghost_salt') => {
    const next = craftSupplyWithCores(saveRef.current, itemId);
    if (next) commitSave(next);
  };

  const handleSettingsChange = (patch: Partial<GameSettings>) => {
    commitSave(updateSettings(saveRef.current, patch));
  };

  const handlePlayerNameChange = (name: string) => {
    const next = updatePlayerName(saveRef.current, name);
    commitSave(next);
    if (squadRoomRef.current) {
      mpClientRef.current?.send({
        type: 'room:character',
        characterId: next.selectedCharacter,
        playerName: next.playerName,
      });
    }
  };

  const handleResetSave = () => {
    const fresh = resetSave();
    commitSave(fresh);
    handleReturnToLobby();
  };

  const rankDef = getRankForXp(save.xp);
  const selectedModeDef = GAME_MODES.find((m) => m.id === save.selectedMode) ?? GAME_MODES[0];
  const selectedCharDef = CHARACTER_MAP[save.selectedCharacter] ?? CHARACTER_MAP.vex;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#080a0d] text-[#eceef2]">
      {/* Isolated Full-Viewport WebGL Mount */}
      <div ref={mountRef} className="fixed inset-0 z-0 h-full w-full" />

      {/* Subtle Vignette in Lobby / Pause */}
      {(screen === 'menu' || screen === 'paused') && (
        <div className="pointer-events-none fixed inset-0 z-[2] cinema-vignette" />
      )}

      {/* Real Staged World Loading Progress Overlay */}
      {loadState.active && engineKind === 'br' && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#070b0f] p-6">
          <div className="w-full max-w-md space-y-3 border border-white/15 bg-[#0b1016] p-6">
            <h2 className="font-display text-xl font-semibold tracking-wider text-white">
              DON&apos;T LOOK BEHIND
            </h2>
            <p className="text-xs text-[#94a3b8]">{loadState.label}</p>
            <div className="h-2 w-full bg-white/10">
              <div
                className="h-full bg-[#c23030] origin-left transition-transform duration-150"
                style={{ transform: `scaleX(${Math.max(0.02, loadState.pct / 100)})` }}
              />
            </div>
            <div className="flex justify-between font-mono-num text-[11px] text-[#7c8798]">
              <span>Bangladesh Open World</span>
              <span>{Math.round(loadState.pct)}%</span>
            </div>
          </div>
        </div>
      )}

      {/* ==================== FREE FIRE-STYLE 3D MULTIPLAYER LOBBY ==================== */}
      {screen === 'menu' && (
        <FreeFireLobbyOverlay
          playerName={save.playerName || selectedCharDef.name}
          rank={rankDef.rank}
          rankName={rankDef.name}
          diamondWallet={save.diamondWallet}
          ghostCores={save.ghostCores}
          selectedMode={save.selectedMode}
          selectedCharName={selectedCharDef.name}
          mpStatus={mpStatus}
          onlineCount={onlineCount}
          squadRoom={squadRoom}
          localPlayerId={localPlayerId}
          projectedSlots={projectedSlots}
          localReadySolo={localReadySolo}
          voiceActive={voiceActive}
          voiceMuted={voiceMuted}
          voiceError={voiceError}
          voicePeerCount={voicePeerCount}
          chatMessages={chatMessages}
          roomError={roomError}
          onOpenModal={handleOpenModal}
          onOpenCharacterTab={(tab) => handleOpenModal(tab === 'upgrades' ? 'upgrades' : 'character')}
          onCreateRoom={handleCreateSquadRoom}
          onJoinRoomByCode={handleJoinSquadByCode}
          onMatchmake={handleRandomSquadMatch}
          onLeaveRoom={handleLeaveSquadRoom}
          onToggleReady={() => {
            if (squadRoomRef.current) handleToggleSquadReady();
            else setLocalReadySolo((v) => !v);
          }}
          onStartMatch={() => {
            if (squadRoomRef.current) handleStartSquadMatch();
            else handleLaunchMode(selectedModeDef.id);
          }}
          onToggleVoice={() => void handleToggleVoice()}
          onToggleVoiceMute={handleToggleVoiceMute}
          onSendChat={handleSendSquadChat}
          onClearError={() => {
            setRoomError(null);
            setVoiceError(null);
          }}
        />
      )}

      {/* ==================== IN-GAME HUD ==================== */}
      {screen === 'playing' && modal === null && engineKind === 'br' && brHud && (
        <ShooterHud
          hud={brHud}
          showTouchControls={showTouchControls}
          onOpenMap={() => handleOpenModal('map')}
          onOpenInventory={() => handleOpenModal('inventory')}
          onOpenWeapons={() => handleOpenModal('weapons')}
          onToggleCamera={() => brEngineRef.current?.toggleCameraMode()}
          onPause={() => setActiveEngineScreen('paused')}
          onSwitchSlot={(idx) => brEngineRef.current?.switchSlot(idx)}
          onReload={() => brEngineRef.current?.triggerReload()}
          onGrenade={() => brEngineRef.current?.throwGrenade()}
          onHeal={() => brEngineRef.current?.useMedkit()}
          onSkill={() => brEngineRef.current?.triggerSkill()}
          onInteract={() => brEngineRef.current?.triggerInteract()}
        />
      )}

      {screen === 'playing' && modal === null && engineKind === 'hospital' && hospHud && (
        <GameHud
          hud={hospHud}
          rank={rankDef.rank}
          rankName={rankDef.name}
          xp={save.xp}
          ghostCoresWallet={save.ghostCores}
          diamondWallet={save.diamondWallet}
          showTouchHints={showTouchControls}
          onOpenMap={() => handleOpenModal('map')}
          onOpenInventory={() => handleOpenModal('inventory')}
          onToggleCamera={() => hospitalEngineRef.current?.toggleCameraMode()}
          onPause={() => setActiveEngineScreen('paused')}
          onQuickInteract={() => hospitalEngineRef.current?.triggerInteract()}
          onQuickHeal={() => hospitalEngineRef.current?.useInventoryItem('medkit')}
          onQuickSalt={() => hospitalEngineRef.current?.useInventoryItem('ghost_salt')}
          onGhostSense={() => hospitalEngineRef.current?.triggerGhostSense()}
          onToggleFlashlight={() => hospitalEngineRef.current?.toggleFlashlight()}
        />
      )}

      {/* ==================== MOBILE TOUCH CONTROLS ==================== */}
      {engineKind === 'br' && brHud && (
        <TouchControls
          visible={showTouchControls}
          shooterMode
          touchScale={save.settings.touchScale}
          hudLayout={save.settings.hudLayouts[save.settings.activeHudLayoutId]}
          canInteract={brHud.canInteract}
          canRevive={Boolean(brHud.downedTeammate)}
          flashlightOn={false}
          crouching={brHud.crouching}
          ghostSenseReady={brHud.skillCooldown <= 0}
          aiming={brHud.aiming}
          skillReady={brHud.skillCooldown <= 0}
          grenades={brHud.grenades}
          medkits={brHud.medkits}
          onMove={(x, y) => brEngineRef.current?.setJoystick(x, y)}
          onSprintChange={(active) => brEngineRef.current?.setTouchSprint(active)}
          onToggleCrouch={() => brEngineRef.current?.toggleCrouch()}
          onJump={() => brEngineRef.current?.triggerJump()}
          onInteract={() => brEngineRef.current?.triggerInteract()}
          onRevive={() => brEngineRef.current?.triggerInteract()}
          onToggleFlashlight={() => {}}
          onOpenInventory={() => handleOpenModal('inventory')}
          onOpenMap={() => handleOpenModal('map')}
          onGhostSense={() => brEngineRef.current?.triggerSkill()}
          onFireChange={(f) => brEngineRef.current?.setFiring(f)}
          onToggleAim={() => brEngineRef.current?.toggleAim()}
          onReload={() => brEngineRef.current?.triggerReload()}
          onSwitchWeapon={() => brEngineRef.current?.switchSlot()}
          onGrenade={() => brEngineRef.current?.throwGrenade()}
          onHeal={() => brEngineRef.current?.useMedkit()}
          onSkill={() => brEngineRef.current?.triggerSkill()}
          onLookDelta={(dx, dy) => brEngineRef.current?.adjustLookDelta(dx, dy)}
        />
      )}

      {/* Dismissible portrait rotate tip during active mobile gameplay */}
      {screen === 'playing' && isPortraitPhone && !rotateHintDismissed && (
        <div className="fixed top-2 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 border border-amber-400/45 bg-[#171209]/95 px-3 py-1.5 text-[11px] text-amber-200">
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Rotate phone to Landscape for best aim</span>
          <button
            type="button"
            onClick={() => setRotateHintDismissed(true)}
            aria-label="Dismiss rotate hint"
            className="ml-1 text-white/70 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* iOS Safari Home Screen Install Guide Modal */}
      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install on iPhone or iPad"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowIOSGuide(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <div className="w-full max-w-sm border border-white/20 bg-[#0b0e13] p-5 text-xs text-[#cbd5e1]">
            <h3 className="font-display text-base font-semibold text-white">
              Install on iPhone / iPad
            </h3>
            <p className="mt-2 leading-relaxed">
              1. Tap the <strong className="text-white">Share</strong> button in Safari toolbar.
              <br />
              2. Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.
              <br />
              3. Launch from your Home Screen in full-screen Mobile Mode.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 w-full border border-white/25 bg-[#141923] py-2 font-semibold text-white hover:bg-[#1e2635]"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {engineKind === 'hospital' && hospHud && (
        <TouchControls
          visible={showTouchControls}
          touchScale={save.settings.touchScale}
          hudLayout={save.settings.hudLayouts[save.settings.activeHudLayoutId]}
          canInteract={hospHud.canInteract}
          flashlightOn={hospHud.flashlightOn}
          crouching={hospHud.crouching}
          ghostSenseReady={hospHud.ghostSenseCooldown <= 0}
          onMove={(x, y) => hospitalEngineRef.current?.setJoystick(x, y)}
          onSprintChange={(active) => hospitalEngineRef.current?.setTouchSprint(active)}
          onToggleCrouch={() => hospitalEngineRef.current?.toggleCrouch()}
          onJump={() => hospitalEngineRef.current?.triggerJump()}
          onInteract={() => hospitalEngineRef.current?.triggerInteract()}
          onToggleFlashlight={() => hospitalEngineRef.current?.toggleFlashlight()}
          onOpenInventory={() => handleOpenModal('inventory')}
          onOpenMap={() => handleOpenModal('map')}
          onGhostSense={() => hospitalEngineRef.current?.triggerGhostSense()}
        />
      )}

      {/* ==================== PAUSE OVERLAY ==================== */}
      {screen === 'paused' && modal === null && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/74 p-4">
          <div className="w-full max-w-sm border border-white/15 bg-[#0b0e13] p-6 text-center">
            <h2 className="font-display text-2xl font-semibold tracking-wider text-white">
              Paused
            </h2>
            <p className="mt-1 text-xs text-[#8e99aa]">
              {engineKind === 'br'
                ? brHud?.districtName ?? selectedModeDef.name
                : hospHud?.currentRoomName ?? 'Chapter 1: The Abandoned Hospital'}
            </p>
            <div className="mt-5 grid gap-2">
              <button
                type="button"
                onClick={handleResume}
                className="bg-[#c23030] py-2.5 text-sm font-semibold text-white hover:bg-[#a62626]"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => handleOpenModal('map')}
                className="border border-white/15 bg-[#12171f] py-2 text-xs font-medium text-[#eceef2] hover:border-white/35"
              >
                Tactical Map
              </button>
              {engineKind === 'br' && (
                <button
                  type="button"
                  onClick={() => handleOpenModal('weapons')}
                  className="border border-white/15 bg-[#12171f] py-2 text-xs font-medium text-amber-200 hover:border-amber-300/45"
                >
                  Armory & Weapons
                </button>
              )}
              <button
                type="button"
                onClick={() => handleOpenModal('inventory')}
                className="border border-white/15 bg-[#12171f] py-2 text-xs font-medium text-[#eceef2] hover:border-white/35"
              >
                Inventory
              </button>
              <button
                type="button"
                onClick={() => handleOpenModal('settings')}
                className="border border-white/15 bg-[#12171f] py-2 text-xs font-medium text-[#eceef2] hover:border-white/35"
              >
                Settings
              </button>
              <button
                type="button"
                onClick={handleReturnToLobby}
                className="mt-2 border border-white/10 py-2 text-xs text-[#9aa3b2] hover:text-white"
              >
                Return to Lobby
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODE SELECTOR MODAL ==================== */}
      {modal === 'modes' && (
        <ModeSelectModal
          selectedMode={save.selectedMode}
          onSelectMode={(modeId) => commitSave(selectMode(saveRef.current, modeId))}
          onClose={handleCloseModal}
        />
      )}

      {/* ==================== SHARED MODALS ==================== */}
      {(modal === 'character' || modal === 'upgrades') && (
        <CharacterModal
          save={save}
          initialTab={modal === 'upgrades' ? 'upgrades' : 'survivors'}
          onClose={handleCloseModal}
          onBuyUpgrade={handleBuyUpgrade}
          onSelectCharacter={handleSelectCharacter}
          onUnlockCharacter={handleUnlockCharacter}
          onUpdateOutfit={handleUpdateOutfit}
        />
      )}

      {modal === 'weapons' && (
        <LoadoutModal
          inTraining={engineKind === 'br' && brHud?.mode === 'training'}
          onClose={handleCloseModal}
          onEquipTrainingWeapon={(id) => brEngineRef.current?.equipTrainingWeapon(id)}
        />
      )}

      {modal === 'inventory' && (
        <InventoryModal
          save={save}
          inRun={screen === 'playing' || screen === 'paused'}
          onClose={handleCloseModal}
          onUseItem={(id) => {
            if (engineKind === 'br') {
              if (id === 'medkit') brEngineRef.current?.useMedkit();
              if (screen === 'playing') handleCloseModal();
            } else {
              const ok = hospitalEngineRef.current?.useInventoryItem(id);
              if (ok && screen === 'playing') handleCloseModal();
            }
          }}
          onCraftSupply={handleCraftSupply}
        />
      )}

      {modal === 'map' && engineKind === 'br' && (
        <BrMapModal hud={brHud} onClose={handleCloseModal} />
      )}

      {modal === 'map' && engineKind === 'hospital' && (
        <MapModal
          save={save}
          hud={hospHud}
          inRun={screen === 'playing' || screen === 'paused'}
          onClose={handleCloseModal}
          onDeployRegion={() => handleLaunchMode('hospital_extraction')}
        />
      )}

      {modal === 'multiplayer' && (
        <MultiplayerModal
          status={mpStatus}
          serverUrl={mpClientRef.current?.getServerUrl() ?? ''}
          onClose={handleCloseModal}
          onRetryConnect={() => mpClientRef.current?.connect()}
        />
      )}

      {modal === 'settings' && (
        <SettingsModal
          save={save}
          onClose={handleCloseModal}
          onChangeSettings={handleSettingsChange}
          onChangePlayerName={handlePlayerNameChange}
          onOpenCustomHud={() => handleOpenModal('hud_editor')}
          onResetSave={handleResetSave}
        />
      )}

      {modal === 'hud_editor' && (
        <CustomHudEditor
          layouts={save.settings.hudLayouts}
          activeSlotId={save.settings.activeHudLayoutId}
          onSaveAndApply={(slotId, layout) => {
            commitSave(saveHudLayout(saveRef.current, slotId, layout));
          }}
          onCancel={() => handleOpenModal('settings')}
        />
      )}

      {modal === 'credits' && <CreditsModal onClose={handleCloseModal} />}

      {/* ==================== SUMMARIES ==================== */}
      {screen === 'summary' && brSummary && (
        <MatchSummaryModal
          summary={brSummary}
          seasonTier={save.brStats.seasonTier}
          onPlayAgain={() => handleLaunchMode(brSummary.mode)}
          onLobby={handleReturnToLobby}
          onOpenUpgrades={() => {
            handleReturnToLobby();
            setModal('upgrades');
          }}
        />
      )}

      {screen === 'summary' && hospSummary && (
        <RunSummaryModal
          summary={hospSummary}
          onRetry={() => handleLaunchMode('hospital_extraction')}
          onMenu={handleReturnToLobby}
          onOpenUpgrades={() => {
            handleReturnToLobby();
            setModal('upgrades');
          }}
        />
      )}
    </div>
  );
}
