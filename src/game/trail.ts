/**
 * Trail do jato — rastro de 18 quads atrás da aeronave.
 *
 * Regra de ouro do projeto: nada de `MeshLine`, nada de geometria nova por
 * frame. Um `InstancedMesh` de 18 instâncias fixas, atualizado no `useFrame`
 * que já existe, com matriz escrita direto. Se o FPS cair, este é o suspeito
 * número um e desligá-lo é uma linha (`enableTrail`).
 */

export const TRAIL_LENGTH = 18;

export interface TrailPoint {
  x: number;
  z: number;
  life: number;
}

/**
 * Histórico circular de posições. `decay` mata o ponto quando a vida zera, e o
 * trail encolhe sozinho quando o jato está parado (não acumula lixo na tela).
 */
export function createTrailHistory(length = TRAIL_LENGTH): TrailPoint[] {
  return Array.from({ length }, () => ({ x: 0, z: 0, life: 0 }));
}

export function pushTrailPoint(
  history: TrailPoint[],
  x: number,
  z: number,
  life = 1,
): void {
  // Descarta o mais antigo e empurra: o vetor tem tamanho fixo, então não há
  // alocação por frame nem GC no loop de render.
  for (let i = history.length - 1; i > 0; i--) {
    history[i].x = history[i - 1].x;
    history[i].z = history[i - 1].z;
    history[i].life = history[i - 1].life;
  }
  history[0].x = x;
  history[0].z = z;
  history[0].life = life;
}

export function decayTrail(history: TrailPoint[], dt: number, rate = 2.2): void {
  for (const p of history) {
    if (p.life > 0) p.life = Math.max(0, p.life - dt * rate);
  }
}

/**
 * Escala lateral do rastro no índice `i` (0 = mais novo). Afina até zero na
 * ponta para o trail não terminar em corte reto.
 */
export function trailWidth(i: number, total: number, base = 0.42): number {
  if (total <= 1) return base;
  const t = i / (total - 1);
  return base * Math.max(0, 1 - t) ** 1.4;
}
