import assert from 'node:assert/strict';
import { detectPortal } from '../src/platform/portal';

type TestFn = () => void;
const tests: Array<{ name: string; fn: TestFn }> = [];
const test = (name: string, fn: TestFn) => tests.push({ name, fn });

test('reconhece o domínio de produção do CrazyGames', () => {
  assert.equal(detectPortal('www.crazygames.com'), 'crazygames');
  assert.equal(detectPortal('crazygames.com'), 'crazygames');
});

test('reconhece o domínio de desenvolvimento do CrazyGames', () => {
  assert.equal(detectPortal('dev.crazygames.dev'), 'crazygames');
});

test('não confunde um host que só contém a palavra', () => {
  assert.equal(detectPortal('crazygames.com.evil.example'), 'none');
  assert.equal(detectPortal('notcrazygames.com'), 'none');
});

test('reconhece o GameDistribution por host', () => {
  assert.equal(detectPortal('html5.gamedistribution.com'), 'gamedistribution');
  assert.equal(detectPortal('gamedistribution.com'), 'gamedistribution');
});

test('reconhece o GameDistribution pela query string do iframe', () => {
  assert.equal(detectPortal('example.com', '?gd_sdk=1'), 'gamedistribution');
  assert.equal(detectPortal('example.com', '?utm_source=gamedistribution'), 'gamedistribution');
});

test('local vira none, inclusive localhost e IP', () => {
  assert.equal(detectPortal('localhost'), 'none');
  assert.equal(detectPortal('127.0.0.1'), 'none');
  assert.equal(detectPortal('192.168.0.10'), 'none');
});

test('host vazio ou estranho não quebra', () => {
  assert.equal(detectPortal(''), 'none');
  assert.equal(detectPortal(undefined as unknown as string), 'none');
});

test('detecção ignora maiúsculas', () => {
  assert.equal(detectPortal('WWW.CRAZYGAMES.COM'), 'crazygames');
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
