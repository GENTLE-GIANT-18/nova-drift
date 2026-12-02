// The screenshot scenes behind ?shot=start|play|wave|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot, so the frame is what a real game looks like and the
// same seed always gives the same frame.
//
// The autopilot chases the nearest sun cell, otherwise the nearest shard,
// fires at the nearest shard, and dashes away when a shard closes in. The
// play pilot looks ahead and survives; the end pilot reacts late, so it is
// caught out once the waves speed up, as a hurried player is.

import { FIELD, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 30;
const WAVE_SECONDS = 75;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** Steer toward a point, returning a -1..1 move vector. */
function steerToward(ship, tx, ty) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const len = Math.hypot(dx, dy) || 1;
  return { mx: dx / len, my: dy / len };
}

function autopilot(world, careful) {
  const { state, nearestShard, nearestCell } = world;
  const ship = state.ship;
  const shard = nearestShard();
  const cell = nearestCell();
  let mx = 0;
  let my = 0;
  let dash = false;
  let firing = false;
  if (!careful && shard) {
    // Reckless: chase the nearest shard head-on, never dodge or dash, so the
    // end scene is a real game over, as a hurried player is.
    const to = steerToward(ship, shard.x, shard.y);
    mx = to.mx;
    my = to.my;
    firing = true;
  } else if (shard) {
    const d = Math.hypot(shard.x - ship.x, shard.y - ship.y);
    const closing = d < 210;
    if (closing) {
      const away = steerToward(ship, ship.x - (shard.x - ship.x), ship.y - (shard.y - ship.y));
      mx = away.mx;
      my = away.my;
      if (d < 95) dash = true;
    } else if (cell) {
      const to = steerToward(ship, cell.x, cell.y);
      mx = to.mx;
      my = to.my;
    } else {
      const to = steerToward(ship, shard.x, shard.y);
      mx = to.mx;
      my = to.my;
    }
    firing = true;
  } else if (cell) {
    const to = steerToward(ship, cell.x, cell.y);
    mx = to.mx;
    my = to.my;
  } else {
    mx = Math.cos(state.time * 0.5) * 0.5;
    my = Math.sin(state.time * 0.5) * 0.5;
  }
  const aim = shard ? Math.atan2(shard.y - ship.y, shard.x - ship.x) : ship.angle;
  return { mx, my, aimAngle: aim, firing, dash };
}

function runFor(world, seconds, careful) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.over) break;
    world.step(STEP, autopilot(world, careful), false);
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { mx: 0.3, my: 0.1, aimAngle: -Math.PI / 2, firing: false, dash: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'wave') {
    // Play until a wave clears, and stop while its banner is still up.
    const steps = Math.floor(WAVE_SECONDS / STEP);
    for (let i = 0; i < steps; i += 1) {
      if (world.state.over) break;
      world.step(STEP, autopilot(world, true), false);
      if (world.state.waveState === 'clear' && world.state.bannerTimer > 0.4) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    runFor(world, END_LIMIT_SECONDS, false);
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  // Play into the start of wave 2, while the field is still crowded with
  // fresh shards, rather than at the end of wave 1 when it is nearly empty.
  const cap = Math.floor(60 / STEP);
  for (let i = 0; i < cap; i += 1) {
    if (world.state.over) break;
    world.step(STEP, autopilot(world, true), false);
    const alive = world.state.shards.filter((s) => s.active).length;
    if (world.state.wave >= 2 && alive >= 4 && world.state.spawnQueue <= 3) break;
  }
  return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
