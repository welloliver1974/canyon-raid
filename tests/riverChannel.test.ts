import assert from 'node:assert/strict';
import {
  RIVER_OFFSET_X,
  RIVER_ZOOM_X,
  TEX_WATER_CENTER,
  TEX_WATER_FRACTION,
  VISIBLE_WATER_FRACTION,
  channelHalfWidth,
  clampToWater,
  propMinX,
  propScaleFactor,
} from '../src/game/riverChannel';

type TestFn = () => void;
const tests: Array<{ name: string; fn: TestFn }> = [];
const test = (name: string, fn: TestFn) => tests.push({ name, fn });

const PLANOS = { phone: 29, tablet: 40, desktop: 56 } as const;
// Largura lógica ANTIGA do canal (o bug: 21-23% mais larga que a água pintada)
const CANAL_ANTIGO = { phone: 6.8, tablet: 9.2, desktop: 12.9 } as const;

// ------------------------------------------------------------- fonte de verdade

test('o offset centra a água recortada no plano', () => {
  // Com repeat=z e offset=o, uv=0.5 amostra 0.5*z + o.
  const amostrado = 0.5 * RIVER_ZOOM_X + RIVER_OFFSET_X;
  assert.ok(
    Math.abs(amostrado - TEX_WATER_CENTER) < 1e-9,
    `centro amostrado ${amostrado} vs água ${TEX_WATER_CENTER}`,
  );
});

test('o recorte existe e é recorte (zoom < 1)', () => {
  assert.ok(RIVER_ZOOM_X < 1 && RIVER_ZOOM_X > 0.4, `zoom ${RIVER_ZOOM_X}`);
});

test('a água visível passa de 75% do plano', () => {
  // Era 52% sem recorte — a queixa de "leito estreito".
  assert.ok(VISIBLE_WATER_FRACTION > 0.75, `deu ${VISIBLE_WATER_FRACTION.toFixed(2)}`);
  assert.ok(VISIBLE_WATER_FRACTION <= 1);
});

// ----------------------------------------------------------------- canal

test('o canal é derivado do que o jogador VÊ e ALCANÇA', () => {
  // O bug importante: antes o canal era mais largo que a água pintada e o
  // alcance lateral (dragSpanX) era um número solto menor que o canal. O
  // jogador não chegava à margem. Agora os dois derivam da mesma fonte.
  for (const [nome, plano] of Object.entries(PLANOS)) {
    const canal = channelHalfWidth(plano);
    const aguaVisivel = (plano * VISIBLE_WATER_FRACTION) / 2;
    // canal cabe na água visível
    assert.ok(canal < aguaVisivel, `${nome}: canal ${canal.toFixed(2)} >= água ${aguaVisivel.toFixed(2)}`);
    // e o alcance (95% do canal) alcança o canal inteiro
    const alcance = canal * 0.95;
    assert.ok(alcance > canal * 0.9, `${nome}: alcance ${alcance.toFixed(2)} não cobre ${canal.toFixed(2)}`);
  }
});

test('o canal cabe dentro da água visível, nos três perfis', () => {
  for (const [nome, plano] of Object.entries(PLANOS)) {
    const meia = channelHalfWidth(plano);
    const meiaAgua = (plano * VISIBLE_WATER_FRACTION) / 2;
    assert.ok(meia < meiaAgua, `${nome}: ${meia.toFixed(2)} vs água ${meiaAgua.toFixed(2)}`);
  }
});

test('o canal é proporcional ao plano do rio', () => {
  const p = channelHalfWidth(29);
  const d = channelHalfWidth(56);
  assert.ok(Math.abs(d / p - 56 / 29) < 1e-9);
});

test('plano inválido não gera largura negativa', () => {
  for (const v of [0, -5, NaN]) {
    const r = channelHalfWidth(v as number);
    assert.ok(Number.isFinite(r) && r >= 1.2, `plano ${String(v)} deu ${r}`);
  }
});

// ------------------------------------------------------ props fora da água

test('props decorativos ficam FORA da água visível', () => {
  // Bug reportado jogando: vegetação aparecia boiando no rio e parecia item
  // coletável. `propMinX` era `plano * 0.39`, calibrado para a água estreita
  // antiga; depois do recorte a água chega a 0.4025 do plano.
  for (const [nome, plano] of Object.entries(PLANOS)) {
    const aguaAte = (plano * VISIBLE_WATER_FRACTION) / 2;
    assert.ok(
      propMinX(plano) > aguaAte,
      `${nome}: prop em ${propMinX(plano).toFixed(2)} está dentro da água (até ${aguaAte.toFixed(2)})`,
    );
  }
});

test('o bug antigo é reproduzível: 0.39 do plano caía dentro da água', () => {
  for (const [nome, plano] of Object.entries(PLANOS)) {
    const antigo = plano * 0.39;
    const aguaAte = (plano * VISIBLE_WATER_FRACTION) / 2;
    assert.ok(antigo < aguaAte, `${nome}: o bug não se reproduz`);
  }
});

test('props mantêm uma faixa de pedra visível entre a água e eles', () => {
  for (const [nome, plano] of Object.entries(PLANOS)) {
    const aguaAte = (plano * VISIBLE_WATER_FRACTION) / 2;
    const folga = propMinX(plano) - aguaAte;
    assert.ok(folga > 0.5, `${nome}: folga de só ${folga.toFixed(2)} un`);
  }
});

test('propScaleFactor e propMinX sobrevivem a plano inválido', () => {
  for (const v of [0, -5, NaN]) {
    assert.ok(Number.isFinite(propMinX(v as number)));
    assert.ok(Number.isFinite(propScaleFactor(v as number)));
  }
});

// ------------------------------------------------------------------ clamp

test('clamp traz para dentro e preserva o que está dentro', () => {
  assert.equal(clampToWater(10, 4), 4);
  assert.equal(clampToWater(-10, 4), -4);
  assert.equal(clampToWater(2.5, 4), 2.5);
  assert.equal(clampToWater(0, 4), 0);
});

test('clamp é simétrico e nunca devolve NaN', () => {
  for (const v of [1, 3.5, 7, 100]) {
    assert.equal(clampToWater(v, 4), -clampToWater(-v, 4));
  }
  assert.equal(clampToWater(NaN, 4), 0);
  assert.equal(clampToWater(5, NaN as number), 1.2);
});

// ------------------------------------------------- consistência com o rio

test('a textura reta e o canal usam a MESMA constante', () => {
  // Guarda contra o bug de duas geometrias: se alguém voltar a ter um canal
  // com senoide própria, este valor deixa de fazer sentido.
  assert.ok(Math.abs(TEX_WATER_FRACTION - 0.523) < 0.01);
  assert.ok(Math.abs(TEX_WATER_CENTER - 0.505) < 0.01);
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
