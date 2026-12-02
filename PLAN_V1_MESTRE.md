# Plano Mestre V1 — **Canyon Strike 2.5D** (`com.canyonstrike.hd`)

> **Visão do Projeto:** Shooter arcade vertical em **2.5D** inspirado no clássico de ataque aéreo em rios e cânions (estilo *River Raid*), construído com a mesma arquitetura moderna de 60 FPS de **Jungle Relic 2.5D** — pronto para publicação própria no **Android** e **Windows**.
>
> **Pasta do Projeto:** `E:\Apps\canyon-strike-25d`  
> **Identificador / Pacote:** `com.canyonstrike.hd`  
> **Orientação:** **Retrato (`sensorPortrait`)** no Android/celular (ideal para jogar com uma mão via Arrasto Direto) + janela `1280×800` redimensionável no Windows.  
> **Status Geral:** Fases 1 a 5 `✅ CONCLUÍDA` (V1.0)

---

## Arquitetura & Invariantes Técnicos (60 FPS Mobile/Desktop)

- **Stack Principal:** Next.js 14 (`output: 'export'`, `images: { unoptimized: true }`), React 18, TypeScript, Tailwind CSS, Zustand v5, Three.js + `@react-three/fiber` + `@react-three/drei` + `@react-three/postprocessing`.
- **Renderização & Brilho Consistente:** `<Canvas flat shadows={graphicsQuality === 'high'} dpr={graphicsQuality === 'high' ? [1, 1.5] : 1}>` (`THREE.NoToneMapping`) sem `Vignette`, garantindo que o modo **Leve** mantenha exatamente o mesmo brilho e cores do modo **Alta**.
- **Zero Alocações / Zero Re-render a 60Hz:**
  - Telemetria e estado de alta frequência (`jetX`, `jetY`, `jetZ`, `jetSpeed`, `fuel`, `shake`, projéteis e partículas) trafegam em [flightBus.ts](file:///e:/Apps/canyon-strike-25d/src/utils/flightBus.ts).
  - [gameStore.ts](file:///e:/Apps/canyon-strike-25d/src/store/gameStore.ts) recebe atualizações apenas em eventos discretos e persiste configurações/recordes/conquistas no `localStorage` (`canyon_strike_v2`).
  - Barra de `FUEL` atualizada diretamente via DOM (`requestAnimationFrame`).
  - Partículas (`MAX_PARTICLES = 140`) e projéteis (`MAX_BULLETS = 48`) em **`InstancedMesh`** com `frustumCulled={false}`.
  - Máximo de 2 luzes dinâmicas e `.dispose()` obrigatório de materiais/texturas.
- **Empacotamento:** Capacitor 8 (`android/`) + Tauri v2 (`src-tauri/`) gerando `dist-builds/Canyon-Strike-25D.apk` (`25.494.389` bytes) e `dist-builds/Canyon-Strike-25D.exe` (`29.408.256` bytes).

---

## Roadmap Concluído em 5 Fases

### ✅ Fase 1 — Scaffold, Cenário do Rio 2.5D Ilustrado & Caça
- [x] Inicializar projeto Next.js 14 + TypeScript + Tailwind + Zustand + R3F + Capacitor 8 + Tauri v2 em `E:\Apps\canyon-strike-25d` (`package.json`: `"name": "canyon-strike-25d"`).
- [x] Pipeline visual 2.5D HD padrão *Jungle Relic V10*:
  - `src/utils/chromaKeyMaterial.ts` com suporte a transparência RGBA nativa (`useNativeAlpha`), anti-halo 8-vizinhos e degradê `uFade` nas bordas.
  - Assets ilustrados HD com RGBA pré-processado em `public/assets/`: `canyon-river-tile.jpg`, `canyon-canopy-ext.jpg`, `canyon-cliff-tile.jpg`, `jet-sheet.png`, `enemies-sheet.png`, `props-canyon-sheet.png` e `bridge-boss-sheet.png`.
- [x] `src/components/game/riverGen.ts` e `src/components/game/RiverWorld.tsx`:
  - Leito amplo (`56` unidades, canal navegável `~ -12.8` a `+12.8`) usando `canyon-river-tile.jpg` com `MirroredRepeatWrapping` (zero linhas brancas) fundido via `uFade` sobre `canyon-canopy-ext.jpg` + props costeiros ilustrados.
- [x] `src/components/game/JetPlayer.tsx`:
  - Caça ilustrado 2.5D HD em 3 ângulos com banking direcional corrigido, sombra suave projetada na água e 3 pinturas (*Tático*, *Carmesim*, *Stealth*).

---

### ✅ Fase 2 — Física de Voo, Combustível (`FUEL`), Tiros & Pontes Checkpoint
- [x] Controles de voo clássicos:
  - Movimento lateral ágil dentro das margens visíveis; colidir explode o caça (`dying` ~`0,8s`) e reposiciona parado no centro do mesmo trecho (`ready`), aguardando tecla ou toque para decolar sem voltar o cenário.
  - Controle de velocidade de avanço (**Acelerar `↑/W`** `18.5`, **Cruzeiro** `12.2`, **Frear `↓/S`** `5.2` para abastecer suavemente).
- [x] Pool de projéteis (`MAX_BULLETS = 48`) com `frustumCulled={false}`, disparo manual padrão na Barra de Espaço (`Z`/`Enter` e opção de Tiro Automático na Pausa).
- [x] Mecânica clássica de **Combustível (`FUEL`)**:
  - Medidor contínuo no HUD (`requestAnimationFrame`), alerta `LOW FUEL` visual/sonoro abaixo de `25%` e pane seca em `0%`.
  - Tanques flutuantes **`FUEL`** com placa de identificação: sobrevoar abastece a `+60%/s` com halo verde-esmeralda e som crescente; atirar explode o tanque por `+80` pontos.
- [x] **Pontes de Setor (Checkpoints):**
  - A cada `180m`, ponte blindada esticada de margem a margem (`30.0 × 5.2`) com aviso prévio no HUD; destruir gera explosão, fanfarra, escudo breve e avança para o próximo bioma.

---

### ✅ Fase 3 — Frota Inimiga, Chefes de Ponte, Power-ups & 4 Biomas
- [x] Inimigos clássicos ilustrados 2.5D HD:
  - **Navio-Patrulha** e **Mina Naval** assentados rente à superfície da água (`y = 0.14`) sem sombra aérea deslocada.
  - **Helicóptero** e **Caça Interceptador** em voo (`y = 1.8`) com sombra suave projetada na água.
- [x] **4 Biomas Progressivos Luminosos (ciclo + Modo Infinito):**
  1. *Cânion Esmeralda*
  2. *Desfiladeiro Pôr do Sol*
  3. *Tempestade no Delta*
  4. *Operação Noturna*
- [x] **Power-ups Aéreos:** Tiro Triplo (`SPREAD`) e Escudo Defletor (`SHIELD`).
- [x] **Chefes de Ponte (Setores 4, 8, 12…):** Navio Encouraçado blindado (`16.5 × 6.2`) com barra de HP no HUD.

---

### ✅ Fase 4 — Controles Mobile em Retrato, Áudio Procedural & HUD V1.0
- [x] **Controles Mobile (Retrato — `MobileControls.tsx`):**
  - **1. Arrasto Direto (Padrão em Retrato)** + **2. Joystick Virtual Analógico** + **3. D-Pad Clássico 4-vias**.
  - Suporte completo no Windows/Desktop a **Teclado** (`←/→/A/D`, `↑/↓/W/S`, `Espaço/Z` tiro, `P/Esc` pausa).
- [x] **Áudio 100% Procedural (`soundEngine.ts`) & Haptics (`haptics.ts`):**
  - Desbloqueio síncrono no clique/tecla inicial (`unlock()`), turbina contínua reativa à velocidade (sem música de fundo, fiel ao River Raid), disparo de canhão, explosões em 2 camadas, bipe de `LOW FUEL`, abastecimento ascendente e fanfarra de setor.
  - Suspensão automática do `AudioContext` em segundo plano (`visibilitychange`) + `triggerHaptic()`.
- [x] **HUD & Menu sem Sobreposições:**
  - Tela de carregamento (`0% → 100%`) sincronizada em `src/app/page.tsx` com a entrada do Menu e cenário 2.5D.
  - Menu limpo com **Campanha / Tempestade / Infinito**, **3 Pinturas**, **Arrasto / Joystick / D-Pad**, **Alta / Leve**, **Conquistas (6)** e **Top 5 Local** persistidos em `localStorage`.

---

### ✅ Fase 5 — Arte Oficial, Builds Offline & Documentação
- [x] Ícone oficial limpo sem texto (`public/assets/app-icon.png`) e splash cinematográfico (`public/assets/splash-master.png`) com o título **`CANYON STRIKE 2.5D`**.
- [x] `capacitor.config.json` (`com.canyonstrike.hd`), `android/` travado em `sensorPortrait` (com `android/local.properties` e JBR configurado) e `src-tauri/` (janela desktop `1280×800` redimensionável).
- [x] Validado `npx tsc --noEmit` (0 erros), `npm run build` (`out/`), gerado `dist-builds/Canyon-Strike-25D.apk` e `dist-builds/Canyon-Strike-25D.exe`, criado `CHANGELOG.md` e atualizado `README.md`.

### ✅ Fase 6 — Responsividade Multi-tela, Ritmo Clássico & Polimento Comercial (`v1.0.1` → `v1.1.0`)
- [x] Enquadramento dinâmico `getViewportProfile()` para Desktop, Tablet Retrato e Celular Retrato com margens rochosas visíveis dos dois lados e compensação `spriteScale`.
- [x] Ritmo clássico estilo *River Raid* (`2.8` freio / `5.6` cruzeiro / `14.0` turbo) com aceleração proporcional e zona morta vertical (`deadzone = 0.22`) no Arrasto Direto touch.
- [x] Extras comerciais `v1.1.0`: Vida Extra `1-UP` a cada `5.000` pts, Combo `x2/x3`, Ilhas/Bifurcações no rio (Setor ≥ 3) com `FUEL` lateral, HUD 60Hz de `SPREAD`/`SHIELD`/`COMBO`, toast de conquistas, navegação completa (`Menu Principal` na pausa e Game Over), estatísticas de missão e modos diferenciados (`Campanha`, `Tempestade +25%`, `Infinito`).
- [x] Pronto para empacotamento de loja Google Play (`.aab` assinado via `./android/gradlew -p android bundleRelease`) e publicação Windows.

---

## Critérios de Verificação Alcançados
1. `npx tsc --noEmit` — **0 erros** de tipagem.
2. `npm run build` — exportação estática em `out/` concluída sem falhas.
3. Binários offline gerados e atualizados em `dist-builds/Canyon-Strike-25D.apk` e `dist-builds/Canyon-Strike-25D.exe`.
4. Brilho consistente em `Alta` e `Leve` via `<Canvas flat>` (`THREE.NoToneMapping`) e zero re-renders a 60Hz.
