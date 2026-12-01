// Drawing only: the island's state and the current screen in, pixels out.
// The 1280x720 logical view is scaled to fit the window and centred. All
// art is drawn with canvas shapes — no image assets, nothing from a network.
import {
  DAY_LENGTH, DAY_PARTS, FONT, HOTBAR, ITEM_INFO, NIGHTS_TO_WIN, PALETTE,
  PLAYER, RECIPES, VIEW, WOLF, WORLD,
} from './config.js';
import { PHASE_DAWN, PHASE_DAY, PHASE_DUSK, PHASE_NIGHT } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const light = document.createElement('canvas');
  light.width = VIEW.width; light.height = VIEW.height;
  const lctx = light.getContext('2d');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    view.x = (canvas.width - VIEW.width * view.scale) / 2;
    view.y = (canvas.height - VIEW.height * view.scale) / 2;
  }

  function worldToScreen(x, y, cam) {
    return { x: (x - cam.x) * view.scale + view.x, y: (y - cam.y) * view.scale + view.y };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }
  function plain(value, x, y, size, color, align, baseline) {
    if (!fonts.has(-size)) fonts.set(-size, `${size}px ${FONT}`);
    context.font = fonts.get(-size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  // ---------- sky & ground ----------
  function skyColor(state) {
    const t = state.time;
    if (state.phase === PHASE_DAY) return '#7ec8e3';
    if (state.phase === PHASE_DUSK) return '#e07840';
    if (state.phase === PHASE_NIGHT) return '#0d1526';
    return '#e8a06a'; // dawn
  }

  function drawGround(state, cam) {
    // Grass base with a soft vignette of darker patches.
    context.fillStyle = PALETTE.grassA;
    context.fillRect(cam.x - 40, cam.y - 40, VIEW.width + 80, VIEW.height + 80);
    for (const d of state.decor) {
      if (d.x < cam.x - 20 || d.x > cam.x + VIEW.width + 20 || d.y < cam.y - 20 || d.y > cam.y + VIEW.height + 20) continue;
      if (d.kind === 'grass') {
        context.strokeStyle = d.hue < 0.5 ? PALETTE.grassB : PALETTE.grassC;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(d.x, d.y);
        context.lineTo(d.x - 3 * d.s, d.y - 8 * d.s);
        context.moveTo(d.x + 3, d.y);
        context.lineTo(d.x + 4 * d.s, d.y - 9 * d.s);
        context.stroke();
      } else {
        context.fillStyle = d.hue < 0.33 ? '#e8a2b4' : d.hue < 0.66 ? '#f2d06b' : '#c9a2e8';
        context.beginPath(); context.arc(d.x, d.y, 2.6 * d.s, 0, Math.PI * 2); context.fill();
      }
    }
    // Pond.
    const p = state.pond;
    context.fillStyle = PALETTE.waterDeep;
    context.beginPath(); context.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2); context.fill();
    context.fillStyle = PALETTE.water;
    context.beginPath(); context.ellipse(p.x, p.y, p.rx - 14, p.ry - 10, 0, 0, Math.PI * 2); context.fill();
    context.strokeStyle = 'rgba(255,255,255,0.35)'; context.lineWidth = 2;
    context.beginPath(); context.ellipse(p.x - 40, p.y - 20, 60, 14, -0.2, 0.4, 2.4); context.stroke();
    context.beginPath(); context.ellipse(p.x + 60, p.y + 30, 46, 10, 0.3, 0.6, 2.6); context.stroke();
  }

  // ---------- resources ----------
  function drawResource(r, state) {
    if (r.hp <= 0) return; // gathered; regrows later
    const wobble = Math.sin(state.elapsed * 1.4 + r.sway) * 2;
    if (r.kind === 'tree') {
      context.fillStyle = PALETTE.oakTrunk;
      context.fillRect(r.x - 5, r.y - 6, 10, 26);
      context.fillStyle = r.pine ? PALETTE.pine : PALETTE.oak;
      if (r.pine) {
        for (let i = 0; i < 3; i += 1) {
          const w = 44 - i * 12, y = r.y - 14 - i * 22;
          context.beginPath();
          context.moveTo(r.x - w / 2 + wobble * (i + 1) * 0.3, y);
          context.lineTo(r.x + wobble * (i + 1) * 0.3, y - 30);
          context.lineTo(r.x + w / 2 + wobble * (i + 1) * 0.3, y);
          context.closePath(); context.fill();
        }
      } else {
        context.beginPath(); context.arc(r.x + wobble, r.y - 34, 30, 0, Math.PI * 2); context.fill();
        context.fillStyle = PALETTE.grassC;
        context.beginPath(); context.arc(r.x - 14 + wobble, r.y - 44, 16, 0, Math.PI * 2); context.fill();
        context.beginPath(); context.arc(r.x + 16 + wobble, r.y - 46, 14, 0, Math.PI * 2); context.fill();
      }
      if (r.hp < r.maxHp) drawHpMini(r.x, r.y - 78, r.hp / r.maxHp);
    } else if (r.kind === 'rock') {
      context.fillStyle = PALETTE.rockDark;
      context.beginPath(); context.ellipse(r.x, r.y + 4, 30, 18, 0, 0, Math.PI * 2); context.fill();
      context.fillStyle = PALETTE.rock;
      context.beginPath(); context.ellipse(r.x - 4, r.y, 24, 16, -0.2, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#b9bfc7';
      context.beginPath(); context.ellipse(r.x - 10, r.y - 6, 9, 5, -0.4, 0, Math.PI * 2); context.fill();
      if (r.hp < r.maxHp) drawHpMini(r.x, r.y - 30, r.hp / r.maxHp);
    } else if (r.kind === 'bush') {
      context.fillStyle = '#3f6b2e';
      context.beginPath(); context.arc(r.x, r.y - 8, 22, 0, Math.PI * 2); context.fill();
      context.beginPath(); context.arc(r.x - 14, r.y - 2, 14, 0, Math.PI * 2); context.fill();
      context.beginPath(); context.arc(r.x + 14, r.y - 2, 14, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#7d5ba6';
      for (let i = 0; i < 5; i += 1) {
        const a = i * 1.26;
        context.beginPath(); context.arc(r.x + Math.cos(a) * 12, r.y - 10 + Math.sin(a) * 7, 3.4, 0, Math.PI * 2); context.fill();
      }
    } else { // tuft
      context.strokeStyle = '#7fb069'; context.lineWidth = 2.5;
      context.beginPath();
      for (let i = -2; i <= 2; i += 1) {
        context.moveTo(r.x + i * 5, r.y);
        context.quadraticCurveTo(r.x + i * 7, r.y - 14, r.x + i * 9, r.y - 18 - Math.abs(i) * -2);
      }
      context.stroke();
    }
  }

  function drawHpMini(x, y, frac) {
    context.fillStyle = 'rgba(0,0,0,0.55)';
    context.fillRect(x - 16, y, 32, 5);
    context.fillStyle = frac > 0.5 ? '#7fb069' : '#ffd23f';
    context.fillRect(x - 15, y + 1, 30 * frac, 3);
  }

  // ---------- buildings ----------
  function drawBuilding(b, state) {
    if (b.kind === 'campfire') {
      context.fillStyle = '#6b6f75';
      context.beginPath(); context.ellipse(b.x, b.y + 8, 26, 10, 0, 0, Math.PI * 2); context.fill();
      context.fillStyle = PALETTE.oakTrunk;
      context.save(); context.translate(b.x, b.y + 2); context.rotate(0.5);
      context.fillRect(-16, -3, 32, 6); context.restore();
      context.save(); context.translate(b.x, b.y + 2); context.rotate(-0.5);
      context.fillRect(-16, -3, 32, 6); context.restore();
      const fl = 1 + Math.sin(state.elapsed * 9 + b.x) * 0.16;
      context.fillStyle = PALETTE.fire;
      context.beginPath();
      context.moveTo(b.x - 11, b.y + 2);
      context.quadraticCurveTo(b.x - 8, b.y - 26 * fl, b.x, b.y - 34 * fl);
      context.quadraticCurveTo(b.x + 8, b.y - 26 * fl, b.x + 11, b.y + 2);
      context.closePath(); context.fill();
      context.fillStyle = PALETTE.fireCore;
      context.beginPath();
      context.moveTo(b.x - 6, b.y + 2);
      context.quadraticCurveTo(b.x - 4, b.y - 14 * fl, b.x, b.y - 20 * fl);
      context.quadraticCurveTo(b.x + 4, b.y - 14 * fl, b.x + 6, b.y + 2);
      context.closePath(); context.fill();
    } else { // wall
      context.fillStyle = '#7a5230';
      context.fillRect(b.x - 26, b.y - 26, 52, 52);
      context.fillStyle = '#8f6238';
      for (let i = 0; i < 4; i += 1) context.fillRect(b.x - 26 + i * 13, b.y - 26, 9, 52);
      context.strokeStyle = '#5d3d20'; context.lineWidth = 2;
      context.strokeRect(b.x - 26, b.y - 26, 52, 52);
      if (b.hp < 60) drawHpMini(b.x, b.y - 34, b.hp / 60);
    }
  }

  // ---------- wolves ----------
  function drawWolf(w, state) {
    const bob = Math.sin(state.elapsed * 8 + w.phase) * 2;
    const facing = state.player.x >= w.x ? 1 : -1;
    context.save(); context.translate(w.x, w.y + bob); context.scale(facing, 1);
    context.fillStyle = PALETTE.wolf;
    context.beginPath(); context.ellipse(0, 0, 22, 12, 0, 0, Math.PI * 2); context.fill(); // body
    context.beginPath(); context.arc(20, -8, 11, 0, Math.PI * 2); context.fill(); // head
    context.beginPath(); context.moveTo(14, -16); context.lineTo(17, -26); context.lineTo(21, -16); context.closePath(); context.fill();
    context.beginPath(); context.moveTo(22, -17); context.lineTo(26, -26); context.lineTo(29, -15); context.closePath(); context.fill();
    context.fillStyle = PALETTE.wolfDark;
    context.beginPath(); context.ellipse(-20, 2, 10, 6, 0.5, 0, Math.PI * 2); context.fill(); // tail
    context.fillStyle = '#ff5a4e';
    context.beginPath(); context.arc(23, -10, 2.2, 0, Math.PI * 2); context.fill(); // eye
    context.fillStyle = '#e8e8e8';
    context.beginPath(); context.moveTo(30, -6); context.lineTo(34, -4); context.lineTo(30, -2); context.closePath(); context.fill();
    context.restore();
    drawHpMini(w.x, w.y - 34, w.hp / WOLF.hp);
  }

  // ---------- player ----------
  function drawPlayer(state) {
    const p = state.player;
    const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3 : Math.sin(state.elapsed * 2) * 1;
    const blink = p.invulnerable > 0 && Math.floor(state.elapsed * 12) % 2 === 0;
    if (blink) return;
    context.save(); context.translate(p.x, p.y - bob);
    // shadow
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath(); context.ellipse(0, bob + 14, 16, 5, 0, 0, Math.PI * 2); context.fill();
    // cloak body
    context.fillStyle = PALETTE.playerCloak;
    context.beginPath();
    context.moveTo(-13, 14);
    context.quadraticCurveTo(-15, -6, -8, -12);
    context.lineTo(8, -12);
    context.quadraticCurveTo(15, -6, 13, 14);
    context.closePath(); context.fill();
    // belt + satchel
    context.fillStyle = '#5d3d20'; context.fillRect(-13, 2, 26, 4);
    context.fillStyle = '#8a6b4a'; context.fillRect(6, 0, 9, 11);
    // head + hood
    context.fillStyle = PALETTE.playerSkin;
    context.beginPath(); context.arc(0, -18, 9, 0, Math.PI * 2); context.fill();
    context.fillStyle = PALETTE.playerHood;
    context.beginPath(); context.arc(0, -20, 11, Math.PI * 0.95, Math.PI * 2.05); context.fill();
    context.beginPath(); context.moveTo(-11, -20); context.lineTo(-14, -8); context.lineTo(-6, -16); context.closePath(); context.fill();
    context.beginPath(); context.moveTo(11, -20); context.lineTo(14, -8); context.lineTo(6, -16); context.closePath(); context.fill();
    // eyes
    context.fillStyle = '#222';
    context.fillRect(-4 + p.dir * 2, -19, 2.4, 3);
    context.fillRect(2 + p.dir * 2, -19, 2.4, 3);
    // arms + tool swing
    const armAngle = p.swing > 0 ? p.swingAngle : (p.dir > 0 ? 0.5 : Math.PI - 0.5);
    const armLen = p.swing > 0 ? 26 : 14;
    const hx = Math.cos(armAngle) * armLen, hy = Math.sin(armAngle) * armLen * 0.6 - 4;
    context.strokeStyle = PALETTE.playerSkin; context.lineWidth = 5; context.lineCap = 'round';
    context.beginPath(); context.moveTo(p.dir * 8, -4); context.lineTo(hx, hy); context.stroke();
    if (p.hasAxe) {
      context.save(); context.translate(hx, hy); context.rotate(armAngle + 0.9);
      context.strokeStyle = '#6b4a2f'; context.lineWidth = 4;
      context.beginPath(); context.moveTo(0, 0); context.lineTo(0, -18); context.stroke();
      context.fillStyle = '#9aa3ad';
      context.beginPath(); context.moveTo(-9, -18); context.lineTo(9, -18); context.lineTo(0, -8); context.closePath(); context.fill();
      context.restore();
    }
    // torch in the other hand
    if (p.torchLit) {
      context.fillStyle = '#6b4a2f'; context.fillRect(-p.dir * 12 - 2, -8, 4, 12);
      context.fillStyle = PALETTE.fire;
      context.beginPath(); context.arc(-p.dir * 10, -12, 5 + Math.sin(state.elapsed * 11) * 1.2, 0, Math.PI * 2); context.fill();
    }
    context.restore();
    // swing arc flash
    if (p.swing > 0) {
      context.save(); context.globalAlpha = 0.35 * (p.swing / PLAYER.swingTime);
      context.strokeStyle = '#fff'; context.lineWidth = 4;
      context.beginPath(); context.arc(p.x, p.y, 52, p.swingAngle - 0.9, p.swingAngle + 0.9); context.stroke();
      context.restore();
    }
  }

  // ---------- night lighting ----------
  function drawLighting(state, cam) {
    const phase = state.phase;
    let dark = 0;
    if (phase === PHASE_DUSK) dark = 0.42;
    else if (phase === PHASE_NIGHT) dark = 0.82;
    else if (phase === PHASE_DAWN) dark = 0.25;
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, VIEW.width, VIEW.height);
    if (dark <= 0) return;
    lctx.fillStyle = `rgba(6, 10, 26, ${dark})`;
    lctx.fillRect(0, 0, VIEW.width, VIEW.height);
    lctx.globalCompositeOperation = 'destination-out';
    const holes = [];
    const p = state.player;
    holes.push({ x: p.x - cam.x, y: p.y - cam.y, r: p.torchLit ? 260 : 150 });
    for (const b of state.buildings) {
      if (b.kind === 'campfire') holes.push({ x: b.x - cam.x, y: b.y - cam.y, r: 250 + Math.sin(state.elapsed * 7) * 12 });
    }
    for (const h of holes) {
      const g = lctx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath(); lctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); lctx.fill();
    }
    // Moon glow in the sky at night.
    if (phase === PHASE_NIGHT) {
      const mx = VIEW.width - 170, my = 92;
      const g = lctx.createRadialGradient(mx, my, 4, mx, my, 90);
      g.addColorStop(0, 'rgba(0,0,0,0.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g; lctx.beginPath(); lctx.arc(mx, my, 90, 0, Math.PI * 2); lctx.fill();
    }
    context.save();
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.drawImage(light, 0, 0);
    context.restore();
  }

  function drawStars(state, cam) {
    if (state.phase !== PHASE_NIGHT && state.phase !== PHASE_DUSK) return;
    context.fillStyle = '#fff';
    for (let i = 0; i < 70; i += 1) {
      const sx = ((i * 173.3) % VIEW.width + cam.x * 0.02) % VIEW.width;
      const sy = ((i * 97.7) % 260);
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(state.elapsed * 1.5 + i));
      context.globalAlpha = tw * (state.phase === PHASE_NIGHT ? 0.9 : 0.4);
      context.fillRect(cam.x + sx, cam.y + sy, 2, 2);
    }
    context.globalAlpha = 1;
    // Moon.
    context.fillStyle = '#f2ead8';
    context.beginPath(); context.arc(cam.x + VIEW.width - 170, cam.y + 92, 26, 0, Math.PI * 2); context.fill();
    context.fillStyle = '#d8cfb8';
    context.beginPath(); context.arc(cam.x + VIEW.width - 178, cam.y + 84, 6, 0, Math.PI * 2); context.fill();
    context.beginPath(); context.arc(cam.x + VIEW.width - 160, cam.y + 100, 4, 0, Math.PI * 2); context.fill();
  }

  function drawRain(state, cam) {
    if (!state.rain) return;
    context.strokeStyle = 'rgba(180,200,220,0.45)'; context.lineWidth = 1.5;
    context.beginPath();
    for (let i = 0; i < 60; i += 1) {
      const x = cam.x + ((i * 211 + state.elapsed * 520) % (VIEW.width + 40)) - 20;
      const y = cam.y + ((i * 137 + state.elapsed * 700) % (VIEW.height + 40)) - 20;
      context.moveTo(x, y); context.lineTo(x - 6, y + 18);
    }
    context.stroke();
  }

  // ---------- HUD ----------
  function bar(x, y, w, h, frac, color, label, icon) {
    context.fillStyle = 'rgba(0,0,0,0.55)';
    context.fillRect(x - 2, y - 2, w + 4, h + 4);
    context.fillStyle = '#222';
    context.fillRect(x, y, w, h);
    context.fillStyle = color;
    context.fillRect(x, y, w * clamp(frac, 0, 1), h);
    text(icon, x - 26, y + h - 3, 20, '#fff', 'center');
    plain(label, x + 6, y + h - 4, 13, '#fff', 'left');
  }

  function drawHud(state, screen, best, ui) {
    const p = state.player;
    // Backing panels so the HUD reads over bright sky as well as dark night.
    context.fillStyle = 'rgba(0,0,0,0.38)';
    context.fillRect(8, 8, 330, 92);
    context.fillRect(VIEW.width - 348, 8, 340, 92);
    // Top-left vitals.
    bar(44, 18, 210, 18, p.hp / PLAYER.maxHp, p.hp > 30 ? '#e0524a' : '#ff2e1f', `${Math.ceil(p.hp)}`, '❤');
    bar(44, 46, 210, 18, p.hunger / PLAYER.maxHunger, '#e0a458', `${Math.ceil(p.hunger)}`, '🍖');
    bar(44, 74, 210, 18, p.warmth / PLAYER.maxWarmth, '#5aa9e6', `${Math.ceil(p.warmth)}`, '🔥');
    plain('HEALTH', 268, 32, 12, PALETTE.muted, 'left');
    plain('HUNGER', 268, 60, 12, PALETTE.muted, 'left');
    plain('WARMTH', 268, 88, 12, PALETTE.muted, 'left');

    // Top-centre: day + clock dial.
    const cx = VIEW.width / 2, cy = 44;
    context.fillStyle = PALETTE.panel;
    context.beginPath(); context.arc(cx, cy, 34, 0, Math.PI * 2); context.fill();
    context.strokeStyle = PALETTE.panelEdge; context.lineWidth = 3;
    context.beginPath(); context.arc(cx, cy, 34, 0, Math.PI * 2); context.stroke();
    const frac = state.time / DAY_LENGTH;
    const ang = -Math.PI / 2 + frac * Math.PI * 2;
    const sunX = cx + Math.cos(ang) * 24, sunY = cy + Math.sin(ang) * 24;
    context.fillStyle = state.phase === PHASE_NIGHT ? '#f2ead8' : '#ffd23f';
    context.beginPath(); context.arc(sunX, sunY, 9, 0, Math.PI * 2); context.fill();
    text(`DAY ${state.day} / ${NIGHTS_TO_WIN}`, cx, cy + 56, 20, PALETTE.text, 'center');
    plain(state.phase === PHASE_DAY ? '☀ Day — gather & build' : state.phase === PHASE_DUSK ? '🌇 Dusk — wolves soon' : state.phase === PHASE_NIGHT ? '🌙 Night — stay by the fire' : '🌅 Dawn — you made it', cx, cy + 78, 14, PALETTE.gold, 'center');

    // Top-right: objective + score.
    text('EMBERFALL', VIEW.width - 24, 34, 24, PALETTE.text, 'right');
    plain(`Survive ${NIGHTS_TO_WIN} nights · Gathered ${state.stats.gathered} · Built ${state.stats.built} · Wolves ${state.stats.kills}`, VIEW.width - 24, 58, 14, PALETTE.muted, 'right');
    if (best > 0) plain(`Best: survived ${best} night${best === 1 ? '' : 's'}`, VIEW.width - 24, 80, 13, PALETTE.muted, 'right');

    // Toast message (only while playing, so it never covers a panel).
    if (screen === SCREEN_PLAY && !state.craftOpen && state.messageT > 0 && state.message) {
      context.fillStyle = 'rgba(0,0,0,0.6)';
      const w = context.measureText(state.message).width + 28;
      context.fillRect(VIEW.width / 2 - w / 2, 118, w, 32);
      plain(state.message, VIEW.width / 2, 140, 15, PALETTE.text, 'center');
    }

    // Off-screen wolf warnings.
    for (const w of state.wolves) {
      const sx = w.x - ui.cam.x, sy = w.y - ui.cam.y;
      if (sx > -20 && sx < VIEW.width + 20 && sy > -20 && sy < VIEW.height + 20) continue;
      const ex = clamp(sx, 30, VIEW.width - 30), ey = clamp(sy, 110, VIEW.height - 90);
      context.fillStyle = '#ff5a4e';
      context.beginPath(); context.arc(ex, ey, 13, 0, Math.PI * 2); context.fill();
      text('🐺', ex, ey + 7, 16, '#fff', 'center');
    }

    drawHotbar(state, ui);

    // Build-mode ghost + hint.
    if (state.buildMode && ui.mouseWorld) {
      const r = RECIPES.find((x) => x.id === state.buildMode);
      context.save(); context.globalAlpha = 0.6;
      context.fillStyle = state.buildMode === 'campfire' ? PALETTE.fire : '#8f6238';
      context.beginPath(); context.arc(ui.mouseWorld.x, ui.mouseWorld.y, 22, 0, Math.PI * 2); context.fill();
      context.restore();
      plain(`Placing ${r.name} — click to build · right-click / Esc to cancel`, VIEW.width / 2, VIEW.height - 96, 15, PALETTE.gold, 'center');
    }

    if (state.craftOpen) drawCraftPanel(state);
    else if (screen === SCREEN_PLAY && !state.buildMode) {
      plain('WASD move · Click chop / fight · E gather · C craft · B build · Q eat berries', VIEW.width / 2, VIEW.height - 78, 13, 'rgba(242,234,216,0.75)', 'center');
    }
  }

  function drawHotbar(state, ui) {
    const slotW = 62, slotH = 56, gap = 8;
    const total = HOTBAR.length * (slotW + gap) - gap;
    const x0 = (VIEW.width - total) / 2, y0 = VIEW.height - slotH - 12;
    for (let i = 0; i < HOTBAR.length; i += 1) {
      const item = HOTBAR[i];
      const info = ITEM_INFO[item];
      const x = x0 + i * (slotW + gap);
      const count = ui.slotCount(i);
      const sel = state.selected === i;
      context.fillStyle = sel ? 'rgba(255,210,63,0.28)' : PALETTE.panel;
      context.fillRect(x, y0, slotW, slotH);
      context.strokeStyle = sel ? PALETTE.gold : PALETTE.panelEdge;
      context.lineWidth = sel ? 3 : 1.5;
      context.strokeRect(x, y0, slotW, slotH);
      const dim = count === 0;
      context.globalAlpha = dim ? 0.35 : 1;
      text(info.icon, x + slotW / 2, y0 + 30, 24, '#fff', 'center');
      context.globalAlpha = 1;
      plain(info.name, x + slotW / 2, y0 + 50, 10, PALETTE.muted, 'center');
      if (count > 0) text(String(count), x + slotW - 8, y0 + 16, 16, '#fff', 'right');
      plain(String(i + 1), x + 6, y0 + 16, 11, PALETTE.muted, 'left');
    }
  }

  function drawCraftPanel(state) {
    const w = 560, h = 44 + RECIPES.length * 52 + 30;
    const x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2 - 30;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, w, h);
    context.strokeStyle = PALETTE.panelEdge; context.lineWidth = 2;
    context.strokeRect(x, y, w, h);
    text('🛠  CRAFT & BUILD  —  press C to close', VIEW.width / 2, y + 32, 22, PALETTE.text, 'center');
    RECIPES.forEach((r, i) => {
      const ry = y + 44 + i * 52;
      const afford = r.cost && Object.entries(r.cost).every(([k, v]) => (state.inv[k] || 0) >= v || (k === 'axe' && false));
      const can = (() => {
        if (r.id === 'axe' && state.player.hasAxe) return false;
        if (r.id === 'torch' && state.player.hasTorch) return false;
        return Object.entries(r.cost).every(([k, v]) => (state.inv[k] || 0) >= v);
      })();
      context.fillStyle = can ? 'rgba(127,176,105,0.16)' : 'rgba(0,0,0,0.25)';
      context.fillRect(x + 12, ry, w - 24, 46);
      text(r.id === 'axe' ? '🪓' : r.id === 'torch' ? '🔥' : r.id === 'campfire' ? '🔥' : r.id === 'wall' ? '🪵' : r.id === 'cooked' ? '🍗' : '🩹', x + 36, ry + 32, 22, '#fff', 'center');
      plain(r.name, x + 62, ry + 20, 17, PALETTE.text, 'left');
      plain(r.desc, x + 62, ry + 39, 13, PALETTE.muted, 'left');
      const owned = (r.id === 'axe' && state.player.hasAxe) || (r.id === 'torch' && state.player.hasTorch);
      const cost = Object.entries(r.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
      plain(cost, x + w - 24, ry + 20, 14, can ? PALETTE.gold : '#ff8a7a', 'right');
      plain(owned ? 'owned ✓' : can ? (r.build ? 'click to place' : 'press ' + (i + 1)) : 'not enough', x + w - 24, ry + 39, 12, PALETTE.muted, 'right');
      void afford;
    });
    plain('Keys 1–6 craft · B places campfire / wall after choosing', VIEW.width / 2, y + h - 12, 13, PALETTE.muted, 'center');
  }

  function drawPanel(title, lines, prompt, accent) {
    const w = 640;
    const h = 150 + lines.length * 32 + 60;
    const x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, w, h);
    context.strokeStyle = accent || PALETTE.panelEdge; context.lineWidth = 3;
    context.strokeRect(x, y, w, h);
    text(title, VIEW.width / 2, y + 72, 46, PALETTE.text, 'center');
    lines.forEach((line, i) => plain(line, VIEW.width / 2, y + 118 + i * 32, 18, PALETTE.muted, 'center'));
    text(prompt, VIEW.width / 2, y + h - 34, 20, PALETTE.gold, 'center');
  }

  /** Paint one frame: the island, then the HUD or a panel for the screen. */  function draw(state, screen, best, ui) {
    const p = state.player;
    const cam = {
      x: clamp(p.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
      y: clamp(p.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
    };
    ui.cam = cam;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = skyColor(state);
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.save();
    context.beginPath(); context.rect(0, 0, VIEW.width, VIEW.height); context.clip();
    context.translate(-cam.x, -cam.y);
    drawGround(state, cam);
    drawStars(state, cam);
    const drawables = [];
    for (const r of state.resources) drawables.push({ y: r.y, f: () => drawResource(r, state) });
    for (const b of state.buildings) drawables.push({ y: b.y, f: () => drawBuilding(b, state) });
    for (const w of state.wolves) drawables.push({ y: w.y, f: () => drawWolf(w, state) });
    drawables.push({ y: p.y, f: () => drawPlayer(state) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.f();
    // Particles.
    for (const pt of state.particles) {
      context.globalAlpha = clamp(pt.t * 2, 0, 1);
      context.fillStyle = pt.color;
      context.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    context.globalAlpha = 1;
    // Floating pickup text.
    for (const f of state.floaters) {
      context.globalAlpha = clamp(f.t, 0, 1);
      text(f.text, f.x, f.y, 16, f.color, 'center');
    }
    context.globalAlpha = 1;
    context.restore();
    drawRain(state, cam);
    drawLighting(state, cam);

    // HUD in screen space.
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      drawHud(state, screen, best, ui);
      drawPanel('EMBERFALL', [
        'You wake on a wild island with nothing but your hands.',
        'Gather wood, stone and berries. Craft an axe, build a campfire.',
        `Survive ${NIGHTS_TO_WIN} nights — the wolves hunt after dark.`,
        best > 0 ? `Your best run: ${best} night${best === 1 ? '' : 's'} survived.` : 'No run yet — the island is waiting.',
      ], 'Press Space or click to begin', '#c96f2e');
      return;
    }
    drawHud(state, screen, best, ui);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The island waits for you.'], 'Press P to resume', PALETTE.panelEdge);
    } else if (screen === SCREEN_OVER) {
      if (state.over === 'won') {
        drawPanel('☀ YOU SURVIVED', [
          state.cause,
          `Gathered ${state.stats.gathered} · Built ${state.stats.built} · Wolves beaten ${state.stats.kills}`,
          `Best run: ${Math.max(best, NIGHTS_TO_WIN)} nights.`,
        ], 'Press Space to play again', PALETTE.gold);
      } else {
        drawPanel('💀 THE ISLAND KEEPS YOU', [
          state.cause,
          `You reached Day ${state.day} · Gathered ${state.stats.gathered} · Built ${state.stats.built}`,
          'The fire is out. The wolves move on.',
        ], 'Press Space to try again', '#ff5a4e');
      }
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}

/** Which craft-panel recipe row (0-based) the logical point (x, y) is on, or -1. */
export function craftPanelHit(x, y) {
  const w = 560, h = 44 + RECIPES.length * 52 + 30;
  const px = (VIEW.width - w) / 2, py = (VIEW.height - h) / 2 - 30;
  if (x < px + 12 || x > px + w - 12) return -1;
  for (let i = 0; i < RECIPES.length; i += 1) {
    const ry = py + 44 + i * 52;
    if (y >= ry && y <= ry + 46) return i;
  }
  return -1;
}
