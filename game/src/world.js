// Emberfall's rules and state, with no drawing and no browser in it: the
// island, the survivor, the wolves, gathering, crafting, building, the
// day-night cycle and hunger/warmth. step() advances one fixed step and
// returns what happened as bit flags, so the caller can react without the
// world knowing about screens or sound. Nothing here allocates after
// createWorld returns, except short-lived particle and floater entries.
import {
  DAY_LENGTH, DAY_PARTS, HOTBAR, NIGHTS_TO_WIN, PLAYER, RECIPES,
  RESOURCE, WOLF, WORLD,
} from './config.js';

export const EVENT_GATHER = 1;
export const EVENT_HIT = 2;
export const EVENT_WOLF_DOWN = 4;
export const EVENT_CRAFT = 8;
export const EVENT_BUILD = 16;
export const EVENT_EAT = 32;
export const EVENT_OVER = 64;
export const EVENT_DAY = 128;

export const PHASE_DAY = 'day';
export const PHASE_DUSK = 'dusk';
export const PHASE_NIGHT = 'night';
export const PHASE_DAWN = 'dawn';

function dist2(ax, ay, bx, by) {
  const dx = ax - bx, dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  const state = {
    day: 1,
    time: 8, // start mid-morning
    elapsed: 0,
    phase: PHASE_DAY,
    rain: false,
    player: {
      x: WORLD.width / 2, y: WORLD.height / 2, dir: 1, moving: false,
      hp: PLAYER.maxHp, hunger: PLAYER.maxHunger, warmth: PLAYER.maxWarmth,
      swing: 0, swingAngle: 0, invulnerable: 0, hasAxe: false, hasTorch: false,
      torchLit: false, walkPhase: 0,
    },
    inv: { wood: 0, stone: 0, fiber: 0, berry: 2, meat: 0, cooked: 0 },
    resources: [],
    wolves: [],
    buildings: [],
    particles: [],
    floaters: [],
    decor: [],
    pond: { x: 0, y: 0, rx: 0, ry: 0 },
    selected: 0,
    buildMode: null, // recipe id being placed, or null
    craftOpen: false,
    stats: { gathered: 0, built: 0, kills: 0, eaten: 0, crafted: 0 },
    over: null, // 'won' | 'dead'
    cause: '',
    message: '',
    messageT: 0,
    nightSpawned: 0,
  };

  function scatter(count, margin, minGap, place) {
    const placed = [];
    let guard = 0;
    while (placed.length < count && guard < count * 40) {
      guard += 1;
      const x = margin + random() * (WORLD.width - margin * 2);
      const y = margin + random() * (WORLD.height - margin * 2);
      if (dist2(x, y, WORLD.width / 2, WORLD.height / 2) < 220 * 220) continue;
      if (dist2(x, y, state.pond.x, state.pond.y) < (state.pond.rx + 60) * (state.pond.rx + 60)) continue;
      let ok = true;
      for (const p of placed) if (dist2(x, y, p.x, p.y) < minGap * minGap) { ok = false; break; }
      if (!ok) continue;
      placed.push({ x, y });
      place(x, y);
    }
  }

  function generate() {
    state.pond = { x: WORLD.width * 0.2, y: WORLD.height * 0.24, rx: 260, ry: 150 };
    // Decor: grass tufts and flowers that never interact, just texture.
    for (let i = 0; i < 420; i += 1) {
      state.decor.push({
        x: random() * WORLD.width, y: random() * WORLD.height,
        kind: random() < 0.72 ? 'grass' : 'flower', s: 0.6 + random() * 0.9,
        hue: random(),
      });
    }
    scatter(46, 90, 130, (x, y) => state.resources.push({
      kind: 'tree', x, y, hp: RESOURCE.tree.hp, maxHp: RESOURCE.tree.hp,
      regrow: 0, sway: random() * Math.PI * 2, pine: random() < 0.55,
    }));
    scatter(20, 90, 150, (x, y) => state.resources.push({
      kind: 'rock', x, y, hp: RESOURCE.rock.hp, maxHp: RESOURCE.rock.hp,
      regrow: 0, sway: 0, pine: false,
    }));
    scatter(18, 90, 160, (x, y) => state.resources.push({
      kind: 'bush', x, y, hp: 1, maxHp: 1, regrow: 0, sway: random() * Math.PI * 2, pine: false,
    }));
    scatter(26, 90, 130, (x, y) => state.resources.push({
      kind: 'tuft', x, y, hp: 1, maxHp: 1, regrow: 0, sway: random() * Math.PI * 2, pine: false,
    }));
  }

  function reset() {
    state.day = 1; state.time = 8; state.elapsed = 0; state.phase = PHASE_DAY;
    state.rain = false;
    const p = state.player;
    p.x = WORLD.width / 2; p.y = WORLD.height / 2; p.dir = 1; p.moving = false;
    p.hp = PLAYER.maxHp; p.hunger = PLAYER.maxHunger; p.warmth = PLAYER.maxWarmth;
    p.swing = 0; p.invulnerable = 0; p.hasAxe = false; p.hasTorch = false; p.torchLit = false;
    state.inv = { wood: 0, stone: 0, fiber: 0, berry: 2, meat: 0, cooked: 0 };
    state.resources = []; state.wolves = []; state.buildings = [];
    state.particles = []; state.floaters = []; state.decor = [];
    state.selected = 0; state.buildMode = null; state.craftOpen = false;
    state.stats = { gathered: 0, built: 0, kills: 0, eaten: 0, crafted: 0 };
    state.over = null; state.cause = ''; state.message = ''; state.messageT = 0;
    state.nightSpawned = 0;
    generate();
  }

  function say(text) { state.message = text; state.messageT = 3.2; }

  function addFloater(x, y, text, color) {
    state.floaters.push({ x, y, text, color: color || '#f2ead8', t: 1.1 });
    if (state.floaters.length > 24) state.floaters.shift();
  }

  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i += 1) {
      const a = random() * Math.PI * 2;
      const v = (0.3 + random() * 0.7) * speed;
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, t: 0.5 + random() * 0.4, color, size: 2 + random() * 3 });
    }
    if (state.particles.length > 260) state.particles.splice(0, state.particles.length - 260);
  }

  function phaseAt(t) {
    if (t < DAY_PARTS.day) return PHASE_DAY;
    if (t < DAY_PARTS.dusk) return PHASE_DUSK;
    if (t < DAY_PARTS.night) return PHASE_NIGHT;
    return PHASE_DAWN;
  }

  function isNight() { return state.phase === PHASE_NIGHT || state.phase === PHASE_DUSK; }

  function nearFire(x, y, range) {
    for (const b of state.buildings) {
      if (b.kind === 'campfire' && dist2(x, y, b.x, b.y) < range * range) return true;
    }
    return false;
  }

  function blocked(x, y, radius) {
    // Pond blocks walking; walls block wolves and the player.
    const px = (x - state.pond.x) / (state.pond.rx + radius);
    const py = (y - state.pond.y) / (state.pond.ry + radius);
    if (px * px + py * py < 1) return true;
    for (const b of state.buildings) {
      if (b.kind === 'wall' && Math.abs(x - b.x) < 26 + radius && Math.abs(y - b.y) < 26 + radius) return true;
    }
    return false;
  }

  function nearestResource(x, y, maxDist) {
    let best = null; let bestD = maxDist * maxDist;
    for (const r of state.resources) {
      if (r.hp <= 0) continue;
      const d = dist2(x, y, r.x, r.y);
      if (d < bestD) { bestD = d; best = r; }
    }
    return best;
  }

  function give(item, n) {
    state.inv[item] = (state.inv[item] || 0) + n;
  }

  function canAfford(cost) {
    for (const k of Object.keys(cost)) if ((state.inv[k] || 0) < cost[k]) return false;
    return true;
  }

  function pay(cost) {
    for (const k of Object.keys(cost)) state.inv[k] -= cost[k];
  }

  /** Swing the axe / hands at the world point (wx, wy). Returns an event flag. */
  function swingAt(wx, wy) {
    const p = state.player;
    if (p.swing > 0 || state.over) return 0;
    p.swing = PLAYER.swingTime;
    p.swingAngle = Math.atan2(wy - p.y, wx - p.x);
    p.dir = Math.cos(p.swingAngle) >= 0 ? 1 : -1;
    let events = 0;
    // Wolves first: a hit in the swing arc hurts them.
    for (const w of state.wolves) {
      const d = Math.sqrt(dist2(p.x, p.y, w.x, w.y));
      if (d > PLAYER.swingRange + WOLF.radius) continue;
      const ang = Math.atan2(w.y - p.y, w.x - p.x);
      let diff = Math.abs(ang - p.swingAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > PLAYER.swingArc) continue;
      w.hp -= p.hasAxe ? PLAYER.axeDamage : PLAYER.bareDamage;
      w.x += Math.cos(ang) * 26; w.y += Math.sin(ang) * 26;
      burst(w.x, w.y, '#ffd23f', 6, 120);
      if (w.hp <= 0) {
        give('meat', WOLF.meatDrop);
        state.stats.kills += 1;
        addFloater(w.x, w.y - 20, `+${WOLF.meatDrop} meat`, '#e0a458');
        events |= EVENT_WOLF_DOWN;
      }
      events |= EVENT_HIT;
    }
    state.wolves = state.wolves.filter((w) => w.hp > 0);
    if (events & EVENT_HIT) return events;
    // Then the nearest resource inside the swing's reach.
    const r = nearestResource(wx, wy, PLAYER.swingRange + 30);
    if (r && dist2(p.x, p.y, r.x, r.y) < (PLAYER.swingRange + 46) * (PLAYER.swingRange + 46)) {
      const dmg = p.hasAxe ? 2 : 1;
      r.hp -= dmg;
      burst(r.x, r.y - 10, r.kind === 'tree' ? '#b07a3f' : r.kind === 'rock' ? '#9aa3ad' : '#7fb069', 7, 130);
      if (r.hp <= 0) {
        const yields = RESOURCE[r.kind].yield;
        for (const k of Object.keys(yields)) {
          give(k, yields[k]);
          addFloater(r.x, r.y - 26, `+${yields[k]} ${k}`, '#ffd23f');
        }
        state.stats.gathered += 1;
        r.regrow = RESOURCE[r.kind].respawn;
        events |= EVENT_GATHER;
      }
      return events;
    }
    return events;
  }

  /** Gather the nearest resource with E, or pick berries by walking into a bush. */
  function interact() {
    const p = state.player;
    const r = nearestResource(p.x, p.y, 86);
    if (!r) return 0;
    return swingAt(r.x, r.y);
  }

  function craft(id) {
    const recipe = RECIPES.find((r) => r.id === id);
    if (!recipe || state.over) return 0;
    if (!canAfford(recipe.cost)) { say(`Need ${Object.entries(recipe.cost).map(([k, v]) => `${v} ${k}`).join(' + ')}`); return 0; }
    if (recipe.needsFire && !nearFire(state.player.x, state.player.y, 150)) {
      say('Cook that at a campfire — build one first (B)'); return 0;
    }
    if (recipe.build) { state.buildMode = id; state.craftOpen = false; say(`Placing ${recipe.name} — click the ground`); return 0; }
    pay(recipe.cost);
    state.stats.crafted += 1;
    if (id === 'axe') { state.player.hasAxe = true; say('Stone Axe crafted — chop with a click'); }
    else if (id === 'torch') { state.player.hasTorch = true; state.player.torchLit = true; say('Torch lit — the night is less dark'); }
    else if (id === 'cooked') { give('cooked', 1); say('Meat roasted — eat it from the hotbar (6)'); }
    else if (id === 'bandage') { state.player.hp = Math.min(PLAYER.maxHp, state.player.hp + 30); say('+30 health'); }
    return EVENT_CRAFT;
  }

  function placeBuild(wx, wy) {
    const id = state.buildMode;
    if (!id) return 0;
    const recipe = RECIPES.find((r) => r.id === id);
    if (!canAfford(recipe.cost)) { say('Not enough materials'); state.buildMode = null; return 0; }
    if (blocked(wx, wy, 30) || dist2(wx, wy, state.player.x, state.player.y) > 260 * 260) {
      say('Too far or blocked — place it nearer'); return 0;
    }
    pay(recipe.cost);
    state.buildings.push({ kind: id, x: wx, y: wy, hp: id === 'wall' ? 60 : 999, fuel: 999 });
    state.stats.built += 1;
    state.buildMode = null;
    addFloater(wx, wy - 30, recipe.name, '#ffd23f');
    if (id === 'campfire') say('Campfire built — stay close at night to stay warm');
    return EVENT_BUILD;
  }

  function eatSlot(slot) {
    const p = state.player;
    const item = HOTBAR[slot];
    if (item === 'berry' && state.inv.berry > 0) {
      state.inv.berry -= 1; p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 16); p.hp = Math.min(PLAYER.maxHp, p.hp + 3);
      state.stats.eaten += 1; addFloater(p.x, p.y - 30, '+16 food', '#7fb069'); return EVENT_EAT;
    }
    if (item === 'cooked' && state.inv.cooked > 0) {
      state.inv.cooked -= 1; p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 45); p.hp = Math.min(PLAYER.maxHp, p.hp + 10);
      state.stats.eaten += 1; addFloater(p.x, p.y - 30, '+45 food', '#e0a458'); return EVENT_EAT;
    }
    if (item === 'meat') { say('Raw meat will make you sick — cook it at a campfire'); return 0; }
    return 0;
  }

  function spawnWolves() {
    const count = WOLF.perNight[Math.min(state.day, WOLF.perNight.length - 1)];
    const p = state.player;
    for (let i = 0; i < count; i += 1) {
      const a = random() * Math.PI * 2;
      const d = 520 + random() * 220;
      state.wolves.push({
        x: Math.max(40, Math.min(WORLD.width - 40, p.x + Math.cos(a) * d)),
        y: Math.max(40, Math.min(WORLD.height - 40, p.y + Math.sin(a) * d)),
        hp: WOLF.hp, cooldown: 0, state: 'stalk', phase: random() * Math.PI * 2,
      });
    }
    state.nightSpawned = count;
    if (count > 0) say(`Night ${state.day} — ${count} wolves are hunting…`);
  }

  function step(dt, moveX, moveY) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;
    const prevTime = state.time;
    state.time += dt;
    if (state.time >= DAY_LENGTH) {
      state.time -= DAY_LENGTH;
      state.day += 1;
      state.nightSpawned = 0;
      state.rain = random() < 0.35;
      events |= EVENT_DAY;
      if (state.day > NIGHTS_TO_WIN) {
        state.over = 'won';
        state.cause = `You survived ${NIGHTS_TO_WIN} nights on the island.`;
        return EVENT_OVER;
      }
    }
    const prevPhase = state.phase;
    state.phase = phaseAt(state.time);
    if (state.phase === PHASE_NIGHT && prevPhase !== PHASE_NIGHT && state.nightSpawned === 0) spawnWolves();
    if (state.phase === PHASE_DAWN && prevPhase !== PHASE_DAWN) say(`Day ${state.day} — dawn breaks`);
    void prevTime;

    const p = state.player;
    // --- movement ---
    const len = Math.hypot(moveX, moveY);
    p.moving = len > 0;
    if (len > 0) {
      const nx = p.x + (moveX / len) * PLAYER.speed * dt;
      const ny = p.y + (moveY / len) * PLAYER.speed * dt;
      if (!blocked(nx, p.y, PLAYER.radius)) p.x = Math.max(PLAYER.radius, Math.min(WORLD.width - PLAYER.radius, nx));
      if (!blocked(p.x, ny, PLAYER.radius)) p.y = Math.max(PLAYER.radius, Math.min(WORLD.height - PLAYER.radius, ny));
      p.dir = moveX < 0 ? -1 : moveX > 0 ? 1 : p.dir;
      p.walkPhase += dt * 10;
    }
    if (p.swing > 0) p.swing = Math.max(0, p.swing - dt);
    if (p.invulnerable > 0) p.invulnerable = Math.max(0, p.invulnerable - dt);
    if (state.messageT > 0) state.messageT -= dt;

    // --- hunger / warmth ---
    p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * dt);
    if (p.hunger <= 0) p.hp -= PLAYER.starveDps * dt;
    const night = isNight();
    if (night) {
      const warm = nearFire(p.x, p.y, 190) || p.torchLit;
      if (!warm) p.warmth = Math.max(0, p.warmth - PLAYER.warmthNightDrain * (state.rain ? 1.25 : 1) * dt);
      else p.warmth = Math.min(PLAYER.maxWarmth, p.warmth + PLAYER.warmthDayGain * dt);
      if (p.warmth <= 0) p.hp -= PLAYER.freezeDps * dt;
    } else {
      p.warmth = Math.min(PLAYER.maxWarmth, p.warmth + PLAYER.warmthDayGain * dt);
    }

    // --- resources regrow ---
    for (const r of state.resources) {
      if (r.hp <= 0 && r.regrow > 0) {
        r.regrow -= dt;
        if (r.regrow <= 0) r.hp = r.maxHp;
      }
    }

    // --- wolves ---
    for (const w of state.wolves) {
      const d = Math.sqrt(dist2(p.x, p.y, w.x, w.y));
      const walled = state.buildings.some((b) => b.kind === 'wall' && Math.abs(w.x - b.x) < 30 && Math.abs(w.y - b.y) < 30);
      void walled;
      if (w.cooldown > 0) w.cooldown -= dt;
      if (d < WOLF.aggroRange || w.state === 'chase') {
        w.state = 'chase';
        const sp = d < 120 ? WOLF.speed : WOLF.speed * 0.85;
        const nx = w.x + ((p.x - w.x) / (d || 1)) * sp * dt;
        const ny = w.y + ((p.y - w.y) / (d || 1)) * sp * dt;
        const wallBlock = state.buildings.some((b) => b.kind === 'wall' && Math.abs(nx - b.x) < 26 + WOLF.radius && Math.abs(ny - b.y) < 26 + WOLF.radius);
        if (!wallBlock && !blocked(nx, ny, WOLF.radius)) { w.x = nx; w.y = ny; }
        if (d < PLAYER.radius + WOLF.radius + 4 && w.cooldown <= 0 && p.invulnerable <= 0) {
          p.hp -= WOLF.biteDamage;
          p.invulnerable = PLAYER.invulnerable;
          w.cooldown = WOLF.biteCooldown;
          burst(p.x, p.y, '#ff5a4e', 8, 140);
          addFloater(p.x, p.y - 30, `-${WOLF.biteDamage}`, '#ff5a4e');
          events |= EVENT_HIT;
        }
      } else {
        w.state = 'stalk';
        w.phase += dt;
        w.x += Math.cos(w.phase * 0.7) * WOLF.stalkSpeed * dt * 0.4;
        w.y += Math.sin(w.phase * 0.9) * WOLF.stalkSpeed * dt * 0.4;
      }
    }

    // --- campfire embers + light flicker ---
    for (const b of state.buildings) {
      if (b.kind === 'campfire' && random() < dt * 14) {
        state.particles.push({
          x: b.x + (random() - 0.5) * 18, y: b.y - 6, vx: (random() - 0.5) * 12,
          vy: -46 - random() * 30, t: 0.7 + random() * 0.5, color: random() < 0.5 ? '#ff9f2e' : '#ffd23f', size: 2 + random() * 2,
        });
      }
    }
    // --- falling leaves in daylight ---
    if (!night && random() < dt * 6) {
      state.particles.push({
        x: p.x + (random() - 0.5) * 900, y: p.y - 380, vx: (random() - 0.5) * 24,
        vy: 34 + random() * 26, t: 3, color: random() < 0.5 ? '#c9a227' : '#8a9a3a', size: 3,
      });
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.t -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      if (pt.t <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.t -= dt; f.y -= 26 * dt;
      if (f.t <= 0) state.floaters.splice(i, 1);
    }

    if (p.hp <= 0) {
      p.hp = 0;
      state.over = 'dead';
      state.cause = p.hunger <= 0 ? 'Starved on the island.' : p.warmth <= 0 && night ? 'Froze in the dark.' : 'The wolves got you.';
      return events | EVENT_OVER;
    }
    return events;
  }

  reset();
  return {
    state, reset, step, swingAt, interact, craft, placeBuild, eatSlot, say,
    isNight, nearFire, phaseAt,
    /** Advance only the animation clock (title screen): no time, hunger or wolves. */
    tickAmbient(dt) { state.elapsed += dt; },
    /** Inventory count for a hotbar slot, and whether the slot holds a tool. */
    slotCount(slot) {
      const item = HOTBAR[slot];
      if (item === 'axe') return state.player.hasAxe ? 1 : 0;
      if (item === 'torch') return state.player.hasTorch ? 1 : 0;
      return state.inv[item] || 0;
    },
  };
}
