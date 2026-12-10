/**
 * Regras de combate inimigo — funções puras, testáveis sem navegador.
 *
 * Motivo de existir: até aqui NENHUM inimigo atirava (`spawnBullet(..., true)`
 * não era chamado em lugar nenhum). O jogador só perdia vida por colisão
 * direta, o que tira toda a tensão de distância do shooter: dava para ficar
 * parado no centro do rio e não acontecia nada.
 */

export type ShootingKind = 'heli' | 'jet' | 'boss';

/** Inimigo só atira quando está À FRENTE do caça e já entrou no alcance. */
export const FIRE_RANGE_MIN = 6;
export const FIRE_RANGE_MAX = { heli: 58, jet: 46, boss: 78 } as const;

/**
 * Intervalo de tiro em segundos. Encurta com o setor, com piso para não virar
 * parede de projétil impossível.
 */
export function enemyFireInterval(kind: ShootingKind, sector: number): number {
  const raw = Number.isFinite(sector) ? Math.floor(sector) : 1;
  const s = Math.max(1, raw);
  const step = kind === 'boss' ? 0.06 : kind === 'jet' ? 0.09 : 0.07;
  const floor = kind === 'boss' ? 1.15 : kind === 'jet' ? 0.85 : 1.0;
  const base = kind === 'boss' ? 2.6 : kind === 'jet' ? 1.7 : 2.2;
  return Math.max(floor, base - (s - 1) * step);
}

/**
 * Decide se o inimigo deve disparar neste instante.
 *
 * `distAhead` é `jetZ - entZ` no eixo do jogo (o caça voa para -Z, então
 * "à frente" é z menor e a distância positiva).
 */
export function shouldEnemyFire(
  kind: ShootingKind,
  sector: number,
  distAhead: number,
  cooldown: number,
): boolean {
  if (!Number.isFinite(distAhead) || !Number.isFinite(cooldown)) return false;
  if (cooldown > 0) return false;
  const max = FIRE_RANGE_MAX[kind] ?? FIRE_RANGE_MAX.heli;
  return distAhead > FIRE_RANGE_MIN && distAhead < max;
}

/**
 * Velocidade lateral do projétil inimigo, para tentar acertar o caça.
 *
 * Mira com antecipação parcial (0.6) e limita o ângulo: munição que persegue
 * 100% é injusta de esquivar, e reta é fácil demais.
 */
export function aimVx(
  fromX: number,
  toX: number,
  distAhead: number,
  bulletSpeed: number,
  leadFactor = 0.6,
  maxDrift = 0.55,
): number {
  if (!Number.isFinite(distAhead) || distAhead <= 0) return 0;
  const timeToReach = distAhead / Math.max(1, bulletSpeed);
  const dx = (toX - fromX) * Math.min(1, leadFactor / Math.max(0.001, timeToReach));
  const drift = dx / Math.max(0.001, timeToReach);
  const maxAbs = bulletSpeed * maxDrift;
  return Math.max(-maxAbs, Math.min(maxAbs, drift));
}

/** HP do chefe: endurece a cada aparição, com teto para não virar saco de pancada. */
export function bossHpForSector(sector: number): number {
  const appearances = Math.floor(Math.max(1, sector) / 4);
  return Math.min(30, 12 + (appearances - 1) * 3);
}

/** Quantidade de projéteis no leque do chefe. */
export function bossFanCount(sector: number): number {
  const appearances = Math.floor(Math.max(1, sector) / 4);
  return Math.min(7, 3 + Math.floor((appearances - 1) / 2));
}

/**
 * Offsets de uma formação em V aberta para trás — a asa esquerda e a direita
 * entram juntas, o que dá leitura de "esquadrilha" em vez de inimigos soltos.
 */
export function vFormation(
  count: number,
  spacing = 3.2,
  depth = 2.6,
): Array<{ x: number; z: number }> {
  const n = Math.max(1, Math.min(7, Math.floor(count)));
  if (n === 1) return [{ x: 0, z: 0 }];
  const slots: Array<{ x: number; z: number }> = [];
  // Primeiro o líder no centro, depois as asas alternando.
  slots.push({ x: 0, z: 0 });
  let wing = 1;
  while (slots.length < n) {
    slots.push({ x: -wing * spacing, z: wing * depth });
    if (slots.length < n) slots.push({ x: wing * spacing, z: wing * depth });
    wing += 1;
  }
  return slots;
}

/**
 * Padrão de tiro do chefe, alternando por aparição: leque reto, leque mirado,
 * e "cortina" (leque largo com cadência menor).
 */
export type BossPattern = 'fan' | 'aimed' | 'curtain';

export function bossPatternFor(sector: number, volley: number): BossPattern {
  const appearances = Math.floor(Math.max(1, sector) / 4);
  if (appearances % 3 === 0) return 'curtain';
  return volley % 2 === 0 ? 'aimed' : 'fan';
}

/**
 * Volumetria de uma salva inimiga: quantos projéteis e com que desvio lateral e
 * que abertura. Devolve offsets relativos — quem desenha decide a origem.
 *
 * O leque do chefe abre bem (0.34 de velocidade); o tiro simples de heli/jet
 * vai quase reto, com o desvio de mira calculado à parte por `aimVx`.
 */
export function createEnemyVolley(
  kind: ShootingKind,
  sector: number,
  volley: number,
  bulletSpeed: number,
): Array<{ offsetX: number; vx: number }> {
  if (kind !== 'boss') {
    return [{ offsetX: 0, vx: 0 }];
  }
  const pattern = bossPatternFor(sector, volley);
  const count = pattern === 'curtain' ? bossFanCount(sector) + 2 : bossFanCount(sector);
  const speed = Math.max(1, bulletSpeed);
  const spread = pattern === 'curtain' ? 0.42 : 0.34;
  const out: Array<{ offsetX: number; vx: number }> = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1) - 0.5; // -0.5 .. 0.5
    out.push({ offsetX: t * 2.4, vx: t * 2 * spread * speed });
  }
  return out;
}
