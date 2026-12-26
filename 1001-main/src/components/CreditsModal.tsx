import React from 'react';
import { X } from 'lucide-react';

interface CreditsModalProps {
  onClose: () => void;
}

export const CreditsModal: React.FC<CreditsModalProps> = ({ onClose }) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Credits and Architecture"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-4"
    >
      <div className="w-full max-w-xl border border-white/15 bg-[#0b0e13] p-6">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className="font-display text-lg font-semibold tracking-wide text-[#eceef2]">
            Credits &amp; Architecture
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close credits"
            className="flex h-10 w-10 items-center justify-center border border-white/15 text-[#cbd5e1] hover:border-white/40 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs leading-relaxed text-[#a3aebf]">
          <div>
            <div className="font-semibold text-white">DON&apos;T LOOK BEHIND</div>
            <p className="mt-1">
              Original 3D survival horror Battle Royale and extraction game built with Three.js, React, TypeScript, Express, WebSocket, and Web Audio synthesis. All terrain, 3D geometries, PBR textures, lighting rigs, and soundscapes are procedurally generated at runtime.
            </p>
          </div>
          <div className="border-t border-white/10 pt-3">
            <div className="font-semibold text-white">Platform Status</div>
            <p className="mt-1">
              Runs as a mobile-responsive Progressive Web App (PWA) with a dedicated touch route (<span className="font-mono-num text-[#cbd5e1]">/mobile</span>) installable on Android and iOS browsers. It is not yet a compiled native APK or IPA.
            </p>
          </div>
          <div className="border-t border-white/10 pt-3">
            <div className="font-semibold text-white">Current Playable Scope</div>
            <p className="mt-1">
              Open-world Bangladesh map (13 sectors, 10 rivers, 3 bridges, Padma Riverside showcase lobby) synced over a built-in Node.js WebSocket server with labeled AI bot fill, plus legacy Chapter 1: The Abandoned Hospital extraction mode, Ghost Core upgrades, XP/rank decay, and persistent local saves.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
