import { WIDTH } from './office.js';

export const flameWeapon = { name: '喷火枪', mode: 'flame', accent: '#ff9b57' };

const tiers = [
  // Reach as a fraction of screen height, half-angle, ignition duration, cooldown.
  [0.16, 29, 0.90, 0.76],
  [0.20, 29, 0.90, 0.76],
  [0.20, 32, 0.90, 0.76],
  [0.24, 32, 1.20, 0.76],
  [0.24, 32, 1.20, 0.76],
  [0.28, 32, 1.20, 0.66],
  [0.28, 35, 1.20, 0.66],
  [0.31, 35, 1.50, 0.66],
  [1 / 3, 36, 1.50, 0.61],
  [1 / 3, 36, 1.50, 0.61],
];
const purpleMix = [0, 0, 0.16, 0.16, 0.37, 0.37, 0.60, 0.60, 0.60, 0.78];
const arcSparks = [0, 0, 0, 0, 0, 0, 0, 9, 15, 21];
const tick = 0.30;
const expansionTime = 0.18;
const fogStart = 0.10;
const fogLife = 0.54;
const fanLife = fogStart + fogLife;
const bossWaveWidth = 24;
const bossSmokeLife = 1.20;

function makeJetParticles(tier) {
  const particles = [];
  for (const [kind, count] of [['smoke', 18], ['flame', 96 + tier * 3], ['ember', 32]]) {
    for (let i = 0; i < count; i++) {
      const side = Math.random() * 2 - 1;
      particles.push({
        kind, side: side * (0.45 + 0.55 * Math.abs(side)),
        delay: i / count * 0.12 + Math.random() * 0.012,
        life: 0.16 + Math.random() * 0.10,
        speed: 4.5 + Math.random() * 7.5,
        size: 0.65 + Math.random() * 0.62,
        spin: Math.random() * Math.PI * 2,
        purple: Math.random() < purpleMix[tier],
      });
    }
  }
  return particles;
}

function makeEdgeClouds() {
  return Array.from({ length: 15 }, (_, i) => {
    const rim = i < 11;
    return {
      rim,
      side: rim ? i / 5 - 1 : i % 2 ? -1 : 1,
      anchor: rim ? 0.83 + Math.random() * 0.13 : 0.40 + Math.floor((i - 11) / 2) * 0.17,
      delay: Math.random() * 0.08,
      spin: Math.random() * Math.PI * 2,
      turn: i % 2 ? 1 : -1,
      scale: 0.75 + Math.random() * 0.55,
    };
  });
}

export function flameStats(level, height) {
  const tier = Math.floor(level / 10);
  const [reach, halfAngle, burnTime, cooldown] = tiers[tier];
  return {
    tier, reach: height * reach, spread: halfAngle * Math.PI / 180, burnTime, cooldown,
    damage: 12 + level * 3,
    burnDamage: 3 + Math.floor(level * 0.63),
    propScale: tier >= 4 ? 1.3 : 0.8,
  };
}

export function fireFlame(game, level) {
  const stats = flameStats(level, game.height);
  game.cooldown = stats.cooldown;
  addFan(game, stats, game.player, -Math.PI / 2);
}

export function fireBossFlame(game, owner, angle, group, rush) {
  const stats = flameStats(owner.weak ? 8 : 30, game.height);
  const reach = Math.min(270, game.height * (owner.weak ? 0.48 : 0.74));
  addFan(game, {
    ...stats, reach, spread: Math.min(Math.PI / (owner.weak ? 15 : 12), Math.asin(43 / Math.max(43, reach))),
    travel: rush ? 0.57 : 0.72,
  }, owner, angle, rush ? 0.80 : 0.88, group);
}

function addFan(game, stats, actor, angle, delay = 0, group = null) {
  game.flameFans.push({
    ...stats, x: actor.x, y: actor.y, angle, age: -delay, owner: group ? actor : null, group,
    hits: new Set(), rays: [],
    particles: group ? [] : makeJetParticles(stats.tier),
    edgeClouds: group ? [] : makeEdgeClouds(),
  });
}

function ignite(game, fan, target, wall, x, y, angle) {
  const previous = game.scorches.get(target);
  const scale = wall ? (target.ice ? 4.5 : fan.propScale) : 1;
  game.scorches.set(target, {
    wall, x, y, angle, remaining: fan.burnTime, nextTick: previous?.nextTick ?? tick,
    damage: Math.max(previous?.damage ?? 0, Math.round(fan.burnDamage * scale)),
    purple: purpleMix[fan.tier],
  });
  const damage = Math.round(fan.damage * scale);
  if (wall) game.hitWall(target, damage, x, y, angle, 'flame');
  else game.hitEnemy(target, damage, angle, 15, 0.06);
}

export function updateFlames(game, dt) {
  if (dt <= 0) return;
  for (const [target, scorch] of game.scorches) {
    scorch.nextTick -= Math.min(dt, scorch.remaining);
    scorch.remaining -= dt;
    const { wall, x, y, angle, damage } = scorch;
    while (scorch.nextTick <= 1e-8 && target.hp > 0) {
      scorch.nextTick += tick;
      if (wall) game.hitWall(target, damage, x, y, angle, 'flame');
      else game.hitEnemy(target, damage, angle, 0, 0);
    }
    if (scorch.remaining <= 1e-8) game.scorches.delete(target);
  }
  for (const fan of game.flameFans) {
    const previousAge = fan.age;
    fan.age += dt;
    if (fan.age <= 0 || (fan.owner && !fan.owner.hp)) continue;
    const travel = fan.travel ?? expansionTime;
    const front = fan.reach * fan.age / travel;
    const previousFront = fan.reach * Math.max(0, previousAge) / travel;
    if (previousFront >= fan.reach + (fan.owner ? bossWaveWidth : 0)) continue;
    const reach = Math.min(fan.reach, front);
    const contacts = new Map();
    const collect = (target, wall, x, y) => {
      if (!(target === game.player ? game.hp : target.hp) || fan.hits.has(target) || contacts.has(target)) return;
      const dx = x - fan.x;
      const dy = y - fan.y;
      const angle = Math.atan2(dy, dx);
      const delta = angle - fan.angle;
      const distance = Math.hypot(dx, dy);
      if (distance > reach || (fan.owner && distance < previousFront - bossWaveWidth) ||
          Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) > fan.spread + 1e-8 ||
          (!fan.owner && !game.clearLine(fan, { x, y }, wall ? target : undefined))) return;
      contacts.set(target, { wall, x, y, angle });
    };
    fan.rays = Array.from({ length: 33 }, (_, i) => {
      const angle = fan.angle + fan.spread * (i / 16 - 1);
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const clip = (distance) => ({ dx, dy, distance });
      for (let distance = 2; distance <= reach; distance += 2) {
        const x = fan.x + dx * distance;
        const y = fan.y + dy * distance;
        if (x < 0 || x > WIDTH || y < 0) return clip(distance - 2);
        const wall = game.wallAt(x, y);
        if (!wall) continue;
        if (fan.owner) {
          if (!wall.flameCover) collect(wall, true, x, y);
          continue;
        }
        collect(wall, true, x, y);
        return clip(distance);
      }
      return clip(reach);
    });
    if (fan.owner) {
      if (!fan.group.hit) collect(game.player, false, game.player.x, game.player.y);
      if (contacts.has(game.player) && game.hitPlayer()) fan.group.hit = true;
      for (const [wall, contact] of contacts) {
        if (!contact.wall) continue;
        fan.hits.add(wall);
        game.hitWall(wall, wall.hp, contact.x, contact.y, contact.angle);
      }
      continue;
    }
    for (const target of game.enemies) {
      if (!target.active) continue;
      collect(target, false, target.x, target.y);
      if (!target.hitHalfWidth || contacts.has(target)) continue;
      for (const fraction of [-1, -0.5, 0, 0.5, 1]) {
        const x = target.x + target.hitHalfWidth * fraction;
        const offset = target.hitHalfHeight * Math.sqrt(1 - fraction * fraction);
        collect(target, false, x, target.y + offset);
        collect(target, false, x, target.y - offset);
      }
    }
    for (const [target, { wall, x, y, angle }] of contacts) {
      fan.hits.add(target);
      ignite(game, fan, target, wall, x, y, angle);
    }
  }
  game.flameFans = game.flameFans.filter(fan =>
    fan.age < (fan.owner ? fan.travel + bossSmokeLife : fanLife) && (!fan.owner || fan.owner.hp > 0));
}

function drawJet(c, fan) {
  if (!fan.rays.length) return;
  for (const particle of fan.particles) {
    const smoke = particle.kind === 'smoke';
    const elapsed = fan.age - particle.delay - (smoke ? 0.065 : 0);
    const progress = elapsed / particle.life;
    if (progress <= 0 || progress >= 1) continue;
    const travel = 1 - Math.exp(-particle.speed * elapsed);
    const drift = Math.sin(particle.spin + elapsed * 24) * travel * 0.24;
    const side = Math.max(-1, Math.min(1, particle.side * (0.26 + travel) + drift));
    const ray = fan.rays[Math.round((side + 1) * (fan.rays.length - 1) / 2)];
    const requestedDistance = fan.reach * travel * (smoke ? 1.18 : 1.20);
    const distance = Math.min(ray.distance, requestedDistance);
    const x = fan.x + ray.dx * distance;
    const y = fan.y + ray.dy * distance;
    const fade = Math.min(1, progress * 12) * (1 - progress);
    const opacity = fade * (requestedDistance > ray.distance + 4 ? 0.65 : 1);
    if (particle.kind === 'ember') {
      const color = particle.purple ? '239,192,255' : '255,214,134';
      c.strokeStyle = `rgba(${color},${opacity * 0.98})`;
      c.lineWidth = particle.size;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - ray.dx * 7 * opacity, y - ray.dy * 7 * opacity);
      c.stroke();
      continue;
    }
    const size = particle.size * (smoke ? 5 + progress * 13 : 2 + travel * 11 + progress * 4);
    const glow = c.createRadialGradient(x - size * 0.18, y + size * 0.16, 0, x, y, size);
    if (smoke) {
      glow.addColorStop(0, `rgba(101,86,82,${opacity * 0.62})`);
      glow.addColorStop(1, 'rgba(68,62,64,0)');
    } else if (particle.purple) {
      const hot = travel < 0.39;
      glow.addColorStop(0, `rgba(${hot ? '250,230,255' : '206,128,255'},${opacity * 0.96})`);
      glow.addColorStop(0.45, `rgba(${hot ? '196,107,255' : '142,49,237'},${opacity * 0.77})`);
      glow.addColorStop(1, 'rgba(105,24,197,0)');
    } else {
      const hot = travel < 0.39;
      glow.addColorStop(0, `rgba(${hot ? '255,247,185' : '255,189,66'},${opacity * 0.94})`);
      glow.addColorStop(0.45, `rgba(${hot ? '255,165,45' : '245,87,18'},${opacity * 0.66})`);
      glow.addColorStop(1, 'rgba(206,48,12,0)');
    }
    c.fillStyle = glow;
    c.fillRect(x - size, y - size, 2 * size, 2 * size);
  }
}

function drawArcSparks(c, fan) {
  const count = arcSparks[fan.tier];
  const time = fan.age - 0.10;
  if (!count || !fan.rays.length || time <= 0 || time >= 0.28) return;
  for (let i = 0; i < count; i++) {
    const phase = (time * (8 + i % 4) + i * 0.618) % 1;
    if (phase > 0.43) continue;
    const index = Math.round(i * (fan.rays.length - 1) / (count - 1));
    const ray = fan.rays[index];
    if (ray.distance < fan.reach * 0.65) continue;
    const length = 3 + i % 4 * 1.4;
    const distance = ray.distance - length * 0.35;
    const x = fan.x + ray.dx * distance;
    const y = fan.y + ray.dy * distance;
    const opacity = (1 - time / 0.28) * (1 - phase / 0.43);
    c.strokeStyle = `rgba(${i % 3 ? '255,203,126' : '238,197,255'},${opacity})`;
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + ray.dx * length * 0.55 - ray.dy * 2, y + ray.dy * length * 0.55 + ray.dx * 2);
    c.lineTo(x + ray.dx * length, y + ray.dy * length);
    c.moveTo(x, y);
    c.lineTo(x + ray.dx * length * 0.45 + ray.dy * 2.5, y + ray.dy * length * 0.45 - ray.dx * 2.5);
    c.stroke();
  }
}

export function drawFlameFog(c, fans) {
  c.save();
  for (const fan of fans) {
    if (!fan.rays.length) continue;
    if (fan.owner) {
      drawBossSmoke(c, fan);
      continue;
    }
    for (const cloud of fan.edgeClouds) {
      const progress = (fan.age - fogStart - cloud.delay) / (fogLife - cloud.delay);
      if (progress <= 0 || progress >= 1) continue;
      const ray = fan.rays[Math.round((cloud.side + 1) * (fan.rays.length - 1) / 2)];
      const blocked = ray.distance < fan.reach - 2;
      const wingScale = cloud.rim ? 1 - Math.abs(cloud.side) * 0.44 : 0.49;
      const drift = (blocked ? 2 : 13) * progress * wingScale;
      const distance = ray.distance * cloud.anchor + drift;
      const x = fan.x + ray.dx * distance + cloud.side * progress * 4;
      const y = fan.y + ray.dy * distance - progress * 3;
      const size = cloud.scale * (5 + progress * 22) * wingScale;
      const opacity = Math.min(1, progress * 7) * (1 - progress) ** 1.4 * (0.45 + 0.55 * wingScale);
      for (let lobe = 0; lobe < 3; lobe++) {
        const angle = cloud.spin + progress * 6.5 * cloud.turn + lobe * 2.094;
        const radius = size * (1 - lobe * 0.16);
        const px = x + Math.cos(angle) * size * 0.59;
        const py = y + Math.sin(angle) * size * 0.44;
        const mist = c.createRadialGradient(px - radius * 0.2, py - radius * 0.24, 0, px, py, radius);
        mist.addColorStop(0, `rgba(194,177,160,${opacity * 0.66})`);
        mist.addColorStop(0.48, `rgba(149,133,125,${opacity * 0.49})`);
        mist.addColorStop(1, 'rgba(101,94,95,0)');
        c.fillStyle = mist;
        c.fillRect(px - radius, py - radius, radius * 2, radius * 2);
      }
    }
  }
  c.restore();
}

function drawBossSmoke(c, fan) {
  for (let index = 0; index < fan.rays.length; index += 5) {
    const ray = fan.rays[index];
    for (let band = 1; band <= 5; band++) {
      const distance = fan.reach * (band * 0.17 + (index % 3) * 0.018);
      if (distance > ray.distance) continue;
      const age = fan.age - distance / fan.reach * fan.travel;
      if (age < 0.07 || age >= bossSmokeLife) continue;
      const drift = Math.sin(index + band + age * 7) * age * 7;
      const x = fan.x + ray.dx * distance - ray.dy * drift;
      const y = fan.y + ray.dy * distance + ray.dx * drift;
      const size = 5 + age * 14;
      const opacity = Math.min(0.54, (age - 0.07) * 4) * (1 - age / bossSmokeLife);
      const fog = c.createRadialGradient(x - size * 0.22, y - size * 0.19, 0, x, y, size);
      fog.addColorStop(0, `rgba(179,173,172,${opacity})`);
      fog.addColorStop(0.54, `rgba(122,119,123,${opacity * 0.72})`);
      fog.addColorStop(1, 'rgba(88,84,93,0)');
      c.fillStyle = fog;
      c.fillRect(x - size, y - size, size * 2, size * 2);
    }
  }
}

function drawBossWave(c, fan) {
  const front = fan.reach * fan.age / fan.travel;
  for (let index = 0; index < fan.rays.length; index += 2) {
    const ray = fan.rays[index];
    const crest = Math.min(ray.distance, front - 4 + Math.sin(index * 0.77 - fan.age * 21) * 4);
    if (crest < 0 || front - crest > bossWaveWidth) continue;
    const x = fan.x + ray.dx * crest;
    const y = fan.y + ray.dy * crest;
    const size = 4 + crest / fan.reach * 11;
    const fade = 1 - Math.max(0, front - crest - 6) / bossWaveWidth;
    const glow = c.createRadialGradient(x + ray.dx * 2, y + ray.dy * 2, 0, x, y, size);
    glow.addColorStop(0, `rgba(255,242,158,${fade * 0.91})`);
    glow.addColorStop(0.42, `rgba(255,129,47,${fade * 0.82})`);
    glow.addColorStop(1, 'rgba(194,40,26,0)');
    c.fillStyle = glow;
    c.fillRect(x - size, y - size, size * 2, size * 2);
  }
}

export function drawFlameSparks(c, fans) {
  c.save();
  for (const fan of fans) drawArcSparks(c, fan);
  c.restore();
}

export function drawFlames(c, fans, scorches, time, warningPulse) {
  c.save();
  for (const fan of fans) {
    if (fan.age >= 0) {
      if (fan.owner) drawBossWave(c, fan);
      else drawJet(c, fan);
      continue;
    }
    if (fan.age < -0.85) continue;
    c.beginPath();
    c.moveTo(fan.x, fan.y);
    c.arc(fan.x, fan.y, fan.reach, fan.angle - fan.spread, fan.angle + fan.spread);
    c.closePath();
    const pulse = warningPulse(-fan.age);
    c.fillStyle = `rgba(221,67,35,${0.08 + pulse * 0.25})`;
    c.fill();
    c.strokeStyle = `rgba(255,142,97,${pulse})`;
    c.lineWidth = 0.9;
    c.stroke();
  }
  for (const [target, scorch] of scorches) {
    if (target.ice) continue;
    const x = scorch.wall ? scorch.x : target.x;
    const y = scorch.wall ? scorch.y : target.y;
    const fade = Math.min(1, scorch.remaining / 0.35);
    c.fillStyle = `rgba(59,30,25,${fade * 0.58})`;
    c.fillRect(x - 5, y - 2, 10, 4);
    for (let i = 0; i < 6; i++) {
      const rise = (time * 18 + i * 3.7) % 18;
      const px = x + Math.sin(i * 2.2 + time * 8) * (3 + rise / 5);
      c.fillStyle = i / 6 < scorch.purple
        ? `rgba(208,124,255,${fade * (1 - rise / 20)})` : i % 2
        ? `rgba(255,113,37,${fade * (1 - rise / 20)})`
        : `rgba(255,208,103,${fade * (1 - rise / 20)})`;
      c.fillRect(px, y - rise, 2, 3);
    }
  }
  c.restore();
}
