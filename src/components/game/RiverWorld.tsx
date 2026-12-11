'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { useGameStore, BIOMES } from '@/store/gameStore';
import { flightBus } from '@/utils/flightBus';
import { createChromaSpriteMaterial } from '@/utils/chromaKeyMaterial';
import { getViewportProfile } from './riverGen';
import { RIVER_OFFSET_X, RIVER_ZOOM_X, propMinX, propScaleFactor } from '@/game/riverChannel';

const RIVER_REPEAT_Y = 5;
const CLIFF_EXT_W = 28;
const PROP_SLOTS = 28;
const PROP_STEP = 10;

/**
 * Tom dos props de cenário.
 *
 * O problema que isto resolve: as árvores/moitas das margens eram sprites
 * claros, com contorno preto, flutuando sem sombra. O jogador lia "item
 * coletável" e tentava atirar. Escurecer e dessaturar tira a leitura de objeto
 * brilhante/importante e devolve a função deles: pano de fundo.
 *
 * Contraste: coletáveis (FUEL, power-up) são claros e saturados; cenário é
 * escuro e dessaturado. Essa separação é a linguagem visual do jogo.
 */
const PROP_TINT = '#38503c';
const PROP_OPACITY = 0.82;

/** Sombra oval sob o prop, para ele "pousar" na pedra em vez de flutuar. */
function createPropShadowTexture(): THREE.CanvasTexture {
  const size = 128;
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
      size * 0.5,
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
    grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.22)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export const RiverWorld: React.FC = () => {
  const { camera, size } = useThree();
  const biome = useGameStore((s) => s.biome);
  const bCfg = BIOMES[biome];

  const [riverTileTex, canopyExtTex, propsSheetTex] = useTexture([
    '/assets/canyon-river-straight.jpg',
    '/assets/canyon-canopy-ext.jpg',
    '/assets/props-canyon-sheet.png',
  ]);

  useEffect(() => {
    riverTileTex.wrapS = THREE.ClampToEdgeWrapping;
    riverTileTex.wrapT = THREE.MirroredRepeatWrapping;
    riverTileTex.colorSpace = THREE.SRGBColorSpace;
    riverTileTex.anisotropy = 8;
    riverTileTex.needsUpdate = true;

    canopyExtTex.wrapS = THREE.MirroredRepeatWrapping;
    canopyExtTex.wrapT = THREE.MirroredRepeatWrapping;
    canopyExtTex.repeat.set(0.85, RIVER_REPEAT_Y);
    canopyExtTex.colorSpace = THREE.SRGBColorSpace;
    canopyExtTex.anisotropy = 8;
    canopyExtTex.needsUpdate = true;
  }, [riverTileTex, canopyExtTex]);

  const riverMat = useMemo(
    () =>
      createChromaSpriteMaterial(riverTileTex, {
        // Zoom por RECORTE (não escala): a água pintada ocupa ~45% da textura,
        // então sem zoom metade da tela é pedra. Esticar a arte foi testado e
        // cria emendas visíveis; recortar não.
        repeat: [RIVER_ZOOM_X, RIVER_REPEAT_Y],
        offset: [RIVER_OFFSET_X, 0],
        fade: [0.12, 0.12, 0, 0],
        useNativeAlpha: true,
      }),
    [riverTileTex],
  );

  useEffect(() => {
    riverMat.uniforms.uTint.value.set(bCfg.waterTint);
  }, [riverMat, bCfg.waterTint]);

  const propShadowTexture = useMemo(() => createPropShadowTexture(), []);

  useEffect(() => {
    return () => propShadowTexture.dispose();
  }, [propShadowTexture]);

  const propShadowMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: propShadowTexture,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    [propShadowTexture],
  );

  useEffect(() => {
    return () => propShadowMaterial.dispose();
  }, [propShadowMaterial]);

  const propMaterials = useMemo(() => {
    // Tint escuro + opacidade reduzida: cenário não compete com coletável.
    const trees = createChromaSpriteMaterial(propsSheetTex, {
      repeat: [0.5, 0.5],
      offset: [0.0, 0.5],
      tint: PROP_TINT,
      useNativeAlpha: true,
    });
    const bunker = createChromaSpriteMaterial(propsSheetTex, {
      repeat: [0.5, 0.5],
      offset: [0.0, 0.0],
      tint: PROP_TINT,
      useNativeAlpha: true,
    });
    const helipad = createChromaSpriteMaterial(propsSheetTex, {
      repeat: [0.5, 0.5],
      offset: [0.5, 0.0],
      tint: PROP_TINT,
      useNativeAlpha: true,
    });
    for (const m of [trees, bunker, helipad]) m.uniforms.uOpacity.value = PROP_OPACITY;
    return { trees, bunker, helipad };
  }, [propsSheetTex]);

  useEffect(() => {
    return () => {
      riverMat.dispose();
      Object.values(propMaterials).forEach((m) => m.dispose());
    };
  }, [riverMat, propMaterials]);

  const riverPlaneRef = useRef<THREE.Mesh>(null);
  const leftExtRef = useRef<THREE.Mesh>(null);
  const rightExtRef = useRef<THREE.Mesh>(null);
  const propMeshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const propShadowRefs = useRef<(THREE.Mesh | null)[]>([]);
  const lastFovRef = useRef<number>(46);

  const propSlotIndices = useMemo(
    () => Array.from({ length: PROP_SLOTS }, (_, i) => i),
    [],
  );

  useFrame(() => {
    const aspect = size.width / Math.max(1, size.height);
    flightBus.viewportAspect = aspect;
    const profile = getViewportProfile(aspect);

    // Atualiza FOV da câmera apenas quando a faixa de tela mudar (celular / tablet / desktop)
    if (
      camera instanceof THREE.PerspectiveCamera &&
      Math.abs(lastFovRef.current - profile.camFov) > 0.1
    ) {
      lastFovRef.current = profile.camFov;
      camera.fov = profile.camFov;
      camera.updateProjectionMatrix();
    }

    const centerZ = flightBus.jetZ - profile.riverPlaneL * 0.2;
    const overlapX = profile.riverPlaneW * 0.11;
    const extCenterX = profile.riverPlaneW / 2 + CLIFF_EXT_W / 2 - overlapX;

    if (riverPlaneRef.current) {
      riverPlaneRef.current.position.z = centerZ;
      riverPlaneRef.current.scale.set(profile.riverPlaneW, profile.riverPlaneL, 1);
    }
    if (leftExtRef.current) {
      leftExtRef.current.position.set(-extCenterX, 0, centerZ);
      leftExtRef.current.scale.set(CLIFF_EXT_W, profile.riverPlaneL, 1);
    }
    if (rightExtRef.current) {
      rightExtRef.current.position.set(extCenterX, 0, centerZ);
      rightExtRef.current.scale.set(CLIFF_EXT_W, profile.riverPlaneL, 1);
    }

    const syncedOffsetY = -(centerZ / profile.riverPlaneL) * RIVER_REPEAT_Y;
    riverMat.uniforms.uOffset.value.y = syncedOffsetY;
    canopyExtTex.offset.y = syncedOffsetY;

    // Props costeiros FORA da água visível.
    //
    // Antes: `propMinX = riverPlaneW * 0.39`, calibrado para a água estreita de
    // então (que ia até 0.225 do plano). Depois do recorte a água chega a 0.40,
    // então 0.39 caía DENTRO do rio: árvores e moitas apareciam boiando na água
    // e o jogador tentava pegá-las. Agora o limite deriva da largura visível.
    const larguraMinProp = propMinX(profile.riverPlaneW);
    const basePropIdx = Math.floor(flightBus.jetZ / PROP_STEP);
    const escalaProp = propScaleFactor(profile.riverPlaneW);
    for (let i = 0; i < PROP_SLOTS; i++) {
      const mesh = propMeshRefs.current[i];
      if (!mesh) continue;
      const sliceIdx = basePropIdx + 2 - i;
      const z = sliceIdx * PROP_STEP;
      const hash = (Math.abs(sliceIdx) * 2654435761) >>> 0;

      const sombra = propShadowRefs.current[i];
      if (Math.abs(sliceIdx) % 2 === 0) {
        mesh.visible = true;
        const isLeft = (hash & 1) === 0;
        // Ancoramento: empurra para fora e aumenta a escala, para o sprite ser
        // cortado pela borda da tela. Objeto cortado pela borda não parece item
        // coletável — é o mesmo truque que o cenário 2D usa em mato de beirada.
        const offsetOut = ((hash >> 2) % 4) * 1.15 * escalaProp;
        const ancoragem = 0.9 * escalaProp;
        const xPos = isLeft
          ? -(larguraMinProp + offsetOut + ancoragem)
          : larguraMinProp + offsetOut + ancoragem;
        const roll = (hash >> 5) % 10;
        let tamanho = 3.4;
        if (roll < 7) {
          mesh.material = propMaterials.trees;
          tamanho = 3.4;
        } else if (roll === 7) {
          mesh.material = propMaterials.bunker;
          tamanho = 2.5;
        } else {
          mesh.material = propMaterials.helipad;
          tamanho = 2.6;
        }
        const escala = tamanho * 1.25;
        mesh.scale.set(escala, escala, 1);
        mesh.position.set(xPos, 0.65, z);
        mesh.rotation.set(-Math.PI / 2.2, 0, 0);

        if (sombra) {
          sombra.visible = true;
          sombra.position.set(xPos, 0.06, z);
          sombra.rotation.set(-Math.PI / 2, 0, 0);
          // Sombra mais larga que alta: sugere base apoiada, não objeto deitado.
          const sombraEsc = escala * 1.15;
          sombra.scale.set(sombraEsc, sombraEsc * 0.8, 1);
        }
      } else {
        mesh.visible = false;
        if (sombra) sombra.visible = false;
      }
    }

    // Câmera 2.5D adaptada para manter as margens visíveis em Celular, Tablet e Windows
    const shakeX = (Math.random() - 0.5) * flightBus.shake;
    const shakeY = (Math.random() - 0.5) * flightBus.shake;

    camera.position.x =
      THREE.MathUtils.lerp(camera.position.x, flightBus.jetX * 0.12, 0.12) + shakeX;
    camera.position.y = profile.camY + shakeY;
    camera.position.z = flightBus.jetZ + profile.camZOffset;
    camera.lookAt(flightBus.jetX * 0.08, 0, flightBus.jetZ - profile.camLookAhead);
  });

  return (
    <group>
      <color attach="background" args={[bCfg.skyColor]} />
      <fogExp2 attach="fog" args={[bCfg.fogColor, 0.0058]} />

      <ambientLight intensity={1.15} color={bCfg.lightColor} />
      <directionalLight
        position={[12, 26, 14]}
        intensity={bCfg.lightIntensity}
        color={bCfg.lightColor}
      />

      {/* Extensões laterais de selva sombreada sob as bordas com fade */}
      <mesh
        ref={leftExtRef}
        position={[-35.8, 0, -56]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[CLIFF_EXT_W, 280, 1]}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={canopyExtTex} color={bCfg.bankTint} />
      </mesh>
      <mesh
        ref={rightExtRef}
        position={[35.8, 0, -56]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[CLIFF_EXT_W, 280, 1]}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={canopyExtTex} color={bCfg.bankTint} />
      </mesh>

      {/* Cenário Principal adaptativo (canyon-river-tile.jpg) */}
      <mesh
        ref={riverPlaneRef}
        position={[0, 0.02, -56]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[56, 280, 1]}
        material={riverMat}
      >
        <planeGeometry args={[1, 1]} />
      </mesh>

      {/* Sombras dos props: dão base ao objeto, tiram a leitura de "flutuando" */}
      {propSlotIndices.map((idx) => (
        <mesh
          key={`prop-shadow-${idx}`}
          ref={(el) => {
            propShadowRefs.current[idx] = el;
          }}
          visible={false}
          material={propShadowMaterial}
        >
          <planeGeometry args={[1, 1]} />
        </mesh>
      ))}

      {/* Props Ilustrados nas Bordas Externas */}
      {propSlotIndices.map((idx) => (
        <mesh
          key={`prop-${idx}`}
          ref={(el) => {
            propMeshRefs.current[idx] = el;
          }}
          visible={false}
          material={propMaterials.trees}
        >
          <planeGeometry args={[1, 1]} />
        </mesh>
      ))}
    </group>
  );
};
