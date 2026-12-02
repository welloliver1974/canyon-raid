'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, ArrowLeft, ArrowRight, ArrowUp, ArrowDown } from 'lucide-react';
import { useGameStore } from '@/store/gameStore';
import { flightBus } from '@/utils/flightBus';
import { strings } from '@/i18n/strings';
import { getViewportProfile } from './riverGen';

export const MobileControls: React.FC = () => {
  const status = useGameStore((s) => s.status);
  const controlScheme = useGameStore((s) => s.controlScheme);
  const autoFire = useGameStore((s) => s.autoFire);
  const language = useGameStore((s) => s.language);
  const t = strings[language];

  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const touchStartY = useRef<number | null>(null);
  const stickRef = useRef<HTMLDivElement>(null);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const checkTouch = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      const touchPts = (navigator.maxTouchPoints ?? 0) > 0;
      setIsTouchDevice(coarse || touchPts);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  if (status !== 'playing' || !isTouchDevice) return null;

  // 1. Modo Arrasto Direto (Retrato com uma mão — celular & tablet)
  if (controlScheme === 'drag') {
    return (
      <div
        className="fixed inset-x-0 bottom-0 top-28 z-10 flex items-end justify-end p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pr-[max(1.25rem,env(safe-area-inset-right))]"
        onTouchStart={(e) => {
          const touch = e.touches[0];
          touchStartY.current = touch.clientY;
          const normX = (touch.clientX / window.innerWidth) * 2 - 1;
          const spanX = getViewportProfile(flightBus.viewportAspect).dragSpanX;
          flightBus.dragTargetX = normX * spanX;
        }}
        onTouchMove={(e) => {
          const touch = e.touches[0];
          const normX = (touch.clientX / window.innerWidth) * 2 - 1;
          const spanX = getViewportProfile(flightBus.viewportAspect).dragSpanX;
          flightBus.dragTargetX = normX * spanX;
          if (touchStartY.current !== null) {
            const rawDy = (touchStartY.current - touch.clientY) / 140;
            const deadzone = 0.22;
            if (Math.abs(rawDy) < deadzone) {
              flightBus.dragThrottle = 0;
            } else {
              const sign = Math.sign(rawDy);
              const norm = (Math.abs(rawDy) - deadzone) / (1 - deadzone);
              flightBus.dragThrottle = sign * Math.min(1, norm);
            }
          }
        }}
        onTouchEnd={() => {
          flightBus.dragTargetX = null;
          flightBus.dragThrottle = 0;
          touchStartY.current = null;
        }}
      >
        {!autoFire && (
          <button
            onTouchStart={(e) => {
              e.stopPropagation();
              flightBus.firing = true;
            }}
            onTouchEnd={(e) => {
              e.stopPropagation();
              flightBus.firing = false;
            }}
            className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-400 bg-amber-500/45 text-white shadow-lg active:bg-amber-500 sm:h-20 sm:w-20"
            aria-label={t.ariaFire}
          >
            <Crosshair className="h-8 w-8" />
          </button>
        )}
      </div>
    );
  }

  // 2. Modo Joystick Virtual Analógico
  if (controlScheme === 'joystick') {
    const updateStick = (clientX: number, clientY: number) => {
      const el = stickRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.42;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      setKnobPos({ x: dx, y: dy });
      const nx = dx / maxR;
      const ny = -dy / maxR;
      flightBus.inputX = Math.abs(nx) < 0.14 ? 0 : nx;
      flightBus.inputThrottle = Math.abs(ny) < 0.2 ? 0 : ny;
    };

    const resetStick = () => {
      setKnobPos({ x: 0, y: 0 });
      flightBus.inputX = 0;
      flightBus.inputThrottle = 0;
    };

    return (
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6">
        <div
          ref={stickRef}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            updateStick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (e.buttons > 0 || e.pressure > 0) {
              updateStick(e.clientX, e.clientY);
            }
          }}
          onPointerUp={resetStick}
          onPointerCancel={resetStick}
          className="pointer-events-auto relative flex h-28 w-28 touch-none items-center justify-center rounded-full border-2 border-white/25 bg-black/45 backdrop-blur-sm sm:h-32 sm:w-32"
        >
          <div
            className="h-11 w-11 rounded-full border border-amber-300 bg-amber-400/75 shadow-lg sm:h-12 sm:w-12"
            style={{
              transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
            }}
          />
        </div>

        <button
          onTouchStart={() => (flightBus.firing = true)}
          onTouchEnd={() => (flightBus.firing = false)}
          className="pointer-events-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-400 bg-amber-500/45 text-white shadow-lg active:bg-amber-500 sm:h-20 sm:w-20"
          aria-label={t.ariaFire}
        >
          <Crosshair className="h-8 w-8" />
        </button>
      </div>
    );
  }

  // 3. Modo D-Pad Clássico 4-vias
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6">
      <div className="pointer-events-auto grid grid-cols-3 gap-1.5">
        <div />
        <button
          onTouchStart={() => (flightBus.inputThrottle = 1)}
          onTouchEnd={() => (flightBus.inputThrottle = 0)}
          className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/25 bg-black/55 text-white active:bg-amber-500/60"
          aria-label={t.ariaAccelerate}
        >
          <ArrowUp className="h-6 w-6" />
        </button>
        <div />
        <button
          onTouchStart={() => (flightBus.inputX = -1)}
          onTouchEnd={() => (flightBus.inputX = 0)}
          className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/25 bg-black/55 text-white active:bg-amber-500/60"
          aria-label={t.ariaLeft}
        >
          <ArrowLeft className="h-6 w-6" />
        </button>
        <button
          onTouchStart={() => (flightBus.inputThrottle = -1)}
          onTouchEnd={() => (flightBus.inputThrottle = 0)}
          className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/25 bg-black/55 text-white active:bg-amber-500/60"
          aria-label={t.ariaBrake}
        >
          <ArrowDown className="h-6 w-6" />
        </button>
        <button
          onTouchStart={() => (flightBus.inputX = 1)}
          onTouchEnd={() => (flightBus.inputX = 0)}
          className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/25 bg-black/55 text-white active:bg-amber-500/60"
          aria-label={t.ariaRight}
        >
          <ArrowRight className="h-6 w-6" />
        </button>
      </div>

      <button
        onTouchStart={() => (flightBus.firing = true)}
        onTouchEnd={() => (flightBus.firing = false)}
        className="pointer-events-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-400 bg-amber-500/45 text-white shadow-lg active:bg-amber-500 sm:h-20 sm:w-20"
        aria-label={t.ariaFire}
      >
        <Crosshair className="h-8 w-8" />
      </button>
    </div>
  );
};
