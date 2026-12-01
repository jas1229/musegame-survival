// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, paused and game over.
//
// ?seed=N fixes the island. ?shot=day|night|build|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, DAY_LENGTH, HOTBAR, RECIPES, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CRAFT, EVENT_DAY, EVENT_EAT, EVENT_GATHER, EVENT_HIT, EVENT_OVER, EVENT_WOLF_DOWN } from './world.js';
import {
  ACTION_BUILD, ACTION_CONFIRM, ACTION_CRAFT, ACTION_EAT, ACTION_INTERACT, ACTION_PAUSE, createInput,
} from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, craftPanelHit } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
window.__emberfall = { world }; // debug handle: lets a play-test read the state
const renderer = createRenderer(canvas);
const audio = createAudio();
const ui = { cam: { x: 0, y: 0 }, mouseWorld: null, slotCount: (i) => world.slotCount(i) };

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* private windows */ }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/** Mouse CSS pixels -> world coordinates, using the renderer's view + camera. */
function toWorld(mx, my) {
  const v = renderer.view;
  const lx = (mx - v.x) / v.scale;
  const ly = (my - v.y) / v.scale;
  return { x: lx + ui.cam.x, y: ly + ui.cam.y, lx, ly };
}

function hotbarSlot(lx, ly) {
  const slotW = 62, gap = 8, slotH = 56;
  const total = HOTBAR.length * (slotW + gap) - gap;
  const x0 = (VIEW.width - total) / 2, y0 = VIEW.height - slotH - 12;
  if (ly < y0 || ly > y0 + slotH || lx < x0 || lx > x0 + total) return -1;
  const i = Math.floor((lx - x0) / (slotW + gap));
  if (i < 0 || i >= HOTBAR.length) return -1;
  if (lx - x0 - i * (slotW + gap) > slotW) return -1;
  return i;
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) { status.textContent = message; }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood and berries before dark.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const survived = world.state.over === 'won' ? 5 : Math.max(0, world.state.day - 1);
    if (survived > best) { best = survived; saveBest(best); }
    if (world.state.over === 'won') audio.win();
    announce(world.state.over === 'won' ? `You survived. ${world.state.cause}` : `Game over. ${world.state.cause}`);
  }

  function handleClick(click) {
    if (!click || screen !== SCREEN_PLAY) return;
    const w = toWorld(click.x, click.y);
    const state = world.state;
    if (state.craftOpen) {
      const recipe = craftPanelHit(w.lx, w.ly);
      if (recipe >= 0) {
        if (world.craft(RECIPES[recipe].id) & EVENT_CRAFT) audio.craft();
      } else state.craftOpen = false;
      return;
    }
    if (click.button === 2) { state.buildMode = null; return; }
    if (state.buildMode) {
      if (world.placeBuild(w.x, w.y)) audio.craft();
      return;
    }
    const slot = hotbarSlot(w.lx, w.ly);
    if (slot >= 0) {
      state.selected = slot;
      const item = HOTBAR[slot];
      if (item === 'berry' || item === 'cooked') {
        if (world.eatSlot(slot) & EVENT_EAT) audio.eat();
      }
      return;
    }
    const ev = world.swingAt(w.x, w.y);
    if (ev & EVENT_GATHER) audio.gather();
    else if (ev & EVENT_WOLF_DOWN) audio.wolfDown();
    else if (ev & EVENT_HIT) audio.hurt();
    else audio.chop();
  }

  function handleActions() {
    const actions = input.takeActions();
    const digit = input.takeDigit();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.unlock();
      startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & ACTION_CRAFT) {
      world.state.craftOpen = !world.state.craftOpen;
      world.state.buildMode = null;
    }
    if (actions & ACTION_BUILD) {
      world.state.craftOpen = true;
    }
    if (actions & ACTION_INTERACT) {
      const ev = world.interact();
      if (ev & EVENT_GATHER) audio.gather();
    }
    if (actions & ACTION_EAT) {
      if (world.eatSlot(3) & EVENT_EAT) audio.eat();
      else if (world.eatSlot(5) & EVENT_EAT) audio.eat();
    }
    if (digit >= 0) {
      if (world.state.craftOpen && digit < RECIPES.length) {
        if (world.craft(RECIPES[digit].id) & EVENT_CRAFT) audio.craft();
      } else if (digit < HOTBAR.length) {
        world.state.selected = digit;
      }
    }
    const click = input.takeClick();
    if (click) {
      audio.unlock();
      if (click.button === 0) handleClick(click);
      else if (click.button === 2) world.state.buildMode = null;
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.tickAmbient(STEP);
      return;
    }
    const move = input.moveVector();
    // Mouse aim: the player faces the cursor while swinging.
    const m = input.mouse();
    const w = toWorld(m.x, m.y);
    ui.mouseWorld = w;
    const events = world.step(STEP, move.x, move.y);
    if (events & EVENT_DAY) audio.day();
    if (events & EVENT_HIT) audio.hurt();
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PAUSED) {
      accumulator = 0;
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, ui);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberfall. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
