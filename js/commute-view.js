import { paperShapes } from './paper-wave.js';
import { flameDemoIndex, flameWeapon, drawFlames, drawFlameFog, drawFlameSparks } from './flame-fan.js';
import { MAX_WEAPON_LEVEL, bossIndexAt, bossProfiles, crewNames, upgradeCost, weaponFor } from './balance.js';
import { drawReferenceFloor, drawReferenceProp, drawReferenceActor, drawReferenceElevator } from './office-art.js';
import { WIDTH, FLOOR, materials } from './office.js';
import { PLAYER_HEARTS, weaponSlots, LIFT_DURATION, LIFT_EXIT_DURATION, failureButtons, pauseActions, titleButtons,
  armoryRow, adCardWidth, demoLayout, demoWeaponPageSize, liftLayout } from './commute.js';

const INK = '#101522';
const WHITE = '#fff2d6';
const GOLD = '#ffcc72';

const energyIcon = ['.11.', '1221', '1221', '1111'];
const flameIcon = ['...1..', '..11..', '..121.', '.12211', '112221', '122321', '.1331.', '..11..'];
const weaponIcons = {
  staple: ['..1111..', '.112211.', '111111..', '1.......', '1111111.'],
  beam: ['.11111..', '112211..', '11212111', '111111..', '.1..1...'],
  shred: ['.111111.', '11222211', '11111111', '.1.1.1..', '.2.2.2..'],
  stamp: ['...11...', '..1221..', '..1111..', '.111111.', '11111111'],
  flame: ['...1....', '..11.1..', '.11211..', '1122211.', '.11111..'],
};

export function paint(g) {
  const c = g.ctx;
  const h = g.height;
  const rect = (x, y, w, height, color) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(height));
  };
  const soft = (x, y, w, height, radius, color) => {
    x = Math.round(x);
    y = Math.round(y);
    w = Math.round(w);
    height = Math.round(height);
    const r = Math.round(Math.min(radius, w / 2, height / 2));
    if (w <= 0 || height <= 0) return;
    if (r <= 1) {
      rect(x, y, w, height, color);
      return;
    }
    rect(x, y + r, w, height - 2 * r, color);
    for (let i = 0; i < r; i++) {
      const inset = Math.round(r - Math.sqrt(r * r - (r - i - 0.5) ** 2));
      rect(x + inset, y + i, w - inset * 2, 1, color);
      rect(x + inset, y + height - i - 1, w - inset * 2, 1, color);
    }
  };
  const label = (value, x, y, size = 8, color = WHITE, align = 'left') => {
    c.font = '600 ' + size + 'px sans-serif';
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = 'top';
    c.fillText(value, Math.round(x), Math.round(y));
  };
  const visible = (y, padding = 20) => y > g.camera - padding && y < g.camera + h + padding;
  const line = (x, y, toX, toY, size, color) => {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(toX - x), Math.abs(toY - y))));
    for (let i = 0; i <= steps; i++) rect(x + (toX - x) * i / steps, y + (toY - y) * i / steps, size, size, color);
  };

  rect(0, 0, WIDTH, h, '#171e29');
  c.save();
  c.translate(Math.round(Math.sin(g.last * 0.081) * g.shake),
    -Math.round(g.camera) + Math.round(Math.cos(g.last * 0.057) * g.shake));
  const time = g.last / 1000;
  drawReferenceFloor(c, g.rooms, g.camera, h);

  for (const b of g.solids) {
    if (!visible(b.y, b.h)) continue;
    const m = materials[b.type];
    if (!b.hp) {
      rect(b.x + 1, b.y + b.h - 3, Math.min(9, b.w - 1), 3, '#151b29');
      rect(b.x + 1, b.y + b.h - 4, Math.min(7, b.w - 2), 2, m.color);
      rect(b.x + b.w - 3, b.y + 3, 2, 2, m.top);
      rect(b.x + b.w / 2, b.y + b.h / 2, 3, 2, m.color);
      if (b.type === 'workstation') {
        rect(b.x + 5, b.y + 3, 7, 4, '#202d3e');
        rect(b.x + 6, b.y + 4, 2, 1, '#9eeeff');
        rect(b.x + b.w - 6, b.y + 5, 3, 2, '#bd9366');
      }
      if (b.type === 'cartons') {
        rect(b.x + 4, b.y + 4, 6, 2, '#e0ba83');
        rect(b.x + b.w - 10, b.y + b.h - 4, 6, 2, '#d0a064');
      }
      if (b.type === 'plant') {
        rect(b.x + 3, b.y + b.h - 5, 7, 3, '#89574e');
        rect(b.x + 1, b.y + 4, 4, 2, '#7fbb72');
      }
      if (b.type === 'cooler') {
        rect(b.x - 3, b.y + 5, b.w + 5, 5, '#70cbe849');
        rect(b.x + 1, b.y + 7, b.w - 2, 2, '#a1f7ff88');
      }
      if (b.type === 'copier') {
        rect(b.x - 2, b.y + 2, 5, 3, '#d8e3f5');
        rect(b.x + b.w - 4, b.y + 6, 4, 4, '#eef5ff');
      }
      if (b.type === 'screen' || b.type === 'metal') rect(b.x + 3, b.y + 2, 1, 1, '#b8eeeb');
      continue;
    }
    drawReferenceProp(c, b, time);
    if (b.flash > 0) rect(b.x, b.y, b.w, Math.min(3, b.h), '#fff1b5');
    if (b.hp < m.hp) {
      line(b.x + 2, b.y + 2, b.x + 4, b.y + 5, 1, INK);
      line(b.x + 4, b.y + 5, b.x + 2, b.y + 7, 1, INK);
      if (b.hp < m.hp / 2) {
        line(b.x + 4, b.y + 5, b.x + b.w - 1, b.y + b.h - 2, 1, INK);
        line(b.x + b.w - 3, b.y + 2, b.x + b.w - 5, b.y + 4, 1, '#352c37');
      }
    }
  }

  // Dim the far field without obscuring moving targets or the firing lane.
  const ambientShade = c.createRadialGradient(g.player.x, g.player.y - 28, 40, g.player.x, g.player.y - 42, h * 0.85);
  ambientShade.addColorStop(0, '#04070d00');
  ambientShade.addColorStop(1, '#04070d52');
  rect(0, g.camera - 6, WIDTH, h + 12, ambientShade);

  const lift = g.elevator;
  const ready = g.liftReady;
  const light = ready ? '#9effca' : '#ffc578';
  drawReferenceElevator(c, lift, time, ready);
  if (ready) {
    rect(lift.x - 24, lift.y + 12, 48, 3, light);
    rect(lift.x - 23, lift.y - 12, 46, 24, '#9fffe82a');
    for (const dx of [-17, 0, 17]) {
      const y = lift.y + 19 + Math.floor(g.last / 95) % 4;
      line(lift.x + dx - 3, y + 3, lift.x + dx, y, 1, light);
      line(lift.x + dx, y, lift.x + dx + 3, y + 3, 1, light);
    }
  }
  const liftLabel = ready ? '走入亮区下行' : g.camera > 0 ? '电梯待机'
    : g.pendingEnemies > 0 ? '待出场 ' + g.pendingEnemies + ' · 剩余 ' + g.remainingEnemies
      : '清空敌人后开门 · ' + g.remainingEnemies;
  label(liftLabel, lift.x, lift.y + 29, 9, light, 'center');

  for (const hazard of g.hazards) {
    if (hazard.length !== undefined) {
      const { length, width, color, secondary } = hazard;
      if (length < 1) continue;
      c.save();
      c.translate(hazard.x, hazard.y);
      c.rotate(Math.atan2(hazard.dy, hazard.dx));
      const charging = hazard.delay > 0;
      if (charging) {
        rect(0, -width / 2, length, width, '#b9a1ff22');
        rect(0, -width / 2, length, 1, '#d7c3ff');
        rect(0, width / 2, length, 1, '#d7c3ff');
        const phase = Math.floor(g.last / 21) % 14;
        for (let x = phase; x < length; x += 14) rect(x, 0, Math.min(6, length - x), 1, '#f6e2ff');
      } else {
        const pulse = Math.min(1, hazard.time * 3.8);
        const glow = c.createLinearGradient(0, -width, 0, width);
        glow.addColorStop(0, '#8b73ff00');
        glow.addColorStop(0.3, color + '82');
        glow.addColorStop(0.5, '#b2b2eaa0');
        glow.addColorStop(0.7, secondary + '82');
        glow.addColorStop(1, '#8b73ff00');
        rect(0, -width, length, width * 2, glow);
        rect(0, -width / 3, length, width * 2 / 3, color + 'aa');
        rect(0, -width / 3, length, 1, secondary + 'b0');
        rect(0, width / 3 - 1, length, 1, secondary + 'b0');
        rect(0, -1.5 * pulse, length, 3 * pulse, '#cae9ff');
        rect(-5, -width / 2, 10, width, '#d8c3ff');
        rect(-3, -4, 6, 8, '#fffaf7');
        for (let i = 0; i < 15; i++) {
          const x = (i * 29 + Math.floor(g.last / 9)) % length;
          const y = (i % 2 ? 1 : -1) * (width / 2 + (i * 3) % 6);
          rect(x, y, i % 3 + 1, 1, i % 2 ? secondary : '#fcf3ff');
        }
      }
      c.restore();
      continue;
    }
    const left = hazard.x - hazard.width / 2;
    const length = Math.min(hazard.end ?? g.camera + h, g.camera + h) - hazard.y;
    if (length <= 0) continue;
    const color = hazard.color || '#ff776e';
    rect(left, hazard.y, hazard.width, length, color + (hazard.delay > 0 ? '29' : '99'));
    rect(left, hazard.y, 1, length, color);
    rect(left + hazard.width - 1, hazard.y, 1, length, color);
    if (hazard.delay <= 0) rect(hazard.x - 2, hazard.y, 4, length, '#fff0d9');
  }
  for (const e of g.enemies) {
    if (!e.active || !visible(e.y)) continue;
    if (e.burn > 0) {
      const flicker = (Math.floor(g.last / 40) + Math.floor(e.x)) % 3;
      for (let i = 0; i < 5; i++) {
        const rise = (Math.floor(g.last / 22) + i * 3) % 14;
        rect(e.x - 7 + i * 3, e.y + 1 - rise, 1 + (i % 2), 2,
          i % 2 ? e.burnColor : '#ffb46a');
      }
      if (flicker !== 1) {
        rect(e.x - 6, e.y - 6, 12, 12, e.burnColor + '42');
        rect(e.x - 5, e.y + 7, 10, 1, '#ffbe8b');
      }
    }
    if (!e.hp) {
      rect(e.x - 5, e.y + 3, 9, 3, '#161c25');
      rect(e.x - 3, e.y + 1, 5, 3, '#847b78');
      continue;
    }
    drawReferenceActor(c, e, g, false);
    if (e.boss) {
      rect(e.x + 5, e.y - 4, 6, 4, '#222a36');
      rect(e.x + 9, e.y - 3, 2, 2, e.weapon.accent);
      if (e.action) rect(e.x + 10, e.y - 4, 2, 3, '#fff2dc');
    }
    if (e.stun > 0.09) rect(e.x - 1, e.y - 9, 3, 2, GOLD);
  }

  drawFlames(c, g.flameFans, g.scorches, time);

  for (const wave of g.paperWaves) {
    if (wave.owner && wave.owner.hp <= 0) continue;
    const style = paperShapes[wave.tier];
    if (wave.age < 0) {
      if (wave.age < -0.82) continue;
      c.beginPath();
      c.moveTo(wave.x, wave.y);
      for (const lane of wave.lanes) {
        c.lineTo(wave.x + lane.dx * lane.reach, wave.y + lane.dy * lane.reach);
      }
      c.closePath();
      c.fillStyle = '#c9cc9240';
      c.fill();
      c.strokeStyle = '#ffe0a687';
      c.lineWidth = 1;
      c.stroke();
      for (let i = 0; i < 12; i++) {
        const a = i * 2.399 + g.last * 0.005;
        const radius = 6 + ((-wave.age * 14 + i * 3) % 17);
        rect(wave.x + Math.cos(a) * radius, wave.y + Math.sin(a) * radius, 2, 1, '#fff3cd');
      }
      continue;
    }
    const progress = wave.age / wave.duration;
    const fade = Math.max(0, 1 - Math.max(0, wave.age - wave.duration) / 0.22);
    c.save();
    c.globalAlpha = fade;
    for (const [index, lane] of wave.lanes.entries()) {
      if (lane.distance <= 0) continue;
      const front = Math.min(lane.distance, lane.reach);
      const center = 1 - Math.abs(lane.side);
      const peaks = style.peaks === 3 ? Math.cos(lane.side * Math.PI * 3) * 5 : 0;
      for (let layer = 0; layer < style.layers; layer++) {
        for (let i = 0; i < 4; i++) {
          if (style.torn && (index * 5 + layer + i) % (7 - style.torn) === 0) continue;
          const curl = style.curl * Math.abs(lane.side) * Math.sin(progress * 12 + layer + i) * 3;
          const jitter = Math.sin(index * 4.8 + i * 2 + progress * 8) * 5;
          const distance = Math.max(0, Math.min(front, front - i * 6 - layer * 12 + jitter + peaks));
          const x = wave.x + lane.dx * distance - lane.dy * curl;
          const y = wave.y + lane.dy * distance + lane.dx * curl;
          const bright = index % 4 === 0 || (wave.tier >= 2 && center > 0.76);
          const w = 2 + (index + i) % 4 + Number(wave.tier >= 5 && layer === 0);
          const color = bright ? '#fff6df' : layer % 2 ? wave.accent + 'a2' : wave.color;
          rect(x, y, w, 1 + ((index + layer) % 2), color);
          if (layer === 0 && i === 0) rect(x - 1, y - 1, w + 2, 4, wave.color + '35');
        }
      }
    }
    for (const mark of wave.marks) {
      const age = wave.age - mark.at;
      if (age > 0.24) continue;
      const fragments = 5 + style.sparks;
      for (let i = 0; i < fragments; i++) {
        const angle = i * Math.PI * 2 / fragments + age * (2 + style.curl);
        const radius = 3 + age * (38 + wave.tier * 3) + i % 3;
        rect(mark.x + Math.cos(angle) * radius, mark.y + Math.sin(angle) * radius,
          i % 3 + 1, 1, i % 2 ? wave.accent : '#fff6df');
      }
    }
    c.restore();
  }

  for (const b of g.bullets) {
    const tier = b.tier || 0;
    const trail = Math.min(b.fromY - b.y, 5 + tier * 4);
    const head = tier < 3 ? 3 : tier < 7 ? 5 : 7;
    rect(b.x - 2, b.y, 5, trail, b.color + '38');
    rect(b.x - 1, b.y, 3, trail, b.color);
    rect(b.x - 1, b.y - 2, 3, head, '#fff7e2');
    if (tier) {
      rect(b.x - (tier >= 4 ? 4 : 2), b.y + 2, tier >= 4 ? 9 : 5, 1, b.accent);
      const count = Math.min(8, tier + 1, Math.floor(trail / 3));
      for (let i = 0; i < count; i++) {
        const x = b.x + (i % 2 ? -1 : 1) * (3 + Math.floor(i / 2));
        rect(x, b.y + 3 + i * 3, 1, tier >= 2 ? 3 : 1, i % 2 ? b.accent : b.color);
      }
    }
    if (tier >= 6 && b.pierces) {
      rect(b.x - 1, b.y + 3, 3, Math.min(13, trail), '#fff9e9');
      rect(b.x - 5, b.y + 5, 11, 1, b.accent);
    }
    if (tier >= 8 && trail > 12) {
      const phase = Math.floor(g.last / 15) % 9;
      for (let i = phase; i < trail - 3; i += 10) {
        rect(b.x - 6, b.y + i, 2, 1, b.accent);
        rect(b.x + 5, b.y + i, 2, 1, b.accent);
        rect(b.x - 3, b.y + i + 1, 7, 1, b.color + '90');
      }
    }
  }

  for (const mark of g.stapleMarks) {
    const age = 1 - mark.life / mark.maxLife;
    const burst = mark.kind === 'blast';
    const pierce = mark.kind === 'pierce';
    const count = burst ? 12 + mark.tier : pierce ? 9 : 6;
    const radius = (burst ? 5 : 3) + age * (burst ? 20 : pierce ? 13 : 6);
    for (let i = 0; i < count; i++) {
      const angle = i * Math.PI * 2 / count;
      const x = mark.x + Math.cos(angle) * radius;
      const y = mark.y + Math.sin(angle) * radius * (pierce ? 0.61 : 1);
      rect(x, y, burst && i % 3 === 0 ? 3 : 2, 1, (i % 2 ? mark.accent : mark.color) + (age < 0.55 ? 'db' : '65'));
    }
    if (age < 0.35) {
      rect(mark.x - (burst ? 7 : 4), mark.y - 1, burst ? 15 : 9, 2, mark.color);
      rect(mark.x - 1, mark.y - (pierce ? 8 : 4), 2, pierce ? 15 : 9, '#fff7e2');
    }
  }

  const drawProjection = beam => {
    const elapsed = beam.duration - beam.life;
    const progress = elapsed / beam.duration;
    const rise = Math.min(1, elapsed / 0.045);
    const fade = 1 - Math.max(0, (progress - 0.5) / 0.5);
    const main = beam.lanes.find(lane => lane.main);
    const colors = ['#72aace', '#83d1f0', '#85d6bd', '#d99ac4', '#aca5ec', '#e0c38b'];
    const spiral = (front) => {
      if (!main || beam.tier < 5 || beam.tier === 7) return;
      const start = main.end + 5;
      const target = main.y - 3;
      if (target - start < 14) return;
      const amplitude = (beam.tier === 5 ? 6 : beam.tier === 6 ? 9.6 : 13.15) * beam.sideScale;
      const pitch = beam.tier >= 8 ? 38 : 46;
      const coilColors = ['#87cfff', '#a0e2dc', '#b9a9f3', '#e9aaca', '#e9cc9a'];
      const spin = elapsed * 19;
      c.save();
      c.globalAlpha = (front ? 0.76 : 0.32) * fade * (0.55 + rise * 0.45);
      for (let y = start; y < target - 1; y += 2) {
        const angle = (target - y) / pitch * Math.PI * 2 - spin;
        if ((Math.cos(angle) > 0) !== front) continue;
        const next = angle - 2 / pitch * Math.PI * 2;
        const x = beam.x + Math.sin(angle) * amplitude;
        const xNext = beam.x + Math.sin(next) * amplitude;
        const color = beam.tier === 9
          ? coilColors[Math.floor((target - y + elapsed * 67) / 9) % coilColors.length]
          : front ? '#a1d7ef' : '#7290bb';
        line(x, y, xNext, y + 2, 1, color);
      }
      c.restore();
    };

    spiral(false);
    for (const lane of beam.lanes) {
      const length = lane.y - lane.end;
      if (length <= 0) continue;
      c.save();
      c.globalAlpha = (0.55 + rise * 0.35) * fade;
      if (lane.main) {
        const haze = lane.width / 2 + 2;
        const glow = c.createLinearGradient(lane.x - haze, 0, lane.x + haze, 0);
        glow.addColorStop(0, '#74b6fd00');
        glow.addColorStop(0.5, '#84c5f9cf');
        glow.addColorStop(1, '#74b6fd00');
        rect(lane.x - haze, lane.end, haze * 2, length, glow);
        rect(lane.x - lane.width / 2, lane.end, lane.width, length, '#6c9ed788');
        rect(lane.x - 1, lane.end, 2, length, '#b9eaff');
        if (elapsed < 0.16) rect(lane.x - 1, lane.end, 3, Math.min(length, 5), '#d4f0fc');
      } else {
        const color = colors[lane.tint];
        const fringe = Math.min(0.28, Math.max(0.12, 15 / length));
        const taper = c.createLinearGradient(0, lane.end, 0, lane.y);
        taper.addColorStop(0, color + '18');
        taper.addColorStop(fringe, color);
        taper.addColorStop(1 - fringe, color);
        taper.addColorStop(1, color + '18');
        rect(lane.x, lane.end, 1, length, taper);
      }
      c.restore();
    }
    spiral(true);

    if (main) {
      const rainbow = beam.tier >= 7;
      const sparksPerLane = beam.tier >= 5 ? 2 : 1;
      c.save();
      for (const [index, lane] of beam.lanes.entries()) {
        if (lane.main) continue;
        const direction = Math.sign(lane.x - main.x);
        const gap = Math.abs(lane.x - main.x);
        const top = Math.max(main.end, lane.end);
        const bottom = Math.min(main.y, lane.y);
        const span = bottom - top;
        if (gap < 3 || span < 12) continue;

        for (let i = 0; i < sparksPerLane; i++) {
          // Keep each spark's starting point stable for the lifetime of the shot.
          const seed = (index * 0.381966 + i * 0.47 + span * 0.017) % 1;
          const y = bottom - span * (0.16 + seed * 0.64) -
            elapsed * (44 + beam.tier * 5 + i * 18);
          if (y < top + 3 || y > bottom - 2) continue;
          const color = rainbow ? colors[(lane.tint + i) % colors.length] : '#91d9ff';
          const x = lane.x + direction * (1 + elapsed * 5);
          const length = Math.min(3 + beam.tier * 0.4 + i, bottom - y);
          c.globalAlpha = fade * (0.48 + rise * 0.38);
          rect(x, y, 1, length, color);
          if (beam.tier >= 5 && y + length + 3 < bottom) {
            rect(x + direction, y + length + 2, 1, 1, color);
          }

          // Short pulses between the beams echo the Boss's laser core and halo.
          if (i === 0 && gap >= 5) {
            const pulseX = Math.round((main.x + lane.x) / 2);
            const pulseLength = Math.min(7 + beam.tier, bottom - y);
            c.globalAlpha = fade * 0.30;
            rect(pulseX - 1, y, 3, pulseLength, color);
            c.globalAlpha = fade * (0.52 + rise * 0.20);
            rect(pulseX, y + 1, 1, Math.max(1, pulseLength - 2), color);
          }
        }
      }
      c.restore();
    }

    if (elapsed >= 0.16) return;
    c.save();
    c.globalAlpha = Math.max(0, 1 - elapsed / 0.16) * 0.72;
    rect(beam.x - 4, beam.y - 5, 9, 2, '#7ebfff');
    rect(beam.x - 2, beam.y - 7, 5, 5, '#bfecff');
    for (const pulse of beam.pulses.slice(0, 9)) {
      const size = pulse.kind === 'stop' ? 6 : 3;
      rect(pulse.x - size, pulse.y, size * 2 + 1, 1, '#a3cffa');
      rect(pulse.x, pulse.y - 2, 2, 4, '#c0def4');
    }
    c.restore();
  };

  for (const beam of g.beams) {
    if (!beam.stamp) {
      drawProjection(beam);
      continue;
    }
    const age = 1 - beam.life / 0.22;
    const tier = beam.tier || 0;
    const accent = beam.accent || '#fff8ef';
    const width = Math.max(1, Math.round(beam.width * (1 - age * 0.85)));
    const length = beam.y - beam.end;
    if (length <= 0) continue;
    const outer = width * (0.85 + tier * 0.047);
    const glow = c.createLinearGradient(beam.x - outer, 0, beam.x + outer, 0);
    glow.addColorStop(0, beam.color + '00');
    glow.addColorStop(0.28, beam.color + '46');
    glow.addColorStop(0.5, beam.color + 'be');
    glow.addColorStop(0.72, accent + '4f');
    glow.addColorStop(1, accent + '00');
    rect(beam.x - outer, beam.end, outer * 2, length, glow);
    rect(beam.x - width / 2, beam.end, width, length, beam.color + 'bd');
    const core = Math.max(1, (1 - age) * (3 + tier * 0.42));
    rect(beam.x - core / 2, beam.end, core, length, '#fffaff');
    if (tier > 0) {
      const rail = width * (0.24 + tier * 0.026);
      rect(beam.x - rail, beam.end, 1, length, accent);
      rect(beam.x + rail, beam.end, 1, length, accent);
      for (let i = 0; i < tier + 3; i++) {
        const y = beam.end + (i * 23 + g.last * 0.22) % length;
        const x = beam.x + (i % 2 ? 1 : -1) * (rail + i % 4);
        rect(x, y, 1 + i % 2, 3 + tier % 4, i % 3 ? accent : '#fffaff');
      }
    }
    const flare = (x, y, size) => {
      rect(x - size, y - 1, size * 2 + 1, 3, beam.color);
      rect(x - 1, y - size, 3, size * 2 + 1, accent);
      rect(x - 2, y - 2, 5, 5, '#fffaff');
      if (tier > 0) {
        const spokes = 4 + 2 * tier;
        const radius = size * (0.55 + age * 0.75) + tier * 0.7;
        for (let i = 0; i < spokes; i++) {
          const angle = i * Math.PI * 2 / spokes + age;
          rect(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, 2, 1, i % 2 ? accent : beam.color);
        }
      }
    };
    if (age < 0.65) {
      if (beam.stamp) {
        for (const p of beam.pulses) {
          const edge = 7 + Math.floor(tier * 0.75);
          rect(p.x - edge, p.y - edge, edge * 2, 2, beam.color);
          rect(p.x - edge, p.y + edge - 1, edge * 2, 2, accent);
          if (tier >= 2) {
            rect(p.x - edge, p.y - edge, 1, edge * 2, beam.color);
            rect(p.x + edge - 1, p.y - edge, 1, edge * 2, accent);
          }
        }
      }
      flare(beam.x, beam.y - 3, 4 + Math.min(width, 9) + Math.floor(tier / 2));
      for (const p of beam.pulses) flare(p.x, p.y, 3 + Math.min(width, 7));
      if (tier >= 4) flare(beam.x, beam.end, 4 + Math.floor(tier / 2));
    }
  }

  for (const effect of g.impacts) {
    const age = 1 - effect.life / 0.28;
    const radius = (5 + age * 27) * effect.scale;
    if (age < 0.22) {
      rect(effect.x - 7, effect.y - 3, 14, 6, effect.color);
      rect(effect.x - 3, effect.y - 7, 6, 14, '#fff2d1');
    }
    for (let i = 0; i < 16; i++) {
      const angle = i * Math.PI / 8;
      const x = effect.x + Math.cos(angle) * radius;
      const y = effect.y + Math.sin(angle) * radius;
      rect(x, y, age < 0.65 ? 2 : 1, 2, effect.color + (age < 0.6 ? 'bb' : '44'));
    }
  }
  for (const q of g.particles) {
    const y = q.y - (q.z || 0);
    if (q.shape === 'splinter' || q.shape === 'spark') {
      const streak = q.shape === 'spark' ? q.size * 2 + 3 : q.size + 3;
      const angle = q.shape === 'spark' ? Math.atan2(q.vy, q.vx) : q.turn;
      line(q.x, y, q.x - Math.cos(angle) * streak, y - Math.sin(angle) * streak, 1, q.color);
    } else if (q.shape === 'foam') {
      soft(q.x - 1, y, q.size + 2, q.size + 1, 2, q.color);
    } else if (q.shape === 'ceramic') {
      rect(q.x, y, q.size + 1, 1, q.color);
      rect(q.x + 1, y + 1, Math.max(1, q.size - 1), 1, '#eee5d6');
    } else if (q.shape === 'water') {
      rect(q.x, y, 1 + q.size / 2, 2, q.color);
      if (q.z < 1) rect(q.x - 2, y + 1, q.size + 3, 1, '#8ee9ff77');
    } else if (q.shape === 'paper' || q.shape === 'glass') {
      const w = 1 + Math.abs(Math.cos(q.turn)) * (q.size + 3);
      rect(q.x, y, w, q.shape === 'paper' ? 2 : 1, q.color);
      if (q.shape === 'glass') rect(q.x + 1, y - 1, 2, 1, WHITE);
    } else {
      if (q.shape === 'chunk') rect(q.x + 1, q.y + 2, q.size, 2, '#10152280');
      rect(q.x, y, q.size, q.size, q.color);
      if (q.shape === 'chunk' && q.size > 2) rect(q.x, y, q.size, 1, '#e4edff');
    }
  }
  drawFlameFog(c, g.flameFans);
  drawFlameSparks(c, g.flameFans);
  drawReferenceActor(c, g.player, g, true);
  for (const e of g.enemies) {
    if (!e.active || !e.hp || e.speechTime <= 0 || !e.speech || !visible(e.y)) continue;
    const w = e.speech.length * 7 + 6;
    const x = Math.max(4, Math.min(WIDTH - w - 4, e.x - w / 2));
    rect(x, e.y - 24, w, 12, '#111725');
    rect(x + 1, e.y - 23, w - 2, 10, '#fff0d3');
    rect(e.x - 1, e.y - 13, 3, 3, '#fff0d3');
    label(e.speech, x + 3, e.y - 22, 7, INK);
  }
  c.restore();

  const card = (x, y, w, height) => {
    soft(x, y, w, height, 2, '#52606f');
    soft(x + 0.75, y + 0.75, w - 1.5, height - 1.5, 1.5, '#111a25ed');
  };
  const { menuButton } = g;
  const midTop = g.top + menuButton.h / 2;
  const drawMenuButton = () => {
    card(menuButton.x, g.top, menuButton.w, menuButton.h);
    for (let i = -1; i <= 1; i++) rect(menuButton.x + 5, midTop + i * 3, 9, 1, '#d7e0e6');
  };
  const pixelIcon = (rows, x, y, colors) => {
    rows.forEach((row, iy) => [...row].forEach((color, ix) => {
      if (color !== '.') rect(x + ix, y + iy, 1, 1, colors[color]);
    }));
  };

  const showEnergy = (x, y, hp) => {
    pixelIcon(energyIcon, x, y, { 1: '#74aa9c', 2: '#bce8d8' });
    for (let i = 0; i < PLAYER_HEARTS; i++) {
      rect(x + 7 + i * 4, y + 1, 3, 3, i < hp ? '#86c9b7' : '#384651');
    }
  };
  const showHeat = (x, y, balance) => {
    pixelIcon(flameIcon, x, y, { 1: '#eb8461', 2: '#ffb05d', 3: '#ffe4a0' });
    label(balance === Infinity ? '∞' : String(balance), x + 9, y - 1, 9, '#ffcb8e');
  };
  const weaponIcon = (weapon, x, y) => {
    pixelIcon(weaponIcons[weapon.mode], x, y, { 1: weapon.accent, 2: '#f5e8d2' });
  };
  const clip = (x, y, w, height, draw) => {
    c.save();
    c.beginPath();
    c.rect(x, y, w, Math.max(0, height));
    c.clip();
    draw();
    c.restore();
  };
  const scrollIndicator = (x, top, visible, length, position) => {
    if (length <= visible) return;
    const thumb = Math.max(10, visible * visible / length);
    rect(x, top, 1, visible, '#263543');
    rect(x, top + (visible - thumb) * position / (length - visible), 1, thumb, '#7a99a5');
  };
  const drawDemoSetup = () => {
    const setup = g.demoSetup;
    const { top, tabs, list, controls, buttons } = demoLayout(h, g.top);
    const button = (text, x, y, w, size, active = false) => {
      soft(x, y, w, 22, 2, active ? '#75bba6' : '#2b3e4c');
      label(text, x + w / 2, y + 6, size, active ? '#102b2c' : '#d9e7ec', 'center');
    };
    rect(0, 0, WIDTH, h, '#090e16dc');
    card(10, top, 172, 292);
    label('Demo 关卡', 16, top + 7, 15, '#ecf2ee');
    label('金币 ∞  ·  火气 ∞', 176, top + 14, 8, '#f5cb97', 'right');
    button('武器 ' + setup.weapons.length + '/2', 16, tabs, 78, 9, setup.tab === 'weapons');
    button('敌人设置', 98, tabs, 78, 9, setup.tab === 'enemies');

    if (setup.tab === 'weapons') {
      for (let slot = 0; slot < demoWeaponPageSize; slot++) {
        const index = setup.page * demoWeaponPageSize + slot;
        const x = slot % 2 ? 98 : 16;
        const y = list + Math.floor(slot / 2) * 38;
        const weapon = index === flameDemoIndex ? flameWeapon : weaponFor(index);
        const selected = setup.weapons.includes(index);
        soft(x, y, 78, 34, 2, selected ? '#345c5d' : '#23333f');
        if (selected) rect(x + 1, y + 3, 2, 28, '#a5dbbe');
        weaponIcon(weapon, x + 35, y + 5);
        label(weapon.name, x + 39, y + 16, 8, '#e1eced', 'center');
        if (selected) label('已选', x + 39, y + 25, 6, '#b5e2ce', 'center');
      }
      button('‹', 16, controls, 27, 11);
      button('›', 49, controls, 27, 11);
      label('第 ' + (setup.page + 1) + ' 页', 82, controls + 6, 8, '#abc0cd');
      button('Lv.' + setup.level + ' ↻', 132, controls, 44, 8);
    } else {
      const boss = bossIndexAt(setup.floor);
      button('−', 16, list, 29, 12);
      button('+', 147, list, 29, 12);
      label('第 ' + setup.floor + ' 关', 96, list + 2, 11, '#e5efed', 'center');
      if (boss) label(bossProfiles[(boss - 1) % 3].name, 96, list + 15, 7, '#e99d8e', 'center');
      button(setup.useFloor ? '该关全部敌人 · 点此自选' : '自选敌人 · 点此恢复该关', 16, list + 31, 160, 8, setup.useFloor);
      if (setup.useFloor) {
        label('使用该关的员工组合和正式 Boss', 96, list + 69, 8, '#acc4cc', 'center');
      } else {
        for (let i = 0; i < crewNames.length + bossProfiles.length; i++) {
          const isCrew = i < crewNames.length;
          const id = isCrew ? i : i - crewNames.length + 1;
          const name = isCrew ? crewNames[id] : bossProfiles[id - 1].name;
          const selected = (isCrew ? setup.kinds : setup.bosses).includes(id);
          button(name, i % 2 ? 98 : 16, list + 59 + Math.floor(i / 2) * 27, 78, 7, selected);
        }
      }
    }

    const ready = setup.weapons.length === 2 && (setup.useFloor || setup.kinds.length || setup.bosses.length);
    button('返回', 16, buttons, 64, 9);
    button(ready ? '开始 Demo' : setup.weapons.length < 2 ? '请选择两把武器' : '请选择敌人', 88, buttons, 88, 9, Boolean(ready));
  };

  const drawStatusBar = () => {
    const energyX = 7;
    const energyWidth = 35;
    const heatWidth = 32;
    const heatX = energyX + energyWidth + 4;
    card(energyX, g.top, energyWidth, menuButton.h);
    showEnergy(energyX + 5, midTop - 2, g.hp);
    card(heatX, g.top, heatWidth, menuButton.h);
    showHeat(heatX + 5, midTop - 4, g.heat);
    if (g.heatGainTime > 0) label('+' + g.heatGain, heatX + heatWidth - 2, g.top + menuButton.h + 1, 7, '#f6b678', 'right');
    drawMenuButton();
  };
  const bottom = h - g.bottomInset;
  if (g.mode === 'play') {
    const shade = c.createLinearGradient(0, 0, 0, g.top + 52);
    shade.addColorStop(0, '#070c13ed');
    shade.addColorStop(1, '#070c1300');
    rect(0, 0, WIDTH, g.top + 52, shade);
    drawStatusBar();
    const boss = g.demo ? g.enemies.find(e => e.boss && e.active && e.hp > 0) : g.boss;
    if (boss?.hp > 0) {
      card(23, g.top + 28, 146, 22);
      label(boss.name, 30, g.top + 31, 8, '#ffc1b8');
      label(boss.weapon.name + ' Lv.' + boss.weaponLevel, 163, g.top + 31, 7, '#d9c9ef', 'right');
      rect(30, g.top + 42, 132, 3, '#583346');
      rect(30, g.top + 42, 132 * boss.hp / boss.maxHp, 3, '#e97578');
    } else {
      const status = g.liftReady ? '电梯已开门' : g.camera > 0 ? '↑ 电梯'
        : '剩余 ' + g.remainingEnemies + ' · 电梯封锁';
      card(51, g.top + 28, 90, 12);
      label(status, 96, g.top + 30, 8, g.liftReady ? '#9effca' : '#c5b493', 'center');
    }

    if (g.demo) {
      card(8, g.top + 53, 41, 12);
      label('金币 ∞', 28, g.top + 55, 7, '#f1cd96', 'center');
    }

    const lowerShade = c.createLinearGradient(0, bottom - 82, 0, h);
    lowerShade.addColorStop(0, '#080d1500');
    lowerShade.addColorStop(1, '#080d15d1');
    rect(0, bottom - 82, WIDTH, h - bottom + 82, lowerShade);
    for (const [offset, index] of g.equipped.entries()) {
      const slot = weaponSlots[offset];
      const weapon = g.demo && index === flameDemoIndex ? flameWeapon : weaponFor(index);
      const active = g.weapon === index;
      const x = slot.x;
      const y = bottom - slot.offset;
      const radius = active ? slot.r : slot.r - 2;
      const accent = active ? '#a1d5df' : '#6e8091';
      c.beginPath();
      c.arc(x, y, radius, 0, Math.PI * 2);
      c.fillStyle = active ? '#253746ed' : '#17222dee';
      c.fill();
      c.strokeStyle = accent;
      c.lineWidth = active ? 1.25 : 0.7;
      c.stroke();
      weaponIcon(weapon, x - 4, y - 7);
      label('Lv.' + g.upgrades[index], x, y + 3, 7, active ? '#c8e7ea' : '#a0aebb', 'center');
      label(weapon.name, x, y + 17, 7, active ? '#dce8ec' : '#a8b3bf', 'center');
    }
  }
  if (g.mode === 'play') return;
  if (g.mode === 'demoSetup') {
    drawDemoSetup();
    return;
  }
  const mid = h / 2;
  const paused = g.mode === 'paused';
  const mode = paused ? g.resumeMode : g.mode;
  if (mode === 'upgrade' || mode === 'lift') {
    const adjusting = mode === 'upgrade';
    const leaving = !adjusting && g.liftLeg === 'exit';
    const duration = leaving ? LIFT_EXIT_DURATION : LIFT_DURATION;
    const progress = adjusting ? 1 : Math.max(0, Math.min(1, 1 - g.liftTime / duration));
    const dockY = mid - 13;
    const glide = leaving ? progress * progress : 1 - (1 - progress) ** 3;
    const cabinY = adjusting ? dockY : leaving
      ? dockY + (h + 43 - dockY) * glide : -43 + (dockY + 43) * glide;
    const shaft = c.createLinearGradient(64, 0, 128, 0);
    shaft.addColorStop(0, '#0c111a');
    shaft.addColorStop(0.49, '#1a2633');
    shaft.addColorStop(1, '#0c111a');
    rect(0, 0, WIDTH, h, '#0a1119');
    rect(64, 0, 64, h, shaft);
    rect(63, 0, 2, h, '#253341');
    rect(127, 0, 2, h, '#253341');
    for (const x of [68, 124]) {
      rect(x, 0, 2, h, '#344557');
      rect(x + 2, 0, 1, h, '#151f2c');
      for (let y = -21; y < h; y += 24) rect(x - 2, y, 6, 2, '#485a68');
    }
    for (const x of [89, 101]) rect(x, 0, 2, Math.max(0, cabinY - 26), '#657381');

    c.save();
    c.translate(96, 0);
    c.scale(0.79, 1);
    c.translate(-96, 0);
    soft(61, cabinY - 27, 70, 56, 4, '#080d14');
    soft(63, cabinY - 29, 66, 55, 4, '#65778b');
    soft(65, cabinY - 27, 62, 51, 3, '#25323f');
    rect(67, cabinY - 22, 58, 38, '#171f2a');
    rect(70, cabinY - 20, 52, 3, '#a9c9cc');
    rect(68, cabinY + 13, 56, 7, '#47545f');
    rect(69, cabinY + 14, 54, 1, '#69818c');
    rect(115, cabinY - 11, 5, 12, '#334653');
    rect(116, cabinY - 9, 3, 2, '#93dbb3');
    rect(116, cabinY - 5, 3, 1, '#688694');
    drawReferenceActor(c, {
      ...g.player, x: 96, y: cabinY + 8, angle: Math.PI / 2,
    }, { ...g, walking: 0, hurt: 0 }, true, false);
    const gap = adjusting ? 48 : leaving ? 48 * Math.max(0, 1 - progress * 4)
      : 27 * Math.max(0, (progress - 0.68) / 0.32) + 21;
    const doorWidth = (52 - gap) / 2;
    if (doorWidth > 0) {
      for (const x of [70, 122 - doorWidth]) {
        rect(x, cabinY - 16, doorWidth, 29, '#4a647479');
        rect(x, cabinY - 16, 1, 29, '#9db3bf');
      }
    }
    rect(64, cabinY + 21, 64, 3, '#acbec5');
    rect(78, cabinY - 27, 36, 3, adjusting ? '#9dd5bb' : '#96b5c4');
    c.restore();

    drawStatusBar();
    if (!adjusting) {
      card(69, g.top + menuButton.h + 6, 54, 16);
      label('↓ 电梯下行', 96, g.top + menuButton.h + 10, 8, '#bdcfdd', 'center');
    }

    if (adjusting) {
      const layout = liftLayout(h);
      const visibleHeight = layout.listEnd - layout.listTop;
      card(5, layout.top, 57, layout.listEnd - layout.top + 3);
      label('武器', 10, layout.top + 4, 10, '#dceae8');
      label('装备 ' + g.equipped.length + '/2', 57, layout.top + 15, 7, '#92c7b9', 'right');
      clip(6, layout.listTop, 54, visibleHeight, () => {
        for (let index = 0; index < g.unlockedCount; index++) {
          const y = layout.listTop + index * armoryRow - g.armoryScroll;
          if (y + armoryRow < layout.listTop || y >= layout.listEnd) continue;
          const weapon = weaponFor(index);
          const level = g.upgrades[index];
          const maxed = level >= MAX_WEAPON_LEVEL;
          const cost = maxed ? 0 : upgradeCost(level);
          const equipped = g.equipped.includes(index);
          soft(6, y, 54, 44, 2, equipped ? '#263d44' : '#202c39');
          weaponIcon(weapon, 9, y + 4);
          label(weapon.name, 19, y + 2, 7, '#dfe9ed');
          label('Lv.' + level, 57, y + 9, 6, '#aac5cc', 'right');
          const controls = [
            { x: 7, w: 25, y: 16, text: equipped ? '卸下' : '装备', enabled: equipped || g.equipped.length < 2 },
            { x: 34, w: 25, y: 16, text: '初始化', enabled: level > 1 },
            { x: 7, w: 52, y: 30, text: maxed ? '已满级' : '升级 · ' + cost, enabled: !maxed && g.heat >= cost },
          ];
          for (const control of controls) {
            soft(control.x, y + control.y, control.w, 12, 2, control.enabled ? '#3c5960' : '#26313f');
            label(control.text, control.x + control.w / 2, y + control.y + 3, 7,
              control.enabled ? '#e2f0eb' : '#7d8b99', 'center');
          }
        }
      });
      scrollIndicator(60, layout.listTop, visibleHeight, g.unlockedCount * armoryRow, g.armoryScroll);

      const actions = [
        { label: g.equipped.length ? '↓ 继续下一关' : '请装备武器', bg: g.equipped.length ? '#9bd4bf' : '#25323f',
          ink: g.equipped.length ? '#172e32' : '#8293a3' },
        { label: g.adUpgradeUsed ? '加速已使用' : '广告升级 +1', bg: '#35475d', ink: '#c7dbe6' },
        { label: '退出到主界面', bg: '#263340', ink: '#d5b6b0' },
      ];
      for (const [i, action] of actions.entries()) {
        const y = layout.actionsY + i * 24;
        soft(67, y, 58, 21, 2, action.bg);
        label(action.label, 96, y + 6, 8, action.ink, 'center');
      }
      if (g.newWeapon) label('获得 ' + g.newWeapon + ' Lv.1', 96, layout.actionsY + 76, 7, '#f0ca93', 'center');

      if (g.adSelecting && !paused) {
        rect(0, 0, WIDTH, h, '#090f18ac');
        card(10, layout.adY, 172, 83);
        label('选择武器升一级', 17, layout.adY + 7, 10, '#f1f3ef');
        label('关闭', 164, layout.adY + 8, 8, '#adbdcb', 'center');
        clip(16, layout.adY + 23, 160, 54, () => {
          for (let index = 0; index < g.unlockedCount; index++) {
            const x = 16 + index * adCardWidth - g.adScroll;
            if (x + adCardWidth <= 16 || x >= 176) continue;
            const weapon = weaponFor(index);
            const level = g.upgrades[index];
            const maxed = level >= MAX_WEAPON_LEVEL;
            soft(x + 2, layout.adY + 23, 44, 50, 3, maxed ? '#262e3c' : '#334c56');
            weaponIcon(weapon, x + 20, layout.adY + 31);
            label(weapon.name, x + 24, layout.adY + 43, 7, '#e2e9ee', 'center');
            label(maxed ? '已满级' : 'Lv.' + level + ' → ' + (level + 1), x + 24, layout.adY + 55, 7,
              maxed ? '#8593a0' : '#b8e5d5', 'center');
          }
        });
      }
    }
    if (!paused) return;
  }
  rect(0, 0, WIDTH, h, '#080d15ba');
  if (paused) {
    card(23, mid - 57, 146, 124);
    rect(29, mid - 49, 2, 15, '#9bd4bf');
    label('暂停', 36, mid - 48, 15, '#eef4f4');
    label('火气 ' + (g.demo ? '∞' : g.heat), 155, mid - 44, 8, '#ffc28b', 'right');
    rect(37, mid - 26, 118, 1, '#435568');
    for (const [i, button] of pauseActions.entries()) {
      const y = mid + button.offset;
      soft(37, y, 118, 23, 3, i ? '#2b3948' : '#9bd4bf');
      label(['▶', '≈', '×'][i], 46, y + 6, 9, i === 2 ? '#d3a3a0' : i ? '#afc4d0' : '#1e3c40');
      label(button.label, 61, y + 6, 10, i ? '#e4e9ed' : '#172e32');
      if (i === 1) {
        const active = g.hapticsEnabled;
        soft(126, y + 6, 20, 11, 5, active ? '#427c73' : '#425160');
        soft(active ? 136 : 128, y + 7, 8, 9, 4, active ? '#c9e9dd' : '#91a1b0');
      }
    }
    return;
  }
  if (g.mode === 'over') {
    card(20, mid - 57, 152, 130);
    rect(27, mid - 48, 2, 21, '#ed9e88');
    label('下班失败', 34, mid - 49, 15, '#ffe8de');
    label('在第 ' + g.level + ' 关倒下', 34, mid - 29, 8, '#abc0d0');
    const options = ['从第 ' + g.checkpoint.level + ' 关重试', '从当前关重试', '退出到主界面'];
    for (const [i, offset] of failureButtons.entries()) {
      const y = mid + offset;
      soft(27, y, 138, 24, 3, i === 0 ? '#a0d6c4' : '#283545');
      label(options[i], 34, y + 7, 9, i === 0 ? '#172e32' : i === 1 ? '#c4d8eb' : '#e4e9ed');
      if (i === 1) {
        soft(132, y + 5, 26, 14, 2, '#364454');
        label('广告', 145, y + 8, 7, '#b6cadd', 'center');
      }
    }
    return;
  }
  card(16, mid - 73, 160, 172);
  rect(16, mid - 73, 160, 2, GOLD);
  label('火拼下班路', 96, mid - 57, 22, GOLD, 'center');
  const resume = g.storySave;
  const subtitle = g.demoNotice || (resume ? '已存档 · 第 ' + resume.run.level + ' 关' : '拖动屏幕移动');
  label(subtitle, 96, mid - 17, 9, '#acc6cc', 'center');

  const menu = [
    { label: resume ? '继续游戏' : '开始游戏', color: '#82cbb2', ink: INK },
    { label: '新游戏', color: '#30475a', ink: WHITE },
    { label: 'Demo 关卡', color: '#30475a', ink: WHITE },
  ];
  for (const [i, item] of menu.entries()) {
    const y = mid + titleButtons[i];
    soft(35, y, 122, 24, 3, item.color);
    label(item.label, 96, y + 6, 10, item.ink, 'center');
  }
}
