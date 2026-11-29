// Ember Clash rules and state, with no drawing and no browser in it: two fighters,
// physics, hitboxes, rounds, timer, projectiles and particles. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react without
// the world knowing about screens or sound. Nothing here allocates after createWorld
// returns, except the small particle and text pools, which are capped.
import { FIELD, STEP, GRAVITY, JUMP_VELOCITY, ROUND, FIGHTER, MOVES, FIGHTERS } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND = 8;
export const EVENT_SPECIAL = 16;
export const EVENT_JUMP = 32;
export const EVENT_MATCH = 64;

/** Hitbox vertical span (from the fighter's top) for each move. */
const HIT_SPAN = {
  jab: { top: 60, bottom: 138 },
  heavy: { top: 40, bottom: 152 },
  kick: { top: 96, bottom: 182 },
  special: { top: 78, bottom: 154 },
};

const INTRO_FRAMES = 110;
const ROUND_END_FRAMES = 170;
const MAX_PARTICLES = 220;

function moveData(kind, fighterIndex) {
  const base = MOVES[kind];
  const flavour = FIGHTERS[fighterIndex];
  if (kind === 'jab') return { ...base, damage: flavour.jabDamage };
  if (kind === 'heavy') return { ...base, damage: flavour.heavyDamage };
  if (kind === 'kick') return { ...base, range: flavour.kickRange };
  return base;
}

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const fighters = [
    makeFighter(0, 380, 1),
    makeFighter(1, 838, -1),
  ];
  const projectiles = [];
  for (let i = 0; i < 4; i += 1) projectiles.push({ active: false, x: 0, y: 0, vx: 0, owner: 0 });
  const particles = [];
  const texts = [];
  const state = {
    fighters, projectiles, particles, texts,
    phase: 'intro', phaseT: 0, round: 1, timer: ROUND.time,
    shake: 0, hitStop: 0, slowmo: 1, koFlash: 0, time: 0,
    winner: -1, roundWinner: -1, draw: false, emberTimer: 0,
  };

  function makeFighter(index, x, facing) {
    return {
      index, x, y: FIELD.groundY - FIGHTER.height, vx: 0, vy: 0, facing,
      hp: FIGHTER.hp, chipHp: FIGHTER.hp, state: 'idle', stateT: 0,
      attack: null, blocking: false, specialCooldown: 0, wins: 0,
      walkPhase: 0, onGround: true, flash: 0, blocked: false,
    };
  }

  function resetRound() {
    const f0 = fighters[0];
    const f1 = fighters[1];
    for (const [f, x, facing] of [[f0, 380, 1], [f1, 838, -1]]) {
      f.x = x; f.y = FIELD.groundY - FIGHTER.height; f.vx = 0; f.vy = 0; f.facing = facing;
      f.hp = FIGHTER.hp; f.chipHp = FIGHTER.hp; f.state = 'idle'; f.stateT = 0;
      f.attack = null; f.blocking = false; f.specialCooldown = 0; f.flash = 0; f.onGround = true;
    }
    for (const p of projectiles) p.active = false;
    particles.length = 0;
    texts.length = 0;
    state.timer = ROUND.time;
    state.phase = 'intro';
    state.phaseT = 0;
    state.roundWinner = -1;
    state.draw = false;
    state.slowmo = 1;
    state.koFlash = 0;
  }

  function reset() {
    fighters[0].wins = 0;
    fighters[1].wins = 0;
    state.round = 1;
    state.winner = -1;
    resetRound();
  }

  function spawnParticles(x, y, count, color, speed, life, shape, grav) {
    for (let i = 0; i < count; i += 1) {
      if (particles.length >= MAX_PARTICLES) return;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      particles.push({
        x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - speed * 0.25,
        life: life * (0.6 + random() * 0.7), max: life,
        size: 2 + random() * 3, color, grav: grav ?? 500, shape: shape ?? 'dot',
      });
    }
  }

  function spawnSparks(x, y, blocked) {
    spawnParticles(x, y, blocked ? 7 : 12, blocked ? '#7fe7ff' : '#ffd23e', blocked ? 220 : 380, 0.4, 'spark', 300);
    spawnParticles(x, y, 4, '#ffffff', 260, 0.25, 'spark', 300);
  }

  function spawnDust(x, y) {
    spawnParticles(x, y, 5, '#8a7ba8', 70, 0.5, 'dot', -60);
  }

  function addText(x, y, text, color) {
    if (texts.length > 12) texts.shift();
    texts.push({ x, y, text, life: 0.8, max: 0.8, color });
  }

  function facingAttacker(def, att) {
    return (att.x + FIGHTER.width / 2 > def.x + FIGHTER.width / 2) === (def.facing === 1);
  }

  function resolveHit(att, def, kind) {
    const move = moveData(kind, att.index);
    const span = HIT_SPAN[kind];
    const hitX = att.facing === 1 ? att.x + FIGHTER.width : att.x;
    const hitY = att.y + (span.top + span.bottom) / 2;
    const blocked = def.state === 'block' && def.onGround && facingAttacker(def, att);
    def.attack = null;
    if (blocked) {
      def.hp = Math.max(0, def.hp - 1);
      def.state = 'hit';
      def.stateT = 0;
      def.hitstun = move.blockstun;
      def.blocked = true;
      def.vx = att.facing * 60;
      spawnSparks(hitX, hitY, true);
      addText(def.x + FIGHTER.width / 2, def.y + 20, 'BLOCK', '#7fe7ff');
      if (def.hp <= 0) return finishRound(att.index, def);
      return EVENT_BLOCK;
    }
    def.hp = Math.max(0, def.hp - move.damage);
    def.state = 'hit';
    def.stateT = 0;
    def.hitstun = move.hitstun;
    def.blocked = false;
    def.flash = 7;
    def.vx = att.facing * move.knockback;
    state.hitStop = move.hitstop;
    state.shake = Math.max(state.shake, move.shake);
    spawnSparks(hitX, hitY, false);
    addText(def.x + FIGHTER.width / 2, def.y + 20, String(move.damage), '#ffd23e');
    if (def.hp <= 0) return EVENT_HIT | finishRound(att.index, def);
    return EVENT_HIT;
  }

  /** A round ends: record the winner, play the KO, move to the round-end phase. */
  function finishRound(winnerIndex, loser) {
    state.roundWinner = winnerIndex;
    state.draw = false;
    fighters[winnerIndex].wins += 1;
    loser.state = 'ko';
    loser.stateT = 0;
    loser.vx = 0;
    state.phase = 'roundEnd';
    state.phaseT = 0;
    state.slowmo = 0.35;
    state.koFlash = 12;
    state.shake = 14;
    spawnParticles(loser.x + FIGHTER.width / 2, loser.y + 78, 26, '#ff7a1a', 420, 0.8, 'spark', 420);
    spawnParticles(loser.x + FIGHTER.width / 2, loser.y + 78, 14, '#ffd23e', 300, 0.6, 'dot', 300);
    return EVENT_KO;
  }

  function finishRoundTimeout() {
    const [a, b] = fighters;
    state.phase = 'roundEnd';
    state.phaseT = 0;
    if (a.hp === b.hp) {
      state.draw = true;
      state.roundWinner = -1;
      return EVENT_ROUND;
    }
    const winner = a.hp > b.hp ? 0 : 1;
    state.roundWinner = winner;
    state.draw = false;
    fighters[winner].wins += 1;
    fighters[winner].state = 'win';
    fighters[winner].stateT = 0;
    fighters[1 - winner].state = 'idle';
    return EVENT_ROUND;
  }

  function startAttack(f, kind) {
    const move = moveData(kind, f.index);
    if (kind === 'special' && f.specialCooldown > 0) return false;
    f.attack = { kind, t: 0, hitDone: false };
    f.state = 'attack';
    f.stateT = 0;
    if (kind === 'special') f.specialCooldown = move.cooldownFrames;
    return true;
  }

  function activeWindow(f) {
    if (!f.attack) return false;
    const move = moveData(f.attack.kind, f.index);
    return f.attack.t >= move.startup && f.attack.t < move.startup + move.active;
  }

  function attackHitbox(f) {
    const move = moveData(f.attack.kind, f.index);
    const span = HIT_SPAN[f.attack.kind];
    const x = f.facing === 1 ? f.x + FIGHTER.width - 6 : f.x + 6 - move.range;
    return { x, y: f.y + span.top, width: move.range, height: span.bottom - span.top };
  }

  function hurtbox(f) {
    return { x: f.x, y: f.y, width: FIGHTER.width, height: FIGHTER.height };
  }

  function updateFighter(f, other, input) {
    f.stateT += 1;
    if (f.flash > 0) f.flash -= 1;
    if (f.specialCooldown > 0) f.specialCooldown -= 1;
    if (f.chipHp > f.hp) f.chipHp = Math.max(f.hp, f.chipHp - 22 * STEP);

    // Face the opponent whenever standing free on the ground.
    if (f.onGround && (f.state === 'idle' || f.state === 'walk')) {
      f.facing = other.x > f.x ? 1 : -1;
    }

    if (f.state === 'ko' || f.state === 'win') {
      // A knocked-out fighter slides a little, then stays down.
      f.x += f.vx * STEP;
      f.vx -= f.vx * 6 * STEP;
      return;
    }

    if (f.state === 'hit') {
      f.x += f.vx * STEP;
      f.vx -= f.vx * 8 * STEP;
      if (f.stateT >= (f.hitstun ?? 10)) {
        f.state = 'idle';
        f.stateT = 0;
        f.vx = 0;
      }
      applyPhysics(f);
      return;
    }

    if (f.state === 'attack') {
      const move = moveData(f.attack.kind, f.index);
      f.attack.t += 1;
      // A small forward lunge while the move starts up.
      if (f.attack.t <= move.startup) f.x += f.facing * 46 * STEP;
      if (f.attack.kind === 'special' && f.attack.t === move.startup && !f.attack.hitDone) {
        f.attack.hitDone = true;
        const p = projectiles.find((pr) => !pr.active);
        if (p) {
          p.active = true;
          p.owner = f.index;
          p.x = f.facing === 1 ? f.x + FIGHTER.width : f.x - 30;
          p.y = f.y + 100;
          p.vx = f.facing * move.projectileSpeed;
        }
      }
      if (f.attack.t >= move.startup + move.active + move.recover) {
        f.attack = null;
        f.state = 'idle';
        f.stateT = 0;
      }
      applyPhysics(f);
      return;
    }

    // Free states: idle, walk, jump, block.
    if (!f.onGround) {
      f.state = 'jump';
      if (input.left || input.right) {
        f.x += ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * FIGHTER.walkSpeed * 0.8 * STEP;
      }
      applyPhysics(f);
      return;
    }
    if (input.block) {
      if (f.state !== 'block') { f.state = 'block'; f.stateT = 0; }
      f.blocking = true;
      applyPhysics(f);
      return;
    }
    f.blocking = false;
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir !== 0) {
      if (f.state !== 'walk') { f.state = 'walk'; f.stateT = 0; }
      f.x += dir * FIGHTERS[f.index].walkSpeed * STEP;
      f.walkPhase += STEP * 11;
    } else if (f.state !== 'idle') {
      f.state = 'idle';
      f.stateT = 0;
    }
    if (input.jump) {
      f.vy = JUMP_VELOCITY;
      f.onGround = false;
      f.state = 'jump';
      f.stateT = 0;
      spawnDust(f.x + FIGHTER.width / 2, FIELD.groundY);
      return EVENT_JUMP;
    }
    if (input.jab) startAttack(f, 'jab');
    else if (input.heavy) startAttack(f, 'heavy');
    else if (input.kick) startAttack(f, 'kick');
    else if (input.special) {
      if (startAttack(f, 'special')) return EVENT_SPECIAL;
    }
    applyPhysics(f);
    return 0;
  }

  function applyPhysics(f) {
    if (!f.onGround) {
      f.vy += GRAVITY * STEP;
      f.y += f.vy * STEP;
      if (f.y >= FIELD.groundY - FIGHTER.height) {
        f.y = FIELD.groundY - FIGHTER.height;
        f.vy = 0;
        f.onGround = true;
        if (f.state === 'jump') { f.state = 'idle'; f.stateT = 0; }
        spawnDust(f.x + FIGHTER.width / 2, FIELD.groundY);
      }
    }
    f.x = Math.min(FIELD.width - 34 - FIGHTER.width, Math.max(34, f.x));
  }

  function separateFighters() {
    const [a, b] = fighters;
    if (!a.onGround || !b.onGround) return;
    const overlap = (a.x + FIGHTER.width) - b.x;
    if (a.x < b.x && overlap > 0) {
      const push = overlap / 2;
      a.x = Math.max(34, a.x - push);
      b.x = Math.min(FIELD.width - 34 - FIGHTER.width, b.x + push);
    } else if (b.x < a.x) {
      const overlapB = (b.x + FIGHTER.width) - a.x;
      if (overlapB > 0) {
        const push = overlapB / 2;
        b.x = Math.max(34, b.x - push);
        a.x = Math.min(FIELD.width - 34 - FIGHTER.width, a.x + push);
      }
    }
  }

  function updateProjectiles() {
    for (const p of projectiles) {
      if (!p.active) continue;
      p.x += p.vx * STEP;
      if (random() < 0.5 && particles.length < MAX_PARTICLES) {
        particles.push({ x: p.x, y: p.y + (random() - 0.5) * 20, vx: -p.vx * 0.05, vy: -20, life: 0.3, max: 0.3, size: 2.5, color: FIGHTERS[p.owner].specialColor, grav: 0, shape: 'dot' });
      }
      const def = fighters[1 - p.owner];
      if (def.state !== 'ko' && overlaps({ x: p.x - 15, y: p.y - 15, width: 30, height: 30 }, hurtbox(def))) {
        p.active = false;
        const att = fighters[p.owner];
        const ev = resolveHit(att, def, 'special');
        // resolveHit already returns the event flags; keep them.
        state.pendingEvents = (state.pendingEvents ?? 0) | ev;
        continue;
      }
      if (p.x < -40 || p.x > FIELD.width + 40) {
        p.active = false;
        spawnParticles(p.x, p.y, 5, FIGHTERS[p.owner].specialColor, 120, 0.35, 'dot', 0);
      }
    }
  }

  function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const pt = particles[i];
      pt.life -= STEP;
      if (pt.life <= 0) { particles.splice(i, 1); continue; }
      pt.x += pt.vx * STEP;
      pt.y += pt.vy * STEP;
      pt.vy += pt.grav * STEP;
    }
    for (let i = texts.length - 1; i >= 0; i -= 1) {
      const t = texts[i];
      t.life -= STEP;
      t.y -= 42 * STEP;
      if (t.life <= 0) texts.splice(i, 1);
    }
  }

  function ambientEmbers() {
    state.emberTimer -= STEP;
    if (state.emberTimer > 0) return;
    state.emberTimer = 0.4;
    if (particles.length < MAX_PARTICLES - 8) {
      particles.push({
        x: 60 + random() * (FIELD.width - 120), y: FIELD.groundY + 6,
        vx: (random() - 0.5) * 14, vy: -(26 + random() * 42),
        life: 3 + random() * 2, max: 5, size: 1.5 + random() * 2,
        color: random() < 0.5 ? '#ffb020' : '#ff7a1a', grav: -8, shape: 'ember',
      });
    }
  }

  /**
   * The title screen's backdrop: embers drift and the fighters idle, but no round
   * ever starts. Used while the game waits on the title screen and for the
   * start screenshot.
   */
  function demoStep() {
    state.time += 1;
    for (const f of fighters) f.walkPhase += STEP * 2;
    ambientEmbers();
    updateParticles();
  }

  /**
   * One fixed step. `inputs` is [{ left, right, jump, block, jab, heavy, kick,
   * special }, ...] per player, with attacks as one-frame edges. Returns event flags.
   */
  function step(dt, inputs) {
    let events = 0;
    state.time += 1;
    state.pendingEvents = 0;
    if (state.hitStop > 0) {
      state.hitStop -= 1;
      return 0;
    }
    if (state.koFlash > 0) state.koFlash -= 1;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - 26 * dt);

    if (state.phase === 'intro') {
      state.phaseT += 1;
      ambientEmbers();
      updateParticles();
      if (state.phaseT >= INTRO_FRAMES) {
        state.phase = 'fight';
        state.phaseT = 0;
        events |= EVENT_ROUND;
      }
      return events;
    }

    if (state.phase === 'roundEnd') {
      state.phaseT += 1;
      // The loser keeps falling / lying; the winner strikes a pose.
      const loser = state.roundWinner === -1 ? null : fighters[1 - state.roundWinner];
      if (loser && loser.state === 'ko') {
        loser.stateT += 1;
        if (loser.flash > 0) loser.flash -= 1;
        loser.x += loser.vx * STEP;
        loser.vx -= loser.vx * 6 * STEP;
        if (!loser.onGround) applyPhysics(loser);
      }
      const winner = state.roundWinner === -1 ? null : fighters[state.roundWinner];
      if (winner && state.phaseT > 40 && winner.state !== 'win') { winner.state = 'win'; winner.stateT = 0; }
      if (state.slowmo < 1) state.slowmo = Math.min(1, state.slowmo + dt * 1.2);
      updateParticles();
      ambientEmbers();
      if (state.phaseT >= ROUND_END_FRAMES) {
        if (!state.draw && fighters[state.roundWinner].wins >= ROUND.winsToTakeMatch) {
          state.phase = 'matchEnd';
          state.phaseT = 0;
          state.winner = state.roundWinner;
          events |= EVENT_MATCH;
        } else {
          if (!state.draw) state.round += 1;
          resetRound();
        }
      }
      return events;
    }

    if (state.phase === 'matchEnd') {
      state.phaseT += 1;
      const winner = fighters[state.winner];
      if (winner.state !== 'win') { winner.state = 'win'; winner.stateT = 0; }
      if (state.phaseT % 20 === 0) {
        spawnParticles(winner.x + FIGHTER.width / 2, winner.y + 40, 8, '#ffd23e', 260, 0.9, 'spark', 380);
      }
      updateParticles();
      ambientEmbers();
      return events;
    }

    // phase === 'fight'
    const scaledDt = dt * state.slowmo;
    state.timer -= scaledDt;
    if (state.timer <= 0) {
      state.timer = 0;
      events |= finishRoundTimeout();
      updateParticles();
      return events;
    }

    for (let i = 0; i < 2; i += 1) {
      const ev = updateFighter(fighters[i], fighters[1 - i], inputs[i]);
      if (ev) events |= ev;
    }
    separateFighters();

    // Resolve attack hits (each attack lands once).
    for (let i = 0; i < 2; i += 1) {
      const att = fighters[i];
      const def = fighters[1 - i];
      if (att.state === 'attack' && att.attack && !att.attack.hitDone && activeWindow(att)) {
        if (def.state !== 'ko' && overlaps(attackHitbox(att), hurtbox(def))) {
          att.attack.hitDone = true;
          events |= resolveHit(att, def, att.attack.kind);
        }
      }
    }
    events |= state.pendingEvents ?? 0;
    updateProjectiles();
    updateParticles();
    ambientEmbers();
    return events;
  }

  reset();
  return { state, reset, resetRound, demoStep, step };
}
