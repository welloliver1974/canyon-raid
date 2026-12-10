# Verificação no navegador — combate inimigo (2026-12-09)

Build servido de `out/` (static export), viewport 1280x720, `localStorage` limpo.
Medição feita lendo `window.__canyon.bus` (ponte de diagnóstico em `GameCanvas.tsx`).

## 1. O problema que existia

`grep -rn "spawnBullet" src/` mostrava **apenas** chamadas do jogador
(`JetPlayer.tsx`, 4 chamadas, todas com `isEnemy=false`). O parâmetro `isEnemy`
existia no pool e **nunca** era usado:

```
src/utils/flightBus.ts:157:  spawnBullet(x, z, vx, vz, isEnemy = false) {
src/components/game/Obstacles.tsx:462:  if (!b.active || b.isEnemy) continue;
```

Consequência: nenhum inimigo nem chefe atirava. A única forma de perder vida era
colidir de frente, então ficar parado no centro do rio era seguro.

## 2. Antes / depois, medido

Com o jogo rodando e sem tocar nos controles (só avanço automático):

| Momento | Salvas inimigas | Acertos | Observação |
|---|---|---|---|
| Antes da correção | — | — | função não existia; `enemyShotsFired` não existia |
| 1ª versão (spawn 44% atiradores) | 6 em ~90 unidades | 1 (matou o jogador) | pressão fraca |
| Depois do ajuste de spawn | 8 em ~70 unidades | 0 | ~1 salva a cada 9 unidades |

Instrumentação do gatilho depois do ajuste (setor 1, 434 frames de avaliação):

```
evals 434 | inWin 253 | cdReady 89 | shieldBlocked 91 | shots 6 | hits 1
```

`inWin` prova que a janela de distância é atingida; `cdReady` prova que o
cooldown zera; `shieldBlocked` prova por que as primeiras salvas atrasam (escudo
de spawn de 3 s, comportamento correto).

## 3. Morte por tiro inimigo (causa registrada)

```
{"status":"dying","lives":3,"hits":1,"reason":"Enemy Fire"}
```

## 4. Chefe do setor 4

HP dinâmico confirmado: setor 4 → `bossMaxHp 12`; segunda aparição → `18`.

Com escudo ligado o chefe **não atira** (por design: `shieldTimer <= 0` no
gatilho). Com `shieldTimer = 0`:

```
{"shots":2,"status":"playing","bossHp":12}
```

## 5. O que NÃO foi verificado no navegador

- Padrões `fan` / `aimed` / `curtain` visualmente (só a regra pura tem teste).
  A contagem de salvas confirma que dispara; a forma do leque não foi olhada.
- Formação em V: a regra tem teste, mas nenhuma captura mostrou a asa aberta.
- Sensação de dificuldade em partida longa (setor 5+).

Registrado como parcial de propósito: build e testes verdes, tiro confirmado por
contador, forma do leque não inspecionada a olho.
