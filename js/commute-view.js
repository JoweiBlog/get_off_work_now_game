import { MAX_WEAPON_LEVEL, upgradeCost, weaponFor } from './balance.js';
import { drawReferenceFloor, drawReferenceProp, drawReferenceActor, drawReferenceElevator } from './office-art.js';
import { WIDTH, FLOOR, materials } from './office.js';
import { PLAYER_HEARTS, weaponSlots, LIFT_DURATION, LIFT_EXIT_DURATION, failureButtons, pauseActions,
  armoryRow, adCardWidth, liftLayout } from './commute.js';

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
        glow.addColorStop(0.5, '#eee6ff');
        glow.addColorStop(0.7, secondary + '82');
        glow.addColorStop(1, '#8b73ff00');
        rect(0, -width, length, width * 2, glow);
        rect(0, -width / 3, length, width * 2 / 3, color);
        rect(0, -width / 5, length, width * 2 / 5, secondary);
        rect(0, -1.5 * pulse, length, 3 * pulse, '#fffffa');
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

  for (const b of g.bullets) {
    const trail = Math.min(b.fromY - b.y, 3 + b.level);
    rect(b.x - b.halfWidth, b.y, b.halfWidth * 2 + 1, trail, b.color + '50');
    rect(b.x - 1, b.y, 3, trail, b.color);
    rect(b.x - 1, b.y - 1, 3, 2, WHITE);
    if (b.tier === 2) rect(b.x - 2, b.y - 2, 5, 1, GOLD);
  }

  for (const beam of g.beams) {
    const age = 1 - beam.life / 0.22;
    const width = Math.max(1, Math.round(beam.width * (1 - age * 0.85)));
    const length = beam.y - beam.end;
    rect(beam.x - width * 0.7, beam.end, width * 1.4, length, beam.color + '40');
    rect(beam.x - width / 2, beam.end, width, length, beam.color);
    rect(beam.x - 1, beam.end, age < 0.4 ? 3 : 1, length, '#fffaff');
    const flare = (x, y, size) => {
      rect(x - size, y - 1, size * 2 + 1, 3, beam.color);
      rect(x - 1, y - size, 3, size * 2 + 1, beam.color);
      rect(x - 2, y - 2, 5, 5, '#fffaff');
    };
    if (beam.stamp && age < 0.55) {
      for (const p of beam.pulses) {
        rect(p.x - 8, p.y - 8, 16, 2, beam.color);
        rect(p.x - 8, p.y + 6, 16, 2, beam.color);
      }
    }
    if (age < 0.55) {
      flare(beam.x, beam.y - 3, 6 + Math.min(width, 12));
      for (const p of beam.pulses) flare(p.x, p.y, 5 + Math.min(width, 10));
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
    label(String(balance), x + 9, y - 1, 9, '#ffcb8e');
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
  const bottom = h - g.bottomInset;
  if (g.mode === 'play') {
    const shade = c.createLinearGradient(0, 0, 0, g.top + 52);
    shade.addColorStop(0, '#070c13ed');
    shade.addColorStop(1, '#070c1300');
    rect(0, 0, WIDTH, g.top + 52, shade);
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
    if (g.boss?.hp > 0) {
      card(23, g.top + 28, 146, 22);
      label(g.boss.name, 30, g.top + 31, 8, '#ffc1b8');
      label(g.boss.weapon.name + ' Lv.' + g.boss.weaponLevel, 163, g.top + 31, 7, '#d9c9ef', 'right');
      rect(30, g.top + 42, 132, 3, '#583346');
      rect(30, g.top + 42, 132 * g.boss.hp / g.boss.maxHp, 3, '#e97578');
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
    const shaft = c.createLinearGradient(36, 0, 156, 0);
    shaft.addColorStop(0, '#0c111a');
    shaft.addColorStop(0.49, '#1a2633');
    shaft.addColorStop(1, '#0c111a');
    rect(0, 0, WIDTH, h, '#0a1119');
    rect(40, 0, 112, h, shaft);
    rect(39, 0, 2, h, '#253341');
    rect(151, 0, 2, h, '#253341');
    for (const x of [52, 140]) {
      rect(x, 0, 2, h, '#344557');
      rect(x + 2, 0, 1, h, '#151f2c');
      for (let y = -21; y < h; y += 24) rect(x - 2, y, 6, 2, '#485a68');
    }
    for (const x of [89, 101]) rect(x, 0, 2, Math.max(0, cabinY - 26), '#657381');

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

    card(12, g.top, 67, 19);
    const status = adjusting ? '停靠 · 武器调整' : '↓ 电梯下行';
    label(status, 45, g.top + 6, 8, adjusting ? '#a5ddc5' : '#bdcfdd', 'center');
    drawMenuButton();

    {
      c.save();
      c.globalAlpha = adjusting ? 1 : leaving ? Math.max(0, 1 - progress * 3) : Math.min(1, progress * 3);
      const y = g.top + 23;
      card(12, y, 33, 17);
      card(49, y, 48, 17);
      showEnergy(16, y + 6, g.hp);
      showHeat(54, y + 5, g.heat);
      c.restore();
    }

    if (adjusting) {
      const layout = liftLayout(h);
      const visibleHeight = layout.listEnd - layout.listTop;
      card(10, layout.top, 107, layout.listEnd - layout.top + 3);
      card(121, layout.top, 61, layout.listEnd - layout.top + 3);
      label('武器', 15, layout.top + 5, 10, '#dceae8');
      label('已装备 ' + g.equipped.length + '/2', 111, layout.top + 6, 7, '#92c7b9', 'right');
      label('配饰', 128, layout.top + 5, 10, '#afbbca');
      clip(14, layout.listTop, 100, visibleHeight, () => {
        for (let index = 0; index < g.unlockedCount; index++) {
          const y = layout.listTop + index * armoryRow - g.armoryScroll;
          if (y + armoryRow < layout.listTop || y >= layout.listEnd) continue;
          const weapon = weaponFor(index);
          const level = g.upgrades[index];
          const maxed = level >= MAX_WEAPON_LEVEL;
          const cost = maxed ? 0 : upgradeCost(level);
          const enough = !maxed && g.heat >= cost;
          const equipped = g.equipped.includes(index);
          soft(14, y, 99, 30, 2, equipped ? '#263d44' : '#202c39');
          weaponIcon(weapon, 17, y + 5);
          label(weapon.name, 29, y + 3, 8, '#dfe9ed');
          label('Lv.' + level, 108, y + 3, 7, '#aac5cc', 'right');
          const controls = [
            { x: 15, w: 31, text: equipped ? '卸下' : '装备', enabled: equipped || g.equipped.length < 2 },
            { x: 48, w: 31, text: maxed ? '满级' : '升 ' + cost, enabled: enough },
            { x: 81, w: 31, text: '初始化', enabled: level > 1 },
          ];
          for (const control of controls) {
            soft(control.x, y + 15, control.w, 13, 2, control.enabled ? '#3c5960' : '#26313f');
            label(control.text, control.x + control.w / 2, y + 18, 7,
              control.enabled ? '#e2f0eb' : '#7d8b99', 'center');
          }
        }
      });
      scrollIndicator(114, layout.listTop, visibleHeight, g.unlockedCount * armoryRow, g.armoryScroll);
      clip(125, layout.listTop, 52, visibleHeight, () => {
        const cy = layout.listTop + 38 - g.accessoryScroll;
        label('暂无配饰', 151, cy, 8, '#7c8d9c', 'center');
      });

      soft(14, layout.buttons, 72, 23, 2, g.adUpgradeUsed ? '#2a3542' : '#40536a');
      label(g.adUpgradeUsed ? '加速已使用' : '广告升级 +1', 50, layout.buttons + 7, 9,
        g.adUpgradeUsed ? '#8c99a6' : '#e0edf5', 'center');
      soft(92, layout.buttons, 86, 23, 2, g.equipped.length ? '#9bd4bf' : '#2a3542');
      label(g.equipped.length ? '↓ 继续下行' : '请装备武器', 135, layout.buttons + 7, 9,
        g.equipped.length ? '#172e32' : '#8c99a6', 'center');
      if (g.newWeapon) label('获得 ' + g.newWeapon + ' Lv.1', 96, layout.top - 10, 7, '#f0ca93', 'center');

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
    label('火气 ' + g.heat, 155, mid - 44, 8, '#ffc28b', 'right');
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
  rect(14, mid - 56, 164, 109, '#192436');
  rect(14, mid - 56, 164, 3, GOLD);
  label('火拼下班路', 96, mid - 36, 23, GOLD, 'center');
  label('拖动屏幕移动 · 右侧换武器', 96, mid - 3, 9, WHITE, 'center');
  rect(52, mid + 18, 88, 22, '#63e1bc');
  label('点按开始', 96, mid + 23, 10, INK, 'center');
}
