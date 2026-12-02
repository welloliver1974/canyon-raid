'use client';

import React, { Suspense, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useProgress } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import * as THREE from 'three';
import { useGameStore } from '@/store/gameStore';
import { RiverWorld } from './RiverWorld';
import { Obstacles } from './Obstacles';
import { JetPlayer } from './JetPlayer';

function ProgressReporter() {
  const { active, progress } = useProgress();
  const setLoadProgress = useGameStore((s) => s.setLoadProgress);

  useEffect(() => {
    setLoadProgress(Math.round(progress));
  }, [progress, setLoadProgress]);

  useEffect(() => {
    if (!active && progress >= 100) {
      setLoadProgress(100);
    }
  }, [active, progress, setLoadProgress]);

  return null;
}

function SceneReadySignal() {
  const setSceneReady = useGameStore((s) => s.setSceneReady);
  const setLoadProgress = useGameStore((s) => s.setLoadProgress);
  const signaledRef = React.useRef(false);

  useFrame(() => {
    if (!signaledRef.current) {
      signaledRef.current = true;
      setLoadProgress(100);
      setSceneReady(true);
    }
  });

  return null;
}

export function GameCanvas() {
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);

  return (
    <>
      <ProgressReporter />

      <Canvas
        flat
        shadows={graphicsQuality === 'high'}
        dpr={graphicsQuality === 'high' ? [1, 1.5] : 1}
        gl={{
          antialias: graphicsQuality === 'high',
          powerPreference: 'high-performance',
          toneMapping: THREE.NoToneMapping,
        }}
        camera={{ position: [0, 23.6, 13.5], fov: 46, near: 0.1, far: 180 }}
      >
        <Suspense fallback={null}>
          <RiverWorld />
          <Obstacles />
          <JetPlayer />
          <SceneReadySignal />

          {graphicsQuality === 'high' && (
            <EffectComposer multisampling={0}>
              <Bloom
                mipmapBlur
                intensity={0.38}
                luminanceThreshold={0.92}
                luminanceSmoothing={0.3}
              />
            </EffectComposer>
          )}
        </Suspense>
      </Canvas>
    </>
  );
}
