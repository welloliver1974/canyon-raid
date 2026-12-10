'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { useGameStore, STARTING_LIVES } from '@/store/gameStore';
import { flightBus } from '@/utils/flightBus';
import { createChromaSpriteMaterial } from '@/utils/chromaKeyMaterial';
import { soundEngine } from '@/utils/soundEngine';
import { triggerHaptic } from '@/utils/haptics';
import { getDamageReasonLabel } from '@/i18n/strings';
import { getViewportProfile, sampleRiverAtZ } from './riverGen';
import { bankNearMiss } from '@/game/nearMiss';
import { effectsOf } from '@/game/economy';
import { decayFlash } from '@/game/juice';
import { TRAIL_LENGTH, createTrailHistory, decayTrail, pushTrailPoint, trailWidth } from '@/game/trail';

function createSoftShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      6,
      size / 2,
      size / 2,
      size * 0.48,
    );
    grad.addColorStop(0, 'rgba(3, 14, 16, 0.46)');
    grad.addColorStop(0.55, 'rgba(3, 14, 16, 0.2)');
    grad.addColorStop(1, 'rgba(3, 14, 16, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export const JetPlayer: React.FC = () => {
  const jetMeshRef = useRef<THREE.Mesh>(null);
  const shadowMeshRef = useRef<THREE.Mesh>(null);
  const shieldMeshRef = useRef<THREE.Mesh>(null);
  const refuelHaloRef = useRef<THREE.Mesh>(null);

  const jetTex = useTexture('/assets/jet-sheet.png');
  const jetSkin = useGameStore((s) => s.jetSkin);
  const resetCounter = useGameStore((s) => s.resetCounter);

  const skinTint =
    jetSkin === 'crimson' ? '#ff9e9e' : jetSkin === 'stealth' ? '#9bb8d4' : '#ffffff';

  // Folha 3 colunas: 0 = curva direita, 1/3 = centro, 2/3 = curva esquerda
  const jetMaterial = useMemo(
    () =>
      createChromaSpriteMaterial(jetTex, {
        repeat: [1 / 3, 1],
        offset: [1 / 3, 0],
        tint: skinTint,
        useNativeAlpha: true,
      }),
    [jetTex, skinTint],
  );

  const shadowTexture = useMemo(() => createSoftShadowTexture(), []);

  useEffect(() => {
    return () => {
      jetMaterial.dispose();
    };
  }, [jetMaterial]);

  useEffect(() => {
    return () => {
      shadowTexture.dispose();
    };
  }, [shadowTexture]);

  const keys = useRef<Record<string, boolean>>({});
  const vxRef = useRef(0);
  const fireCooldown = useRef(0);
  const refuelSoundTimer = useRef(0);
  const lowFuelBeepTimer = useRef(0);
  const dyingTimerRef = useRef(0);
  const nearMissCooldown = useRef(0);
  const upgradeEffectsRef = useRef(effectsOf({ hull: 0, tank: 0, engine: 0, weapons: 0, luck: 0 }, 4));

  // Trail: histórico fixo + um InstancedMesh de TRAIL_LENGTH quads.
  const trailHistory = useMemo(() => createTrailHistory(TRAIL_LENGTH), []);
  const trailInstRef = useRef<THREE.InstancedMesh>(null);
  const trailDummy = useMemo(() => new THREE.Object3D(), []);
  const trailOffsetRef = useRef(0);
  const trailColor = useMemo(() => new THREE.Color('#7dd3fc'), []);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code.startsWith('Arrow')) {
        e.preventDefault();
      }
      const st = useGameStore.getState();
      if (st.status === 'ready' && !e.repeat) {
        soundEngine.unlock();
        st.resumeFromReady();
        keys.current[e.code] = true;
        return;
      }
      keys.current[e.code] = true;
      if (e.code === 'KeyP' || e.code === 'Escape') {
        st.togglePause();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      keys.current[e.code] = false;
    };
    const onBlur = () => {
      keys.current = {};
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    flightBus.reset();
    vxRef.current = 0;

    // Aplica os upgrades comprados no Hangar. Roda no reset (inicio de partida),
    // nao por frame: os efeitos sao constantes durante toda a corrida.
    const upg = useGameStore.getState().upgrades;
    const fx = effectsOf(upg, STARTING_LIVES);
    flightBus.fuelCapacity = fx.fuelCapacity;
    flightBus.fuel = fx.fuelCapacity;
    upgradeEffectsRef.current = fx;
  }, [resetCounter]);

  useEffect(() => {
    return () => {
      soundEngine.updateEngine(false, 0);
    };
  }, []);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const store = useGameStore.getState();
    const t = state.clock.elapsedTime;
    const profile = getViewportProfile(flightBus.viewportAspect);
    const s = profile.spriteScale;

    if (flightBus.shake > 0) {
      flightBus.shake = Math.max(0, flightBus.shake - dt * 2.5);
    }

    if (store.status === 'dying') {
      soundEngine.updateEngine(false, 0);
      keys.current = {};
      if (jetMeshRef.current) jetMeshRef.current.visible = false;
      if (shadowMeshRef.current) shadowMeshRef.current.visible = false;
      if (shieldMeshRef.current) shieldMeshRef.current.visible = false;
      if (refuelHaloRef.current) refuelHaloRef.current.visible = false;

      dyingTimerRef.current += dt;
      if (dyingTimerRef.current >= 0.8) {
        dyingTimerRef.current = 0;
        store.finishDyingToReady();
      }
      return;
    }
    dyingTimerRef.current = 0;

    if (store.status === 'ready') {
      soundEngine.updateEngine(false, 0);
      if (jetMeshRef.current) {
        jetMeshRef.current.visible = true;
        jetMeshRef.current.position.set(0, 1.9 + Math.sin(t * 3) * 0.08, flightBus.jetZ);
        jetMeshRef.current.rotation.set(-Math.PI / 2.25, 0, 0);
        jetMeshRef.current.scale.setScalar(s);
      }
      if (shadowMeshRef.current) {
        shadowMeshRef.current.visible = true;
        shadowMeshRef.current.position.set(0.45, 0.05, flightBus.jetZ + 0.45);
        shadowMeshRef.current.scale.set(1.65 * s, 1.65 * s, 1);
      }
      if (shieldMeshRef.current) {
        shieldMeshRef.current.visible = true;
        shieldMeshRef.current.position.set(0, 1.9, flightBus.jetZ);
        shieldMeshRef.current.scale.setScalar(s);
      }
      if (refuelHaloRef.current) refuelHaloRef.current.visible = false;
      jetMaterial.uniforms.uOffset.value.set(1 / 3, 0);
      jetMaterial.uniforms.uOpacity.value = 1.0;
      return;
    }

    if (store.status !== 'playing') {
      soundEngine.updateEngine(false, 0);
      if (jetMeshRef.current) {
        jetMeshRef.current.visible = true;
        jetMeshRef.current.position.set(0, 1.9 + Math.sin(t * 2) * 0.16, 0);
        jetMeshRef.current.rotation.set(-Math.PI / 2.25, 0, 0);
        jetMeshRef.current.scale.setScalar(s);
      }
      if (shadowMeshRef.current) {
        shadowMeshRef.current.visible = true;
        shadowMeshRef.current.position.set(0.45, 0.05, 0.45);
        shadowMeshRef.current.scale.set(1.65 * s, 1.65 * s, 1);
      }
      if (shieldMeshRef.current) shieldMeshRef.current.visible = false;
      if (refuelHaloRef.current) refuelHaloRef.current.visible = false;
      jetMaterial.uniforms.uOffset.value.set(1 / 3, 0);
      jetMaterial.uniforms.uOpacity.value = 1.0;
      return;
    }

    if (jetMeshRef.current) jetMeshRef.current.visible = true;
    if (shadowMeshRef.current) shadowMeshRef.current.visible = true;

    // 1. Entrada combinada (Teclado + Touch)
    const keyLeft = keys.current['ArrowLeft'] || keys.current['KeyA'];
    const keyRight = keys.current['ArrowRight'] || keys.current['KeyD'];
    const keyUp = keys.current['ArrowUp'] || keys.current['KeyW'];
    const keyDown = keys.current['ArrowDown'] || keys.current['KeyS'];
    const keyFire =
      keys.current['Space'] || keys.current['KeyZ'] || keys.current['Enter'];

    let moveX = (keyRight ? 1 : 0) - (keyLeft ? 1 : 0) + flightBus.inputX;
    if (flightBus.dragTargetX !== null) {
      const diff = flightBus.dragTargetX - flightBus.jetX;
      moveX = THREE.MathUtils.clamp(diff * 2.4, -1.25, 1.25);
    }
    moveX = THREE.MathUtils.clamp(moveX, -1.2, 1.2);

    const targetVx = moveX * profile.jetLateralSpeed * upgradeEffectsRef.current.speedMultiplier;
    vxRef.current = THREE.MathUtils.lerp(vxRef.current, targetVx, Math.min(1, dt * 18));

    const throttle = THREE.MathUtils.clamp(
      (keyUp ? 1 : 0) -
        (keyDown ? 1 : 0) +
        flightBus.inputThrottle +
        flightBus.dragThrottle,
      -1,
      1,
    );

    // 2. Velocidade & Altitude 2.5D proporcional (cruzeiro calmo, frear ↓/S para abastecer bem no FUEL)
    const SPEED_MIN = 2.8;
    const SPEED_CRUISE = 5.6;
    const SPEED_MAX = 14.0;

    const targetSpeed =
      throttle >= 0
        ? SPEED_CRUISE + throttle * (SPEED_MAX - SPEED_CRUISE)
        : SPEED_CRUISE + throttle * (SPEED_CRUISE - SPEED_MIN);
    flightBus.jetSpeed = THREE.MathUtils.lerp(
      flightBus.jetSpeed,
      targetSpeed,
      Math.min(1, dt * 8),
    );
    flightBus.jetX += vxRef.current * dt;
    flightBus.jetZ -= flightBus.jetSpeed * dt;
    flightBus.distanceTraveled += flightBus.jetSpeed * dt;

    const targetY = flightBus.isRefueling ? 1.45 : 1.9 - throttle * 0.18;
    flightBus.jetY = THREE.MathUtils.lerp(flightBus.jetY, targetY, Math.min(1, dt * 8));
    flightBus.jetBank = THREE.MathUtils.lerp(
      flightBus.jetBank,
      moveX,
      Math.min(1, dt * 15),
    );

    const speedRatio = THREE.MathUtils.clamp(
      (flightBus.jetSpeed - SPEED_MIN) / (SPEED_MAX - SPEED_MIN),
      0,
      1,
    );
    soundEngine.updateEngine(true, speedRatio);

    // 3. Consumo & Abastecimento contínuo arcade
    const refuelingNow = flightBus.isRefueling;
    if (refuelingNow) {
      flightBus.fuel = Math.min(flightBus.fuelCapacity, flightBus.fuel + dt * 60);
      refuelSoundTimer.current -= dt;
      if (refuelSoundTimer.current <= 0) {
        soundEngine.playRefuelTick(flightBus.fuel / Math.max(1, flightBus.fuelCapacity));
        refuelSoundTimer.current = 0.075;
      }
    } else {
      const burnRate = 1.6 + Math.max(0, throttle) * 1.5;
      flightBus.fuel = Math.max(0, flightBus.fuel - burnRate * dt);
    }
    flightBus.isRefueling = false;

    if (refuelHaloRef.current) {
      refuelHaloRef.current.visible = refuelingNow;
      if (refuelingNow) {
        const pulse = 1.0 + Math.sin(t * 20) * 0.12;
        refuelHaloRef.current.position.set(flightBus.jetX, 0.08, flightBus.jetZ);
        refuelHaloRef.current.scale.set(pulse * s, pulse * s, 1);
      }
    }

    store.setFuelLowWarning(flightBus.fuel < 25);

    if (flightBus.fuel < 25 && flightBus.fuel > 0 && !refuelingNow) {
      lowFuelBeepTimer.current -= dt;
      if (lowFuelBeepTimer.current <= 0) {
        soundEngine.playLowFuelBeep();
        lowFuelBeepTimer.current = 0.55;
      }
    } else {
      lowFuelBeepTimer.current = 0;
    }

    if (flightBus.fuel <= 0) {
      flightBus.spawnExplosion(flightBus.jetX, flightBus.jetY, flightBus.jetZ, 26, 0);
      flightBus.shake = 0.85;
      soundEngine.playExplosion(true);
      triggerHaptic([80, 40, 120]);
      store.loseLife(getDamageReasonLabel('fuel', store.language));
      return;
    }

    // 4. Colisão justa com as margens visíveis do cânion
    if (flightBus.shieldTimer > 0) flightBus.shieldTimer -= dt;
    if (flightBus.spreadTimer > 0) flightBus.spreadTimer -= dt;
    if (nearMissCooldown.current > 0) nearMissCooldown.current -= dt;
    // O flash decai aqui: e' o useFrame que roda sempre, com dt real.
    if (flightBus.screenFlash > 0) {
      flightBus.screenFlash = decayFlash(flightBus.screenFlash, dt);
    }

    const slice = sampleRiverAtZ(flightBus.jetZ, store.sector);
    const hitLeftBank = flightBus.jetX - 0.35 < slice.leftBankX;
    const hitRightBank = flightBus.jetX + 0.35 > slice.rightBankX;

    // "Quase!" — raspou a margem sem bater. Recompensa visual/sonora sem custo de vida.
    // Janela de 0.55 unidade a partir do limite de colisao (0.35), com cooldown de 1.2 s
    // para nao disparar todo frame enquanto o jogador voa colado na parede.
    if (!hitLeftBank && !hitRightBank && flightBus.shieldTimer <= 0 && nearMissCooldown.current <= 0) {
      if (bankNearMiss(flightBus.jetX, slice.leftBankX, slice.rightBankX)) {
        nearMissCooldown.current = 1.2;
        flightBus.queueNearMiss('bank');
        soundEngine.playNearMiss();
      }
    }

    if ((hitLeftBank || hitRightBank) && flightBus.shieldTimer <= 0) {
      flightBus.spawnExplosion(flightBus.jetX, flightBus.jetY, flightBus.jetZ, 28, 0);
      flightBus.shake = 0.9;
      soundEngine.playExplosion(true);
      triggerHaptic([100, 50, 150]);
      store.loseLife(getDamageReasonLabel('bank', store.language));
      return;
    }

    if (flightBus.shieldTimer > 0) {
      flightBus.jetX = THREE.MathUtils.clamp(
        flightBus.jetX,
        slice.leftBankX + 0.45,
        slice.rightBankX - 0.45,
      );
    }

    // 4b. Trail: alimenta o histórico com a posição atual e escreve as matrizes.
    // Vive no mesmo useFrame do jato: nenhum loop extra, nenhuma alocação.
    {
      const speed = flightBus.jetSpeed;
      const intensidade = Math.min(1, speed / 12);
      pushTrailPoint(trailHistory, flightBus.jetX, flightBus.jetZ + 0.7, intensidade);
      decayTrail(trailHistory, dt);
      const inst = trailInstRef.current;
      if (inst) {
        if (!flightBus.trailEnabled) {
          inst.visible = false;
        } else {
          inst.visible = true;
          for (let i = 0; i < TRAIL_LENGTH; i++) {
            const p = trailHistory[i];
            const w = trailWidth(i, TRAIL_LENGTH, 0.34) * p.life;
            if (p.life <= 0.01) {
              trailDummy.position.set(0, -40, 0);
              trailDummy.scale.set(0.001, 0.001, 0.001);
            } else {
              trailDummy.position.set(p.x, 1.86, p.z);
              trailDummy.scale.set(w, 1, 0.55 + w);
            }
            trailDummy.updateMatrix();
            inst.setMatrixAt(i, trailDummy.matrix);
          }
          inst.instanceMatrix.needsUpdate = true;
          // Pisca quando o escudo está ativo, para o trail não mentir sobre o estado.
          trailOffsetRef.current = flightBus.shieldTimer > 0 ? 0.35 : 1;
          if (inst.material instanceof THREE.MeshBasicMaterial) {
            inst.material.opacity = 0.55 * trailOffsetRef.current;
          }
        }
      }
    }

    // 5. Disparo Manual (Barra de Espaço/Z/Enter) ou Auto-Fire opcional
    if (fireCooldown.current > 0) fireCooldown.current -= dt;
    const shouldFire = keyFire || flightBus.firing || store.autoFire;
    if (shouldFire && fireCooldown.current <= 0) {
      const bulletSpeed = flightBus.jetSpeed + 34;
      if (flightBus.spreadTimer > 0) {
        flightBus.spawnBullet(flightBus.jetX, flightBus.jetZ - 0.9, 0, -bulletSpeed, false);
        flightBus.spawnBullet(
          flightBus.jetX - 0.32,
          flightBus.jetZ - 0.8,
          -4.5,
          -bulletSpeed,
          false,
        );
        flightBus.spawnBullet(
          flightBus.jetX + 0.32,
          flightBus.jetZ - 0.8,
          4.5,
          -bulletSpeed,
          false,
        );
      } else {
        flightBus.spawnBullet(flightBus.jetX, flightBus.jetZ - 0.9, 0, -bulletSpeed, false);
      }
      soundEngine.playLaser();
      fireCooldown.current = 0.15;
    }

    // 6. Banking correto: coluna esquerda (0.0) inclina p/ direita, coluna direita (2/3) inclina p/ esquerda
    const uCol =
      flightBus.jetBank < -0.2 ? 2 / 3 : flightBus.jetBank > 0.2 ? 0.0 : 1 / 3;
    jetMaterial.uniforms.uOffset.value.set(uCol, 0);
    jetMaterial.uniforms.uOpacity.value =
      flightBus.shieldTimer > 0 && Math.floor(t * 18) % 2 === 0 ? 0.48 : 1.0;

    if (jetMeshRef.current) {
      jetMeshRef.current.position.set(flightBus.jetX, flightBus.jetY, flightBus.jetZ);
      jetMeshRef.current.rotation.set(-Math.PI / 2.25, 0, -flightBus.jetBank * 0.12);
      jetMeshRef.current.scale.setScalar(s);
    }

    if (shadowMeshRef.current) {
      const altScale = THREE.MathUtils.clamp(2.15 - flightBus.jetY * 0.22, 1.25, 1.85);
      shadowMeshRef.current.position.set(
        flightBus.jetX + 0.45,
        0.05,
        flightBus.jetZ + 0.45,
      );
      shadowMeshRef.current.scale.set(altScale * s, altScale * s, 1);
    }

    if (shieldMeshRef.current) {
      shieldMeshRef.current.visible = flightBus.shieldTimer > 0;
      shieldMeshRef.current.position.set(flightBus.jetX, flightBus.jetY, flightBus.jetZ);
      shieldMeshRef.current.scale.setScalar(s);
    }
  });

  return (
    <group>
      {/* Sprite Ilustrado 2.5D HD do Caça */}
      <mesh ref={jetMeshRef} position={[0, 1.9, 0]} material={jetMaterial}>
        <planeGeometry args={[2.35, 2.35]} />
      </mesh>

      {/* Sombra Suave na Água */}
      <mesh
        ref={shadowMeshRef}
        position={[0.45, 0.05, 0.45]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={shadowTexture}
          transparent
          opacity={0.9}
          depthWrite={false}
        />
      </mesh>

      {/* Halo de Abastecimento FUEL */}
      <mesh ref={refuelHaloRef} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.15, 1.45, 24]} />
        <meshBasicMaterial color="#34d399" transparent opacity={0.85} depthWrite={false} />
      </mesh>

      {/* Escudo Defletor Ativo */}
      <mesh ref={shieldMeshRef} visible={false}>
        <sphereGeometry args={[0.95, 16, 16]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.25} wireframe />
      </mesh>

      {/* Trail do Jato: 18 quads fixos, matrizes escritas no useFrame acima */}
      <instancedMesh
        ref={trailInstRef}
        args={[undefined, undefined, TRAIL_LENGTH]}
        frustumCulled={false}
        renderOrder={1}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          color={trailColor}
          transparent
          opacity={0.55}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
};
