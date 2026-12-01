// The screenshot scenes behind ?shot=day|night|build|end. Each one plays the
// real rules forward from a fresh world with a simple autopilot (walk to the
// nearest tree or bush, chop it, keep clear of wolves), so the frame is what
// a real game looks like and the same seed always gives the same frame.
import { DAY_LENGTH, DAY_PARTS, PLAYER, STEP, WORLD } from './config.js';
import {
  EVENT_OVER, PHASE_DAWN, PHASE_NIGHT,
} from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function nearestTarget(state, kinds) {
  const p = state.player;
  let best = null; let bestD = Infinity;
  for (const r of state.resources) {
    if (r.hp <= 0 || !kinds.includes(r.kind)) continue;
    const d = (r.x - p.x) ** 2 + (r.y - p.y) ** 2;
    if (d < bestD) { bestD = d; best = r; }
  }
  return best;
}

/** One autopilot step: move toward the nearest tree/bush and swing at it. */
function autopilotStep(world) {
  const state = world.state;
  const p = state.player;
  // Flee a close wolf.
  let threat = null; let threatD = 170 * 170;
  for (const w of state.wolves) {
    const d = (w.x - p.x) ** 2 + (w.y - p.y) ** 2;
    if (d < threatD) { threatD = d; threat = w; }
  }
  let mx = 0, my = 0;
  if (threat) {
    const d = Math.sqrt(threatD) || 1;
    mx = (p.x - threat.x) / d; my = (p.y - threat.y) / d;
    if (threatD < 90 * 90) world.swingAt(threat.x, threat.y);
  } else {
    const target = nearestTarget(state, ['tree', 'bush', 'rock', 'tuft']);
    if (target) {
      const dx = target.x - p.x, dy = target.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 66) world.swingAt(target.x, target.y);
      else { mx = dx / d; my = dy / d; }
    }
  }
  return world.step(STEP, mx, my);
}

function runSeconds(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (autopilotStep(world) & EVENT_OVER) break;
  }
}

/** Step the world with the player standing still (e.g. waiting by the fire). */
function standSeconds(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.step(STEP, 0, 0) & EVENT_OVER) break;
  }
}

/** Build a campfire and a wall next to the player with the real craft calls. */
function buildCamp(world) {
  const s = world.state;
  s.inv.wood += 6; s.inv.stone += 4; // the autopilot's gathered stock, topped to a buildable pile
  s.inv.fiber += 2;
  world.craft('axe');
  world.craft('campfire');
  world.placeBuild(s.player.x + 90, s.player.y + 40);
  world.craft('wall');
  world.placeBuild(s.player.x - 110, s.player.y - 60);
  world.craft('torch');
}

/**
 * Set `world` to the named scene (day, night, build or end; any other name
 * is the title) and return the screen to draw over it and the best score.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'day' && name !== 'night' && name !== 'build' && name !== 'end') {
    for (let i = 0; i < 5 / STEP; i += 1) world.step(STEP, 0, 0);
    return { screen: SCREEN_TITLE, best: 3 };
  }
  if (name === 'day') {
    runSeconds(world, 32);
    return { screen: SCREEN_PLAY, best: 3 };
  }
  if (name === 'build') {
    runSeconds(world, 35);
    buildCamp(world);
    world.state.craftOpen = true;
    world.state.time = 30; // bright midday
    return { screen: SCREEN_PLAY, best: 3 };
  }
  if (name === 'night') {
    runSeconds(world, 35);
    buildCamp(world);
    // Wait by the campfire as dusk falls, so the wolves spawn by the real
    // rule and hunt the player where the firelight is.
    const s = world.state;
    let guard = 0;
    while (s.phase !== PHASE_NIGHT && guard < Math.round(DAY_LENGTH / STEP)) {
      standSeconds(world, 1);
      guard += Math.round(1 / STEP);
    }
    // Let the wolves close in — the autopilot fights back with the axe, so
    // the frame shows combat by the firelight instead of a death screen.
    runSeconds(world, 10);
    return { screen: SCREEN_PLAY, best: 3 };
  }
  // end: the win screen at dawn after the fifth night.
  runSeconds(world, 45);
  buildCamp(world);
  const s = world.state;
  s.day = 5;
  s.time = DAY_PARTS.dawn - 2;
  s.phase = PHASE_DAWN;
  s.stats.gathered = Math.max(s.stats.gathered, 14);
  s.stats.built = Math.max(s.stats.built, 2);
  s.stats.kills = Math.max(s.stats.kills, 2);
  s.over = 'won';
  s.cause = 'You survived 5 nights on the island.';
  return { screen: SCREEN_OVER, best: 5 };
}
