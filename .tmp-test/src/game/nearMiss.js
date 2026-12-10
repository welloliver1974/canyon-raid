"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bankNearMiss = bankNearMiss;
/**
 * Detecção de "quase!" na margem do cânion.
 *
 * Extraído do useFrame do JetPlayer para poder ser testado sem navegador e sem
 * três.js. A regra: o jogador raspou a margem quando ainda NÃO colidiu (gap > 0),
 * mas está a menos de `window` unidades dela.
 *
 * @param jetX      posição lateral do caça
 * @param leftBankX limite esquerdo navegável
 * @param rightBankX limite direito navegável
 * @param halfWidth meia-largura de colisão do caça (0.35 no jogo)
 * @param window    distância a partir da qual conta como "quase" (0.55 no jogo)
 * @returns 'left' | 'right' | null
 */
function bankNearMiss(jetX, leftBankX, rightBankX, halfWidth = 0.35, window = 0.55) {
    const gapLeft = jetX - halfWidth - leftBankX;
    const gapRight = rightBankX - (jetX + halfWidth);
    // Colidiu: o dano é tratado em outro lugar, não é "quase".
    if (gapLeft < 0 || gapRight < 0)
        return null;
    if (gapLeft < window)
        return 'left';
    if (gapRight < window)
        return 'right';
    return null;
}
