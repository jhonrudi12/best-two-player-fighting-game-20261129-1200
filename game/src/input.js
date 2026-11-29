// Keyboard and pointer input for two players on one keyboard, plus on-screen
// buttons for mouse play. Held keys give movement and blocking; attack presses
// are one-shot edges, queued and taken once by the loop, so a press between two
// frames is never lost and never counted twice.
import { TOUCH_BUTTONS } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

// Player 1: WASD + F/G/H + T. Player 2: arrows + numpad, with , . / as alternates.
const P1_KEYS = {
  left: new Set(['KeyA']), right: new Set(['KeyD']),
  jump: new Set(['KeyW']), block: new Set(['KeyS']),
  jab: new Set(['KeyF']), heavy: new Set(['KeyG']),
  kick: new Set(['KeyH']), special: new Set(['KeyT']),
};
const P2_KEYS = {
  left: new Set(['ArrowLeft']), right: new Set(['ArrowRight']),
  jump: new Set(['ArrowUp']), block: new Set(['ArrowDown']),
  jab: new Set(['Numpad1', 'Comma']), heavy: new Set(['Numpad2', 'Period']),
  kick: new Set(['Numpad3', 'Slash']), special: new Set(['Numpad0', 'Quote']),
};
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

function blankPlayerInput() {
  return { left: false, right: false, jump: false, block: false, jab: false, heavy: false, kick: false, special: false };
}

export function createInput(canvas) {
  const held = [blankPlayerInput(), blankPlayerInput()];
  const edges = [blankPlayerInput(), blankPlayerInput()];
  let actions = 0;
  let pointerUsed = false;
  // Pointer id -> { player, action } for held touch buttons (move / block / jump).
  const pointerButtons = new Map();
  // The canvas-space rectangle of each touch button, filled in by setView().
  let view = { scale: 1, x: 0, y: 0 };

  function setView(next) { view = next; }

  function buttonAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    // Canvas pixels are device pixels; convert to logical field coordinates.
    const lx = (x - view.x) / view.scale;
    const ly = (y - view.y) / view.scale;
    for (const b of TOUCH_BUTTONS) {
      if (lx >= b.x && lx <= b.x + b.w && ly >= b.y && ly <= b.y + b.h) return b;
    }
    return null;
  }

  function pressButton(b, edge) {
    const p = b.player;
    if (b.action === 'left' || b.action === 'right' || b.action === 'block') {
      held[p][b.action] = true;
    } else if (edge) {
      edges[p][b.action] = true;
      if (b.action === 'jump') held[p].jump = true;
    }
  }

  function releaseButton(b) {
    const p = b.player;
    if (b.action === 'left' || b.action === 'right' || b.action === 'block') held[p][b.action] = false;
    else if (b.action === 'jump') held[p].jump = false;
  }

  function keyPlayer(code) {
    for (const [action, set] of Object.entries(P1_KEYS)) if (set.has(code)) return [0, action];
    for (const [action, set] of Object.entries(P2_KEYS)) if (set.has(code)) return [1, action];
    return null;
  }

  window.addEventListener('keydown', (event) => {
    const found = keyPlayer(event.code);
    if (found) {
      const [p, action] = found;
      const isAttack = action === 'jab' || action === 'heavy' || action === 'kick' || action === 'special';
      if (isAttack) {
        if (!event.repeat) edges[p][action] = true;
      } else {
        held[p][action] = true;
        if (action === 'jump' && !event.repeat) edges[p].jump = true;
      }
      event.preventDefault();
      return;
    }
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    }
  });
  window.addEventListener('keyup', (event) => {
    const found = keyPlayer(event.code);
    if (found) {
      const [p, action] = found;
      held[p][action] = false;
    }
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held[0] = blankPlayerInput();
    held[1] = blankPlayerInput();
    pointerButtons.clear();
  });

  canvas.addEventListener('pointerdown', (event) => {
    pointerUsed = true;
    const b = buttonAt(event.clientX, event.clientY);
    if (b) {
      pressButton(b, true);
      pointerButtons.set(event.pointerId, b);
    } else {
      actions |= ACTION_CONFIRM;
    }
    event.preventDefault();
  });
  canvas.addEventListener('pointerup', (event) => {
    const b = pointerButtons.get(event.pointerId);
    if (b) { releaseButton(b); pointerButtons.delete(event.pointerId); }
  });
  canvas.addEventListener('pointercancel', (event) => {
    const b = pointerButtons.get(event.pointerId);
    if (b) { releaseButton(b); pointerButtons.delete(event.pointerId); }
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    setView,
    /** True once the player has used the mouse: the renderer then shows touch buttons. */
    pointerUsed() { return pointerUsed; },
    /** Held state for one player: { left, right, jump, block } (attacks are edges). */
    held(player) { return held[player]; },
    /**
     * One-shot presses since the last call, per player, as { jab, heavy, kick,
     * special, jump } flags. Jump is an edge too: holding W does not bunny-hop.
     */
    takeEdges() {
      const taken = edges;
      edges[0] = blankPlayerInput();
      edges[1] = blankPlayerInput();
      return taken;
    },
    /** -1 for left, 1 for right, 0 for neither or both, for one player. */
    direction(player) {
      const h = held[player];
      return (h.right ? 1 : 0) - (h.left ? 1 : 0);
    },
    /** The one-shot UI presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
