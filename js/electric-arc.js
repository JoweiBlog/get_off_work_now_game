import { WIDTH } from './office.js';

export const electricWeapon = { name: '电弧枪', mode: 'electric', accent: '#9de8ff' };

// Main lines, branches per main line, extra branch depth, and fan half-angle.
// The fan grows every three levels so the early weapon already covers the lane.
const stages = [
  [2, 0, 0, 0.30], [2, 1, 0, 0.36], [2, 1, 0, 0.42], [3, 1, 0, 0.46],
  [3, 1, 1, 0.50], [3, 2, 1, 0.54], [4, 2, 1, 0.57], [4, 2, 1, 0.60],
  [4, 2, 2, 0.63], [5, 3, 2, 0.66],
];
const speed = 900;
const packetLength = 42;
const overshoot = 22;
const shockHold = 0.18;
const shockFade = 0.12;
const latchReach = [8, 5];

const stageFor = level => stages[Math.min(stages.length - 1, Math.max(0, Math.floor((level - 1) / 3)))];
const visualTier = level => Math.min(9, Math.floor(level / 10));

function blockedSegment(game, start, end) {
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  const steps = Math.max(1, Math.ceil(length / 1.5));
  for (let step = 1; step <= steps; step++) {
    const fraction = step / steps;
    const x = start.x + (end.x - start.x) * fraction;
    const y = start.y + (end.y - start.y) * fraction;
    if (x < 0 || x > WIDTH || y < 0) continue;
    const wall = game.wallAt(x, y);
    if (wall) return { x, y, wall };
  }
  return null;
}

function gapToSegment(point, start, end) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSq = dx * dx + dy * dy || 1;
  const fraction = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSq));
  return Math.hypot(point.x - (start.x + dx * fraction), point.y - (start.y + dy * fraction));
}

// Let a nearby live target bend the arc into itself instead of letting a thin line slip past.
function latchTarget(game, shot, from, planned, depth) {
  if (shot.owner) return null;
  const radius = latchReach[Math.min(depth, 1)];
  const aheadX = planned.x - from.x;
  const aheadY = planned.y - from.y;
  const left = Math.min(from.x, planned.x) - radius;
  const right = Math.max(from.x, planned.x) + radius;
  const top = Math.min(from.y, planned.y) - radius;
  const bottom = Math.max(from.y, planned.y) + radius;
  let target = null;
  let best = radius;
  for (const enemy of game.enemies) {
    if (!enemy.active || !enemy.hp || shot.hits.has(enemy)) continue;
    if (enemy.x < left || enemy.x > right || enemy.y < top || enemy.y > bottom) continue;
    if (enemy.y < shot.top || enemy.y > shot.bottom) continue;
    if ((enemy.x - from.x) * aheadX + (enemy.y - from.y) * aheadY <= 0) continue;
    const gap = gapToSegment(enemy, from, planned);
    if (gap < best) {
      best = gap;
      target = enemy;
    }
  }
  return target && { x: target.x, y: target.y };
}

function traceLine(game, shot, origin, angle, begins, depth) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const toVertical = dy < -1e-6 ? (shot.top - origin.y) / dy
    : dy > 1e-6 ? (shot.bottom - origin.y) / dy : Infinity;
  const toSide = dx > 1e-6 ? (WIDTH - origin.x) / dx : dx < -1e-6 ? -origin.x / dx : Infinity;
  const visibleReach = Math.max(0, Math.min(toVertical, toSide));
  const reach = visibleReach + overshoot;
  const line = { segments: [], depth, reach: 0 };
  const steps = Math.max(2, Math.ceil(reach / (depth ? 5 : 7)));
  let point = origin;
  let distance = begins;
  for (let step = 1; step <= steps; step++) {
    const fraction = step / steps;
    const forward = reach * fraction;
    const envelope = Math.min(1, fraction * 4, (reach - forward) / overshoot);
    const kink = (Math.random() - 0.5) * (depth ? 7 : shot.tier ? 11 : 8) * envelope;
    const planned = {
      x: origin.x + dx * forward - dy * kink,
      y: origin.y + dy * forward + dx * kink,
    };
    const latch = depth < 2 ? latchTarget(game, shot, point, planned, depth) : null;
    const contact = blockedSegment(game, point, latch ?? planned);
    const end = contact || latch || planned;
    const length = Math.hypot(end.x - point.x, end.y - point.y);
    line.segments.push({ from: point, to: end, start: distance, length, angle, wall: contact?.wall });
    distance += length;
    point = end;
    if (contact || latch) break;
  }
  line.reach = distance - begins;
  shot.lines.push(line);
  shot.end = Math.max(shot.end, (distance + packetLength) / speed);
  return line;
}

function branchAt(game, shot, line, fraction, angle) {
  const step = Math.floor(line.reach * fraction / (line.depth ? 5 : 7));
  const segment = line.segments[step];
  if (!segment || segment.wall || segment.to.x <= 0 || segment.to.x >= WIDTH ||
      segment.to.y <= shot.top || segment.to.y >= shot.bottom) return null;
  return traceLine(game, shot, segment.to, angle, segment.start + segment.length, line.depth + 1);
}

export function fireElectric(game, level) {
  game.cooldown = Math.max(0.38, 0.62 - level * 0.0045);
  addShot(game, level, { x: game.player.x, y: game.player.y - 5 }, -Math.PI / 2);
}

export function fireBossElectric(game, owner, angle, angry) {
  const width = owner.weak ? WIDTH / 4 : WIDTH / 3;
  const left = Math.max(0, Math.min(WIDTH - width, game.player.x - width / 2));
  const top = owner.y + 8;
  const bottom = game.camera + game.height;
  const band = { left, right: left + width, top, bottom };
  const shot = { age: -0.92, end: 0, tier: angry ? 8 : 5, owner, band, playerHit: false, lines: [] };
  const count = owner.weak ? 3 : angry ? 7 : 5;
  const reach = bottom + overshoot - top;
  const steps = Math.max(2, Math.ceil(reach / 7));
  for (let index = 0; index < count; index++) {
    const phase = index / count * Math.PI * 2;
    const bias = Math.cos(angle) * 0.09;
    const center = left + width * 0.5;
    const pointAt = progress => ({
      x: center + width * (bias + Math.sin(phase + progress * (index % 2 ? -9 : 10)) * 0.32 +
        Math.sin(progress * 35 + phase * 3) * 0.047),
      y: top + reach * progress,
    });
    const line = { depth: index % 2, segments: [] };
    let point = pointAt(0);
    let distance = index * 13;
    for (let step = 1; step <= steps; step++) {
      const planned = pointAt(step / steps);
      const contact = blockedSegment(game, point, planned);
      const end = contact ?? planned;
      const length = Math.hypot(end.x - point.x, end.y - point.y);
      line.segments.push({ from: point, to: end, start: distance, length });
      distance += length;
      point = end;
      if (contact) break;
    }
    shot.lines.push(line);
    shot.end = Math.max(shot.end, (distance + packetLength) / speed);
  }
  game.electricShots.push(shot);
}

function addShot(game, level, origin, direction) {
  const tier = visualTier(level);
  const [mainCount, branchCount, branchDepth, fan] = stageFor(level);
  const shot = { age: 0, end: 0, top: game.camera, bottom: game.camera + game.height,
    tier, damage: 17 + level * 4, hits: new Set(), lines: [] };
  const step = mainCount > 1 ? fan * 2 / (mainCount - 1) : 0;
  for (let index = 0; index < mainCount; index++) {
    const angle = direction + (index - (mainCount - 1) / 2) * step;
    const main = traceLine(game, shot, origin, angle, index * 10, 0);
    for (let branch = 0; branch < branchCount; branch++) {
      const side = (index + branch) % 2 ? -1 : 1;
      const branchAngle = angle + side * (0.33 + branch * 0.10);
      const line = branchAt(game, shot, main, 0.28 + branch * 0.19, branchAngle);
      if (line && branchDepth === 2) {
        branchAt(game, shot, line, 0.28, branchAngle + side * 0.35);
      }
    }
  }
  game.electricShots.push(shot);
}

function segmentPoint(segment, distance) {
  const fraction = Math.max(0, Math.min(1, distance / segment.length));
  return {
    x: segment.from.x + (segment.to.x - segment.from.x) * fraction,
    y: segment.from.y + (segment.to.y - segment.from.y) * fraction,
  };
}

function hitsSegment(target, start, end) {
  const radius = target.boss ? 10 : target.kind === 2 ? 7 : 5;
  const rx = target.hitHalfWidth ?? radius;
  const ry = target.hitHalfHeight ?? radius;
  const dx = (end.x - start.x) / rx;
  const dy = (end.y - start.y) / ry;
  const x = (target.x - start.x) / rx;
  const y = (target.y - start.y) / ry;
  const fraction = Math.max(0, Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - dx * fraction, y - dy * fraction) <= 1;
}

export function updateElectric(game, dt) {
  if (!(dt > 0)) return;
  for (const enemy of game.enemies) {
    if (!enemy.shock) continue;
    enemy.shock.remaining = Math.max(0, enemy.shock.remaining - dt);
    if (enemy.hp && !enemy.shock.remaining) delete enemy.shock;
  }
  for (const shot of game.electricShots) {
    if (shot.owner && !shot.owner.hp) continue;
    // Sweep the moving packet between frames, without rechecking the emptied trail.
    const previousTail = shot.age * speed - packetLength;
    shot.age += dt;
    const front = shot.age * speed;
    if (front <= 0) continue;
    const contacts = new Map();
    for (const line of shot.lines) {
      const damage = shot.owner ? 0 : Math.round(shot.damage * (1 - line.depth * 0.22));
      for (const segment of line.segments) {
        const end = segment.start + segment.length;
        if (segment.start >= front || end <= previousTail || !segment.length) continue;
        const startPoint = segmentPoint(segment, previousTail - segment.start);
        const endPoint = segmentPoint(segment, front - segment.start);
        if (shot.owner) {
          if (!shot.playerHit && game.player.x >= shot.band.left && game.player.x <= shot.band.right &&
              hitsSegment(game.player, startPoint, endPoint) &&
              game.clearLine(startPoint, game.player) && game.hitPlayer()) shot.playerHit = true;
          continue;
        }
        const record = (target, wall) => {
          if (!target.hp || shot.hits.has(target) || (contacts.get(target)?.damage ?? 0) >= damage) return;
          contacts.set(target, { ...segment, wall, damage });
        };
        if (segment.wall && end <= front) record(segment.wall, true);
        for (const enemy of game.enemies) {
          if (enemy.active && enemy.hp && !shot.hits.has(enemy) && hitsSegment(enemy, startPoint, endPoint) &&
              game.clearLine(startPoint, enemy)) record(enemy, false);
        }
      }
    }
    for (const [target, { wall, damage, angle, to }] of contacts) {
      shot.hits.add(target);
      if (wall) game.hitWall(target, damage, to.x, to.y, angle);
      else game.hitEnemy(target, damage, angle, 0, 0.10, null, true);
    }
  }
  game.electricShots = game.electricShots.filter(shot => shot.age < shot.end && (!shot.owner || shot.owner.hp > 0));
}

export function markShock(enemy) {
  const duration = enemy.hp ? 0.10 : shockHold + shockFade;
  enemy.shock = { duration, remaining: duration };
}

export function shockOpacity(enemy) {
  return enemy.hp ? 1 : Math.min(1, enemy.shock.remaining / shockFade);
}

export function drawShock(c, enemy, time) {
  const { duration, remaining } = enemy.shock;
  const amplitude = remaining / duration;
  c.strokeStyle = `rgba(169,232,255,${amplitude})`;
  c.lineWidth = 0.8;
  for (let arc = 0; arc < 3; arc++) {
    c.beginPath();
    for (let point = 0; point < 5; point++) {
      const x = enemy.x + (point - 2) * 3;
      const y = enemy.y - 8 + arc * 5 + Math.sin(time * 160 + arc * 4 + point * 3) * 2.8;
      if (point === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  }
}

export function drawElectric(c, shots, warningPulse) {
  c.save();
  for (const shot of shots) {
    if (shot.age < 0) {
      const { left, right, top, bottom } = shot.band;
      const pulse = warningPulse(-shot.age);
      c.fillStyle = `rgba(151,102,248,${0.09 + pulse * 0.27})`;
      c.fillRect(left, top, right - left, bottom - top);
      c.fillStyle = `rgba(221,185,255,${pulse})`;
      for (let y = top; y < bottom; y += 10) {
        c.fillRect(left, y, 1, 6);
        c.fillRect(right - 1, y, 1, 6);
      }
      continue;
    }
    const front = shot.age * speed;
    const tail = front - packetLength;
    for (const line of shot.lines) {
      for (const [index, segment] of line.segments.entries()) {
        const fromDistance = Math.max(segment.start, tail);
        const toDistance = Math.min(segment.start + segment.length, front);
        if (fromDistance >= toDistance) continue;
        const from = segmentPoint(segment, fromDistance - segment.start);
        const point = segmentPoint(segment, toDistance - segment.start);
        const behind = front - (fromDistance + toDistance) * 0.5;
        const opacity = Math.max(0, 1 - behind / packetLength) ** 0.7;
        const traveling = Math.cos(behind * 0.46 + line.depth * 0.7);
        c.beginPath();
        c.moveTo(from.x, from.y);
        c.lineTo(point.x, point.y);
        c.strokeStyle = `rgba(75,128,255,${opacity * 0.40})`;
        c.lineWidth = 3.6 - line.depth * 0.65;
        c.stroke();
        c.strokeStyle = `rgba(210,249,255,${opacity * (0.77 + traveling * 0.23)})`;
        c.lineWidth = 1.15 - line.depth * 0.24;
        c.stroke();
        if ((shot.tier >= 7 || index % 3 === 0 || behind < 8) && traveling > 0.28) {
          const side = index % 2 ? 1 : -1;
          c.beginPath();
          c.moveTo(point.x, point.y);
          c.lineTo(point.x + side * 2, point.y - 2);
          c.lineTo(point.x + side * (4 + shot.tier * 0.45), point.y + traveling * 3);
          c.strokeStyle = `rgba(146,190,255,${opacity * 0.65})`;
          c.lineWidth = 0.55;
          c.stroke();
        }
      }
    }
  }
  c.restore();
}
