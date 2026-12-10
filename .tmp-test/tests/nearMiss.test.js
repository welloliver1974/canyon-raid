"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const nearMiss_1 = require("../src/game/nearMiss");
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
// Margem esquerda em -6, direita em 6, meia-largura 0.35, janela 0.55.
const L = -6;
const R = 6;
test('centro do rio não é quase', () => {
    strict_1.default.equal((0, nearMiss_1.bankNearMiss)(0, L, R), null);
});
test('colado na margem esquerda dispara', () => {
    // gapLeft = -5.9 - 0.35 - (-6) = -0.25 -> colidiu
    strict_1.default.equal((0, nearMiss_1.bankNearMiss)(-5.9, L, R), null, 'colisão não conta como quase');
    // gapLeft = -5.5 - 0.35 + 6 = 0.15 -> quase
    strict_1.default.equal((0, nearMiss_1.bankNearMiss)(-5.5, L, R), 'left');
});
test('colado na margem direita dispara', () => {
    strict_1.default.equal((0, nearMiss_1.bankNearMiss)(5.5, L, R), 'right');
});
test('fora da janela não dispara', () => {
    strict_1.default.equal((0, nearMiss_1.bankNearMiss)(-5.0, L, R), null, 'gap 0.65 > janela 0.55');
    strict_1.default.equal((0, nearMiss_1.bankNearMiss)(5.0, L, R), null);
});
test('exatamente na borda da janela dispara', () => {
    // gapLeft = -5.1 - 0.35 + 6 = 0.55 -> não é < 0.55, então não dispara
    strict_1.default.equal((0, nearMiss_1.bankNearMiss)(-5.1, L, R), null);
    // gapLeft = -5.11 - 0.35 + 6 = 0.54 -> dispara
    strict_1.default.equal((0, nearMiss_1.bankNearMiss)(-5.11, L, R), 'left');
});
test('rio estreito: as duas margens disputam, esquerda ganha', () => {
    // rio de -1 a 1, caça no centro: gap de 0.65 em ambos, nenhum dispara
    strict_1.default.equal((0, nearMiss_1.bankNearMiss)(0, -1, 1), null);
    // rio de -0.8 a 0.8: gap 0.45 dos dois lados, devolve a esquerda
    strict_1.default.equal((0, nearMiss_1.bankNearMiss)(0, -0.8, 0.8), 'left');
});
test('parametros diferentes dos defaults', () => {
    // rio de -2 a 2, caça em -1.2, meia-largura 0.5:
    // gapLeft  = -1.2 - 0.5 - (-2) = 0.3
    // gapRight = 2 - (-1.2 + 0.5)   = 2.7
    strict_1.default.equal((0, nearMiss_1.bankNearMiss)(-1.2, -2, 2, 0.5, 0.4), 'left', 'janela 0.4 pega gap 0.3');
    strict_1.default.equal((0, nearMiss_1.bankNearMiss)(-1.2, -2, 2, 0.5, 0.2), null, 'janela 0.2 é menor que o gap');
});
let falhas = 0;
for (const t of tests) {
    try {
        t.fn();
        console.log(`✓ ${t.name}`);
    }
    catch (e) {
        falhas++;
        console.log(`✗ ${t.name}`);
        console.log(`  ${e.message}`);
    }
}
console.log(`\n${tests.length - falhas}/${tests.length} testes passaram`);
if (falhas > 0)
    process.exit(1);
