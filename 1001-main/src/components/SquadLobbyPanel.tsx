import React, { useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  LogOut,
  MessageSquare,
  Mic,
  MicOff,
  Play,
  Plus,
  Send,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { CHARACTER_MAP } from '../game/characters';
import type { MultiplayerStatus } from '../game/multiplayer';
import type { SquadChatMessage, SquadRoomSnapshot } from '../game/types';

interface SquadLobbyPanelProps {
  squadRoom: SquadRoomSnapshot | null;
  localPlayerId: string | null;
  mpStatus: MultiplayerStatus;
  voiceActive: boolean;
  voiceMuted: boolean;
  voiceError: string | null;
  voicePeerCount: number;
  chatMessages: SquadChatMessage[];
  roomError: string | null;
  onCreateRoom: () => void;
  onJoinRoomByCode: (code: string) => void;
  onMatchmake: () => void;
  onLeaveRoom: () => void;
  onToggleReady: () => void;
  onStartSquadMatch: () => void;
  onToggleVoice: () => void;
  onToggleVoiceMute: () => void;
  onSendChat: (text: string) => void;
  onClearError: () => void;
}

export const SquadLobbyPanel: React.FC<SquadLobbyPanelProps> = ({
  squadRoom,
  localPlayerId,
  mpStatus,
  voiceActive,
  voiceMuted,
  voiceError,
  voicePeerCount,
  chatMessages,
  roomError,
  onCreateRoom,
  onJoinRoomByCode,
  onMatchmake,
  onLeaveRoom,
  onToggleReady,
  onStartSquadMatch,
  onToggleVoice,
  onToggleVoiceMute,
  onSendChat,
  onClearError,
}) => {
  const [joinOpen, setJoinOpen] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatDraft, setChatDraft] = useState('');

  const connected = mpStatus === 'connected';
  const isHost = Boolean(squadRoom && localPlayerId && squadRoom.hostId === localPlayerId);
  const localMember = squadRoom?.members.find((m) => m.playerId === localPlayerId) ?? null;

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

  const submitJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (cleaned.length < 4) return;
    onJoinRoomByCode(cleaned);
    setJoinOpen(false);
    setCodeInput('');
  };

  const submitChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatDraft.trim();
    if (!text) return;
    onSendChat(text);
    setChatDraft('');
  };

  return (
    <div className="flex flex-col gap-2">
      {/* Error banner */}
      {(roomError || voiceError) && (
        <div className="flex items-center justify-between gap-2 border border-red-500/45 bg-[#1a0b0b]/95 px-3 py-1.5 text-[11px] text-red-200">
          <span className="truncate">{roomError || voiceError}</span>
          <button
            type="button"
            onClick={onClearError}
            aria-label="Dismiss squad notice"
            className="text-red-300 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Room controls strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        {!squadRoom ? (
          <>
            <button
              type="button"
              disabled={!connected}
              onClick={onCreateRoom}
              className="flex h-9 items-center gap-1.5 border border-white/25 bg-[#0a0f16]/92 px-3 text-[11px] font-medium text-white hover:border-amber-400/60 disabled:opacity-45"
            >
              <Plus className="h-3.5 w-3.5 text-amber-300" />
              Create Squad
            </button>
            <button
              type="button"
              disabled={!connected}
              onClick={() => setJoinOpen((v) => !v)}
              className="flex h-9 items-center gap-1.5 border border-white/15 bg-[#0a0f16]/90 px-3 text-[11px] font-medium text-[#cbd5e1] hover:border-white/45 hover:text-white disabled:opacity-45"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Join Code
            </button>
            <button
              type="button"
              disabled={!connected}
              onClick={onMatchmake}
              className="flex h-9 items-center gap-1.5 border border-emerald-500/35 bg-[#081713]/92 px-3 text-[11px] font-medium text-emerald-200 hover:border-emerald-400/70 disabled:opacity-45"
            >
              <Users className="h-3.5 w-3.5" />
              Random Squad
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => void copyText(squadRoom.roomCode, 'code')}
              title="Copy 6-character room code"
              className="flex h-9 items-center gap-1.5 border border-amber-400/45 bg-[#17120a]/94 px-3 text-[11px] font-mono-num font-semibold text-amber-200 hover:border-amber-300"
            >
              <span>ROOM {squadRoom.roomCode}</span>
              {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => void copyText(buildInviteUrl(), 'link')}
              className="flex h-9 items-center gap-1.5 border border-white/20 bg-[#0a0f16]/92 px-2.5 text-[11px] font-medium text-[#e2e8f0] hover:border-white/45"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <UserPlus className="h-3.5 w-3.5" />}
              <span>{copiedLink ? 'Link Copied' : 'Invite'}</span>
            </button>
            <button
              type="button"
              onClick={voiceActive ? onToggleVoiceMute : onToggleVoice}
              title={voiceActive ? (voiceMuted ? 'Unmute Mic' : 'Mute Mic') : 'Enable WebRTC Voice Chat'}
              className={`flex h-9 items-center gap-1.5 border px-2.5 text-[11px] font-medium ${
                voiceActive
                  ? voiceMuted
                    ? 'border-amber-400/45 bg-[#1c160b]/92 text-amber-200'
                    : 'border-emerald-400/55 bg-[#0a2119]/92 text-emerald-200'
                  : 'border-white/15 bg-[#0a0f16]/90 text-[#cbd5e1] hover:border-white/45'
              }`}
            >
              {voiceActive && !voiceMuted ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">
                {voiceActive ? (voiceMuted ? 'Muted' : `Voice (${voicePeerCount})`) : 'Voice'}
              </span>
            </button>
            {voiceActive && (
              <button
                type="button"
                onClick={onToggleVoice}
                aria-label="Leave voice chat"
                className="flex h-9 items-center border border-white/15 bg-[#0a0f16]/90 px-2 text-[10px] text-[#94a3b8] hover:text-white"
              >
                Off
              </button>
            )}
            <button
              type="button"
              onClick={() => setChatOpen((v) => !v)}
              className="flex h-9 items-center gap-1 border border-white/15 bg-[#0a0f16]/90 px-2.5 text-[11px] text-[#cbd5e1] hover:border-white/45"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              {chatMessages.length > 0 && <span className="font-mono-num text-[10px] text-amber-300">{chatMessages.length}</span>}
            </button>
            {!isHost ? (
              <button
                type="button"
                onClick={onToggleReady}
                className={`flex h-9 items-center gap-1.5 border px-3 text-[11px] font-semibold ${
                  localMember?.ready
                    ? 'border-emerald-400/60 bg-emerald-950/90 text-emerald-200'
                    : 'border-amber-400/50 bg-[#1a1409]/92 text-amber-200 hover:border-amber-300'
                }`}
              >
                <Check className="h-3.5 w-3.5" />
                {localMember?.ready ? 'Ready' : 'Set Ready'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartSquadMatch}
                className="flex h-9 items-center gap-1.5 bg-[#c23030] px-3 text-[11px] font-semibold text-white hover:bg-[#a62626]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Start Squad
              </button>
            )}
            <button
              type="button"
              onClick={onLeaveRoom}
              aria-label="Leave squad room"
              title="Leave Squad"
              className="flex h-9 w-9 items-center justify-center border border-white/15 bg-[#0a0f16]/90 text-[#94a3b8] hover:border-red-400/50 hover:text-red-300"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </>
        )}
      </div>

      {/* Inline join code form */}
      {joinOpen && !squadRoom && (
        <form onSubmit={submitJoin} className="flex items-center gap-1.5">
          <input
            type="text"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
            placeholder="Enter 6-char code"
            aria-label="Squad room code"
            maxLength={6}
            className="h-9 w-40 border border-white/25 bg-[#080b10] px-2.5 text-xs font-mono-num uppercase tracking-widest text-white placeholder:text-[#64748b] focus:border-amber-400/70 focus:outline-none"
          />
          <button
            type="submit"
            disabled={codeInput.length < 4}
            className="h-9 border border-emerald-400/50 bg-[#0b2119] px-3 text-xs font-medium text-emerald-200 disabled:opacity-40"
          >
            Join
          </button>
          <button
            type="button"
            onClick={() => setJoinOpen(false)}
            aria-label="Cancel join"
            className="flex h-9 w-9 items-center justify-center border border-white/15 bg-[#080b10] text-[#94a3b8] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </form>
      )}

      {/* Squad text chat popover */}
      {chatOpen && squadRoom && (
        <div className="w-72 border border-white/20 bg-[#090d12]/96 p-2">
          <div className="horror-scroll max-h-28 space-y-1 text-[11px]">
            {chatMessages.length === 0 ? (
              <div className="py-2 text-center text-[#64748b]">No squad messages yet</div>
            ) : (
              chatMessages.slice(-20).map((m) => (
                <div key={m.id} className="leading-snug text-[#e2e8f0]">
                  <span className="font-semibold text-amber-300">{m.playerName}: </span>
                  <span>{m.text}</span>
                </div>
              ))
            )}
          </div>
          <form onSubmit={submitChat} className="mt-2 flex gap-1.5">
            <input
              type="text"
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value.slice(0, 120))}
              placeholder="Message squad..."
              className="h-8 flex-1 border border-white/15 bg-[#0d1219] px-2 text-xs text-white focus:border-white/45 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="flex h-8 w-8 items-center justify-center border border-white/20 bg-[#141b24] text-white hover:border-white/45"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Free Fire-style 4 Real Player Slot Bar */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {[0, 1, 2, 3].map((slotIdx) => {
          const member = squadRoom?.members.find((m) => m.slotIndex === slotIdx) ?? null;
          const isLocal = Boolean(member && localPlayerId && member.playerId === localPlayerId);
          const slotHost = Boolean(member && squadRoom && member.playerId === squadRoom.hostId);
          const charDef = member ? CHARACTER_MAP[member.characterId] : null;

          if (!member) {
            return (
              <button
                key={slotIdx}
                type="button"
                disabled={!connected}
                onClick={() => {
                  if (squadRoom) {
                    void copyText(buildInviteUrl(), 'link');
                  } else {
                    onCreateRoom();
                  }
                }}
                className="flex h-12 min-w-[110px] items-center justify-center gap-1.5 border border-dashed border-white/20 bg-[#080b10]/78 px-2.5 text-[11px] text-[#7c8798] transition-colors hover:border-white/45 hover:text-white disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{squadRoom ? 'Invite' : `Slot ${slotIdx + 1}`}</span>
              </button>
            );
          }

          return (
            <div
              key={slotIdx}
              className={`flex h-12 min-w-[110px] flex-col justify-center border px-2.5 ${
                member.ready
                  ? 'border-emerald-400/50 bg-[#081913]/92'
                  : isLocal
                    ? 'border-amber-400/50 bg-[#171209]/92'
                    : 'border-white/25 bg-[#0b1016]/92'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-white">
                <span className="truncate">{member.playerName}</span>
                {slotHost && <Crown className="h-3 w-3 shrink-0 text-amber-300" aria-label="Host" />}
              </div>
              <div className="flex items-center justify-between gap-1 text-[10px]">
                <span className="truncate text-[#94a3b8]">{charDef?.name ?? member.characterId}</span>
                <span className={member.ready ? 'text-emerald-300 font-medium' : 'text-amber-300/90'}>
                  {slotHost ? 'HOST' : member.ready ? 'READY' : 'WAIT'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
