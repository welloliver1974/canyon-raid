/**
 * Fonte única de verdade da largura do rio.
 *
 * Histórico do problema (reportado duas vezes jogando no celular: "itens fora do
 * leito, não consigo pegar nem atirar" e "leito do rio estreito"):
 *
 * A textura do rio serpenteava (`canyon-river-tile.jpg`) e o canal lógico
 * (`sampleRiverAtZ`) serpenteava com OUTRA fórmula. Os dois nunca coincidiam, e
 * ainda por cima o canal lógico era 21-23% mais largo que a água pintada. Item
 * gerado no canal caía na pedra; o jogador via o item e não alcançava.
 *
 * Correção: a textura passou a ser a faixa reta e estável
 * (`canyon-river-straight.jpg`: água com 52% da largura, centro em 50,5%,
 * variação de só 1,4%). A largura visível é ampliada por recorte (`ZOOM`) e o
 * canal lógico passa a ser DERIVADO dela. Não há mais duas geometrias.
 */

/** Fração da largura da textura reta que é água. Medido, não estimado. */
export const TEX_WATER_FRACTION = 0.523;

/** Centro da água na textura reta. Medido. */
export const TEX_WATER_CENTER = 0.505;

/**
 * Recorte horizontal (`repeat.x`). Com 1.0 apareceria a água em 52% da largura
 * do plano — foi o que gerou a queixa de leito estreito. Com 0.65 a água passa
 * a ocupar ~80% do plano, sem esticar a arte.
 */
export const RIVER_ZOOM_X = 0.65;

/** Offset em u que centra a água recortada no plano. */
export const RIVER_OFFSET_X = TEX_WATER_CENTER - RIVER_ZOOM_X / 2;

/** Fração do plano do rio que é água depois do recorte. */
export const VISIBLE_WATER_FRACTION = Math.min(1, TEX_WATER_FRACTION / RIVER_ZOOM_X);

/**
 * Meia-largura navegável, em unidades de mundo.
 *
 * `safety` fica abaixo de 1 porque o sprite de cada item tem tamanho próprio:
 * encostar na borda da água ainda deixa metade do sprite sobre a pedra.
 */
export function channelHalfWidth(riverPlaneW: number, safety = 0.86): number {
  if (!Number.isFinite(riverPlaneW) || riverPlaneW <= 0) return 1.2;
  return Math.max(1.2, (riverPlaneW * VISIBLE_WATER_FRACTION * safety) / 2);
}

/** Traz um deslocamento lateral para dentro do canal navegável. */
export function clampToWater(offsetFromCenter: number, limit: number): number {
  if (!Number.isFinite(offsetFromCenter)) return 0;
  const lim = Number.isFinite(limit) && limit > 0 ? limit : 1.2;
  return Math.max(-lim, Math.min(lim, offsetFromCenter));
}

/**
 * Distância mínima do centro em que props DECORATIVOS (árvores, moitas,
 * bunkers) podem ficar.
 *
 * Antes era `plano * 0.39`, calibrado para a água estreita de então (que ia até
 * 0.225 do plano). Depois do recorte a água chega a 0.4025, então 0.39 caía
 * DENTRO do rio: vegetação aparecia boiando na água e parecia coletável — o
 * jogador tentava pegar e não conseguia.
 */
export function propMinX(riverPlaneW: number): number {
  if (!Number.isFinite(riverPlaneW) || riverPlaneW <= 0) return 1;
  return (VISIBLE_WATER_FRACTION / 2) * riverPlaneW + riverPlaneW * 0.055;
}

/** Escala dos props, proporcional ao plano do rio. */
export function propScaleFactor(riverPlaneW: number): number {
  if (!Number.isFinite(riverPlaneW) || riverPlaneW <= 0) return 1;
  return riverPlaneW / 56;
}
