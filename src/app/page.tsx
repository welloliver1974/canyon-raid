'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { Plane } from 'lucide-react';
import { useGameStore } from '@/store/gameStore';
import { strings } from '@/i18n/strings';
import { HUD } from '@/components/game/HUD';
import { TutorialOverlay } from '@/components/game/TutorialOverlay';
import { MobileControls } from '@/components/game/MobileControls';

const GameCanvas = dynamic(
  () => import('@/components/game/GameCanvas').then((m) => m.GameCanvas),
  { ssr: false },
);

export default function CanyonStrikePage() {
  const sceneReady = useGameStore((s) => s.sceneReady);
  const loadProgress = useGameStore((s) => s.loadProgress);
  const language = useGameStore((s) => s.language);
  const t = strings[language];
  const [overlayHidden, setOverlayHidden] = useState(false);

  useEffect(() => {
    if (!sceneReady) return;
    const t = window.setTimeout(() => setOverlayHidden(true), 380);
    return () => window.clearTimeout(t);
  }, [sceneReady]);

  const pct = sceneReady ? 100 : Math.min(99, Math.max(8, loadProgress));

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#041210]">
      {/* Tela de Carregamento presente desde o ms 0 até o cenário 2.5D estar 100% pronto */}
      {!overlayHidden && (
        <div
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-b from-[#041210] via-[#071f1b] to-[#040d0c] px-6 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] transition-opacity duration-300 ${
            sceneReady ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
        >
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-500/15 shadow-[0_0_32px_rgba(245,158,11,0.25)]">
            <Plane className="h-8 w-8 animate-pulse text-amber-400" />
          </div>

          <h1 className="text-center text-2xl font-black tracking-[0.22em] text-amber-400 sm:text-4xl">
            CANYON STRIKE 2.5D
          </h1>
          <p className="mt-1.5 text-xs font-semibold uppercase tracking-[0.25em] text-emerald-300/80">
            {t.loadingSubtitle}
          </p>

          <div className="mt-7 w-full max-w-xs">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold tracking-widest text-zinc-300">
              <span>{t.loadingLabel}</span>
              <span className="font-mono text-amber-300">{pct}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full border border-emerald-500/30 bg-zinc-900">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-orange-500 transition-all duration-200"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* HUD e Controles só entram em cena junto com o cenário já renderizado */}
      {sceneReady && (
        <>
          <HUD />
          <TutorialOverlay />
          <MobileControls />
        </>
      )}

      <GameCanvas />
    </main>
  );
}
