# Canyon Strike 2.5D (`com.canyonstrike.hd`)

Shooter arcade aéreo vertical em **2.5D HD** inspirado nos clássicos de ataque a rios e cânions (*River Raid*), construído sobre a arquitetura de 60 FPS do **Jungle Relic 2.5D**, com arte ilustrada, áudio 100% procedural e builds portáteis offline para **Android (Retrato)** e **Windows**.

---

## Destaques da Versão 1.0

- **Visual 2.5D HD Ilustrado sem Costuras:** cenário principal `canyon-river-tile.jpg` integrado à extensão de selva `canyon-canopy-ext.jpg` com fusão suave `uFade` e `MirroredRepeatWrapping` (zero linhas brancas), além de sprite sheets RGBA nativos pré-processados sem halos (`jet-sheet.png`, `enemies-sheet.png`, `props-canyon-sheet.png`, `bridge-boss-sheet.png`).
- **Brilho Idêntico em Alta e Leve:** `<Canvas flat>` (`THREE.NoToneMapping`) com `Bloom` seletivo no modo `Alta`, garantindo que o modo `Leve` mantenha exatamente as mesmas cores e luminosidade.
- **Zero Re-render em 60Hz:** cinemática do caça, barras de `FUEL` via DOM `requestAnimationFrame` e pools `InstancedMesh` de projéteis (`48`) e partículas (`140`) trafegam no barramento mutável [flightBus.ts](file:///e:/Apps/canyon-strike-25d/src/utils/flightBus.ts).
- **Gameplay Clássico Fiel:**
  - Disparo manual com a **Barra de Espaço** (ou `Z`/`Enter`, com opção de Tiro Automático na Pausa).
  - Postos flutuantes **`FUEL`**: segurar **Frear (`↓/S`)** permite abastecer suavemente a `+60%/s` com halo verde-esmeralda, e atirar explode o tanque por `+80` pontos.
  - Respawn clássico (`dying` → `ready` → `playing`): explosão de `0,8s`, novo caça parado no centro do rio exibindo motivo do impacto e vidas restantes, decolando no mesmo ponto ao pressionar qualquer tecla ou tocar na tela.
  - Pontes blindadas a cada `180m`, **Encouraçado Chefe** nos setores `4, 8, 12…`, power-ups (`SPREAD` e `SHIELD`), **4 biomas** luminosos e **3 pinturas** do caça.
- **Áudio 100% Procedural (estilo River Raid):** sem música de fundo; turbina contínua que varia frequência e fluxo de ar conforme a velocidade, canhão aéreo, explosões em 2 camadas, bipe de `LOW FUEL`, abastecimento ascendente e suspensão automática em segundo plano (`visibilitychange`).
- **Controles Completos:** Teclado no Windows (`←/→/A/D`, `↑/↓/W/S`, `Espaço/Z`, `P`) e 3 modos touch no Android em Retrato (**Arrasto Direto**, **Joystick Virtual Analógico** e **D-Pad Clássico**).

---

## Estrutura Principal

- `src/app/page.tsx` — Tela de carregamento (`0% → 100%`) sincronizada com a entrada do Menu e cenário 2.5D.
- `src/components/game/GameCanvas.tsx` — `<Canvas flat>` (`THREE.NoToneMapping`), `<Bloom>` seletivo e `ProgressReporter` / `SceneReadySignal`.
- `src/components/game/RiverWorld.tsx` — Cenário contínuo sem costuras, extensão lateral com `uFade`, props costeiros e câmera 2.5D.
- `src/components/game/JetPlayer.tsx` — Caça 2.5D com banking direcional, controle de velocidade/tiro, combustível, respawn clássico e turbina contínua.
- `src/components/game/Obstacles.tsx` — Inimigos assentados na água/ar, `FUEL`, power-ups, pontes de setor, chefes e pools `InstancedMesh`.
- `src/components/game/HUD.tsx` & `MobileControls.tsx` — Interface responsiva sem sobreposições e controles mobile.
- `src/store/gameStore.ts` — Estado discreto Zustand v5 com persistência em `localStorage` (`canyon_strike_v2`).
- `src/utils/` — `chromaKeyMaterial.ts`, `flightBus.ts`, `soundEngine.ts` e `haptics.ts`.
- `public/assets/` — `app-icon.png`, `splash-master.png`, `canyon-river-tile.jpg`, `canyon-canopy-ext.jpg`, `canyon-cliff-tile.jpg`, `jet-sheet.png`, `enemies-sheet.png`, `props-canyon-sheet.png`, `bridge-boss-sheet.png`.

---

## Comandos

### Desenvolvimento & Verificação
```powershell
npm run dev
npx tsc --noEmit
npm run build
```

### Gerar APK Android (`dist-builds/Canyon-Strike-25D.apk`)
```powershell
npm run build
npx cap sync android
.\android\gradlew.bat -p android assembleDebug
Copy-Item "android\app\build\outputs\apk\debug\app-debug.apk" "dist-builds\Canyon-Strike-25D.apk" -Force
```

### Gerar Executável Windows (`dist-builds/Canyon-Strike-25D.exe`)
```powershell
npx tauri build --no-bundle
Copy-Item "src-tauri\target\release\canyon_strike_25d.exe" "dist-builds\Canyon-Strike-25D.exe" -Force
```

Consulte também o roadmap completo em [PLAN_V1_MESTRE.md](./PLAN_V1_MESTRE.md) e o histórico em [CHANGELOG.md](./CHANGELOG.md).
