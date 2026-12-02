# Canyon Strike 2.5D (`com.canyonstrike.hd`)

Shooter arcade aéreo vertical em **2.5D HD** inspirado nos clássicos de ataque a rios e cânions (*River Raid*), construído sobre a arquitetura de 60 FPS do **Jungle Relic 2.5D**, com arte ilustrada, áudio 100% procedural e builds portáteis offline para **Android (Retrato)** e **Windows**.

---

## Destaques da Versão 1.1.0

- **Visual 2.5D HD Ilustrado sem Costuras:** cenário principal `canyon-river-tile.jpg` integrado à extensão de selva `canyon-canopy-ext.jpg` com fusão suave `uFade` e `MirroredRepeatWrapping` (zero linhas brancas), além de sprite sheets RGBA nativos pré-processados sem halos (`jet-sheet.png`, `enemies-sheet.png`, `props-canyon-sheet.png`, `bridge-boss-sheet.png`).
- **Enquadramento Responsivo & Controles Touch Reais:** perfil dinâmico `getViewportProfile()` em `riverGen.ts` para **Celular Retrato**, **Tablet Retrato** e **Desktop Widescreen**, com `spriteScale` proporcional e zona morta vertical no Arrasto Direto (`MobileControls.tsx`).
- **Brilho Idêntico em Alta e Leve:** `<Canvas flat>` (`THREE.NoToneMapping`) com `Bloom` seletivo no modo `Alta`, garantindo que o modo `Leve` mantenha exatamente as mesmas cores e luminosidade.
- **Zero Re-render em 60Hz:** cinemática do caça, barra de `FUEL`, badges de power-up/combo via DOM `requestAnimationFrame` e pools `InstancedMesh` de projéteis (`48`) e partículas (`140`) trafegam no barramento mutável [flightBus.ts](file:///e:/Apps/canyon-strike-25d/src/utils/flightBus.ts).
- **Gameplay Clássico Fiel (*River Raid*):**
  - Velocidade cadenciada (`2.8` freio / `5.6` cruzeiro sem apertar nada / `14.0` turbo proporcional), disparo manual com **Barra de Espaço** (`Z`/`Enter`, ou Tiro Automático opcional na Pausa) e pausa via **`P`** ou **`Esc`**.
  - Postos flutuantes **`FUEL`** (`+60%/s`), **Ilhas e bifurcações no rio** (a partir do Setor 3), **Vida Extra (`1-UP`)** a cada `5.000` pontos, **Combo `x2 / x3`**, pontes blindadas a cada `180m` e **Encouraçado Chefe** nos setores `4, 8, 12…`.
  - Respawn clássico (`dying` → `ready` → `playing`): explosão de `0,8s`, novo caça parado no centro do rio exibindo motivo do impacto e vidas restantes, decolando no mesmo ponto ao pressionar qualquer tecla ou tocar na tela.
  - **3 Modos diferenciados:** `Campanha` (`1.0×`), `Tempestade` (`+25%` pts) e `Infinito` (multiplicador crescente por setor), além de **4 biomas**, **3 pinturas**, toast de **Conquistas**, estatísticas de missão e retorno direto ao **Menu Principal**.
- **Áudio 100% Procedural (estilo River Raid):** sem música de fundo; turbina contínua reativa à velocidade, canhão aéreo, explosões em 2 camadas, bipe de `LOW FUEL`, abastecimento ascendente, `1-UP` e suspensão automática em segundo plano (`visibilitychange`).
- **Controles Completos:** Teclado no Windows (`←/→/A/D`, `↑/↓/W/S`, `Espaço/Z`, `P/Esc`) e 3 modos touch no Android em Retrato (**Arrasto Direto**, **Joystick Virtual Analógico** e **D-Pad Clássico**).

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

### Gerar App Bundle Assinado para Google Play (`.aab`)
1. Gere uma keystore de publicação uma única vez com `keytool -genkey -v -keystore canyon-release.keystore -alias canyonstrike -keyalg RSA -keysize 2048 -validity 10000`.
2. Configure `signingConfigs.release` em `android/app/build.gradle` (sem versionar a keystore/senhas no Git) e execute:
```powershell
npm run build
npx cap sync android
.\android\gradlew.bat -p android bundleRelease
```
O arquivo pronto para upload na Play Console estará em `android\app\build\outputs\bundle\release\app-release.aab`.

### Gerar Executável Windows (`dist-builds/Canyon-Strike-25D.exe`)
```powershell
npx tauri build --no-bundle
Copy-Item "src-tauri\target\release\canyon_strike_25d.exe" "dist-builds\Canyon-Strike-25D.exe" -Force
```

Consulte também o roadmap completo em [PLAN_V1_MESTRE.md](./PLAN_V1_MESTRE.md) e o histórico em [CHANGELOG.md](./CHANGELOG.md).
