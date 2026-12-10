import { spawnSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tsc = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc');
const outDir = path.join(root, '.tmp-test');

if (!existsSync(tsc)) {
  console.error('TypeScript não instalado. Rode npm install primeiro.');
  process.exit(1);
}

if (existsSync(outDir)) rmSync(outDir, { recursive: true, force: true });

const arquivos = [
  'tests/nearMiss.test.ts', 'src/game/nearMiss.ts',
  'tests/economy.test.ts', 'src/game/economy.ts',
  'tests/juice.test.ts', 'src/game/juice.ts',
  'tests/combat.test.ts', 'src/game/combat.ts',
  'tests/trail.test.ts', 'src/game/trail.ts',
  'tests/portal.test.ts', 'src/platform/portal.ts',
  'tests/riverChannel.test.ts', 'src/game/riverChannel.ts',
];

console.log('› compilando testes…');
const compile = spawnSync(
  process.execPath,
  [tsc, '--target', 'ES2022', '--module', 'CommonJS', '--moduleResolution', 'Node',
   '--strict', '--esModuleInterop', '--skipLibCheck', '--outDir', outDir, '--rootDir', '.',
   '--types', 'node', ...arquivos],
  { cwd: root, stdio: 'inherit' },
);

if (compile.status !== 0) {
  console.error('✗ compilação dos testes falhou');
  process.exit(compile.status ?? 1);
}

console.log('› rodando…\n');
let falhou = 0;
for (const t of ['nearMiss', 'economy', 'juice', 'combat', 'trail', 'portal', 'riverChannel']) {
  console.log(`\n── ${t} ──`);
  const run = spawnSync(process.execPath, [path.join(outDir, 'tests', `${t}.test.js`)], {
    cwd: root,
    stdio: 'inherit',
  });
  if (run.status !== 0) falhou = run.status ?? 1;
}

process.exit(falhou);
