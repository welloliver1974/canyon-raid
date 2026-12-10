import { create } from 'zustand';
import {
  type UpgradeBranch,
  type Upgrades,
  buyUpgradeLevel,
  computeDailyBonus,
  normalizeUpgrades,
  scrapForKill,
  todayIso,
} from '@/game/economy';
import { flightBus } from '@/utils/flightBus';
import { soundEngine } from '@/utils/soundEngine';
import { Language, strings, getBiomeName } from '@/i18n/strings';

export type GameStatus =
  | 'menu'
  | 'playing'
  | 'dying'
  | 'ready'
  | 'paused'
  | 'gameover';
export type GameMode = 'campaign' | 'storm' | 'infinite';
export type ControlScheme = 'drag' | 'joystick' | 'dpad';
export type GraphicsQuality = 'high' | 'low';
export type JetSkin = 'tactical' | 'crimson' | 'stealth';

export type BiomeId = 'emerald' | 'sunset' | 'storm' | 'night';

export const BIOMES: Record<
  BiomeId,
  {
    name: string;
    skyColor: string;
    fogColor: string;
    waterTint: string;
    bankTint: string;
    lightColor: string;
    lightIntensity: number;
  }
> = {
  emerald: {
    name: 'Emerald Canyon',
    skyColor: '#0c2320',
    fogColor: '#0e2c27',
    waterTint: '#ffffff',
    bankTint: '#ffffff',
    lightColor: '#ffffff',
    lightIntensity: 1.35,
  },
  sunset: {
    name: 'Sunset Gorge',
    skyColor: '#29150e',
    fogColor: '#3f2116',
    waterTint: '#ffe4bd',
    bankTint: '#f5cfa8',
    lightColor: '#ffe0bd',
    lightIntensity: 1.5,
  },
  storm: {
    name: 'Delta Storm',
    skyColor: '#0d1924',
    fogColor: '#152536',
    waterTint: '#cde6f5',
    bankTint: '#b8d0dc',
    lightColor: '#e2f1ff',
    lightIntensity: 1.4,
  },
  night: {
    name: 'Night Operation',
    skyColor: '#081021',
    fogColor: '#0e1930',
    waterTint: '#9dc2e8',
    bankTint: '#8da9c9',
    lightColor: '#c4dcff',
    lightIntensity: 1.3,
  },
};

export interface Achievement {
  id: string;
  title: string;
  desc: string;
  unlocked: boolean;
}

const INITIAL_ACHIEVEMENTS: Achievement[] = [
  { id: 'a1', title: 'Baptism of Fire', desc: 'Destroy the first sector bridge.', unlocked: false },
  { id: 'a2', title: 'On the Edge of the Tank', desc: 'Refuel with less than 15% FUEL.', unlocked: false },
  { id: 'a3', title: 'Ace of the Skies', desc: 'Reach 5,000 points in one mission.', unlocked: false },
  { id: 'a4', title: 'Ironclad Hunter', desc: 'Defeat a Bridge Boss.', unlocked: false },
  { id: 'a5', title: 'Storm Survivor', desc: 'Complete the Storm sector.', unlocked: false },
  { id: 'a6', title: 'Canyon Legend', desc: 'Reach Sector 8.', unlocked: false },
];

const STORAGE_KEY = 'canyon_strike_v2';

/**
 * Vidas iniciais de uma partida.
 * Era 3. Subiu para 4 junto com o escudo de spawn de 3 s: um novato perdia as tres
 * vidas nos primeiros 40 s e nao chegava a ver o primeiro chefe, que e' o gancho do jogo.
 * Alterar aqui muda o estado inicial e o startGame de uma vez.
 */
export const STARTING_LIVES = 4;

interface PersistedData {
  highScores?: number[];
  controlScheme?: ControlScheme;
  graphicsQuality?: GraphicsQuality;
  jetSkin?: JetSkin;
  autoFire?: boolean;
  isMuted?: boolean;
  language?: Language;
  unlockedAchievements?: string[];
  hasSeenTutorial?: boolean;
  // Entrega 2 — todos opcionais de proposito: um save antigo (canyon_strike_v2)
  // nao tem estes campos e precisa carregar sem zerar nada.
  scrap?: number;
  totalScrapEarned?: number;
  upgrades?: Partial<Upgrades>;
  lastLoginDate?: string;
  loginStreak?: number;
}



function loadPersisted(): PersistedData {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as PersistedData;
  } catch {
    return {};
  }
}

function savePersisted(state: GameStore): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: PersistedData = {
      highScores: state.highScores,
      controlScheme: state.controlScheme,
      graphicsQuality: state.graphicsQuality,
      jetSkin: state.jetSkin,
      autoFire: state.autoFire,
      isMuted: state.isMuted,
      language: state.language,
      unlockedAchievements: state.achievements.filter((a) => a.unlocked).map((a) => a.id),
      hasSeenTutorial: state.hasSeenTutorial,
      scrap: state.scrap,
      totalScrapEarned: state.totalScrapEarned,
      upgrades: state.upgrades,
      lastLoginDate: state.lastLoginDate,
      loginStreak: state.loginStreak,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignora bloqueio de storage
  }
}

interface GameStore {
  status: GameStatus;
  mode: GameMode;
  controlScheme: ControlScheme;
  autoFire: boolean;
  graphicsQuality: GraphicsQuality;
  jetSkin: JetSkin;
  isMuted: boolean;
  musicEnabled: boolean;
  language: Language;

  score: number;
  highScores: number[];
  lives: number;
  sector: number;
  biome: BiomeId;
  fuelLowWarning: boolean;
  bossHp: number;
  bossMaxHp: number;
  lastDamageReason: string | null;
  bridgeAlert: boolean;
  sectorBanner: string | null;
  nextExtraLifeScore: number;
  kills: number;
  bridgesDestroyed: number;
  isNewRecord: boolean;
  recentAchievement: Achievement | null;
  sceneReady: boolean;
  loadProgress: number;
  achievements: Achievement[];
  resetCounter: number;
  /** Tutorial interativo de entrada. 0 = inativo, 1..4 = passo atual. */
  tutorialStep: number;
  hasSeenTutorial: boolean;

  /** Sucata disponivel para gastar no Hangar. */
  scrap: number;
  /** Sucata acumulada na vida toda (para conquistas e futuro leaderboard). */
  totalScrapEarned: number;
  upgrades: Upgrades;
  /** Data ISO (YYYY-MM-DD) do ultimo bonus diario coletado. */
  lastLoginDate: string;
  /** Sequencia atual do bonus diario, 1..7. */
  loginStreak: number;
  /** Recompensa do dia a mostrar no menu, se houver. */
  dailyBonusMessage: string | null;

  setMode: (mode: GameMode) => void;
  setControlScheme: (scheme: ControlScheme) => void;
  setAutoFire: (val: boolean) => void;
  setGraphicsQuality: (q: GraphicsQuality) => void;
  setJetSkin: (skin: JetSkin) => void;
  toggleMute: () => void;
  toggleMusic: () => void;
  setLanguage: (language: Language) => void;
  setSceneReady: (ready: boolean) => void;
  setLoadProgress: (progress: number) => void;

  startGame: () => void;
  returnToMenu: () => void;
  togglePause: () => void;
  registerKill: (isBridgeOrBoss: boolean) => void;
  addScore: (pts: number) => void;
  advanceSector: () => void;
  loseLife: (reason?: string) => void;
  finishDyingToReady: () => void;
  resumeFromReady: () => void;
  clearDamageReason: () => void;
  clearSectorBanner: () => void;
  clearRecentAchievement: () => void;
  setBridgeAlert: (active: boolean) => void;
  setFuelLowWarning: (low: boolean) => void;
  setBossStatus: (hp: number, maxHp: number) => void;
  unlockAchievement: (id: string) => void;
  advanceTutorial: () => void;
  skipTutorial: () => void;
  addScrap: (amount: number) => void;
  buyUpgrade: (branch: UpgradeBranch) => boolean;
  checkDailyBonus: () => void;
  clearDailyBonusMessage: () => void;
}

const BIOME_ORDER: BiomeId[] = ['emerald', 'sunset', 'storm', 'night'];
const initialPersisted = loadPersisted();

export const useGameStore = create<GameStore>((set, get) => ({
  status: 'menu',
  mode: 'campaign',
  controlScheme: initialPersisted.controlScheme ?? 'drag',
  autoFire: initialPersisted.autoFire ?? false,
  graphicsQuality: initialPersisted.graphicsQuality ?? 'high',
  jetSkin: initialPersisted.jetSkin ?? 'tactical',
  isMuted: initialPersisted.isMuted ?? false,
  musicEnabled: true,
  language: initialPersisted.language ?? 'en',

  score: 0,
  highScores: initialPersisted.highScores ?? [4500, 3200, 2100, 1400, 800],
  lives: STARTING_LIVES,
  sector: 1,
  biome: 'emerald',
  fuelLowWarning: false,
  bossHp: 0,
  bossMaxHp: 0,
  lastDamageReason: null,
  bridgeAlert: false,
  sectorBanner: null,
  nextExtraLifeScore: 5000,
  tutorialStep: 0,
  hasSeenTutorial: initialPersisted.hasSeenTutorial ?? false,
  scrap: typeof initialPersisted.scrap === 'number' ? Math.max(0, initialPersisted.scrap) : 0,
  totalScrapEarned:
    typeof initialPersisted.totalScrapEarned === 'number'
      ? Math.max(0, initialPersisted.totalScrapEarned)
      : 0,
  upgrades: normalizeUpgrades(initialPersisted.upgrades),
  lastLoginDate: initialPersisted.lastLoginDate ?? '',
  loginStreak: typeof initialPersisted.loginStreak === 'number' ? initialPersisted.loginStreak : 0,
  dailyBonusMessage: null,
  kills: 0,
  bridgesDestroyed: 0,
  isNewRecord: false,
  recentAchievement: null,
  sceneReady: false,
  loadProgress: 0,
  achievements: INITIAL_ACHIEVEMENTS.map((a) => ({
    ...a,
    unlocked: initialPersisted.unlockedAchievements?.includes(a.id) ?? false,
  })),
  resetCounter: 0,

  setMode: (mode) => set({ mode }),
  setControlScheme: (controlScheme) => {
    set({ controlScheme });
    savePersisted(get());
  },
  setAutoFire: (autoFire) => {
    set({ autoFire });
    savePersisted(get());
  },
  setGraphicsQuality: (graphicsQuality) => {
    set({ graphicsQuality });
    savePersisted(get());
  },
  setJetSkin: (jetSkin) => {
    set({ jetSkin });
    savePersisted(get());
  },
  toggleMute: () => {
    set((s) => ({ isMuted: !s.isMuted }));
    savePersisted(get());
  },
  toggleMusic: () => set((s) => ({ musicEnabled: !s.musicEnabled })),
  setLanguage: (language) => {
    set({ language });
    savePersisted(get());
  },
  setSceneReady: (sceneReady) => set({ sceneReady }),
  setLoadProgress: (loadProgress) => set({ loadProgress }),

  startGame: () =>
    set((s) => ({
      status: 'playing',
      score: 0,
      // Primeira partida de todas abre o tutorial; quem ja viu comeca direto.
      tutorialStep: s.hasSeenTutorial ? 0 : 1,
      lives: STARTING_LIVES,
      sector: 1,
      biome: s.mode === 'storm' ? 'storm' : 'emerald',
      fuelLowWarning: false,
      bossHp: 0,
      bossMaxHp: 0,
      lastDamageReason: null,
      bridgeAlert: false,
      sectorBanner: null,
      nextExtraLifeScore: 5000,
      kills: 0,
      bridgesDestroyed: 0,
      isNewRecord: false,
      recentAchievement: null,
      resetCounter: s.resetCounter + 1,
    })),

  returnToMenu: () => {
    flightBus.reset();
    soundEngine.updateEngine(false, 0);
    set({
      status: 'menu',
      bossHp: 0,
      bossMaxHp: 0,
      bridgeAlert: false,
      sectorBanner: null,
      lastDamageReason: null,
      fuelLowWarning: false,
      recentAchievement: null,
    });
  },

  togglePause: () =>
    set((s) => {
      if (s.status === 'playing') return { status: 'paused' };
      if (s.status === 'paused') return { status: 'playing' };
      return s;
    }),

  registerKill: (isBridgeOrBoss) =>
    set((s) => ({
      kills: s.kills + 1,
      bridgesDestroyed: s.bridgesDestroyed + (isBridgeOrBoss ? 1 : 0),
    })),

  addScore: (pts) => {
    const s = get();
    let mult = 1;
    if (s.mode === 'storm') {
      mult = 1.25;
    } else if (s.mode === 'infinite') {
      mult = 1 + Math.min(1.0, (s.sector - 1) * 0.15);
    }
    const gained = Math.round(pts * mult);
    const next = s.score + gained;
    let nextLives = s.lives;
    let nextThreshold = s.nextExtraLifeScore;
    let extraBanner = s.sectorBanner;
    let gainedLife = false;

    while (next >= nextThreshold) {
      if (nextLives < 5) {
        nextLives += 1;
        gainedLife = true;
      }
      nextThreshold += 5000;
    }
    if (gainedLife) {
      extraBanner = strings[s.language].extraLifeBanner;
      soundEngine.playExtraLife();
    }

    set({
      score: next,
      lives: nextLives,
      nextExtraLifeScore: nextThreshold,
      sectorBanner: extraBanner,
    });
    if (next >= 5000) get().unlockAchievement('a3');
  },

  advanceSector: () => {
    const s = get();
    const nextSector = s.sector + 1;
    const nextBiome: BiomeId =
      s.mode === 'storm'
        ? 'storm'
        : BIOME_ORDER[(nextSector - 1) % BIOME_ORDER.length];

    set({
      sector: nextSector,
      biome: nextBiome,
      bossHp: 0,
      bossMaxHp: 0,
      bridgeAlert: false,
      sectorBanner: `${strings[s.language].sectorUpper} ${nextSector} • ${getBiomeName(
        nextBiome,
        s.language,
      ).toUpperCase()}`,
    });

    get().unlockAchievement('a1');
    if (s.biome === 'storm') get().unlockAchievement('a5');
    if (nextSector >= 8) get().unlockAchievement('a6');
  },

  loseLife: (reason) => {
    const s = get();
    if (s.status !== 'playing') return;
    const finalReason = reason ?? strings[s.language].dmgCollision;
    const nextLives = s.lives - 1;
    if (nextLives <= 0) {
      const isNewRecord = s.score > 0 && s.score > (s.highScores[0] ?? 0);
      const updatedTop = [...s.highScores, s.score]
        .sort((a, b) => b - a)
        .slice(0, 5);
      set({
        lives: 0,
        status: 'gameover',
        highScores: updatedTop,
        isNewRecord,
        fuelLowWarning: false,
        lastDamageReason: finalReason,
        bridgeAlert: false,
      });
      savePersisted(get());
    } else {
      // Explosão de ~0.8s antes de posicionar o novo caça parado no centro do rio
      set({
        lives: nextLives,
        status: 'dying',
        fuelLowWarning: false,
        lastDamageReason: finalReason,
      });
    }
  },

  finishDyingToReady: () => {
    if (get().status !== 'dying') return;
    flightBus.respawnInPlace();
    set({ status: 'ready' });
  },

  resumeFromReady: () => {
    if (get().status !== 'ready') return;
    set({ status: 'playing', lastDamageReason: null });
  },

  clearDamageReason: () => set({ lastDamageReason: null }),

  clearSectorBanner: () => set({ sectorBanner: null }),

  clearRecentAchievement: () => set({ recentAchievement: null }),

  setBridgeAlert: (active) => {
    if (get().bridgeAlert !== active) set({ bridgeAlert: active });
  },

  setFuelLowWarning: (low) => {
    if (get().fuelLowWarning !== low) set({ fuelLowWarning: low });
  },

  setBossStatus: (bossHp, bossMaxHp) => set({ bossHp, bossMaxHp }),

  unlockAchievement: (id) => {
    const already = get().achievements.find((a) => a.id === id);
    if (!already || already.unlocked) return;
    const unlockedItem = { ...already, unlocked: true };
    set((s) => ({
      achievements: s.achievements.map((a) => (a.id === id ? unlockedItem : a)),
      recentAchievement: unlockedItem,
    }));
    savePersisted(get());
  },

  /**
   * Passo 1..4 -> proximo. Ao passar do 4 marca hasSeenTutorial e persiste uma vez.
   * Idempotente: chamar com tutorialStep 0 nao faz nada.
   */
  advanceTutorial: () => {
    const s = get();
    if (s.tutorialStep <= 0) return;
    if (s.tutorialStep >= 4) {
      set({ tutorialStep: 0, hasSeenTutorial: true });
      savePersisted(get());
      return;
    }
    set({ tutorialStep: s.tutorialStep + 1 });
  },

  skipTutorial: () => {
    if (get().tutorialStep === 0) return;
    set({ tutorialStep: 0, hasSeenTutorial: true });
    savePersisted(get());
  },

  addScrap: (amount) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    const s = get();
    const ganho = Math.round(amount);
    set({ scrap: s.scrap + ganho, totalScrapEarned: s.totalScrapEarned + ganho });
    savePersisted(get());
  },

  buyUpgrade: (branch) => {
    const s = get();
    const r = buyUpgradeLevel(branch, s.upgrades, s.scrap);
    if (!r.bought) return false;
    set({ upgrades: r.upgrades, scrap: r.scrap });
    savePersisted(get());
    return true;
  },

  /**
   * Roda uma vez ao abrir o menu. Se o dia virou, credita o bonus e guarda a
   * mensagem para o menu mostrar. Idempotente dentro do mesmo dia.
   */
  checkDailyBonus: () => {
    const s = get();
    const bonus = computeDailyBonus(s.lastLoginDate, s.loginStreak);
    if (bonus.alreadyClaimed) return;

    set({
      lastLoginDate: todayIso(),
      loginStreak: bonus.streak,
      scrap: s.scrap + bonus.scrap,
      totalScrapEarned: s.totalScrapEarned + bonus.scrap,
      dailyBonusMessage: bonus.message,
    });
    savePersisted(get());
  },

  clearDailyBonusMessage: () => set({ dailyBonusMessage: null }),
}));
