// Every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  accel: 1500,
  maxSpeed: 430,
  drag: 0.92,
  fireCooldown: 0.16,
  dashSpeed: 920,
  dashTime: 0.18,
  dashCooldown: 2.5,
  invulnerable: 2.0,
};

export const LIVES = 3;

export const BULLET = { speed: 760, life: 0.9, radius: 4 };

/** Shard sizes: radius, hits to destroy, base score, split children. */
export const SHARD = {
  large: { radius: 36, hits: 3, score: 50, speed: 62, children: 'medium', childCount: 2 },
  medium: { radius: 23, hits: 2, score: 30, speed: 95, children: 'small', childCount: 2 },
  small: { radius: 13, hits: 1, score: 20, speed: 140, children: null, childCount: 0 },
};

export const CELL = { radius: 12, score: 25, life: 8, dropChance: 0.45 };

/** Combo: each kill or cell within the window adds one; every 5 steps the multiplier rises. */
export const COMBO = { window: 3.0, perStep: 5, maxMult: 5 };

/** Wave n spawns this many shards, then the wave-clear bonus is 100 * n. */
export const WAVE = { baseCount: 5, perWave: 2, spawnInterval: 0.7, minInterval: 0.28, bonus: 100 };

export const PALETTE = {
  space: '#070a18',
  nebulaA: '#1b2a5e',
  nebulaB: '#3b115f',
  star: '#dfe8ff',
  ship: '#5ef2d6',
  shipCore: '#eafffa',
  flame: '#ffb347',
  bullet: '#ffe66d',
  cell: '#ffd23f',
  large: '#ff9a3d',
  medium: '#c77dff',
  small: '#4cc9f0',
  panel: '#10162a',
  text: '#f2f5ff',
  muted: '#9aa5c4',
  danger: '#ff5d73',
  gold: '#ffd23f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'nova-drift.best';
