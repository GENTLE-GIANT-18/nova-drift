// Everything the player sees: the starfield, the ship, the shards, the sun
// cells, the particles, and the HUD — score at the top, lives in a corner,
// the wave number — plus the title, pause and game-over screens. The canvas
// is a fixed 1280x720 logical area scaled to the window.

import { FIELD, PALETTE, FONT, SHIP } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const rng = createRandom(99);
  const stars = [];
  for (let i = 0; i < 160; i += 1) {
    stars.push({ x: rng.range(0, FIELD.width), y: rng.range(0, FIELD.height), r: rng.range(0.6, 2.2), layer: rng.int(1, 3), tw: rng.range(0, Math.PI * 2) });
  }
  const nebulae = [
    { x: 240, y: 150, r: 260, colour: PALETTE.nebulaA },
    { x: 1050, y: 560, r: 300, colour: PALETTE.nebulaB },
    { x: 900, y: 120, r: 180, colour: '#0f2a4a' },
  ];

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(canvas.clientWidth * dpr) || FIELD.width;
    const h = Math.floor(canvas.clientHeight * dpr) || FIELD.height;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
  }

  function drawBackground(time) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, '#0a0f24');
    g.addColorStop(0.55, PALETTE.space);
    g.addColorStop(1, '#120a24');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const n of nebulae) {
      const rg = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      rg.addColorStop(0, n.colour);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
    for (const s of stars) {
      const drift = ((time * 6 * s.layer) % FIELD.width);
      const x = (s.x + drift) % FIELD.width;
      const alpha = 0.45 + 0.4 * Math.sin(time * 1.5 + s.tw);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = PALETTE.star;
      ctx.beginPath();
      ctx.arc(x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawShip(ship, time) {
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    if (ship.invuln > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.45;
    if (ship.thrusting) {
      const flick = 14 + Math.sin(time * 40) * 5;
      ctx.fillStyle = PALETTE.flame;
      ctx.beginPath();
      ctx.moveTo(-12, 6);
      ctx.lineTo(-12 - flick, 0);
      ctx.lineTo(-12, -6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-10, 13);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, -13);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.shipCore;
    ctx.beginPath();
    ctx.arc(6, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (ship.invuln > 0) {
      ctx.strokeStyle = 'rgba(94,242,214,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ship.x, ship.y, ship.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawShard(s) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    const colour = s.size === 'large' ? PALETTE.large : s.size === 'medium' ? PALETTE.medium : PALETTE.small;
    ctx.beginPath();
    s.verts.forEach((v, i) => {
      const x = Math.cos(v.a) * v.r;
      const y = Math.sin(v.a) * v.r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = 'rgba(10,12,26,0.92)';
    ctx.fill();
    ctx.strokeStyle = s.flash > 0 ? '#ffffff' : colour;
    ctx.lineWidth = s.size === 'large' ? 3.5 : 2.5;
    ctx.shadowColor = colour;
    ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(3, s.radius * 0.16), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawHud(state, best) {
    ctx.fillStyle = 'rgba(8,11,26,0.72)';
    ctx.fillRect(0, 0, FIELD.width, 76);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, 76, FIELD.width, 2);
    // Lives, top left, as little ships.
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('LIVES', 24, 24);
    for (let i = 0; i < state.lives; i += 1) {
      const x = 100 + i * 30;
      ctx.save();
      ctx.translate(x, 24);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = PALETTE.ship;
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(-7, 7);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-7, -7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText('DASH', 24, 48);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText(state.ship.dashCooldown <= 0 ? 'READY' : '…', 200, 48);
    ctx.fillStyle = '#1c2742';
    ctx.fillRect(78, 41, 110, 8);
    const dashFrac = 1 - Math.max(0, state.ship.dashCooldown) / SHIP.dashCooldown;
    ctx.fillStyle = PALETTE.ship;
    ctx.fillRect(78, 41, 110 * dashFrac, 8);
    // Score, top centre.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('SCORE', FIELD.width / 2, 16);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 34px ${FONT}`;
    ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 42);
    if (state.mult > 1) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `800 16px ${FONT}`;
      ctx.fillText(`COMBO x${state.mult}  (${state.combo})`, FIELD.width / 2, 68);
    }
    // Wave, top right.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('WAVE', FIELD.width - 24, 16);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 34px ${FONT}`;
    ctx.fillText(String(state.wave), FIELD.width - 24, 42);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText(`BEST ${Math.max(best, state.score)}`, FIELD.width - 24, 68);
    ctx.textAlign = 'left';
  }

  function drawBanner(text) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(8,11,26,0.6)';
    ctx.fillRect(0, 300, FIELD.width, 84);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText(text, FIELD.width / 2, 342);
    ctx.restore();
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(5,7,18,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.ship;
    ctx.font = `800 84px ${FONT}`;
    ctx.fillText('NOVA DRIFT', FIELD.width / 2, 220);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 26px ${FONT}`;
    ctx.fillText('Blast the void shards. Grab the sun cells. Chain the combo.', FIELD.width / 2, 288);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 19px ${FONT}`;
    ctx.fillText('Move  WASD / Arrows      Aim  Mouse      Fire  Space / Click      Dash  Shift / Right-click', FIELD.width / 2, 348);
    ctx.fillText('P pause      M mute      Close kills pay more — dash through danger for the big combo.', FIELD.width / 2, 380);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText(`BEST  ${Math.max(best, state.score)}`, FIELD.width / 2, 448);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 24px ${FONT}`;
    const blink = Math.floor(performance.now() / 500) % 2 === 0;
    if (blink) ctx.fillText('PRESS  SPACE  OR  CLICK  TO  LAUNCH', FIELD.width / 2, 520);
    ctx.textAlign = 'left';
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(5,7,18,0.68)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.danger;
    ctx.font = `800 72px ${FONT}`;
    ctx.fillText('MISSION OVER', FIELD.width / 2, 230);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 40px ${FONT}`;
    ctx.fillText(`FINAL SCORE  ${state.score}`, FIELD.width / 2, 320);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 22px ${FONT}`;
    ctx.fillText(`Wave ${state.wave}  •  ${state.kills} shards destroyed  •  ${state.cellsCollected} sun cells`, FIELD.width / 2, 372);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText(`BEST  ${Math.max(best, state.score)}`, FIELD.width / 2, 420);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 22px ${FONT}`;
    const blink = Math.floor(performance.now() / 500) % 2 === 0;
    if (blink) ctx.fillText('PRESS  SPACE  OR  CLICK  TO  FLY  AGAIN', FIELD.width / 2, 500);
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(5,7,18,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 56px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, 340);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText('Press P or Space to keep flying', FIELD.width / 2, 396);
    ctx.textAlign = 'left';
  }

  return {
    draw(state, screen, best, mouse) {
      fit();
      const time = state.time;
      drawBackground(time);
      for (const c of state.cells) {
        if (!c.active) continue;
        const pulse = 1 + 0.18 * Math.sin(time * 6 + c.x);
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(time * 1.5);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = PALETTE.cell;
        ctx.shadowColor = PALETTE.cell;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(0, -CELL_RADIUS());
        ctx.lineTo(CELL_RADIUS(), 0);
        ctx.lineTo(0, CELL_RADIUS());
        ctx.lineTo(-CELL_RADIUS(), 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      for (const s of state.shards) if (s.active) drawShard(s);
      for (const b of state.bullets) {
        if (!b.active) continue;
        ctx.strokeStyle = PALETTE.bullet;
        ctx.lineWidth = 3.5;
        ctx.shadowColor = PALETTE.bullet;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
      for (const p of state.particles) {
        if (!p.active) continue;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.colour;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (screen !== SCREEN_TITLE) drawShip(state.ship, time);
      if (mouse && screen === SCREEN_PLAY) {
        ctx.strokeStyle = 'rgba(242,245,255,0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, 10, 0, Math.PI * 2);
        ctx.moveTo(mouse.x - 15, mouse.y);
        ctx.lineTo(mouse.x - 6, mouse.y);
        ctx.moveTo(mouse.x + 6, mouse.y);
        ctx.lineTo(mouse.x + 15, mouse.y);
        ctx.moveTo(mouse.x, mouse.y - 15);
        ctx.lineTo(mouse.x, mouse.y - 6);
        ctx.moveTo(mouse.x, mouse.y + 6);
        ctx.lineTo(mouse.x, mouse.y + 15);
        ctx.stroke();
      }
      drawHud(state, best);
      if (state.bannerTimer > 0 && state.bannerText) drawBanner(state.bannerText);
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      else if (screen === SCREEN_OVER) drawOver(state, best);
      else if (screen === SCREEN_PAUSED) drawPaused();
    },
  };

  function CELL_RADIUS() {
    return 12;
  }
}
