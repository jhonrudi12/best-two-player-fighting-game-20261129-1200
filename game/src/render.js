// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Canvas vector art throughout: a dusk rooftop arena,
// two distinct fighters drawn in poses for every state, particles, hit sparks,
// floating damage numbers and a full HUD.
import { FIELD, FONT, FIGHTERS, FIGHTER, PALETTE, ROUND, TOUCH_BUTTONS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const BAR = { y: 26, h: 24, w: 500 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let touchActive = false;
  let now = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight ?? 700} ${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? 700} ${size}px ${FONT}`);
    ctx.font = fonts.get(key);
    ctx.fillStyle = color;
    ctx.textAlign = align ?? 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function strokeText(value, x, y, size, color, align, weight, outline) {
    const key = `${weight ?? 900} ${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? 900} ${size}px ${FONT}`);
    ctx.font = fonts.get(key);
    ctx.textAlign = align ?? 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = Math.max(3, size / 12);
    ctx.strokeStyle = outline ?? '#14081f';
    ctx.strokeText(value, x, y);
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  }

  // ---- background ---------------------------------------------------------

  function drawSkyline() {
    // Dusk gradient sky.
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(0.8, PALETTE.skyLow);
    sky.addColorStop(1, '#2a1638');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Low sun, higher and bigger so it clears the skyline.
    const sun = ctx.createRadialGradient(960, 420, 10, 960, 420, 220);
    sun.addColorStop(0, 'rgba(255,176,32,0.95)');
    sun.addColorStop(0.4, 'rgba(255,122,26,0.55)');
    sun.addColorStop(1, 'rgba(255,122,26,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(720, 180, 480, 480);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(960, 420, 62, 0, Math.PI * 2);
    ctx.fill();
    // Stars in the upper sky (fixed pattern, so screenshots are deterministic).
    for (let i = 0; i < 42; i += 1) {
      const sx = (i * 197 + 53) % 1280;
      const sy = (i * 89 + 31) % 240;
      ctx.fillStyle = `rgba(245,239,228,${0.25 + ((i * 13) % 10) / 22})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 1 + ((i * 7) % 3) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Far skyline with lit windows.
    ctx.fillStyle = PALETTE.skylineFar;
    const far = [[0, 420, 90, 244], [90, 380, 70, 284], [160, 440, 110, 224], [270, 400, 60, 264], [330, 460, 120, 204], [450, 390, 80, 274], [530, 450, 100, 214], [630, 410, 70, 254], [700, 470, 110, 194], [810, 400, 80, 264], [890, 450, 90, 214], [980, 390, 70, 274], [1050, 440, 100, 224], [1150, 400, 130, 264]];
    for (const [x, y, w, h] of far) ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,176,32,0.75)';
    for (let i = 0; i < far.length; i += 1) {
      const [x, y, w] = far[i];
      for (let wy = y + 18; wy < y + 200; wy += 34) {
        for (let wx = x + 12; wx < x + w - 12; wx += 26) {
          if ((i * 7 + wx + wy) % 5 < 2) ctx.fillRect(wx, wy, 7, 10);
        }
      }
    }
    // Near skyline.
    ctx.fillStyle = PALETTE.skylineNear;
    const near = [[0, 520, 150, 144], [150, 560, 120, 104], [270, 500, 130, 164], [400, 550, 110, 114], [510, 510, 140, 154], [650, 560, 120, 104], [770, 500, 130, 164], [900, 550, 120, 114], [1020, 510, 130, 154], [1150, 560, 130, 104]];
    for (const [x, y, w, h] of near) ctx.fillRect(x, y, w, h);
    // Neon signs on the near buildings.
    ctx.save();
    ctx.shadowColor = '#ff2e63';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ff5c7a';
    text('EMBER', 335, 540, 26, '#ff5c7a', 'center', 900);
    ctx.shadowColor = '#37b6ff';
    ctx.fillStyle = '#7fe7ff';
    text('CLASH', 835, 540, 26, '#7fe7ff', 'center', 900);
    ctx.restore();
  }

  function drawRoof() {
    ctx.fillStyle = PALETTE.roof;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.roofEdge;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 6);
    // Floor perspective lines.
    ctx.strokeStyle = PALETTE.floorLine;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 8; i += 1) {
      const x = i * 160;
      ctx.moveTo(x, FIELD.groundY + 6);
      ctx.lineTo(x - 120 + i * 30, FIELD.height);
    }
    ctx.moveTo(0, FIELD.height - 22);
    ctx.lineTo(FIELD.width, FIELD.height - 22);
    ctx.stroke();
    // Torches flanking the arena, flames flickering with time.
    for (const tx of [90, 1190]) {
      ctx.fillStyle = '#3a2d52';
      ctx.fillRect(tx - 4, FIELD.groundY - 74, 8, 74);
      const flick = Math.sin(now * 9 + tx) * 3;
      const flame = ctx.createRadialGradient(tx, FIELD.groundY - 84, 2, tx, FIELD.groundY - 84, 26);
      flame.addColorStop(0, 'rgba(255,220,120,0.95)');
      flame.addColorStop(0.5, 'rgba(255,122,26,0.7)');
      flame.addColorStop(1, 'rgba(255,122,26,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.ellipse(tx, FIELD.groundY - 84 + flick, 12, 20 + flick, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Hanging string lights.
    ctx.strokeStyle = '#4a3a68';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 96);
    ctx.quadraticCurveTo(640, 150, 1280, 96);
    ctx.stroke();
    for (let i = 0; i < 16; i += 1) {
      const t = i / 15;
      const x = t * 1280;
      const y = 96 + (1 - Math.pow(2 * t - 1, 2)) * 54;
      const colors = ['#ffb020', '#ff5c7a', '#7fe7ff', '#5ee08a'];
      ctx.fillStyle = colors[i % 4];
      ctx.beginPath();
      ctx.arc(x, y + 8, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ---- fighters -----------------------------------------------------------

  function limb(x1, y1, x2, y2, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function attackExtension(f) {
    if (!f.attack) return 0;
    const t = f.attack.t;
    const moves = { jab: [5, 3, 9], heavy: [11, 4, 17], kick: [8, 4, 14], special: [13, 2, 20] };
    const [startup, active, recover] = moves[f.attack.kind];
    if (t < startup) return (t / startup) * 0.35;
    if (t < startup + active) return 1;
    return Math.max(0, 1 - (t - startup - active) / recover);
  }

  function drawFighter(f) {
    const c = FIGHTERS[f.index];
    const cx = f.x + FIGHTER.width / 2;
    const top = f.y;
    const ground = FIELD.groundY;
    const flash = f.flash > 0;
    const bob = f.state === 'idle' ? Math.sin(now * 2.4 + f.index * 2.1) * 2 : 0;
    const ext = attackExtension(f);

    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(cx, ground + 6, 56, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    if (f.state === 'ko') {
      // Lying flat on the roof, X eyes, stars circling.
      ctx.save();
      ctx.translate(cx, ground - 14);
      ctx.rotate(f.facing === 1 ? 0.06 : -0.06);
      ctx.fillStyle = flash ? '#ffffff' : c.gi;
      roundRect(ctx, -74, -20, 148, 38, 14);
      ctx.fill();
      ctx.fillStyle = c.pants;
      roundRect(ctx, -74, -20, 44, 38, 14);
      ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : c.skin;
      ctx.beginPath();
      ctx.arc(-86, -2, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#14081f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-93, -9); ctx.lineTo(-79, 5);
      ctx.moveTo(-79, -9); ctx.lineTo(-93, 5);
      ctx.stroke();
      ctx.restore();
      // Dizzy stars.
      for (let i = 0; i < 3; i += 1) {
        const a = now * 2 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath();
        ctx.arc(cx - 86 + Math.cos(a) * 30, ground - 56 + Math.sin(a) * 10, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    ctx.save();
    ctx.translate(cx, top);
    ctx.scale(f.facing, 1);
    const hipY = 106 + bob * 0.4;
    const shoulderY = 58 + bob * 0.4;
    const headY = 28 + bob * 0.5;
    const lean = f.state === 'hit' ? -0.22 : f.state === 'block' ? 0.08 : f.state === 'attack' && f.attack?.kind === 'heavy' ? 0.16 : 0;
    const body = flash ? '#ffffff' : c.gi;
    const bodyDark = flash ? '#ffffff' : c.giDark;
    const skin = flash ? '#ffffff' : c.skin;
    const pants = flash ? '#e8e8e8' : c.pants;

    ctx.rotate(lean);
    // Back leg.
    const walkSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 20 : 0;
    const backFootX = -18 - walkSwing;
    const backFootY = f.state === 'jump' ? hipY + 34 : 190;
    limb(-10, hipY, backFootX, backFootY, 16, pants);
    // Back arm.
    if (f.state === 'block') limb(-5, shoulderY + 8, 32, shoulderY + 32, 13, skin);
    else if (f.state === 'hit') limb(-5, shoulderY + 8, -32, shoulderY - 10, 13, skin);
    else limb(-8, shoulderY + 8, -20, shoulderY + 42, 13, skin);
    // Torso (gi top) with belt.
    ctx.fillStyle = body;
    roundRect(ctx, -30, shoulderY - 10, 60, hipY - shoulderY + 20, 14);
    ctx.fill();
    ctx.fillStyle = bodyDark;
    ctx.fillRect(-30, hipY - 2, 60, 12);
    ctx.fillStyle = c.accent;
    ctx.fillRect(-30, hipY - 2, 60, 4);
    // Front leg.
    let frontFootX = 20 + walkSwing;
    let frontFootY = f.state === 'jump' ? hipY + 34 : 190;
    if (f.state === 'attack' && f.attack?.kind === 'kick') {
      frontFootX = 34 + ext * 108;
      frontFootY = hipY + 10 - ext * 8;
    }
    limb(10, hipY, frontFootX, frontFootY, 16, pants);
    // Front arm / punch.
    if (f.state === 'attack' && f.attack?.kind !== 'kick') {
      const reach = f.attack.kind === 'heavy' ? 76 : 64;
      const punchY = f.attack.kind === 'heavy' ? shoulderY - 8 : shoulderY + 10;
      limb(8, shoulderY + 8, 28 + ext * reach, punchY + ext * 8, 14, skin);
      // Glove.
      ctx.fillStyle = flash ? '#ffffff' : c.accent;
      ctx.beginPath();
      ctx.arc(28 + ext * reach, punchY + ext * 8, 12, 0, Math.PI * 2);
      ctx.fill();
      if (f.attack.kind === 'special' && ext > 0.3) {
        const glow = ctx.createRadialGradient(38 + ext * 50, punchY, 2, 38 + ext * 50, punchY, 42);
        glow.addColorStop(0, c.specialColor);
        glow.addColorStop(1, 'rgba(255,122,26,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(38 + ext * 50, punchY, 42, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (f.state === 'block') {
      limb(5, shoulderY + 8, 34, shoulderY + 22, 13, skin);
    } else if (f.state === 'hit') {
      limb(8, shoulderY + 8, 36, shoulderY - 14, 13, skin);
    } else if (f.state === 'win') {
      const wave = Math.sin(now * 5) * 7;
      limb(8, shoulderY + 8, 32, shoulderY - 42 + wave, 13, skin);
    } else {
      // Guard: front fist up near the chin.
      const guardBob = Math.sin(now * 3 + f.index) * 2;
      limb(8, shoulderY + 8, 30, shoulderY + 2 + guardBob, 13, skin);
      ctx.fillStyle = flash ? '#ffffff' : c.accent;
      ctx.beginPath();
      ctx.arc(30, shoulderY + 2 + guardBob, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    // Head.
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(2, headY, 19, 0, Math.PI * 2);
    ctx.fill();
    // Headband.
    ctx.fillStyle = c.accent;
    ctx.fillRect(-16, headY - 15, 38, 7);
    ctx.fillRect(-20, headY - 12, 5, 20 + Math.sin(now * 6 + f.index) * 3);
    // Hair / topknot.
    ctx.fillStyle = f.index === 0 ? '#2b1a12' : '#101820';
    ctx.beginPath();
    ctx.arc(0, headY - 10, 16, Math.PI, 0);
    ctx.fill();
    if (f.index === 1) {
      ctx.beginPath();
      ctx.arc(2, headY - 25, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Eye.
    ctx.fillStyle = '#14081f';
    ctx.beginPath();
    ctx.arc(11, headY - 1, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Special-ready sparkle over the head.
    if (f.specialCooldown === 0 && f.state !== 'ko') {
      ctx.fillStyle = c.specialColor;
      const tw = 0.5 + 0.5 * Math.sin(now * 5 + f.index * 3);
      ctx.globalAlpha = 0.4 + 0.5 * tw;
      ctx.beginPath();
      ctx.arc(cx, top - 18, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function drawProjectiles(state) {
    for (const p of state.projectiles) {
      if (!p.active) continue;
      const color = FIGHTERS[p.owner].specialColor;
      const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 36);
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.35, color);
      glow.addColorStop(1, 'rgba(255,122,26,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      const alpha = Math.max(0, pt.life / pt.max);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      if (pt.shape === 'spark') {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x - pt.vx * 0.03, pt.y - pt.vy * 0.03);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    for (const t of state.texts) {
      const alpha = Math.max(0, t.life / t.max);
      ctx.globalAlpha = alpha;
      strokeText(t.text, t.x, t.y, 26, t.color, 'center', 900, '#14081f');
    }
    ctx.globalAlpha = 1;
  }

  // ---- HUD ---------------------------------------------------------------

  function healthBar(x, mirror, fighter, name) {
    const frac = Math.max(0, fighter.hp / FIGHTER.hp);
    const chipFrac = Math.max(0, fighter.chipHp / FIGHTER.hp);
    const c = FIGHTERS[fighter.index];
    ctx.save();
    ctx.translate(mirror ? x + BAR.w : x, BAR.y);
    if (mirror) ctx.scale(-1, 1);
    // Frame.
    ctx.fillStyle = 'rgba(10,6,20,0.8)';
    roundRect(ctx, -4, -4, BAR.w + 8, BAR.h + 8, 6);
    ctx.fill();
    // Ghost (chip damage) bar, then the live bar.
    ctx.fillStyle = '#f5efe4';
    ctx.fillRect(0, 0, BAR.w * chipFrac, BAR.h);
    const grad = ctx.createLinearGradient(0, 0, BAR.w, 0);
    grad.addColorStop(0, c.gi);
    grad.addColorStop(1, c.accent);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, BAR.w * frac, BAR.h);
    // Low-health pulse.
    if (frac < 0.25 && Math.sin(now * 8) > 0) {
      ctx.fillStyle = 'rgba(255,77,94,0.35)';
      ctx.fillRect(0, 0, BAR.w * frac, BAR.h);
    }
    ctx.restore();
    // Name and round pips (drawn unmirrored).
    text(name, mirror ? x + BAR.w : x, BAR.y - 8, 20, PALETTE.text, mirror ? 'right' : 'left', 800);
    for (let i = 0; i < ROUND.winsToTakeMatch; i += 1) {
      const px = mirror ? x + BAR.w - 14 - i * 22 : x + 14 + i * 22;
      ctx.fillStyle = i < fighter.wins ? PALETTE.gold : 'rgba(245,239,228,0.25)';
      ctx.beginPath();
      ctx.arc(px, BAR.y + BAR.h + 16, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    // Special cooldown bar.
    const cdFrac = 1 - fighter.specialCooldown / 300;
    const bx = mirror ? x + BAR.w - 220 : x;
    ctx.fillStyle = 'rgba(10,6,20,0.8)';
    roundRect(ctx, bx - 2, BAR.y + BAR.h + 26, 224, 10, 5);
    ctx.fill();
    ctx.fillStyle = cdFrac >= 1 ? c.specialColor : 'rgba(127,231,255,0.5)';
    if (cdFrac > 0) {
      roundRect(ctx, bx, BAR.y + BAR.h + 28, 220 * cdFrac, 6, 3);
      ctx.fill();
    }
    text(cdFrac >= 1 ? `${c.specialName} READY` : c.specialName, bx, BAR.y + BAR.h + 56, 13, PALETTE.muted, 'left', 700);
  }

  function drawHud(state) {
    const [f0, f1] = state.fighters;
    healthBar(30, false, f0, `${FIGHTERS[0].name} · ${FIGHTERS[0].title}`);
    healthBar(1280 - 30 - BAR.w, true, f1, `${FIGHTERS[1].name} · ${FIGHTERS[1].title}`);
    // Timer.
    ctx.fillStyle = 'rgba(10,6,20,0.85)';
    ctx.beginPath();
    ctx.arc(640, 44, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(640, 44, 30, 0, Math.PI * 2);
    ctx.stroke();
    const seconds = Math.max(0, Math.ceil(state.timer));
    text(String(seconds), 640, 54, 30, seconds <= 10 ? PALETTE.red : PALETTE.text, 'center', 900);
    text(`ROUND ${state.round}`, 640, 96, 15, PALETTE.muted, 'center', 700);
  }

  function drawBanner(big, small, t) {
    const scale = 1 + Math.max(0, 0.3 * (1 - t / 15));
    ctx.save();
    ctx.translate(640, 300);
    ctx.scale(scale, scale);
    strokeText(big, 0, 0, 92, '#ffd23e', 'center', 900, '#14081f');
    ctx.restore();
    if (small) strokeText(small, 640, 352, 28, PALETTE.text, 'center', 800, '#14081f');
  }

  function drawTouchButtons() {
    if (!touchActive) return;
    ctx.save();
    ctx.globalAlpha = 0.55;
    for (const b of TOUCH_BUTTONS) {
      ctx.fillStyle = 'rgba(20,12,36,0.85)';
      roundRect(ctx, b.x, b.y, b.w, b.h, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(245,239,228,0.5)';
      ctx.lineWidth = 2;
      roundRect(ctx, b.x, b.y, b.w, b.h, 10);
      ctx.stroke();
      text(b.label, b.x + b.w / 2, b.y + b.h / 2 + 6, b.label.length > 3 ? 13 : 18, PALETTE.text, 'center', 800);
    }
    ctx.restore();
  }

  // ---- screens ------------------------------------------------------------

  function drawPanel(title, lines, prompt) {
    const width = 640;
    const height = 150 + lines.length * 34;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    ctx.fillStyle = 'rgba(10,6,20,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, width, height, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, width, height, 16);
    ctx.stroke();
    strokeText(title, FIELD.width / 2, y + 76, 52, '#ffd23e', 'center', 900, '#14081f');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 122 + i * 34, 21, PALETTE.muted, 'center', 600);
    }
    text(prompt, FIELD.width / 2, y + height - 30, 22, PALETTE.gold, 'center', 800);
  }

  function drawTitle(state) {
    // The arena with both fighters idling behind a dim veil.
    ctx.fillStyle = 'rgba(10,6,20,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Logo.
    ctx.save();
    ctx.shadowColor = '#ff7a1a';
    ctx.shadowBlur = 30;
    strokeText('EMBER CLASH', 640, 168, 96, '#ffd23e', 'center', 900, '#14081f');
    ctx.restore();
    text('A TWO-PLAYER ROOFTOP RUMBLE', 640, 208, 24, PALETTE.text, 'center', 800);
    // Fighter cards.
    for (let i = 0; i < 2; i += 1) {
      const c = FIGHTERS[i];
      const x = i === 0 ? 240 : 760;
      ctx.fillStyle = 'rgba(23,18,38,0.9)';
      roundRect(ctx, x, 250, 280, 190, 14);
      ctx.fill();
      ctx.strokeStyle = c.gi;
      ctx.lineWidth = 3;
      roundRect(ctx, x, 250, 280, 190, 14);
      ctx.stroke();
      text(c.name, x + 140, 296, 34, c.gi, 'center', 900);
      text(c.title, x + 140, 326, 18, PALETTE.muted, 'center', 700);
      const controls = i === 0
        ? ['Move  A / D', 'Jump  W', 'Block  S', 'Jab  F · Heavy  G', 'Kick  H · Special  T']
        : ['Move  ◀ / ▶', 'Jump  ▲', 'Block  ▼', 'Jab  1 or , · Heavy  2 or .', 'Kick  3 or / · Special  0'];
      for (let j = 0; j < controls.length; j += 1) {
        text(controls[j], x + 140, 356 + j * 20, 15, PALETTE.text, 'center', 600);
      }
    }
    text('Best of 3 rounds · 60 seconds a round · First to 2 round wins', 640, 486, 20, PALETTE.muted, 'center', 600);
    const pulse = 0.65 + 0.35 * Math.sin(now * 4);
    ctx.globalAlpha = pulse;
    text('Press SPACE or click to FIGHT', 640, 540, 30, PALETTE.gold, 'center', 900);
    ctx.globalAlpha = 1;
    text('Mouse: on-screen buttons appear when you click · M mute · P pause', 640, 580, 15, PALETTE.muted, 'center', 600);
    text('Original game · art, sound and code made for this bounty', 640, 690, 13, 'rgba(185,174,212,0.7)', 'center', 600);
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, time) {
    now = time;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const shake = state.shake;
    const sx = shake > 0 ? Math.sin(now * 91) * shake * 0.5 : 0;
    const sy = shake > 0 ? Math.cos(now * 83) * shake * 0.4 : 0;
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x + sx * view.scale, view.y + sy * view.scale);
    drawSkyline();
    drawRoof();
    for (const f of state.fighters) drawFighter(f);
    drawProjectiles(state);
    drawParticles(state);

    if (screen === SCREEN_TITLE) {
      drawTitle(state);
      drawTouchButtons();
      return;
    }
    drawHud(state);
    drawTouchButtons();
    if (state.phase === 'intro') {
      if (state.phaseT < 55) drawBanner(`ROUND ${state.round}`, `${FIGHTERS[0].name}  vs  ${FIGHTERS[1].name}`, state.phaseT);
      else drawBanner('FIGHT!', '', state.phaseT - 55);
    } else if (state.phase === 'roundEnd') {
      const loser = state.roundWinner === -1 ? null : state.fighters[1 - state.roundWinner];
      if (state.draw) drawBanner('DRAW', 'No one takes this round', state.phaseT);
      else if (loser && loser.state === 'ko') drawBanner('K.O.!', state.phaseT > 90 ? `${FIGHTERS[state.roundWinner].name} takes round ${state.round}` : '', state.phaseT);
      else drawBanner('TIME UP', state.phaseT > 90 ? `${FIGHTERS[state.roundWinner].name} takes round ${state.round}` : '', state.phaseT);
    } else if (state.phase === 'matchEnd') {
      drawBanner(`${FIGHTERS[state.winner].name} WINS!`, `Match ${state.fighters[state.winner].wins} – ${state.fighters[1 - state.winner].wins} · Press SPACE for a rematch`, state.phaseT);
    }
    if (state.koFlash > 0) {
      ctx.fillStyle = `rgba(255,240,200,${state.koFlash / 14 * 0.55})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The fighters wait for you.', 'P1: A/D move · F/G/H attack · T special', 'P2: Arrows move · 1/2/3 attack · 0 special'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const winner = state.fighters[state.winner];
      const lines = [
        `${FIGHTERS[0].name} ${state.fighters[0].wins} – ${state.fighters[1].wins} ${FIGHTERS[1].name}`,
        `Rounds played: ${state.round}`,
        best > 0 ? `Matches finished on this machine: ${best}` : '',
      ].filter(Boolean);
      drawPanel(`${FIGHTERS[state.winner].name} WINS THE MATCH`, lines, 'Press SPACE or click for a rematch');
      void winner;
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    setTouchActive(value) { touchActive = value; },
    get view() { return view; },
  };
}
