/**
 * Regras de economia da Entrega 2 (sucata, upgrades e bônus diário).
 *
 * Tudo aqui é função pura, sem React e sem localStorage, para poder ser testado
 * de verdade — o resto do store é só cola entre estas funções e o estado.
 */

export type UpgradeBranch = 'hull' | 'tank' | 'engine' | 'weapons' | 'luck';
export type Upgrades = Record<UpgradeBranch, number>;

export const MAX_UPGRADE_LEVEL = 3;

/** Custo de cada nível, por ramo. Índice 0 = comprar o nível 1. */
export const UPGRADE_COSTS: Record<UpgradeBranch, readonly [number, number, number]> = {
  hull: [200, 600, 1800],
  tank: [150, 450, 1350],
  engine: [250, 750, 2250],
  weapons: [300, 900, 2700],
  luck: [100, 300, 900],
};

/** Sucata por tipo de alvo. `fuel` e `powerup` dão pouco: são coleta, não abate. */
export const SCRAP_PER_KILL: Record<string, number> = {
  ship: 3,
  heli: 4,
  jet: 6,
  mine: 2,
  bridge: 25,
  boss: 100,
  fuel: 1,
  powerup: 5,
};

const EMPTY_UPGRADES: Upgrades = { hull: 0, tank: 0, engine: 0, weapons: 0, luck: 0 };

/**
 * Normaliza upgrades vindos do disco.
 *
 * Save antigo traz `undefined`; save adulterado pode trazer negativo, fracionário
 * ou string. Nada disso pode virar NaN dentro do jogo, então tudo é aparado aqui.
 */
export function normalizeUpgrades(raw: unknown): Upgrades {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_UPGRADES };
  const out: Upgrades = { ...EMPTY_UPGRADES };
  for (const k of Object.keys(out) as UpgradeBranch[]) {
    const v = Number((raw as Record<string, unknown>)[k]);
    out[k] = Number.isFinite(v) ? Math.max(0, Math.min(MAX_UPGRADE_LEVEL, Math.floor(v))) : 0;
  }
  return out;
}

/** Custo do próximo nível, ou null se já está no máximo. */
export function nextUpgradeCost(branch: UpgradeBranch, level: number): number | null {
  if (level >= MAX_UPGRADE_LEVEL) return null;
  return UPGRADE_COSTS[branch][Math.max(0, Math.floor(level))];
}

/**
 * Tenta comprar um nível. Não altera nada se não houver saldo ou se já estiver
 * no máximo — devolve o estado resultante para o chamador aplicar.
 */
export function buyUpgradeLevel(
  branch: UpgradeBranch,
  upgrades: Upgrades,
  scrap: number,
): { upgrades: Upgrades; scrap: number; bought: boolean } {
  const level = upgrades[branch] ?? 0;
  const cost = nextUpgradeCost(branch, level);
  if (cost === null || scrap < cost) {
    return { upgrades, scrap, bought: false };
  }
  return {
    upgrades: { ...upgrades, [branch]: level + 1 },
    scrap: scrap - cost,
    bought: true,
  };
}

/** Sucata de um abate, já com o multiplicador do modo aplicado. */
export function scrapForKill(kind: string, modeMultiplier = 1): number {
  const base = SCRAP_PER_KILL[kind] ?? 0;
  return Math.max(0, Math.round(base * modeMultiplier));
}

/**
 * Efeitos dos upgrades. Tudo derivado de `level`, sem estado extra:
 * um upgrade só muda de comportamento quando o nível muda.
 */
export interface UpgradeEffects {
  maxLives: number;
  fuelCapacity: number;
  speedMultiplier: number;
  fireCooldownMultiplier: number;
  dropRateMultiplier: number;
}

export function effectsOf(upgrades: Upgrades, baseLives: number): UpgradeEffects {
  return {
    maxLives: baseLives + (upgrades.hull ?? 0),
    // +20% de capacidade por nível, composto.
    fuelCapacity: 100 * Math.pow(1.2, upgrades.tank ?? 0),
    // +15% de velocidade por nível, composto.
    speedMultiplier: Math.pow(1.15, upgrades.engine ?? 0),
    // -15% de recarga por nível.
    fireCooldownMultiplier: Math.pow(0.85, upgrades.weapons ?? 0),
    // +10% de chance de drop por nível.
    dropRateMultiplier: Math.pow(1.1, upgrades.luck ?? 0),
  };
}

/** Data de hoje em ISO local (YYYY-MM-DD), sem depender de UTC. */
export function todayIso(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Data anterior em ISO local, para detectar sequência quebrada. */
export function yesterdayIso(now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return todayIso(d);
}

export interface DailyBonus {
  /** Novo valor de loginStreak (1..7). */
  streak: number;
  /** Sucata creditada neste dia (0 quando a recompensa não é sucata). */
  scrap: number;
  /** Texto curto para o menu. */
  message: string;
  /** true quando o bônus já foi coletado hoje e nada deve ser creditado. */
  alreadyClaimed: boolean;
}

const DAILY_SCRAP = [50, 75, 0, 150, 200, 300, 0];

/**
 * Calcula o bônus diário.
 *
 * Regras:
 * - mesmo dia => alreadyClaimed, streak inalterado
 * - dia seguinte ao último => streak + 1 (resetando em 8)
 * - qualquer outro caso (primeira vez, ou pulou um dia) => streak = 1
 *
 * O dia 3 dá vida extra e o dia 7 dá skin — por isso `scrap` é 0 neles; o
 * chamador aplica o efeito específico.
 */
export function computeDailyBonus(
  lastLoginDate: string,
  currentStreak: number,
  now = new Date(),
): DailyBonus {
  const today = todayIso(now);

  if (lastLoginDate === today) {
    return {
      streak: currentStreak,
      scrap: 0,
      message: '',
      alreadyClaimed: true,
    };
  }

  const continuou = lastLoginDate === yesterdayIso(now);
  let streak = continuou ? Math.min(7, currentStreak + 1) : 1;
  if (streak < 1) streak = 1;

  const scrap = DAILY_SCRAP[streak - 1] ?? 0;
  const message =
    scrap > 0
      ? `BÔNUS DIÁRIO · DIA ${streak} · +${scrap} SUCATA`
      : streak === 3
        ? `BÔNUS DIÁRIO · DIA 3 · +1 VIDA NA PRÓXIMA MISSÃO`
        : `BÔNUS DIÁRIO · DIA 7 · PINTURA LENDÁRIA LIBERADA`;

  return { streak, scrap, message, alreadyClaimed: false };
}
