import React, { useEffect, useState } from 'react';
import { RefreshCw, Server, Trophy, Users, X } from 'lucide-react';
import {
  fetchLeaderboard,
  fetchServerHealth,
  MULTIPLAYER_SPEC_SUMMARY,
  type LeaderboardEntryDTO,
  type MultiplayerStatus,
  type ServerHealthInfo,
} from '../game/multiplayer';

interface MultiplayerModalProps {
  status: MultiplayerStatus;
  serverUrl: string;
  onClose: () => void;
  onRetryConnect?: () => void;
}

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  status,
  serverUrl,
  onClose,
  onRetryConnect,
}) => {
  const [health, setHealth] = useState<ServerHealthInfo | null>(null);
  const [entries, setEntries] = useState<LeaderboardEntryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const refreshData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [h, lb] = await Promise.all([fetchServerHealth(), fetchLeaderboard()]);
      if (!h) {
        setLoadError('Unable to reach server status endpoint. Check connection and retry.');
      }
      setHealth(h);
      setEntries(lb);
    } catch {
      setLoadError('Unable to load server status and leaderboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshData();
  }, []);

  const statusLabel =
    status === 'connected'
      ? 'Connected to Live Node.js Server'
      : status === 'connecting'
        ? 'Connecting to Node.js Server...'
        : status === 'error'
          ? 'Connection Error — Fallback to Offline AI'
          : status === 'disconnected'
            ? 'Disconnected (Retrying)'
            : 'Not Configured — Running Offline AI (Bots)';

  const badgeClass =
    status === 'connected'
      ? 'border-emerald-400/40 bg-[#0b1a14] text-emerald-300'
      : 'border-amber-400/35 bg-[#171209] text-amber-300';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Node.js Multiplayer Server and Leaderboard"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/84 p-3 sm:p-6"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col border border-white/15 bg-[#0b0e13]">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Server className="h-4 w-4 text-[#cbd5e1]" />
            <h2 className="font-display text-lg font-semibold tracking-wide text-white">
              Node.js Multiplayer Server &amp; Leaderboard
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshData()}
              aria-label="Refresh server status"
              className="flex h-10 w-10 items-center justify-center border border-white/15 text-[#cbd5e1] hover:border-white/40 hover:text-white"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close multiplayer panel"
              className="flex h-10 w-10 items-center justify-center border border-white/15 text-[#cbd5e1] hover:border-white/40 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="horror-scroll flex-1 space-y-4 p-5 text-xs text-[#cbd5e1]">
          <div className={`border p-4 ${badgeClass}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider opacity-80">
                  Live Server Status
                </div>
                <div className="mt-1 font-display text-base font-semibold text-white">
                  {statusLabel}
                </div>
              </div>
              {health && (
                <div className="flex items-center gap-2 font-mono-num text-xs text-[#e2e8f0]">
                  <span className="flex items-center gap-1.5 text-emerald-300">
                    <Users className="h-3.5 w-3.5" />
                    {health.onlinePlayers} online
                  </span>
                  <span aria-hidden="true" className="text-white/30">·</span>
                  <span>{health.roomCount} rooms</span>
                </div>
              )}
            </div>

            {loadError && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border border-red-400/40 bg-[#2a0f12] px-3 py-2 text-xs text-red-200">
                <span>{loadError}</span>
                <button
                  type="button"
                  onClick={() => void refreshData()}
                  className="font-semibold underline hover:text-white"
                >
                  Retry
                </button>
              </div>
            )}

            {health && (
              <div className="mt-2 font-mono-num text-[11px] text-[#cbd5e1]">
                Runtime: {health.runtime} &nbsp;·&nbsp; Uptime: {health.uptimeSeconds}s
              </div>
            )}
            {serverUrl && (
              <div className="mt-1 font-mono-num text-[11px] text-[#94a3b8]">
                WebSocket: {serverUrl}
              </div>
            )}
            <p className="mt-2 leading-relaxed text-[#d6c9ae]">
              Human survivors connected to the same room sync live in 3D via the Node.js WebSocket
              server, while remaining match slots are filled with labeled AI combatants.
            </p>
            {status !== 'connected' && onRetryConnect && (
              <button
                type="button"
                onClick={onRetryConnect}
                className="mt-3 border border-amber-300/60 bg-amber-950/60 px-3 py-1.5 font-semibold text-amber-200 hover:bg-amber-900/60"
              >
                Reconnect Now
              </button>
            )}
          </div>

          {health && health.rooms.length > 0 && (
            <div className="border border-white/10 bg-[#0e1218] p-4">
              <div className="mb-2 font-semibold text-white">Active Rooms</div>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {health.rooms.map((r) => (
                  <div
                    key={r.roomId}
                    className="flex items-center justify-between border border-white/10 bg-black/30 px-3 py-1.5 font-mono-num text-[11px]"
                  >
                    <span className="text-white">{r.roomId}</span>
                    <span className="text-emerald-300">
                      {r.players}/{r.maxPlayers}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="border border-white/10 bg-[#0e1218] p-4">
            <div className="mb-2 flex items-center gap-1.5 font-semibold text-white">
              <Trophy className="h-3.5 w-3.5 text-amber-300" />
              Bangladesh Server Leaderboard
            </div>
            {entries.length === 0 ? (
              <div className="py-3 text-[#7c8798]">
                {loading ? 'Loading records...' : 'No matches recorded yet. Play a match to post your score.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono-num text-[11px]">
                  <thead className="border-b border-white/10 text-[#7c8798]">
                    <tr>
                      <th className="py-1.5 pr-2">#</th>
                      <th className="py-1.5 pr-2">Survivor</th>
                      <th className="py-1.5 pr-2">Mode</th>
                      <th className="py-1.5 pr-2">Rank</th>
                      <th className="py-1.5 pr-2">Kills</th>
                      <th className="py-1.5 text-right">Diamond</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.slice(0, 12).map((e, idx) => (
                      <tr key={e.matchId} className="border-b border-white/5 text-[#cbd5e1]">
                        <td className="py-1.5 pr-2 text-[#7c8798]">{idx + 1}</td>
                        <td className="py-1.5 pr-2 font-sans text-white">{e.playerName}</td>
                        <td className="py-1.5 pr-2 uppercase text-[#94a3b8]">{e.mode}</td>
                        <td className={`py-1.5 pr-2 ${e.victory ? 'text-emerald-300' : ''}`}>
                          #{e.placement}
                        </td>
                        <td className="py-1.5 pr-2">{e.kills}</td>
                        <td className="py-1.5 text-right text-cyan-300">{e.diamondExtracted}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="border border-white/10 bg-[#0e1218] p-4 space-y-1.5">
            <div className="font-semibold text-white">Node.js Architecture</div>
            <div className="grid gap-1 text-[#94a3b8]">
              <div>
                <span className="text-[#e2e8f0]">Transport:</span> {MULTIPLAYER_SPEC_SUMMARY.transport}
              </div>
              <div>
                <span className="text-[#e2e8f0]">Validation:</span> {MULTIPLAYER_SPEC_SUMMARY.authority}
              </div>
              <div>
                <span className="text-[#e2e8f0]">Sync:</span> {MULTIPLAYER_SPEC_SUMMARY.tickRate}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
