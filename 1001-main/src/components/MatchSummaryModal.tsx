import React from 'react';
import { Award, RotateCcw, TrendingUp } from 'lucide-react';
import { GAME_MODES } from '../game/constants';
import type { BrMatchSummary } from '../game/types';

interface MatchSummaryModalProps {
  summary: BrMatchSummary;
  seasonTier: string;
  onPlayAgain: () => void;
  onLobby: () => void;
  onOpenUpgrades: () => void;
}

export const MatchSummaryModal: React.FC<MatchSummaryModalProps> = ({
  summary,
  seasonTier,
  onPlayAgain,
  onLobby,
  onOpenUpgrades,
}) => {
  const modeDef = GAME_MODES.find((m) => m.id === summary.mode);
  const rankUp = summary.rankAfter > summary.rankBefore;

  return (
    <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-black/86 p-4 [&>*]:my-auto">
      <div className="w-full max-w-lg border border-white/15 bg-[#0b0e13] p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#94a3b8]">
              {modeDef?.name ?? summary.mode}
              {summary.isOfflineBots ? ' · Offline AI Match (Bots)' : ''}
            </div>
            <h2
              className={`mt-1 font-display text-3xl font-semibold tracking-wider ${
                summary.victory ? 'text-amber-300' : 'text-[#ef4444]'
              }`}
            >
              {summary.victory ? 'SURVIVED' : 'ELIMINATED'}
            </h2>
            {summary.causeOfDeath && !summary.victory && (
              <p className="mt-1 text-xs text-[#94a3b8]">{summary.causeOfDeath}</p>
            )}
          </div>
          <div className="border border-white/15 bg-[#121720] px-3 py-2 text-center font-mono-num">
            <div className="text-[10px] text-[#94a3b8]">RANK</div>
            <div className="text-xl font-semibold text-white">
              #{summary.placement}
              <span className="text-xs text-[#64748b]">/{summary.totalPlayers}</span>
            </div>
          </div>
        </div>

        {/* Combat Stat Grid */}
        <div className="mt-5 grid grid-cols-3 gap-2 font-mono-num">
          <div className="border border-white/10 bg-[#0e1218] p-2.5 text-center">
            <div className="text-[10px] text-[#94a3b8]">KILLS</div>
            <div className="mt-0.5 text-lg font-semibold text-white">{summary.playerKills}</div>
          </div>
          <div className="border border-white/10 bg-[#0e1218] p-2.5 text-center">
            <div className="text-[10px] text-[#c084fc]">GHOSTS</div>
            <div className="mt-0.5 text-lg font-semibold text-purple-200">{summary.monsterKills}</div>
          </div>
          <div className="border border-white/10 bg-[#0e1218] p-2.5 text-center">
            <div className="text-[10px] text-[#94a3b8]">DAMAGE</div>
            <div className="mt-0.5 text-lg font-semibold text-white">{summary.damageDealt}</div>
          </div>
          <div className="border border-white/10 bg-[#0e1218] p-2.5 text-center">
            <div className="text-[10px] text-[#94a3b8]">HEADSHOTS</div>
            <div className="mt-0.5 text-base font-semibold text-amber-200">{summary.headshots}</div>
          </div>
          <div className="border border-white/10 bg-[#0e1218] p-2.5 text-center">
            <div className="text-[10px] text-[#94a3b8]">REVIVES</div>
            <div className="mt-0.5 text-base font-semibold text-emerald-300">{summary.revives}</div>
          </div>
          <div className="border border-white/10 bg-[#0e1218] p-2.5 text-center">
            <div className="text-[10px] text-[#94a3b8]">TIME</div>
            <div className="mt-0.5 text-base font-semibold text-white">{summary.survivalSeconds}s</div>
          </div>
        </div>

        {/* Rewards Breakdown */}
        <div className="mt-4 space-y-1.5 border border-white/10 bg-[#0e1218] p-3.5 text-xs font-mono-num">
          <div className="flex justify-between">
            <span className="text-[#94a3b8]">XP & Season Tier ({seasonTier})</span>
            <span className="text-white">
              +{summary.xpEarned} XP {rankUp ? `· Rank Up ${summary.rankAfter}!` : `· Rank ${summary.rankAfter} (${summary.rankName})`}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#94a3b8]">Ghost Cores Earned</span>
            <span className="text-[#7fe4f2]">+{summary.ghostCoresEarned} Cores</span>
          </div>
          {(summary.diamondRetained > 0 || summary.diamondLost > 0) && (
            <>
              <div className="flex justify-between">
                <span className="text-[#94a3b8]">Cursed Diamond Kept ({summary.victory ? '100%' : '50%'})</span>
                <span className="text-cyan-200">+{summary.diamondRetained} Diamonds</span>
              </div>
              {summary.diamondLost > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#94a3b8]">Cursed Diamond Lost (Death Penalty)</span>
                  <span className="text-[#ef4444]">-{summary.diamondLost} Diamonds</span>
                </div>
              )}
            </>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex items-center justify-center gap-1.5 bg-[#c23030] py-2.5 text-xs font-semibold text-white hover:bg-[#a62626]"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Play Again
          </button>
          <button
            type="button"
            onClick={onOpenUpgrades}
            className="flex items-center justify-center gap-1.5 border border-[#47c1d6]/50 bg-[#0d2228] py-2.5 text-xs font-semibold text-[#7fe4f2] hover:bg-[#13323b]"
          >
            <TrendingUp className="h-3.5 w-3.5" /> Upgrades
          </button>
          <button
            type="button"
            onClick={onLobby}
            className="flex items-center justify-center gap-1.5 border border-white/20 bg-[#121720] py-2.5 text-xs font-semibold text-white hover:border-white/40"
          >
            <Award className="h-3.5 w-3.5" /> Lobby
          </button>
        </div>
      </div>
    </div>
  );
};
