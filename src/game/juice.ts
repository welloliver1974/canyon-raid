/**
 * Regras de "juice" que dão para testar sem navegador.
 *
 * O desenho em si fica no HUD (CSS); aqui mora só a decisão.
 */

/**
 * Posição da seta na borda da tela quando o alvo está fora de vista.
 *
 * Entrada em coordenadas normalizadas de projeção (-1..1, como o
 * `Vector3.project` devolve); saída em fração da tela (0..1, canto superior
 * esquerdo). O grampo existe para a seta nunca encostar no canto absoluto,
 * onde ficaria ilegível.
 */
export function edgeArrowPosition(
  ndcX: number,
  ndcY: number,
  marginX = 0.06,
  marginY = 0.12,
): { x: number; y: number } {
  const x = (ndcX + 1) / 2;
  const y = (1 - ndcY) / 2;
  return {
    x: Math.min(1 - marginX, Math.max(marginX, x)),
    y: Math.min(1 - marginY, Math.max(marginY, y)),
  };
}

/**
 * Um ponto projetado está dentro da tela?
 *
 * `z >= 1` significa atrás da câmera — nesse caso o x/y projetado é espelhado e
 * não pode ser usado como direção.
 *
 * O limite é 1.0 (a borda real da viewport), não 0.9: com margem interna o alvo
 * que fica oscilando perto do horizonte faz a seta piscar, porque cada frame cai
 * de um lado do limite. Quem cuida de não encostar no canto é o grampo de
 * `edgeArrowPosition`.
 */
export function isOnScreen(ndcX: number, ndcY: number, ndcZ: number, limit = 1): boolean {
  return ndcZ < 1 && Math.abs(ndcX) < limit && Math.abs(ndcY) < limit;
}

/** Opacidade do flash de tela, a partir do valor 0..1 guardado no flightBus. */
export function flashOpacity(value: number, max = 0.55): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(max, value * max);
}

/** Decaimento do flash por delta de tempo (segundos). Chega a 0 em ~0.25 s. */
export function decayFlash(value: number, dt: number, speed = 4): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.max(0, value - Math.max(0, dt) * speed);
}

/**
 * Escolhe o FUEL mais próximo À FRENTE do caça.
 *
 * Atenção à convenção de eixo: o caça voa para -Z (`jetZ -= speed * dt`), então
 * "à frente" é `z` MENOR que o do caça. Inverter isso faz a seta apontar para
 * trás e o jogador perseguir combustível que já passou.
 *
 * `behindTolerance` permite um pequeno atraso (o FUEL que acabou de ser
 * ultrapassado ainda aparece por um instante).
 */
export interface FuelCandidate {
  x: number;
  z: number;
}

export function nearestFuelAhead<T extends FuelCandidate>(
  fuels: T[],
  jetX: number,
  jetZ: number,
  behindTolerance = 2,
): { fuel: T; distance: number } | null {
  let best: T | null = null;
  let bestDist = Infinity;

  for (const f of fuels) {
    const ahead = jetZ - f.z; // positivo = à frente (z menor)
    if (ahead < -behindTolerance) continue;
    const d = Math.hypot(f.x - jetX, ahead);
    if (d < bestDist) {
      bestDist = d;
      best = f;
    }
  }

  return best ? { fuel: best, distance: bestDist } : null;
}
