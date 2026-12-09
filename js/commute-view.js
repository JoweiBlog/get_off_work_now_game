import { drawFlames, drawFlameFog, drawFlameSparks } from './flame-fan.js';
import { drawElectric, drawShock, shockOpacity } from './electric-arc.js';
import { drawCryo, drawFrozenShell, drawChillTint } from './cryo-mist.js';
import { STORY_WEAPON_LIMIT, WEAPON_COUNT, bossIndexAt, bossProfiles, crewNames, storyWeaponLimit, upgradeCost, weaponFor } from './balance.js';
import { drawReferenceFloor, drawReferenceProp, drawReferenceActor, drawReferenceElevator } from './office-art.js';
import { WIDTH, materials } from './office.js';
import { PLAYER_HEARTS, weaponSlots, LIFT_DURATION, LIFT_EXIT_DURATION, failureButtons, pauseActions,
  armoryRow, adCardWidth, demoLayout, liftLayout, showAdTestButtons } from './ui-layout.js';
import { drawElevatorShaft, paintTitle } from './title-view.js';

const warningPulse = delay => 0.65 + 0.35 * Math.cos(delay * Math.PI * 5);
const INK = '#101522';
const WHITE = '#fff2d6';
const GOLD = '#ffcc72';

const energyIcon = ['.11.', '1221', '1221', '1111'];
const flameIcon = ['...1..', '..11..', '..121.', '.12211', '112221', '122321', '.1331.', '..11..'];
const weaponIcons = {
  staple: ['..1111..', '.112211.', '111111..', '1.......', '1111111.'],
  beam: ['.11111..', '112211..', '11212111', '111111..', '.1..1...'],
  flame: ['...1....', '..11.1..', '.11211..', '1122211.', '.11111..'],
  electric: ['....11..', '...11...', '.111111.', '...11...', '..11....'],
  cryo: ['..1111..', '.122221.', '12222221', '.122221.', '..1111..'],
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
  if (['title', 'settings', 'resetConfirm', 'complete'].includes(g.mode)) {
    paintTitle(g, rect, label);
    return;
  }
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
  drawReferenceFloor(c, g.rooms, g.camera, h, g.floorLength);

  for (const pool of g.puddles) {
    if (!visible(pool.y, pool.radius)) continue;
    const spread = Math.min(1, (6 - pool.life) / 0.45);
    const opacity = Math.min(1, pool.life / 1.4);
    c.save();
    c.globalAlpha *= opacity;
    for (let i = -2; i <= 2; i++) {
      const radius = pool.radius * (0.34 - Math.abs(i) * 0.045) * spread;
      const x = pool.x + i * pool.radius * 0.21 * spread;
      const y = pool.y + Math.cos(i * 1.85) * 8 * spread;
      soft(x - radius, y - radius * 0.45, radius * 2, radius * 0.9, 3, '#79c8e154');
      if (radius > 3) rect(x - radius * 0.5, y, radius, 1, '#c4ebf26a');
    }
    c.restore();
  }

  // Draw ash behind every intact prop, including new obstacles on the same tile.
  for (const b of g.solids) {
    if (b.hp || b.ice || !visible(b.y, b.h)) continue;
    const base = b.y + b.h * 0.75;
    soft(b.x + b.w * 0.13, base - 2, b.w * 0.74, 5, 2, '#8c8b961c');
    for (let i = 0; i < 6; i++) {
      const offset = ((b.x * 11 + b.y * 7 + i * 13) % 19) / 19;
      rect(b.x + 1 + (b.w - 3) * offset, base - (i % 3) + (i % 2), 1 + i % 2, 1,
        i % 2 ? '#a6a3aa2e' : '#817d8729');
    }
  }
  for (const b of g.solids) {
    if (!b.hp || !visible(b.y, b.h)) continue;
    const m = materials[b.type];
    drawReferenceProp(c, b, time);
    if (g.level === 4 && !g.demo && b.projectionCover && !b.flameCover &&
        b.y > g.camera + g.top + 60 && b.y < g.camera + h - 35) {
      label('投影可穿透', b.x + b.w / 2, b.y - 11, 6, '#bcdeec', 'center');
    }
    if (!b.ice && b.flash > 0) rect(b.x, b.y, b.w, Math.min(3, b.h), '#fff1b5');
    if (!b.ice && b.hp < m.hp) {
      line(b.x + 2, b.y + 2, b.x + 4, b.y + 5, 1, INK);
      line(b.x + 4, b.y + 5, b.x + 2, b.y + 7, 1, INK);
      if (b.hp < m.hp / 2) {
        line(b.x + 4, b.y + 5, b.x + b.w - 1, b.y + b.h - 2, 1, INK);
        line(b.x + b.w - 3, b.y + 2, b.x + b.w - 5, b.y + 4, 1, '#352c37');
      }
    }
  }

  // Dim the far field without obscuring moving targets or the firing lane.
  for (const block of g.fallingProps) {
    if (!visible(block.y, 70)) continue;
    const { x, y, w, h, time: remaining } = block;
    const urgency = Math.max(0, 1 - remaining / 1.05);
    const warning = block.ice ? '#a8e8fb' : '#e9c48b';
    c.save();
    const stride = 2 + (1 - urgency) * 6;
    c.globalAlpha *= 0.28 + urgency * 0.35;
    rect(x, y, w, h, block.ice ? '#62bed9' : '#ba8642');
    c.globalAlpha = 0.72 + urgency * 0.25;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const cornerX = x + (sx > 0 ? w : 0) + sx * stride;
      const cornerY = y + (sy > 0 ? h : 0) + sy * stride;
      line(cornerX, cornerY, cornerX - sx * 5, cornerY, 1, warning);
      line(cornerX, cornerY, cornerX, cornerY - sy * 4, 1, warning);
    }
    const cx = x + w / 2;
    const cy = y + h / 2;
    line(cx - 3, cy - 2, cx, cy + 1, 1, warning);
    line(cx, cy + 1, cx + 3, cy - 2, 1, warning);
    c.restore();
    if (remaining < 0.34) {
      const altitude = 72 * remaining / 0.34;
      c.save();
      c.globalAlpha *= 0.5;
      line(x + w / 2, y - altitude - h, x + w / 2, y - altitude - h - 15, 1, warning);
      c.restore();
      drawReferenceProp(c, { ...block, y: y - altitude }, time);
    }
  }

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
        const pulse = warningPulse(hazard.delay);
        rect(0, -width / 2, length, width, `rgba(185,161,255,${0.09 + pulse * 0.28})`);
        rect(0, -width / 2, length, 1, `rgba(215,195,255,${pulse})`);
        rect(0, width / 2, length, 1, `rgba(215,195,255,${pulse})`);
        const phase = Math.floor(g.last / 21) % 14;
        for (let x = phase; x < length; x += 14) rect(x, 0, Math.min(6, length - x), 1, '#f6e2ff');
      } else {
        const pulse = Math.min(1, hazard.time * 3.8);
        const glow = c.createLinearGradient(0, -width / 2, 0, width / 2);
        glow.addColorStop(0, '#8b73ff00');
        glow.addColorStop(0.3, color + '82');
        glow.addColorStop(0.5, '#b2b2eaa0');
        glow.addColorStop(0.7, secondary + '82');
        glow.addColorStop(1, '#8b73ff00');
        rect(0, -width / 2, length, width, glow);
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
  for (const shot of g.crewShots) {
    line(shot.x - shot.dx * 5, shot.y - shot.dy * 5, shot.x, shot.y, 2, '#ffb64d');
    rect(shot.x, shot.y, 2, 2, '#fff5c3');
  }
  drawCryo(c, g.cryoMists);
  for (const e of g.enemies) {
    if (!e.active || !visible(e.y)) continue;
    if (e.hp > 0 && e.aim) {
      for (let step = 10; step <= 34; step += 6) {
        const x = e.x + e.aim.dx * step;
        const y = e.y + e.aim.dy * step;
        if (g.wallAt(x, y)) break;
        rect(x, y, 2, 2, '#ffcd77');
      }
      label('!', e.x, e.y - 23, 9, '#ffcd77', 'center');
    }
    if (e.shock) {
      if (e.shock.remaining > 0) {
        c.save();
        c.globalAlpha *= shockOpacity(e);
        const amplitude = e.shock.remaining / e.shock.duration;
        c.translate(Math.sin(time * 165) * amplitude * 2.8, Math.cos(time * 132) * amplitude);
        drawReferenceActor(c, e, g, false);
        drawShock(c, e, time);
        c.restore();
      }
      continue;
    }
    if (!e.hp) continue;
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
    if (e.entry === 'return' && e.arrival) {
      c.save();
      c.globalAlpha *= Math.min(1, (e.y - e.arrival.y + 24) / 12);
      drawReferenceActor(c, e, g, false);
      c.restore();
    } else {
      drawReferenceActor(c, e, g, false);
    }
    if (e.frozen > 0) drawFrozenShell(c, e, time);
    else if (e.chill > 0) drawChillTint(c, e);
    if (e.boss) {
      rect(e.x + 5, e.y - 4, 6, 4, '#222a36');
      rect(e.x + 9, e.y - 3, 2, 2, e.weapon.accent);
      if (e.action) rect(e.x + 10, e.y - 4, 2, 3, '#fff2dc');
    }
    if (e.stun > 0.09) rect(e.x - 1, e.y - 9, 3, 2, GOLD);
  }

  drawFlames(c, g.flameFans, g.scorches, time, warningPulse);
  drawElectric(c, g.electricShots, warningPulse);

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
        if (main.iceAt !== undefined && y < main.iceAt) {
          c.save();
          c.globalAlpha *= 0.5;
          line(x, y, xNext, y + 2, 1, color);
          c.restore();
        } else line(x, y, xNext, y + 2, 1, color);
      }
      c.restore();
    };

    spiral(false);
    const drawLane = (lane, start, end, alpha) => {
      if (start <= end) return;
      const { end: beamEnd } = lane;
      const fullLength = lane.y - beamEnd;
      const length = start - end;
      c.save();
      c.globalAlpha *= (0.55 + rise * 0.35) * fade * alpha;
      if (lane.main) {
        const haze = lane.width / 2 + 2;
        const glow = c.createLinearGradient(lane.x - haze, 0, lane.x + haze, 0);
        glow.addColorStop(0, '#74b6fd00');
        glow.addColorStop(0.5, '#84c5f9cf');
        glow.addColorStop(1, '#74b6fd00');
        rect(lane.x - haze, end, haze * 2, length, glow);
        rect(lane.x - lane.width / 2, end, lane.width, length, '#6c9ed788');
        rect(lane.x - 1, end, 2, length, '#b9eaff');
        if (elapsed < 0.16 && end === beamEnd) rect(lane.x - 1, end, 3, Math.min(length, 5), '#d4f0fc');
      } else {
        const color = colors[lane.tint];
        const fringe = Math.min(0.28, Math.max(0.12, 15 / fullLength));
        const taper = c.createLinearGradient(0, beamEnd, 0, lane.y);
        taper.addColorStop(0, color + '18');
        taper.addColorStop(fringe, color);
        taper.addColorStop(1 - fringe, color);
        taper.addColorStop(1, color + '18');
        rect(lane.x, end, 1, length, taper);
      }
      c.restore();
    };
    for (const lane of beam.lanes) {
      const boundary = lane.iceAt === undefined ? lane.end : Math.max(lane.end, lane.iceAt);
      drawLane(lane, lane.y, boundary, 1);
      drawLane(lane, boundary, lane.end, 0.5);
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
          const intensity = (lane.iceAt !== undefined && y < lane.iceAt) ||
            (main.iceAt !== undefined && y < main.iceAt) ? 0.5 : 1;
          c.globalAlpha = fade * (0.48 + rise * 0.38) * intensity;
          rect(x, y, 1, length, color);
          if (beam.tier >= 5 && y + length + 3 < bottom) {
            rect(x + direction, y + length + 2, 1, 1, color);
          }

          // Short pulses between the beams echo the Boss's laser core and halo.
          if (i === 0 && gap >= 5) {
            const pulseX = Math.round((main.x + lane.x) / 2);
            const pulseLength = Math.min(7 + beam.tier, bottom - y);
            c.globalAlpha = fade * 0.30 * intensity;
            rect(pulseX - 1, y, 3, pulseLength, color);
            c.globalAlpha = fade * (0.52 + rise * 0.20) * intensity;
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
      if (pulse.kind === 'ice') {
        rect(pulse.x - 1, pulse.y - 1, 3, 2, '#d5f5ff');
        continue;
      }
      if (pulse.kind === 'phase') {
        line(pulse.x - 6, pulse.y + 1, pulse.x + 6, pulse.y - 4, 1, '#88f8ff');
        rect(pulse.x - 2, pulse.y - 2, 5, 2, '#e7fcff');
        continue;
      }
      const size = pulse.kind === 'stop' ? 6 : 3;
      rect(pulse.x - size, pulse.y, size * 2 + 1, 1, '#a3cffa');
      rect(pulse.x, pulse.y - 2, 2, 4, '#c0def4');
    }
    c.restore();
  };

  for (const beam of g.beams) drawProjection(beam);

  for (const effect of g.impacts) {
    if (effect.explosion) {
      const age = 1 - effect.life / 0.38;
      const radius = effect.radius * (0.18 + age * 0.82);
      c.save();
      c.globalAlpha *= 1 - age;
      const flare = c.createRadialGradient(effect.x, effect.y, 0, effect.x, effect.y, radius);
      flare.addColorStop(0, '#fff7cf');
      flare.addColorStop(0.35, '#ffb279a6');
      flare.addColorStop(1, '#a04e3800');
      rect(effect.x - radius, effect.y - radius, radius * 2, radius * 2, flare);
      for (let i = 0; i < 16; i++) {
        const angle = i * Math.PI / 8;
        rect(effect.x + Math.cos(angle) * radius, effect.y + Math.sin(angle) * radius,
          2, 1, '#ffb174');
      }
      c.restore();
      continue;
    }
    if (effect.steam) {
      const age = 1 - effect.life / 0.72;
      for (let i = -2; i <= 2; i++) {
        const x = effect.x + i * effect.scale * (3 + age * 5) + Math.sin(age * 7 + i) * 3;
        const y = effect.y - (4 + Math.abs(i)) * age * 5;
        const radius = effect.scale * (5 + age * 10);
        const vapor = c.createRadialGradient(x, y, 0, x, y, radius);
        vapor.addColorStop(0, 'rgba(240,251,255,' + (1 - age) * 0.64 + ')');
        vapor.addColorStop(1, '#c4e8f500');
        rect(x - radius, y - radius, radius * 2, radius * 2, vapor);
      }
      continue;
    }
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
    label('火气 ∞', 176, top + 14, 8, '#f5cb97', 'right');
    button('武器 ' + setup.weapons.length + '/2', 16, tabs, 78, 9, setup.tab === 'weapons');
    button('敌人设置', 98, tabs, 78, 9, setup.tab === 'enemies');

    if (setup.tab === 'weapons') {
      for (let index = 0; index < WEAPON_COUNT; index++) {
        const slot = index;
        const x = slot % 2 ? 98 : 16;
        const y = list + Math.floor(slot / 2) * 38;
        const weapon = weaponFor(index);
        const selected = setup.weapons.includes(index);
        soft(x, y, 78, 34, 2, selected ? '#345c5d' : '#23333f');
        if (selected) rect(x + 1, y + 3, 2, 28, '#a5dbbe');
        weaponIcon(weapon, x + 35, y + 5);
        label(weapon.name, x + 39, y + 16, 8, '#e1eced', 'center');
        if (selected) label('已选', x + 39, y + 25, 6, '#b5e2ce', 'center');
      }
      button('Lv.' + setup.level + ' ↻', 132, controls, 44, 8);
    } else {
      const boss = bossIndexAt(setup.floor);
      button('−', 16, list, 29, 12);
      button('+', 147, list, 29, 12);
      label('第 ' + setup.floor + ' 层', 96, list + 2, 11, '#e5efed', 'center');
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
      const bossHud = g.top + Math.max(28, g.menuButton.h + 4);
      card(23, bossHud, 146, 22);
      label(boss.name, 30, bossHud + 3, 8, '#ffc1b8');
      label(boss.weapon.name + ' Lv.' + boss.weaponLevel, 163, bossHud + 3, 7, '#d9c9ef', 'right');
      rect(30, bossHud + 14, 132, 3, '#583346');
      rect(30, bossHud + 14, 132 * boss.hp / boss.maxHp, 3, '#e97578');
    } else {
      const status = g.liftReady ? '电梯已开门' : g.camera > 0 ? '↑ 电梯'
        : '剩余 ' + g.remainingEnemies + ' · 电梯封锁';
      card(51, g.top + 28, 90, 12);
      label(status, 96, g.top + 30, 8, g.liftReady ? '#9effca' : '#c5b493', 'center');
    }

    const lowerShade = c.createLinearGradient(0, bottom - 82, 0, h);
    lowerShade.addColorStop(0, '#080d1500');
    lowerShade.addColorStop(1, '#080d15d1');
    rect(0, bottom - 82, WIDTH, h - bottom + 82, lowerShade);
    for (const [offset, index] of g.equipped.entries()) {
      const slot = weaponSlots[offset];
      const weapon = weaponFor(index);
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
    drawElevatorShaft(g, rect, 0, 0, cabinY + 22);

    drawStatusBar();
    if (!adjusting) {
      card(69, g.top + menuButton.h + 6, 54, 16);
      label('↓ 电梯下行', 96, g.top + menuButton.h + 10, 8, '#bdcfdd', 'center');
    }

    if (adjusting) {
      const layout = liftLayout(h);
      const floorLimit = storyWeaponLimit(g.level);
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
          const maxed = level >= floorLimit;
          const cost = maxed ? 0 : upgradeCost(level);
          const equipped = g.equipped.includes(index);
          soft(6, y, 54, 44, 2, equipped ? '#263d44' : '#202c39');
          weaponIcon(weapon, 9, y + 4);
          label(weapon.name, 19, y + 2, 7, '#dfe9ed');
          label('Lv.' + level, 57, y + 9, 6, '#aac5cc', 'right');
          const controls = [
            { x: 7, w: 25, y: 16, text: equipped ? '卸下' : '装备', enabled: equipped || g.equipped.length < 2 },
            { x: 34, w: 25, y: 16, text: '初始化', enabled: level > 1 },
            { x: 7, w: 52, y: 30, text: maxed ? (level >= STORY_WEAPON_LIMIT ? '已满级' : '本层上限')
              : '升级 · ' + cost, enabled: !maxed && g.heat >= cost },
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
        { label: g.equipped.length ? (bossIndexAt(g.level) ? '↓ 进入下一关' : '↓ 继续下一层') : '请装备武器',
          bg: g.equipped.length ? '#9bd4bf' : '#25323f',
          ink: g.equipped.length ? '#172e32' : '#8293a3' },
        ...(showAdTestButtons ? [{ label: g.adUpgradeUsed ? '加速已使用' :
          g.upgrades.every(level => level >= floorLimit) ? '已达本层上限' : '广告升级 +1',
          bg: '#35475d', ink: '#c7dbe6' }] : []),
        { label: '退出到主界面', bg: '#263340', ink: '#d5b6b0' },
      ];
      for (const [i, action] of actions.entries()) {
        const y = layout.actionsY + i * 24;
        soft(67, y, 58, 21, 2, action.bg);
        label(action.label, 96, y + 6, 8, action.ink, 'center');
      }
      if (g.newWeapon) label('获得 ' + g.newWeapon + ' Lv.1', 96, layout.actionsY + layout.exitOffset + 28, 7, '#f0ca93', 'center');

      if (showAdTestButtons && g.adSelecting && !paused) {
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
            const maxed = level >= floorLimit;
            soft(x + 2, layout.adY + 23, 44, 50, 3, maxed ? '#262e3c' : '#334c56');
            weaponIcon(weapon, x + 20, layout.adY + 31);
            label(weapon.name, x + 24, layout.adY + 43, 7, '#e2e9ee', 'center');
            label(maxed ? (level >= STORY_WEAPON_LIMIT ? '已满级' : '本层上限') : 'Lv.' + level + ' → ' + (level + 1), x + 24, layout.adY + 55, 7,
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
    }
    return;
  }
  if (g.mode === 'over') {
    card(20, mid - 57, 152, showAdTestButtons ? 130 : 100);
    rect(27, mid - 48, 2, 21, '#ed9e88');
    label('下班失败', 34, mid - 49, 15, '#ffe8de');
    label('在第 ' + g.level + ' 层倒下', 34, mid - 29, 8, '#abc0d0');
    const options = {
      retryChapter: g.bossStart ? '从 Boss 开战时重试' : '从本关起点重试',
      retryFloor: '从当前楼层重试',
      exit: '退出到主界面',
    };
    for (const { id, offset } of failureButtons) {
      const y = mid + offset;
      const primary = id === 'retryChapter';
      soft(27, y, 138, 24, 3, primary ? '#a0d6c4' : '#283545');
      label(options[id], 34, y + 7, 9, primary ? '#172e32' : '#e4e9ed');
      if (id === 'retryFloor') {
        soft(132, y + 5, 26, 14, 2, '#364454');
        label('广告', 145, y + 8, 7, '#b6cadd', 'center');
      }
    }
    return;
  }
}
