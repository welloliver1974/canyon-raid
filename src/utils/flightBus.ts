// Barramento mutável de alta frequência (60Hz) — zero re-renders no React

export interface BulletSlot {
  active: boolean;
  x: number;
  z: number;
  vx: number;
  vz: number;
  isEnemy: boolean;
}

export interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  colorType: number; // 0: fogo/explosao, 1: fumaca, 2: agua, 3: faisca
}

export const MAX_BULLETS = 48;
export const MAX_PARTICLES = 140;

export const flightBus = {
  jetX: 0,
  jetY: 1.9,
  jetZ: 0,
  jetBank: 0,
  jetSpeed: 5.6,
  fuel: 100, // 0 a 100
  isRefueling: false,
  shieldTimer: 0,
  /** Fila de "quase!" consumida pelo HUD. Nao e' estado de jogo, so de apresentacao. */
  nearMissQueue: [] as Array<'bank' | 'enemy'>,
  /**
   * Capacidade do tanque, derivada do upgrade `tank`. Fica no flightBus (e nao no
   * store) porque o useFrame lê a cada frame e nao pode pagar re-render.
   */
  fuelCapacity: 100,

  /**
   * Flash branco na tela ao destruir ponte/chefe. O 3D escreve, o HUD le e
   * desenha por CSS — assim o efeito nao custa um passe de post-processing.
   */
  screenFlash: 0,

  /**
   * Posicao na tela (0..1, origem no canto superior esquerdo) do FUEL mais
   * proximo, ou null quando ele esta visivel ou nao existe. Calculado no
   * Obstacles (que tem a camera) e consumido pelo HUD.
   */
  fuelOffscreen: null as { x: number; y: number; dist: number } | null,
  spreadTimer: 0,
  shake: 0,
  /**
   * Contador de diagnóstico: quantas salvas inimigas saíram desde o início da
   * partida. Serve para provar no navegador que o tiro inimigo dispara de
   * verdade — teste unitário garante a regra, não que o caminho execute.
   */
  enemyShotsFired: 0,
  enemyBulletsHit: 0,
  /**
   * Números flutuantes de pontos. A posição de tela já vem projetada pelo
   * Obstacles (que tem a câmera) e o HUD só desenha. Sai de graça do render 3D.
   */
  floaters: [] as Array<{
    id: number;
    sx: number;
    sy: number;
    text: string;
    kind: 'kill' | 'combo' | 'bonus';
  }>,
  floaterSeq: 0,
  /**
   * Kill switch do trail. Se o FPS cair em hardware real, desligar é uma linha
   * (esta flag) em vez de cirurgia no `useFrame`.
   */
  trailEnabled: true,
  distanceTraveled: 0,
  comboCount: 0,
  comboTimer: 0,
  comboMult: 1,
  viewportAspect:
    typeof window !== 'undefined'
      ? window.innerWidth / Math.max(1, window.innerHeight)
      : 1.77,

  // Controles contínuos (teclado + touch)
  inputX: 0,
  inputThrottle: 0, // -1 frear, 0 cruzeiro, +1 acelerar
  firing: false,
  dragTargetX: null as number | null,
  dragThrottle: 0,

  bullets: Array.from({ length: MAX_BULLETS }, (): BulletSlot => ({
    active: false,
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    isEnemy: false,
  })),

  particles: Array.from({ length: MAX_PARTICLES }, (): ParticleSlot => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    maxLife: 1,
    size: 0.25,
    colorType: 0,
  })),

  /**
   * Registra um "quase!" para o HUD mostrar. Limita a fila para nao crescer sem
   * controle se o jogador raspar varias margens seguidas.
   */
  queueNearMiss(kind: 'bank' | 'enemy') {
    if (this.nearMissQueue.length >= 4) this.nearMissQueue.shift();
    this.nearMissQueue.push(kind);
  },

  /**
   * Registra um número flutuante de pontos para o HUD desenhar.
   *
   * `sx`/`sy` são fração da tela (0..1) já projetadas — o HUD não tem câmera e
   * não pode projetar. Fila limitada a 6: em combo alto os abates chegam juntos
   * e mais que isso vira chuva de texto ilegível.
   */
  queueFloater(
    sx: number,
    sy: number,
    text: string,
    kind: 'kill' | 'combo' | 'bonus' = 'kill',
  ) {
    if (this.floaters.length >= 6) this.floaters.shift();
    this.floaterSeq += 1;
    this.floaters.push({ id: this.floaterSeq, sx, sy, text, kind });
  },

  reset() {
    this.jetX = 0;
    this.jetY = 1.9;
    this.jetZ = 0;
    this.jetBank = 0;
    this.jetSpeed = 5.6;
    this.fuel = 100;
    this.isRefueling = false;
    // 2.4 -> 3.0: da ao jogador tempo de ler o HUD antes da primeira ameaca.
    this.shieldTimer = 3.0;
    this.spreadTimer = 0;
    this.shake = 0;
    this.distanceTraveled = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.comboMult = 1;
    this.dragTargetX = null;
    this.dragThrottle = 0;
    this.enemyShotsFired = 0;
    this.enemyBulletsHit = 0;
    this.floaters.length = 0;
    for (const b of this.bullets) b.active = false;
    for (const p of this.particles) p.active = false;
    this.nearMissQueue.length = 0;
  },

  /**
   * Reposiciona o caça no mesmo ponto do rio ao perder vida, sem voltar o cenário.
   */
  respawnInPlace() {
    this.jetX = 0;
    this.jetY = 1.9;
    this.jetBank = 0;
    this.jetSpeed = 5.6;
    this.fuel = 100;
    this.isRefueling = false;
    this.shieldTimer = 2.8;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.comboMult = 1;
    this.dragTargetX = null;
    this.dragThrottle = 0;
    for (const b of this.bullets) b.active = false;
  },

  registerHitCombo(): number {
    this.comboCount += 1;
    this.comboTimer = 4.0;
    this.comboMult = this.comboCount >= 6 ? 3 : this.comboCount >= 3 ? 2 : 1;
    return this.comboMult;
  },

  spawnBullet(x: number, z: number, vx: number, vz: number, isEnemy = false) {
    for (const b of this.bullets) {
      if (!b.active) {
        b.active = true;
        b.x = x;
        b.z = z;
        b.vx = vx;
        b.vz = vz;
        b.isEnemy = isEnemy;
        return;
      }
    }
  },

  spawnExplosion(x: number, y: number, z: number, count = 16, colorType = 0) {
    let spawned = 0;
    for (const p of this.particles) {
      if (!p.active) {
        p.active = true;
        p.x = x;
        p.y = y;
        p.z = z;
        const angle = Math.random() * Math.PI * 2;
        const spd = 2.5 + Math.random() * 7.5;
        p.vx = Math.cos(angle) * spd;
        p.vy = 1.5 + Math.random() * 5.5;
        p.vz = Math.sin(angle) * spd;
        p.maxLife = 0.35 + Math.random() * 0.45;
        p.life = p.maxLife;
        p.size = 0.25 + Math.random() * 0.45;
        p.colorType = colorType;
        spawned++;
        if (spawned >= count) break;
      }
    }
  },
};
