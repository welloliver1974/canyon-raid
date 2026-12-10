import { flightBus } from '@/utils/flightBus';

import { channelHalfWidth } from '@/game/riverChannel';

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
  dragSpanX: 0, // derivado do canal, ver getViewportProfile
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
  dragSpanX: 0, // derivado do canal, ver getViewportProfile
  jetLateralSpeed: 13.2,
  spriteScale: 1.08,
};

/**
 * Alcance lateral do caça, derivado da meia-largura do canal.
 *
 * Antes era um número solto (`dragSpanX: 7.6` no celular) enquanto o canal
 * navegável podia ter 6.8 de meia-largura — o jogador encostava na margem
 * antes de chegar na água, e item perto da borda ficava fora de alcance.
 * Derivar garante que o caça cobre a largura inteira do rio.
 */
export function dragSpanFor(profile: ViewportProfile): number {
  return channelHalfWidth(profile.riverPlaneW) * 0.95;
}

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
  dragSpanX: 0, // derivado do canal, ver getViewportProfile
  jetLateralSpeed: 11.4,
  spriteScale: 1.22,
};

/**
 * Seleciona enquadramento e largura do rio proporcionais para Desktop, Tablet e Celular Retrato,
 * garantindo que ambas as margens do cânion apareçam inteiras sem cortes laterais.
 */
export function getViewportProfile(aspect = flightBus.viewportAspect): ViewportProfile {
  const base =
    aspect >= 1.25
      ? DESKTOP_PROFILE
      : aspect >= 0.68
        ? TABLET_PORTRAIT_PROFILE
        : PHONE_PORTRAIT_PROFILE;
  // O alcance lateral é derivado do canal visível a cada chamada: assim ele
  // acompanha qualquer mudança de largura do rio sem virar número solto.
  return { ...base, dragSpanX: dragSpanFor(base) };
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

  // O canal agora é DERIVADO da água visível na textura (ver riverChannel.ts).
  // Antes daqui saía um serpenteio com senoide própria, que nunca coincidia com
  // a água desenhada: item gerado no canal caía na pedra.
  //
  // O aperto por dificuldade é aplicado na MESMA largura que o jogador vê, então
  // o rio continua estreitando a cada setor — só que agora o que aperta é o que
  // está na tela.
  const aperto = Math.min(0.22, (Math.max(1, sector) - 1) * 0.022);
  const halfWidth = channelHalfWidth(profile.riverPlaneW) * (1 - aperto);

  return {
    z,
    leftBankX: -halfWidth,
    rightBankX: halfWidth,
    isBridgeZone,
  };
}
