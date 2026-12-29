import { useEffect, useRef, useState } from 'react';
import { MAP_COLS, MAP_ROWS, NpcEntity, TILE_SIZE, TileKind } from '../engine/dungeonGenerator';
import { ZONES } from '../data/world';
import { isQuestTargetMonster, isQuestTurnInNpc } from '../data/quests';
import { EquipmentItem, HuntingSpot, MonsterEntity, ZoneId } from '../types/game';
import { Compass, Crosshair, Flame, Navigation, Skull, X } from 'lucide-react';

interface TacticalMapModalProps {
  zoneId: ZoneId;
  playerLevel: number;
  tiles: TileKind[][];
  monsters: MonsterEntity[];
  npcs: NpcEntity[];
  huntingSpots: HuntingSpot[];
  activeQuests?: Record<string, number>;
  completedQuests?: string[];
  inventory?: EquipmentItem[];
  playerX: number;
  playerY: number;
  autoPath: { x: number; y: number }[];
  onNavigateTo: (worldX: number, worldY: number, label?: string, targetMobUid?: string) => void;
  onClose: () => void;
}

function formatCountdown(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function TacticalMapModal({
  zoneId,
  playerLevel,
  tiles,
  monsters,
  npcs,
  huntingSpots,
  activeQuests = {},
  completedQuests = [],
  inventory = [],
  playerX,
  playerY,
  autoPath,
  onNavigateTo,
  onClose,
}: TacticalMapModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [nowTick, setNowTick] = useState<number>(() => performance.now());

  const zDef = ZONES[zoneId];
  const mapCols = tiles[0]?.length || MAP_COLS;
  const mapRows = tiles.length || MAP_ROWS;
  const cellW = mapCols > 90 ? 7 : 10;
  const mapW = mapCols * cellW;
  const mapH = mapRows * cellW;

  // Refresh countdowns smoothly at ~10fps while open
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(performance.now()), 120);
    return () => clearInterval(id);
  }, []);

  // Draw live tactical map canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const time = nowTick;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#09090d';
    ctx.fillRect(0, 0, mapW, mapH);

    // 1. Tiles
    for (let r = 0; r < mapRows; r++) {
      for (let c = 0; c < mapCols; c++) {
        const t = tiles[r]?.[c] ?? 1;
        const x = c * cellW;
        const y = r * cellW;
        if (t === 1) {
          ctx.fillStyle = zDef.wallColor;
        } else if (t === 2) {
          ctx.fillStyle = '#334155';
        } else if (t === 4) {
          ctx.fillStyle = '#0ea5e9';
        } else if (t === 5) {
          ctx.fillStyle = '#facc15';
        } else {
          ctx.fillStyle = (r + c) % 2 === 0 ? zDef.floorColor : zDef.floorAltColor;
        }
        ctx.fillRect(x, y, cellW, cellW);
      }
    }

    // 1.5 Level-Tiered Hunting Spot Halos & Labels
    for (const spot of huntingSpots) {
      const sx = (spot.x / TILE_SIZE) * cellW;
      const sy = (spot.y / TILE_SIZE) * cellW;
      const isRecommended = playerLevel >= spot.minLevel && playerLevel <= spot.maxLevel;

      ctx.save();
      ctx.strokeStyle = isRecommended ? '#34d399' : spot.color;
      ctx.globalAlpha = isRecommended ? 0.72 : 0.45;
      ctx.lineWidth = isRecommended ? 2 : 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(sx, sy, 32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.globalAlpha = 1;
      ctx.font = 'bold 10px "Pixelify Sans", monospace';
      ctx.textAlign = 'center';
      const badge = `SPOT ${spot.levelLabel}`;
      const tw = ctx.measureText(badge).width + 8;
      ctx.fillStyle = 'rgba(9, 9, 13, 0.85)';
      ctx.fillRect(sx - tw / 2, sy + 20, tw, 13);
      ctx.strokeStyle = isRecommended ? '#34d399' : spot.color;
      ctx.lineWidth = 1;
      ctx.strokeRect(sx - tw / 2, sy + 20, tw, 13);
      ctx.fillStyle = isRecommended ? '#6ee7b7' : '#f5f5f4';
      ctx.fillText(badge, sx, sy + 30);
      ctx.restore();
    }

    // 2. Active Auto-Path Breadcrumbs
    if (autoPath.length > 0) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo((playerX / TILE_SIZE) * cellW, (playerY / TILE_SIZE) * cellW);
      for (const pt of autoPath) {
        ctx.lineTo((pt.x / TILE_SIZE) * cellW, (pt.y / TILE_SIZE) * cellW);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3. NPCs (blink green if active quest ready to turn in)
    const qBlinkOn = Math.sin(time * 0.012) > -0.2;
    const qPulse = (time % 900) / 900;
    for (const npc of npcs) {
      const nx = (npc.x / TILE_SIZE) * cellW;
      const ny = (npc.y / TILE_SIZE) * cellW;
      const isTurnIn = isQuestTurnInNpc(npc.id, activeQuests, completedQuests, inventory);
      ctx.fillStyle = isTurnIn ? '#22c55e' : '#38bdf8';
      ctx.fillRect(nx - 2.5, ny - 2.5, 5, 5);
      if (isTurnIn && qBlinkOn) {
        ctx.save();
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(nx, ny, 5 + qPulse * 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4. Regular Monsters + Blinking Green Circle for Quest Objective Mobs
    for (const mob of monsters) {
      if (mob.hp <= 0) continue;
      const mx = (mob.x / TILE_SIZE) * cellW;
      const my = (mob.y / TILE_SIZE) * cellW;
      const isQuestMob = isQuestTargetMonster(mob, zoneId, activeQuests, completedQuests, inventory);

      if (!mob.isBoss && !mob.isElite) {
        ctx.fillStyle = isQuestMob ? '#22c55e' : 'rgba(239, 68, 68, 0.78)';
        ctx.fillRect(mx - 2, my - 2, 4, 4);
      }

      if (isQuestMob) {
        ctx.save();
        ctx.strokeStyle = qBlinkOn ? '#4ade80' : '#15803d';
        ctx.lineWidth = qBlinkOn ? 2 : 1.2;
        ctx.globalAlpha = qBlinkOn ? 0.95 - qPulse * 0.3 : 0.4;
        ctx.beginPath();
        ctx.arc(mx, my, 5 + qPulse * 7, 0, Math.PI * 2);
        ctx.stroke();
        if (qBlinkOn) {
          ctx.strokeStyle = '#22c55e';
          ctx.globalAlpha = 0.85;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(mx, my, 5.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 5. Eye-catching Bosses & Elites (Alive pulse + Dead Countdown!)
    const specialMobs = monsters.filter((m) => m.isBoss || m.isElite);
    for (const mob of specialMobs) {
      const mx = ((mob.hp > 0 ? mob.x : mob.homeX) / TILE_SIZE) * cellW;
      const my = ((mob.hp > 0 ? mob.y : mob.homeY) / TILE_SIZE) * cellW;

      if (mob.hp > 0) {
        const pulse = (time % 1100) / 1100;
        const maxRing = mob.isBoss ? 22 : 14;
        ctx.save();
        ctx.strokeStyle = mob.isBoss
          ? `rgba(250, 204, 21, ${1 - pulse})`
          : `rgba(192, 132, 252, ${1 - pulse})`;
        ctx.lineWidth = mob.isBoss ? 2.2 : 1.8;
        ctx.beginPath();
        ctx.arc(mx, my, 4 + pulse * maxRing, 0, Math.PI * 2);
        ctx.stroke();

        // Bright diamond/star beacon
        ctx.fillStyle = mob.isBoss ? '#facc15' : '#c084fc';
        ctx.strokeStyle = '#09090d';
        ctx.lineWidth = 1.5;
        const sz = mob.isBoss ? 6 : 4.5;
        ctx.beginPath();
        ctx.moveTo(mx, my - sz);
        ctx.lineTo(mx + sz, my);
        ctx.lineTo(mx, my + sz);
        ctx.lineTo(mx - sz, my);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Label badge
        ctx.font = 'bold 10px "Pixelify Sans", monospace';
        ctx.textAlign = 'center';
        const label = mob.isInvasion
          ? `INVASIÓN: ${mob.name}`
          : mob.isBoss
          ? `BOSS: ${mob.name.split(' (')[0]}`
          : 'ÉLITE';
        const tw = ctx.measureText(label).width + 8;
        ctx.fillStyle = 'rgba(9, 9, 13, 0.88)';
        ctx.fillRect(mx - tw / 2, my - 20, tw, 13);
        ctx.strokeStyle = mob.isBoss ? '#facc15' : '#c084fc';
        ctx.lineWidth = 1;
        ctx.strokeRect(mx - tw / 2, my - 20, tw, 13);
        ctx.fillStyle = mob.isBoss ? '#fde047' : '#e9d5ff';
        ctx.fillText(label, mx, my - 10);
        ctx.restore();
      } else if (mob.respawnAt && mob.respawnAt > time) {
        const rem = mob.respawnAt - time;
        const cdText = formatCountdown(rem);
        ctx.save();
        ctx.fillStyle = 'rgba(9, 9, 13, 0.9)';
        ctx.fillRect(mx - 18, my - 10, 36, 18);
        ctx.strokeStyle = mob.isBoss ? '#f59e0b' : '#a855f7';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(mx - 18, my - 10, 36, 18);
        ctx.font = 'bold 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fca5a5';
        ctx.fillText(cdText, mx, my + 3);
        ctx.restore();
      }
    }

    // 6. Player Position Beacon
    const px = (playerX / TILE_SIZE) * cellW;
    const py = (playerY / TILE_SIZE) * cellW;
    ctx.fillStyle = '#34d399';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }, [activeQuests, autoPath, cellW, completedQuests, huntingSpots, inventory, mapCols, mapH, mapRows, mapW, monsters, nowTick, npcs, playerLevel, playerX, playerY, tiles, zDef, zoneId]);

  const handleMapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = mapW / rect.width;
    const scaleY = mapH / rect.height;
    const cx = (e.clientX - rect.left) * scaleX;
    const cy = (e.clientY - rect.top) * scaleY;
    const worldX = (cx / cellW) * TILE_SIZE;
    const worldY = (cy / cellW) * TILE_SIZE;

    // Snap to Boss/Elite if clicked near their marker
    const nearSpecial = monsters.find((m) => {
      if (!m.isBoss && !m.isElite) return false;
      const mx = ((m.hp > 0 ? m.x : m.homeX) / TILE_SIZE) * cellW;
      const my = ((m.hp > 0 ? m.y : m.homeY) / TILE_SIZE) * cellW;
      return Math.hypot(mx - cx, my - cy) <= 18;
    });

    if (nearSpecial) {
      onNavigateTo(
        nearSpecial.hp > 0 ? nearSpecial.x : nearSpecial.homeX,
        nearSpecial.hp > 0 ? nearSpecial.y : nearSpecial.homeY,
        nearSpecial.name,
        nearSpecial.hp > 0 ? nearSpecial.uid : undefined
      );
      return;
    }

    // Snap to Hunting Spot if clicked near its circle
    const nearSpot = huntingSpots.find((sp) => {
      const sx = (sp.x / TILE_SIZE) * cellW;
      const sy = (sp.y / TILE_SIZE) * cellW;
      return Math.hypot(sx - cx, sy - cy) <= 28;
    });

    if (nearSpot) {
      onNavigateTo(nearSpot.x, nearSpot.y, `${nearSpot.name} (${nearSpot.levelLabel})`);
    } else {
      onNavigateTo(worldX, worldY, 'Zona de Caza');
    }
  };

  const bossesAndElites = monsters
    .filter((m) => m.isBoss || m.isElite)
    .sort((a, b) => Number(Boolean(b.isBoss)) - Number(Boolean(a.isBoss)));

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="pixel-panel-gold flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 px-5 py-3">
          <div>
            <h2 className="flex items-center gap-2 font-pixel text-xl font-bold text-amber-300">
              <Crosshair className="h-5 w-5" />
              Mapa Táctico de {zDef.name} (Mundo 3x)
            </h2>
            <p className="text-xs text-stone-400">
              Haz clic en cualquier spot por nivel, Boss o punto del mapa para caminar automáticamente hasta allí.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-300 whitespace-nowrap shrink-0"
          >
            <X className="h-4 w-4" />
            Cerrar
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-12">
          {/* Interactive Map Canvas */}
          <div className="lg:col-span-8 flex flex-col gap-2">
            <div className="relative overflow-hidden border-2 border-amber-500/40 bg-[#09090d]">
              <canvas
                ref={canvasRef}
                width={mapW}
                height={mapH}
                onClick={handleMapClick}
                className="pixelated w-full h-auto cursor-crosshair block"
              />
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[11px] text-stone-300">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-400" /> Tú
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full border border-dashed border-emerald-400" /> Spot Recomendado
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rotate-45 bg-amber-400" /> Boss
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rotate-45 bg-purple-400" /> Élite
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 bg-red-500" /> Monstruos
              </span>
              <span className="flex items-center gap-1.5 text-green-400 font-semibold">
                <span className="inline-block h-2.5 w-2.5 rounded-full border-2 border-green-400 animate-pulse" /> Mob de Quest
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 bg-sky-400" /> NPCs
              </span>
            </div>
          </div>

          {/* Right Panel: Level Spots + Boss/Elite Radar */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            {/* Hunting Spots by Level */}
            {huntingSpots.length > 0 && (
              <div className="border border-stone-800 bg-[#0d0d13] p-3">
                <h3 className="mb-2.5 flex items-center gap-2 border-b border-stone-800 pb-2 font-pixel text-sm font-bold text-emerald-300">
                  <Compass className="h-4 w-4 text-emerald-400" />
                  Spots de Caza por Nivel ({huntingSpots.length})
                </h3>
                <div className="max-h-[190px] space-y-1.5 overflow-y-auto pr-1">
                  {huntingSpots.map((spot) => {
                    const isRec = playerLevel >= spot.minLevel && playerLevel <= spot.maxLevel;
                    return (
                      <div
                        key={spot.id}
                        className={`flex items-center justify-between gap-2 border p-2 ${
                          isRec
                            ? 'border-emerald-500/60 bg-emerald-500/10'
                            : 'border-stone-800 bg-[#121017]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="inline-block h-2 w-2 shrink-0"
                              style={{ backgroundColor: spot.color }}
                            />
                            <span className="truncate font-pixel text-xs font-bold text-stone-100">
                              {spot.name}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 text-[10px]">
                            <span className="font-mono-tabular font-bold text-amber-300">
                              {spot.levelLabel}
                            </span>
                            {isRec && (
                              <span className="font-bold text-emerald-400">· Ideal para ti</span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onNavigateTo(spot.x, spot.y, `${spot.name} (${spot.levelLabel})`)
                          }
                          className="pixel-btn flex items-center gap-1 px-2 py-1 font-pixel text-[11px] font-bold text-emerald-300 shrink-0"
                        >
                          <Navigation className="h-3 w-3" />
                          Ir
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Boss & Elite Radar */}
            <div className="flex flex-1 flex-col border border-stone-800 bg-[#0d0d13] p-3">
              <h3 className="mb-2.5 flex items-center gap-2 border-b border-stone-800 pb-2 font-pixel text-sm font-bold text-amber-300">
                <Flame className="h-4 w-4 text-rose-400" />
                Radar de Bosses y Élites ({bossesAndElites.length})
              </h3>

              {bossesAndElites.length === 0 ? (
                <p className="py-6 text-center text-xs text-stone-500">
                  No hay Bosses ni Élites detectados en esta zona.
                </p>
              ) : (
                <div className="max-h-[215px] flex-1 space-y-2 overflow-y-auto pr-1">
                  {bossesAndElites.map((mob) => {
                    const isAlive = mob.hp > 0;
                    const rem = !isAlive && mob.respawnAt ? Math.max(0, mob.respawnAt - nowTick) : 0;
                    const totalCd = mob.respawnMs || 25000;
                    const pct = isAlive ? 100 : Math.min(100, Math.max(0, 100 - (rem / totalCd) * 100));

                    return (
                      <div
                        key={mob.uid}
                        className={`border p-2 ${
                          mob.isBoss
                            ? isAlive
                              ? 'border-amber-400/70 bg-amber-500/10'
                              : 'border-stone-800 bg-[#121017]'
                            : isAlive
                            ? 'border-purple-500/50 bg-purple-500/10'
                            : 'border-stone-800 bg-[#121017]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              {isAlive ? (
                                <span
                                  className={`inline-block h-2 w-2 rotate-45 shrink-0 ${
                                    mob.isBoss ? 'bg-amber-400' : 'bg-purple-400'
                                  }`}
                                />
                              ) : (
                                <Skull className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                              )}
                              <span
                                className={`truncate font-pixel text-xs font-bold ${
                                  mob.isBoss ? 'text-amber-300' : 'text-purple-300'
                                }`}
                              >
                                {mob.name}
                              </span>
                            </div>
                            {isAlive ? (
                              <div className="mt-0.5 font-mono-tabular text-[10px] text-emerald-400">
                                VIVO · HP {mob.hp.toLocaleString()}/{mob.maxHp.toLocaleString()}
                              </div>
                            ) : (
                              <div className="mt-0.5 space-y-1">
                                <div className="font-mono-tabular text-[10px] font-bold text-rose-300">
                                  {zDef.isDynamicDungeon
                                    ? 'DERROTADO EN INCURSIÓN'
                                    : `Reaparece en ${formatCountdown(rem)}`}
                                </div>
                                {!zDef.isDynamicDungeon && (
                                  <div className="h-1.5 w-full border border-stone-800 bg-[#09090d]">
                                    <div
                                      className="h-full bg-amber-400"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              onNavigateTo(
                                isAlive ? mob.x : mob.homeX,
                                isAlive ? mob.y : mob.homeY,
                                mob.name,
                                isAlive ? mob.uid : undefined
                              )
                            }
                            className="pixel-btn flex items-center gap-1 px-2 py-1 font-pixel text-[11px] font-bold text-amber-300 shrink-0"
                          >
                            <Navigation className="h-3 w-3" />
                            Ir
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-stone-800 bg-[#0d0d13] px-5 py-2.5">
          <span className="text-xs text-stone-400">Haz clic en el mapa para auto-caminar · [TAB] o [ESC] para cerrar</span>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn flex items-center gap-1.5 px-4 py-1.5 font-pixel text-xs font-bold text-rose-300"
          >
            <X className="h-3.5 w-3.5" />
            Cerrar Mapa
          </button>
        </div>
      </div>
    </div>
  );
}
