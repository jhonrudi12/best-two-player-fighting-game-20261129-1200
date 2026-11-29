// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot, so the frame is what a
// real game looks like and the same seed always gives the same frame.
//
// The autopilot, per fighter, each step: walk toward the opponent when far away,
// attack when in range (jab up close, kick at mid range, heavy sometimes, special
// when ready), block sometimes when the opponent is winding up, jump now and then.
// The play scene is a mid-fight exchange; the end scene uses a more aggressive
// pilot so a round really ends in a K.O. inside the step limit.
import { FIELD, FIGHTER, STEP } from './config.js';
import { EVENT_KO } from './world.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 14;
const END_LIMIT_SECONDS = 240;

function blankInput() {
  return { left: false, right: false, jump: false, block: false, jab: false, heavy: false, kick: false, special: false };
}

/**
 * A pilot that re-decides only every few frames, so the fight has a neutral game
 * (approach, retreat, block, whiff) instead of both fighters attacking every frame.
 */
function createPilot(aggression) {
  let decideIn = 0;
  let held = blankInput();
  return function pilot(f, other, random) {
    if (f.state === 'hit' || f.state === 'ko') return blankInput();
    if (decideIn > 0) {
      decideIn -= 1;
      // Keep holding a movement or block decision; attacks are one-frame edges.
      const kept = blankInput();
      kept.left = held.left;
      kept.right = held.right;
      kept.block = held.block;
      return kept;
    }
    decideIn = 8 + Math.floor(random() * 10);
    const input = blankInput();
    const gap = Math.abs(other.x - f.x) - FIGHTER.width;
    const toward = other.x > f.x;
    const foeAttacking = other.state === 'attack' && other.attack && other.attack.t < 8;
    // Sometimes block an incoming wind-up.
    if (foeAttacking && gap < 150 && random() < 0.35 * aggression) {
      input.block = true;
      held = input;
      return input;
    }
    // Sometimes back off to reset the spacing.
    if (gap < 110 && random() < 0.14) {
      if (toward) input.left = true;
      else input.right = true;
      held = input;
      return input;
    }
    if (gap > 130) {
      if (toward) input.right = true;
      else input.left = true;
      if (random() < 0.02 * aggression) input.jump = true;
      held = input;
      return input;
    }
    // In range: pick a move. Kick reaches furthest, jab is fastest, heavy hits hardest.
    // Often the pilot just holds its ground instead of swinging.
    const roll = random();
    if (roll < 0.3) {
      held = input;
      return input;
    }
    if (gap > 95) {
      if (roll < 0.6) input.kick = true;
      else if (roll < 0.85) input.jab = true;
      else input.heavy = true;
    } else if (gap > 55) {
      if (roll < 0.55) input.jab = true;
      else if (roll < 0.8) input.kick = true;
      else input.heavy = true;
    } else {
      if (roll < 0.6) input.jab = true;
      else if (roll < 0.9) input.heavy = true;
      else input.kick = true;
    }
    if (f.specialCooldown === 0 && random() < 0.25 * aggression) input.special = true;
    if (random() < 0.03) input.jump = true;
    held = input;
    return input;
  };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world, random) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.demoStep();
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const aggression = name === 'end' ? 1.6 : 1.0;
  const idle = { left: false, right: false, jump: false, block: false, jab: false, heavy: false, kick: false, special: false };
  const pilot0 = createPilot(aggression);
  const pilot1 = createPilot(aggression);
  let ko = false;
  for (let index = 0; index < limit / STEP; index += 1) {
    const st = world.state;
    if (st.phase === 'fight') {
      const i0 = pilot0(st.fighters[0], st.fighters[1], random);
      const i1 = pilot1(st.fighters[1], st.fighters[0], random);
      const events = world.step(STEP, [i0, i1]);
      if (events & EVENT_KO) { ko = true; break; }
    } else if (st.phase === 'matchEnd') {
      break;
    } else {
      world.step(STEP, [idle, idle]);
    }
  }
  // The end scene keeps stepping through the round-end slow-mo so the K.O. banner
  // and the fallen fighter are on screen, long enough for the floating combat
  // text from the final exchange to fade out.
  if (name === 'end' && ko) {
    for (let index = 0; index < 60; index += 1) world.step(STEP, [idle, idle]);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    // No K.O. inside the limit (should not happen with the aggressive pilot):
    // still a real mid-fight frame rather than a faked one.
    return { screen: SCREEN_PLAY, best: 0 };
  }
  return { screen: SCREEN_PLAY, best: 0 };
}
