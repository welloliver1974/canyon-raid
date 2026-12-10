import assert from 'node:assert/strict';
import {
  FIRE_RANGE_MIN,
  FIRE_RANGE_MAX,
  aimVx,
  bossFanCount,
  bossHpForSector,
  bossPatternFor,
  enemyFireInterval,
  shouldEnemyFire,
  vFormation,
} from '../src/game/combat';

type TestFn = () => void;
const tests: Array<{ name: string; fn: TestFn }> = [];
const test = (name: string, fn: TestFn) => tests.push({ name, fn });

// ------------------------------------------------------------ cadência de tiro

test('cadência encurta com o setor', () => {
  const s1 = enemyFireInterval('heli', 1);
  const s6 = enemyFireInterval('heli', 6);
  assert.ok(s6 < s1, `setor 6 deveria atirar mais rápido que 1 (${s6} vs ${s1})`);
});

test('cadência nunca desce abaixo do piso', () => {
  const pisoHeli = 1.0;
  const pisoJet = 0.85;
  const pisoBoss = 1.15;
  for (const setor of [1, 5, 10, 40, 200]) {
    assert.ok(enemyFireInterval('heli', setor) >= pisoHeli);
    assert.ok(enemyFireInterval('jet', setor) >= pisoJet);
    assert.ok(enemyFireInterval('boss', setor) >= pisoBoss);
  }
});

test('cadência sobrevive a setor inválido', () => {
  for (const valor of [0, -3, 1.7, NaN]) {
    const r = enemyFireInterval('heli', valor as number);
    assert.ok(Number.isFinite(r) && r > 0, `setor ${String(valor)} gerou ${r}`);
  }
});

// ------------------------------------------------------------ gatilho de tiro

test('não atira com cooldown ativo', () => {
  assert.equal(shouldEnemyFire('heli', 1, 30, 0.4), false);
});

test('não atira antes de entrar no alcance mínimo', () => {
  assert.equal(shouldEnemyFire('heli', 1, FIRE_RANGE_MIN - 1, 0), false);
  assert.equal(shouldEnemyFire('heli', 1, FIRE_RANGE_MIN, 0), false);
});

test('atira na distância de combate', () => {
  assert.equal(shouldEnemyFire('heli', 1, 30, 0), true);
});

test('não atira além do alcance da categoria', () => {
  assert.equal(shouldEnemyFire('jet', 1, FIRE_RANGE_MAX.jet + 1, 0), false);
  assert.equal(shouldEnemyFire('boss', 1, FIRE_RANGE_MAX.boss - 1, 0), true);
});

test('alvo atrás do caça não dispara', () => {
  // distAhead negativo = inimigo já passou
  assert.equal(shouldEnemyFire('heli', 1, -20, 0), false);
});

test('gatilho rejeita NaN em vez de disparar', () => {
  assert.equal(shouldEnemyFire('heli', 1, NaN, 0), false);
  assert.equal(shouldEnemyFire('heli', 1, 30, NaN), false);
});

// ------------------------------------------------------------------- mira

test('alvo alinhado devolve desvio zero', () => {
  assert.equal(aimVx(0, 0, 30, 40), 0);
});

test('desvio respeita o teto de 55% da velocidade', () => {
  const speed = 40;
  const vx = aimVx(-20, 20, 5, speed);
  assert.ok(Math.abs(vx) <= speed * 0.55 + 1e-9, `vx ${vx} estourou o teto`);
});

test('mira não antecipa 100%: caça longe gera desvio menor que a distância', () => {
  const speed = 40;
  const vx = aimVx(0, 10, 40, speed);
  // 40 unidades a 40 u/s = 1 s de voo; drift cheio seria 10.
  assert.ok(Math.abs(vx) < 10, `desvio ${vx} não foi atenuado`);
});

test('alvo atrás não gera velocidade lateral', () => {
  assert.equal(aimVx(0, 10, -5, 40), 0);
  assert.equal(aimVx(0, 10, 0, 40), 0);
});

// ------------------------------------------------------------------- chefe

test('chefe fica mais forte a cada aparição', () => {
  assert.equal(bossHpForSector(4), 12);
  assert.equal(bossHpForSector(8), 15);
  assert.ok(bossHpForSector(16) > bossHpForSector(8));
});

test('HP do chefe tem teto', () => {
  assert.ok(bossHpForSector(400) <= 30);
});

test('leque do chefe cresce e tem teto', () => {
  assert.equal(bossFanCount(4), 3);
  assert.ok(bossFanCount(400) <= 7);
  assert.ok(bossFanCount(400) >= 3);
});

test('padrão do chefe varia e é sempre válido', () => {
  const vistos = new Set<string>();
  for (let setor = 4; setor <= 60; setor += 4) {
    for (let volley = 0; volley < 4; volley++) {
      const p = bossPatternFor(setor, volley);
      assert.ok(['fan', 'aimed', 'curtain'].includes(p));
      vistos.add(p);
    }
  }
  assert.ok(vistos.size >= 2, 'o chefe deveria alternar de padrão');
});

// --------------------------------------------------------------- formação

test('formação de 1 é o líder no centro', () => {
  assert.deepEqual(vFormation(1), [{ x: 0, z: 0 }]);
});

test('formação em V abre em asas simétricas', () => {
  const slots = vFormation(5, 3, 2);
  assert.equal(slots.length, 5);
  assert.deepEqual(slots[0], { x: 0, z: 0 });
  assert.equal(slots[1].x, -3);
  assert.equal(slots[2].x, 3);
  assert.equal(slots[3].x, -6);
  assert.equal(slots[4].x, 6);
  // As asas ficam atrás do líder (z positivo = mais perto do jogador)
  assert.ok(slots[1].z > slots[0].z);
});

test('formação limita quantidade absurda', () => {
  assert.ok(vFormation(99).length <= 7);
  assert.ok(vFormation(0).length >= 1);
});

// --------------------------------------------------------------- execução

let falhou = 0;
for (const { name, fn } of tests) {
  try {
    fn();
    console.log(`  ok  ${name}`);
  } catch (err) {
    falhou += 1;
    console.error(`  FAIL ${name}`);
    console.error(`       ${(err as Error).message}`);
  }
}
console.log(`\n${tests.length - falhou}/${tests.length} passaram`);
if (falhou > 0) process.exit(1);
