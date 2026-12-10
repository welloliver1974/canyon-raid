import assert from 'node:assert/strict';
import { bankNearMiss } from '../src/game/nearMiss';

type TestFn = () => void;
const tests: Array<{ name: string; fn: TestFn }> = [];
const test = (name: string, fn: TestFn) => tests.push({ name, fn });

// Margem esquerda em -6, direita em 6, meia-largura 0.35, janela 0.55.
const L = -6;
const R = 6;

test('centro do rio não é quase', () => {
  assert.equal(bankNearMiss(0, L, R), null);
});

test('colado na margem esquerda dispara', () => {
  // gapLeft = -5.9 - 0.35 - (-6) = -0.25 -> colidiu
  assert.equal(bankNearMiss(-5.9, L, R), null, 'colisão não conta como quase');
  // gapLeft = -5.5 - 0.35 + 6 = 0.15 -> quase
  assert.equal(bankNearMiss(-5.5, L, R), 'left');
});

test('colado na margem direita dispara', () => {
  assert.equal(bankNearMiss(5.5, L, R), 'right');
});

test('fora da janela não dispara', () => {
  assert.equal(bankNearMiss(-5.0, L, R), null, 'gap 0.65 > janela 0.55');
  assert.equal(bankNearMiss(5.0, L, R), null);
});

test('exatamente na borda da janela dispara', () => {
  // gapLeft = -5.1 - 0.35 + 6 = 0.55 -> não é < 0.55, então não dispara
  assert.equal(bankNearMiss(-5.1, L, R), null);
  // gapLeft = -5.11 - 0.35 + 6 = 0.54 -> dispara
  assert.equal(bankNearMiss(-5.11, L, R), 'left');
});

test('rio estreito: as duas margens disputam, esquerda ganha', () => {
  // rio de -1 a 1, caça no centro: gap de 0.65 em ambos, nenhum dispara
  assert.equal(bankNearMiss(0, -1, 1), null);
  // rio de -0.8 a 0.8: gap 0.45 dos dois lados, devolve a esquerda
  assert.equal(bankNearMiss(0, -0.8, 0.8), 'left');
});

test('parametros diferentes dos defaults', () => {
  // rio de -2 a 2, caça em -1.2, meia-largura 0.5:
  // gapLeft  = -1.2 - 0.5 - (-2) = 0.3
  // gapRight = 2 - (-1.2 + 0.5)   = 2.7
  assert.equal(bankNearMiss(-1.2, -2, 2, 0.5, 0.4), 'left', 'janela 0.4 pega gap 0.3');
  assert.equal(bankNearMiss(-1.2, -2, 2, 0.5, 0.2), null, 'janela 0.2 é menor que o gap');
});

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
