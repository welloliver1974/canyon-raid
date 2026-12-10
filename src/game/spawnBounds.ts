/**
 * Limites de spawn relativos à água VISÍVEL.
 *
 * O canal lógico do jogo (`halfWidthBase` em `riverGen`) é mais largo que a água
 * pintada na textura `canyon-river-tile.jpg`. Medição da textura: a água ocupa
 * ~38% da largura do plano e varia de 16% a 80% ao longo do comprimento.
 *
 * Consequência prática: item gerado perto da borda do canal lógico aparece na
 * tela mas cai sobre a pedra — o jogador vê, tenta pegar/atirar e não consegue.
 * Isso foi reportado em teste real no celular.
 */

/** Fração da largura do plano do rio que é água pintada. Medido, não estimado. */
export const PAINTED_WATER_FRACTION = 0.38;

/**
 * Folga: só 72% da meia-largura da água é usada para spawn. O sprite do item
 * tem tamanho próprio e encostar na borda ainda o deixa meio na pedra.
 */
export const WATER_SPAWN_SAFETY = 0.72;

export function waterSpawnHalfWidth(riverPlaneW: number): number {
  if (!Number.isFinite(riverPlaneW) || riverPlaneW <= 0) return 1.2;
  return Math.max(1.2, (riverPlaneW * PAINTED_WATER_FRACTION * WATER_SPAWN_SAFETY) / 2);
}

/**
 * Traz um deslocamento lateral para dentro da água navegável.
 *
 * Recebe o deslocamento em relação ao centro do canal (não a posição absoluta),
 * porque o rio serpenteia: o centro muda de lugar ao longo do percurso.
 */
export function clampToWater(offsetFromCenter: number, limit: number): number {
  if (!Number.isFinite(offsetFromCenter)) return 0;
  const lim = Number.isFinite(limit) && limit > 0 ? limit : 1.2;
  return Math.max(-lim, Math.min(lim, offsetFromCenter));
}
