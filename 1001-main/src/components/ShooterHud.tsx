import React, { useEffect, useRef } from 'react';
import {
  Backpack,
  Crosshair,
  Eye,
  Heart,
  Map as MapIcon,
  Pause,
  Shield,
  Skull,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  BANGLADESH_BRIDGES,
  BANGLADESH_OUTLINE,
  BANGLADESH_RIVERS,
  BD_DISTRICTS,
} from '../game/bangladeshGeo';
import { ATTACHMENT_DEFS, RARITY_COLORS } from '../game/weapons';
import type { BrHudSnapshot } from '../game/types';

interface ShooterHudProps {
  hud: BrHudSnapshot;
  showTouchControls: boolean;
  onOpenMap: () => void;
  onOpenInventory: () => void;
  onOpenWeapons: () => void;
  onToggleCamera: () => void;
  onPause: () => void;
  onSwitchSlot: (idx: number) => void;
  onReload: () => void;
  onGrenade: () => void;
  onHeal: () => void;
  onSkill: () => void;
  onInteract: () => void;
}

export const ShooterHud: React.FC<ShooterHudProps> = ({
  hud,
  showTouchControls,
  onOpenMap,
  onOpenInventory,
  onOpenWeapons,
  onToggleCamera,
  onPause,
  onSwitchSlot,
  onReload,
  onGrenade,
  onHeal,
  onSkill,
  onInteract,
}) => {
  const miniCanvasRef = useRef<HTMLCanvasElement>(null);

  // Render live tactical Bangladesh minimap
  useEffect(() => {
    const canvas = miniCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const half = size / 2;
    const scale = size / 155; // Show 155m tactical window centered on player

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 1, 0, Math.PI * 2);
    ctx.clip();

    // Bay of Bengal / surrounding water
    ctx.fillStyle = '#082536';
    ctx.fillRect(0, 0, size, size);

    const toMini = (wx: number, wz: number): [number, number] => [
      half + (wx - hud.playerX) * scale,
      half + (wz - hud.playerZ) * scale,
    ];

    // Bangladesh landmass polygon
    ctx.beginPath();
    BANGLADESH_OUTLINE.forEach((p, idx) => {
      const [sx, sz] = toMini(p.x, p.z);
      if (idx === 0) ctx.moveTo(sx, sz);
      else ctx.lineTo(sx, sz);
    });
    ctx.closePath();
    ctx.fillStyle = '#1f472d';
    ctx.fill();
    ctx.strokeStyle = '#62b389';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 10 Rivers
    ctx.strokeStyle = 'rgba(56,189,248,0.75)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const r of BANGLADESH_RIVERS) {
      ctx.lineWidth = Math.max(1.5, r.widthEnd * scale * 0.6);
      ctx.beginPath();
      r.points.forEach((p, idx) => {
        const [sx, sz] = toMini(p.x, p.z);
        if (idx === 0) ctx.moveTo(sx, sz);
        else ctx.lineTo(sx, sz);
      });
      ctx.stroke();
    }

    // Bridges
    ctx.fillStyle = '#fbbf24';
    for (const b of BANGLADESH_BRIDGES) {
      const [bx, bz] = toMini(b.x, b.z);
      ctx.save();
      ctx.translate(bx, bz);
      ctx.rotate(-b.angle);
      ctx.fillRect(-3, -1.2, 6, 2.4);
      ctx.restore();
    }

    // District markers
    for (const d of BD_DISTRICTS) {
      const [dx, dz] = toMini(d.x, d.z);
      ctx.fillStyle = `${d.color}88`;
      ctx.beginPath();
      ctx.arc(dx, dz, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Next safe zone (white dashed)
    const [zcx, zcz] = toMini(hud.zoneCenterX, hud.zoneCenterZ);
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = 'rgba(226,232,240,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(zcx, zcz, Math.max(2, hud.zoneNextRadius * scale), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Current Cursed Zone wall (crimson)
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(zcx, zcz, Math.max(2, hud.zoneRadius * scale), 0, Math.PI * 2);
    ctx.stroke();

    // Radar entities
    for (const ent of hud.radarEntities) {
      const [ex, ez] = toMini(ent.x, ent.z);
      if (ex < -6 || ex > size + 6 || ez < -6 || ez > size + 6) continue;
      if (ent.kind === 'teammate') {
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(ex, ez, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.kind === 'airdrop') {
        ctx.fillStyle = '#f97316';
        ctx.fillRect(ex - 3.5, ez - 3.5, 7, 7);
      } else if (ent.kind === 'diamond') {
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.moveTo(ex, ez - 4);
        ctx.lineTo(ex + 3.5, ez);
        ctx.lineTo(ex, ez + 4);
        ctx.lineTo(ex - 3.5, ez);
        ctx.closePath();
        ctx.fill();
      } else if (ent.kind === 'boss') {
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(ex, ez, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (ent.kind === 'monster') {
        ctx.fillStyle = '#a855f7';
        ctx.beginPath();
        ctx.arc(ex, ez, 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.kind === 'enemy') {
        ctx.fillStyle = '#f87171';
        ctx.beginPath();
        ctx.arc(ex, ez, 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.kind === 'loot') {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(ex - 1.5, ez - 1.5, 3, 3);
      }
    }

    // Player chevron at center rotated by yaw
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-hud.playerYaw);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.lineTo(4, 4);
    ctx.lineTo(0, 2);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }, [hud]);

  const hpPct = Math.max(0, Math.min(100, (hud.health / Math.max(1, hud.maxHealth)) * 100));
  const armorPct = Math.max(0, Math.min(100, (hud.armor / Math.max(1, hud.maxArmor)) * 100));
  const stamPct = Math.max(0, Math.min(100, (hud.stamina / Math.max(1, hud.maxStamina)) * 100));
  const skillReady = hud.skillCooldown <= 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 select-none overflow-hidden">
      {/* Screen-edge Damage Flash */}
      {hud.hurtFlash > 0.02 && (
        <div
          className="fixed inset-0 border-[10px] border-[#c23030]"
          style={{
            opacity: hud.hurtFlash * 0.65,
            boxShadow: 'inset 0 0 90px rgba(194,48,48,0.8)',
          }}
        />
      )}

      {/* Outside Cursed Zone Vignette */}
      {hud.outsideZone && (
        <div
          className="fixed inset-0"
          style={{
            boxShadow: 'inset 0 0 110px rgba(220,38,38,0.58)',
          }}
        />
      )}

      {/* TOP-LEFT: Match Counters + District + Squad */}
      <div className="fixed left-2.5 top-2.5 flex flex-col gap-1.5 sm:left-4 sm:top-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1.5 border border-white/15 bg-[#090c10]/88 px-2.5 py-1 font-mono-num text-xs">
            <span className="text-[10px] text-[#94a3b8]">ALIVE</span>
            <span className="font-semibold text-white">
              {hud.aliveCount}
              <span className="text-[#64748b]">/{hud.totalPlayers}</span>
            </span>
          </div>
          <div className="flex items-center gap-1.5 border border-white/15 bg-[#090c10]/88 px-2.5 py-1 font-mono-num text-xs">
            <Skull className="h-3.5 w-3.5 text-[#ef4444]" />
            <span className="font-semibold text-white">{hud.kills}</span>
          </div>
          <div className="flex items-center gap-1.5 border border-white/15 bg-[#090c10]/88 px-2.5 py-1 font-mono-num text-xs">
            <span className="text-[10px] text-[#c084fc]">GHOSTS</span>
            <span className="font-semibold text-[#e9d5ff]">{hud.monsterKills}</span>
          </div>
          {hud.diamondCarried && (
            <div className="border border-cyan-400/50 bg-[#071f24]/92 px-2 py-1 font-mono-num text-[11px] font-semibold text-cyan-200">
              ◆ {hud.diamondValue}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="border border-white/12 bg-[#090c10]/85 px-2.5 py-0.5 text-[11px] font-medium text-[#cbd5e1]">
            {hud.districtName}
          </div>
          <div
            className={`border px-2 py-0.5 font-mono-num text-[10px] font-semibold ${
              hud.outsideZone
                ? 'border-red-500/80 bg-[#3a0d0d]/92 text-red-200'
                : hud.zoneShrinking
                  ? 'border-amber-400/50 bg-[#241908]/90 text-amber-200'
                  : 'border-white/12 bg-[#090c10]/85 text-[#94a3b8]'
            }`}
          >
            {hud.outsideZone
              ? 'OUTSIDE ZONE'
              : hud.zoneShrinking
                ? `ZONE ${hud.zonePhase} CLOSING`
                : `ZONE ${hud.zonePhase} · ${Math.ceil(hud.zoneTimer)}s`}
          </div>
          {hud.isOfflineBots && (
            <div className="hidden border border-white/10 bg-[#090c10]/78 px-2 py-0.5 text-[10px] text-[#94a3b8] sm:block">
              Offline AI (Bots)
            </div>
          )}
        </div>

        {/* Squad Teammates Status */}
        {hud.teammates.length > 0 && (
          <div className="mt-0.5 flex flex-col gap-1">
            {hud.teammates.map((tm) => {
              const pct = Math.max(0, Math.min(100, (tm.hp / Math.max(1, tm.maxHp)) * 100));
              return (
                <div
                  key={tm.id}
                  className="w-36 border border-white/12 bg-[#090c10]/85 px-2 py-1"
                >
                  <div className="flex items-center justify-between text-[10px]">
                    <span
                      className={`truncate font-medium ${
                        !tm.alive ? 'text-[#64748b] line-through' : tm.downed ? 'text-amber-300' : 'text-[#e2e8f0]'
                      }`}
                    >
                      {tm.name}
                    </span>
                    <span className="font-mono-num text-[9px] text-[#94a3b8]">
                      {!tm.alive ? 'OUT' : tm.downed ? 'DOWN' : `${Math.round(tm.hp)}`}
                    </span>
                  </div>
                  <div className="mt-0.5 h-1 w-full bg-white/10">
                    <div
                      className={`h-full ${tm.downed ? 'bg-amber-400' : 'bg-emerald-400'}`}
                      style={{ width: `${tm.alive ? pct : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* TOP-CENTER: Boss Health Bar */}
      {hud.bossInfo && (
        <div className="fixed left-1/2 top-3 z-20 w-[260px] -translate-x-1/2 border border-red-500/45 bg-[#0f090a]/92 px-3 py-1.5 sm:w-[340px]">
          <div className="flex items-baseline justify-between gap-2 text-[11px]">
            <span className="font-display font-semibold uppercase tracking-wide text-red-200">
              {hud.bossInfo.name}
            </span>
            <span className="font-mono-num text-[10px] text-red-300/90">
              {Math.ceil(hud.bossInfo.hp)} / {hud.bossInfo.maxHp} · {Math.round(hud.bossInfo.dist)}m
            </span>
          </div>
          <div className="mt-1 h-2 w-full bg-white/10">
            <div
              className="h-full bg-[#c23030]"
              style={{
                width: `${Math.max(0, Math.min(100, (hud.bossInfo.hp / Math.max(1, hud.bossInfo.maxHp)) * 100))}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* TOP-RIGHT: Minimap + Quick Action Buttons + Kill Feed */}
      <div className="fixed right-2.5 top-2.5 flex flex-col items-end gap-1.5 sm:right-4 sm:top-4">
        <div className="flex items-start gap-2">
          {/* Quick Utility Buttons */}
          <div className="pointer-events-auto flex flex-col gap-1">
            <button
              type="button"
              onClick={onPause}
              aria-label="Pause"
              className="flex h-8 w-8 items-center justify-center border border-white/15 bg-[#090c10]/88 text-[#e2e8f0] hover:border-white/40"
            >
              <Pause className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenMap}
              aria-label="Tactical map"
              className="flex h-8 w-8 items-center justify-center border border-white/15 bg-[#090c10]/88 text-[#e2e8f0] hover:border-white/40"
            >
              <MapIcon className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenInventory}
              aria-label="Inventory"
              className="flex h-8 w-8 items-center justify-center border border-white/15 bg-[#090c10]/88 text-[#e2e8f0] hover:border-white/40"
            >
              <Backpack className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenWeapons}
              aria-label="Armory"
              className="flex h-8 w-8 items-center justify-center border border-white/15 bg-[#090c10]/88 text-[#fbbf24] hover:border-amber-300/60"
            >
              <Wrench className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleCamera}
              aria-label="Switch camera"
              className="flex h-8 w-8 items-center justify-center border border-white/15 bg-[#090c10]/88 text-[#cbd5e1] hover:border-white/40"
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Circular Tactical Minimap */}
          <button
            type="button"
            onClick={onOpenMap}
            aria-label="Open full map"
            className="pointer-events-auto relative h-[96px] w-[96px] shrink-0 overflow-hidden rounded-full border border-white/25 bg-[#090c10] sm:h-[124px] sm:w-[124px]"
          >
            <canvas ref={miniCanvasRef} width={124} height={124} className="h-full w-full" />
            <span className="pointer-events-none absolute left-1/2 top-0.5 -translate-x-1/2 text-[8px] font-semibold text-white/70">
              N
            </span>
          </button>
        </div>

        {/* Kill Feed */}
        {hud.killFeed.length > 0 && (
          <div className="flex max-w-[210px] flex-col items-end gap-1 sm:max-w-[250px] [@media(max-height:520px)]:fixed [@media(max-height:520px)]:top-[84px] [@media(max-height:520px)]:left-3 [@media(max-height:520px)]:items-start [@media(max-height:520px)]:opacity-80">
            {hud.killFeed.slice(-4).map((item) => (
              <div
                key={item.id}
                className={`border px-2 py-0.5 text-[10px] leading-tight ${
                  item.isLocalKill
                    ? 'border-[#c23030]/60 bg-[#2a0e0e]/90 text-white'
                    : 'border-white/10 bg-[#090c10]/82 text-[#cbd5e1]'
                }`}
              >
                <span className="font-semibold">{item.killer}</span>
                <span className="mx-1 text-[#94a3b8]">[{item.weapon}]</span>
                <span className={item.isMonster ? 'text-[#d8b4fe]' : 'text-[#fca5a5]'}>
                  {item.victim}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* CENTER: Dynamic Crosshair + Hit/Kill Marker + Reload Bar */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <div className="relative flex h-12 w-12 items-center justify-center">
          {/* Gap responds to ADS state */}
          <span
            className="absolute left-1/2 top-1/2 h-2.5 w-[2px] -translate-x-1/2 bg-white/90 transition-transform"
            style={{ transform: `translate(-50%, ${hud.aiming ? -11 : -18}px)` }}
          />
          <span
            className="absolute left-1/2 top-1/2 h-2.5 w-[2px] -translate-x-1/2 bg-white/90 transition-transform"
            style={{ transform: `translate(-50%, ${hud.aiming ? 2 : 9}px)` }}
          />
          <span
            className="absolute left-1/2 top-1/2 h-[2px] w-2.5 -translate-y-1/2 bg-white/90 transition-transform"
            style={{ transform: `translate(${hud.aiming ? -11 : -18}px, -50%)` }}
          />
          <span
            className="absolute left-1/2 top-1/2 h-[2px] w-2.5 -translate-y-1/2 bg-white/90 transition-transform"
            style={{ transform: `translate(${hud.aiming ? 2 : 9}px, -50%)` }}
          />
          <span className="h-1 w-1 bg-white/95" />

          {/* Hit / Kill X-Marker */}
          {(hud.hitMarker > 0.05 || hud.killMarker > 0.05) && (
            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
              style={{ opacity: Math.max(hud.hitMarker, hud.killMarker) }}
            >
              <span
                className={`absolute h-[2px] w-6 rotate-45 ${
                  hud.killMarker > 0.05 ? 'bg-red-500' : 'bg-white'
                }`}
              />
              <span
                className={`absolute h-[2px] w-6 -rotate-45 ${
                  hud.killMarker > 0.05 ? 'bg-red-500' : 'bg-white'
                }`}
              />
            </div>
          )}
        </div>

        {/* Reload Progress Bar */}
        {hud.reloading && (
          <div className="mt-1 flex flex-col items-center gap-0.5">
            <div className="h-1 w-16 bg-black/70 border border-white/15">
              <div
                className="h-full bg-amber-400"
                style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
              />
            </div>
            <span className="text-[9px] font-semibold tracking-wider text-amber-200">
              RELOADING
            </span>
          </div>
        )}

        {/* Cover Indicator */}
        {hud.inCover && !hud.reloading && (
          <div className="mt-1 text-center text-[9px] font-semibold tracking-wider text-emerald-300/90">
            IN COVER
          </div>
        )}
      </div>

      {/* TOAST & INTERACT PROMPT */}
      <div className="fixed bottom-[118px] left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5 sm:bottom-[128px]">
        {hud.toastText && (
          <div className="max-w-[90vw] border border-white/15 bg-[#090c10]/90 px-3 py-1 text-center text-xs text-[#e2e8f0]">
            {hud.toastText}
          </div>
        )}

        {hud.downedTeammate && (
          <button
            type="button"
            onClick={onInteract}
            className="pointer-events-auto border border-emerald-400/70 bg-[#082418]/92 px-3.5 py-1.5 text-xs font-semibold text-emerald-200"
          >
            {hud.downedTeammate.reviveProgress > 0
              ? `Reviving ${hud.downedTeammate.name} ${Math.round(hud.downedTeammate.reviveProgress * 100)}%`
              : `[E] Revive ${hud.downedTeammate.name}`}
          </button>
        )}

        {hud.canInteract && hud.promptText && !hud.downedTeammate && (
          <button
            type="button"
            onClick={onInteract}
            className="pointer-events-auto flex items-center gap-2 border border-amber-300/60 bg-[#090c10]/92 px-3.5 py-1.5 text-xs text-white"
          >
            <span className="border border-amber-300/60 bg-amber-950/60 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-amber-200">
              E
            </span>
            <span className="font-semibold">{hud.promptText}</span>
            {hud.promptSubtext && (
              <span className="hidden text-[#94a3b8] sm:inline">{hud.promptSubtext}</span>
            )}
          </button>
        )}
      </div>

      {/* BOTTOM-CENTER: Vitals + Weapon Slots + Desktop Quick Keys */}
      <div
        className={`fixed bottom-2.5 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5 sm:bottom-3.5 ${
          showTouchControls ? 'w-[220px] sm:w-[320px]' : 'w-[340px] sm:w-[500px]'
        }`}
      >
        {/* Armor + Health + Stamina Bars */}
        <div className="w-full border border-white/15 bg-[#090c10]/88 px-2.5 py-1.5">
          <div className="flex items-center gap-2 text-[10px] font-mono-num">
            <Shield className="h-3 w-3 shrink-0 text-cyan-300" />
            <div className="h-1.5 flex-1 bg-white/10">
              <div className="h-full bg-cyan-400" style={{ width: `${armorPct}%` }} />
            </div>
            <span className="w-12 text-right text-cyan-200">
              Lv{hud.armorLevel} {Math.round(hud.armor)}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-2 text-[11px] font-mono-num">
            <Heart className="h-3 w-3 shrink-0 text-[#ef4444]" />
            <div className="h-2.5 flex-1 bg-white/10">
              <div
                className={`h-full ${hpPct < 30 ? 'bg-[#ef4444]' : 'bg-[#e2e8f0]'}`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
            <span className="w-12 text-right font-semibold text-white">
              {Math.ceil(hud.health)}/{hud.maxHealth}
            </span>
          </div>
          <div className="mt-1 h-1 w-full bg-white/10">
            <div className="h-full bg-amber-400/85" style={{ width: `${stamPct}%` }} />
          </div>
        </div>

        {/* 3 Weapon Slots */}
        <div className="pointer-events-auto grid w-full grid-cols-3 gap-1">
          {hud.weaponSlots.map((slot, idx) => {
            const active = hud.activeSlot === idx;
            const rarityBorder = slot ? RARITY_COLORS[slot.rarity].border : 'rgba(255,255,255,0.12)';
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSwitchSlot(idx)}
                className={`flex min-w-0 flex-col justify-between border px-2 py-1 text-left transition-colors ${
                  active ? 'bg-[#18202b]/95' : 'bg-[#090c10]/85 hover:bg-[#111720]/90'
                }`}
                style={{ borderColor: active ? rarityBorder : 'rgba(255,255,255,0.14)' }}
              >
                <div className="flex items-center justify-between gap-1 text-[9px] font-mono-num text-[#94a3b8]">
                  <span>{idx + 1}</span>
                  {slot && (
                    <span className="truncate font-semibold text-white">{slot.shortName}</span>
                  )}
                </div>
                {slot ? (
                  <div className="mt-0.5 flex items-baseline justify-between gap-1 font-mono-num">
                    <span className="text-xs font-semibold text-white">
                      {slot.category === 'melee' ? '∞' : slot.ammoInMag}
                    </span>
                    <span className="text-[10px] text-[#94a3b8]">
                      {slot.category === 'melee' ? 'MELEE' : `/${slot.reserve}`}
                    </span>
                  </div>
                ) : (
                  <div className="mt-0.5 text-[10px] text-[#475569]">EMPTY</div>
                )}
                {!showTouchControls && slot && slot.attachments.length > 0 && (
                  <div className="mt-0.5 flex flex-wrap gap-0.5">
                    {slot.attachments.slice(0, 3).map((att) => (
                      <span
                        key={att}
                        className="bg-white/10 px-1 text-[8px] text-[#cbd5e1]"
                      >
                        {ATTACHMENT_DEFS[att].short}
                      </span>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Desktop Quick Action Bar */}
        {!showTouchControls && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-mono-num">
            <button
              type="button"
              onClick={onReload}
              className="border border-white/15 bg-[#090c10]/85 px-2 py-0.5 text-[#cbd5e1] hover:border-white/40"
            >
              [R] Reload
            </button>
            <button
              type="button"
              onClick={onGrenade}
              className="border border-white/15 bg-[#090c10]/85 px-2 py-0.5 text-amber-200 hover:border-amber-300/60"
            >
              [G] Frag ({hud.grenades})
            </button>
            <button
              type="button"
              onClick={onHeal}
              className="border border-white/15 bg-[#090c10]/85 px-2 py-0.5 text-emerald-200 hover:border-emerald-300/60"
            >
              [Q] Medkit ({hud.medkits})
            </button>
            <button
              type="button"
              onClick={onSkill}
              className={`flex items-center gap-1 border px-2 py-0.5 ${
                skillReady
                  ? 'border-cyan-400/60 bg-[#082128]/90 text-cyan-200 hover:border-cyan-300'
                  : 'border-white/10 bg-[#090c10]/80 text-[#64748b]'
              }`}
            >
              <Zap className="h-3 w-3" />
              [X] {hud.skillName} {skillReady ? '' : `${Math.ceil(hud.skillCooldown)}s`}
            </button>
            <span className="hidden items-center gap-1 border border-white/10 bg-[#090c10]/70 px-2 py-0.5 text-[#94a3b8] sm:flex">
              <Crosshair className="h-3 w-3" /> LMB Fire · RMB ADS
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
