import { flightBus } from '@/utils/flightBus';

export interface RiverSlice {
  z: number;
  leftBankX: number;
  rightBankX: number;
  isBridgeZone: boolean;
}

export interface ViewportProfile {
  riverPlaneW: number;
  riverPlaneL: number;
  halfWidthBase: number;
  bridgeW: number;
  bridgeH: number;
  bossW: number;
  bossH: number;
  camY: number;
  camZOffset: number;
  camLookAhead: number;
  camFov: number;
  dragSpanX: number;
  jetLateralSpeed: number;
  spriteScale: number;
}

export const CHANNEL_HALF_LIMIT = 28.0;
export const SECTOR_LENGTH = 180;

const DESKTOP_PROFILE: ViewportProfile = {
  riverPlaneW: 56,
  riverPlaneL: 280,
  halfWidthBase: 12.9,
  bridgeW: 30.0,
  bridgeH: 5.2,
  bossW: 16.5,
  bossH: 6.2,
  camY: 23.6,
  camZOffset: 13.5,
  camLookAhead: 11.4,
  camFov: 46,
  dragSpanX: 13.5,
  jetLateralSpeed: 15.8,
  spriteScale: 1.0,
};

const TABLET_PORTRAIT_PROFILE: ViewportProfile = {
  riverPlaneW: 40,
  riverPlaneL: 200,
  halfWidthBase: 9.2,
  bridgeW: 22.0,
  bridgeH: 5.0,
  bossW: 13.6,
  bossH: 5.5,
  camY: 31.0,
  camZOffset: 15.0,
  camLookAhead: 12.0,
  camFov: 52,
  dragSpanX: 9.8,
  jetLateralSpeed: 13.2,
  spriteScale: 1.08,
};

const PHONE_PORTRAIT_PROFILE: ViewportProfile = {
  riverPlaneW: 29,
  riverPlaneL: 145,
  halfWidthBase: 6.8,
  bridgeW: 17.5,
  bridgeH: 4.5,
  bossW: 11.8,
  bossH: 4.9,
  camY: 41.0,
  camZOffset: 17.5,
  camLookAhead: 13.0,
  camFov: 58,
  dragSpanX: 7.6,
  jetLateralSpeed: 11.4,
  spriteScale: 1.22,
};

/**
 * Seleciona enquadramento e largura do rio proporcionais para Desktop, Tablet e Celular Retrato,
 * garantindo que ambas as margens do cânion apareçam inteiras sem cortes laterais.
 */
export function getViewportProfile(aspect = flightBus.viewportAspect): ViewportProfile {
  if (aspect >= 1.25) return DESKTOP_PROFILE;
  if (aspect >= 0.68) return TABLET_PORTRAIT_PROFILE;
  return PHONE_PORTRAIT_PROFILE;
}

/**
 * Calcula determinísticamente as margens navegáveis alinhadas à água
 * real de canyon-river-tile.jpg para o perfil de tela atual.
 */
export function sampleRiverAtZ(
  z: number,
  sector: number,
  aspect = flightBus.viewportAspect,
): RiverSlice {
  const profile = getViewportProfile(aspect);
  const dist = Math.max(0, -z);
  const localDist = dist % SECTOR_LENGTH;
  const isBridgeZone = localDist > SECTOR_LENGTH - 18 || localDist < 6;

  const scaleFactor = profile.halfWidthBase / DESKTOP_PROFILE.halfWidthBase;
  const difficultyShrink = Math.min(1.4, (sector - 1) * 0.14) * scaleFactor;
  const wave = Math.sin(dist * 0.018 + sector * 1.4) * 0.75 * scaleFactor;
  const centerShift = Math.sin(dist * 0.012) * 0.65 * scaleFactor;

  const minHalf = profile.halfWidthBase * 0.8;
  const halfWidth = Math.max(minHalf, profile.halfWidthBase - difficultyShrink + wave);

  return {
    z,
    leftBankX: centerShift - halfWidth,
    rightBankX: centerShift + halfWidth,
    isBridgeZone,
  };
}
