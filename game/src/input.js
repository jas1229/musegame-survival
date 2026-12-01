// Keyboard and pointer input. Held keys give a movement vector; one-shot
// presses (start, pause, craft, build, eat, hotbar) are queued as bit flags
// and taken once by the loop, so a press between two frames is never lost.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CRAFT = 4;
export const ACTION_BUILD = 8;
export const ACTION_INTERACT = 16;
export const ACTION_EAT = 32;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const CRAFT = new Set(['KeyC', 'Tab']);
const BUILD = new Set(['KeyB']);
const INTERACT = new Set(['KeyE']);
const EAT = new Set(['KeyQ']);
const DIGITS = new Set(['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8']);

export function createInput(target) {
  const held = new Set();
  let actions = 0;
  let digit = -1;
  let click = null; // {x, y, button} in CSS pixels, consumed by the loop
  let mouse = { x: 0, y: 0 };

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code)) held.add(event.code);
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (CRAFT.has(event.code)) { if (!event.repeat) actions |= ACTION_CRAFT; }
    else if (BUILD.has(event.code)) { if (!event.repeat) actions |= ACTION_BUILD; }
    else if (INTERACT.has(event.code)) { if (!event.repeat) actions |= ACTION_INTERACT; }
    else if (EAT.has(event.code)) { if (!event.repeat) actions |= ACTION_EAT; }
    else if (DIGITS.has(event.code)) { digit = Number(event.code.slice(5)) - 1; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => { held.delete(event.code); });
  window.addEventListener('blur', () => { held.clear(); });

  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top, button: event.button };
    mouse = { x: click.x, y: click.y };
    if (event.button === 0) actions |= ACTION_CONFIRM;
  });
  target.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    moveVector() {
      let x = 0, y = 0;
      for (const code of held) {
        if (LEFT.has(code)) x -= 1;
        if (RIGHT.has(code)) x += 1;
        if (UP.has(code)) y -= 1;
        if (DOWN.has(code)) y += 1;
      }
      return { x, y };
    },
    takeActions() { const t = actions; actions = 0; return t; },
    takeDigit() { const d = digit; digit = -1; return d; },
    takeClick() { const c = click; click = null; return c; },
    mouse() { return mouse; },
  };
}
