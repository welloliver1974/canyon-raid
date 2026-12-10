/**
 * Wrapper de SDK de portal — CrazyGames v3 e GameDistribution.
 *
 * Regras que este arquivo garante:
 *
 * 1. Fora do domínio do portal, `init()` do CrazyGames **espera 7 s** e cai em
 *    `environment: 'disabled'`. Aqui o init só acontece quando o host confere,
 *    então carregar o jogo do próprio disco não custa 7 s de tela de loading.
 * 2. Toda chamada é no-op quando o SDK não está pronto. Nenhum caminho do jogo
 *    precisa de `if (portal)` — ele chama e esquece.
 * 3. `adError` **nunca** dá recompensa. Essa é a diferença entre um ad quebrado
 *    e uma violação de contrato com o portal.
 * 4. Mudo durante anúncio é obrigatório nos dois portais: pausa o áudio do jogo
 *    e retoma depois, sem depender do mute do jogador.
 */

export type PortalId = 'crazygames' | 'gamedistribution' | 'none';

interface CrazyGamesSdk {
  init: () => Promise<void>;
  environment?: string;
  game: {
    gameplayStart: () => void;
    gameplayStop: () => void;
    loadingStart?: () => void;
    loadingStop?: () => void;
    happytime: () => void;
    settings?: { muteAudio: boolean };
    addSettingsChangeListener?: (cb: (s: { muteAudio: boolean }) => void) => void;
  };
  ad: {
    requestAd: (
      type: 'midgame' | 'rewarded',
      callbacks: {
        adStarted?: () => void;
        adFinished?: () => void;
        adError?: (err: unknown) => void;
      },
    ) => void;
  };
  data?: {
    setItem: (k: string, v: string) => void;
    getItem: (k: string) => string | null;
  };
}

interface GdSdk {
  showAd: (type?: string) => Promise<unknown> | void;
}

declare global {
  interface Window {
    CrazyGames?: { SDK: CrazyGamesSdk };
    gdsdk?: GdSdk;
    GD_OPTIONS?: Record<string, unknown>;
  }
}

/** Host do portal a partir da URL. Pura e testável. */
export function detectPortal(hostname: string, search = ''): PortalId {
  const h = (hostname || '').toLowerCase();
  const s = (search || '').toLowerCase();

  // Comparação por rótulo, não por sufixo de string: `notcrazygames.com` e
  // `crazygames.com.evil.example` terminam com o domínio e não são ele.
  const isDomain = (domain: string) => h === domain || h.endsWith('.' + domain);

  if (isDomain('crazygames.com') || isDomain('crazygames.dev')) return 'crazygames';
  if (isDomain('gamedistribution.com')) return 'gamedistribution';
  if (s.includes('gd_sdk') || s.includes('gamedistribution')) return 'gamedistribution';
  return 'none';
}

export type PortalState = {
  id: PortalId;
  ready: boolean;
  muted: boolean;
};

const state: PortalState = { id: 'none', ready: false, muted: false };

type Hooks = {
  /** Mutar/desmutar o áudio do jogo. Obrigatório durante anúncio. */
  setGameMuted: (muted: boolean) => void;
  /** Pausar o jogo (chamado antes de um anúncio de pausa). */
  pauseGame?: () => void;
  /** Retomar depois do anúncio. */
  resumeGame?: () => void;
};

let hooks: Hooks = { setGameMuted: () => {} };

export function configurePortalRuntime(h: Partial<Hooks>): void {
  hooks = { ...hooks, ...h };
}

export function portalState(): Readonly<PortalState> {
  return state;
}

/**
 * Inicializa o SDK do portal, se houver. Nunca lança: qualquer falha deixa o
 * jogo em modo local, que é o comportamento seguro.
 */
export async function initPortal(): Promise<PortalId> {
  if (typeof window === 'undefined') return 'none';

  const id = detectPortal(window.location.hostname, window.location.search);
  state.id = id;

  if (id === 'crazygames' && window.CrazyGames?.SDK) {
    try {
      await window.CrazyGames.SDK.init();
      const env = window.CrazyGames.SDK.environment;
      // 'local' funciona em demo (ads viram overlay de texto); 'disabled' é falha.
      state.ready = env === 'crazygames' || env === 'local';
      const settings = window.CrazyGames.SDK.game.settings;
      if (settings) {
        state.muted = !!settings.muteAudio;
        if (settings.muteAudio) hooks.setGameMuted(true);
        window.CrazyGames.SDK.game.addSettingsChangeListener?.((s) => {
          state.muted = !!s.muteAudio;
          hooks.setGameMuted(state.muted);
        });
      }
      window.CrazyGames.SDK.game.loadingStop?.();
    } catch {
      state.ready = false;
    }
    return id;
  }

  if (id === 'gamedistribution' && window.gdsdk) {
    // O GameDistribution não tem passo de init; a presença do objeto basta.
    state.ready = true;
  }

  return id;
}

/** Called when gameplay actually starts (not on menu). */
export function portalGameplayStart(): void {
  if (state.id === 'crazygames' && state.ready) window.CrazyGames?.SDK.game.gameplayStart();
}

export function portalGameplayStop(): void {
  if (state.id === 'crazygames' && state.ready) window.CrazyGames?.SDK.game.gameplayStop();
}

/** Momento de alegria — bridge do chefe, recorde, conquista. */
export function portalHappyTime(): void {
  if (state.id === 'crazygames' && state.ready) window.CrazyGames?.SDK.game.happytime();
}

export type AdOutcome = 'rewarded' | 'skipped' | 'error' | 'unavailable';

/**
 * Pede um anúncio. Resolve `rewarded` **somente** se o anúncio terminou.
 *
 * `before`/`after` existem para pausar e mutar o jogo em volta do anúncio sem
 * espalhar `try/finally` por cada tela.
 */
export function requestPortalAd(
  type: 'midgame' | 'rewarded',
  before: () => void,
  after: () => void,
): Promise<AdOutcome> {
  const finish = (outcome: AdOutcome) => {
    try {
      after();
    } catch {
      // depois do anúncio, nunca deixar o jogo travado por exceção de hook
    }
    return outcome;
  };

  if (state.id === 'none' || !state.ready) {
    // Sem portal: devolve "indisponível" e o jogo segue. Nunca recompensa.
    return Promise.resolve('unavailable');
  }

  before();
  hooks.setGameMuted(true);

  return new Promise<AdOutcome>((resolve) => {
    if (state.id === 'crazygames') {
      window.CrazyGames!.SDK.ad.requestAd(type, {
        adStarted: () => {},
        adFinished: () => {
          hooks.setGameMuted(state.muted);
          resolve(finish(type === 'rewarded' ? 'rewarded' : 'skipped'));
        },
        adError: () => {
          hooks.setGameMuted(state.muted);
          resolve(finish('error'));
        },
      });
      return;
    }

    // GameDistribution: showAd resolve independente do resultado; tratamos como
    // concluído só se não houver exceção.
    Promise.resolve(window.gdsdk!.showAd())
      .then(() => {
        hooks.setGameMuted(state.muted);
        resolve(finish(type === 'rewarded' ? 'rewarded' : 'skipped'));
      })
      .catch(() => {
        hooks.setGameMuted(state.muted);
        resolve(finish('error'));
      });
  });
}
