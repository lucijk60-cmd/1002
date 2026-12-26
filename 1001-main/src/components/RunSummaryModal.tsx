import React from 'react';
import type { RunSummary } from '../game/types';

interface RunSummaryModalProps {
  summary: RunSummary;
  onRetry: () => void;
  onMenu: () => void;
  onOpenUpgrades: () => void;
}

export const RunSummaryModal: React.FC<RunSummaryModalProps> = ({
  summary,
  onRetry,
  onMenu,
  onOpenUpgrades,
}) => {
  const extracted = summary.outcome === 'extracted';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4">
      <div className="w-full max-w-lg border border-white/15 bg-[#0b0e13] p-6">
        <div className="text-xs text-[#8e99aa]">
          {summary.regionName} · {summary.survivalSeconds}s survived
        </div>
        <h2
          className={`mt-1 font-display text-2xl font-semibold tracking-wide ${
            extracted ? 'text-emerald-300' : 'text-[#e05252]'
          }`}
        >
          {extracted ? 'Extraction Complete' : 'Signal Lost'}
        </h2>
        {!extracted && summary.causeOfDeath && (
          <p className="mt-1 text-xs text-[#b4bcc9]">{summary.causeOfDeath}</p>
        )}

        {/* Diamond Extraction Ledger */}
        <div className="mt-5 border-t border-b border-white/10 py-4 space-y-2 text-xs font-mono-num">
          <div className="flex justify-between">
            <span className="text-[#9aa3b2]">Run Diamond</span>
            <span className="text-white">
              {summary.diamondCollected ? `${summary.diamondRunValue} Value Secured` : 'Not Collected'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9aa3b2]">
              {extracted ? 'Credited (100%)' : 'Retained After Death (50%)'}
            </span>
            <span className="text-emerald-300 font-semibold">+{summary.diamondRetained}</span>
          </div>
          {summary.diamondLost > 0 && (
            <div className="flex justify-between">
              <span className="text-[#9aa3b2]">Permanently Lost (50% Penalty)</span>
              <span className="text-[#e05252] font-semibold">-{summary.diamondLost}</span>
            </div>
          )}
          <div className="flex justify-between pt-2 border-t border-white/10">
            <span className="text-[#cbd5e1]">Permanent Wallet</span>
            <span className="text-white font-semibold">
              {summary.walletBefore} → {summary.walletAfter}
            </span>
          </div>
        </div>

        {/* Ghost Cores, XP & Rank */}
        <div className="mt-4 space-y-2 text-xs font-mono-num">
          <div className="flex justify-between">
            <span className="text-[#9aa3b2]">Ghost Cores Earned</span>
            <span className="text-[#7fe4f2] font-semibold">+{summary.ghostCoresEarned}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9aa3b2]">Experience Gained</span>
            <span className="text-white">+{summary.xpEarned} XP</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9aa3b2]">Rank</span>
            <span className="text-white">
              R{summary.rankAfter} · {summary.rankName}
              {summary.rankAfter > summary.rankBefore ? ' (Promoted)' : ''}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9aa3b2]">Secrets Found</span>
            <span className="text-white">{summary.secretsFound}</span>
          </div>
        </div>

        {summary.duplicateBlocked && (
          <p className="mt-3 text-[11px] text-amber-300">
            Duplicate run settlement detected and blocked automatically.
          </p>
        )}

        <div className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <button
            type="button"
            onClick={onRetry}
            className="bg-[#c23030] py-2.5 text-xs font-semibold text-white hover:bg-[#a82626]"
          >
            New Run
          </button>
          <button
            type="button"
            onClick={onOpenUpgrades}
            className="border border-[#47c1d6]/60 bg-[#0d2228] py-2.5 text-xs font-semibold text-[#7fe4f2] hover:bg-[#13323b]"
          >
            Upgrades
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="border border-white/20 bg-[#12161d] py-2.5 text-xs font-medium text-[#cbd5e1] hover:border-white/40"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
