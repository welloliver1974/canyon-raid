'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Plane,
  ShieldAlert,
  Gamepad2,
  Home,
} from 'lucide-react';
import {
  useGameStore,
  GameMode,
  ControlScheme,
  GraphicsQuality,
  JetSkin,
} from '@/store/gameStore';
import {
  Language,
  strings,
  getBiomeName,
  getAchievementTitle,
  getAchievementDesc,
  getDamageReasonLabel,
} from '@/i18n/strings';
import { flightBus } from '@/utils/flightBus';
import { HangarPanel } from './HangarPanel';
import { flashOpacity } from '@/game/juice';
import { soundEngine } from '@/utils/soundEngine';
import {
  configurePortalRuntime,
  initPortal,
  portalGameplayStart,
  portalGameplayStop,
} from '@/platform/portal';

export const HUD: React.FC = () => {
  const status = useGameStore((s) => s.status);
  const mode = useGameStore((s) => s.mode);
  const controlScheme = useGameStore((s) => s.controlScheme);
  const autoFire = useGameStore((s) => s.autoFire);
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);
  const jetSkin = useGameStore((s) => s.jetSkin);
  const isMuted = useGameStore((s) => s.isMuted);
  const language = useGameStore((s) => s.language);
  const score = useGameStore((s) => s.score);
  const highScores = useGameStore((s) => s.highScores);
  const lives = useGameStore((s) => s.lives);
  const sector = useGameStore((s) => s.sector);
  const biome = useGameStore((s) => s.biome);
  const fuelLowWarning = useGameStore((s) => s.fuelLowWarning);
  const bossHp = useGameStore((s) => s.bossHp);
  const bossMaxHp = useGameStore((s) => s.bossMaxHp);
  const lastDamageReason = useGameStore((s) => s.lastDamageReason);
  const bridgeAlert = useGameStore((s) => s.bridgeAlert);
  const sectorBanner = useGameStore((s) => s.sectorBanner);
  const kills = useGameStore((s) => s.kills);
  const bridgesDestroyed = useGameStore((s) => s.bridgesDestroyed);
  const isNewRecord = useGameStore((s) => s.isNewRecord);
  const recentAchievement = useGameStore((s) => s.recentAchievement);
  const clearDamageReason = useGameStore((s) => s.clearDamageReason);
  const clearSectorBanner = useGameStore((s) => s.clearSectorBanner);
  const clearRecentAchievement = useGameStore((s) => s.clearRecentAchievement);
  const achievements = useGameStore((s) => s.achievements);

  const setMode = useGameStore((s) => s.setMode);
  const setControlScheme = useGameStore((s) => s.setControlScheme);
  const setAutoFire = useGameStore((s) => s.setAutoFire);
  const setGraphicsQuality = useGameStore((s) => s.setGraphicsQuality);
  const setJetSkin = useGameStore((s) => s.setJetSkin);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const setLanguage = useGameStore((s) => s.setLanguage);
  const startGame = useGameStore((s) => s.startGame);
  const returnToMenu = useGameStore((s) => s.returnToMenu);
  const togglePause = useGameStore((s) => s.togglePause);
  const resumeFromReady = useGameStore((s) => s.resumeFromReady);

  const [showAchievements, setShowAchievements] = useState(false);
  const fuelBarRef = useRef<HTMLDivElement>(null);
  const spreadPillRef = useRef<HTMLDivElement>(null);
  const shieldPillRef = useRef<HTMLDivElement>(null);
  const comboPillRef = useRef<HTMLDivElement>(null);
  // Toast de "quase!": mostrado/escondido direto no DOM, sem state por frame.
  const nearMissRef = useRef<HTMLDivElement>(null);
  const checkDailyBonus = useGameStore((s) => s.checkDailyBonus);
  const dailyBonusMessage = useGameStore((s) => s.dailyBonusMessage);
  const clearDailyBonusMessage = useGameStore((s) => s.clearDailyBonusMessage);
  const nearMissUntil = useRef(0);
  const flashRef = useRef<HTMLDivElement>(null);
  const fuelArrowRef = useRef<HTMLDivElement>(null);
  const fuelArrowLabelRef = useRef<HTMLSpanElement>(null);
  const floaterLayerRef = useRef<HTMLDivElement>(null);
  const floaterNodesRef = useRef<Map<number, { el: HTMLDivElement; until: number }>>(new Map());

  useEffect(() => {
    soundEngine.setMuted(isMuted);
  }, [isMuted]);

  useEffect(() => {
    if (!lastDamageReason) return;
    const timer = window.setTimeout(() => clearDamageReason(), 2200);
    return () => window.clearTimeout(timer);
  }, [lastDamageReason, clearDamageReason]);

  useEffect(() => {
    if (!sectorBanner) return;
    const timer = window.setTimeout(() => clearSectorBanner(), 2600);
    return () => window.clearTimeout(timer);
  }, [sectorBanner, clearSectorBanner]);

  useEffect(() => {
    if (!recentAchievement) return;
    const timer = window.setTimeout(() => clearRecentAchievement(), 3200);
    return () => window.clearTimeout(timer);
  }, [recentAchievement, clearRecentAchievement]);

  // Portal: init + gameplayStart/Stop seguem o estado real do jogo, não o menu.
  useEffect(() => {
    configurePortalRuntime({
      setGameMuted: (m) => soundEngine.setMuted(m || useGameStore.getState().isMuted),
      pauseGame: () => {
        if (useGameStore.getState().status === 'playing') useGameStore.getState().togglePause();
      },
      resumeGame: () => {
        if (useGameStore.getState().status === 'paused') useGameStore.getState().togglePause();
      },
    });
    void initPortal();
    // Pausa/mute vindos do portal (GameDistribution dispara eventos próprios).
    const onPause = () => {
      configurePortalRuntime({});
      if (useGameStore.getState().status === 'playing') useGameStore.getState().togglePause();
    };
    const onStart = () => {
      if (useGameStore.getState().status === 'paused') useGameStore.getState().togglePause();
    };
    window.addEventListener('canyon-sdk-pause', onPause);
    window.addEventListener('canyon-sdk-start', onStart);
    return () => {
      window.removeEventListener('canyon-sdk-pause', onPause);
      window.removeEventListener('canyon-sdk-start', onStart);
    };
  }, []);

  // gameplayStart só quando o jogador está de fato jogando.
  useEffect(() => {
    if (status === 'playing') portalGameplayStart();
    else portalGameplayStop();
  }, [status]);

  const handleStart = () => {
    soundEngine.unlock();
    startGame();
  };
  const handleResume = () => {
    soundEngine.unlock();
    togglePause();
  };

  // Uma vez ao montar: se o dia virou, credita o bonus diario e mostra a mensagem.
  useEffect(() => {
    checkDailyBonus();
  }, [checkDailyBonus]);

  // A mensagem some sozinha em 6 s.
  useEffect(() => {
    if (!dailyBonusMessage) return;
    const id = window.setTimeout(clearDailyBonusMessage, 6000);
    return () => window.clearTimeout(id);
  }, [dailyBonusMessage, clearDailyBonusMessage]);

  const handleLaunchFromReady = () => {
    soundEngine.unlock();
    resumeFromReady();
  };

  // Atualiza barra de FUEL e badges 60Hz direto no DOM sem causar re-render do React
  useEffect(() => {
    let raf = 0;
    const syncHud60Hz = () => {
      if (fuelBarRef.current) {
        // `fuel` agora vai de 0 ate `fuelCapacity` (com upgrade de tanque passa de
        // 100). A barra e' percentual, entao normaliza pela capacidade, senao
        // transborda o container.
        const pct = (flightBus.fuel / Math.max(1, flightBus.fuelCapacity)) * 100;
        fuelBarRef.current.style.width = `${Math.min(100, Math.max(0, pct))}%`;
      }
      if (spreadPillRef.current) {
        if (flightBus.spreadTimer > 0) {
          spreadPillRef.current.style.display = 'inline-flex';
          spreadPillRef.current.textContent = `⚡ SPREAD ${Math.ceil(flightBus.spreadTimer)}s`;
        } else {
          spreadPillRef.current.style.display = 'none';
        }
      }
      if (shieldPillRef.current) {
        if (flightBus.shieldTimer > 0) {
          shieldPillRef.current.style.display = 'inline-flex';
          shieldPillRef.current.textContent = `🛡 SHIELD ${Math.ceil(flightBus.shieldTimer)}s`;
        } else {
          shieldPillRef.current.style.display = 'none';
        }
      }
      if (comboPillRef.current) {
        if (flightBus.comboMult > 1 && flightBus.comboTimer > 0) {
          comboPillRef.current.style.display = 'inline-flex';
          comboPillRef.current.textContent = `🔥 COMBO x${flightBus.comboMult}`;
        } else {
          comboPillRef.current.style.display = 'none';
        }
      }
      // Fila de "quase!": o voo enfileira, o HUD consome e mostra por 0.8 s.
      if (flightBus.nearMissQueue.length > 0) {
        const kind = flightBus.nearMissQueue.shift()!;
        nearMissUntil.current = performance.now() + 800;
        if (nearMissRef.current) {
          nearMissRef.current.textContent = kind === 'bank' ? '+10 QUASE!' : '+10 QUASE!';
        }
      }
      if (nearMissRef.current) {
        const restante = nearMissUntil.current - performance.now();
        nearMissRef.current.style.opacity = restante > 0 ? '1' : '0';
        nearMissRef.current.style.transform =
          restante > 0 ? 'translateY(0)' : 'translateY(-6px)';
      }

      // Flash de tela ao destruir ponte/chefe: decai em ~0.25 s.
      if (flashRef.current) {
        if (flightBus.screenFlash > 0) {
          flashRef.current.style.opacity = String(flashOpacity(flightBus.screenFlash));
        } else if (flashRef.current.style.opacity !== '0') {
          flashRef.current.style.opacity = '0';
        }
      }

      // Seta para o FUEL mais proximo quando ele esta fora da tela.
      if (fuelArrowRef.current) {
        const f = flightBus.fuelOffscreen;
        if (f) {
          fuelArrowRef.current.classList.remove('hidden');
          fuelArrowRef.current.classList.add('flex');
          fuelArrowRef.current.style.left = `${f.x * 100}%`;
          fuelArrowRef.current.style.top = `${f.y * 100}%`;
          if (fuelArrowLabelRef.current) fuelArrowLabelRef.current.textContent = `${f.dist}m`;
        } else {
          fuelArrowRef.current.classList.add('hidden');
          fuelArrowRef.current.classList.remove('flex');
        }
      }

      // Números flutuantes de pontos: cada um vive 0.8 s subindo e sumindo.
      // Criados e removidos no DOM direto — React não acompanha isso por frame.
      if (floaterLayerRef.current) {
        const layer = floaterLayerRef.current;
        const agora = performance.now();
        while (flightBus.floaters.length > 0) {
          const f = flightBus.floaters.shift()!;
          const el = document.createElement('div');
          el.textContent = f.text;
          el.className =
            'absolute -translate-x-1/2 whitespace-nowrap font-black drop-shadow-[0_2px_0_rgba(0,0,0,0.85)] ' +
            (f.kind === 'combo'
              ? 'text-[22px] text-amber-300'
              : f.kind === 'bonus'
                ? 'text-[16px] text-emerald-300'
                : 'text-[18px] text-white');
          el.style.left = `${f.sx * 100}%`;
          el.style.top = `${f.sy * 100}%`;
          el.style.opacity = '1';
          layer.appendChild(el);
          floaterNodesRef.current.set(f.id, { el, until: agora + 800 });
        }
        floaterNodesRef.current.forEach((node, id) => {
          const restante = node.until - agora;
          if (restante <= 0) {
            node.el.remove();
            floaterNodesRef.current.delete(id);
            return;
          }
          const p = 1 - restante / 800;
          node.el.style.transform = `translate(-50%, ${-p * 26}px)`;
          node.el.style.opacity = String(Math.max(0, 1 - p * p));
        });
      }

      raf = requestAnimationFrame(syncHud60Hz);
    };
    raf = requestAnimationFrame(syncHud60Hz);
    return () => cancelAnimationFrame(raf);
  }, []);

  const t = strings[language];
  const biomeName = getBiomeName(biome, language);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:p-5">
      {/* Barra Superior Compacta (Celular Retrato + Tablet + Widescreen) */}
      <div className="flex flex-col gap-1.5 sm:gap-2">
        <div
          className={`flex items-center gap-2 ${
            status === 'menu' ? 'justify-end' : 'justify-between'
          }`}
        >
          {status !== 'menu' && (
            <div className="min-w-0 rounded-xl border border-emerald-500/30 bg-black/60 px-2.5 py-1 backdrop-blur-md sm:px-3 sm:py-1.5">
              <div className="text-base font-black leading-tight tracking-wider text-amber-400 sm:text-xl">
                {score.toLocaleString('en-US')}
              </div>
              <div className="truncate text-[9px] font-bold uppercase tracking-wider text-emerald-300 sm:text-[10px] sm:tracking-widest">
                {t.sectorWord} {sector} • {biomeName}
              </div>
            </div>
          )}

          <div className="shrink-0 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-black/60 px-2.5 py-1 backdrop-blur-md sm:px-3 sm:py-1.5">
            {status !== 'menu' && (
              <div className="flex items-center gap-1 text-amber-300">
                <Plane className="h-4 w-4" />
                <span className="text-base font-black text-white">x{lives}</span>
              </div>
            )}

            <div
              className={`pointer-events-auto flex items-center gap-1 ${
                status !== 'menu' ? 'border-l border-white/15 pl-2' : ''
              }`}
            >
              <button
                onClick={toggleMute}
                className="rounded-lg bg-white/10 p-1.5 text-white hover:bg-white/20"
                aria-label={t.soundLabel}
              >
                {isMuted ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              {(status === 'playing' || status === 'paused') && (
                <button
                  onClick={togglePause}
                  className="rounded-lg bg-white/10 p-1.5 text-white hover:bg-white/20"
                  aria-label={t.pauseLabel}
                >
                  {status === 'paused' ? (
                    <Play className="h-4 w-4" />
                  ) : (
                    <Pause className="h-4 w-4" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Medidor de Combustível (FUEL) */}
        {status !== 'menu' && (
          <div className="mx-auto w-full max-w-[260px] rounded-xl border border-amber-500/40 bg-black/65 px-2.5 py-1 backdrop-blur-md sm:max-w-sm sm:px-3 sm:py-1.5">
            <div className="mb-1 flex items-center justify-between text-[10px] font-black tracking-widest">
              <span className="text-zinc-400">E</span>
              <span
                className={
                  fuelLowWarning ? 'animate-pulse text-rose-500' : 'text-amber-400'
                }
              >
                {fuelLowWarning ? '⚠ LOW FUEL' : 'FUEL'}
              </span>
              <span className="text-zinc-400">F</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                ref={fuelBarRef}
                className={`h-full transition-colors ${
                  fuelLowWarning
                    ? 'bg-rose-500'
                    : 'bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400'
                }`}
                style={{ width: '100%' }}
              />
            </div>
          </div>
        )}

        {/* Indicadores ativos de Power-up e Combo (atualizados a 60Hz via DOM) */}
        {status === 'playing' && (
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <div
              ref={spreadPillRef}
              style={{ display: 'none' }}
              className="items-center rounded-full border border-amber-400/60 bg-amber-950/85 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-300"
            />
            <div
              ref={shieldPillRef}
              style={{ display: 'none' }}
              className="items-center rounded-full border border-sky-400/60 bg-sky-950/85 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-sky-300"
            />
            <div
              ref={comboPillRef}
              style={{ display: 'none' }}
              className="items-center rounded-full border border-orange-400/70 bg-orange-950/85 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-orange-300"
            />
          </div>
        )}

        {/* Toast de "quase!" — puramente visual, alimentado pela fila do flightBus */}
        {status === 'playing' && (
          <div
            ref={nearMissRef}
            style={{ opacity: 0 }}
            className="pointer-events-none mx-auto mt-1 w-fit rounded-full border border-yellow-300/80 bg-yellow-500/25 px-3 py-0.5 text-[11px] font-black tracking-wider text-yellow-200 transition-all duration-150"
          />
        )}

        {/* Prioridade única de alerta abaixo do FUEL (sem empilhar banners sobre o rio) */}
        {status === 'playing' && bossMaxHp > 0 && bossHp > 0 ? (
          <div className="mx-auto w-full max-w-xs rounded-lg border border-rose-500/50 bg-black/75 px-3 py-1 text-center">
            <div className="mb-0.5 flex items-center justify-center gap-1 text-[10px] font-black uppercase text-rose-400">
              <ShieldAlert className="h-3 w-3" /> {t.battleship} ({bossHp}/{bossMaxHp})
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full bg-rose-500"
                style={{ width: `${(bossHp / bossMaxHp) * 100}%` }}
              />
            </div>
          </div>
        ) : status === 'playing' && bridgeAlert ? (
          <div className="mx-auto animate-pulse rounded-lg border border-amber-400/60 bg-amber-950/85 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-amber-300">
            {t.bridgeAheadBanner}
          </div>
        ) : status === 'playing' && sectorBanner ? (
          <div className="mx-auto rounded-xl border border-emerald-400/50 bg-emerald-950/85 px-4 py-1.5 text-center text-xs font-black uppercase tracking-widest text-emerald-200 shadow-lg">
            ✈ {sectorBanner}
          </div>
        ) : null}

        {recentAchievement && (
          <div className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-amber-400/70 bg-zinc-950/90 px-3.5 py-1 text-[11px] font-black text-amber-300 shadow-lg">
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            {t.achievementPrefix} {getAchievementTitle(recentAchievement.id, language)}
          </div>
        )}
      </div>

      {/* Flash de tela: só um overlay CSS, sem passe de post-processing */}
      <div
        ref={flashRef}
        style={{ opacity: 0 }}
        className="pointer-events-none fixed inset-0 z-40 bg-white transition-none"
      />

      {/* Números flutuantes de pontos (projetados pelo 3D, desenhados aqui) */}
      <div
        ref={floaterLayerRef}
        className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
      />

      {/* Seta para o FUEL mais próximo fora da tela */}
      <div
        ref={fuelArrowRef}
        className="pointer-events-none fixed z-30 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full border border-emerald-400/70 bg-emerald-950/85 px-2 py-1 text-[10px] font-black uppercase tracking-wider text-emerald-300 shadow-lg"
      >
        <span aria-hidden>⛽</span>
        <span ref={fuelArrowLabelRef} />
      </div>

      {/* Área central livre abaixo da barra de FUEL (zero sobreposições) */}
      <div className="flex flex-1 items-center justify-center pt-3">
        {/* Tela de Espera Pós-Morte Clássica (único card central acima do caça parado) */}
        {status === 'ready' && (
          <div
            onClick={handleLaunchFromReady}
            onTouchStart={handleLaunchFromReady}
            className="pointer-events-auto flex h-full w-full cursor-pointer items-center justify-center pb-24"
          >
            <div className="mx-4 max-w-sm rounded-2xl border border-amber-400/50 bg-zinc-950/85 px-6 py-4 text-center shadow-2xl backdrop-blur-md">
              {lastDamageReason && (
                <div className="mb-1.5 text-xs font-black uppercase tracking-wider text-rose-400">
                  {t.crashPrefix} {getDamageReasonLabel(lastDamageReason, language)}
                </div>
              )}

              <div className="flex items-center justify-center gap-2">
                {Array.from({ length: lives }, (_, idx) => (
                  <Plane key={idx} className="h-5 w-5 text-amber-400" />
                ))}
                <span
                  className={`text-lg font-black uppercase tracking-wider ${
                    lives === 1 ? 'text-rose-400' : 'text-white'
                  }`}
                >
                  {lives === 1 ? t.lastLife : `${lives} ${t.livesLeftSuffix}`}
                </span>
              </div>

              <div className="mt-3 animate-pulse rounded-full border border-emerald-400/45 bg-emerald-500/15 px-4 py-1.5 text-[11px] font-black uppercase tracking-wider text-emerald-300">
                {t.pressToLaunch}
              </div>
            </div>
          </div>
        )}

        {/* Menu Principal / Pausa / Game Over */}
        {(status === 'menu' || status === 'paused' || status === 'gameover') && (
          <div
            className={`pointer-events-auto w-full max-w-md overflow-y-auto rounded-3xl border border-emerald-400/35 bg-zinc-950/80 p-4 text-center shadow-[0_20px_60px_rgba(0,0,0,0.75)] backdrop-blur-xl sm:p-6 ${
              status === 'menu'
                ? 'max-h-[calc(100dvh-96px)]'
                : 'max-h-[calc(100dvh-156px)]'
            }`}
          >
          {status === 'menu' && (
            <>
              <div className="mx-auto mb-2 inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-1 text-[10px] font-black uppercase tracking-[0.2em] text-amber-300">
                <Plane className="h-3.5 w-3.5" /> {t.operationTag}
              </div>
              <h1 className="mb-1 bg-gradient-to-r from-amber-300 via-yellow-200 to-orange-400 bg-clip-text text-2xl font-black tracking-wider text-transparent sm:text-3xl">
                CANYON STRIKE 2.5D
              </h1>
              <p className="mb-4 text-xs text-zinc-300/80">
                {t.menuSubtitle}
              </p>

              {/* Seletor de Modo */}
              <div className="mb-3 text-left">
                <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  {t.missionMode}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['campaign', 'storm', 'infinite'] as GameMode[]).map((m) => (
                    <button
                      key={m}
                      onClick={() => setMode(m)}
                      className={`rounded-lg py-2 text-xs font-bold uppercase ${
                        mode === m
                          ? 'bg-amber-500 text-zinc-950'
                          : 'bg-white/10 text-zinc-300 hover:bg-white/15'
                      }`}
                    >
                      {m === 'campaign'
                        ? t.modeCampaign
                        : m === 'storm'
                        ? t.modeStorm
                        : t.modeEndless}
                    </button>
                  ))}
                </div>
                <div className="mt-1 text-[10px] text-zinc-400">
                  {mode === 'campaign'
                    ? t.modeDescCampaign
                    : mode === 'storm'
                    ? t.modeDescStorm
                    : t.modeDescEndless}
                </div>
              </div>

              {/* Pintura do Caça */}
              <div className="mb-3 text-left">
                <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  {t.jetPaint}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['tactical', 'crimson', 'stealth'] as JetSkin[]).map((sk) => (
                    <button
                      key={sk}
                      onClick={() => setJetSkin(sk)}
                      className={`rounded-lg py-2 text-xs font-bold uppercase ${
                        jetSkin === sk
                          ? 'bg-emerald-500 text-zinc-950'
                          : 'bg-white/10 text-zinc-300 hover:bg-white/15'
                      }`}
                    >
                      {sk === 'tactical'
                        ? t.skinTactical
                        : sk === 'crimson'
                        ? t.skinCrimson
                        : t.skinStealth}
                    </button>
                  ))}
                </div>
              </div>

              {dailyBonusMessage && (
                <div className="mb-2 rounded-lg border border-amber-400/60 bg-amber-500/15 px-3 py-1.5 text-center text-[11px] font-black uppercase tracking-wider text-amber-300">
                  {dailyBonusMessage}
                </div>
              )}

              <HangarPanel />

              {/* Controle Mobile & Qualidade */}
              <div className="mb-3 grid grid-cols-2 gap-2 text-left">
                <div>
                  <div className="mb-1 text-[10px] font-bold uppercase text-zinc-400">
                    {t.touchControl}
                  </div>
                  <select
                    value={controlScheme}
                    onChange={(e) =>
                      setControlScheme(e.target.value as ControlScheme)
                    }
                    className="w-full rounded-lg border border-white/15 bg-zinc-900 px-2.5 py-2 text-xs font-semibold text-white"
                  >
                    <option value="drag">{t.directDrag}</option>
                    <option value="joystick">{t.virtualJoystick}</option>
                    <option value="dpad">{t.classicDpad}</option>
                  </select>
                </div>
                <div>
                  <div className="mb-1 text-[10px] font-bold uppercase text-zinc-400">
                    {t.graphics}
                  </div>
                  <select
                    value={graphicsQuality}
                    onChange={(e) =>
                      setGraphicsQuality(e.target.value as GraphicsQuality)
                    }
                    className="w-full rounded-lg border border-white/15 bg-zinc-900 px-2.5 py-2 text-xs font-semibold text-white"
                  >
                    <option value="high">{t.highHd}</option>
                    <option value="low">{t.lightPerf}</option>
                  </select>
                </div>
              </div>

              {/* Seletor de Idioma */}
              <div className="mb-4 flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-left">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  {t.languageLabel}
                </span>
                <div className="flex gap-1">
                  {(['en', 'pt'] as Language[]).map((lang) => (
                    <button
                      key={lang}
                      onClick={() => setLanguage(lang)}
                      className={`rounded px-2.5 py-0.5 text-[11px] font-black uppercase ${
                        language === lang
                          ? 'bg-amber-500 text-zinc-950'
                          : 'bg-white/10 text-zinc-300 hover:bg-white/15'
                      }`}
                    >
                      {lang.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={handleStart}
                className="mb-3 w-full rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-600 py-3.5 text-base font-black uppercase tracking-wider text-zinc-950 shadow-[0_8px_24px_rgba(245,158,11,0.35)] transition hover:brightness-110 active:scale-[0.99]"
              >
                {t.launchMission}
              </button>

              <button
                onClick={() => setShowAchievements(!showAchievements)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 py-2 text-xs font-bold text-amber-300 hover:bg-white/15"
              >
                <Trophy className="h-3.5 w-3.5" />
                {t.achievements} ({achievements.filter((a) => a.unlocked).length}/
                {achievements.length}) & Top 5
              </button>

              <div className="mt-2.5 text-[11px] text-zinc-500 [@media(max-height:520px)]:hidden">
                {t.keyboardHint}
              </div>

              {showAchievements && (
                <div className="mt-3 space-y-2 rounded-xl bg-black/60 p-3 text-left text-xs">
                  <div className="font-bold text-amber-400">{t.achievements}</div>
                  {achievements.map((a) => (
                    <div
                      key={a.id}
                      className={`rounded p-1.5 ${
                        a.unlocked
                          ? 'bg-emerald-500/20 text-emerald-200'
                          : 'text-zinc-500'
                      }`}
                    >
                      <span className="font-bold">
                        {getAchievementTitle(a.id, language)}:
                      </span>{' '}
                      {getAchievementDesc(a.id, language)}
                    </div>
                  ))}
                  <div className="pt-1 font-bold text-amber-400">
                    {t.localTop5} {highScores.join(' • ')}
                  </div>
                </div>
              )}
            </>
          )}

          {status === 'paused' && (
            <>
              <h2 className="mb-3 text-2xl font-black text-amber-400">{t.paused}</h2>
              <div className="mb-4 space-y-2 text-left text-xs">
                <label className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-zinc-200">
                  <span className="flex items-center gap-2 font-semibold">
                    <Gamepad2 className="h-4 w-4 text-amber-400" /> {t.autoFire}
                  </span>
                  <input
                    type="checkbox"
                    checked={autoFire}
                    onChange={(e) => setAutoFire(e.target.checked)}
                    className="h-4 w-4 accent-amber-500"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() =>
                      setControlScheme(
                        controlScheme === 'drag'
                          ? 'joystick'
                          : controlScheme === 'joystick'
                          ? 'dpad'
                          : 'drag',
                      )
                    }
                    className="rounded-lg bg-white/10 px-2.5 py-2 font-semibold text-zinc-200 hover:bg-white/15"
                  >
                    {t.controlShortLabel}{' '}
                    {controlScheme === 'drag'
                      ? t.dragShort
                      : controlScheme === 'joystick'
                      ? t.joystickShort
                      : t.dpadShort}
                  </button>
                  <button
                    onClick={() =>
                      setGraphicsQuality(graphicsQuality === 'high' ? 'low' : 'high')
                    }
                    className="rounded-lg bg-white/10 px-2.5 py-2 font-semibold text-zinc-200 hover:bg-white/15"
                  >
                    {t.graphicsShortLabel}{' '}
                    {graphicsQuality === 'high' ? t.highShort : t.lightShort}
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-1.5 text-zinc-200">
                  <span className="font-semibold">{t.languageLabel}</span>
                  <div className="flex gap-1">
                    {(['en', 'pt'] as Language[]).map((lang) => (
                      <button
                        key={lang}
                        onClick={() => setLanguage(lang)}
                        className={`rounded px-2.5 py-0.5 text-[11px] font-black uppercase ${
                          language === lang
                            ? 'bg-amber-500 text-zinc-950'
                            : 'bg-white/10 text-zinc-300 hover:bg-white/15'
                        }`}
                      >
                        {lang.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleResume}
                  className="flex-1 rounded-xl bg-amber-500 py-3 font-black text-zinc-950"
                >
                  {t.resume}
                </button>
                <button
                  onClick={handleStart}
                  className="flex items-center justify-center gap-1 rounded-xl bg-white/10 px-4 py-3 font-bold text-white hover:bg-white/15"
                >
                  <RotateCcw className="h-4 w-4" /> {t.restart}
                </button>
              </div>
              <button
                onClick={returnToMenu}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-white/5 py-2.5 text-xs font-bold uppercase tracking-wider text-zinc-300 hover:bg-white/10"
              >
                <Home className="h-3.5 w-3.5" /> {t.mainMenu}
              </button>
            </>
          )}

          {status === 'gameover' && (
            <>
              {isNewRecord && (
                <div className="mx-auto mb-2 inline-flex items-center gap-1 rounded-full border border-amber-400/60 bg-amber-500/20 px-3 py-0.5 text-[10px] font-black uppercase tracking-widest text-amber-300">
                  {t.newRecord}
                </div>
              )}
              <h2 className="mb-1 text-3xl font-black text-rose-500">
                {t.jetDown}
              </h2>
              <p className="mb-3 text-xs text-zinc-400">
                {t.sectorWord} {sector} ({biomeName})
                {lastDamageReason
                  ? ` • ${getDamageReasonLabel(lastDamageReason, language)}`
                  : ''}
              </p>
              <div className="mb-4 grid grid-cols-2 gap-2.5 rounded-xl bg-white/5 p-3">
                <div>
                  <div className="text-[10px] text-zinc-400">{t.scoreLabel}</div>
                  <div className="text-xl font-black text-amber-400">
                    {score.toLocaleString('en-US')}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400">{t.bestLabel}</div>
                  <div className="text-xl font-black text-emerald-400">
                    {highScores[0].toLocaleString('en-US')}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400">{t.killsLabel}</div>
                  <div className="text-base font-black text-white">{kills}</div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400">{t.bridgesLabel}</div>
                  <div className="text-base font-black text-white">
                    {bridgesDestroyed}
                  </div>
                </div>
              </div>
              <button
                onClick={handleStart}
                className="w-full rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-600 py-3.5 text-base font-black uppercase tracking-wider text-zinc-950 shadow-[0_8px_24px_rgba(245,158,11,0.35)]"
              >
                {t.flyAgain}
              </button>
              <button
                onClick={returnToMenu}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2.5 text-xs font-bold uppercase tracking-wider text-zinc-200 hover:bg-white/15"
              >
                <Home className="h-3.5 w-3.5" /> {t.mainMenu}
              </button>
            </>
          )}
          </div>
        )}
      </div>
    </div>
  );
};
