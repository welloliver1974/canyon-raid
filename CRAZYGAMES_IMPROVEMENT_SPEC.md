# Canyon Strike 2.5D — CrazyGames Monetization & Retention Improvement Spec

**Versão do documento:** 1.0  
**Data:** 2026-12-09  
**Base:** Código atual `v1.1.0` (branch `main`)  
**Objetivo:** Transformar o jogo em produto viável no CrazyGames (D1 ≥ 35%, sessão ≥ 3.5min, rewarded ads ≥ 18%)

---

## 🎮 Contexto Atual (Resumo Técnico)

| Item | Detalhe |
|------|---------|
| **Engine** | Next.js 14 (static export) + React 18 + Three.js/R3F + Zustand v5 |
| **Render** | `<Canvas flat>` + `THREE.NoToneMapping` + `Bloom` seletivo (modo High) |
| **Loop 60 FPS** | Barramento mutável `flightBus.ts` — **zero re-renders React** por frame |
| **Estados** | `menu` → `playing` → `dying` (0.8s) → `ready` (parado, mostra motivo) → `playing` |
| **Controles** | Teclado (setas/WASD + Espaço/Z) + 3 touch: Arrasto Direto, Joystick, D-Pad |
| **Áudio** | 100% procedural (`soundEngine.ts`) — turbina reativa, canhão, explosões 2 layers, LOW FUEL, 1-UP |
| **Persistência** | `localStorage` key `canyon_strike_v2` (highscores, prefs, achievements) |
| **Builds** | Android (Capacitor, portrait) • Windows (Tauri, 1280×800) • Web estático (`out/`) |
| **Assets** | 8 arquivos em `public/assets/` (spritesheets RGBA pré-processados, tiles JPG) |

---

## 🎯 Métricas-Alvo (CrazyGames Benchmark)

| Métrica | Atual (est.) | Alvo Pós-Implementação |
|---------|--------------|------------------------|
| D1 Retention | ~15% | **≥ 35%** |
| Avg Session Time | ~1.5 min | **≥ 3.5 min** |
| Sessions/Day/User | ~1.2 | **≥ 2.5** |
| Rewarded Ad Conversion | 0% | **≥ 18%** das sessões |
| Interstitial eCPM | — | **$2.5–4.0** |
| Leaderboard Submits | 0 | **≥ 40%** das runs |
| Ad Revenue / DAU | $0 | **$0.08–0.15** |

---

## 📦 FASE 1 — Hook Imediato (Dias 1–2) — **CRÍTICO PARA D1**

### Objetivo
Reduzir bounce nos primeiros 30s, perdoar erros de novato, introduzir rewarded ad opcional.

### 1.1 Tutorial Interativo de 15s (First-Time Only)

**Arquivos:** `src/store/gameStore.ts`, `src/components/game/HUD.tsx`

**Estado novo em `GameStore`:**
```typescript
hasSeenTutorial: boolean;          // persistido
tutorialStep: 0 | 1 | 2 | 3 | 4;   // 0=inativo, 1=move, 2=fire, 3=throttle, 4=fuel
```

**Fluxo:**
1. Primeira vez que `startGame()` roda → `tutorialStep = 1`, overlay aparece
2. Step 1: "DESLIZE / SETAS ←→ PARA MOVER" — avança quando `flightBus.inputX !== 0` ou `dragTargetX !== null`
3. Step 2: "TOQUE / ESPAÇO PARA ATIRAR" — avança quando `flightBus.firing` ou `Space` pressionado
4. Step 3: "ARRASTE ↑↓ / W/S PARA ACELERAR/FREAR" — avança quando `inputThrottle !== 0`
5. Step 4: "SOBREVOE FUEL PARA ABASTECER" — avança quando `isRefueling === true`
6. Complete → `hasSeenTutorial = true`, `savePersisted()`

**UI:** Overlay semi-transparente topo/centro, setas animadas (CSS `animate-pulse`), texto grande, botão "PULAR" (define `hasSeenTutorial=true`).

---

### 1.2 Vida Inicial = 4 + Escudo de Spawn 3s

**Arquivos:** `src/store/gameStore.ts` (`startGame`), `src/components/game/JetPlayer.tsx`

**Mudanças:**
```typescript
// gameStore.ts startGame()
lives: 4,  // era 3
// JetPlayer.tsx: shieldTimer inicial = 3.0 (era 2.4 no reset)
```

**Visual:** Caça pisca (opacity 0.5 ↔ 1.0 a 15Hz) enquanto `shieldTimer > 0` — já implementado no shader (`uOpacity` pulsa).

---

### 1.3 Feedback "QUASE!" (Near Miss)

**Arquivos:** `src/utils/flightBus.ts`, `src/components/game/JetPlayer.tsx`, `src/utils/soundEngine.ts`, `src/components/game/HUD.tsx`

**Lógica em `JetPlayer.tsx` (dentro do `useFrame`, status `playing`):**
```typescript
// Após checar colisão com margens/inimigos, ANTES do return por dano:
const NEAR_MISS_THRESHOLD = 0.6; // unidades mundo
let nearMiss = false;

if (!hitLeftBank && !hitRightBank) {
  const dxLeft = flightBus.jetX - slice.leftBankX;
  const dxRight = slice.rightBankX - flightBus.jetX;
  if (dxLeft < NEAR_MISS_THRESHOLD || dxRight < NEAR_MISS_THRESHOLD) nearMiss = true;
}

// Inimigos (ship/heli/jet/mine) — itera flightBus.entitiesRef ou sampleRiverAtZ
// Se distância < 0.8 * spriteScale → nearMiss = true

if (nearMiss && !nearMissCooldownRef.current) {
  nearMissCooldownRef.current = true;
  flightBus.queueNearMiss(); // novo método
  soundEngine.playNearMiss();
  setTimeout(() => { nearMissCooldownRef.current = false; }, 800);
}
```

**`flightBus.ts` — novo:**
```typescript
nearMissQueue: Array<{x: number, z: number, type: 'bank' | 'enemy'}> = [];

queueNearMiss() {
  this.nearMissQueue.push({ x: this.jetX, z: this.jetZ, type: 'bank' }); // ou 'enemy'
  if (this.nearMissQueue.length > 10) this.nearMissQueue.shift();
}
```

**`soundEngine.ts` — novo método:**
```typescript
playNearMiss() {
  const ctx = this.getCtx(); if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1320, now);
  osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
  gain.gain.setValueAtTime(0.06, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(now); osc.stop(now + 0.1);
}
```

**`HUD.tsx` — consumir queue (no `syncHud60Hz`):**
```typescript
// Novo ref: nearMissRef
if (flightBus.nearMissQueue.length > 0) {
  const nm = flightBus.nearMissQueue.shift()!;
  // Toast: "+10 QUASE!" amarelo, 0.8s, animação slide-up
  showNearMissToast(nm.type === 'bank' ? 'MARGEM' : 'INIMIGO');
}
```

---

### 1.4 Botão "REVIVER GRÁTIS (Anúncio)" no Game Over

**Arquivos:** `src/components/game/HUD.tsx`, `src/utils/crazyGames.ts` (novo), `src/store/gameStore.ts`

**UI no `status === 'gameover'` (substitui ou adiciona ao lado de "Voar Novamente"):**
```tsx
<button
  onClick={handleReviveAd}
  className="w-full rounded-xl bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-600 py-3.5 text-base font-black uppercase tracking-wider text-zinc-950 shadow-[0_8px_24px_rgba(16,185,129,0.4)] flex items-center justify-center gap-2"
  disabled={reviveAdLoading}
>
  <RotateCcw className="h-5 w-5 animate-spin" /> {reviveAdLoading ? 'CARREGANDO...' : 'REVIVER GRÁTIS (ANÚNCIO)'}
</button>
```

**Lógica `handleReviveAd`:**
```typescript
const handleReviveAd = async () => {
  setReviveAdLoading(true);
  try {
    await CrazyGamesSDK.showRewardedAd((success) => {
      if (success) {
        // Revive no mesmo setor, 1 vida, 50% fuel, shield 3s
        const s = useGameStore.getState();
        s.loseLife('revive'); // hack: não chama gameover, só seta lives=1
        // Melhor: novo método reviveFromAd()
        useGameStore.getState().reviveFromAd();
      } else {
        // Toast "Anúncio não disponível, tente novamente"
      }
      setReviveAdLoading(false);
    });
  } catch {
    setReviveAdLoading(false);
  }
};
```

**`gameStore.ts` — novo método:**
```typescript
reviveFromAd: () => set((state) => ({
  status: 'ready',           // vai para tela ready (caça parado)
  lives: 1,
  fuelLowWarning: false,
  lastDamageReason: null,
  // flightBus.respawnInPlace() chamado no finishDyingToReady? Não — revive direto:
})),
// Adicionar action que faz: flightBus.respawnInPlace(); set({ status: 'playing', lives: 1, fuel: 50, shieldTimer: 3 })
```

---

### 1.5 Botão "PRÓXIMA MISSÃO" (Quick Restart)

**Arquivo:** `src/components/game/HUD.tsx`

**No Game Over:** Botão secundário (outline) que chama `startGame()` mantendo upgrades (Fase 2).

---

## 📦 FASE 2 — Meta-Progression (Dias 3–7) — **MOTOR DE RETENÇÃO D7/D30**

### 2.1 Nova Moeda: SUCATA (Scrap)

**`gameStore.ts` — novos campos:**
```typescript
scrap: number;                    // moeda atual gasta
totalScrapEarned: number;         // lifetime (para leaderboard / conquistas)
scrapMultiplier: number;          // 1.0 base, upgrades de "Sorte" aumentam
```

**Ganho de Scrap (em `Obstacles.tsx` onde `addScore` é chamado):**
```typescript
// Base scrap por abate:
const SCRAP_PER_KILL = {
  ship: 3, heli: 4, jet: 6, mine: 2,
  bridge: 25, boss: 100, fuel: 1, powerup: 5, island: 0
};
// Aplicar modo multiplier (campaign 1.0, storm 1.25, infinite crescente)
// Aplicar scrapMultiplier (upgrades Sorte)
store.addScrap(base * modeMult * store.scrapMultiplier);
```

**Persistência:** Incluir em `savePersisted` / `loadPersisted`.

---

### 2.2 Árvore de Upgrades (5 Ramos × 3 Níveis)

**`gameStore.ts` — novo estado:**
```typescript
upgrades: {
  hull: 0,      // 0-3: +1 vida máx por nível (3→4→5→6)
  tank: 0,      // 0-3: +20% capacidade fuel (100→120→144→173)
  engine: 0,    // 0-3: +15% velocidade cruzeiro/turbo
  weapons: 0,   // 0-3: cadência -15% → spread base → perfuração
  luck: 0,      // 0-3: +10% drop FUEL → +15% drop powerup → 5% 1-UP no chefe
};
```

**Custos (exemplo, balancear):**
| Ramo | Nível 1 | Nível 2 | Nível 3 |
|------|---------|---------|---------|
| Casco | 200 | 600 | 1800 |
| Tanque | 150 | 450 | 1350 |
| Motor | 250 | 750 | 2250 |
| Armas | 300 | 900 | 2700 |
| Sorte | 100 | 300 | 900 |

**Método `buyUpgrade(branch: keyof Upgrades)`** — verifica scrap, incrementa, salva, aplica efeitos imediatos.

**Efeitos aplicados:**
- `hull` → `maxLives = 3 + hull` (usado em `startGame` e `reviveFromAd`)
- `tank` → `maxFuel = 100 * (1.2 ** tank)` (usado em `JetPlayer` fuel cap)
- `engine` → `SPEED_CRUISE *= 1.15 ** engine`, `SPEED_MAX *= 1.15 ** engine`
- `weapons` → nível 1: `fireCooldown *= 0.85`; nível 2: `spreadTimer` base = 5s (sempre ativo); nível 3: balas perfuram 1 inimigo (`isEnemyPiercing` flag no bullet)
- `luck` → multiplica drop rates em `Obstacles.tsx` spawn logic

---

### 2.3 Painel "HANGAR" no Menu Principal

**Arquivo novo:** `src/components/game/HangarPanel.tsx`  
**Integrado em:** `HUD.tsx` (status `menu`, abaixo dos seletores)

**UI:**
- Grid 5 colunas (ramos) × 3 linhas (níveis)
- Cada célula: ícone, nível atual/3, custo, botão "COMPRAR" (disabled se max ou scrap insuficiente)
- Preview visual do caça ao lado: aplica `skinTint` + `trailColor` + `engineGlow` baseado em upgrades
- Tooltip hover/toque: descreve efeito do próximo nível

**`JetPlayer.tsx` lê upgrades:**  
No `useEffect` de reset ou `useFrame` inicial, lê `useGameStore.getState().upgrades` e aplica:
- `maxFuel`, `maxLives`, `speedMult`, `fireRateMult`, `bulletPierce`, `dropRateMult`

---

### 2.4 Daily Login Bonus

**`gameStore.ts` — novos campos:**
```typescript
lastLoginDate: string;      // ISO date "2026-12-09"
loginStreak: number;        // 1-7, reseta se pular dia
```

**Lógica no `startGame()` ou `setSceneReady` (primeira vez que abre o jogo no dia):**
```typescript
const today = new Date().toISOString().split('T')[0];
if (lastLoginDate !== today) {
  const yesterday = new Date(Date.now() - 864e5).toISOString().split('T')[0];
  const newStreak = lastLoginDate === yesterday ? loginStreak + 1 : 1;
  set({ lastLoginDate: today, loginStreak: newStreak });
  // Grant reward:
  const rewards = [
    { scrap: 50 },                    // Dia 1
    { scrap: 75 },                    // Dia 2
    { extraLifeNextRun: true },       // Dia 3
    { scrap: 150 },                   // Dia 4
    { scrap: 200 },                   // Dia 5
    { scrap: 300 },                   // Dia 6
    { unlockSkin: 'daily_legend' },   // Dia 7 (skin exclusiva)
  ];
  if (newStreak <= 7) applyReward(rewards[newStreak - 1]);
  if (newStreak > 7) set({ loginStreak: 1 }); // loop semanal
}
```

**Toast no Menu:** "BÔNUS DIÁRIO DIA X: +Y SUCATA" com ícone de calendário.

---

### 2.5 Conquistas → Scrap Bonus

**Em `unlockAchievement(id)` — adicionar grant:**
```typescript
const ACHIEVEMENT_SCRAP = { a1: 100, a2: 150, a3: 300, a4: 500, a5: 400, a6: 1000 };
if (ACHIEVEMENT_SCRAP[id]) addScrap(ACHIEVEMENT_SCRAP[id]);
```

---

### 2.6 Separação de Leaderboards por Modo

**CrazyGames SDK leaderboard IDs:**
- `canyon_campaign` — modo Campanha (stats base, sem upgrades)
- `canyon_storm` — modo Tempestade (stats base + 25% score)
- `canyon_infinite` — modo Infinito (com upgrades ativos)

**Em `gameStore.ts` `addScore` / `gameover`:**
```typescript
if (mode === 'campaign') CrazyGamesSDK.leaderboard.submitScore('canyon_campaign', score);
if (mode === 'storm') CrazyGamesSDK.leaderboard.submitScore('canyon_storm', score);
if (mode === 'infinite') CrazyGamesSDK.leaderboard.submitScore('canyon_infinite', score);
```

---

## 📦 FASE 3 — "Juice" & Clareza Visual (Dias 8–10) — **FEEL DE ARCADE MODERNO**

### 3.1 Screen Shake Escalonado

**Já existe:** `flightBus.shake` (0–1)  
**Expandir em `RiverWorld.tsx` (câmera) + `HUD.tsx` (CSS):**

```typescript
// RiverWorld.tsx useFrame:
const shakeIntensity = flightBus.shake; // 0-1
camera.position.x += (Math.random() - 0.5) * shakeIntensity * 1.2;
camera.position.y += (Math.random() - 0.5) * shakeIntensity * 0.8;

// HUD.tsx — novo effect no syncHud60Hz:
if (hudContainerRef.current) {
  const s = flightBus.shake;
  hudContainerRef.current.style.transform = 
    `translate(${(Math.random()-0.5)*s*8}px, ${(Math.random()-0.5)*s*8}px) 
     rotate(${(Math.random()-0.5)*s*2}deg)`;
}
```

**Valores `flightBus.shake` por evento (já definidos, confirmar):**
- Tiro: 0.02
- Explosão normal: 0.35
- Ponte/Chefe destruída: 0.75
- Morte jogador: 0.9

---

### 3.2 Hit Pause (Hit Lag)

**Arquivo:** `src/components/game/GameCanvas.tsx` ou `JetPlayer.tsx`

**Implementação:**
```typescript
// Em GameCanvas.tsx — ref timeScale
const timeScaleRef = useRef(1);
let hitPauseTimer = 0;

useFrame((state, rawDelta) => {
  if (hitPauseTimer > 0) {
    hitPauseTimer -= rawDelta;
    timeScaleRef.current = 0.05;
  } else {
    timeScaleRef.current = 1;
  }
  const dt = Math.min(rawDelta * timeScaleRef.current, 0.05);
  // passar dt para flightBus ou usar estado global
});
```

**Triggers (em `JetPlayer.tsx` e `Obstacles.tsx`):**
```typescript
// Ao tomar dano (perder vida):
flightBus.triggerHitPause(0.06); // 60ms

// Ao destruir ponte/chefe:
flightBus.triggerHitPause(0.1); // 100ms
```

**`flightBus.ts`:**
```typescript
hitPauseTimer: 0,
triggerHitPause(duration) { this.hitPauseTimer = Math.max(this.hitPauseTimer, duration); }
```

---

### 3.3 Números de Dano Flutuantes (Damage Numbers)

**Arquivo novo:** `src/components/game/DamageNumbers.tsx`  
**Pool no `flightBus.ts`:**
```typescript
// Novo pool
export const MAX_DAMAGE_NUMBERS = 32;
damageNumbers: Array<{
  active: boolean;
  x: number; y: number; z: number;
  value: number;
  type: 'normal' | 'fuel' | 'combo2' | 'combo3' | 'heal' | 'scrap';
  life: number; maxLife: number;
}> = Array.from({length: MAX_DAMAGE_NUMBERS}, () => ({active:false, x:0,y:0,z:0,value:0,type:'normal',life:0,maxLife:1}));

spawnDamageNumber(x, y, z, value, type) { ... }
```

**Cores por tipo:**
- `normal`: `#fef08a` (amarelo)
- `fuel`: `#34d399` (verde esmeralda)
- `combo2`: `#f472b6` (rosa)
- `combo3`: `#fb923c` (laranja)
- `heal`: `#60a5fa` (azul claro)
- `scrap`: `#a78bfa` (roxo)

**Render:** `InstancedMesh` com `TextGeometry` ou sprites de números (texture atlas 0-9).  
**Simples:** `HTML` overlay posicionado via `worldToScreen` (mais performático, fácil).

---

### 3.4 Trail do Caça

**`JetPlayer.tsx` — adicionar:**
```typescript
// MeshLine (three-mesh-line) ou TubeGeometry curto
// 10 segmentos, fade 0.3s, cor = skinTint
const trailRef = useRef<MeshLine>(null);
const trailPositions = useRef<Float32Array>(new Float32Array(10 * 3));

useFrame(() => {
  if (store.status !== 'playing') return;
  // Shift positions, add current jetX, jetY, jetZ
  // Update line geometry
  // Opacity baseada em speedRatio
});
```

**Performance:** 1 mesh line por jogador, 10 vértices — negligenciável.

---

### 3.5 Screen Flash na Destruição de Ponte/Chefe

**`flightBus.ts`:**
```typescript
screenFlash: 0, // 0-1
triggerScreenFlash(intensity = 1) { this.screenFlash = intensity; }
```

**`RiverWorld.tsx` — no `useFrame`:**
```typescript
if (flightBus.screenFlash > 0) {
  flightBus.screenFlash = Math.max(0, flightBus.screenFlash - dt * 4);
  // Aplicar via meshBasicMaterial fullscreen quad ou CSS overlay no HUD
}
```

**Simples (CSS em `HUD.tsx`):**
```typescript
// Em syncHud60Hz:
if (flashOverlayRef.current) {
  const f = flightBus.screenFlash;
  flashOverlayRef.current.style.opacity = f * 0.6;
  flashOverlayRef.current.style.background = `radial-gradient(circle at center, white ${f*30}%, transparent 70%)`;
}
```

---

### 3.6 Indicador de FUEL Mais Próximo (Off-Screen Arrow)

**`HUD.tsx` — novo componente `FuelIndicator.tsx`:**
```typescript
// No useFrame/syncHud60Hz:
const fuels = entitiesRef.current.filter(e => e.kind === 'fuel');
const nearest = fuels.reduce((a, b) => 
  dist(jet, a) < dist(jet, b) ? a : b, null);

if (nearest && !isOnScreen(nearest)) {
  // Calcular ângulo do vetor jet->fuel
  // Renderizar seta na borda da tela (CSS transform rotate + translate)
  // Distância em metros
}
```

---

### 3.7 Música Adaptativa Leve (Opcional, Respeita `isMuted`)

**`soundEngine.ts` — nova classe `AdaptiveMusic`:**
```typescript
// 4 layers por bioma: bass, harmony, lead, percussion
// Crossfade por setor/bioma (setTimeout 2s)
// Volume global = 0.15 (baixo, não compete com SFX)
// Pausa quando document.hidden ou isMuted
// NÃO substitui áudio procedural — complementa
```

**Camadas (exemplo bioma Emerald):**
- Bass: 41Hz sine + sub, sidechain com kick imaginário
- Harmony: pads suaves (triangle osc, filter sweep)
- Lead: melodia pentatônica simples, aleatória
- Percussion: shaker 16th notes, volume segue `speedRatio`

**Toggle no Menu:** "Música Adaptativa" (default ON, salva em prefs).

---

## 📦 FASE 4 — Integração CrazyGames SDK (Dias 11–12) — **DINHEIRO REAL**

### 4.1 Wrapper SDK (`src/utils/crazyGames.ts`)

```typescript
// src/utils/crazyGames.ts
declare global {
  interface Window {
    CrazyGames: {
      SDK: {
        init: (config: { gameId: string }) => Promise<void>;
        gameplayStart: () => void;
        gameplayStop: () => void;
        showRewardedAd: (callback: (success: boolean) => void) => void;
        showInterstitialAd: (callback: () => void) => void;
        leaderboard: {
          submitScore: (leaderboardId: string, score: number) => void;
          show: (leaderboardId: string) => void;
        };
        saveData: (data: object) => void;
        loadData: () => Promise<object>;
        user: { isLoggedIn: boolean; username: string };
        happyTime: (intensity: 'low' | 'medium' | 'high') => void;
      };
    };
  }
}

export const CrazyGamesSDK = {
  initialized: false,
  gameId: 'YOUR_GAME_ID_HERE', // Substituir pelo ID real do CrazyGames
  
  async init() {
    if (typeof window === 'undefined' || this.initialized) return;
    try {
      await window.CrazyGames.SDK.init({ gameId: this.gameId });
      this.initialized = true;
      console.log('[CrazyGames] SDK initialized');
    } catch (e) {
      console.warn('[CrazyGames] SDK init failed:', e);
    }
  },

  gameplayStart() { if (this.initialized) window.CrazyGames.SDK.gameplayStart(); },
  gameplayStop() { if (this.initialized) window.CrazyGames.SDK.gameplayStop(); },

  showRewardedAd(cb: (success: boolean) => void) {
    if (!this.initialized) { cb(false); return; }
    window.CrazyGames.SDK.showRewardedAd(cb);
  },

  showInterstitialAd(cb: () => void) {
    if (!this.initialized) { cb(); return; }
    window.CrazyGames.SDK.showInterstitialAd(cb);
  },

  submitScore(board: 'campaign' | 'storm' | 'infinite', score: number) {
    if (!this.initialized) return;
    const ids = {
      campaign: 'canyon_campaign',
      storm: 'canyon_storm',
      infinite: 'canyon_infinite'
    };
    window.CrazyGames.SDK.leaderboard.submitScore(ids[board], score);
  },

  saveData(data: object) {
    if (!this.initialized) return;
    window.CrazyGames.SDK.saveData(data);
  },

  async loadData(): Promise<object | null> {
    if (!this.initialized) return null;
    try { return await window.CrazyGames.SDK.loadData(); } catch { return null; }
  },

  happyTime(intensity: 'low' | 'medium' | 'high' = 'medium') {
    if (!this.initialized) return;
    window.CrazyGames.SDK.happyTime(intensity);
  }
};
```

---

### 4.2 Pontos de Integração no Código

| Evento | Arquivo / Método | SDK Call |
|--------|------------------|----------|
| App load | `src/app/page.tsx` `useEffect` | `CrazyGamesSDK.init()` |
| Início da run | `gameStore.startGame()` | `CrazyGamesSDK.gameplayStart()` |
| Fim da run (menu/gameover) | `gameStore.returnToMenu()` | `CrazyGamesSDK.gameplayStop()` |
| Score final / gameover | `gameStore.addScore()` final / `loseLife` → gameover | `CrazyGamesSDK.submitScore(mode, score)` |
| Botão "REVIVER GRÁTIS" | `HUD.tsx` `handleReviveAd` | `CrazyGamesSDK.showRewardedAd(cb)` |
| Botão "2× SUCATA" (Game Over) | `HUD.tsx` novo botão | `CrazyGamesSDK.showRewardedAd(cb)` → `addScrap(scrap * 2)` |
| Interstitial (a cada 3 gameovers) | `gameStore.loseLife` → conta `gameOverCount % 3 === 0` | `CrazyGamesSDK.showInterstitialAd(() => {})` |
| Salvamento (scrap, upgrades, streak) | `savePersisted()` | `CrazyGamesSDK.saveData({scrap, upgrades, streak, ...})` |
| Carregamento inicial | `loadPersisted()` → fallback `CrazyGamesSDK.loadData()` | Merge local + cloud |
| Conquista desbloqueada | `unlockAchievement()` | `CrazyGamesSDK.happyTime('medium')` |
| Ponte/chefe destruído | `Obstacles.tsx` `advanceSector()` | `CrazyGamesSDK.happyTime('low')` |

---

### 4.3 `savePersisted` Atualizado

```typescript
function savePersisted(state: GameStore): void {
  if (typeof window === 'undefined') return;
  try {
    const payload = {
      highScores: state.highScores,
      controlScheme: state.controlScheme,
      graphicsQuality: state.graphicsQuality,
      jetSkin: state.jetSkin,
      autoFire: state.autoFire,
      isMuted: state.isMuted,
      language: state.language,
      unlockedAchievements: state.achievements.filter(a => a.unlocked).map(a => a.id),
      // NOVOS:
      scrap: state.scrap,
      totalScrapEarned: state.totalScrapEarned,
      upgrades: state.upgrades,
      loginStreak: state.loginStreak,
      lastLoginDate: state.lastLoginDate,
      hasSeenTutorial: state.hasSeenTutorial,
      gameOverCount: state.gameOverCount,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    // Cloud backup
    CrazyGamesSDK.saveData(payload);
  } catch {}
}
```

---

### 4.4 `loadPersisted` com Fallback Cloud

```typescript
function loadPersisted(): PersistedData {
  if (typeof window === 'undefined') return {};
  try {
    const local = window.localStorage.getItem(STORAGE_KEY);
    const localData = local ? JSON.parse(local) : {};
    // Tentar cloud (async, não bloqueia)
    CrazyGamesSDK.loadData().then(cloudData => {
      if (cloudData && cloudData.totalScrapEarned > (localData.totalScrapEarned || 0)) {
        // Merge: preferir cloud para progresso, local para prefs
        const merged = { ...localData, ...cloudData, 
          controlScheme: localData.controlScheme, // prefs locais
          graphicsQuality: localData.graphicsQuality,
          language: localData.language,
        };
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        // Atualizar store (precisa de setState ou reload)
        window.location.reload(); // simples
      }
    }).catch(() => {});
    return localData;
  } catch { return {}; }
}
```

---

## 📦 FASE 5 — Polish de Portal (Dia 13) — **APROVAÇÃO + DESTAQUE**

### 5.1 Assets Obrigatórios CrazyGames

| Asset | Spec | Fonte |
|-------|------|-------|
| **Ícone** | 512×512 PNG, cantos arredondados, legível 64×64 | `public/assets/app-icon.png` → redesenhar |
| **Screenshot 1 (Ação)** | 1280×720, gameplay: caça atirando, inimigos, FUEL, combo x3 visível | Capturar no dev |
| **Screenshot 2 (Meta)** | 1280×720, Menu Hangar com upgrades visíveis | Capturar no dev |
| **Screenshot 3 (Boss)** | 1280×720, Encouraçado + barra HP + partículas | Capturar no dev |
| **Banner/Thumbnail** | 1280×720, título + caça + "FREE" badge | Designer |

### 5.2 Metadados da Página

**`src/app/layout.tsx` — atualizar:**
```typescript
export const metadata: Metadata = {
  title: 'Canyon Strike 2.5D',
  description: 'Vertical 2.5D river strike arcade. Upgrade your jet, survive the canyon, climb the leaderboard. 60FPS, offline-ready, no ads unless you choose.',
  openGraph: {
    title: 'Canyon Strike 2.5D',
    description: 'Tactical river air strike • Procedural audio & 60 FPS',
    images: ['/assets/og-image.png'], // 1200×630
  },
  twitter: { card: 'summary_large_image' },
};
```

### 5.3 Descrição Curta (PT/EN) para Submissão

**EN:**
> Canyon Strike 2.5D — Vertical arcade river strike. Fly through illustrated canyons, manage fuel, destroy armored bridges and battleship bosses. Upgrade your jet with scrap, unlock 5 upgrade paths, compete on leaderboards. 60FPS HD graphics, 100% procedural audio, works offline. Keyboard + 3 touch control schemes.

**PT:**
> Canyon Strike 2.5D — Ataque aéreo arcade vertical em 2.5D HD. Voe por cânions ilustrados, gerencie combustível, destrua pontes blindadas e chefes encouraçados. Melhore seu caça com sucata, desbloqueie 5 caminhos de upgrade, dispute leaderboards. 60 FPS, áudio 100% procedural, funciona offline. Teclado + 3 esquemas de toque.

### 5.4 Tags CrazyGames
`arcade`, `shooter`, `vertical-scroller`, `upgrades`, `leaderboard`, `offline`, `touch-friendly`, `procedural-audio`, `2.5d`, `retro`

### 5.5 Controles na Descrição (Obrigatório)
> **Teclado:** Setas / WASD mover • Espaço / Z / Enter atirar • P / Esc pausar  
> **Mobile:** Arrasto Direto (uma mão) • Joystick Virtual Analógico • D-Pad Clássico 4-vias

---

## 🗂️ Arquivos Novos / Modificados — Resumo

### Novos Arquivos
| Arquivo | Fase | Descrição |
|---------|------|-----------|
| `src/utils/crazyGames.ts` | 4 | SDK wrapper completo |
| `src/components/game/HangarPanel.tsx` | 2 | UI de upgrades no menu |
| `src/components/game/DamageNumbers.tsx` | 3 | Pool de números flutuantes |
| `src/components/game/FuelIndicator.tsx` | 3 | Seta off-screen para FUEL |
| `src/components/game/TutorialOverlay.tsx` | 1 | Overlay de tutorial interativo |
| `src/utils/adaptiveMusic.ts` | 3 (opcional) | Música adaptativa por bioma |

### Arquivos Modificados (Críticos)
| Arquivo | Fases | Principais Mudanças |
|---------|-------|---------------------|
| `src/store/gameStore.ts` | 1,2,4 | Novos campos (scrap, upgrades, tutorial, daily, revive), métodos (buyUpgrade, reviveFromAd, addScrap), save/load expandido |
| `src/components/game/HUD.tsx` | 1,2,3,4,5 | Tutorial overlay, Hangar button, Revive ad button, 2x scrap button, Damage numbers consumption, Near-miss toast, Fuel indicator, Screen flash CSS, Leaderboard submit |
| `src/components/game/JetPlayer.tsx` | 1,2,3 | Near-miss detection, shield 3s initial, upgrade effects (speed, fuel, fireRate, pierce), trail, hit pause trigger |
| `src/components/game/Obstacles.tsx` | 1,2,3 | Scrap drops, drop rate multipliers (luck upgrade), bullet pierce logic, screen flash/happyTime triggers |
| `src/components/game/GameCanvas.tsx` | 3 | Hit pause timeScale global |
| `src/utils/flightBus.ts` | 1,2,3 | nearMissQueue, damageNumbers pool, screenFlash, hitPauseTimer, triggerHitPause |
| `src/utils/soundEngine.ts` | 1,3 | playNearMiss(), AdaptiveMusic class (opcional) |
| `src/components/game/riverGen.ts` | — | (sem mudanças, mas `sampleRiverAtZ` usado por near-miss) |
| `src/app/page.tsx` | 4 | CrazyGamesSDK.init() no useEffect |
| `src/app/layout.tsx` | 5 | Metadata OG, description |
| `capacitor.config.json` / `tauri.conf.json` | — | Version bump para 1.2.0 |

---

## ⚠️ Regras de Ouro (Não Quebrar)

1. **60 FPS garantido** — Toda nova feature usa pools existentes (`InstancedMesh`, `flightBus` arrays). Zero `new Three.Object3D()` por frame.
2. **Zero re-renders React no loop** — HUD 60Hz via `requestAnimationFrame` + refs DOM direto. Estado React só para menus.
3. **Offline-first** — SDK calls com `try/catch` + fallback `localStorage`. Jogo 100% jogável sem internet.
4. **Ads nunca bloqueiam** — Rewarded só para benefícios (revive, 2× scrap). Interstitial máx 1/3 gameovers, nunca mid-run.
5. **Leaderboards separados** — Campanha/Tempestade = stats base. Infinito = com upgrades. Nunca misturar.
6. **Mobile performance** — Modo `graphicsQuality: 'low'` desliga Bloom, DPR=1, sem som de música. Testar em dispositivo real.
7. **Versionamento** — `package.json` + `android/app/build.gradle` (`versionCode++`) + `src-tauri/tauri.conf.json` + `src-tauri/Cargo.toml` **sempre juntos**.

---

## 📋 Checklist de Validação (Antes de Build Final)

- [ ] `npm run verify` passa (tsc --noEmit + build)
- [ ] `npm run dev` — tutorial aparece na 1ª run, avança corretamente
- [ ] 4 vidas iniciais + escudo 3s funcionando
- [ ] Near-miss: som + toast "+10 QUASE!" ao raspar margem/inimigo
- [ ] Game Over: botão "REVIVER GRÁTIS" carrega rewarded ad, revive no mesmo setor com 1 vida + 50% fuel
- [ ] Scrap ganho ao destruir inimigos/pontes, persistido no localStorage
- [ ] Hangar abre no menu, mostra 5 ramos × 3 níveis, compra gasta scrap, aplica efeitos
- [ ] Daily bonus: dia 1 = 50 scrap, dia 3 = vida extra próxima run, dia 7 = skin exclusiva
- [ ] Conquistas dão scrap bônus ao desbloquear
- [ ] Hit pause 60ms ao tomar dano, 100ms ao destruir ponte/chefe
- [ ] Números de dano flutuantes aparecem (amarelo/verde/rosa/laranja/roxo)
- [ ] Trail do caça visível, cor = skin, fade 0.3s
- [ ] Screen flash branco radial ao destruir ponte/chefe
- [ ] Seta indicadora de FUEL mais próximo na borda da tela
- [ ] CrazyGames SDK: `init`, `gameplayStart/Stop`, `submitScore` (3 leaderboards), `showRewardedAd` (revive + 2x scrap), `showInterstitialAd` (1/3 gameovers), `saveData/loadData`, `happyTime`
- [ ] Build Android: `npm run build && npx cap sync android && cd android && ./gradlew assembleDebug` → APK roda em device
- [ ] Build Windows: `npx tauri build` → EXE roda
- [ ] Screenshots 1280×720 capturadas (ação, hangar, boss)
- [ ] Ícone 512×512 atualizado
- [ ] Metadata OG em `layout.tsx`

---

## 🚀 Próximos Passos (Pós-Lançamento v1.2.0)

| Ideia | Prioridade | Esforço |
|-------|------------|---------|
| **Seasonal Events** (Natal, Halloween — bioma temporário + skin) | Média | 2 dias |
| **Daily Challenge** (seed fixa, leaderboard diário separado) | Média | 1 dia |
| **Cloud Save completo** (CrazyGames `user.isLoggedIn` → sync automático) | Baixa | 1 dia |
| **Web Monetization / Coil** (pagamento por tempo jogado) | Baixa | 2 horas |
| **Analytics custom** (funil: tutorial→1ª ponte→1º chefe→upgrade→D7) | Alta | 1 dia |
| **A/B Test: tutorial skip rate vs D1** | Alta | Config only |

---

## 📝 Notas para IA / Dev que Implementar

1. **Leia o código base primeiro** — `flightBus.ts`, `gameStore.ts`, `JetPlayer.tsx`, `Obstacles.tsx`, `HUD.tsx` são o coração. Entenda o fluxo de `useFrame` e o padrão de pools.
2. **Não use `useState`/`useEffect` dentro de `useFrame`** — só refs e `flightBus` mutável.
3. **Tailwind + CSS custom** — Use `className` com `dark:` não necessário (tema escuro fixo). Safe areas: `env(safe-area-inset-*)`.
4. **TypeScript strict** — Tipar tudo. `PersistedData` expandido deve ser compatível com saves antigos (campos opcionais).
5. **Teste mobile real** — Chrome DevTools device toolbar NÃO substitui toque real, vibração, `navigator.vibrate`, `pointer: coarse`.
6. **CrazyGames SDK** — Só existe em produção (domínio `*.crazygames.com`). Em `localhost` falha silenciosamente — `try/catch` obrigatório.
7. **Commits pequenos** — 1 commit por feature (ex: `feat: near-miss feedback`, `feat: scrap currency`, `feat: hangar panel`).
8. **Branch** — `feature/crazygames-phase1`, `feature/crazygames-phase2`, etc. Merge via PR após `npm run verify`.

---

**Fim do Spec.**  
Qualquer IA/desenvolvedor com este documento + acesso ao repo deve ser capaz de implementar todas as 5 fases na ordem, sem ambiguidade.