export type Language = 'en' | 'pt';

export const en = {
  // HUD & Status
  sectorWord: 'Sector',
  sectorUpper: 'SECTOR',
  soundLabel: 'Sound',
  pauseLabel: 'Pause',
  extraLifeBanner: '+1 EXTRA LIFE (1-UP)!',
  battleship: 'Battleship',
  bridgeAheadBanner: '🌉 SECTOR BRIDGE AHEAD — DESTROY TO ADVANCE!',
  achievementPrefix: 'Achievement:',
  crashPrefix: '⚠ Crash:',
  lastLife: '⚠ LAST LIFE!',
  livesLeftSuffix: 'LIVES LEFT',
  pressToLaunch: 'Press any key or tap to launch',

  // Menu Principal
  operationTag: 'Operation Canyon 2.5D',
  menuSubtitle: 'Tactical river air strike • Procedural audio & 60 FPS',
  missionMode: 'Mission Mode',
  modeCampaign: 'Campaign',
  modeStorm: 'Storm',
  modeEndless: 'Endless',
  modeDescCampaign: 'Classic biome progression • Boss every 4 sectors',
  modeDescStorm: 'Constant storm weather • +25% score bonus',
  modeDescEndless: 'Endless arcade • Rising multiplier per sector',
  jetPaint: 'Jet / Paint',
  skinTactical: 'Tactical',
  skinCrimson: 'Crimson',
  skinStealth: 'Stealth',
  touchControl: 'Touch Control',
  directDrag: 'Direct Drag',
  virtualJoystick: 'Virtual Joystick',
  classicDpad: 'Classic D-Pad',
  graphics: 'Graphics',
  highHd: 'High (HD)',
  lightPerf: 'Light (Performance)',
  languageLabel: 'Language',
  launchMission: 'Launch Mission',
  achievements: 'Achievements',
  keyboardHint: 'Keys: Arrows / WASD • Space/Z fire • P/Esc pause • v1.2.1',
  localTop5: 'Local Top 5:',

  // Menu de Pausa
  paused: 'PAUSED',
  autoFire: 'Auto-Fire',
  controlShortLabel: 'Control:',
  dragShort: 'Drag',
  joystickShort: 'Joystick',
  dpadShort: 'D-Pad',
  graphicsShortLabel: 'Graphics:',
  highShort: 'High',
  lightShort: 'Light',
  resume: 'Resume',
  restart: 'Restart',
  mainMenu: 'Main Menu',

  // Game Over
  newRecord: '★ New Best!',
  jetDown: 'JET DOWN',
  scoreLabel: 'SCORE',
  bestLabel: 'BEST',
  killsLabel: 'KILLS',
  bridgesLabel: 'BRIDGES',
  flyAgain: 'Fly Again',

  // Loading
  loadingSubtitle: 'Preparing Squadron & HD Terrain',
  loadingLabel: 'LOADING',

  // Mobile Controls (aria-label)
  ariaFire: 'Fire',
  ariaAccelerate: 'Accelerate',
  ariaLeft: 'Left',
  ariaBrake: 'Brake',
  ariaRight: 'Right',

  // Biomas
  biomeEmerald: 'Emerald Canyon',
  biomeSunset: 'Sunset Gorge',
  biomeStorm: 'Delta Storm',
  biomeNight: 'Night Operation',

  // Conquistas
  achA1Title: 'Baptism of Fire',
  achA1Desc: 'Destroy the first sector bridge.',
  achA2Title: 'On the Edge of the Tank',
  achA2Desc: 'Refuel with less than 15% FUEL.',
  achA3Title: 'Ace of the Skies',
  achA3Desc: 'Reach 5,000 points in one mission.',
  achA4Title: 'Ironclad Hunter',
  achA4Desc: 'Defeat a Bridge Boss.',
  achA5Title: 'Storm Survivor',
  achA5Desc: 'Complete the Storm sector.',
  achA6Title: 'Canyon Legend',
  achA6Desc: 'Reach Sector 8.',

  // Motivos de Colisão / Queda
  dmgFuel: 'Out of Fuel (No FUEL)',
  dmgBank: 'Canyon Edge',
  dmgIsland: 'Canyon Island',
  dmgShip: 'Patrol Ship',
  dmgHeli: 'Helicopter',
  dmgJet: 'Enemy Jet',
  dmgMine: 'Naval Mine',
  dmgBridge: 'Armored Bridge',
  dmgBoss: 'Battleship',
  dmgBullet: 'Enemy Fire',
  dmgCollision: 'Collision',

  // Tutorial
  tutorialMove: 'SLIDE or press ← → to steer',
  tutorialFire: 'TAP or press SPACE to fire',
  tutorialThrottle: 'DRAG ↑↓ or W/S to speed up / slow down',
  tutorialFuel: 'FLY OVER FUEL to refuel',
  tutorialSkip: 'SKIP',
  tutorialDone: 'Ready. Launch!',

  // Hangar / upgrades
  upg_hull: 'Hull',
  upg_hull_desc: '+1 max life per level',
  upg_tank: 'Tank',
  upg_tank_desc: '+20% fuel capacity per level',
  upg_engine: 'Engine',
  upg_engine_desc: '+15% speed per level',
  upg_weapons: 'Weapons',
  upg_weapons_desc: '-15% fire cooldown per level',
  upg_luck: 'Luck',
  upg_luck_desc: '+10% drop rate per level',
} as const;

export type StringKey = keyof typeof en;

export const pt: Record<StringKey, string> = {
  // HUD & Status
  sectorWord: 'Setor',
  sectorUpper: 'SETOR',
  soundLabel: 'Som',
  pauseLabel: 'Pausar',
  extraLifeBanner: '+1 VIDA EXTRA (1-UP)!',
  battleship: 'Encouraçado',
  bridgeAheadBanner: '🌉 PONTE DE SETOR À FRENTE — DESTRUA PARA AVANÇAR!',
  achievementPrefix: 'Conquista:',
  crashPrefix: '⚠ Impacto:',
  lastLife: '⚠ ÚLTIMA VIDA!',
  livesLeftSuffix: 'VIDAS RESTANTES',
  pressToLaunch: 'Pressione qualquer tecla ou toque para decolar',

  // Menu Principal
  operationTag: 'Operação Cânion 2.5D',
  menuSubtitle: 'Ataque aéreo tático no rio • Áudio procedural & 60 FPS',
  missionMode: 'Modo de Missão',
  modeCampaign: 'Campanha',
  modeStorm: 'Tempestade',
  modeEndless: 'Infinito',
  modeDescCampaign: 'Progressão clássica de biomas • Chefes a cada 4 setores',
  modeDescStorm: 'Clima de tempestade constante • Bônus de +25% nos pontos',
  modeDescEndless: 'Arcade contínuo • Multiplicador crescente por setor',
  jetPaint: 'Caça / Pintura',
  skinTactical: 'Tático',
  skinCrimson: 'Carmesim',
  skinStealth: 'Stealth',
  touchControl: 'Controle Touch',
  directDrag: 'Arrasto Direto',
  virtualJoystick: 'Joystick Virtual',
  classicDpad: 'D-Pad Clássico',
  graphics: 'Gráficos',
  highHd: 'Alta (HD)',
  lightPerf: 'Leve (Economia)',
  languageLabel: 'Idioma',
  launchMission: 'Decolar Missão',
  achievements: 'Conquistas',
  keyboardHint: 'Teclado: Setas / WASD • Espaço/Z atira • P/Esc pausa • v1.2.1',
  localTop5: 'Top 5 Local:',

  // Menu de Pausa
  paused: 'PAUSADO',
  autoFire: 'Tiro Automático',
  controlShortLabel: 'Controle:',
  dragShort: 'Arrasto',
  joystickShort: 'Joystick',
  dpadShort: 'D-Pad',
  graphicsShortLabel: 'Gráficos:',
  highShort: 'Alta',
  lightShort: 'Leve',
  resume: 'Continuar',
  restart: 'Reiniciar',
  mainMenu: 'Menu Principal',

  // Game Over
  newRecord: '★ Novo Recorde!',
  jetDown: 'CAÇA ABATIDO',
  scoreLabel: 'PONTUAÇÃO',
  bestLabel: 'RECORDE',
  killsLabel: 'ABATES',
  bridgesLabel: 'PONTES',
  flyAgain: 'Voar Novamente',

  // Loading
  loadingSubtitle: 'Preparando Esquadrão & Terreno HD',
  loadingLabel: 'CARREGANDO',

  // Mobile Controls (aria-label)
  ariaFire: 'Atirar',
  ariaAccelerate: 'Acelerar',
  ariaLeft: 'Esquerda',
  ariaBrake: 'Frear',
  ariaRight: 'Direita',

  // Biomas
  biomeEmerald: 'Cânion Esmeralda',
  biomeSunset: 'Desfiladeiro Pôr do Sol',
  biomeStorm: 'Tempestade no Delta',
  biomeNight: 'Operação Noturna',

  // Conquistas
  achA1Title: 'Batismo de Fogo',
  achA1Desc: 'Destrua a primeira ponte de setor.',
  achA2Title: 'No Limite do Tanque',
  achA2Desc: 'Abasteça com menos de 15% de FUEL.',
  achA3Title: 'Ases dos Céus',
  achA3Desc: 'Alcance 5.000 pontos em uma missão.',
  achA4Title: 'Caçador de Encouraçados',
  achA4Desc: 'Derrote um Chefe de Ponte.',
  achA5Title: 'Sobrevivente da Tempestade',
  achA5Desc: 'Complete o setor de Tempestade.',
  achA6Title: 'Lenda do Cânion',
  achA6Desc: 'Chegue ao Setor 8.',

  // Motivos de Colisão / Queda
  dmgFuel: 'Pane Seca (Sem FUEL)',
  dmgBank: 'Margem do Cânion',
  dmgIsland: 'Ilha do Cânion',
  dmgShip: 'Navio-Patrulha',
  dmgHeli: 'Helicóptero',
  dmgJet: 'Caça Inimigo',
  dmgMine: 'Mina Naval',
  dmgBridge: 'Ponte Blindada',
  dmgBoss: 'Encouraçado',
  dmgBullet: 'Tiro Inimigo',
  dmgCollision: 'Colisão',

  // Tutorial
  tutorialMove: 'DESLIZE ou use ← → para pilotar',
  tutorialFire: 'TOQUE ou aperte ESPAÇO para atirar',
  tutorialThrottle: 'ARRASTE ↑↓ ou W/S para acelerar / frear',
  tutorialFuel: 'SOBREVOE o FUEL para abastecer',
  tutorialSkip: 'PULAR',
  tutorialDone: 'Pronto. Decolar!',

  // Hangar / upgrades
  upg_hull: 'Casco',
  upg_hull_desc: '+1 vida máxima por nível',
  upg_tank: 'Tanque',
  upg_tank_desc: '+20% de combustível por nível',
  upg_engine: 'Motor',
  upg_engine_desc: '+15% de velocidade por nível',
  upg_weapons: 'Armas',
  upg_weapons_desc: '-15% de recarga por nível',
  upg_luck: 'Sorte',
  upg_luck_desc: '+10% de chance de drop por nível',
};

export const strings: Record<Language, Record<StringKey, string>> = { en, pt };

export function getBiomeName(
  biome: 'emerald' | 'sunset' | 'storm' | 'night',
  lang: Language,
): string {
  const map = strings[lang];
  if (biome === 'emerald') return map.biomeEmerald;
  if (biome === 'sunset') return map.biomeSunset;
  if (biome === 'storm') return map.biomeStorm;
  return map.biomeNight;
}

export function getAchievementTitle(id: string, lang: Language): string {
  const map = strings[lang];
  if (id === 'a1') return map.achA1Title;
  if (id === 'a2') return map.achA2Title;
  if (id === 'a3') return map.achA3Title;
  if (id === 'a4') return map.achA4Title;
  if (id === 'a5') return map.achA5Title;
  if (id === 'a6') return map.achA6Title;
  return id;
}

export function getAchievementDesc(id: string, lang: Language): string {
  const map = strings[lang];
  if (id === 'a1') return map.achA1Desc;
  if (id === 'a2') return map.achA2Desc;
  if (id === 'a3') return map.achA3Desc;
  if (id === 'a4') return map.achA4Desc;
  if (id === 'a5') return map.achA5Desc;
  if (id === 'a6') return map.achA6Desc;
  return '';
}

const DAMAGE_KEY_BY_ALIAS: Record<string, StringKey> = {
  fuel: 'dmgFuel',
  'Pane Seca (Sem FUEL)': 'dmgFuel',
  'Out of Fuel (No FUEL)': 'dmgFuel',
  bank: 'dmgBank',
  'Margem do Cânion': 'dmgBank',
  'Canyon Edge': 'dmgBank',
  island: 'dmgIsland',
  'Ilha do Cânion': 'dmgIsland',
  'Canyon Island': 'dmgIsland',
  ship: 'dmgShip',
  'Navio-Patrulha': 'dmgShip',
  'Patrol Ship': 'dmgShip',
  heli: 'dmgHeli',
  'Helicóptero': 'dmgHeli',
  Helicopter: 'dmgHeli',
  jet: 'dmgJet',
  'Caça Inimigo': 'dmgJet',
  'Enemy Jet': 'dmgJet',
  mine: 'dmgMine',
  'Mina Naval': 'dmgMine',
  'Naval Mine': 'dmgMine',
  bridge: 'dmgBridge',
  'Ponte Blindada': 'dmgBridge',
  'Armored Bridge': 'dmgBridge',
  boss: 'dmgBoss',
  Encouraçado: 'dmgBoss',
  Battleship: 'dmgBoss',
  bullet: 'dmgBullet',
  'Tiro Inimigo': 'dmgBullet',
  'Enemy Fire': 'dmgBullet',
  collision: 'dmgCollision',
  'Colisão': 'dmgCollision',
  Collision: 'dmgCollision',
};

export function getDamageReasonLabel(codeOrText: string, lang: Language): string {
  const key = DAMAGE_KEY_BY_ALIAS[codeOrText];
  return key ? strings[lang][key] : codeOrText;
}
