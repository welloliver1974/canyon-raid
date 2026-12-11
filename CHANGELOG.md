# Changelog — Canyon Strike 2.5D (`com.canyonstrike.hd`)

## [1.2.1] — 2026-12-10

Correções nascidas de teste real no celular (Wellington, 10/12): "itens fora do
rio que não dá pra pegar", "leito do rio estreito", "parece item pra atirar".

- **Rio e canal agora vêm da mesma fonte.** A textura serpenteava e o canal
  lógico (`sampleRiverAtZ`) serpenteava com outra fórmula; as duas geometrias
  divergiam até 44-46% em trechos ruins, e 19% do canal navegável caía sobre a
  pedra. Textura trocada por faixa reta medida (`canyon-river-straight.jpg`:
  água em 52% da largura, centro em 50,5%, variação de 1,4%) e canal derivado
  dela. `src/game/riverChannel.ts` é a fonte única.
- **Leito mais largo:** recorte horizontal `RIVER_ZOOM_X = 0.65` (recorte, não
  escala — esticar criou emendas visíveis e foi descartado). Água na tela
  passou de 31-56% para ~78% da largura.
- **Alcance lateral derivado do canal:** `dragSpanX` era número solto (7,6 no
  celular) menor que a meia-largura do canal. O caça não chegava à própria
  margem do rio. Agora deriva do que o jogador vê.
- **Props decorativos fora da água:** `propMinX` era `plano * 0.39`, calibrado
  para a água antiga; com o rio largo caía dentro do rio e a vegetação boiava.
- **Cenário deixa de parecer coletável:** props escurecidos (`#38503c`,
  opacidade 0,82), ancorados (empurrados para fora, 25% maiores, cortados pela
  borda) e com sombra oval no chão. Regra de linguagem visual: coletável é
  claro e saturado; cenário é escuro e dessaturado.
- 14 testes novos em `tests/riverChannel.test.ts`, incluindo dois que
  reproduzem os bugs originais e falham se as constantes soltas voltarem.


## [1.2.0] — 2026-12-09

- **Combate inimigo de verdade (o buraco maior do jogo):** até aqui **nenhum**
  inimigo atirava — `spawnBullet(..., isEnemy=true)` nunca era chamado. A única
  forma de perder vida era colidir de frente, então ficar parado no centro do rio
  era seguro. Agora:
  - Helicópteros, caças e o chefe atiram, com cadência que encurta por setor e
    piso para não virar parede de projétil.
  - Mira com antecipação parcial limitada a 55% da velocidade (perseguição cheia
    é injusta de esquivar).
  - Projétil inimigo é menor que o do jogador — a distinção visual é o tamanho.
  - Chefe endurece a cada aparição: 12 HP no setor 4, 15 no 8, teto em 30.
  - Três padrões de salva (`fan`, `aimed`, `curtain`) alternando por aparição.
  - Esquadrilhas em V a partir do setor 2.
  - `playHit` (flash de acerto) separado da explosão de morte; `playEnemyShot`.
  - Motivo de queda `Enemy Fire` / `Tiro Inimigo` no game over.
- **Juice com medição:** trail do jato em `InstancedMesh` de 18 quads e números
  flutuantes de pontos no DOM. Medido A/B no mesmo renderer: **sem diferença de
  FPS**. Kill switch em `flightBus.trailEnabled`.
- **Wrapper de portal:** `src/platform/portal.ts` para CrazyGames v3 e
  GameDistribution — detecção por host, init que nunca lança, `gameplayStart/Stop`,
  `happytime`, e `requestAd` onde `adError` **não** recompensa. O SDK externo só é
  baixado quando o host é do portal (fora dele o init do CrazyGames espera 7 s).
- **Pacote de submissão:** `portal-assets/` com ícone 512×512, cards 512×384 e
  200×120, quatro screenshots 1280×720 e descrições EN/PT.
- **Testes:** 79 casos em 6 suítes (`npm test`), todos no gate do CI.
  Dois bugs reais pegos por teste: `enemyFireInterval` devolvia `NaN` com setor
  inválido, e `detectPortal` aceitava `notcrazygames.com` como portal.


## [1.1.0] — 2026-12-02
- **Polimento Comercial & Extras Arcade Clássicos:**
  - **Vida Extra (`1-UP`):** ganho automático de `+1` vida a cada `5.000` pontos (limite de 5 vidas) com arpejo retrô `playExtraLife()` (`soundEngine.ts`) e banner `+1 VIDA EXTRA (1-UP)!`.
  - **Sequência de Abates (`COMBO x2 / x3`):** janela de `4s` em `flightBus.ts` multiplicando pontos em `2×` (3+ abates) e `3×` (6+ abates) sem re-renders por frame.
  - **Ilhas & Bifurcações no Rio (Setor ≥ 3):** ilhas centrais com textura de rocha e vegetação 2.5D dividindo o rio em duas rotas navegáveis (desktop e celular) acompanhadas de posto `FUEL` estratégico em um dos braços (`Obstacles.tsx`).
  - **HUD Tático 60Hz & Navegação Completa:** pílulas ao vivo de `⚡ SPREAD`, `🛡 SHIELD` e `🔥 COMBO` via DOM `requestAnimationFrame`, toast automático ao desbloquear conquistas, descrição por modo no Menu, botão **Menu Principal** na Pausa e Game Over, selo `★ NOVO RECORDE!`, estatísticas de **Abates** e **Pontes** no Game Over e versão `v1.1.0` no rodapé (`HUD.tsx`).
  - **Modos Diferenciados & Preferências:** `Campanha` (`1.0×`), `Tempestade` (`1.25×` bônus de pontos) e `Infinito` (multiplicador crescente por setor até `2.0×`), além de persistência de `isMuted` em `localStorage` e pausa via `P` ou `Esc`.
- Atualizados `README.md`, `PLAN_V1_MESTRE.md`, `CHANGELOG.md` e recompilados `dist-builds/Canyon-Strike-25D.apk` e `dist-builds/Canyon-Strike-25D.exe`.

## [1.0.4] — 2026-12-02
- **Ritmo Arcade Vertical Clássico:**
  - Velocidades ajustadas em `JetPlayer.tsx` e `flightBus.ts` para compensar o maior fluxo óptico do cenário 2.5D HD: **Cruzeiro sem apertar nada em `5.6 u/s`**, **Freio até `2.8 u/s`** e **Turbo até `14.0 u/s`** (2,5× o cruzeiro).
  - Reequilibrado o consumo de `FUEL` (`1.6%/s` em cruzeiro até `3.1%/s` no turbo) e suavizada a velocidade lateral dos inimigos em `Obstacles.tsx` (`ship: 1.8`, `heli: 2.6`, `jet: 5.6`).
- Recompilados `dist-builds/Canyon-Strike-25D.apk` e `dist-builds/Canyon-Strike-25D.exe`.

## [1.0.3] — 2026-12-02
- **Recalibração de Velocidade & Aceleração Proporcional:**
  - Nova curva de voo em `JetPlayer.tsx` e `flightBus.ts`: **Cruzeiro calmo sem apertar nada em `8.2 u/s`** (antes `12.2`), **Freio até `4.5 u/s`** (antes `5.2`) e **Turbo proporcional até `16.5 u/s`** (antes `18.5` instantâneo).
  - **Zona morta vertical (`deadzone = 0.22`)** no modo Arrasto Direto touch (`MobileControls.tsx`), evitando disparos acidentais de velocidade máxima ao deslizar o dedo lateralmente.
  - Reequilibrado o consumo de `FUEL` (`2.1%/s` em cruzeiro até `3.4%/s` no turbo) e a curva de áudio da turbina (`4.5 → 16.5`).
- Recompilados os binários offline `dist-builds/Canyon-Strike-25D.apk` e `dist-builds/Canyon-Strike-25D.exe`.

## [1.0.2] — 2026-12-02
- **Ampliação das Margens Laterais em Retrato (Celular & Tablet):**
  - Ajuste fino da câmera e largura do rio em `riverGen.ts` para revelar mais paredões rochosos, raízes e vegetação nas laterais no **Celular Retrato** (`camY: 41.0`, `camFov: 58°`, `riverPlaneW: 29`, `halfWidthBase: 6.8`) e no **Tablet Retrato** (`camY: 31.0`, `camFov: 52°`, `riverPlaneW: 40`, `halfWidthBase: 9.2`).
  - Adicionado `spriteScale` em `ViewportProfile` (`1.22` celular, `1.08` tablet, `1.0` desktop) aplicado ao caça (`JetPlayer.tsx`), inimigos, `FUEL`, power-ups, projéteis e hitboxes (`Obstacles.tsx`), preservando o tamanho visual das naves na tela mesmo com a câmera mais aberta.
  - Perfil **Windows / Desktop (`aspect >= 1.25`)** mantido 100% inalterado.
- Recompilado `dist-builds/Canyon-Strike-25D.apk`.

## [1.0.1] — 2026-12-02
- **Responsividade Total (Celular Retrato, Tablet e Desktop):** perfil dinâmico `getViewportProfile()` em `riverGen.ts` ajustando `fov`, distância da câmera, largura do rio (`32` no celular retrato, `44` no tablet, `56` no desktop), pontes e chefes para que ambas as margens apareçam inteiras sem cortes laterais.
- **Controles Touch em Celulares e Tablets:** detecção real de tela touch (`pointer: coarse` / `maxTouchPoints`) em `MobileControls.tsx`, escala de arrasto proporcional e respeito a `env(safe-area-inset-bottom)`.
- **HUD & Modais com Safe Area e Zero Sobreposições:** uso de `h-[100dvh]`, `env(safe-area-inset-*)`, header e barra de `FUEL` compactos em telas estreitas e margens seguras em todas as telas (`loading`, `menu`, `playing`, `ready`, `paused`, `gameover`).
- Recompilados os binários offline `dist-builds/Canyon-Strike-25D.apk` e `dist-builds/Canyon-Strike-25D.exe`.

## [1.0.0] — 2026-12-02

### Fase 1 — Cenário 2.5D HD & Caça Tático
- Arquitetura Next.js 14 (`output: 'export'`), React 18, TypeScript, Tailwind CSS, Zustand v5 e Three.js / React Three Fiber a 60 FPS com zero re-renders por frame (`flightBus.ts`).
- Renderização `<Canvas flat>` (`THREE.NoToneMapping`) sem `Vignette`, garantindo brilho idêntico entre os modos **Alta** e **Leve**.
- Cenário base ilustrado (`canyon-river-tile.jpg`) ampliado para `56` unidades (canal navegável `~ -12.8` a `+12.8`) com fusão lateral orgânica (`canyon-canopy-ext.jpg` + shader `uFade`), `MirroredRepeatWrapping` sem linhas brancas e props costeiros ilustrados (`props-canyon-sheet.png`).
- Caça ilustrado 2.5D HD (`jet-sheet.png`) com transparência RGBA nativa pré-processada (zero halos), banking direcional corrigido, sombra suave projetada na água e 3 pinturas (*Tático*, *Carmesim*, *Stealth*).

### Fase 2 — Física de Voo, Combustível (`FUEL`), Tiros & Pontes Checkpoint
- Controle lateral preciso + aceleração (`↑/W`) e freio suave (`↓/S` a `5.2`) para abastecimento estratégico.
- Pool `InstancedMesh` de projéteis (`MAX_BULLETS = 48`) e explosões (`MAX_PARTICLES = 140`) com `frustumCulled={false}` e disparo manual padrão na **Barra de Espaço** (`e.preventDefault()`).
- Tanques flutuantes **`FUEL`** com placa legível (sem círculos ao redor): sobrevoar abastece continuamente a `+60%/s` com halo verde-esmeralda; atirar destrói o tanque por `+80` pontos.
- Pontes blindadas esticadas de margem a margem (`30.0 × 5.2`) garantidas a cada `180m` com aviso prévio no HUD e transição de setor/bioma.
- Respawn clássico de ataque aéreo: explosão de `~0,8s` (`dying`), novo caça parado no centro do rio (`ready`) exibindo motivo do impacto e vidas restantes sem voltar o cenário, decolando ao apertar qualquer tecla nova ou tocar/clicar na tela.

### Fase 3 — Frota Inimiga, Chefes, Power-ups & 4 Biomas
- Inimigos ilustrados 2.5D HD (`enemies-sheet.png` e `bridge-boss-sheet.png`): **Navio-Patrulha** e **Mina Naval** assentados rente à superfície da água (`y = 0.14`, sem efeito de flutuação nem círculos ao redor), **Helicóptero** e **Caça Interceptador** em voo com sombra na água, e **Encouraçado Chefe** (`16.5 × 6.2`) nos setores `4, 8, 12…` com barra de HP no HUD.
- Removidas pedras letais ambíguas no meio do canal para navegação limpa e justa.
- Power-ups aéreos de **Tiro Triplo (`SPREAD`)** e **Escudo Defletor (`SHIELD`)**.
- 4 biomas luminosos progressivos: *Cânion Esmeralda*, *Desfiladeiro Pôr do Sol*, *Tempestade no Delta* e *Operação Noturna*.

### Fase 4 — Controles Mobile, Áudio Procedural & HUD V1.0
- Controles touch em **Arrasto Direto**, **Joystick Virtual Analógico** e **D-Pad Clássico**, além de suporte completo a teclado no Desktop.
- Motor de áudio 100% procedural (`soundEngine.ts`) com foco tático (sem música de fundo): desbloqueio síncrono (`unlock()`), turbina contínua reativa à velocidade, disparo de canhão, explosões em 2 camadas, bipe de `LOW FUEL`, abastecimento ascendente, fanfarra de setor e suspensão automática em segundo plano (`visibilitychange`).
- Tela de carregamento (`0% → 100%`) sincronizada em `src/app/page.tsx` garantindo que Menu e cenário apareçam juntos; HUD sem sobreposições em nenhuma tela (`menu`, `playing`, `ready`, `paused`, `gameover`), conquistas (6) e Top 5 local persistidos em `localStorage` (`canyon_strike_v2`).

### Fase 5 — Arte Oficial & Empacotamento Multiplataforma
- Ícone oficial limpo sem texto (`public/assets/app-icon.png`) e splash cinematográfico (`public/assets/splash-master.png`).
- Build Android via Capacitor 8 (`android/`, travado em `sensorPortrait`) gerando `dist-builds/Canyon-Strike-25D.apk` (`25.494.389` bytes).
- Build Windows via Tauri v2 (`src-tauri/`, janela `1280×800` redimensionável) gerando `dist-builds/Canyon-Strike-25D.exe` (`29.408.256` bytes).
- Documentação consolidada em `README.md`, `PLAN_V1_MESTRE.md` e `CHANGELOG.md`.
