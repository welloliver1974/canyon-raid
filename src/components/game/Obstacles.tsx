'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { useGameStore } from '@/store/gameStore';
import { flightBus, MAX_BULLETS, MAX_PARTICLES } from '@/utils/flightBus';
import { createChromaSpriteMaterial } from '@/utils/chromaKeyMaterial';
import { soundEngine } from '@/utils/soundEngine';
import { triggerHaptic } from '@/utils/haptics';
import { getDamageReasonLabel } from '@/i18n/strings';
import { SECTOR_LENGTH, getViewportProfile, sampleRiverAtZ } from './riverGen';
import { scrapForKill } from '@/game/economy';
import { channelHalfWidth, clampToWater } from '@/game/riverChannel';
import { portalHappyTime } from '@/platform/portal';
import { edgeArrowPosition, isOnScreen, nearestFuelAhead } from '@/game/juice';
import {
  aimVx,
  bossHpForSector,
  createEnemyVolley,
  enemyFireInterval,
  shouldEnemyFire,
  vFormation,
} from '@/game/combat';

type EntityKind =
  | 'ship'
  | 'heli'
  | 'jet'
  | 'fuel'
  | 'mine'
  | 'bridge'
  | 'boss'
  | 'powerup'
  | 'island';

interface ActiveEntity {
  id: number;
  kind: EntityKind;
  x: number;
  z: number;
  vx: number;
  hp: number;
  maxHp: number;
  powerType?: 'spread' | 'shield';
  islandW?: number;
  islandL?: number;
  /** Segundos restantes até o próximo disparo (só heli/jet/boss). */
  cooldown?: number;
  /** Contador de salvas do chefe, escolhe o padrão de tiro. */
  volley?: number;
}

function createFuelBadgeTexture(): THREE.CanvasTexture {
  const w = 160;
  const h = 56;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.roundRect(4, 4, w - 8, h - 8, 12);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#fde047';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FUEL', w / 2, h / 2 + 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createEntityShadowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      4,
      size / 2,
      size / 2,
      size * 0.48,
    );
    grad.addColorStop(0, 'rgba(2, 12, 14, 0.42)');
    grad.addColorStop(1, 'rgba(2, 12, 14, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export const Obstacles: React.FC = () => {
  const [enemiesTex, bridgeBossTex, cliffTileTex, propsSheetTex] = useTexture([
    '/assets/enemies-sheet.png',
    '/assets/bridge-boss-sheet.png',
    '/assets/canyon-cliff-tile.jpg',
    '/assets/props-canyon-sheet.png',
  ]);
  const resetCounter = useGameStore((s) => s.resetCounter);

  const mats = useMemo(() => {
    const ship = createChromaSpriteMaterial(enemiesTex, {
      repeat: [0.5, 0.5],
      offset: [0.0, 0.5],
      useNativeAlpha: true,
    });
    const heli = createChromaSpriteMaterial(enemiesTex, {
      repeat: [0.5, 0.5],
      offset: [0.5, 0.5],
      useNativeAlpha: true,
    });
    const enemyJet = createChromaSpriteMaterial(enemiesTex, {
      repeat: [0.5, 0.5],
      offset: [0.0, 0.0],
      useNativeAlpha: true,
    });
    const fuel = createChromaSpriteMaterial(enemiesTex, {
      repeat: [0.5, 0.5],
      offset: [0.5, 0.0],
      useNativeAlpha: true,
    });

    const bridge = createChromaSpriteMaterial(bridgeBossTex, {
      repeat: [0.5, 0.5],
      offset: [0.0, 0.5],
      useNativeAlpha: true,
    });
    const boss = createChromaSpriteMaterial(bridgeBossTex, {
      repeat: [0.5, 0.5],
      offset: [0.5, 0.5],
      useNativeAlpha: true,
    });
    const mine = createChromaSpriteMaterial(bridgeBossTex, {
      repeat: [0.5, 0.5],
      offset: [0.0, 0.0],
      useNativeAlpha: true,
    });
    const powerSpread = createChromaSpriteMaterial(bridgeBossTex, {
      repeat: [0.5, 0.5],
      offset: [0.5, 0.0],
      tint: '#ffffff',
      useNativeAlpha: true,
    });
    const powerShield = createChromaSpriteMaterial(bridgeBossTex, {
      repeat: [0.5, 0.5],
      offset: [0.5, 0.0],
      tint: '#7dd3fc',
      useNativeAlpha: true,
    });
    const islandRock = createChromaSpriteMaterial(cliffTileTex, {
      repeat: [1, 1],
      offset: [0, 0],
      fade: [0.14, 0.14, 0.14, 0.14],
      useNativeAlpha: true,
    });
    const islandTree = createChromaSpriteMaterial(propsSheetTex, {
      repeat: [0.5, 0.5],
      offset: [0.0, 0.5],
      useNativeAlpha: true,
    });

    return {
      ship,
      heli,
      enemyJet,
      fuel,
      bridge,
      boss,
      mine,
      powerSpread,
      powerShield,
      islandRock,
      islandTree,
    };
  }, [enemiesTex, bridgeBossTex, cliffTileTex, propsSheetTex]);

  const fuelBadgeTex = useMemo(() => createFuelBadgeTexture(), []);
  const shadowTex = useMemo(() => createEntityShadowTexture(), []);

  useEffect(() => {
    return () => {
      Object.values(mats).forEach((m) => m.dispose());
      fuelBadgeTex.dispose();
      shadowTex.dispose();
    };
  }, [mats, fuelBadgeTex, shadowTex]);

  const entitiesRef = useRef<ActiveEntity[]>([]);
  // Reutilizado para projetar o FUEL na tela; alocar por frame viraria lixo de GC.
  const tempVec = useMemo(() => new THREE.Vector3(), []);
  const entityGroupRefs = useRef<Map<number, THREE.Group>>(new Map());
  const nextSpawnZRef = useRef(-18);
  const nextBridgeSectorRef = useRef(1);
  const spawnCounterRef = useRef(0);
  const nextEntityId = useRef(1);
  const [, forceTick] = React.useState(0);

  const bulletInstRef = useRef<THREE.InstancedMesh>(null);
  const particleInstRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  /**
   * Projeta um ponto do mundo para fração de tela e enfileira o número flutuante.
   * Precisa da câmera, por isso mora aqui e não no HUD (que vive fora do canvas).
   * Alvo atrás da câmera é descartado: o texto apareceria espelhado.
   */
  const queueFloaterWorld = (
    x: number,
    y: number,
    z: number,
    text: string,
    kind: 'kill' | 'combo' | 'bonus',
  ) => {
    const cam = cameraRef.current;
    if (!cam) return;
    const v = tempVec.set(x, y, z).project(cam);
    if (v.z >= 1) return;
    flightBus.queueFloater((v.x + 1) / 2, (1 - v.y) / 2, text, kind);
  };
  const cameraRef = useRef<THREE.Camera | null>(null);

  useEffect(() => {
    entitiesRef.current = [];
    entityGroupRefs.current.clear();
    nextSpawnZRef.current = -18;
    nextBridgeSectorRef.current = 1;
    spawnCounterRef.current = 0;
    forceTick((n) => n + 1);
  }, [resetCounter]);

  useFrame(({ camera }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    if (cameraRef.current !== camera) cameraRef.current = camera;
    const store = useGameStore.getState();
    const profile = getViewportProfile(flightBus.viewportAspect);
    const spriteScale = profile.spriteScale;
    // Sucata segue o mesmo espirito do score: storm rende mais, endless cresce.
    const modeScrapMult =
      store.mode === 'storm' ? 1.25 : store.mode === 'infinite' ? 1 + Math.min(1.0, (store.sector - 1) * 0.15) : 1;

    // Pool de Projéteis
    for (let i = 0; i < MAX_BULLETS; i++) {
      const b = flightBus.bullets[i];
      if (b.active && store.status === 'playing') {
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        if (Math.abs(b.z - flightBus.jetZ) > 65) b.active = false;
        // Tiro inimigo acertando o caça. O raio é generoso (1.0) de propósito:
        // com a câmera alta o jogador perde a referência do tamanho real.
        if (b.isEnemy && b.active && flightBus.shieldTimer <= 0) {
          const dx = Math.abs(b.x - flightBus.jetX);
          const dz = Math.abs(b.z - flightBus.jetZ);
          if (dx < 1.0 * spriteScale && dz < 1.0) {
            b.active = false;
            flightBus.enemyBulletsHit += 1;
            flightBus.spawnExplosion(flightBus.jetX, flightBus.jetY, flightBus.jetZ, 28, 0);
            flightBus.shake = 0.9;
            soundEngine.playExplosion(true);
            triggerHaptic([100, 50, 140]);
            store.loseLife(getDamageReasonLabel('bullet', store.language));
            return;
          }
        }
      }
      if (bulletInstRef.current) {
        if (b.active) {
          dummy.position.set(b.x, 1.9, b.z);
          // Tiro inimigo é menor e mais curto: o jogador distingue pelo tamanho.
          if (b.isEnemy) {
            dummy.scale.set(0.17 * spriteScale, 0.11 * spriteScale, 0.95 * spriteScale);
          } else {
            dummy.scale.set(0.22 * spriteScale, 0.14 * spriteScale, 1.75 * spriteScale);
          }
        } else {
          dummy.position.set(0, -30, 0);
          dummy.scale.set(0.01, 0.01, 0.01);
        }
        dummy.updateMatrix();
        bulletInstRef.current.setMatrixAt(i, dummy.matrix);
      }
    }
    if (bulletInstRef.current) bulletInstRef.current.instanceMatrix.needsUpdate = true;

    // Pool de Partículas de Explosão
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = flightBus.particles[i];
      if (p.active) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy -= 9.5 * dt;
        p.life -= dt;
        if (p.life <= 0) p.active = false;
      }
      if (particleInstRef.current) {
        if (p.active) {
          const s = p.size * (p.life / p.maxLife);
          dummy.position.set(p.x, p.y, p.z);
          dummy.scale.set(s, s, s);
        } else {
          dummy.position.set(0, -30, 0);
          dummy.scale.set(0.01, 0.01, 0.01);
        }
        dummy.updateMatrix();
        particleInstRef.current.setMatrixAt(i, dummy.matrix);
      }
    }
    if (particleInstRef.current) particleInstRef.current.instanceMatrix.needsUpdate = true;

    if (store.status !== 'playing') return;

    if (flightBus.comboTimer > 0) {
      flightBus.comboTimer = Math.max(0, flightBus.comboTimer - dt);
      if (flightBus.comboTimer === 0) {
        flightBus.comboCount = 0;
        flightBus.comboMult = 1;
      }
    }

    // Geração determinística de ponte ao fim de cada setor + tráfego normal
    let listChanged = false;
    while (nextSpawnZRef.current > flightBus.jetZ - 80) {
      const bridgeTargetZ = -nextBridgeSectorRef.current * SECTOR_LENGTH;

      if (nextSpawnZRef.current <= bridgeTargetZ) {
        const bSlice = sampleRiverAtZ(bridgeTargetZ, nextBridgeSectorRef.current);
        const bMidX = (bSlice.leftBankX + bSlice.rightBankX) / 2;
        const isBossSector = nextBridgeSectorRef.current % 4 === 0;
        // O chefe endurece a cada aparição; teto em 30 para não virar saco de pancada.
        const maxHp = isBossSector ? bossHpForSector(nextBridgeSectorRef.current) : 3;

        entitiesRef.current.push({
          id: nextEntityId.current++,
          kind: isBossSector ? 'boss' : 'bridge',
          x: bMidX,
          z: bridgeTargetZ,
          vx: 0,
          hp: maxHp,
          maxHp,
          cooldown: isBossSector ? 2.0 : undefined,
          volley: 0,
        });
        if (isBossSector) store.setBossStatus(maxHp, maxHp);

        nextBridgeSectorRef.current += 1;
        nextSpawnZRef.current = bridgeTargetZ - 22;
        listChanged = true;
        continue;
      }

      const z = nextSpawnZRef.current;
      // Mantém área limpa logo antes e depois da ponte
      if (Math.abs(z - bridgeTargetZ) < 16) {
        nextSpawnZRef.current -= 14;
        continue;
      }

      const slice = sampleRiverAtZ(z, store.sector);
      const riverW = slice.rightBankX - slice.leftBankX;

      // Onde a água ESTÁ DESENHADA nesta linha da textura. O canal lógico
      // (`sampleRiverAtZ`) não coincide com ela: a água pintada oscila de 15% a
      // 43% da largura de centro ao longo do comprimento. Usar `midX` do canal
      // jogava item na pedra em vários trechos.
      // Centro e largura da água usando a INTERSEÇÃO numa janela do percurso:
      // imune a erro de orientação do mapeamento UV da textura.
      // O canal lógico AGORA é a água desenhada (ver riverChannel.ts): mesma
      // fonte de verdade, então não existe mais item "na pedra".
      const midX = (slice.leftBankX + slice.rightBankX) / 2;
      const spawnLimitX = Math.max(1.2, (slice.rightBankX - slice.leftBankX) / 2);
      const span = Math.max(2.5, spawnLimitX * 1.5);

      spawnCounterRef.current += 1;
      const idxCount = spawnCounterRef.current;
      const spawnX = midX + (Math.random() - 0.5) * span;

      if (store.sector >= 3 && idxCount % 6 === 0 && Math.abs(z - bridgeTargetZ) > 28) {
        const islandW = Math.min(2.6, riverW * 0.24);
        const islandL = 6.2;
        entitiesRef.current.push({
          id: nextEntityId.current++,
          kind: 'island',
          x: midX,
          z,
          vx: 0,
          hp: 999,
          maxHp: 999,
          islandW,
          islandL,
        });
        // Posto FUEL estratégico em um dos dois braços do rio ao lado da ilha
        const fuelSide = Math.random() > 0.5 ? 1 : -1;
        entitiesRef.current.push({
          id: nextEntityId.current++,
          kind: 'fuel',
          x: midX + fuelSide * Math.min(spawnLimitX, riverW * 0.31),
          z,
          vx: 0,
          hp: 1,
          maxHp: 1,
        });
      } else if (idxCount % 10 === 4 && store.sector >= 2) {
        // Esquadrilha em V: três helis entram juntas abertas em asa. Variação de
        // formação é o que faz o jogador ler "onda" em vez de inimigos soltos.
        const slots = vFormation(3, 3.4, 2.4);
        for (const slot of slots) {
          entitiesRef.current.push({
            id: nextEntityId.current++,
            kind: 'heli',
            x: midX + clampToWater(spawnX + slot.x - midX, spawnLimitX),
            z: z + slot.z,
            vx: (Math.random() > 0.5 ? 1 : -1) * (2.4 + store.sector * 0.24),
            hp: 1,
            maxHp: 1,
            cooldown: enemyFireInterval('heli', store.sector) * (0.7 + Math.random() * 0.6),
          });
        }
      } else if (idxCount % 3 === 1) {
        entitiesRef.current.push({
          id: nextEntityId.current++,
          kind: 'fuel',
          x: midX + clampToWater(spawnX - midX, spawnLimitX),
          z,
          vx: 0,
          hp: 1,
          maxHp: 1,
        });
      } else {
        // Tabela de spawn: antes 44% dos inimigos atiravam; com tiro inimigo
        // ligado isso ficou raro demais para o jogador sentir a ameaça.
        const roll = Math.random();
        if (roll < 0.24) {
          entitiesRef.current.push({
            id: nextEntityId.current++,
            kind: 'ship',
            x: midX + clampToWater(spawnX - midX, spawnLimitX),
            z,
            vx: (Math.random() > 0.5 ? 1 : -1) * (1.8 + store.sector * 0.22),
            hp: 1,
            maxHp: 1,
          });
        } else if (roll < 0.58) {
          entitiesRef.current.push({
            id: nextEntityId.current++,
            kind: 'heli',
            x: midX + clampToWater(spawnX - midX, spawnLimitX),
            z,
            vx: (Math.random() > 0.5 ? 1 : -1) * (2.6 + store.sector * 0.26),
            hp: 1,
            maxHp: 1,
            cooldown: enemyFireInterval('heli', store.sector) * (0.6 + Math.random() * 0.8),
          });
        } else if (roll < 0.70) {
          entitiesRef.current.push({
            id: nextEntityId.current++,
            kind: 'mine',
            x: midX + clampToWater(spawnX - midX, spawnLimitX),
            z,
            vx: 0,
            hp: 1,
            maxHp: 1,
          });
        } else if (roll < 0.90) {
          entitiesRef.current.push({
            id: nextEntityId.current++,
            kind: 'jet',
            x: midX + (spawnX > 0 ? spawnLimitX : -spawnLimitX),
            z,
            vx: spawnX > 0 ? -5.6 : 5.6,
            hp: 1,
            maxHp: 1,
            cooldown: enemyFireInterval('jet', store.sector) * (0.3 + Math.random() * 0.5),
          });
        } else {
          entitiesRef.current.push({
            id: nextEntityId.current++,
            kind: 'powerup',
            x: midX + clampToWater(spawnX - midX, spawnLimitX),
            z,
            vx: 0,
            hp: 1,
            maxHp: 1,
            powerType: Math.random() > 0.45 ? 'spread' : 'shield',
          });
        }
      }

      listChanged = true;
      nextSpawnZRef.current -= Math.max(9.5, 14.5 - store.sector * 0.4);
    }

    // Detecta aproximação de ponte para avisar no HUD
    let approachingBridge = false;
    for (const ent of entitiesRef.current) {
      if (ent.kind === 'bridge' || ent.kind === 'boss') {
        const distAhead = flightBus.jetZ - ent.z;
        if (distAhead > 6 && distAhead < 55) {
          approachingBridge = true;
          break;
        }
      }
    }
    store.setBridgeAlert(approachingBridge);

    // Movimento 60 FPS e colisão das entidades
    for (let idx = entitiesRef.current.length - 1; idx >= 0; idx--) {
      const ent = entitiesRef.current[idx];
      const slice = sampleRiverAtZ(ent.z, store.sector);

      if (ent.kind === 'ship' || ent.kind === 'heli') {
        ent.x += ent.vx * dt;
        // Quica na ÁGUA PINTADA daquela linha, não no canal lógico: com a
        // margem larga o inimigo passeava por cima da pedra.
        const lim = Math.max(1.2, (slice.rightBankX - slice.leftBankX) / 2);
        const cx = (slice.leftBankX + slice.rightBankX) / 2;
        if (ent.x - 1.1 < cx - lim || ent.x + 1.1 > cx + lim) {
          ent.vx *= -1;
          ent.x = Math.max(cx - lim + 1.1, Math.min(cx + lim - 1.1, ent.x));
        }
      } else if (ent.kind === 'jet') {
        ent.x += ent.vx * dt;
        // O caça cruza o rio e é REMOVIDO ao sair da água visível. Antes ele
        // continuava voando sobre a pedra: ficava na tela, fora de alcance, e o
        // jogador tentava atirar num alvo impossível.
        const cxj = (slice.leftBankX + slice.rightBankX) / 2;
        const limj = Math.max(1.2, (slice.rightBankX - slice.leftBankX) / 2);
        const foraDaAgua = ent.vx > 0 ? ent.x > cxj + limj + 1.2 : ent.x < cxj - limj - 1.2;
        if (foraDaAgua) {
          entityGroupRefs.current.delete(ent.id);
          entitiesRef.current.splice(idx, 1);
          listChanged = true;
          continue;
        }
      }

      const grp = entityGroupRefs.current.get(ent.id);
      if (grp) {
        grp.position.x = ent.x;
      }

      // Disparo inimigo (heli / jet / boss). Só enquanto o caça está vivo e o
      // projétil tem para onde ir — `distAhead > 0` já garante que o inimigo
      // não atira pelas costas.
      if (store.status === 'playing' && (ent.kind === 'heli' || ent.kind === 'jet' || ent.kind === 'boss')) {
        const kind = ent.kind as 'heli' | 'jet' | 'boss';
        if (ent.cooldown === undefined) {
          ent.cooldown = enemyFireInterval(kind, store.sector);
        }
        ent.cooldown -= dt;
        const distAhead = flightBus.jetZ - ent.z;
        if (
          shouldEnemyFire(kind, store.sector, distAhead, ent.cooldown) &&
          flightBus.shieldTimer <= 0
        ) {
          const bulletSpeed = kind === 'boss' ? 26 : kind === 'jet' ? 32 : 24;
          const volleyIdx = ent.volley ?? 0;
          const shots = createEnemyVolley(kind, store.sector, volleyIdx, bulletSpeed);
          const aim = kind === 'boss' ? 0 : aimVx(ent.x, flightBus.jetX, distAhead, bulletSpeed);
          let fired = false;
          for (const shot of shots) {
            const vx = kind === 'boss' ? shot.vx : aim + shot.vx;
            const before = flightBus.bullets.filter((b) => !b.active).length;
            flightBus.spawnBullet(ent.x + shot.offsetX, ent.z + 0.6, vx, bulletSpeed, true);
            const after = flightBus.bullets.filter((b) => !b.active).length;
            if (after < before) fired = true;
          }
          if (fired) {
            ent.volley = volleyIdx + 1;
            ent.cooldown = enemyFireInterval(kind, store.sector);
            flightBus.enemyShotsFired += 1;
            if (kind === 'jet' || kind === 'boss') soundEngine.playEnemyShot();
          } else {
            // Pool cheio: tenta de novo no próximo frame em vez de perder a salva.
            ent.cooldown = 0.15;
          }
        }
      }

      if (ent.z > flightBus.jetZ + 12) {
        entityGroupRefs.current.delete(ent.id);
        entitiesRef.current.splice(idx, 1);
        listChanged = true;
        continue;
      }

      // Colisão com Projéteis do Jogador
      let destroyed = false;
      for (const b of flightBus.bullets) {
        if (!b.active || b.isEnemy) continue;
        if (ent.kind === 'island') {
          const bnx = Math.abs(b.x - ent.x) / ((ent.islandW ?? 2.4) * 0.48);
          const bnz = Math.abs(b.z - ent.z) / ((ent.islandL ?? 6.2) * 0.48);
          if (bnx * bnx + bnz * bnz < 1) {
            b.active = false;
            flightBus.spawnExplosion(b.x, 0.9, b.z, 5, 3);
            break;
          }
          continue;
        }
        const isBridgeOrBoss = ent.kind === 'bridge' || ent.kind === 'boss';
        const hitRadius =
          ent.kind === 'bridge'
            ? profile.bridgeW * 0.47
            : ent.kind === 'boss'
            ? profile.bossW * 0.44
            : 1.5 * spriteScale;
        const hitZ = isBridgeOrBoss ? 1.55 : 1.55 * spriteScale;

        if (Math.abs(b.x - ent.x) < hitRadius && Math.abs(b.z - ent.z) < hitZ) {
          b.active = false;
          ent.hp -= 1;
          // Flash de acerto: partículas + clique curto dão o "acertou" antes da morte.
          flightBus.spawnExplosion(b.x, 1.4, ent.z, ent.hp > 0 ? 6 : 8, 3);
          if (ent.hp > 0) soundEngine.playHit();

          if (ent.hp <= 0) {
            destroyed = true;
            const pts =
              ent.kind === 'boss'
                ? 1000
                : ent.kind === 'bridge'
                ? 500
                : ent.kind === 'jet'
                ? 120
                : ent.kind === 'heli'
                ? 80
                : ent.kind === 'ship'
                ? 60
                : ent.kind === 'mine'
                ? 50
                : 80;
            if (ent.kind === 'fuel') {
              store.addScore(pts);
              store.addScrap(scrapForKill('fuel', modeScrapMult));
              queueFloaterWorld(ent.x, 1.2, ent.z, `+${pts}`, 'bonus');
            } else {
              const mult = flightBus.registerHitCombo();
              const gained = pts * mult;
              store.addScore(gained);
              store.registerKill(isBridgeOrBoss);
              store.addScrap(scrapForKill(ent.kind, modeScrapMult));
              queueFloaterWorld(
                ent.x,
                1.6,
                ent.z,
                mult > 1 ? `+${gained} ×${mult}` : `+${gained}`,
                mult > 1 ? 'combo' : 'kill',
              );
            }
            flightBus.spawnExplosion(
              ent.x,
              1.4,
              ent.z,
              ent.kind === 'bridge' || ent.kind === 'boss' ? 36 : 18,
              0,
            );
            flightBus.shake =
              ent.kind === 'bridge' || ent.kind === 'boss' ? 0.75 : 0.35;
            soundEngine.playExplosion(
              ent.kind === 'bridge' || ent.kind === 'boss',
            );
            triggerHaptic(
              ent.kind === 'bridge' || ent.kind === 'boss' ? [60, 30, 90] : 25,
            );

            if (ent.kind === 'boss') {
              store.unlockAchievement('a4');
              portalHappyTime();
            }
            if (ent.kind === 'bridge' || ent.kind === 'boss') {
              // Flash branco: o HUD desenha por CSS, sem custo de post-processing.
              flightBus.screenFlash = 1;
              flightBus.shieldTimer = 2.6;
              soundEngine.playSectorClear();
              store.advanceSector();
            }
          } else if (ent.kind === 'boss') {
            store.setBossStatus(ent.hp, ent.maxHp);
          }
          break;
        }
      }

      if (destroyed) {
        entityGroupRefs.current.delete(ent.id);
        entitiesRef.current.splice(idx, 1);
        listChanged = true;
        continue;
      }

      // Interação com o Caça do Jogador
      const dx = Math.abs(flightBus.jetX - ent.x);
      const dz = Math.abs(flightBus.jetZ - ent.z);

      if (ent.kind === 'island') {
        const iw = ent.islandW ?? 2.4;
        const il = ent.islandL ?? 6.2;
        const nx = dx / (iw * 0.42);
        const nz = dz / (il * 0.42);
        if (nx * nx + nz * nz < 1 && flightBus.shieldTimer <= 0) {
          flightBus.spawnExplosion(
            flightBus.jetX,
            flightBus.jetY,
            flightBus.jetZ,
            28,
            0,
          );
          flightBus.shake = 0.9;
          soundEngine.playExplosion(true);
          triggerHaptic([100, 50, 140]);
          store.loseLife(getDamageReasonLabel('island', store.language));
          return;
        }
      } else if (ent.kind === 'fuel') {
        if (dx < 1.85 * spriteScale && dz < 2.3 * spriteScale) {
          if (flightBus.fuel < 15) store.unlockAchievement('a2');
          flightBus.isRefueling = true;
        }
      } else if (ent.kind === 'powerup') {
        if (dx < 1.55 * spriteScale && dz < 1.65 * spriteScale) {
          if (ent.powerType === 'spread') flightBus.spreadTimer = 14.0;
          else flightBus.shieldTimer = 10.0;
          soundEngine.playPowerup();
          triggerHaptic(40);
          store.addScore(150);
          entityGroupRefs.current.delete(ent.id);
          entitiesRef.current.splice(idx, 1);
          listChanged = true;
        }
      } else {
        const hitW =
          ent.kind === 'bridge'
            ? profile.bridgeW * 0.47
            : ent.kind === 'boss'
            ? profile.bossW * 0.44
            : 1.15 * Math.min(1.12, spriteScale);

        if (dx < hitW && dz < 1.05 && flightBus.shieldTimer <= 0) {
          const reason = getDamageReasonLabel(ent.kind, store.language);

          flightBus.spawnExplosion(
            flightBus.jetX,
            flightBus.jetY,
            flightBus.jetZ,
            28,
            0,
          );
          flightBus.shake = 0.9;
          soundEngine.playExplosion(true);
          triggerHaptic([100, 50, 140]);
          store.loseLife(reason);
          return;
        }
      }
    }

    // FUEL mais proximo que esta fora da tela: alimenta a seta de borda no HUD.
    // Precisa da camera, por isso roda aqui e nao no HUD (que vive fora do canvas).
    {
      const fuels = entitiesRef.current.filter((e) => e.kind === 'fuel');
      const near = nearestFuelAhead(fuels, flightBus.jetX, flightBus.jetZ);

      if (!near) {
        flightBus.fuelOffscreen = null;
      } else {
        const v = tempVec.set(near.fuel.x, 1.4, near.fuel.z).project(camera);
        if (isOnScreen(v.x, v.y, v.z)) {
          flightBus.fuelOffscreen = null;
        } else {
          const pos = edgeArrowPosition(v.x, v.y);
          flightBus.fuelOffscreen = { x: pos.x, y: pos.y, dist: Math.round(near.distance) };
        }
      }
    }

    if (listChanged) forceTick((n) => n + 1);
  });

  return (
    <group>
      {/* Pool de Projéteis */}
      <instancedMesh
        ref={bulletInstRef}
        args={[undefined, undefined, MAX_BULLETS]}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#fef08a" />
      </instancedMesh>

      {/* Pool de Partículas de Explosão */}
      <instancedMesh
        ref={particleInstRef}
        args={[undefined, undefined, MAX_PARTICLES]}
        frustumCulled={false}
      >
        <dodecahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#fb923c" />
      </instancedMesh>

      {/* Entidades Ativas */}
      {entitiesRef.current.map((ent) => {
        const vp = getViewportProfile(flightBus.viewportAspect);
        if (ent.kind === 'island') {
          const iw = ent.islandW ?? 2.4;
          const il = ent.islandL ?? 6.2;
          return (
            <group
              key={ent.id}
              ref={(el) => {
                if (el) entityGroupRefs.current.set(ent.id, el);
                else entityGroupRefs.current.delete(ent.id);
              }}
              position={[ent.x, 0, ent.z]}
            >
              <mesh
                position={[0, 0.16, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
                scale={[iw * 0.5, il * 0.5, 1]}
                material={mats.islandRock}
              >
                <circleGeometry args={[1, 24]} />
              </mesh>
              <mesh
                position={[0, 0.68, -il * 0.18]}
                rotation={[-Math.PI / 2.2, 0, 0]}
                material={mats.islandTree}
              >
                <planeGeometry args={[iw * 0.95, iw * 0.95]} />
              </mesh>
              <mesh
                position={[0, 0.68, il * 0.18]}
                rotation={[-Math.PI / 2.2, 0, 0]}
                material={mats.islandTree}
              >
                <planeGeometry args={[iw * 0.85, iw * 0.85]} />
              </mesh>
            </group>
          );
        }

        if (ent.kind === 'bridge' || ent.kind === 'boss') {
          const isBoss = ent.kind === 'boss';
          return (
            <group
              key={ent.id}
              ref={(el) => {
                if (el) entityGroupRefs.current.set(ent.id, el);
                else entityGroupRefs.current.delete(ent.id);
              }}
              position={[ent.x, 0, ent.z]}
            >
              <mesh
                position={[0, 0.28, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
                material={isBoss ? mats.boss : mats.bridge}
              >
                <planeGeometry
                  args={isBoss ? [vp.bossW, vp.bossH] : [vp.bridgeW, vp.bridgeH]}
                />
              </mesh>
            </group>
          );
        }

        const isAir = ent.kind === 'heli' || ent.kind === 'jet' || ent.kind === 'powerup';
        const isFuel = ent.kind === 'fuel';
        const mat =
          ent.kind === 'ship'
            ? mats.ship
            : ent.kind === 'heli'
            ? mats.heli
            : ent.kind === 'jet'
            ? mats.enemyJet
            : ent.kind === 'mine'
            ? mats.mine
            : ent.kind === 'powerup'
            ? ent.powerType === 'shield'
              ? mats.powerShield
              : mats.powerSpread
            : mats.fuel;

        const yPos = isAir ? 1.8 : 0.14;
        const rotX = isAir ? -Math.PI / 2.25 : -Math.PI / 2;
        const baseSize =
          ent.kind === 'ship'
            ? 2.75
            : ent.kind === 'heli'
            ? 2.4
            : ent.kind === 'jet'
            ? 2.2
            : ent.kind === 'fuel'
            ? 2.55
            : ent.kind === 'powerup'
            ? 1.75
            : 1.55;
        const size = baseSize * vp.spriteScale;

        return (
          <group
            key={ent.id}
            ref={(el) => {
              if (el) entityGroupRefs.current.set(ent.id, el);
              else entityGroupRefs.current.delete(ent.id);
            }}
            position={[ent.x, 0, ent.z]}
          >
            {/* Sombra aérea projetada somente para unidades que voam */}
            {isAir && (
              <mesh position={[0.38, 0.04, 0.38]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[size * 0.85, size * 0.85]} />
                <meshBasicMaterial
                  map={shadowTex}
                  transparent
                  opacity={0.75}
                  depthWrite={false}
                />
              </mesh>
            )}

            {/* Sprite principal */}
            <mesh position={[0, yPos, 0]} rotation={[rotX, 0, 0]} material={mat}>
              <planeGeometry args={[size, size]} />
            </mesh>

            {isFuel && (
              <mesh position={[0, 0.25, -1.25 * vp.spriteScale]} rotation={[-Math.PI / 2.2, 0, 0]}>
                <planeGeometry args={[1.65 * vp.spriteScale, 0.58 * vp.spriteScale]} />
                <meshBasicMaterial map={fuelBadgeTex} transparent depthWrite={false} />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
};
