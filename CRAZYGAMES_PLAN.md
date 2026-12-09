# Canyon Strike 2.5D — Plano de Melhoria (v2, corrigido)

**Data:** 2026-12-09
**Substitui:** `CRAZYGAMES_IMPROVEMENT_SPEC.md` (v1) — mantido no repo como referência, com as ressalvas abaixo
**Base:** `main` (v1.0.0 após o bump do CI)

---

## Por que este documento existe

O spec v1 tem boas ideias e leu o código certo, mas contém erros que fariam a implementação falhar. Este documento corrige os erros, descarta o que não se aplica e ordena o trabalho pelo que move métrica de verdade.

**Verificado contra:** documentação oficial do CrazyGames (SDK v3, requisições de ads, data module, leaderboards, requisitos de lançamento) e o código em `main`.

---

## Erros do spec v1 que este documento corrige

### 1. API do SDK está errada — não funcionaria

| v1 escreveu | API real (v3) |
|---|---|
| `SDK.showRewardedAd(cb)` | `SDK.ad.requestAd('rewarded', {adStarted, adFinished, adError})` |
| `SDK.showInterstitialAd(cb)` | `SDK.ad.requestAd('midgame', {...})` |
| `SDK.gameplayStart()` | `SDK.game.gameplayStart()` |
| `SDK.happyTime('low')` | `SDK.game.happytime()` — **sem argumento** |
| `SDK.saveData(obj)` / `SDK.loadData()` | `SDK.data.setItem(key, string)` / `SDK.data.getItem(key)` |
| `SDK.init({gameId})` | `await SDK.init()` — **sem configuração** |
| `SDK.leaderboard.submitScore(id, score)` | Leaderboard tem API própria no portal; ver §3 |

O SDK v3 é **baseado em Promise** para `init`, mas `requestAd` usa **objetos de callback**. Misturar os dois é o erro mais comum.

### 2. Leaderboards: o v1 propõe três, o CrazyGames permite um

Citação da doc oficial:
> **"Only one leaderboard per game is supported."**
> **"The leaderboard feature is only available for invited games."**

O v1 cria `canyon_campaign`, `canyon_storm`, `canyon_infinite`. Impossível. E não é automático — jogo precisa ser convidado.

**Decisão:** um leaderboard só, no modo **Infinito** (é o que gera score comparável). Os modos Campanha/Tempestade ficam com highscore local.

### 3. "Basic Launch" é obrigatório, e o v1 ignora isso

Regra oficial:
> Todo jogo novo passa por **Basic Launch** primeiro (7–21 dias). **SDK é opcional, monetização NÃO disponível.** Sem ads, sem login externo. Build ≤ 50 MB.

**Consequência:** a Fase 4 (SDK/monetização) do v1 **só faz sentido depois** do upgrade para Full Launch, que é por convite após avaliar as métricas do Basic Launch. Implementar ads antes é trabalho que não pode ir ao ar.

**O que o Basic Launch exige** (checklist oficial):
- Download inicial ≤ 50 MB · total ≤ 250 MB · ≤ 1500 arquivos
- QA visual básico · PEGI12
- **Ads desligados** · sem ads externos · sem login externo
- Metadados + capas (imagens e vídeo)

**Medido no build atual:** 21 MB, 32 arquivos. **Passa com folga.**

### 4. `reviveFromAd()` é inconsistente

O v1 define `status: 'ready'` numa ação e `status: 'playing'` na seguinte, e usa `loseLife('revive')` com o comentário "hack". Isso quebraria a máquina de estados.

### 5. Métricas-alvo são inventadas

"D1 ≥ 35%, sessão ≥ 3,5 min, rewarded ≥ 18%, eCPM $2,5–4,0" não têm fonte no documento. São plausíveis, mas perseguir número inventado leva a decisão errada.

**O que fazer:** o Developer Dashboard do CrazyGames mostra **Players, Average playtime, Gameplay conversion, Retention, Revenue** reais depois do lançamento. Otimizar contra esses, não contra estimativa.

### 6. A Fase 3 tem risco de performance subestimado

O v1 trata trail (`MeshLine`), números de dano, hit-pause global e screen shake a 60 Hz como "negligenciável". Numa cena que já roda 60 FPS com pools, cada um pode custar frames. O mais perigoso é o hit-pause mexendo em `timeScale` global — ele afeta o `useFrame` de **todos** os componentes.

---

## O que o v1 acertou (mantido)

- **Leu o código certo:** os 8 arquivos que ele manda ler existem e são de fato o núcleo.
- **Estado real conferido:** `lives: 3`, `STORAGE_KEY = 'canyon_strike_v2'`, achievements `a1`–`a6`, status `gameover`.
- **Regras de ouro:** zero re-render React no loop, pools em vez de `new Object3D()`, offline-first, `versionCode++` junto com as outras versões. Alinhado com o `CLAUDE.md`.
- **Fases 1 e 2 são o coração da coisa.** Tutorial, vidas, near-miss, sucata e upgrades são o que transforma tech demo em jogo.

---

## Plano revisado — 3 entregas, não 5 fases

### Entrega 1 — Hook e perdão (o que move D1)

**Escopo:** tutorial de 15 s, 4 vidas iniciais, escudo 3 s, near-miss com som e toast. **Sem ads.**

| Item | Arquivo | Mudança |
|---|---|---|
| Tutorial | `gameStore.ts` + `TutorialOverlay.tsx` (novo) | `hasSeenTutorial` + `tutorialStep` 1→4, persistido |
| 4 vidas | `gameStore.ts:206,261` | `lives: 3` → `4` |
| Escudo 3 s | `JetPlayer.tsx` | `shieldTimer` inicial 2.4 → 3.0 |
| Near-miss | `flightBus.ts` + `JetPlayer.tsx` + `soundEngine.ts` + `HUD.tsx` | fila de eventos, tom 1320→880 Hz, toast "+10 QUASE!" |
| Quick restart | `HUD.tsx` | "PRÓXIMA MISSÃO" no game over |

**Não entra:** botão de revive por anúncio (depende do SDK, que não está no Basic Launch).

**Aceite:** `npm run verify` verde + jogar 3 partidas conferindo cada item.

---

### Entrega 2 — Retenção (o que move D7)

**Escopo:** sucata, árvore de upgrades, hangar, bônus diário.

| Item | Arquivo | Mudança |
|---|---|---|
| Sucata | `gameStore.ts` | `scrap`, `totalScrapEarned`, `scrapMultiplier`; ganho por abate (ship 3, heli 4, jet 6, mine 2, bridge 25, boss 100) |
| Upgrades | `gameStore.ts` | `upgrades: {hull, tank, engine, weapons, luck}` 0–3; `buyUpgrade()` |
| Hangar | `HangarPanel.tsx` (novo) | grid 5×3 no menu, preview do caça |
| Aplicação | `JetPlayer.tsx`, `Obstacles.tsx` | `maxFuel`, `maxLives`, velocidade, cadência, drop rate |
| Bônus diário | `gameStore.ts` | `lastLoginDate`, `loginStreak` 1–7, recompensa por dia |
| Conquistas | `gameStore.ts` | cada `unlockAchievement` dá sucata |

**Cuidado com save antigo:** `PersistedData` novo tem que ser **compatível** com o `canyon_strike_v2` já gravado no navegador de quem jogou. Campos ausentes viram default, nunca `undefined` propagado.

**Aceite:** `npm run verify` + abrir com um save antigo simulado e confirmar que não zera progresso.

---

### Entrega 3 — Juice (só o barato, depois de medir)

**Escopo:** apenas efeitos que não tocam o `useFrame` de outros componentes.

| Item | Custo | Por quê |
|---|---|---|
| Screen flash na ponte/chefe | CSS overlay no HUD | zero impacto em 3D |
| Seta off-screen para FUEL | CSS transform | resolve frustração real |
| Números de dano | pool de sprites + `worldToScreen` | o v1 acertou ao sugerir overlay HTML |

**Fica de fora até medir FPS:** trail (`MeshLine`), hit-pause com `timeScale` global, música adaptativa. Cada um precisa de teste de frame time antes e depois — não de opinião.

**Aceite:** medir FPS antes e depois com o mesmo cenário, e o número tem que ficar igual ou melhor.

---

### Entrega 4 — Lançamento (quando for a hora)

**Isto não é código de jogo.** É submissão.

1. **Screenshots 1280×720:** ação, hangar, boss. Capturar do jogo rodando, não montar.
2. **Ícone 512×512** legível a 64×64.
3. **Metadados PT/EN** + controles na descrição (obrigatório).
4. **Vídeo de capa** (o v1 não mencionou — o CrazyGames pede).
5. **Submeter Basic Launch** → acompanhar métricas no Developer Dashboard por 7–21 dias.
6. **Só depois, se convidado:** Full Launch → SDK (audio mute, gameplayStart/Stop) → ads.

---

## Referência: API correta do SDK v3

Para quando chegar a Entrega 4. Este bloco é o que o wrapper deve conter.

```ts
// Carregar no <head>: <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>

await window.CrazyGames.SDK.init();          // sem argumentos, é async
const env = window.CrazyGames.SDK.environment; // 'local' | 'crazygames' | 'disabled'

// Em qualquer domínio que não seja crazygames: init() espera 7 s e cai em 'disabled',
// e TODAS as chamadas passam a lançar erro. Sempre checar o environment.

// Ciclo de jogo
window.CrazyGames.SDK.game.gameplayStart();
window.CrazyGames.SDK.game.gameplayStop();
window.CrazyGames.SDK.game.loadingStart();
window.CrazyGames.SDK.game.loadingStop();
window.CrazyGames.SDK.game.happytime();      // sem parâmetro

// Áudio: obrigatório no Full Launch. Tem prioridade sobre o mute do jogo.
const { muteAudio } = window.CrazyGames.SDK.game.settings;
window.CrazyGames.SDK.game.addSettingsChangeListener((s) => { /* ... */ });

// Ads — só no Full Launch. Callback object, não Promise.
window.CrazyGames.SDK.ad.requestAd('midgame', {
  adStarted:  () => { /* pausar e mutar */ },
  adFinished: () => { /* retomar */ },
  adError:    (err) => { /* retomar de qualquer forma */ },
});

window.CrazyGames.SDK.ad.requestAd('rewarded', {
  adStarted:  () => { /* pausar e mutar */ },
  adFinished: () => { /* dar a recompensa AQUI */ },
  adError:    (err) => { /* NÃO dar recompensa */ },
});

// Dados — mesma API do localStorage, sincroniza entre dispositivos
window.CrazyGames.SDK.data.setItem('save', JSON.stringify(payload)); // máx 1 MB
const raw = window.CrazyGames.SDK.data.getItem('save');
```

**Regra de ouro dos ads (exigência oficial, não sugestão):**
- Botão de rewarded **não pode** aparecer durante gameplay ativo
- "Continuar sem anúncio" tem que ter **mesmo tamanho, fonte e cor** do botão de anúncio
- Máximo **1 midgame a cada 3 minutos** (o SDK controla; pode pedir sem medo)
- `adError` = **não** recompensar
- Nunca encadear dois anúncios para uma recompensa

---

## Referência: limites do Basic Launch

| Item | Limite | Atual |
|---|---|---|
| Download inicial | ≤ 50 MB | **21 MB** ✓ |
| Tamanho total | ≤ 250 MB (50 MB sem SDK) | 21 MB ✓ |
| Nº de arquivos | ≤ 1500 | **32** ✓ |
| Ads | **desligados** | nenhum ✓ |
| Login externo | **proibido** | nenhum ✓ |
| Classificação | PEGI 12 | arma/explosão — conferir |

O maior arquivo é `out/assets/enemies-sheet.png` com 3,8 MB. É o candidato natural a otimização se um dia precisar de espaço.

---

## Ordem de execução

```
Entrega 1  →  subir  →  medir  →  Entrega 2  →  subir  →  medir  →  Entrega 3
                                                             →  submissão
```

**Não pule etapas.** O valor da Entrega 2 depende da 1 estar no ar e medida: se o tutorial não melhorar o engajamento, o problema é outro, e gastar uma semana em upgrades não resolve.

---

## Como cada entrega é validada

```bash
npm run verify      # tsc --noEmit + build
git push            # CI compila APK + Windows
```

Depois, no GitHub Actions → Artifacts → instalar e **jogar**. O `CLAUDE.md` do repo exige que o agente cole a saída do `verify` antes de dizer que terminou — e é isso que vale, não a descrição.

---

## O que foi descartado do v1 e por quê

| Item | Motivo |
|---|---|
| Três leaderboards | Plataforma permite **um**, e só por convite |
| Fase 4 inteira (SDK/ads) como próxima etapa | Basic Launch proíbe ads; SDK vem depois, por convite |
| Revive por anúncio na Entrega 1 | Depende do SDK, que não está no ar |
| Trail, hit-pause, música adaptativa | Sem medição de frame time; risco de quebrar o 60 FPS |
| Métricas-alvo numéricas | Sem fonte; usar as do dashboard oficial |
| "Contratar designer" para o banner | Você captura do jogo rodando |
