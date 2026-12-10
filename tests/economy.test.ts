import assert from 'node:assert/strict';
import {
  buyUpgradeLevel,
  computeDailyBonus,
  effectsOf,
  nextUpgradeCost,
  normalizeUpgrades,
  scrapForKill,
  todayIso,
  yesterdayIso,
  UPGRADE_COSTS,
  MAX_UPGRADE_LEVEL,
  type Upgrades,
} from '../src/game/economy';

type TestFn = () => void;
const tests: Array<{ name: string; fn: TestFn }> = [];
const test = (name: string, fn: TestFn) => tests.push({ name, fn });

const zero: Upgrades = { hull: 0, tank: 0, engine: 0, weapons: 0, luck: 0 };

// ---------------------------------------------------------------- compatibilidade

test('save antigo sem nenhum campo novo não explode', () => {
  // Simula exatamente o que está no localStorage de quem jogou antes da Entrega 2.
  const antigo = {
    highScores: [4500, 3200],
    controlScheme: 'drag',
    language: 'en',
    unlockedAchievements: ['a1'],
    hasSeenTutorial: true,
  };
  const u = normalizeUpgrades((antigo as { upgrades?: unknown }).upgrades);
  assert.deepEqual(u, zero, 'sem upgrades no save, tudo zerado');
});

test('save adulterado é aparado, não propaga NaN', () => {
  const u = normalizeUpgrades({
    hull: -5,
    tank: 99,
    engine: 2.9,
    weapons: 'lixo' as unknown as number,
    luck: Number.NaN,
  } as unknown as Partial<Upgrades>);
  assert.equal(u.hull, 0, 'negativo vira 0');
  assert.equal(u.tank, MAX_UPGRADE_LEVEL, 'acima do teto vira teto');
  assert.equal(u.engine, 2, 'fracionário é truncado');
  assert.equal(u.weapons, 0, 'string vira 0');
  assert.equal(u.luck, 0, 'NaN vira 0');
});

test('normalizeUpgrades aceita null, undefined e array', () => {
  for (const v of [null, undefined, [], 'x', 42]) {
    assert.deepEqual(normalizeUpgrades(v), zero);
  }
});

// ---------------------------------------------------------------- compra

test('custo do próximo nível segue a tabela', () => {
  assert.equal(nextUpgradeCost('hull', 0), 200);
  assert.equal(nextUpgradeCost('hull', 1), 600);
  assert.equal(nextUpgradeCost('hull', 2), 1800);
  assert.equal(nextUpgradeCost('hull', 3), null, 'no teto não há próximo');
});

test('compra debitа o custo e sobe um nível', () => {
  const r = buyUpgradeLevel('hull', zero, 1000);
  assert.equal(r.bought, true);
  assert.equal(r.upgrades.hull, 1);
  assert.equal(r.scrap, 1000 - UPGRADE_COSTS.hull[0]);
});

test('saldo insuficiente não compra nada', () => {
  const r = buyUpgradeLevel('hull', zero, 199);
  assert.equal(r.bought, false);
  assert.equal(r.scrap, 199, 'saldo intacto');
  assert.equal(r.upgrades.hull, 0, 'nível intacto');
});

test('compra no teto é recusada', () => {
  const noTeto: Upgrades = { ...zero, hull: MAX_UPGRADE_LEVEL };
  const r = buyUpgradeLevel('hull', noTeto, 999999);
  assert.equal(r.bought, false);
  assert.equal(r.scrap, 999999);
});

test('comprar não interfere nos outros ramos', () => {
  const r = buyUpgradeLevel('luck', { ...zero, hull: 2 }, 500);
  assert.equal(r.upgrades.hull, 2, 'hull preservado');
  assert.equal(r.upgrades.luck, 1);
});

// ---------------------------------------------------------------- sucata

test('sucata por tipo de alvo', () => {
  assert.equal(scrapForKill('ship'), 3);
  assert.equal(scrapForKill('bridge'), 25);
  assert.equal(scrapForKill('boss'), 100);
  assert.equal(scrapForKill('inexistente'), 0, 'tipo desconhecido não dá nada');
});

test('multiplicador de modo arredonda', () => {
  assert.equal(scrapForKill('ship', 1.25), 4, '3 * 1.25 = 3.75 -> 4');
  assert.equal(scrapForKill('ship', 2), 6);
});

// ---------------------------------------------------------------- efeitos

test('sem upgrade, efeitos são os de base', () => {
  const e = effectsOf(zero, 4);
  assert.equal(e.maxLives, 4);
  assert.equal(e.fuelCapacity, 100);
  assert.equal(e.speedMultiplier, 1);
  assert.equal(e.fireCooldownMultiplier, 1);
  assert.equal(e.dropRateMultiplier, 1);
});

test('upgrades compostos escalam como esperado', () => {
  const e = effectsOf({ hull: 2, tank: 1, engine: 1, weapons: 2, luck: 3 }, 4);
  assert.equal(e.maxLives, 6, '4 + 2 de casco');
  assert.ok(Math.abs(e.fuelCapacity - 120) < 0.001, '100 * 1.2');
  assert.ok(Math.abs(e.speedMultiplier - 1.15) < 0.001);
  assert.ok(Math.abs(e.fireCooldownMultiplier - 0.7225) < 0.001, '0.85^2');
  assert.ok(Math.abs(e.dropRateMultiplier - 1.331) < 0.001, '1.1^3');
});

// ---------------------------------------------------------------- bônus diário

// Data fixa para o teste não depender do relógio da máquina.
const DIA = new Date(2026, 11, 9, 10, 0, 0); // 9/dez/2026 local

test('primeiro acesso credita o dia 1', () => {
  const b = computeDailyBonus('', 0, DIA);
  assert.equal(b.alreadyClaimed, false);
  assert.equal(b.streak, 1);
  assert.equal(b.scrap, 50);
});

test('mesmo dia não credita de novo', () => {
  const b = computeDailyBonus(todayIso(DIA), 3, DIA);
  assert.equal(b.alreadyClaimed, true);
  assert.equal(b.scrap, 0);
  assert.equal(b.streak, 3, 'sequência preservada');
});

test('dia seguinte continua a sequência', () => {
  const b = computeDailyBonus(yesterdayIso(DIA), 2, DIA);
  assert.equal(b.streak, 3);
  assert.equal(b.scrap, 0, 'dia 3 dá vida extra, não sucata');
  assert.ok(b.message.includes('VIDA'), 'mensagem fala em vida');
});

test('pular um dia reinicia a sequência', () => {
  const doisDiasAtras = todayIso(new Date(2026, 11, 7, 10, 0, 0));
  const b = computeDailyBonus(doisDiasAtras, 5, DIA);
  assert.equal(b.streak, 1, 'voltou para o dia 1');
  assert.equal(b.scrap, 50);
});

test('sequência no dia 7 dá a skin', () => {
  const b = computeDailyBonus(yesterdayIso(DIA), 6, DIA);
  assert.equal(b.streak, 7);
  assert.equal(b.scrap, 0);
  assert.ok(/PINTURA|SKIN|LEND/i.test(b.message));
});

test('hojeIso usa data local, não UTC', () => {
  // 23:30 local do dia 9 é dia 10 em UTC. O bônus tem que virar à meia-noite local.
  const tarde = new Date(2026, 11, 9, 23, 30, 0);
  assert.equal(todayIso(tarde), '2026-12-09');
});

// ---------------------------------------------------------------- runner

let falhas = 0;
for (const t of tests) {
  try {
    t.fn();
    console.log(`✓ ${t.name}`);
  } catch (e) {
    falhas++;
    console.log(`✗ ${t.name}`);
    console.log(`  ${(e as Error).message}`);
  }
}
console.log(`\n${tests.length - falhas}/${tests.length} testes passaram`);
if (falhas > 0) process.exit(1);
