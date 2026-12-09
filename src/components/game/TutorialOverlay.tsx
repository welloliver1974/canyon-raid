'use client';

import { useEffect, useRef } from 'react';
import { useGameStore } from '@/store/gameStore';
import { flightBus } from '@/utils/flightBus';
import { strings } from '@/i18n/strings';

/**
 * Tutorial interativo de entrada — 4 passos, so na primeira partida de todas.
 *
 * Por que existe: um novato perdia as 3 vidas nos primeiros 40 s e nunca via o
 * primeiro chefe, que e' o gancho do jogo. O tutorial ensina o essencial sem
 * tirar o controle da mao.
 *
 * Regra de arquitetura: isto NAO roda no useFrame e NAO usa state por frame. Os
 * gatilhos sao lidos por um setInterval de 100 ms — barato e suficiente para
 * detectar "o jogador mexeu".
 */
export function TutorialOverlay() {
  const step = useGameStore((s) => s.tutorialStep);
  const language = useGameStore((s) => s.language);
  const advanceTutorial = useGameStore((s) => s.advanceTutorial);
  const skipTutorial = useGameStore((s) => s.skipTutorial);
  const status = useGameStore((s) => s.status);

  const t = strings[language] as Record<string, string>;
  const baseline = useRef<{ x: number; fuel: number } | null>(null);

  // Cada passo memoriza o estado no momento em que aparece, para detectar mudanca
  // (nao "valor != 0", senao um passo passa sozinho se o jogador ja estava mexendo).
  useEffect(() => {
    if (step <= 0) {
      baseline.current = null;
      return;
    }
    baseline.current = {
      x: flightBus.jetX,
      fuel: flightBus.fuel,
    };
  }, [step]);

  useEffect(() => {
    if (step <= 0 || status !== 'playing') return;

    const id = window.setInterval(() => {
      const base = baseline.current;
      if (!base) return;

      switch (step) {
        case 1: {
          // Mexeu no eixo X (teclado, drag ou joystick) por mais de 0.35 unidade.
          if (Math.abs(flightBus.jetX - base.x) > 0.35) advanceTutorial();
          break;
        }
        case 2: {
          // Disparou: existe bala ativa saindo do jogador.
          const fired = flightBus.bullets.some((b) => b.active && !b.isEnemy);
          if (fired) advanceTutorial();
          break;
        }
        case 3: {
          // Mudou a velocidade alvo (acelerou ou freou).
          if (Math.abs(flightBus.jetSpeed - 5.6) > 0.4) advanceTutorial();
          break;
        }
        case 4: {
          // Abasteceu: o combustivel subiu em relacao ao inicio do passo.
          if (flightBus.fuel > base.fuel + 5) advanceTutorial();
          break;
        }
        default:
          break;
      }
    }, 100);

    return () => window.clearInterval(id);
  }, [step, status, advanceTutorial]);

  if (step <= 0 || status !== 'playing') return null;

  const labels: Record<number, string> = {
    1: t.tutorialMove,
    2: t.tutorialFire,
    3: t.tutorialThrottle,
    4: t.tutorialFuel,
  };

  const icons: Record<number, string> = { 1: '← →', 2: '✶', 3: '↑ ↓', 4: '⛽' };

  return (
    <div className="pointer-events-none absolute inset-x-0 top-[18%] z-30 flex justify-center px-4">
      <div className="pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl border border-amber-400/50 bg-zinc-950/85 px-4 py-3 shadow-[0_16px_48px_rgba(0,0,0,0.8)] backdrop-blur-md">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-sm font-black text-amber-300">
          {icons[step]}
        </div>

        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300/80">
            {step} / 4
          </div>
          <div className="text-sm font-bold leading-snug text-white">
            {labels[step]}
          </div>
        </div>

        <button
          onClick={skipTutorial}
          className="shrink-0 rounded-lg bg-white/10 px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-zinc-300 hover:bg-white/20"
        >
          {t.tutorialSkip}
        </button>
      </div>
    </div>
  );
}
