import React, { useState } from 'react';
import {
  Backpack,
  Check,
  Clock,
  Copy,
  Crosshair,
  Crown,
  Diamond,
  Globe,
  Layers,
  LogOut,
  MessageSquare,
  Mic,
  MicOff,
  Play,
  Plus,
  Send,
  Settings,
  Shirt,
  User,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { getModeDisplayTitle, getModePreviewImage } from './ModeSelectModal';
import { CHARACTER_MAP } from '../game/characters';
import type { MultiplayerStatus } from '../game/multiplayer';
import type {
  GameModeId,
  ModalPanel,
  SquadChatMessage,
  SquadRoomSnapshot,
} from '../game/types';

export interface ProjectedLobbySlot {
  slotIndex: number;
  xPct: number;
  yHeadPct: number;
  yFeetPct: number;
  visible: boolean;
}

interface FreeFireLobbyOverlayProps {
  playerName: string;
  rank: number;
  rankName: string;
  diamondWallet: number;
  ghostCores: number;
  selectedMode: GameModeId;
  selectedCharName: string;
  mpStatus: MultiplayerStatus;
  onlineCount: number;
  squadRoom: SquadRoomSnapshot | null;
  localPlayerId: string | null;
  projectedSlots: ProjectedLobbySlot[];
  localReadySolo: boolean;
  voiceActive: boolean;
  voiceMuted: boolean;
  voiceError: string | null;
  voicePeerCount: number;
  chatMessages: SquadChatMessage[];
  roomError: string | null;
  onOpenModal: (panel: ModalPanel) => void;
  onOpenCharacterTab: (tab: 'survivors' | 'upgrades') => void;
  onCreateRoom: () => void;
  onJoinRoomByCode: (code: string) => void;
  onMatchmake: () => void;
  onLeaveRoom: () => void;
  onToggleReady: () => void;
  onStartMatch: () => void;
  onToggleVoice: () => void;
  onToggleVoiceMute: () => void;
  onSendChat: (text: string) => void;
  onClearError: () => void;
}

export const FreeFireLobbyOverlay: React.FC<FreeFireLobbyOverlayProps> = ({
  playerName,
  rank,
  rankName,
  diamondWallet,
  ghostCores,
  selectedMode,
  selectedCharName,
  mpStatus,
  onlineCount,
  squadRoom,
  localPlayerId,
  projectedSlots,
  localReadySolo,
  voiceActive,
  voiceMuted,
  voiceError,
  voicePeerCount,
  chatMessages,
  roomError,
  onOpenModal,
  onOpenCharacterTab,
  onCreateRoom,
  onJoinRoomByCode,
  onMatchmake,
  onLeaveRoom,
  onToggleReady,
  onStartMatch,
  onToggleVoice,
  onToggleVoiceMute,
  onSendChat,
  onClearError,
}) => {
  const [inviteDrawerOpen, setInviteDrawerOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [chatDraft, setChatDraft] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const connected = mpStatus === 'connected';
  const isHost = !squadRoom || (Boolean(localPlayerId) && squadRoom.hostId === localPlayerId);
  const localMember = squadRoom?.members.find((m) => m.playerId === localPlayerId) ?? null;
  const isReady = squadRoom ? Boolean(localMember?.ready) : localReadySolo;
  const modeTitle = getModeDisplayTitle(selectedMode);
  const modePreview = getModePreviewImage(selectedMode);

  const copyText = async (value: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(value);
      if (kind === 'code') {
        setCopiedCode(true);
        window.setTimeout(() => setCopiedCode(false), 1800);
      } else {
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 1800);
      }
    } catch {
      // Clipboard API may be blocked in restricted iframes
    }
  };

  const buildInviteUrl = () => {
    if (!squadRoom) return '';
    const url = new URL(window.location.href);
    url.searchParams.set('room', squadRoom.roomCode);
    return url.toString();
  };

  const handleOpenInvite = () => {
    setInviteDrawerOpen(true);
    if (!squadRoom && connected) {
      onCreateRoom();
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (cleaned.length < 4) return;
    onJoinRoomByCode(cleaned);
    setCodeInput('');
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatDraft.trim();
    if (!text) return;
    onSendChat(text);
    setChatDraft('');
  };

  // Fallback balanced horizontal positions before first 3D projection arrives
  const fallbackX = [25, 41.5, 58.5, 75];

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between px-safe pt-safe pb-safe">
      {/* ==================== CENTER 3D WORLD-SPACE PLAYER SLOT LABELS ==================== */}
      <div className="pointer-events-none fixed inset-0 z-[11]">
        {[0, 1, 2, 3].map((slotIdx) => {
          const proj = projectedSlots.find((s) => s.slotIndex === slotIdx);
          const xPct = proj && proj.visible ? proj.xPct : fallbackX[slotIdx];
          const headYPct = proj && proj.visible ? Math.max(14, Math.min(48, proj.yHeadPct - 3)) : 28;
          const feetYPct = proj && proj.visible ? Math.max(54, Math.min(82, proj.yFeetPct + 1.5)) : 70;

          // Map real connected squad members directly to their assigned 3D podium slot.
          // When solo (no squadRoom yet), local player occupies SLOT 1 — HOST; slots 2-4 stay EMPTY / INVITE.
          const member = squadRoom
            ? squadRoom.members.find((m) => m.slotIndex === slotIdx) ?? null
            : slotIdx === 0
              ? {
                  playerId: localPlayerId ?? 'local',
                  playerName,
                  characterId: 'vex' as const,
                  slotIndex: 0,
                  ready: localReadySolo,
                  hp: 100,
                  maxHp: 100,
                  alive: true,
                }
              : null;

          const slotHost = squadRoom ? Boolean(member && member.playerId === squadRoom.hostId) : slotIdx === 0;

          return (
            <React.Fragment key={slotIdx}>
              {/* Overhead username / status tag floating cleanly over 3D head */}
              <div
                style={{ left: `${xPct}%`, top: `${headYPct}%` }}
                className="pointer-events-auto absolute -translate-x-1/2 -translate-y-full"
              >
                {member ? (
                  <div className="flex flex-col items-center">
                    <div className="flex items-center gap-1 whitespace-nowrap border-b border-[#d4a437]/70 bg-[#080a0e]/86 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-white">
                      {slotHost && <Crown className="h-3 w-3 shrink-0 text-[#d4a437]" aria-label="Host" />}
                      <span className="max-w-[110px] truncate">{member.playerName}</span>
                    </div>
                    <span
                      className={`mt-0.5 text-[9px] font-semibold uppercase tracking-widest ${
                        slotHost
                          ? 'text-[#e5be5c]'
                          : member.ready
                            ? 'text-emerald-300'
                            : 'text-[#cbd5e1]'
                      }`}
                    >
                      {slotHost
                        ? member.ready
                          ? 'HOST · READY'
                          : 'HOST'
                        : member.ready
                          ? 'READY'
                          : 'WAITING'}
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleOpenInvite}
                    className="group flex flex-col items-center gap-1 transition-transform hover:scale-105"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-full border border-dashed border-[#d4a437]/55 bg-[#090c11]/72 text-[#d4a437] group-hover:border-[#f0c75e] group-hover:bg-[#1a150b]/88">
                      <Plus className="h-4 w-4" />
                    </span>
                    <span className="whitespace-nowrap bg-[#080a0e]/80 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-widest text-[#cbd5e1] group-hover:text-white">
                      Invite
                    </span>
                  </button>
                )}
              </div>

              {/* Ground slot number marker beneath feet */}
              <div
                style={{ left: `${xPct}%`, top: `${feetYPct}%` }}
                className="pointer-events-none absolute -translate-x-1/2 whitespace-nowrap text-[9px] font-mono-num uppercase tracking-widest text-[#94a3b8]/90"
              >
                {`P${slotIdx + 1}`}
                {slotIdx === 0 && !squadRoom ? ' · HOST' : ''}
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {/* ==================== TOP BAR ==================== */}
      <header className="[@media(max-height:520px)]:py-1 pointer-events-auto relative z-20 flex items-center justify-between gap-3 border-b border-white/10 bg-[#07090d]/92 px-3 py-2 sm:px-5">
        {/* Left: Game Logo + Level + Username */}
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-base font-bold tracking-[0.14em] text-white sm:text-xl leading-none whitespace-nowrap">
              DON&apos;T LOOK BEHIND
            </h1>
            <div className="mt-1 flex items-center gap-2 text-[11px] text-[#cbd5e1]">
              <span className="bg-[#1b160c] border border-[#d4a437]/45 px-1.5 py-0.5 font-mono-num text-[10px] font-semibold text-[#e5be5c]">
                LV.{rank}
              </span>
              <span className="truncate font-medium text-white">{playerName}</span>
              <span className="hidden text-[#7e8b9d] sm:inline">· {rankName}</span>
            </div>
          </div>
        </div>

        {/* Right: Diamonds + Ghost Cores + Settings */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5 border border-white/15 bg-[#0e1218] px-2.5 py-1.5 font-mono-num text-xs">
            <Diamond className="h-3.5 w-3.5 text-[#7fe4f2]" />
            <span className="font-semibold text-white">{diamondWallet}</span>
          </div>
          <div className="flex items-center gap-1.5 border border-white/15 bg-[#0e1218] px-2.5 py-1.5 font-mono-num text-xs">
            <Zap className="h-3.5 w-3.5 text-[#d4a437]" />
            <span className="font-semibold text-[#f3cf70]">{ghostCores}</span>
          </div>
          <button
            type="button"
            onClick={() => onOpenModal('settings')}
            aria-label="Settings"
            title="Settings"
            className="flex h-9 w-9 items-center justify-center border border-white/15 bg-[#0e1218] text-[#cbd5e1] hover:border-[#d4a437]/60 hover:text-white"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* ==================== MIDDLE: LEFT RAIL & RIGHT RAIL (CENTER STAYS OPEN 3D) ==================== */}
      <div className="relative z-20 flex min-h-0 flex-1 items-center justify-between overflow-hidden px-2.5 py-2 [@media(max-height:520px)]:py-1 sm:px-4">
        {/* LEFT SIDE: Friends, Invite, Team Information, Recent Players */}
        <aside className="pointer-events-auto flex w-[132px] flex-col gap-1.5 sm:w-[160px]">
          <button
            type="button"
            onClick={handleOpenInvite}
            className="flex h-10 [@media(max-height:520px)]:h-8 items-center gap-2.5 border border-white/15 bg-[#090c11]/90 px-3 text-left text-xs font-medium text-[#e2e8f0] hover:border-[#d4a437]/60 hover:text-white"
          >
            <Users className="h-4 w-4 shrink-0 text-[#d4a437]" />
            <span className="truncate">Friends</span>
          </button>
          <button
            type="button"
            onClick={handleOpenInvite}
            className="flex h-10 [@media(max-height:520px)]:h-8 items-center gap-2.5 border border-white/15 bg-[#090c11]/90 px-3 text-left text-xs font-medium text-[#e2e8f0] hover:border-[#d4a437]/60 hover:text-white"
          >
            <UserPlus className="h-4 w-4 shrink-0 text-emerald-300" />
            <span className="truncate">Invite</span>
          </button>
          <div className="border border-white/12 bg-[#090c11]/90 p-2.5 [@media(max-height:520px)]:hidden">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8]">
              <span>Team Info</span>
              <span className="font-mono-num text-[#e5be5c]">
                {squadRoom ? `${squadRoom.members.length}/${squadRoom.maxPlayers}` : '1/4'}
              </span>
            </div>
            {squadRoom ? (
              <div className="mt-1.5 space-y-1.5">
                <button
                  type="button"
                  onClick={() => void copyText(squadRoom.roomCode, 'code')}
                  className="flex w-full items-center justify-between border border-[#d4a437]/40 bg-[#15110a] px-2 py-1 font-mono-num text-[11px] font-semibold text-[#f3cf70]"
                >
                  <span>{squadRoom.roomCode}</span>
                  {copiedCode ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
                </button>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={voiceActive ? onToggleVoiceMute : onToggleVoice}
                    className={`flex h-7 flex-1 items-center justify-center gap-1 border text-[10px] ${
                      voiceActive && !voiceMuted
                        ? 'border-emerald-400/50 bg-[#0b2119] text-emerald-200'
                        : 'border-white/15 bg-[#0d1117] text-[#cbd5e1]'
                    }`}
                  >
                    {voiceActive && !voiceMuted ? <Mic className="h-3 w-3" /> : <MicOff className="h-3 w-3" />}
                    <span>{voiceActive ? (voiceMuted ? 'Muted' : `${voicePeerCount}`) : 'Mic'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setChatOpen((v) => !v)}
                    className="flex h-7 w-8 items-center justify-center border border-white/15 bg-[#0d1117] text-[#cbd5e1] hover:text-white"
                    aria-label="Toggle squad chat"
                  >
                    <MessageSquare className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={onLeaveRoom}
                    className="flex h-7 w-8 items-center justify-center border border-white/15 bg-[#0d1117] text-[#94a3b8] hover:text-red-300"
                    aria-label="Leave squad"
                  >
                    <LogOut className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-1 text-[10px] text-[#7e8b9d]">Solo · Open slots empty</div>
            )}
          </div>
          <button
            type="button"
            onClick={() => onOpenModal('multiplayer')}
            className="flex h-10 [@media(max-height:520px)]:h-8 items-center gap-2.5 border border-white/15 bg-[#090c11]/90 px-3 text-left text-xs font-medium text-[#e2e8f0] hover:border-white/40 hover:text-white"
          >
            <Clock className="h-4 w-4 shrink-0 text-[#94a3b8]" />
            <span className="truncate">Recent Players</span>
          </button>
        </aside>

        {/* RIGHT SIDE: Character, Wardrobe, Inventory, Collection, Game Mode Info */}
        <aside className="pointer-events-auto flex w-[138px] flex-col gap-1.5 sm:w-[172px]">
          <button
            type="button"
            onClick={() => onOpenCharacterTab('survivors')}
            className="flex h-10 [@media(max-height:520px)]:h-8 items-center gap-2.5 border border-white/15 bg-[#090c11]/90 px-3 text-left text-xs font-medium text-[#e2e8f0] hover:border-[#d4a437]/60 hover:text-white"
          >
            <User className="h-4 w-4 shrink-0 text-[#d4a437]" />
            <div className="min-w-0">
              <div className="truncate leading-tight">Character</div>
              <div className="truncate text-[9px] text-[#8b98aa]">{selectedCharName}</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => onOpenCharacterTab('survivors')}
            className="flex h-10 [@media(max-height:520px)]:h-8 items-center gap-2.5 border border-white/15 bg-[#090c11]/90 px-3 text-left text-xs font-medium text-[#e2e8f0] hover:border-white/45 hover:text-white"
          >
            <Shirt className="h-4 w-4 shrink-0 text-[#cbd5e1]" />
            <span className="truncate">Wardrobe</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('inventory')}
            className="flex h-10 [@media(max-height:520px)]:h-8 items-center gap-2.5 border border-white/15 bg-[#090c11]/90 px-3 text-left text-xs font-medium text-[#e2e8f0] hover:border-white/45 hover:text-white"
          >
            <Backpack className="h-4 w-4 shrink-0 text-[#cbd5e1]" />
            <span className="truncate">Inventory</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('weapons')}
            className="flex h-10 [@media(max-height:520px)]:h-8 items-center gap-2.5 border border-white/15 bg-[#090c11]/90 px-3 text-left text-xs font-medium text-[#e2e8f0] hover:border-[#d4a437]/60 hover:text-white"
          >
            <Crosshair className="h-4 w-4 shrink-0 text-[#e5be5c]" />
            <span className="truncate">Collection</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('modes')}
            className="group relative overflow-hidden border border-[#d4a437]/40 bg-[#090c11]/95 text-left hover:border-[#d4a437]"
          >
            <div className="relative h-14 w-full">
              <img
                src={modePreview}
                alt={modeTitle}
                className="h-full w-full object-cover opacity-85 transition-transform duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#090c11] via-[#090c11]/35 to-transparent" />
              <div className="absolute bottom-1 left-2 right-2 flex items-center justify-between gap-1">
                <span className="truncate text-[10px] font-semibold uppercase tracking-wide text-white">
                  {modeTitle}
                </span>
                <Layers className="h-3 w-3 shrink-0 text-[#e5be5c]" />
              </div>
            </div>
          </button>
        </aside>
      </div>

      {/* Inline errors (room / mic) */}
      {(roomError || voiceError) && (
        <div className="pointer-events-auto fixed top-16 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 border border-red-500/50 bg-[#1a0b0b]/96 px-3.5 py-1.5 text-xs text-red-200">
          <span>{roomError || voiceError}</span>
          <button type="button" onClick={onClearError} aria-label="Dismiss error" className="hover:text-white">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Compact Squad Chat Drawer */}
      {chatOpen && squadRoom && (
        <div className="pointer-events-auto fixed bottom-20 left-3 z-30 w-72 border border-white/20 bg-[#090c11]/96 p-2.5 sm:left-4">
          <div className="mb-1.5 flex items-center justify-between border-b border-white/10 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#cbd5e1]">
            <span>Squad Chat · {squadRoom.roomCode}</span>
            <button type="button" onClick={() => setChatOpen(false)} aria-label="Close chat">
              <X className="h-3.5 w-3.5 text-[#94a3b8] hover:text-white" />
            </button>
          </div>
          <div className="horror-scroll max-h-28 space-y-1 text-[11px]">
            {chatMessages.length === 0 ? (
              <div className="py-2 text-center text-[#64748b]">No squad messages yet</div>
            ) : (
              chatMessages.slice(-20).map((m) => (
                <div key={m.id} className="leading-snug text-[#e2e8f0]">
                  <span className="font-semibold text-[#e5be5c]">{m.playerName}: </span>
                  <span>{m.text}</span>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleChatSubmit} className="mt-2 flex gap-1.5">
            <input
              type="text"
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value.slice(0, 120))}
              placeholder="Message squad..."
              className="h-8 flex-1 border border-white/15 bg-[#0e1218] px-2 text-xs text-white focus:border-[#d4a437]/60 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="flex h-8 w-8 items-center justify-center border border-white/20 bg-[#171d26] text-white hover:border-[#d4a437]/60"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* ==================== INVITE FRIENDS / ROOM MODAL ==================== */}
      {inviteDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Invite Friends and Squad Room"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInviteDrawerOpen(false);
          }}
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3"
        >
          <div className="w-full max-w-md border border-[#d4a437]/30 bg-[#090c11] p-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="font-display text-base font-semibold tracking-wide text-white uppercase">
                  Squad Room & Invite Friends
                </h3>
                <p className="text-[11px] text-[#94a3b8]">
                  Share your 6-character code or link so real friends join your 4-slot podium.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInviteDrawerOpen(false)}
                aria-label="Close invite dialog"
                className="flex h-9 w-9 items-center justify-center border border-white/15 text-[#cbd5e1] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              {squadRoom ? (
                <div className="border border-[#d4a437]/40 bg-[#141009] p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#e5be5c]">
                      Active Room Code
                    </span>
                    <span className="font-mono-num text-[10px] text-[#cbd5e1]">
                      {squadRoom.members.length}/{squadRoom.maxPlayers} Joined
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span className="font-mono-num text-xl font-bold tracking-[0.22em] text-white">
                      {squadRoom.roomCode}
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => void copyText(squadRoom.roomCode, 'code')}
                        className="flex items-center gap-1 border border-white/20 bg-[#0b0f15] px-2.5 py-1.5 text-[11px] font-medium text-white hover:border-[#d4a437]"
                      >
                        {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedCode ? 'Copied' : 'Code'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void copyText(buildInviteUrl(), 'link')}
                        className="flex items-center gap-1 bg-[#c23030] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#a62626]"
                      >
                        {copiedLink ? <Check className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
                        {copiedLink ? 'Link Copied' : 'Copy Link'}
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 space-y-1 border-t border-white/10 pt-2">
                    {squadRoom.members.map((m) => (
                      <div key={m.playerId} className="flex items-center justify-between text-[11px]">
                        <span className="flex items-center gap-1.5 text-white">
                          <span className="font-mono-num text-[#7e8b9d]">P{m.slotIndex + 1}</span>
                          {m.playerId === squadRoom.hostId && <Crown className="h-3 w-3 text-[#d4a437]" />}
                          <span>{m.playerName}</span>
                        </span>
                        <span className="text-[#94a3b8]">
                          {CHARACTER_MAP[m.characterId]?.name ?? m.characterId} ·{' '}
                          <span className={m.ready ? 'text-emerald-300' : 'text-[#e5be5c]'}>
                            {m.playerId === squadRoom.hostId ? 'HOST' : m.ready ? 'READY' : 'WAIT'}
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!connected}
                    onClick={onCreateRoom}
                    className="flex h-10 items-center justify-center gap-1.5 border border-[#d4a437]/50 bg-[#17120a] font-semibold text-[#f3cf70] disabled:opacity-45"
                  >
                    <Plus className="h-4 w-4" /> Create Room
                  </button>
                  <button
                    type="button"
                    disabled={!connected}
                    onClick={onMatchmake}
                    className="flex h-10 items-center justify-center gap-1.5 border border-emerald-500/45 bg-[#0a1d17] font-semibold text-emerald-200 disabled:opacity-45"
                  >
                    <Users className="h-4 w-4" /> Random Squad
                  </button>
                </div>
              )}

              <form onSubmit={handleJoinSubmit} className="flex gap-2">
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                  placeholder="Enter 6-char room code"
                  maxLength={6}
                  className="h-10 flex-1 border border-white/20 bg-[#0d1117] px-3 font-mono-num text-xs uppercase tracking-widest text-white placeholder:text-[#64748b] focus:border-[#d4a437] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!connected || codeInput.length < 4}
                  className="h-10 border border-white/25 bg-[#1a212b] px-4 text-xs font-semibold text-white hover:border-[#d4a437] disabled:opacity-45"
                >
                  Join Room
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ==================== BOTTOM BAR ==================== */}
      <footer className="[@media(max-height:520px)]:py-1 pointer-events-auto relative z-20 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/10 bg-[#07090d]/94 px-3 py-2.5 sm:px-5">
        {/* Left: Region + Connection Status + Room Quick Controls */}
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 text-[#cbd5e1]">
            <Globe className="h-3.5 w-3.5 text-[#94a3b8]" />
            <span>BD / Asia</span>
            <span aria-hidden="true" className="text-white/25">·</span>
            <span className={connected ? 'text-emerald-300' : 'text-[#e5be5c]'}>
              {connected ? `Live (${onlineCount} online)` : 'Offline AI'}
            </span>
          </div>
          {!squadRoom && (
            <button
              type="button"
              onClick={handleOpenInvite}
              className="hidden h-8 items-center gap-1 border border-white/15 bg-[#10141b] px-2.5 text-[10px] font-medium text-[#cbd5e1] hover:border-white/40 hover:text-white md:flex"
            >
              Create / Join Room
            </button>
          )}
        </div>

        {/* Right: Mode Selector, Invite Friends, Large READY, Start Match */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenModal('modes')}
            className="flex h-11 [@media(max-height:520px)]:h-9 items-center gap-2 border border-white/20 bg-[#0f131a] px-3 text-left text-xs hover:border-[#d4a437]/60"
          >
            <div>
              <div className="text-[9px] uppercase tracking-wider text-[#8b98aa]">Mode</div>
              <div className="font-semibold leading-tight text-white">{modeTitle}</div>
            </div>
          </button>

          <button
            type="button"
            onClick={handleOpenInvite}
            className="flex h-11 [@media(max-height:520px)]:h-9 items-center gap-1.5 border border-[#d4a437]/45 bg-[#141009] px-3.5 text-xs font-semibold text-[#f3cf70] hover:border-[#f0c75e]"
          >
            <UserPlus className="h-4 w-4" />
            <span className="hidden sm:inline">Invite Friends</span>
          </button>

          <button
            type="button"
            onClick={onToggleReady}
            className={`flex h-11 [@media(max-height:520px)]:h-9 min-w-[104px] items-center justify-center gap-1.5 border px-4 font-display text-sm font-semibold tracking-wider uppercase transition-colors ${
              isReady
                ? 'border-emerald-400 bg-[#0c261d] text-emerald-200'
                : 'border-white/30 bg-[#141922] text-white hover:border-[#d4a437]'
            }`}
          >
            <Check className="h-4 w-4" />
            {isReady ? 'Ready' : 'Ready Up'}
          </button>

          {isHost && (
            <button
              type="button"
              onClick={onStartMatch}
              className="flex h-11 [@media(max-height:520px)]:h-9 min-w-[138px] items-center justify-center gap-2 bg-[#b52828] px-5 font-display text-sm font-bold tracking-widest text-white uppercase hover:bg-[#992020]"
            >
              <Play className="h-4 w-4 fill-current" />
              Start Match
            </button>
          )}
        </div>
      </footer>
    </div>
  );
};
