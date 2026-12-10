import assert from 'node:assert/strict';
import {
  PAINTED_WATER_FRACTION,
  WATER_SPAWN_SAFETY,
  clampToWater,
  waterSpawnHalfWidth,
} from '../src/game/spawnBounds';

type TestFn = () => void;
const tests: Array<{ name: string; fn: TestFn }> = [];
const test = (name: string, fn: TestFn) => tests.push({ name, fn });

// Perfis reais de `riverGen.ts`; o teste existe para amarrar os três.
const PLANOS = { phone: 29, tablet: 40, desktop: 56 } as const;
// Meia largura lógica do canal (bug que originou isto): a água pintada é menor.
const CANAL_LOGICO = { phone: 6.8, tablet: 9.2, desktop: 12.9 } as const;

test('limite fica DENTRO da água pintada, nos três perfis', () => {
  for (const [nome, plano] of Object.entries(PLANOS)) {
    const limite = waterSpawnHalfWidth(plano);
    const meiaAgua = (plano * PAINTED_WATER_FRACTION) / 2;
    assert.ok(
      limite < meiaAgua,
      `${nome}: limite ${limite.toFixed(2)} deveria ser menor que a meia-água ${meiaAgua.toFixed(2)}`,
    );
  }
});

test('limite é pelo menos 20% mais estreito que o canal lógico', () => {
  for (const [nome, plano] of Object.entries(PLANOS)) {
    const limite = waterSpawnHalfWidth(plano);
    const logico = CANAL_LOGICO[nome as keyof typeof CANAL_LOGICO];
    const reducao = 1 - limite / logico;
    assert.ok(reducao >= 0.2, `${nome}: redução de só ${(reducao * 100).toFixed(0)}%`);
  }
});

test('o bug original é reproduzível: a borda do canal lógico cai fora da água', () => {
  for (const [nome, plano] of Object.entries(PLANOS)) {
    const meiaAgua = (plano * PAINTED_WATER_FRACTION) / 2;
    const logico = CANAL_LOGICO[nome as keyof typeof CANAL_LOGICO];
    assert.ok(
      logico > meiaAgua,
      `${nome}: o canal lógico (${logico}) deveria exceder a água pintada (${meiaAgua.toFixed(2)})`,
    );
  }
});

test('clamp traz para dentro do limite', () => {
  assert.equal(clampToWater(10, 4), 4);
  assert.equal(clampToWater(-10, 4), -4);
});

test('clamp preserva o que já está dentro', () => {
  assert.equal(clampToWater(2.5, 4), 2.5);
  assert.equal(clampToWater(-1, 4), -1);
  assert.equal(clampToWater(0, 4), 0);
});

test('clamp é simétrico', () => {
  for (const v of [1, 3.5, 7, 100]) {
    assert.equal(clampToWater(v, 4), -clampToWater(-v, 4));
  }
});

test('clamp nunca devolve NaN', () => {
  assert.equal(clampToWater(NaN, 4), 0);
  assert.equal(clampToWater(5, NaN as number), 1.2);
  assert.equal(clampToWater(5, -1), 1.2);
});

test('plano inválido não gera limite negativo', () => {
  for (const v of [0, -5, NaN]) {
    const r = waterSpawnHalfWidth(v as number);
    assert.ok(Number.isFinite(r) && r >= 1.2, `plano ${String(v)} deu ${r}`);
  }
});

test('a folga de segurança é respeitada', () => {
  const plano = 29;
  const esperado = (plano * PAINTED_WATER_FRACTION * WATER_SPAWN_SAFETY) / 2;
  assert.ok(Math.abs(waterSpawnHalfWidth(plano) - esperado) < 1e-9);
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
