import assert from 'node:assert/strict';
import {
  TRAIL_LENGTH,
  createTrailHistory,
  decayTrail,
  pushTrailPoint,
  trailWidth,
} from '../src/game/trail';

type TestFn = () => void;
const tests: Array<{ name: string; fn: TestFn }> = [];
const test = (name: string, fn: TestFn) => tests.push({ name, fn });

test('histórico nasce do tamanho pedido e vazio', () => {
  const h = createTrailHistory(10);
  assert.equal(h.length, 10);
  assert.ok(h.every((p) => p.life === 0));
});

test('tamanho padrão é o do instanced mesh', () => {
  assert.equal(createTrailHistory().length, TRAIL_LENGTH);
});

test('novo ponto entra na frente e empurra o resto', () => {
  const h = createTrailHistory(3);
  pushTrailPoint(h, 1, -5);
  assert.deepEqual([h[0].x, h[0].z], [1, -5]);
  pushTrailPoint(h, 2, -9);
  assert.deepEqual([h[0].x, h[0].z], [2, -9]);
  assert.deepEqual([h[1].x, h[1].z], [1, -5]);
});

test('histórico nunca cresce acima do tamanho fixo', () => {
  const h = createTrailHistory(5);
  for (let i = 0; i < 200; i++) pushTrailPoint(h, i, -i);
  assert.equal(h.length, 5);
  assert.equal(h[0].x, 199, 'o mais novo fica na posição 0');
});

test('decay mata o ponto em vez de deixar vida negativa', () => {
  const h = createTrailHistory(2);
  pushTrailPoint(h, 0, 0, 1);
  decayTrail(h, 10, 2.2);
  assert.equal(h[0].life, 0);
});

test('decay é proporcional ao dt', () => {
  const h = createTrailHistory(1);
  pushTrailPoint(h, 0, 0, 1);
  decayTrail(h, 0.1, 2.2);
  assert.ok(Math.abs(h[0].life - 0.78) < 1e-9);
});

test('largura afina até zero na ponta', () => {
  assert.ok(trailWidth(0, 10) > trailWidth(5, 10));
  assert.equal(trailWidth(9, 10), 0);
  assert.ok(trailWidth(0, 1) > 0, 'com um ponto só, usa a largura base');
});

test('largura nunca é negativa', () => {
  for (let i = 0; i < 30; i++) assert.ok(trailWidth(i, 30) >= 0);
});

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
