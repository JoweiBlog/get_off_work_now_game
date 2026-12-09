import { WIDTH } from './office.js';

export const cryoWeapon = { name: '冷雾枪', mode: 'cryo', accent: '#bfefff' };

const TICK = 0.45;
const FRONT_SPEED = 480;
const SLOW = 0.55;

const mistWidth = level => 26 + Math.min(10, level * 0.1);
const mistLife = level => Math.min(1.6, 1 + level * 0.012);
const cooldown = level => Math.max(0.62, 1.05 - level * 0.005);
const tickDamage = level => 6 + level * 2;
const freezeTime = level => Math.min(1.2, 0.7 + level * 0.0125);
const freezePower = level => (level >= 70 ? 1.8 : level >= 30 ? 1.6 : 1.5);
const fieldLimit = level => (level >= 40 ? 3 : 2);

export function fireCryo(game, level) {
  game.cooldown = cooldown(level);
  const field = {
    x: game.player.x, width: mistWidth(level), level,
    bottom: game.player.y - 5, ceiling: game.camera, top: game.camera, front: game.player.y - 5,
    life: mistLife(level), maxLife: mistLife(level), clock: 0, stop: null, touched: new Set(),
  };
  const stop = mistStop(game, field);
  field.top = Math.max(field.ceiling, stop.y);
  game.cryoMists.push(field);
  const active = game.cryoMists.filter(candidate => !candidate.fading);
  if (active.length > fieldLimit(level)) {
    const oldest = active[0];
    oldest.fading = true;
    oldest.life = Math.min(oldest.life, 0.2);
  }
}

// Find the first prop that stops the mist on its way to the top of the screen.
// A prop the muzzle already sits inside is ignored so a chair at the feet cannot kill the shot.
function mistStop(game, field) {
  const half = field.width / 2;
  const lanes = [Math.max(1, field.x - half + 1), field.x, Math.min(WIDTH - 1, field.x + half - 1)];
  const muzzleWall = wall => wall && field.bottom > wall.y - 1 && field.bottom < wall.y + wall.h + 1 &&
    field.x > wall.x - 1 && field.x < wall.x + wall.w + 1;
  for (let y = field.bottom - 2; y > field.ceiling; y -= 4) {
    for (const x of lanes) {
      const wall = game.wallAt(x, y);
      if (wall && !muzzleWall(wall)) return { y: Math.min(field.bottom, wall.y + wall.h), wall };
    }
  }
  return { y: field.ceiling, wall: null };
}

function covers(field, enemy) {
  return !field.fading && enemy.y >= field.front && enemy.y <= field.bottom &&
    Math.abs(enemy.x - field.x) <= field.width / 2 + (enemy.boss ? 6 : 4);
}

function freezeEnemy(enemy, level) {
  const duration = freezeTime(level) * (enemy.boss ? 0.4 : 1);
  enemy.frozen = duration;
  enemy.freezeImmune = 2;
  enemy.freezeBonus = freezePower(level);
  if (!enemy.boss) enemy.stun = Math.max(enemy.stun, duration);
}

// One field tick covers every live target in any mist, so overlapping fields never stack damage.
function frostTick(game) {
  for (const field of game.cryoMists) {
    if (field.fading) continue;
    const stop = mistStop(game, field);
    field.top = Math.max(field.ceiling, stop.y);
    field.stop = stop;
  }
  for (const enemy of game.enemies) {
    if (!enemy.active || !enemy.hp) continue;
    const field = game.cryoMists.find(candidate => covers(candidate, enemy));
    if (!field) continue;
    game.hitEnemy(enemy, tickDamage(field.level), -Math.PI / 2, 0, 0.04, null, false);
    enemy.chill = 0.6;
  }
  const damaged = new Set();
  for (const field of game.cryoMists) {
    const stop = field.stop;
    if (field.fading || !stop || !stop.wall || field.front > stop.y + 1 || damaged.has(stop.wall)) continue;
    damaged.add(stop.wall);
    const damage = Math.round(tickDamage(field.level) * (stop.wall.ice ? 3 : 0.7));
    game.hitWall(stop.wall, damage, field.x, stop.y, -Math.PI / 2, 'cryo');
  }
  for (const [target, scorch] of game.scorches) {
    const x = scorch.wall ? scorch.x : target.x;
    const y = scorch.wall ? scorch.y : target.y;
    if (game.cryoMists.some(field => !field.fading && Math.abs(x - field.x) <= field.width / 2 &&
        y >= field.front && y <= field.bottom)) game.scorches.delete(target);
  }
}

// The leading edge freezes the first time it reaches a target, before the damage ticks land.
function frostTouch(game) {
  for (const field of game.cryoMists) {
    if (field.fading) continue;
    for (const enemy of game.enemies) {
      if (!enemy.active || !enemy.hp || field.touched.has(enemy)) continue;
      if (!covers(field, enemy)) continue;
      field.touched.add(enemy);
      enemy.chill = 0.6;
      if (enemy.freezeImmune > 0 || enemy.frozen > 0) continue;
      freezeEnemy(enemy, field.level);
    }
  }
}

export function updateCryo(game, dt) {
  if (!(dt > 0)) return;
  for (const enemy of game.enemies) {
    if (enemy.frozen > 0) {
      enemy.frozen = Math.max(0, enemy.frozen - dt);
      if (!enemy.frozen) enemy.freezeBonus = 0;
    }
    if (enemy.freezeImmune > 0) enemy.freezeImmune = Math.max(0, enemy.freezeImmune - dt);
    if (enemy.chill > 0) enemy.chill = Math.max(0, enemy.chill - dt);
  }
  for (const field of game.cryoMists) {
    field.life -= dt;
    field.clock += dt;
    field.front = Math.max(field.top, field.front - FRONT_SPEED * dt);
  }
  game.cryoMists = game.cryoMists.filter(field => field.life > 0);
  if (!game.cryoMists.length) {
    game.cryoTick = 0;
    return;
  }
  frostTouch(game);
  game.cryoTick = (game.cryoTick || 0) - dt;
  if (game.cryoTick > 0) return;
  game.cryoTick += TICK;
  frostTick(game);
}

export function slowMultiplier(enemy) {
  return enemy.chill > 0 ? SLOW : 1;
}

export function drawCryo(c, mists) {
  if (!mists || !mists.length) return;
  c.save();
  for (const field of mists) {
    const front = field.front;
    const bottom = field.bottom;
    const height = bottom - front;
    if (height < 2) continue;
    const fade = Math.min(1, (field.maxLife - field.life) / 0.08) * Math.min(1, field.life / 0.3);
    const half = field.width / 2;
    const left = field.x - half;
    const glow = c.createLinearGradient(0, front, 0, bottom);
    glow.addColorStop(0, `rgba(219,249,255,${0.30 * fade})`);
    glow.addColorStop(0.4, `rgba(172,229,255,${0.20 * fade})`);
    glow.addColorStop(1, `rgba(136,203,255,${0.07 * fade})`);
    c.fillStyle = glow;
    c.fillRect(left, front, field.width, height);

    for (let i = 0; i < 5; i++) {
      const drift = Math.sin(field.clock * 5 + i * 2.1) * (half * 0.35);
      const rise = (field.clock * 46 + i * 37) % Math.max(1, height);
      const y = bottom - rise;
      c.fillStyle = `rgba(240,253,255,${0.10 * fade})`;
      c.fillRect(field.x + drift - 2, y, 4, 2);
    }

    c.fillStyle = `rgba(233,253,255,${0.55 * fade})`;
    c.fillRect(left, front, field.width, 2);
    for (let y = front + 8; y < bottom - 4; y += 17) {
      const side = Math.floor((y - front) / 17) % 2 ? 1 : -1;
      const x = field.x + side * (half - 1);
      c.fillStyle = `rgba(214,246,255,${0.42 * fade})`;
      c.fillRect(x, y, 1, 4);
      c.fillRect(x - 1, y + 2, 3, 1);
    }
  }
  c.restore();
}

export function drawFrozenShell(c, enemy, time) {
  const half = enemy.boss ? Math.max(10, enemy.hitHalfWidth ?? 14) : 7;
  const tall = enemy.boss ? Math.max(16, (enemy.hitHalfHeight ?? 14) * 2.1) : 20;
  const top = enemy.y - tall + 4;
  c.save();
  c.globalAlpha = 0.5 + Math.sin(time * 12 + enemy.x) * 0.06;
  c.fillStyle = '#a9e8ff';
  c.fillRect(enemy.x - half, top, half * 2, tall);
  c.globalAlpha = 0.9;
  c.fillStyle = '#e6fcff';
  c.fillRect(enemy.x - half, top, half * 2, 1);
  c.fillRect(enemy.x - half, top + tall - 1, half * 2, 1);
  for (let i = 0; i < 3; i++) {
    const x = enemy.x - half + 2 + i * (half * 2 - 4) / 2;
    c.fillRect(x, top + 3 + (i % 2) * 5, 1, 4);
  }
  c.restore();
}

export function drawChillTint(c, enemy) {
  const half = enemy.boss ? Math.max(10, enemy.hitHalfWidth ?? 14) : 7;
  const tall = enemy.boss ? Math.max(16, (enemy.hitHalfHeight ?? 14) * 2.1) : 20;
  c.save();
  c.globalAlpha = 0.18;
  c.fillStyle = '#bfeaff';
  c.fillRect(enemy.x - half, enemy.y - tall + 4, half * 2, tall);
  c.restore();
}
