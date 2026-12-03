import { MAX_WEAPON_LEVEL, bossProfiles, makeEncounter, seededRandom, upgradeCost, weaponFor } from './balance.js';
import { WIDTH, FLOOR, office, materials } from './office.js';
import { paint } from './commute-view.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const SCROLL_SPEED = 18;
export const PLAYER_HEARTS = 5;
export const LIFT_DURATION = 1.45;
export const LIFT_EXIT_DURATION = 1.05;
const hapticsKey = 'commute-haptics';
export const failureButtons = [-17, 13, 43];
export const pauseActions = [
  { label: '继续游戏', offset: -20 },
  { label: '命中振动', offset: 8 },
  { label: '退出本局', offset: 36 },
];
const supervisorLines = ['都来帮一下！', '这事现在就办！', '把项目组叫来！'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const weaponSlots = [165, 128].map(x => ({ x, offset: 28, r: 16 }));
export const armoryRow = 33;
export const adCardWidth = 48;
export function liftLayout(height) {
  const top = height / 2 + 26;
  return { top, listTop: top + 18, listEnd: height - 47, buttons: height - 39,
    adY: height / 2 - 38 };
}
const chatter = ['这事得你处理', '找你有事', '来对一下需求', '就占你五分钟', '下班前给我', '顺手改一下', '客户在等', '拉个会吧'];
const debris = {
  wall: [26, 1.1, 5, '#c4cfdf'],
  workstation: [28, 1.12, 4, '#9eeeff'],
  cartons: [25, 0.9, 3, '#ffdaa9'],
  desk: [25, 1.05, 4, '#ffe6b0'],
  box: [19, 0.8, 2, '#ffe2a5'],
  metal: [26, 1.25, 5, '#b4ffed'],
  set: [30, 1.1, 4, '#ffadcf'],
  chair: [17, 0.9, 2, '#c4fdd4'],
  screen: [35, 1.3, 4, '#a8eaff'],
  camera: [28, 1.2, 3, '#e7a2ff'],
  glass: [30, 1.15, 3, '#b7faff'],
  plant: [22, 0.9, 2, '#b0ff96'],
  lamp: [27, 1.05, 3, '#ff9ae7'],
  copier: [32, 1.1, 4, '#ecf1ff'],
  cooler: [25, 1.05, 3, '#96e8ff'],
  speaker: [24, 1.1, 3, '#ffd094'],
};
const tiers = [
  ['#ffe6a4', '#ffc16e', '#fff4d8'],
  ['#9df1ff', '#a9a3ff', '#ffe5ff'],
];

export default class Main {
  constructor() {
    const { windowWidth, windowHeight, pixelRatio = 1, safeArea } = wx.getWindowInfo
      ? wx.getWindowInfo() : wx.getSystemInfoSync();
    this.canvas = wx.createCanvas();
    this.ctx = this.canvas.getContext('2d');
    this.scale = windowWidth / WIDTH;
    this.height = Math.round(windowHeight / this.scale);
    const resolution = Math.max(2, Math.min(6, this.scale * pixelRatio));
    this.canvas.width = Math.round(WIDTH * resolution);
    this.canvas.height = Math.round(this.height * resolution);
    this.ctx.scale(this.canvas.width / WIDTH, this.canvas.height / this.height);
    const capsule = wx.getMenuButtonBoundingClientRect?.();
    const hasCapsule = capsule && capsule.left > windowWidth * 0.55 && capsule.bottom > capsule.top;
    this.top = hasCapsule ? capsule.top / this.scale : (safeArea?.top || 0) / this.scale + 5;
    const menuHeight = hasCapsule ? (capsule.bottom - capsule.top) / this.scale : 21;
    const right = hasCapsule ? (capsule.left - 42) / this.scale - 3 : WIDTH - 7;
    this.menuButton = { x: right - 19, w: 19, h: menuHeight };
    this.bottomInset = Math.max(0, Math.ceil((windowHeight - (safeArea?.bottom ?? windowHeight)) / this.scale));
    this.collectionCount = Math.max(1, Number(wx.getStorageSync?.('commute-collection')) || 1);
    this.hapticsEnabled = wx.getStorageSync?.(hapticsKey) !== false;
    this.lastVibration = -Infinity;
    this.reset();
    this.mode = 'title';
    wx.onTouchStart(e => {
      for (const touch of Array.from(e.changedTouches)) this.startTouch(touch);
    });
    wx.onTouchMove(e => {
      if (this.configTouch) {
        const config = Array.from(e.touches).find(touch => touch.identifier === this.configTouch.id);
        if (config) this.moveConfigTouch(config);
        return;
      }
      const t = Array.from(e.touches).find(touch => touch.identifier === this.touch?.id);
      if (!t) return;
      const drag = this.touch;
      drag.dx = clamp(drag.dx + (t.clientX - drag.x) / this.scale, -30, 30);
      drag.dy = clamp(drag.dy + (t.clientY - drag.y) / this.scale, -30, 30);
      drag.x = t.clientX;
      drag.y = t.clientY;
    });
    wx.onTouchEnd(e => this.endTouch(e));
    wx.onTouchCancel(e => this.endTouch(e, true));
    wx.onHide(() => {
      this.touch = null;
      this.last = null;
      if (this.mode === 'play' || this.mode === 'lift' || this.mode === 'upgrade') this.openMenu();
    });
    const frame = time => {
      this.update(this.last == null ? 0 : clamp((time - this.last) / 1000, 0, 0.033));
      this.last = time;
      paint(this);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  reset() {
    this.level = 1;
    this.best = 0;
    this.kills = this.breaks = this.heat = 0;
    this.upgrades = [1];
    this.unlockedCount = 1;
    this.defeatedBosses = [];
    this.equipped = [0];
    this.invested = [0];
    this.weapon = 0;
    this.saveCheckpoint(1);
    this.loadFloor();
  }

  snapshot(level, boss = null) {
    const count = boss ? Math.max(this.unlockedCount, boss.index + 1) : this.unlockedCount;
    const upgrades = this.upgrades.slice();
    const invested = this.invested.slice();
    while (upgrades.length < count) {
      upgrades.push(1);
      invested.push(0);
    }
    return {
      level, upgrades, invested, equipped: this.equipped.slice(), unlockedCount: count, heat: this.heat,
      kills: this.kills, breaks: this.breaks, best: boss ? this.level : this.best,
      weapon: this.weapon, defeatedBosses: this.defeatedBosses.slice(),
    };
  }

  saveCheckpoint(level, boss = null) {
    this.checkpoint = this.snapshot(level, boss);
  }

  retry(snapshot) {
    Object.assign(this, snapshot, { upgrades: snapshot.upgrades.slice(), invested: snapshot.invested.slice(),
      equipped: snapshot.equipped.slice(), defeatedBosses: snapshot.defeatedBosses.slice() });
    this.newWeapon = null;
    this.loadFloor(snapshot.seed);
  }

  loadFloor(seed = Math.floor(Math.random() * 4294967296)) {
    this.floorSnapshot = { ...this.snapshot(this.level), seed };
    Object.assign(this, office(this.level, seededRandom(seed)));
    this.encounter = makeEncounter(this.level, seed ^ 0x6b192373, this.defeatedBosses);
    this.enemies = this.encounter.enemies;
    if (this.encounter.weakIndex) {
      this.enemies.push({
        ...this.createBoss(this.encounter.weakIndex, true), active: false, planned: true,
        entry: 'room', x: seed % 2 === 0 ? 46 : 146, progress: 1, spawnDelay: 0.85,
        reward: this.encounter.weakReward,
      });
    }
    this.hp = PLAYER_HEARTS;
    this.invulnerable = 0;
    this.player = { ...this.start, angle: -Math.PI / 2, vx: 0, vy: 0 };
    this.camera = Math.max(0, FLOOR - this.height);
    this.boss = null;
    this.bossFloor = this.encounter.bossIndex > 0;
    this.spawnGate = 0;
    this.armoryScroll = 0;
    this.accessoryScroll = 0;
    this.adScroll = 0;
    this.adSelecting = false;
    this.adUpgradeUsed = false;
    this.configTouch = null;
    this.hazards = [];
    this.stagedCrew = [];
    this.heatGain = 0;
    this.heatGainTime = 0;
    this.bullets = [];
    this.beams = [];
    this.particles = [];
    this.impacts = [];
    this.speechIndex = Math.floor(Math.random() * chatter.length);
    this.touch = null;
    this.cooldown = this.shake = this.hurt = 0;
    this.mode = 'play';
  }

  get pendingEnemies() {
    const pendingBoss = this.bossFloor && !this.boss ? 1 : 0;
    return pendingBoss + this.stagedCrew.length +
      this.enemies.filter(enemy => enemy.hp > 0 && (!enemy.active || enemy.arrival)).length;
  }

  get remainingEnemies() {
    const pendingBoss = this.bossFloor && !this.boss ? 1 : 0;
    return pendingBoss + this.stagedCrew.length + this.enemies.filter(enemy => enemy.hp > 0).length;
  }

  get liftReady() {
    return this.camera === 0 && this.remainingEnemies === 0;
  }

  openMenu() {
    this.resumeMode = this.mode;
    this.mode = 'paused';
    this.touch = null;
    this.configTouch = null;
  }

  startTouch(t) {
    if (this.mode === 'title') {
      this.reset();
      return;
    }
    const x = t.clientX / this.scale;
    const y = t.clientY / this.scale;
    if (this.mode === 'over') {
      if (x < 27 || x > 165) return;
      const action = failureButtons.findIndex(offset => y >= this.height / 2 + offset &&
        y < this.height / 2 + offset + 24);
      if (action === 0) this.retry(this.checkpoint);
      if (action === 1) this.retry(this.floorSnapshot);
      if (action === 2) {
        this.reset();
        this.mode = 'title';
      }
      return;
    }
    if (this.mode === 'paused') {
      if (x < 37 || x > 155) return;
      const action = pauseActions.findIndex(button =>
        y >= this.height / 2 + button.offset && y <= this.height / 2 + button.offset + 23);
      if (action === 0) this.mode = this.resumeMode;
      if (action === 1) {
        this.hapticsEnabled = !this.hapticsEnabled;
        wx.setStorageSync?.(hapticsKey, this.hapticsEnabled);
      }
      if (action === 2) {
        this.reset();
        this.mode = 'title';
      }
      return;
    }
    const { menuButton } = this;
    if ((this.mode === 'play' || this.mode === 'lift' || this.mode === 'upgrade') && x >= menuButton.x &&
        x <= menuButton.x + menuButton.w && y >= this.top && y <= this.top + menuButton.h) {
      this.openMenu();
      return;
    }
    if (this.mode === 'upgrade') {
      if (!this.configTouch) this.configTouch = {
        id: t.identifier, x, y, startX: x, startY: y, moved: false,
        area: this.adSelecting ? 'ad' : x < 116 ? 'armory' : 'accessories',
      };
      return;
    }
    if (this.mode !== 'play') return;
    const bottom = this.height - this.bottomInset;
    const inside = control => Math.hypot(x - control.x, y - (bottom - control.offset)) <= control.r;
    const index = weaponSlots.slice(0, this.equipped.length).findIndex(inside);
    if (index >= 0) {
      this.weapon = this.equipped[index];
      return;
    }
    if (!this.touch && y > this.top + 29 && y < bottom) {
      this.touch = { id: t.identifier, x: t.clientX, y: t.clientY, dx: 0, dy: 0 };
    }
  }

  endTouch(event, cancelled = false) {
    const touches = Array.from(event.changedTouches);
    if (touches.some(t => t.identifier === this.touch?.id)) this.touch = null;
    const config = this.configTouch;
    const touch = config && touches.find(t => t.identifier === config.id);
    if (!touch) return;
    this.configTouch = null;
    const x = touch.clientX / this.scale;
    const y = touch.clientY / this.scale;
    if (!cancelled && this.mode === 'upgrade' && !config.moved &&
        Math.hypot(x - config.startX, y - config.startY) < 4) this.tapConfiguration(x, y);
  }

  moveConfigTouch(touch) {
    const drag = this.configTouch;
    const x = touch.clientX / this.scale;
    const y = touch.clientY / this.scale;
    const layout = liftLayout(this.height);
    if (Math.hypot(x - drag.startX, y - drag.startY) >= 4) drag.moved = true;
    if (drag.area === 'ad' && drag.startY >= layout.adY + 23 && drag.startY < layout.adY + 77) {
      this.adScroll = clamp(this.adScroll + drag.x - x, 0, Math.max(0, this.unlockedCount * adCardWidth - 160));
    } else if (drag.area !== 'ad' && drag.startY >= layout.listTop && drag.startY < layout.listEnd) {
      const visible = layout.listEnd - layout.listTop;
      if (drag.area === 'armory') {
        this.armoryScroll = clamp(this.armoryScroll + drag.y - y, 0, Math.max(0, this.unlockedCount * armoryRow - visible));
      } else {
        this.accessoryScroll = clamp(this.accessoryScroll + drag.y - y, 0, Math.max(0, 132 - visible));
      }
    }
    drag.x = x;
    drag.y = y;
  }

  tapConfiguration(x, y) {
    const layout = liftLayout(this.height);
    if (this.adSelecting) {
      if (x > 151 && y >= layout.adY && y < layout.adY + 22) this.adSelecting = false;
      else if (x >= 16 && x < 176 && y >= layout.adY + 23 && y < layout.adY + 77) {
        const index = Math.floor((x - 16 + this.adScroll) / adCardWidth);
        if (!this.adUpgradeUsed && this.upgradeWeapon(index, true)) {
          this.adUpgradeUsed = true;
          this.adSelecting = false;
        }
      }
      return;
    }
    if (y >= layout.buttons && y < layout.buttons + 23) {
      if (x >= 14 && x < 86 && !this.adUpgradeUsed && this.upgrades.some(level => level < MAX_WEAPON_LEVEL)) {
        this.adSelecting = true;
        this.adScroll = 0;
      }
      if (x >= 92 && x < 178 && this.equipped.length) {
        this.mode = 'lift';
        this.liftLeg = 'exit';
        this.liftTime = LIFT_EXIT_DURATION;
      }
      return;
    }
    if (x < 14 || x >= 113 || y < layout.listTop || y >= layout.listEnd) return;
    const scrollY = y - layout.listTop + this.armoryScroll;
    const index = Math.floor(scrollY / armoryRow);
    if (index >= this.unlockedCount || scrollY % armoryRow < 15) return;
    if (x < 48) this.toggleEquipped(index);
    else if (x < 81) this.upgradeWeapon(index);
    else this.resetWeapon(index);
  }

  toggleEquipped(index) {
    const selected = this.equipped.indexOf(index);
    if (selected >= 0) {
      this.equipped.splice(selected, 1);
      if (this.weapon === index) this.weapon = this.equipped[0] ?? 0;
    } else if (this.equipped.length < 2) {
      this.equipped.push(index);
      if (this.equipped.length === 1) this.weapon = index;
    }
  }

  resetWeapon(index) {
    if (this.upgrades[index] <= 1) return;
    this.heat += this.invested[index] || 0;
    this.invested[index] = 0;
    this.upgrades[index] = 1;
  }

  wallAt(x, y, r = 0) {
    return this.solids.find(b => b.hp > 0 && x + r > b.x && x - r < b.x + b.w &&
      y + r > b.y && y - r < b.y + b.h);
  }

  move(a, dx, dy) {
    const x = clamp(a.x + dx, 8, WIDTH - 8);
    const y = clamp(a.y + dy, 18, FLOOR - 12);
    const radius = a.kind === 2 ? 6 : 4;
    if (!this.wallAt(x, a.y, radius)) a.x = x;
    if (!this.wallAt(a.x, y, radius)) a.y = y;
  }

  clearLine(a, b, ignore) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    return !this.solids.some(wall => {
      if (!wall.hp || wall === ignore) return false;
      if (!dx && (a.x <= wall.x || a.x >= wall.x + wall.w)) return false;
      if (!dy && (a.y <= wall.y || a.y >= wall.y + wall.h)) return false;
      const tx1 = dx ? (wall.x - a.x) / dx : -Infinity;
      const tx2 = dx ? (wall.x + wall.w - a.x) / dx : Infinity;
      const ty1 = dy ? (wall.y - a.y) / dy : -Infinity;
      const ty2 = dy ? (wall.y + wall.h - a.y) / dy : Infinity;
      return Math.max(0, Math.min(tx1, tx2), Math.min(ty1, ty2)) <
        Math.min(1, Math.max(tx1, tx2), Math.max(ty1, ty2));
    });
  }

  burst(x, y, color, count, angle) {
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() - 0.5) * 2.3;
      const speed = 16 + Math.random() * 90;
      this.particles.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        life: 0.18 + Math.random() * 0.45, color, size: 1 + i % 3 });
    }
    if (this.particles.length > 320) this.particles.splice(0, this.particles.length - 320);
  }

  vibrateOnHit() {
    if (!this.hapticsEnabled || typeof wx.vibrateShort !== 'function') return;
    const now = Date.now();
    if (now - this.lastVibration < 100) return;
    this.lastVibration = now;
    try {
      wx.vibrateShort({ type: 'light', fail() {} });
    } catch {
      // Some simulators expose the API without a vibration motor.
    }
  }

  hitWall(b, damage, x, y, angle) {
    this.vibrateOnHit();
    b.hp = Math.max(0, b.hp - damage);
    b.flash = 0.10;
    const m = materials[b.type];
    const [count, scale, shake, spark] = debris[b.type];
    if (b.hp) {
      this.burst(x, y, spark, 6, angle + Math.PI);
      return;
    }
    this.breaks++;
    this.shake = Math.max(this.shake, shake * 0.65);
    const shards = {
      wall: 'chunk', workstation: 'splinter', cartons: 'paper', desk: 'splinter', box: 'paper', metal: 'spark',
      set: 'paper', chair: 'splinter', screen: 'glass', camera: 'spark',
      glass: 'glass', plant: 'paper', lamp: 'spark',
      copier: 'paper', cooler: 'water', speaker: 'spark',
    };
    const shape = shards[b.type];
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    this.impacts.push({ x: cx, y: cy, life: 0.28, scale, color: spark });
    for (let i = 0; i < count; i++) {
      const fragment = b.type === 'workstation' && i % 4 === 0 ? 'glass'
        : b.type === 'cartons' && i % 5 === 0 ? 'chunk' : shape;
      const a = i % 3 === 0 ? Math.random() * Math.PI * 2 : angle + (Math.random() - 0.5) * 2.7;
      const speed = (35 + Math.random() * 100) * scale;
      const life = 0.28 + Math.random() * 0.6;
      this.particles.push({
        x: cx + (Math.random() - 0.5) * b.w * 0.75,
        y: cy + (Math.random() - 0.5) * b.h * 0.75,
        vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life,
        shape: fragment, color: [m.color, m.top, spark][i % 3], size: 1 + i % 4,
        z: 2, vz: 35 + Math.random() * 34, turn: a,
      });
    }
    this.burst(x, y, '#fff4de', 10, angle + Math.PI);
  }

  upgradeWeapon(index, free = false) {
    if (index < 0 || index >= this.unlockedCount) return false;
    const level = this.upgrades[index];
    if (level >= MAX_WEAPON_LEVEL) return false;
    const cost = free ? 0 : upgradeCost(level);
    if (this.heat < cost) return false;
    this.heat -= cost;
    this.invested[index] += cost;
    this.upgrades[index]++;
    return true;
  }

  hitEnemy(e, damage, angle, force, stun, beamColor) {
    if (e.hp <= 0) return;
    this.vibrateOnHit();
    e.hp = Math.max(0, e.hp - damage);
    e.flash = 0.12;
    e.stun = Math.max(e.stun, stun);
    e.vx = Math.cos(angle) * force;
    e.vy = Math.sin(angle) * force;
    if (beamColor) {
      e.burn = e.hp ? 0.42 : 0.62;
      e.burnColor = beamColor;
      this.burst(e.x, e.y, beamColor, 10, angle);
    } else {
      const count = e.hp ? 6 : 14;
      this.burst(e.x, e.y, '#ffdb9e', count, angle - 0.9);
      this.burst(e.x, e.y, '#fff0dc', count, angle + 0.9);
    }
    if (!e.hp) {
      this.kills++;
      const reward = e.reward || 0;
      this.heat += reward;
      this.heatGain = (this.heatGainTime > 0 ? this.heatGain : 0) + reward;
      this.heatGainTime = 0.9;
    }
  }

  shoot() {
    const p = this.player;
    const type = this.weapon;
    const level = this.upgrades[type];
    const tier = level >= 8 ? 2 : level >= 4 ? 1 : 0;
    const weapon = weaponFor(type);
    const variant = weapon.variant || 1;
    const stamp = weapon.mode === 'stamp';
    const color = type < 2 ? tiers[type][tier] : weapon.accent;
    if (weapon.mode === 'beam' || stamp) {
      this.cooldown = Math.max(stamp ? 0.46 : 0.32, (stamp ? 1.04 : 0.72) - level * 0.027);
      this.fireBeam(level, color, stamp, variant);
      return;
    }

    const shredder = weapon.mode === 'shred';
    const speed = (shredder ? 340 : 290) + Math.min(level, 24) * 8;
    this.cooldown = Math.max(shredder ? 0.14 : 0.105, (shredder ? 0.28 : 0.19) - level * 0.008);
    for (const offset of shredder ? [-11, 0, 11] : [0]) {
      const x = clamp(p.x + offset, 0, WIDTH);
      this.bullets.push({
        x, y: p.y, fromY: p.y, speed,
        remaining: Math.min(p.y - this.camera + 48, shredder ? 160 + Math.min(level, 18) * 5 : Infinity),
        damage: (shredder ? 5 : 7) + level * 2 + (variant - 1) * 2,
        force: 33 + Math.min(level, 12) * 5, stun: Math.min(0.28, 0.025 * level),
        color, tier, level, halfWidth: 4 + Math.min(4, Math.floor(level / 4)),
      });
    }
    this.burst(p.x, p.y - 7, color, 2 + Math.min(12, level), -Math.PI / 2);
  }

  fireBeam(level, color, stamp = false, variant = 1) {
    const { x, y } = this.player;
    const top = Math.min(y, Math.max(0, Math.floor(this.camera) - 16));
    const width = (stamp ? 28 : 17) + Math.min(16, Math.floor(level * 0.8));
    const contacts = [];
    for (const wall of this.solids) {
      if (wall.hp && x > wall.x && x < wall.x + wall.w && wall.y < y && wall.y + wall.h >= top) {
        contacts.push({ wall, at: Math.min(y, wall.y + wall.h) });
      }
    }
    for (const enemy of this.enemies) {
      if (enemy.active && enemy.hp && enemy.y >= top && enemy.y < y &&
          Math.abs(enemy.x - x) < (enemy.kind === 2 ? 9 : 6) + width / 2 && this.clearLine({ x, y: enemy.y }, enemy)) {
        contacts.push({ enemy, at: enemy.y });
      }
    }
    contacts.sort((a, b) => b.at - a.at || Number(Boolean(b.wall)) - Number(Boolean(a.wall)));

    const pulses = [];
    let end = top;
    const damage = (stamp ? 15 : 9) + level * 3 + (variant - 1) * 3;
    for (const { at, wall, enemy } of contacts) {
      if (wall) {
        this.hitWall(wall, damage, x, at, -Math.PI / 2);
        pulses.push({ x, y: at });
        if (wall.hp > 0) {
          end = at;
          break;
        }
      } else {
        this.hitEnemy(enemy, damage, -Math.PI / 2, 33 + Math.min(12, level) * 8, (stamp ? 0.42 : 0.10) + Math.min(0.33, level * 0.028), color);
        pulses.push({ x: enemy.x, y: at });
      }
    }
    this.beams.push({ x, y, end, width, color, pulses, stamp, life: 0.22 });
    this.burst(x, y - 4, color, 14 + Math.min(level, 12), -Math.PI / 2);
    this.shake = Math.max(this.shake, 0.9 + Math.min(level, 12) * 0.11);
  }

  updateBullets(dt) {
    for (const b of this.bullets) {
      const travel = b.speed * dt;
      const steps = Math.ceil(travel);
      for (let i = 0; i < steps && b.remaining > 0; i++) {
        b.y -= travel / steps;
        b.remaining -= travel / steps;
        if (b.y < 0) {
          b.remaining = 0;
          break;
        }
        const wall = this.wallAt(b.x, b.y);
        if (wall) {
          this.hitWall(wall, b.damage, b.x, b.y, -Math.PI / 2);
          b.remaining = 0;
          break;
        }
        const enemy = this.enemies.find(e => e.active && e.hp > 0 &&
          Math.abs(b.y - e.y) < (e.kind === 2 ? 8 : 6) && Math.abs(b.x - e.x) < (e.kind === 2 ? 9 : 6) + b.halfWidth && this.clearLine(b, e));
        if (enemy) {
          this.hitEnemy(enemy, b.damage, -Math.PI / 2, b.force, b.stun);
          b.remaining = 0;
        }
      }
    }
    this.bullets = this.bullets.filter(b => b.remaining > 0);
  }

  enterCrew(e) {
    const top = Math.ceil(this.camera + this.top + 29);
    const radius = e.kind === 2 ? 6 : 4;
    const mid = this.camera + this.height / 2 - 9;
    if (mid < top + 18) return false;

    if (e.entry === 'run' || e.entry === 'room') {
      for (const offset of [0, 14, -14, 28, -28, 42, -42]) {
        const x = clamp(e.x + offset, 12, WIDTH - 12);
        const y = top - 9;
        if (y < 18) continue;
        const clear = [y, y + 6, y + 12, y + 18, y + 24].every(at => !this.wallAt(x, at, radius));
        if (!clear) continue;
        e.x = x;
        e.y = y;
        e.arrival = { x, y: y + 24 };
        return true;
      }
    }

    const left = e.x < WIDTH / 2;
    const edge = left ? 8 : WIDTH - 8;
    const inner = left ? 22 : WIDTH - 22;
    for (let y = Math.round(top + (mid - top) * 0.75); y >= top + 8; y -= 4) {
      if ([edge, (edge + inner) / 2, inner].some(x => this.wallAt(x, y, radius))) continue;
      e.x = left ? -8 : WIDTH + 8;
      e.y = y;
      e.arrival = { x: inner, y };
      return true;
    }
    return false;
  }

  createBoss(index, weak = false) {
    const style = (index - 1) % bossProfiles.length;
    const profile = bossProfiles[style];
    const baseHp = index <= bossProfiles.length ? profile.hp : bossProfiles[bossProfiles.length - 1].hp + (index - bossProfiles.length) * 420;
    const hp = weak ? Math.round(baseHp * 0.45) : baseHp;
    return {
      boss: true, weak, index, style, kind: 2, active: true,
      x: WIDTH / 2, y: Math.min(this.height / 2 - 12, Math.max(112, this.top + 65)),
      weapon: weaponFor(index), weaponLevel: Math.min(MAX_WEAPON_LEVEL, this.level),
      targetX: WIDTH / 2, targetY: 112,
      hp, maxHp: hp, name: profile.name, flash: 0, stun: 0, phase: 0,
      speechTime: 1.4, speech: profile.line, attack: 0, delay: 1,
    };
  }

  summonCrew(boss) {
    const live = this.enemies.filter(e => e.reinforcement && e.hp > 0).length;
    const count = Math.min(2, 3 - live);
    for (let i = 0; i < count; i++) {
      this.stagedCrew.push({
        x: i % 2 ? WIDTH - 18 : 18, y: boss.y,
        kind: boss.hp <= boss.maxHp / 2 ? [2, 1][i] : i === 0 ? 0 : 1,
        speed: i ? 33 : 23, reinforcement: true, reward: 0,
        active: false, entry: 'flank', progress: 0, spawnDelay: 0.25 + i * 0.33,
        hp: i === 0 && boss.hp <= boss.maxHp / 2 ? 24 : 8,
        flash: 0, stun: 0, phase: i, vx: 0, vy: 0, speaks: i === 1,
      });
    }
  }

  moveBoss(boss, dt) {
    const ceiling = Math.min(this.height / 2 - 18, this.top + 48);
    const floor = this.height / 2 - 12;
    const y = clamp(boss.targetY, ceiling, floor);
    const dx = boss.targetX - boss.x;
    const dy = y - boss.y;
    const scale = Math.min(1, 55 * dt / (Math.hypot(dx, dy) || 1));
    this.move(boss, dx * scale, dy * scale);
  }

  projectBossBeam(boss, fan) {
    const angle = Math.atan2(this.player.y - boss.y, this.player.x - boss.x);
    const spread = !fan ? [0] : boss.weak ? [-0.27, 0.27] : [-0.42, 0, 0.42];
    const group = { hit: false };
    const level = boss.weaponLevel;
    for (const [i, delta] of spread.entries()) {
      const dx = Math.cos(angle + delta);
      const dy = Math.sin(angle + delta);
      const x = boss.x + dx * 9;
      const y = boss.y + dy * 9;
      const endX = dx > 0 ? (WIDTH - x) / dx : dx < 0 ? -x / dx : Infinity;
      const endY = dy > 0 ? (this.height - y) / dy : dy < 0 ? -y / dy : Infinity;
      const delay = 0.76 + i * 0.24;
      this.hazards.push({
        owner: boss, x, y, dx, dy, length: Math.max(0, Math.min(endX, endY)),
        width: (boss.weak ? 10 : 17) + Math.min(16, Math.floor(level * 0.8)),
        delay, time: delay + (boss.weak ? 0.23 : 0.34), damage: 14, group,
        color: '#bfa1ff', secondary: '#9cecff',
      });
    }
  }

  executeBossAction(boss, action) {
    if (action === 'summon') {
      this.summonCrew(boss);
      return;
    }
    if (action === 'beam' || action === 'fan') {
      this.projectBossBeam(boss, action === 'fan');
      return;
    }
    const profile = bossProfiles[boss.style];
    const base = clamp(this.player.x, 31, WIDTH - 31);
    const spreadBonus = Math.min(12, Math.floor(boss.weaponLevel / 2));
    const direction = base < WIDTH / 2 ? 1 : -1;
    const warning = action === 'sweep' ? 0.82 : 0.7;
    const duration = boss.weak ? 0.25 : 0.35;
    const lanes = action === 'sweep'
      ? [[base, 18, 0], [base + direction * 29, 18, 0.28], [base + direction * 58, 18, 0.56]]
      : action === 'stamp' ? [[base, 32, 0], [base + direction * 49, 25, 0.24]]
        : [[base, 20, 0], [base + direction * 53, 17, 0]];
    const hits = boss.weak ? lanes.slice(0, 1) : lanes;
    for (const [x, width, offset] of hits) {
      this.hazards.push({
        owner: boss, x, width: width + spreadBonus, y: boss.y + 13, time: warning + offset + duration,
        delay: warning + offset, damage: boss.weak ? Math.ceil(profile.damage * 0.55) : profile.damage,
        color: ['#ff8579', '#ffc18a', '#aaccff'][boss.style],
      });
    }
  }

  advanceBoss(boss, dt) {
    boss.flash = Math.max(0, boss.flash - dt);
    boss.burn = Math.max(0, (boss.burn || 0) - dt);
    boss.speechTime = Math.max(0, boss.speechTime - dt);
    boss.delay -= dt;
    if (boss.delay > 0) {
      if (!boss.action && boss.delay < 0.65) {
        this.moveBoss(boss, dt);
      }
      return;
    }
    if (boss.action) {
      this.executeBossAction(boss, boss.action);
      const attackTime = boss.action === 'sweep' ? 1.72 : boss.action === 'stamp' ? 1.29
        : boss.action === 'fan' ? 1.6 : boss.action === 'beam' ? 1.1 : 0.42;
      boss.delay = attackTime + (boss.weak ? 1.65 : boss.hp <= boss.maxHp / 2 ? 0.65 : 0.88);
      boss.action = null;
      boss.targetX = [39, 146, 96][boss.attack % 3];
      boss.targetY = [this.top + 57, this.height * 0.38, this.height * 0.46][boss.attack % 3];
      return;
    }
    const profile = bossProfiles[boss.style];
    const primary = { beam: 'beam', shred: 'sweep', stamp: 'stamp', staple: 'sweep' }[boss.weapon.mode];
    const angry = !boss.weak && boss.hp <= boss.maxHp / 2;
    const sequence = boss.weak ? primary === 'beam' ? ['beam', 'fan'] : [primary] : angry
      ? [primary, 'summon', primary, primary === 'beam' ? 'fan' : primary]
      : [primary, 'summon', primary];
    boss.action = sequence[boss.attack++ % sequence.length];
    if (boss.action === 'summon' && this.enemies.filter(e => e.reinforcement && e.hp > 0).length >= 3) {
      boss.action = primary;
    }
    boss.speech = boss.action === 'summon' ? '把相关的人都拉进来！'
      : boss.action === 'fan' ? '刚收到一个新需求！' : profile.threat;
    boss.speechTime = 0.8;
    boss.delay = 0.25;
  }

  updateBoss(dt) {
    if (this.bossFloor && this.camera === 0 && !this.boss &&
        this.enemies.every(enemy => !enemy.planned || enemy.entered || !enemy.hp)) {
      this.boss = this.createBoss(this.encounter.bossIndex);
      this.boss.reward = this.encounter.bossReward;
      this.enemies.push(this.boss);
    }
    for (const boss of this.enemies) {
      if (!boss.boss || !boss.active || boss.arrival) continue;
      if (boss.hp > 0) {
        this.advanceBoss(boss, dt);
      } else if (!boss.resolved) {
        boss.resolved = true;
        this.hazards = this.hazards.filter(hazard => hazard.owner !== boss);
        if (!boss.weak) {
          this.defeatedBosses.push(boss.index);
          this.saveCheckpoint(this.level + 1, boss);
          this.collectionCount = Math.max(this.collectionCount, boss.index + 1);
          wx.setStorageSync?.('commute-collection', this.collectionCount);
        }
      }
    }
  }

  updateHazards(dt) {
    for (const hazard of this.hazards) {
      hazard.time -= dt;
      hazard.delay -= dt;
      const p = this.player;
      if (hazard.owner.hp <= 0 || hazard.time <= 0 || hazard.delay > 0 || hazard.hit || hazard.group?.hit) continue;
      const x = p.x - hazard.x;
      const y = p.y - hazard.y;
      const hit = hazard.length === undefined
        ? y >= 0 && p.y <= (hazard.end ?? FLOOR) && Math.abs(x) < hazard.width / 2
        : x * hazard.dx + y * hazard.dy >= 0 && x * hazard.dx + y * hazard.dy <= hazard.length &&
          Math.abs(x * hazard.dy - y * hazard.dx) < hazard.width / 2;
      if (hit && this.hitPlayer(Math.ceil(hazard.damage / 20))) {
        if (hazard.group) hazard.group.hit = true;
        hazard.hit = true;
      }
    }
    this.hazards = this.hazards.filter(hazard => hazard.time > 0 && hazard.owner.hp > 0);
  }

  hitPlayer(hearts = 1) {
    if (this.invulnerable > 0 || this.hp <= 0) return false;
    this.hp = Math.max(0, this.hp - hearts);
    this.invulnerable = 0.74;
    this.hurt = 0.17;
    return true;
  }

  updatePounce(e, dt) {
    const player = this.player;
    if (!e.pounce) {
      const reach = e.kind === 1 ? 32 : e.kind === 2 ? 29 : 27;
      if (distance(e, player) > reach || !this.clearLine(e, player)) return false;
      const angle = Math.atan2(player.y - e.y, player.x - e.x);
      e.pounce = { phase: 'ready', time: e.kind === 2 ? 0.29 : 0.22, dx: Math.cos(angle), dy: Math.sin(angle) };
      return true;
    }

    const attack = e.pounce;
    attack.time -= dt;
    if (attack.phase === 'ready') {
      if (attack.time <= 0) {
        attack.phase = 'lunge';
        attack.time = 0.26;
      }
      return true;
    }
    if (attack.phase === 'lunge') {
      const speed = e.kind === 1 ? 148 : 123;
      const dx = attack.dx * speed * dt;
      const dy = attack.dy * speed * dt;
      const x = e.x;
      const y = e.y;
      this.move(e, dx, dy);
      const hit = distance(e, player) <= (e.kind === 2 ? 12 : 10) && this.clearLine(e, player);
      if (hit) this.hitPlayer();
      if (hit || attack.time <= 0 || (dt > 0 && Math.hypot(e.x - x, e.y - y) < 0.01)) {
        attack.phase = 'recover';
        attack.time = 0.72;
        this.burst(e.x, e.y + 4, '#abb1b6', 5, Math.atan2(attack.dy, attack.dx));
      }
      return true;
    }
    if (attack.time <= 0) e.pounce = null;
    return true;
  }

  updateCrew(dt) {
    const p = this.player;
    const span = Math.max(1, FLOOR - this.height);
    const progress = span === 1 && this.camera === 0 ? 1 : 1 - this.camera / span;
    let activeCount = this.enemies.filter(e => e.active && e.hp > 0 &&
      !e.boss && e.y < this.camera + this.height).length;
    this.spawnGate = Math.max(0, this.spawnGate - dt);
    for (const e of this.enemies) {
      if (e.boss && !e.weak) continue;
      e.burn = Math.max(0, (e.burn || 0) - dt);
      if (!e.hp) continue;
      if (this.camera === 0 && e.active && !e.boss && !e.arrival && e.y > this.height + 8) {
        // A queued survivor returns through a side entrance with the same health and reward.
        e.active = false;
        e.entry = 'flank';
        e.spawnDelay = 0.2;
        e.vx = e.vy = 0;
        e.pounce = null;
      }
      if (!e.active) {
        if (progress < e.progress) continue;
        e.spawnDelay -= dt;
        if (e.spawnDelay > 0 || this.spawnGate > 0 ||
            (activeCount >= 7 && (!this.bossFloor || this.camera > 0) && !e.reinforcement) || !this.enterCrew(e)) continue;
        e.active = true;
        e.entered = true;
        activeCount++;
        this.spawnGate = 0.16;
        e.entryTime = e.entry === 'run' ? 1.25 : 0;
      }
      if (e.arrival) {
        const remaining = distance(e, e.arrival);
        const step = Math.min(1, (e.entry === 'run' ? 98 : 75) * dt / Math.max(remaining, 0.01));
        e.x += (e.arrival.x - e.x) * step;
        e.y += (e.arrival.y - e.y) * step;
        e.phase += dt * 1.6;
        if (step === 1) e.arrival = null;
        continue;
      }
      if (e.boss) continue;
      e.speechTime = Math.max(0, (e.speechTime || 0) - dt);
      if (this.camera > 0 && distance(e, p) > Math.max(124, this.height * 0.72)) continue;
      e.flash -= dt;
      e.stun -= dt;
      e.phase += dt;
      this.move(e, e.vx * dt, e.vy * dt);
      e.vx *= Math.max(0, 1 - dt * 9);
      e.vy *= Math.max(0, 1 - dt * 9);
      if (e.stun > 0) {
        if (e.pounce?.phase !== 'recover') e.pounce = null;
        continue;
      }
      if (this.updatePounce(e, dt)) continue;
      const d = distance(e, p);
      const angle = Math.atan2(p.y - e.y, p.x - e.x);
      let speed = e.speed;
      if (e.entryTime > 0) {
        e.entryTime -= dt;
        speed += 21;
      }
      if ((e.speaks || e.kind === 2) && !e.spoke && d < 92 && e.y > this.camera + this.top + 50 &&
          e.y < this.camera + this.height - this.bottomInset && this.clearLine(e, p)) {
        e.spoke = true;
        e.speechTime = 1;
        e.speech = e.kind === 2 ? supervisorLines[this.speechIndex % supervisorLines.length] : chatter[this.speechIndex];
        this.speechIndex = (this.speechIndex + 1) % chatter.length;
      }
      if (d > 5) this.move(e, Math.cos(angle) * speed * dt, Math.sin(angle) * speed * dt);
      for (const other of this.enemies) {
        if (other === e || !other.active || !other.hp) continue;
        const gap = distance(e, other);
        if (gap > 0.01 && gap < 9) {
          const push = (9 - gap) * dt * 5 / gap;
          this.move(e, (e.x - other.x) * push, (e.y - other.y) * push);
        }
      }
    }
    this.enemies.push(...this.stagedCrew);
    this.stagedCrew.length = 0;
  }

  scroll(dt) {
    const p = this.player;
    const next = Math.max(0, this.camera - SCROLL_SPEED * dt);
    this.move(p, 0, next - this.camera);
    this.camera = next;

    const top = Math.min(FLOOR - 12, next + this.top + 36, this.liftReady ? this.elevator.y + 12 : Infinity);
    const bottom = Math.min(FLOOR - 12, next + this.height - this.bottomInset - 33);
    const y = clamp(p.y, top, Math.max(top, bottom));
    if (y === p.y) return;
    if (!this.wallAt(p.x, y, 4)) {
      p.y = y;
      return;
    }
    for (let delta = 2; delta < WIDTH; delta += 2) {
      for (const x of [p.x - delta, p.x + delta]) {
        if (x < 8 || x > WIDTH - 8 || this.wallAt(x, y, 4)) continue;
        p.x = x;
        p.y = y;
        return;
      }
    }
  }

  update(dt) {
    if (this.mode === 'lift') {
      this.liftTime -= dt;
      if (this.liftTime <= 0) {
        if (this.liftLeg === 'exit') {
          if (this.boss && !this.boss.hp) this.saveCheckpoint(this.level + 1);
          this.level++;
          this.loadFloor();
          return;
        }
        this.newWeapon = null;
        if (this.boss?.hp === 0 && this.boss.index >= this.unlockedCount) {
          const index = this.boss.index;
          this.newWeapon = weaponFor(index).name;
          this.upgrades[index] = 1;
          this.invested[index] = 0;
          this.unlockedCount = index + 1;
          this.collectionCount = Math.max(this.collectionCount, this.unlockedCount);
          this.armoryScroll = Math.max(0, this.unlockedCount * armoryRow - (liftLayout(this.height).listEnd - liftLayout(this.height).listTop));
          wx.setStorageSync?.('commute-collection', this.collectionCount);
        }
        this.mode = 'upgrade';
      }
      return;
    }
    if (this.mode !== 'play') return;
    const p = this.player;
    const t = this.touch;
    if (t) {
      const length = Math.hypot(t.dx, t.dy);
      const travel = Math.min(length, 220 * dt);
      if (travel > 0) {
        const dx = t.dx * travel / length;
        const dy = t.dy * travel / length;
        p.angle = Math.atan2(dy, dx);
        for (let step = 0, count = Math.ceil(travel / 2); step < count; step++) {
          this.move(p, dx / count, dy / count);
        }
        t.dx -= dx;
        t.dy -= dy;
        this.walking = 0.09;
      }
    }
    this.walking = Math.max(0, (this.walking || 0) - dt);
    this.scroll(dt);
    this.hurt = Math.max(0, this.hurt - dt);
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.heatGainTime = Math.max(0, this.heatGainTime - dt);
    this.shake = Math.max(0, this.shake - dt * 13);
    for (const beam of this.beams) beam.life -= dt;
    this.beams = this.beams.filter(beam => beam.life > 0);
    this.cooldown -= dt;
    if (this.cooldown <= 0 && dt > 0) this.shoot();
    this.updateBullets(dt);
    this.updateBoss(dt);
    this.updateHazards(dt);
    this.updateCrew(dt);
    for (const b of this.solids) if (b.flash > 0) b.flash -= dt;
    for (const effect of this.impacts) effect.life -= dt;
    this.impacts = this.impacts.filter(effect => effect.life > 0);
    for (const q of this.particles) {
      q.life -= dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vx *= 1 - dt * 4;
      q.vy *= 1 - dt * 4;
      if (q.shape) {
        q.z = Math.max(0, q.z + q.vz * dt);
        q.vz -= 245 * dt;
        q.turn += dt * 8;
      }
    }
    this.particles = this.particles.filter(q => q.life > 0);
    if (this.hp <= 0) {
      this.mode = 'over';
      this.touch = null;
    } else if (this.liftReady && Math.abs(p.x - this.elevator.x) <= 24 &&
        Math.abs(p.y - this.elevator.y) <= 15) {
      this.best = this.level;
      this.mode = 'lift';
      this.liftLeg = 'entry';
      this.liftTime = LIFT_DURATION;
      this.touch = null;
    }
  }
}
