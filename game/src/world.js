// The whole game state and its rules: the ship, its bullets, the void shards
// that drift in, the sun cells they drop, the combo that pays for risk, and
// the waves that keep getting faster. Nothing here draws or listens to keys;
// main.js feeds it an input each fixed step and reads the events it returns.

import { BULLET, CELL, COMBO, FIELD, LIVES, SHARD, SHIP, WAVE } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE_CLEAR = 4;
export const EVENT_CELL = 8;
export const EVENT_KILL = 16;
export const EVENT_DASH = 32;

const SIZES = ['large', 'medium', 'small'];

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  const state = {
    ship: { x: FIELD.width / 2, y: FIELD.height / 2, vx: 0, vy: 0, angle: -Math.PI / 2, radius: SHIP.radius, invuln: 0, fireTimer: 0, dashTimer: 0, dashCooldown: 0, thrusting: false },
    bullets: [],
    shards: [],
    cells: [],
    particles: [],
    score: 0,
    best: 0,
    combo: 0,
    comboTimer: 0,
    mult: 1,
    wave: 1,
    lives: LIVES,
    spawnQueue: 0,
    spawnTimer: 0,
    waveState: 'fighting',
    bannerTimer: 0,
    bannerText: '',
    kills: 0,
    cellsCollected: 0,
    time: 0,
    over: false,
  };

  function burst(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random.range(0, Math.PI * 2);
      const s = random.range(speed * 0.3, speed);
      state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: random.range(0.3, 0.8), maxLife: 0.8, colour, size: random.range(2, 5), active: true });
    }
  }

  function makeVerts(radius) {
    const verts = [];
    const n = 9;
    for (let i = 0; i < n; i += 1) {
      verts.push({ a: (i / n) * Math.PI * 2, r: radius * random.range(0.72, 1.12) });
    }
    return verts;
  }

  function spawnShard(size, x, y) {
    const def = SHARD[size];
    const edge = x === undefined;
    let px = x;
    let py = y;
    if (edge) {
      const side = random.int(0, 3);
      if (side === 0) { px = -def.radius; py = random.range(0, FIELD.height); }
      else if (side === 1) { px = FIELD.width + def.radius; py = random.range(0, FIELD.height); }
      else if (side === 2) { px = random.range(0, FIELD.width); py = -def.radius; }
      else { px = random.range(0, FIELD.width); py = FIELD.height + def.radius; }
    }
    const toward = Math.atan2(state.ship.y - py, state.ship.x - px) + random.range(-0.7, 0.7);
    const speed = def.speed + state.wave * 6 + random.range(0, 40);
    state.shards.push({
      x: px, y: py, vx: Math.cos(toward) * speed, vy: Math.sin(toward) * speed,
      radius: def.radius, size, hits: def.hits, angle: random.range(0, Math.PI * 2),
      spin: random.range(-1.4, 1.4), verts: makeVerts(def.radius), flash: 0, active: true,
    });
  }

  function pickSpawnSize() {
    const roll = random.next();
    if (state.wave <= 1) return roll < 0.55 ? 'large' : 'medium';
    if (state.wave <= 3) return roll < 0.4 ? 'large' : roll < 0.75 ? 'medium' : 'small';
    return roll < 0.3 ? 'large' : roll < 0.6 ? 'medium' : 'small';
  }

  function startWave(n) {
    state.wave = n;
    state.spawnQueue = WAVE.baseCount + WAVE.perWave * n;
    state.spawnTimer = 0.6;
    state.waveState = 'fighting';
    state.bannerTimer = 1.4;
    state.bannerText = `WAVE ${n}`;
  }

  function addCombo() {
    state.combo += 1;
    state.comboTimer = COMBO.window;
    state.mult = Math.min(COMBO.maxMult, 1 + Math.floor(state.combo / COMBO.perStep));
  }

  function destroyShard(index, byBullet) {
    const shard = state.shards[index];
    shard.active = false;
    const def = SHARD[shard.size];
    if (byBullet) {
      state.score += def.score * state.mult;
      state.kills += 1;
      addCombo();
    }
    burst(shard.x, shard.y, shard.size === 'large' ? '#ff9a3d' : shard.size === 'medium' ? '#c77dff' : '#4cc9f0', shard.size === 'large' ? 22 : 12, 260);
    if (def.children) {
      for (let i = 0; i < def.childCount; i += 1) {
        const child = def.children;
        const cDef = SHARD[child];
        const a = random.range(0, Math.PI * 2);
        state.shards.push({
          x: shard.x, y: shard.y, vx: Math.cos(a) * (cDef.speed + 40), vy: Math.sin(a) * (cDef.speed + 40),
          radius: cDef.radius, size: child, hits: cDef.hits, angle: random.range(0, Math.PI * 2),
          spin: random.range(-2, 2), verts: makeVerts(cDef.radius), flash: 0, active: true,
        });
      }
    }
    if (byBullet && random.chance(CELL.dropChance)) {
      state.cells.push({ x: shard.x, y: shard.y, vx: random.range(-30, 30), vy: random.range(-30, 30), life: CELL.life, active: true });
    }
  }

  function reset() {
    state.ship.x = FIELD.width / 2;
    state.ship.y = FIELD.height / 2;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = -Math.PI / 2;
    state.ship.invuln = 0;
    state.ship.fireTimer = 0;
    state.ship.dashTimer = 0;
    state.ship.dashCooldown = 0;
    state.bullets.length = 0;
    state.shards.length = 0;
    state.cells.length = 0;
    state.particles.length = 0;
    state.score = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.mult = 1;
    state.lives = LIVES;
    state.kills = 0;
    state.cellsCollected = 0;
    state.time = 0;
    state.over = false;
    startWave(1);
  }

  function step(dt, input, demo) {
    if (state.over) return 0;
    let events = 0;
    state.time += dt;
    const ship = state.ship;
    const moveLen = Math.hypot(input.mx, input.my);

    // --- Ship: thrust, drag, dash, bounds. ---
    ship.thrusting = moveLen > 0.1;
    if (ship.dashTimer > 0) ship.dashTimer -= dt;
    if (ship.dashCooldown > 0) ship.dashCooldown -= dt;
    if (ship.invuln > 0) ship.invuln -= dt;
    if (input.dash && ship.dashCooldown <= 0 && moveLen > 0.1) {
      ship.dashTimer = SHIP.dashTime;
      ship.dashCooldown = SHIP.dashCooldown;
      ship.invuln = Math.max(ship.invuln, SHIP.dashTime + 0.25);
      ship.vx = (input.mx / moveLen) * SHIP.dashSpeed;
      ship.vy = (input.my / moveLen) * SHIP.dashSpeed;
      events |= EVENT_DASH;
    } else if (ship.dashTimer <= 0) {
      ship.vx += input.mx * SHIP.accel * dt;
      ship.vy += input.my * SHIP.accel * dt;
      ship.vx *= Math.pow(SHIP.drag, dt * 60);
      ship.vy *= Math.pow(SHIP.drag, dt * 60);
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > SHIP.maxSpeed) {
        ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
        ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
      }
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < ship.radius) { ship.x = ship.radius; ship.vx = Math.abs(ship.vx) * 0.4; }
    if (ship.x > FIELD.width - ship.radius) { ship.x = FIELD.width - ship.radius; ship.vx = -Math.abs(ship.vx) * 0.4; }
    if (ship.y < ship.radius) { ship.y = ship.radius; ship.vy = Math.abs(ship.vy) * 0.4; }
    if (ship.y > FIELD.height - ship.radius) { ship.y = FIELD.height - ship.radius; ship.vy = -Math.abs(ship.vy) * 0.4; }
    ship.angle = input.aimAngle;

    // --- Firing. ---
    ship.fireTimer -= dt;
    if (input.firing && ship.fireTimer <= 0 && !demo) {
      const noseX = ship.x + Math.cos(ship.angle) * (ship.radius + 6);
      const noseY = ship.y + Math.sin(ship.angle) * (ship.radius + 6);
      state.bullets.push({ x: noseX, y: noseY, vx: Math.cos(ship.angle) * BULLET.speed + ship.vx * 0.4, vy: Math.sin(ship.angle) * BULLET.speed + ship.vy * 0.4, life: BULLET.life, active: true });
      ship.fireTimer = SHIP.fireCooldown;
    }

    // --- Bullets. ---
    for (const b of state.bullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) b.active = false;
    }

    // --- Wave spawns (the title demo drifts shards in too, harmlessly). ---
    if (state.waveState === 'fighting') {
      state.spawnTimer -= dt;
      if (state.spawnQueue > 0 && state.spawnTimer <= 0) {
        spawnShard(pickSpawnSize());
        state.spawnQueue -= 1;
        state.spawnTimer = Math.max(WAVE.minInterval, WAVE.spawnInterval - state.wave * 0.04);
      }
    }
    if (state.bannerTimer > 0) state.bannerTimer -= dt;

    // --- Shards drift, wrap, spin. ---
    for (const s of state.shards) {
      if (!s.active) continue;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.angle += s.spin * dt;
      if (s.flash > 0) s.flash -= dt;
      if (s.x < -s.radius - 10) s.x = FIELD.width + s.radius + 10;
      if (s.x > FIELD.width + s.radius + 10) s.x = -s.radius - 10;
      if (s.y < -s.radius - 10) s.y = FIELD.height + s.radius + 10;
      if (s.y > FIELD.height + s.radius + 10) s.y = -s.radius - 10;
    }

    // --- Bullets hit shards. ---
    for (const b of state.bullets) {
      if (!b.active) continue;
      for (let i = 0; i < state.shards.length; i += 1) {
        const s = state.shards[i];
        if (!s.active) continue;
        const rr = s.radius + BULLET.radius;
        if (dist2(b.x, b.y, s.x, s.y) < rr * rr) {
          b.active = false;
          s.hits -= 1;
          s.flash = 0.12;
          if (s.hits <= 0) {
            destroyShard(i, true);
            events |= EVENT_KILL;
          }
          break;
        }
      }
    }

    // --- Cells drift and get collected. ---
    for (const c of state.cells) {
      if (!c.active) continue;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.life -= dt;
      if (c.life <= 0) { c.active = false; continue; }
      const rr = ship.radius + CELL.radius + 10;
      if (!demo && dist2(c.x, c.y, ship.x, ship.y) < rr * rr) {
        c.active = false;
        state.score += CELL.score * state.mult;
        state.cellsCollected += 1;
        addCombo();
        burst(c.x, c.y, '#ffd23f', 10, 160);
        events |= EVENT_CELL;
      }
    }

    // --- Combo window. ---
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) { state.combo = 0; state.mult = 1; }
    }

    // --- Shards hit the ship. ---
    if (!demo && ship.invuln <= 0) {
      for (let i = 0; i < state.shards.length; i += 1) {
        const s = state.shards[i];
        if (!s.active) continue;
        const rr = s.radius + ship.radius - 4;
        if (dist2(s.x, s.y, ship.x, ship.y) < rr * rr) {
          s.active = false;
          burst(ship.x, ship.y, '#5ef2d6', 26, 320);
          burst(s.x, s.y, '#ff5d73', 16, 240);
          state.lives -= 1;
          state.combo = 0;
          state.mult = 1;
          events |= EVENT_HIT;
          if (state.lives <= 0) {
            state.over = true;
            events |= EVENT_OVER;
          } else {
            ship.x = FIELD.width / 2;
            ship.y = FIELD.height / 2;
            ship.vx = 0;
            ship.vy = 0;
            ship.invuln = SHIP.invulnerable;
            for (const other of state.shards) {
              if (other.active && dist2(other.x, other.y, ship.x, ship.y) < 160 * 160) other.active = false;
            }
          }
          break;
        }
      }
    }

    // --- Wave cleared? ---
    if (!demo && state.waveState === 'fighting' && state.spawnQueue === 0 && !state.shards.some((s) => s.active)) {
      const bonus = WAVE.bonus * state.wave;
      state.score += bonus;
      state.waveState = 'clear';
      state.bannerTimer = 1.6;
      state.bannerText = `WAVE ${state.wave} CLEAR  +${bonus}`;
      events |= EVENT_WAVE_CLEAR;
    }
    if (state.waveState === 'clear' && state.bannerTimer <= 0) {
      startWave(state.wave + 1);
    }

    // --- Particles. ---
    for (const p of state.particles) {
      if (!p.active) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt;
      if (p.life <= 0) p.active = false;
    }

    state.bullets = state.bullets.filter((b) => b.active);
    state.shards = state.shards.filter((s) => s.active);
    state.cells = state.cells.filter((c) => c.active);
    state.particles = state.particles.filter((p) => p.active);
    return events;
  }

  function nearestShard() {
    let best = null;
    let bestD = Infinity;
    for (const s of state.shards) {
      if (!s.active) continue;
      const d = dist2(s.x, s.y, state.ship.x, state.ship.y);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  }

  function nearestCell() {
    let best = null;
    let bestD = Infinity;
    for (const c of state.cells) {
      if (!c.active) continue;
      const d = dist2(c.x, c.y, state.ship.x, state.ship.y);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }

  reset();
  return { state, reset, step, startWave, nearestShard, nearestCell };
}
