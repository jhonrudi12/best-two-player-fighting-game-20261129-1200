// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and match over. A round's own flow (intro, fight, round end, match end) lives
// in the world.
//
// ?seed=N fixes the random pattern. ?shot=start|play|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BLOCK, EVENT_HIT, EVENT_JUMP, EVENT_KO, EVENT_MATCH, EVENT_ROUND, EVENT_SPECIAL } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the count then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world, createRandom(seed));
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.state.time / 60);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  input.setView(renderer.view);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let matchCounted = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each round.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    sound.unlock();
    sound.click();
    world.reset();
    matchCounted = false;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Round 1. Kira versus Bram. Fight!');
  }

  function playEventSound(events) {
    if (events & EVENT_KO) sound.ko();
    else if (events & EVENT_HIT) sound.heavy();
    if (events & EVENT_BLOCK) sound.block();
    if (events & EVENT_SPECIAL) sound.special();
    if (events & EVENT_JUMP) sound.jump();
    if (events & EVENT_ROUND) sound.round();
    if (events & EVENT_MATCH) sound.round();
  }

  function buildInputs() {
    const edges = input.takeEdges();
    return [0, 1].map((p) => {
      const held = input.held(p);
      return {
        left: held.left, right: held.right, jump: edges[p].jump, block: held.block,
        jab: edges[p].jab, heavy: edges[p].heavy, kick: edges[p].kick, special: edges[p].special,
      };
    });
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startMatch();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.demoStep();
      return;
    }
    if (screen === SCREEN_PAUSED) return;
    // On the match-over screen the world keeps stepping so the winner's
    // celebration and confetti keep moving behind the panel.
    const inputs = buildInputs();
    const events = world.step(STEP, inputs);
    playEventSound(events);
    if (events & EVENT_ROUND && world.state.phase === 'fight') announce(`Round ${world.state.round}. Fight!`);
    if (events & EVENT_KO) {
      const w = world.state.roundWinner;
      announce(`K.O.! ${w === 0 ? 'Kira' : 'Bram'} takes round ${world.state.round}.`);
    }
    if (world.state.phase === 'matchEnd' && !matchCounted) {
      matchCounted = true;
      best += 1;
      saveBest(best);
      screen = SCREEN_OVER;
      const w = world.state.winner;
      announce(`Match over. ${w === 0 ? 'Kira' : 'Bram'} wins ${world.state.fighters[w].wins} to ${world.state.fighters[1 - w].wins}.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (input.pointerUsed()) renderer.setTouchActive(true);
    // The K.O. slow-mo: the world runs at a fraction of real time while the
    // round-end slow-mo lasts.
    const scale = world.state.phase === 'roundEnd' ? world.state.slowmo : 1;
    accumulator += Math.min((now - last) / 1000, MAX_FRAME) * scale;
    last = now;
    handleActions();
    if (screen !== SCREEN_PAUSED) {
      while (accumulator >= STEP && screen !== SCREEN_PAUSED) {
        step();
        accumulator -= STEP;
        if (screen === SCREEN_TITLE) break;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting the timer run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Clash. Two players, one screen. Press Space or click to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
