# Pacote de submissão — assets e metadados

Gerado em 09/12/2026 a partir do build real (`main` após os commits de combate e juice).

## Arquivos em `portal-assets/`

- `512x512.png` — ícone quadrado (CrazyGames exige 512×512)
- `512x384.png` — card horizontal 4:3 (GameDistribution)
- `200x120.png` — thumb pequena (GameDistribution)
- `screenshot-menu.png` — 1280×720, menu com Hangar
- `screenshot-acao.png` — 1280×720, gameplay com `+50` flutuante e SHIELD ativo
- `screenshot-explosao.png` — 1280×720, explosão sobre inimigo no setor 3
- `screenshot-chefe.png` — 1280×720, encouraçado com barra `BATTLESHIP (5/12)`

Reproduzir ícones e cards: `python3 scripts/portal_assets.py`
Screenshots saem do jogo rodando (`python3 scripts/serve.py out 3011`), não de script.

## Descrição — inglês (portal internacional)

```
Canyon Strike 2.5D

Vertical arcade air strike through a continuous canyon river. Fly low, keep the
tank topped up, and hold the trigger.

Destroy patrol ships, gunships, mines and enemy jets. Every fourth sector an
armored battleship blocks the river — it fires back in fans, curtains and aimed
volleys, and it gets tougher each time you meet it. Shoot the bridge, cross the
sector, take the scrap.

Features
- 3 modes: Campaign, Storm (score bonus) and Endless (rising multiplier)
- 4 biomes that flow into each other with no loading cut
- Fuel matters: refuel in flight or the engine quits
- Scrap economy with a 5-branch, 3-level upgrade hangar
- Daily bonus with a 1-7 streak
- Procedural audio — every sound is synthesized, no music files
- Keyboard on desktop, three touch schemes on mobile

No install, no login, no purchases. Open and fly.
```

## Descrição — português

```
Canyon Strike 2.5D

Shooter aéreo arcade de rolagem vertical sobre um rio de cânion contínuo. Voe
baixo, abasteça em voo e segure o gatilho.

Destrua navios-patrulha, helicópteros, minas e caças inimigos. A cada quatro
setores um encouraçado blindado bloqueia o rio — ele atira em leque, cortina e
rajada mirada, e fica mais forte a cada encontro. Derrube a ponte, cruze o
setor, recolha a sucata.

Recursos
- 3 modos: Campanha, Tempestade (bônus de pontos) e Infinito (multiplicador crescente)
- 4 biomas em cenário contínuo, sem corte de carregamento
- Combustível importa: abasteça em voo ou o motor para
- Economia de sucata com árvore de 5 ramos × 3 níveis no Hangar
- Bônus diário com sequência de 1 a 7 dias
- Áudio 100% procedural — todo som é sintetizado, sem arquivos de música
- Teclado no desktop, três esquemas de toque no celular

Sem instalação, sem login, sem compras. Abre e joga.
```

## Controles (inglês, para o campo do portal)

```
DESKTOP
Arrow keys or A/D — move
Arrow up/down or W/S — accelerate / brake
Space, Z or Enter — fire
P or Esc — pause

MOBILE (portrait)
Direct drag, virtual joystick, or classic D-pad
Tap after a crash to launch again
```

## Pendências que dependem de você (não são código)

- Criar conta em `developer.gamedistribution.com` (login + 2FA)
- Vídeo de capa — 30 s de gameplay gravado; não dá para gerar em VM sem GPU
- Build Android (`versionCode` +1 nos 6 lugares da versão) se for publicar o APK
- Aprovar as descrições acima antes do envio, se o portal exigir texto em inglês

## Limite conhecido do teste

Os screenshots saíram de renderer SwiftShader (VM sem GPU) a ~16 FPS. A imagem
estática está correta; o vídeo de capa precisa de máquina com GPU.
