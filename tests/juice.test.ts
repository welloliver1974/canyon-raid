import assert from 'node:assert/strict';
import {
  decayFlash,
  edgeArrowPosition,
  flashOpacity,
  isOnScreen,
  nearestFuelAhead,
} from '../src/game/juice';

type TestFn = () => void;
const tests: Array<{ name: string; fn: TestFn }> = [];
const test = (name: string, fn: TestFn) => tests.push({ name, fn });

// ---------------------------------------------------------------- seta de borda

test('centro da tela projeta no centro', () => {
  const p = edgeArrowPosition(0, 0);
  assert.equal(p.x, 0.5);
  assert.equal(p.y, 0.5);
});

test('cantos são convertidos de NDC para fração de tela', () => {
  // Margem zero para testar a conversão pura (o default aplica 0.06/0.12).
  // NDC (-1,-1) é o canto inferior esquerdo; y inverte porque a tela cresce para baixo.
  const inferiorEsq = edgeArrowPosition(-1, -1, 0, 0);
  assert.equal(inferiorEsq.x, 0);
  assert.equal(inferiorEsq.y, 1);
  const superiorDir = edgeArrowPosition(1, 1, 0, 0);
  assert.equal(superiorDir.x, 1);
  assert.equal(superiorDir.y, 0);
});

test('seta nunca encosta no canto absoluto', () => {
  const p = edgeArrowPosition(-1, -1, 0.06, 0.12);
  assert.equal(p.x, 0.06, 'margem horizontal respeitada');
  assert.equal(p.y, 0.88, 'margem vertical respeitada');
});

test('margem zero permite o canto', () => {
  const p = edgeArrowPosition(-1, 1, 0, 0);
  assert.equal(p.x, 0);
  assert.equal(p.y, 0);
});

// ---------------------------------------------------------------- visibilidade

test('objeto no centro está na tela', () => {
  assert.equal(isOnScreen(0, 0, 0.5), true);
});

test('objeto atrás da câmera NÃO conta como na tela', () => {
  // z >= 1 significa atrás; o x/y projetado fica espelhado e não serve de direção.
  assert.equal(isOnScreen(0, 0, 1), false);
  assert.equal(isOnScreen(0, 0, 2.5), false);
});

test('o limite é a borda real (1.0), não uma margem interna', () => {
  // Com margem interna o alvo perto do horizonte pisca: cada frame cai de um
  // lado do limite. 0.95 ainda está na tela; 1.01 não está.
  assert.equal(isOnScreen(0.95, 0, 0.5), true);
  assert.equal(isOnScreen(1.01, 0, 0.5), false);
  assert.equal(isOnScreen(0, -1.01, 0.5), false);
});

test('limite explícito continua funcionando', () => {
  assert.equal(isOnScreen(0.5, 0.5, 0.5, 0.4), false);
  assert.equal(isOnScreen(0.3, 0.3, 0.5, 0.4), true);
});

// ---------------------------------------------------------------- flash

test('flash zero não desenha nada', () => {
  assert.equal(flashOpacity(0), 0);
  assert.equal(flashOpacity(-1), 0);
  assert.equal(flashOpacity(Number.NaN), 0);
});

test('flash máximo respeita o teto de opacidade', () => {
  assert.equal(flashOpacity(1), 0.55);
  assert.equal(flashOpacity(0.5), 0.275);
  assert.equal(flashOpacity(9), 0.55, 'acima de 1 não passa do teto');
});

test('flash decai até zero e nunca fica negativo', () => {
  assert.equal(decayFlash(1, 0.1), 0.6);
  assert.equal(decayFlash(0.1, 0.1), 0);
  assert.equal(decayFlash(1, 10), 0, 'dt enorme não vira negativo');
  assert.equal(decayFlash(1, -0.1), 1, 'dt negativo é ignorado');
});

test('flash leva cerca de 0.25 s para sumir', () => {
  let v = 1;
  let frames = 0;
  while (v > 0 && frames < 100) {
    v = decayFlash(v, 1 / 60);
    frames++;
  }
  // 1 / (4 * 1/60) = 15 frames = 0.25 s
  assert.ok(frames >= 14 && frames <= 16, `levou ${frames} frames`);
});

// ---------------------------------------------------------------- FUEL mais próximo

// Convenção do jogo: o caça voa para -Z, então "à frente" é z MENOR que jetZ.
const fuels = [
  { x: 0, z: -10, id: 'perto' },   // 10 à frente
  { x: 3, z: -30, id: 'longe' },   // 30 à frente
  { x: 0, z: 20, id: 'atras' },    // já passou
];

test('escolhe o FUEL mais próximo à frente', () => {
  const r = nearestFuelAhead(fuels, 0, 0);
  assert.ok(r);
  assert.equal(r!.fuel.id, 'perto');
  assert.equal(r!.distance, 10);
});

test('ignora FUEL que já passou para trás', () => {
  // jetZ -100: todos ficaram atrás
  const r = nearestFuelAhead(fuels, 0, -100);
  assert.equal(r, null);
});

test('tolera um pouco de atraso (janela de 2)', () => {
  const meioAtras = [{ x: 0, z: -1, id: 'quase' }];
  const r = nearestFuelAhead(meioAtras, 0, 0);
  assert.ok(r, 'z=-1 ainda conta como à frente');
  const passouMuito = [{ x: 0, z: 5, id: 'foi' }];
  assert.equal(nearestFuelAhead(passouMuito, 0, 0), null, 'z=+5 já passou demais');
});

test('sem FUEL devolve null', () => {
  assert.equal(nearestFuelAhead([], 0, 0), null);
});

test('distância considera o deslocamento lateral', () => {
  // fuel em x=3, 10 à frente: sqrt(9 + 100)
  const um = [{ x: 3, z: -10, id: 'diagonal' }];
  const r = nearestFuelAhead(um, 0, 0);
  assert.ok(r);
  assert.ok(Math.abs(r!.distance - Math.sqrt(109)) < 1e-9, `dist ${r!.distance}`);
});

test('o mais próximo ganha do mais distante na diagonal', () => {
  const dois = [
    { x: 0, z: -20, id: 'reto-longe' },   // 20
    { x: 2, z: -8, id: 'diag-perto' },    // sqrt(4+64) = 8.25
  ];
  const r = nearestFuelAhead(dois, 0, 0);
  assert.ok(r);
  assert.equal(r!.fuel.id, 'diag-perto');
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
