import { CombatAudio } from './combat-audio.js';
import { fireBossFlame, fireFlame, updateFlames } from './flame-fan.js';
import { fireBossElectric, fireElectric, updateElectric, markShock } from './electric-arc.js';
import { fireCryo, updateCryo, slowMultiplier } from './cryo-mist.js';
import { FINAL_FLOOR, MAX_WEAPON_LEVEL, WEAPON_COUNT, bossIndexAt, bossProfiles, crewHealth, crewNames, makeDemoCrew, makeEncounter,
  migrateWeaponSnapshot, projectionCooldown, projectionLanes, seededRandom, storyWeaponLimit, upgradeCost,
  weaponEffect, weaponFor } from './balance.js';
import { WIDTH, office, materials, crewStations, iceBlocks } from './office.js';
import { paint } from './commute-view.js';
import { menuLayout } from './title-view.js';
import { PLAYER_HEARTS, LIFT_DURATION, LIFT_EXIT_DURATION, failureButtons, pauseActions,
  demoLayout, weaponSlots, armoryRow, adCardWidth, liftLayout, showAdTestButtons } from './ui-layout.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const SCROLL_SPEED = 18;
const softProps = new Set(['box', 'cartons', 'sofa', 'plant', 'set']);
const wetProps = new Set(['cooler', 'waterJug']);
const glassProps = new Set(['glass', 'screen', 'projectionCover']);
// Small floor clutter: shots still land on it and break it, but nobody gets stuck walking over it.
const stepOverProps = new Set(['chair', 'box', 'plant', 'lamp', 'camera']);
const hapticsKey = 'commute-haptics';
const audioKey = 'commute-audio';
const storyKey = 'commute-story-v1';
const saveModes = ['play', 'lift', 'upgrade', 'over', 'complete'];
const supervisorLines = ['都来帮一下！', '这事现在就办！', '把项目组叫来！'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const summonCap = 5;
const flameBossActions = ['flame', 'screen'];


const chatter = ['这事得你处理', '找你有事', '来对一下需求', '就占你五分钟', '下班前给我', '顺手改一下', '客户在等', '拉个会吧'];
const debris = {
  waterJug: [29, 0.84, 1.65, '#a7e8f6'],
  burstCanister: [24, 1.15, 4.2, '#f4ae70'],
  iceSmall: [15, 0.8, 2.3, '#a6e8f8'],
  iceLarge: [28, 1, 3.2, '#c1edff'],
  projectionCover: [16, 0.85, 2.5, '#b4efff'],
  sofa: [21, 0.72, 2, '#c9bed8'],
  bookshelf: [28, 0.94, 3, '#e8d0a2'],
  coffee: [28, 1.02, 3, '#ccac83'],
  whiteboard: [23, 1.13, 3, '#dce7ed'],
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
export default class Main {
  constructor(platform) {
    this.platform = platform;
    this.canvas = platform.createCanvas();
    this.ctx = this.canvas.getContext('2d');
    this.resize();
    platform.onResize?.(() => {
      this.touch = null;
      this.configTouch = null;
      this.resize();
    });
    this.hapticsEnabled = this.platform.getStorage(hapticsKey) !== false;
    this.lastVibration = -Infinity;
    this.combatAudio = new CombatAudio(platform.createAudio);
    this.combatAudio.enabled = this.platform.getStorage(audioKey) !== false;
    this.storySave = this.readStorySave();
    this.saveElapsed = 0;
    this.reset();
    this.mode = 'title';
    platform.onTouchStart(e => {
      const touches = Array.from(e.changedTouches);
      if (this.mode === 'title' && (touches.length !== 1 || e.touches?.length > 1)) {
        this.titleTaps = [];
        return;
      }
      for (const touch of touches) this.startTouch(touch);
    });
    platform.onTouchMove(e => {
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
    platform.onTouchEnd(e => this.endTouch(e));
    platform.onTouchCancel(e => this.endTouch(e, true));
    platform.onHide(() => {
      this.saveStory();
      this.touch = null;
      this.last = null;
      if (this.mode === 'play' || this.mode === 'lift' || this.mode === 'upgrade') this.openMenu();
    });
    const frame = time => {
      const dt = this.last == null ? 0 : clamp((time - this.last) / 1000, 0, 0.033);
      this.update(dt);
      if (!this.demo && saveModes.includes(this.mode)) {
        this.saveElapsed += dt;
        if (this.saveElapsed >= 4) this.saveStory();
      }
      this.last = time;
      paint(this);
      platform.frame(frame);
    };
    platform.frame(frame);
  }

  resize() {
    const { windowWidth, windowHeight, pixelRatio = 1, safeArea } = this.platform.windowInfo();
    this.scale = windowWidth / WIDTH;
    this.height = Math.round(windowHeight / this.scale);
    const resolution = Math.max(2, Math.min(6, this.scale * pixelRatio));
    this.canvas.width = Math.round(WIDTH * resolution);
    this.canvas.height = Math.round(this.height * resolution);
    this.ctx.scale(this.canvas.width / WIDTH, this.canvas.height / this.height);
    const capsule = this.platform.menuRect?.();
    const hasCapsule = capsule && capsule.left > windowWidth * 0.55 && capsule.bottom > capsule.top;
    this.top = hasCapsule ? capsule.top / this.scale : (safeArea?.top || 0) / this.scale + 5;
    const menuHeight = hasCapsule ? (capsule.bottom - capsule.top) / this.scale : 21;
    const right = hasCapsule ? (capsule.left - 42) / this.scale - 3 : WIDTH - 7;
    const menuWidth = 19;
    const menuX = this.platform.centerMenuButton ? (WIDTH - menuWidth) / 2 : right - menuWidth;
    this.menuButton = { x: menuX, w: menuWidth, h: menuHeight };
    this.bottomInset = Math.max(0, Math.ceil((windowHeight - (safeArea?.bottom ?? windowHeight)) / this.scale));
  }

  readStorySave() {
    try {
      const raw = this.platform.getStorage(storyKey);
      if (!raw) return null;
      const save = JSON.parse(raw);
      if (!Number.isInteger(save.run?.level) || save.run.level < 1 ||
          !Array.isArray(save.run.upgrades) || !Array.isArray(save.run.invested) ||
          !Array.isArray(save.run.equipped) || !Array.isArray(save.run.defeatedBosses)) return null;
      if ([3, 4, 5, 6].includes(save.version) && save.chapterStart && save.run.level <= FINAL_FLOOR) {
        if (save.version === 3) {
          for (const enemy of save.bossStart?.enemies ?? []) {
            if (!enemy.boss && enemy.hp > 0) {
              enemy.hp = Math.min(enemy.kind === 2 ? 4 : 2, Math.ceil(enemy.hp / (enemy.kind === 2 ? 6 : 4)));
            }
          }
        }
        if (save.version < 5) this.migrateBossFloors(save);
        if (save.version < 6 && save.bossStart) {
          const floor = save.bossStart.run.level;
          for (const enemy of save.bossStart.enemies) {
            if (!enemy.boss && enemy.hp > 0) {
              enemy.hp = Math.ceil(crewHealth(enemy.kind, floor) * enemy.hp / (enemy.kind === 2 ? 4 : 2));
            } else if (enemy.boss && enemy.index === 2 && !enemy.weak && enemy.hp > 0) {
              enemy.hp = enemy.maxHp = bossProfiles[1].hp;
            }
          }
        }
        save.version = 6;
        return save;
      }
      if (![1, 2].includes(save.version)) return null;
      const run = migrateWeaponSnapshot(save.run);
      const passed = run.defeatedBosses.includes(1) || run.unlockedCount > 1;
      if (passed && run.unlockedCount === 1) {
        run.unlockedCount = 2;
        run.upgrades.push(1);
        run.invested.push(0);
      }
      run.level = passed ? 4 : 1;
      run.defeatedBosses = passed ? [1] : [];
      run.best = passed ? 3 : 0;
      run.seed = save.floorSnapshot?.seed;
      return { version: 6, mode: 'play', run, chapterStart: run, bossStart: null };
    } catch {
      return null;
    }
  }

  migrateBossFloors(save) {
    save.version = 5;
    if (save.bossStart?.run.level === 8) {
      if (!save.run.defeatedBosses.includes(2)) save.chapterStart = save.bossStart.floorSnapshot;
      save.bossStart = null;
    }
    if (save.run.defeatedBosses.includes(2) && save.chapterStart.level < 10) {
      if (save.run.level < 10) {
        save.run.level = save.clearedLift ? 9 : 10;
        save.chapterStart = { ...save.run, level: 10 };
      } else {
        save.chapterStart.level = 10;
      }
    }
    if (save.bossStart && save.bossStart.run.level > 3) {
      save.bossStart.rooms = office(1, seededRandom(save.bossStart.run.seed)).rooms;
      const boss = save.bossStart.enemies.find(enemy => enemy.boss && !enemy.weak);
      if (boss) boss.hp = boss.maxHp = bossProfiles[boss.index - 1].hp;
    }
  }

  saveStory() {
    const mode = this.mode === 'settings' ? (this.settingsFrom === 'paused' ? this.resumeMode : 'title')
      : this.mode === 'paused' ? this.resumeMode : this.mode;
    if (this.demo || !saveModes.includes(mode)) return;
    this.saveElapsed = 0;
    const save = {
      version: 6, mode, run: { ...this.snapshot(this.level), seed: this.floorSnapshot.seed },
      chapterStart: this.chapterStart, bossStart: this.bossStart,
      clearedLift: mode === 'upgrade' || mode === 'lift' && this.liftLeg === 'exit',
      adUpgradeUsed: this.adUpgradeUsed,
    };
    try {
      const serialized = JSON.stringify(save);
      this.storySave = JSON.parse(serialized);
      this.platform.setStorage(storyKey, serialized);
    } catch {
      // Keep the run playable when the storage API is unavailable.
    }
  }

  startStory(fresh = false) {
    this.demoNotice = null;
    const save = !fresh && this.storySave;
    if (!save) {
      if (fresh) {
        for (const key of [storyKey, 'commute-collection', 'commute-collection-v2']) this.platform.removeStorage(key);
        this.storySave = null;
      }
      this.reset();
      this.saveStory();
      return;
    }
    this.demo = false;
    this.chapterStart = save.chapterStart;
    this.bossStart = save.bossStart;
    if (save.mode === 'complete' || (save.clearedLift && save.run.defeatedBosses.includes(bossIndexAt(save.run.level)))) {
      this.restoreFloor(save.run);
      this.mode = save.mode === 'complete' ? 'complete' : 'upgrade';
      this.adUpgradeUsed = save.adUpgradeUsed;
      this.newWeapon = weaponFor(bossIndexAt(this.level))?.name;
      return;
    }
    this.restartChapter();
  }

  returnToTitle() {
    this.saveStory();
    this.finishDemo();
  }

  reset() {
    this.demo = false;
    this.level = 1;
    this.best = 0;
    this.kills = this.breaks = this.heat = 0;
    this.upgrades = [1];
    this.unlockedCount = 1;
    this.defeatedBosses = [];
    this.equipped = [0];
    this.invested = [0];
    this.weapon = 0;
    this.loadFloor();
    this.chapterStart = this.floorSnapshot;
    this.bossStart = null;
  }

  snapshot(level) {
    return {
      level, upgrades: this.upgrades.slice(), invested: this.invested.slice(), equipped: this.equipped.slice(),
      unlockedCount: this.unlockedCount, heat: this.heat, kills: this.kills, breaks: this.breaks, best: this.best,
      weapon: this.weapon, defeatedBosses: this.defeatedBosses.slice(),
    };
  }

  restoreFloor(snapshot) {
    Object.assign(this, snapshot, { upgrades: snapshot.upgrades.slice(), invested: snapshot.invested.slice(),
      equipped: snapshot.equipped.slice(), defeatedBosses: snapshot.defeatedBosses.slice() });
    this.newWeapon = null;
    this.loadFloor(snapshot.seed);
  }

  retry(snapshot) {
    this.bossStart = null;
    this.restoreFloor(snapshot);
    this.saveStory();
  }

  restartChapter() {
    if (this.bossStart) {
      const start = JSON.parse(JSON.stringify(this.bossStart));
      this.restoreFloor(start.run);
      Object.assign(this, { solids: start.solids, enemies: start.enemies, player: start.player, camera: 0 });
      if (start.rooms) this.rooms = start.rooms;
      this.doorways = start.doorways ?? [];
      this.boss = this.enemies.find(enemy => enemy.boss && !enemy.weak);
      if (this.boss) {
        const profile = bossProfiles[this.boss.index - 1];
        Object.assign(this.boss, { hp: profile.hp, maxHp: profile.hp,
          hitHalfWidth: profile.hitHalfWidth, hitHalfHeight: profile.hitHalfHeight });
      }
      if (this.boss && (this.boss.y < this.bossBand(this.boss.index).top ||
          this.boss.y > this.bossBand(this.boss.index).bottom ||
          this.boss.x < (this.boss.hitHalfWidth ?? 8) ||
          this.boss.x > WIDTH - (this.boss.hitHalfWidth ?? 8) ||
          this.wallAt(this.boss.x, this.boss.y, this.boss.hitHalfWidth ?? 8, this.boss.hitHalfHeight ?? 8))) {
        const position = this.bossPosition(this.boss.x, this.boss.index);
        if (position) Object.assign(this.boss, position, { targetX: position.x, targetY: position.y });
      }
      if (this.boss?.index === 2) {
        for (const wall of this.solids) {
          if (wall.projectionCover && wall.dropTime !== undefined) wall.flameCover = true;
        }
        if (!this.solids.some(wall => wall.flameCover)) this.addFlameCover(this.boss);
      }
      this.floorSnapshot = start.floorSnapshot;
    } else {
      this.restoreFloor(this.chapterStart);
      this.chapterStart = this.floorSnapshot;
    }
    this.saveStory();
  }

  loadFloor(seed = Math.floor(Math.random() * 4294967296)) {
    this.floorSnapshot = { ...this.snapshot(this.level), seed };
    Object.assign(this, office(this.level, seededRandom(seed), this.demo));
    this.encounter = makeEncounter(this.level, seed ^ 0x6b192373, this.defeatedBosses);
    this.enemies = this.encounter.enemies;
    if (!this.demo) this.placeSceneCrew();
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
    this.camera = Math.max(0, this.floorLength - this.height);
    this.boss = null;
    this.bossFloor = this.encounter.bossIndex > 0;
    this.spawnGate = 0;
    this.armoryScroll = 0;
    this.adScroll = 0;
    this.adSelecting = false;
    this.adUpgradeUsed = false;
    this.configTouch = null;
    this.hazards = [];
    this.fallingProps = [];
    this.nextFloorDrop = 0;
    this.floorDropMarks = this.level >= 12 ? [0.23, 0.48, 0.72]
      : this.level >= 9 ? [0.3, 0.66] : [5, 7].includes(this.level) ? [0.42] : [];
    this.crewShots = [];
    this.flameFans = [];
    this.electricShots = [];
    this.cryoMists = [];
    this.cryoTick = 0;
    this.scorches = new Map();
    this.stagedCrew = [];
    this.newWeapon = null;
    this.heatGain = 0;
    this.heatGainTime = 0;
    this.bullets = [];
    this.stapleMarks = [];
    this.beams = [];
    this.particles = [];
    this.impacts = [];
    this.puddles = [];
    this.speechIndex = Math.floor(Math.random() * chatter.length);
    this.touch = null;
    this.cooldown = this.shake = this.hurt = 0;
    this.mode = 'play';
  }

  openDemo() {
    this.demoSetup = {
      tab: 'weapons', level: 1, floor: 1, weapons: [0, 1],
      kinds: crewNames.map((_, kind) => kind), bosses: [], useFloor: true,
    };
    this.mode = 'demoSetup';
  }

  startDemo() {
    const setup = this.demoSetup;
    if (!setup || setup.weapons.length !== 2 || (!setup.kinds.length && !setup.bosses.length && !setup.useFloor)) return;
    this.reset();
    this.demo = true;
    this.level = setup.floor;
    this.equipped = setup.weapons.slice();
    this.weapon = this.equipped[0];
    this.unlockedCount = Math.max(...this.equipped) + 1;
    this.upgrades = [];
    for (const index of this.equipped) this.upgrades[index] = setup.level;
    this.heat = Infinity;
    this.loadFloor();
    this.bossFloor = false;
    const formal = bossIndexAt(setup.floor);
    const demoBosses = setup.useFloor ? formal ? [formal] : [] : setup.bosses;
    const crew = setup.useFloor ? this.encounter.enemies.map(enemy => ({ ...enemy, reward: 0 }))
      : makeDemoCrew(this.encounter, setup.kinds);
    this.enemies = crew.concat(demoBosses.map((index, i) => ({
      ...this.createBoss(index), demoTarget: true, planned: true, active: false, reward: 0,
      x: demoBosses.length === 1 ? WIDTH / 2 : 43 + i * 52, progress: 1, spawnDelay: 0.35 + i * 0.55, entry: 'room',
    })));
    this.placeSceneCrew();
  }

  finishDemo(note = null) {
    this.combatAudio.stop();
    this.reset();
    this.demoNotice = note;
    this.mode = 'title';
  }

  tapDemo(x, y) {
    const setup = this.demoSetup;
    const layout = demoLayout(this.height, this.top);
    if (y >= layout.buttons && y < layout.buttons + 25) {
      if (x >= 16 && x < 80) this.mode = 'title';
      if (x >= 88 && x < 176) this.startDemo();
      return;
    }
    if (x < 16 || x >= 176) return;
    if (y >= layout.tabs && y < layout.tabs + 24) {
      setup.tab = x < 96 ? 'weapons' : 'enemies';
      return;
    }
    if (setup.tab === 'weapons') {
      if (y >= layout.list && y < layout.list + 114) {
        const index = Math.floor((y - layout.list) / 38) * 2 + Number(x >= 96);
        if (index >= WEAPON_COUNT) return;
        if (setup.weapons.includes(index)) setup.weapons = setup.weapons.filter(weapon => weapon !== index);
        else if (setup.weapons.length < 2) setup.weapons.push(index);
      } else if (y >= layout.controls && y < layout.controls + 23) {
        if (x >= 132) setup.level = setup.level >= MAX_WEAPON_LEVEL ? 1
          : setup.level === 1 ? 10 : Math.min(MAX_WEAPON_LEVEL, setup.level + 10);
      }
      return;
    }
    if (y >= layout.list && y < layout.list + 28) {
      if (x < 45) setup.floor = Math.max(1, setup.floor - 1);
      else if (x > 147) setup.floor = Math.min(FINAL_FLOOR, setup.floor + 1);
      return;
    }
    if (y >= layout.list + 31 && y < layout.list + 54) {
      setup.useFloor = !setup.useFloor;
      return;
    }
    if (!setup.useFloor && y >= layout.list + 59 && y < layout.list + 194) {
      const index = Math.floor((y - layout.list - 59) / 27) * 2 + Number(x >= 96);
      const pool = index < crewNames.length ? setup.kinds : setup.bosses;
      const choice = index < crewNames.length ? index : index - crewNames.length + 1;
      const at = pool.indexOf(choice);
      if (choice > bossProfiles.length && pool === setup.bosses) return;
      if (at >= 0) pool.splice(at, 1);
      else pool.push(choice);
    }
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
    this.combatAudio.stop();
    this.resumeMode = this.mode;
    this.mode = 'paused';
    this.touch = null;
    this.configTouch = null;
  }

  startTouch(t) {
    const x = t.clientX / this.scale;
    const y = t.clientY / this.scale;
    if (['title', 'settings', 'resetConfirm', 'complete'].includes(this.mode)) {
      const { buttons, title } = menuLayout(this);
      if (title) {
        if (x >= title.x && x < title.x + title.w && y >= title.y && y < title.y + title.h) {
          const now = Date.now();
          const recent = (this.titleTaps ?? []).filter(tap => now - tap <= 2200);
          recent.push(now);
          this.titleTaps = recent;
          if (recent.length >= 6) {
            this.titleTaps = [];
            this.openDemo();
          }
          return;
        }
        this.titleTaps = [];
      }
      const action = buttons.find(button => x >= button.x && x < button.x + button.w &&
        y >= button.y && y < button.y + button.h)?.id;
      if (action === 'continue') this.startStory();
      if (action === 'new') {
        if (this.storySave) this.mode = 'resetConfirm';
        else this.startStory();
      }
      if (action === 'reset') this.startStory(true);
      if (action === 'cancel') this.mode = 'title';
      if (action === 'settings') {
        this.settingsFrom = 'title';
        this.mode = 'settings';
      }
      if (action === 'back') this.mode = this.settingsFrom;
      if (action === 'exit') this.returnToTitle();
      if (action === 'haptics') {
        this.hapticsEnabled = !this.hapticsEnabled;
        this.platform.setStorage(hapticsKey, this.hapticsEnabled);
      }
      if (action === 'audio') {
        this.combatAudio.enabled = !this.combatAudio.enabled;
        if (!this.combatAudio.enabled) this.combatAudio.stop();
        this.platform.setStorage(audioKey, this.combatAudio.enabled);
      }
      return;
    }
    if (this.mode === 'demoSetup') {
      this.tapDemo(x, y);
      return;
    }
    if (this.mode === 'over') {
      if (x < 27 || x > 165) return;
      const action = failureButtons.find(({ offset }) => y >= this.height / 2 + offset &&
        y < this.height / 2 + offset + 24)?.id;
      if (action === 'retryChapter') this.restartChapter();
      if (action === 'retryFloor') this.retry(this.floorSnapshot);
      if (action === 'exit') this.returnToTitle();
      return;
    }
    if (this.mode === 'paused') {
      if (x < 37 || x > 155) return;
      const action = pauseActions.findIndex(button =>
        y >= this.height / 2 + button.offset && y <= this.height / 2 + button.offset + 23);
      if (action === 0) this.mode = this.resumeMode;
      if (action === 1) {
        this.settingsFrom = 'paused';
        this.mode = 'settings';
      }
      if (action === 2) this.returnToTitle();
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
        area: showAdTestButtons && this.adSelecting ? 'ad' : x >= 4 && x < 63 ? 'armory' : null,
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
    if (showAdTestButtons && drag.area === 'ad' && drag.startY >= layout.adY + 23 && drag.startY < layout.adY + 77) {
      this.adScroll = clamp(this.adScroll + drag.x - x, 0, Math.max(0, this.unlockedCount * adCardWidth - 160));
    } else if (drag.area === 'armory' && drag.startY >= layout.listTop && drag.startY < layout.listEnd) {
      const visible = layout.listEnd - layout.listTop;
      this.armoryScroll = clamp(this.armoryScroll + drag.y - y, 0, Math.max(0, this.unlockedCount * armoryRow - visible));
    }
    drag.x = x;
    drag.y = y;
  }

  tapConfiguration(x, y) {
    const layout = liftLayout(this.height);
    if (showAdTestButtons && this.adSelecting) {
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
    if (x >= 67 && x < 125 && y >= layout.actionsY && y < layout.actionsY + 71) {
      const offset = y - layout.actionsY;
      if (offset < 21 && this.equipped.length) {
        this.mode = 'lift';
        this.liftLeg = 'exit';
        this.liftTime = LIFT_EXIT_DURATION;
      } else if (showAdTestButtons && offset >= 24 && offset < 45 && !this.adUpgradeUsed &&
          this.upgrades.some(level => level < storyWeaponLimit(this.level))) {
        this.adSelecting = true;
        this.adScroll = 0;
      } else if (offset >= layout.exitOffset && offset < layout.exitOffset + 21) {
        this.returnToTitle();
      }
      return;
    }
    if (x < 6 || x >= 60 || y < layout.listTop || y >= layout.listEnd) return;
    const scrollY = y - layout.listTop + this.armoryScroll;
    const index = Math.floor(scrollY / armoryRow);
    const localY = scrollY % armoryRow;
    if (index >= this.unlockedCount) return;
    if (localY >= 16 && localY < 28) {
      if (x < 33) this.toggleEquipped(index);
      else this.resetWeapon(index);
    } else if (localY >= 30 && localY < 42) {
      this.upgradeWeapon(index);
    }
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

  wallAt(x, y, r = 0, ry = r) {
    return this.solids.find(b => b.hp > 0 && x + r > b.x && x - r < b.x + b.w &&
      y + ry > b.y && y - ry < b.y + b.h);
  }

  walkAt(x, y, r = 0, ry = r) {
    return this.solids.find(b => b.hp > 0 && !stepOverProps.has(b.type) &&
      x + r > b.x && x - r < b.x + b.w && y + ry > b.y && y - ry < b.y + b.h);
  }

  move(a, dx, dy) {
    const inset = a.hitHalfWidth ?? 8;
    const x = clamp(a.x + dx, inset, WIDTH - inset);
    const y = clamp(a.y + dy, 18, this.floorLength - 12);
    const rx = a.hitHalfWidth ?? (a.kind === 2 ? 6 : 4);
    const ry = a.hitHalfHeight ?? rx;
    if (!this.walkAt(x, a.y, rx, ry)) a.x = x;
    if (!this.walkAt(a.x, y, rx, ry)) a.y = y;
  }

  clearLine(a, b, ignore, projection = false) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    return !this.solids.some(wall => {
      if (!wall.hp || wall === ignore || (projection && (wall.projectionCover || (projection === 'beam' && wall.ice)))) return false;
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
    if (!this.hapticsEnabled || !this.platform.vibrate) return;
    const now = Date.now();
    if (now - this.lastVibration < 100) return;
    this.lastVibration = now;
    try {
      this.platform.vibrate();
    } catch {
      // Some simulators expose the API without a vibration motor.
    }
  }

  hitWall(b, damage, x, y, angle, source) {
    if (b.hp <= 0) return;
    const sound = (b.ice || glassProps.has(b.type)) ? 'hit-glass' : softProps.has(b.type) ? 'hit-soft' : 'hit-hard';
    this.vibrateOnHit();
    if (b.ice && source === 'staple') damage = Math.max(1, Math.round(damage * 0.15));
    b.hp = Math.max(0, b.hp - damage);
    this.combatAudio.impact('material', sound, b.hp ? 1 : b.type === 'glass' || b.type === 'screen' || b.type === 'burstCanister' ? 3 : 2,
      b.hp ? 0.42 : 0.88);
    b.flash = 0.10;
    const m = materials[b.type];
    const [count, scale, shake, spark] = debris[b.type];
    if (b.hp) {
      this.burst(x, y, spark, 6, angle + Math.PI);
      return;
    }
    this.breaks++;
    this.shake = Math.max(this.shake, shake * 0.65);
    if (b.ice && source === 'flame') {
      this.impacts.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, life: 0.72, scale: b.w / 16,
        steam: true });
      return;
    }
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    if (wetProps.has(b.type)) {
      this.puddles.push({ x: cx, y: cy, life: 6, radius: b.type === 'cooler' ? 32 : 26 });
    }
    if (b.type === 'burstCanister') this.burstCanister(b);
    const shards = {
      waterJug: 'water', burstCanister: 'spark',
      iceSmall: 'glass', iceLarge: 'glass',
      sofa: 'foam', bookshelf: 'paper', coffee: 'water', whiteboard: 'ceramic',
      wall: 'chunk', workstation: 'splinter', cartons: 'paper', desk: 'splinter', box: 'paper', metal: 'spark',
      set: 'paper', chair: 'splinter', screen: 'glass', camera: 'spark',
      glass: 'glass', projectionCover: 'glass', plant: 'paper', lamp: 'spark',
      copier: 'paper', cooler: 'water', speaker: 'spark',
    };
    const shape = shards[b.type];
    this.impacts.push({ x: cx, y: cy, life: 0.28, scale, color: spark });
    for (let i = 0; i < count; i++) {
      const fragment = b.type === 'workstation' && i % 4 === 0 ? 'glass'
        : b.type === 'cartons' && i % 5 === 0 ? 'chunk'
        : b.type === 'bookshelf' && i % 3 === 0 ? 'splinter'
        : b.type === 'coffee' && i % 4 === 0 ? 'ceramic' : shape;
      const a = wetProps.has(b.type) || i % 3 === 0 ? Math.random() * Math.PI * 2 : angle + (Math.random() - 0.5) * 2.7;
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
    if (!wetProps.has(b.type)) this.burst(x, y, '#fff4de', 10, angle + Math.PI);
  }

  burstCanister(source) {
    const x = source.x + source.w / 2;
    const y = source.y + source.h / 2;
    const origin = { x, y };
    const range = 39;
    this.combatAudio.impact('explosion', 'blast', 3, 0.77);
    this.impacts.push({ x, y, life: 0.38, radius: range, explosion: true });
    for (const enemy of this.enemies) {
      if (!enemy.active || !enemy.hp || distance(origin, enemy) > range || !this.clearLine(origin, enemy)) continue;
      const angle = Math.atan2(enemy.y - y, enemy.x - x);
      this.hitEnemy(enemy, 125, angle, 72, 0.25);
    }
    for (const wall of this.solids) {
      if (!wall.hp) continue;
      const center = { x: wall.x + wall.w / 2, y: wall.y + wall.h / 2 };
      if (distance(origin, center) > range || !this.clearLine(origin, center, wall)) continue;
      this.hitWall(wall, 38, center.x, center.y, Math.atan2(center.y - y, center.x - x));
    }
  }

  upgradeWeapon(index, free = false) {
    if (index < 0 || index >= this.unlockedCount) return false;
    const level = this.upgrades[index];
    if (level >= storyWeaponLimit(this.level)) return false;
    const cost = free ? 0 : upgradeCost(level);
    if (this.heat < cost) return false;
    this.heat -= cost;
    this.invested[index] += cost;
    this.upgrades[index]++;
    return true;
  }

  hitEnemy(e, damage, angle, force, stun, beamColor, electric = false) {
    if (e.hp <= 0 || damage <= 0) return;
    if (e.frozen > 0) damage = Math.round(damage * (e.freezeBonus || 1.5));
    this.vibrateOnHit();
    e.hp = Math.max(0, e.hp - damage);
    e.station = null;
    this.combatAudio.impact('enemy', 'blast', e.hp ? 1 : 2, e.hp ? 0.29 : 0.8);
    e.flash = beamColor ? 0.055 : 0.12;
    e.stun = Math.max(e.stun, stun);
    e.vx = Math.cos(angle) * force;
    e.vy = Math.sin(angle) * force;
    if (electric) {
      markShock(e);
      this.burst(e.x, e.y, '#b5ecff', e.hp ? 5 : 9, angle);
    } else if (beamColor) {
      e.burn = e.hp ? 0.42 : 0.62;
      e.burnColor = beamColor;
      this.burst(e.x, e.y, beamColor, 6, angle);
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
    const weapon = weaponFor(type);
    if (weapon.mode === 'flame') {
      fireFlame(this, level);
      this.combatAudio.play('fire-flame');
      return;
    }
    if (weapon.mode === 'electric') {
      fireElectric(this, level);
      this.combatAudio.play('fire-electric');
      return;
    }
    if (weapon.mode === 'cryo') {
      fireCryo(this, level);
      this.combatAudio.play('fire-cryo');
      return;
    }
    const { tier, color, accent } = weaponEffect(weapon.mode, level);
    this.combatAudio.play(weapon.mode === 'beam' ? 'laser' : 'fire-heavy');
    if (weapon.mode === 'beam') {
      this.cooldown = projectionCooldown(level);
      this.fireProjection(level, color, tier, accent);
      return;
    }

    this.cooldown = Math.max(0.105, 0.19 - level * 0.008);
    if (tier) this.stapleMarks.push({ kind: 'muzzle', x: p.x, y: p.y - 6, color, accent, tier, life: 0.11, maxLife: 0.11 });
    this.bullets.push({
      x: p.x, y: p.y, fromY: p.y, speed: 290 + Math.min(level, 24) * 8,
      remaining: p.y - this.camera + 48,
      damage: 7 + level * 2,
      force: 33 + Math.min(level, 12) * 5, stun: Math.min(0.28, 0.025 * level),
      passes: level >= 90 ? 4 : level >= 70 ? 3 : level >= 60 ? 2 : level >= 30 ? 1 : 0,
      pierces: 0, color, accent, tier, level, halfWidth: 4 + Math.min(4, Math.floor(level / 4)),
    });
    this.burst(p.x, p.y - 7, color, 2 + Math.min(12, level), -Math.PI / 2);
  }

  fireProjection(level, color, tier, accent) {
    const { x, y } = this.player;
    const top = Math.min(y, Math.max(0, Math.floor(this.camera) - 16));
    const struck = new Set();
    const refractingIce = new Set(this.solids.filter(target => target.ice && target.hp > 0));
    const pulses = [];
    const lanes = [];

    const verticalRange = y - top;
    const sideScale = Math.max(0, Math.min(1, (Math.min(x, WIDTH - x) - 1) / 14));
    for (const { offset, near, far, width, tint } of projectionLanes(level)) {
      const laneX = x + offset * sideScale;
      if (laneX < 0 || laneX > WIDTH) continue;
      const startY = y - verticalRange * near;
      const innerEnd = Math.min(startY, top + verticalRange * far);
      const beamStart = { x: laneX, y: startY };
      if (offset && !this.clearLine({ x: laneX, y }, beamStart, null, true)) continue;
      let end = innerEnd;
      const laneDamage = Math.round((9 + level * 3) * (offset === 0 ? 1 : 0.78));

      const contacts = [];
      for (const target of this.solids) {
        const at = Math.min(startY, target.y + target.h);
        if ((target.hp || refractingIce.has(target)) && laneX >= target.x && laneX <= target.x + target.w &&
            target.y < startY && at >= innerEnd) contacts.push({ target, at, wall: true });
      }
      for (const target of this.enemies) {
        if (target.active && target.hp && target.y >= innerEnd && target.y < startY &&
            Math.abs(target.x - laneX) <= (target.hitHalfWidth ?? (target.kind === 2 ? 9 : 6)) + width / 2 &&
            this.clearLine({ x: laneX, y: target.y }, target, null, 'beam')) {
          contacts.push({ target, at: target.y, wall: false });
        }
      }
      contacts.sort((a, b) => b.at - a.at || Number(b.wall) - Number(a.wall));

      let throughCover = false;
      let strength = 1;
      let iceAt;
      for (const { target, at, wall } of contacts) {
        const refraction = wall && refractingIce.has(target);
        if (wall && target.projectionCover && target.hp > 0) throughCover = true;
        if (!struck.has(target) && target.hp > 0) {
          struck.add(target);
          if (wall) {
            this.hitWall(target, Math.max(1, Math.round(laneDamage * strength)), laneX, at, -Math.PI / 2);
            pulses.push({ x: laneX, y: at, kind: refraction ? 'ice' : target.hp > 0 ? (target.projectionCover ? 'phase' : 'stop') : 'break' });
          } else {
            const multiplier = target.boss && target.index === 2 && !target.weak
              ? (throughCover ? 7 : 5.75) : 1;
            this.hitEnemy(target, Math.max(1, Math.round(laneDamage * multiplier * strength)), -Math.PI / 2, 33 + Math.min(12, level) * 8,
              0.10 + Math.min(0.33, level * 0.028), color);
            pulses.push({ x: target.x, y: at, kind: 'enemy' });
          }
        }
        if (refraction) {
          iceAt ??= at;
          strength *= 0.5;
        }
        if (wall && target.hp > 0 && !target.projectionCover && !target.ice) {
          end = at;
          break;
        }
      }
      lanes.push({ x: laneX, y: startY, end, width, tint, iceAt, main: offset === 0 });
    }

    this.beams.length = 0;
    const duration = 0.32 + Math.min(0.09, tier * 0.011);
    this.beams.push({ x, y, lanes, color, accent, tier, pulses, duration, life: duration, sideScale });
    this.burst(x, y - 4, color, 5, -Math.PI / 2);
    this.shake = Math.max(this.shake, 0.34);
  }

  stapleImpact(bullet, target, wall) {
    if (bullet.level < 50) return;

    this.stapleMarks.push({
      kind: 'blast', x: bullet.x, y: bullet.y, color: bullet.color, accent: bullet.accent,
      tier: bullet.tier, life: 0.25, maxLife: 0.25,
    });
    this.shake = Math.max(this.shake, 1.4 + (bullet.tier - 5) * 0.15);
    this.burst(bullet.x, bullet.y, bullet.color, 12 + bullet.tier, -Math.PI / 2);
    const origin = { x: bullet.x, y: bullet.y + (wall ? 3 : 0) };
    const radius = 17 + (bullet.tier - 5) * 2;
    for (const enemy of this.enemies) {
      if (enemy === target || !enemy.active || !enemy.hp || distance(origin, enemy) > radius ||
          !this.clearLine(origin, enemy)) continue;
      const angle = Math.atan2(enemy.y - origin.y, enemy.x - origin.x);
      this.hitEnemy(enemy, Math.max(1, Math.round(bullet.damage * 0.25)), angle, 62, 0.15);
    }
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
          this.hitWall(wall, b.damage, b.x, b.y, -Math.PI / 2, 'staple');
          if (wall.hp === 0 && b.passes > 0) {
            b.passes--;
            b.pierces++;
            this.stapleMarks.push({
              kind: 'pierce', x: b.x, y: b.y, color: b.color, accent: b.accent,
              tier: b.tier, life: 0.21, maxLife: 0.21,
            });
            continue;
          }
          this.stapleImpact(b, wall, true);
          b.remaining = 0;
          break;
        }
        const enemy = this.enemies.find(e => e.active && e.hp > 0 &&
          Math.abs(b.y - e.y) < (e.hitHalfHeight ?? (e.kind === 2 ? 8 : 6)) &&
          Math.abs(b.x - e.x) < (e.hitHalfWidth ?? (e.kind === 2 ? 9 : 6)) + b.halfWidth && this.clearLine(b, e));
        if (enemy) {
          this.hitEnemy(enemy, b.damage, -Math.PI / 2, b.force, b.stun);
          this.stapleImpact(b, enemy, false);
          b.remaining = 0;
        }
      }
    }
    this.bullets = this.bullets.filter(b => b.remaining > 0);
  }

  enterCrew(e) {
    if (e.boss) {
      const position = this.bossPosition(e.x, e.index, e.weak);
      if (!position) return false;
      Object.assign(e, position, { targetX: position.x, targetY: position.y });
      if (e.demoTarget && e.index === 2 && !this.solids.some(wall => wall.flameCover)) this.addFlameCover(e);
      return true;
    }
    const top = Math.ceil(this.camera + this.top + 29);
    const radius = e.kind === 2 ? 6 : 4;
    const mid = this.camera + this.height / 2 - 9;
    if (mid < top + 18) return false;

    if (e.entry === 'return') {
      const upper = Math.max(18, Math.ceil(this.camera + this.top + 5));
      for (let y = upper; y + 24 <= mid; y += 6) {
        for (const x of [96, 52, 140, 27, 165, 10, WIDTH - 10]) {
          if (Math.hypot(this.player.x - x, this.player.y - (y + 24)) < 32 ||
              this.enemies.some(other => other !== e && other.active && other.hp &&
                Math.abs(other.x - x) < radius + 6 && other.y >= y - 6 && other.y <= y + 30) ||
              [y, y + 6, y + 12, y + 18, y + 24].some(at => this.wallAt(x, at, radius))) continue;
          e.x = x;
          e.y = y;
          e.arrival = { x, y: y + 24 };
          return true;
        }
      }
      return false;
    }

    if (e.entry === 'room') {
      for (const opening of this.doorways) {
        const x = opening.x + opening.w / 2;
        const y = opening.y + opening.h / 2;
        if (y < top || y + 17 > mid || Math.hypot(this.player.x - x, this.player.y - y) < 36 ||
            this.enemies.some(other => other !== e && other.active && other.hp &&
              Math.hypot(other.x - x, other.y - y) < 14) ||
            [0, 6, 12, 17].some(offset => this.wallAt(x, y + offset, radius))) continue;
        Object.assign(e, { x, y, arrival: { x, y: y + 17 } });
        return true;
      }
    }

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

  placeSceneCrew() {
    const stations = crewStations(this.rooms, this.solids);
    const candidates = this.enemies.filter(enemy => !enemy.boss && enemy.progress > 0.05);
    const ordinary = candidates.filter(enemy => enemy.kind !== 1 && enemy.kind !== 2);
    const pool = ordinary.length >= stations.length ? ordinary : candidates;
    for (const [index, station] of stations.entries()) {
      const enemy = pool[index];
      if (!enemy) break;
      Object.assign(enemy, { x: station.x, y: station.y, station, active: true, entered: true });
    }
  }

  createBoss(index, weak = false) {
    const style = index - 1;
    const profile = bossProfiles[style];
    const baseHp = profile.hp;
    const hp = weak ? profile.weakHp ?? Math.round(baseHp * 0.45) : baseHp;
    const position = this.bossPosition(WIDTH / 2, index, weak) ?? { x: WIDTH / 2, y: this.bossBand(index).bottom };
    return {
      boss: true, weak, index, style, kind: 2, active: true,
      ...position,
      weapon: weaponFor(index), weaponLevel: profile.floor,
      targetX: position.x, targetY: position.y,
      hitHalfWidth: weak ? undefined : profile.hitHalfWidth,
      hitHalfHeight: weak ? undefined : profile.hitHalfHeight,
      hp, maxHp: hp, name: profile.name, flash: 0, stun: 0, phase: 0,
      speechTime: 1.4, speech: profile.line, attack: 0, delay: 1,
    };
  }

  summonCrew(boss) {
    const live = [...this.enemies, ...this.stagedCrew].filter(e => e.reinforcement && e.hp > 0).length;
    const count = Math.min(boss.weak ? 1 : 4, summonCap - live);
    for (let i = 0; i < count; i++) {
      const kind = i === 0 && boss.hp <= boss.maxHp / 2 ? 2 : i % 2;
      this.stagedCrew.push({
        x: i % 2 ? WIDTH - 18 : 18, y: boss.y,
        kind, speed: [23, 33, 18][kind], reinforcement: true, reward: 0,
        active: false, entry: 'flank', progress: 0, spawnDelay: 0.25 + i * 0.33,
        hp: crewHealth(kind, this.level),
        flash: 0, stun: 0, phase: i, vx: 0, vy: 0, speaks: i === 1,
      });
    }
  }

  addFlameCover(boss) {
    const front = Math.round(Math.max(boss.y + 24, this.bossBand(2).bottom + 12));
    const w = 28;
    const h = 8;
    const player = this.player;
    for (const offset of [0, -45, 45]) {
      const x = Math.round(clamp(boss.x + offset - w / 2, 20, WIDTH - 20 - w));
      for (const shift of [0, 16, -10, 30, -20, 44]) {
        const y = front + shift;
        if (y < boss.y + 18 || y + h > this.camera + this.height - 30 ||
            (player.x > x - 9 && player.x < x + w + 9 && Math.abs(player.y - y) < 15) ||
            [...this.enemies, ...this.stagedCrew].some(e => e.active && e.hp > 0 && e.x > x - 9 &&
              e.x < x + w + 9 && Math.abs(e.y - y) < 16) ||
            this.solids.some(wall => {
              if (!wall.hp) return false;
              const gap = wall.projectionCover ? 10 : 0;
              return x < wall.x + wall.w + gap && x + w + gap > wall.x &&
                y < wall.y + wall.h + gap && y + h + gap > wall.y;
            })) continue;
        this.solids.push({ x, y, w, h, type: 'projectionCover', projectionCover: true,
          hp: materials.projectionCover.hp, flameCover: true, dropTime: 0.28 });
        break;
      }
    }
  }

  summonFlameScreen(boss) {
    const count = 4 + Math.floor(Math.random() * 2);
    const firstSide = Math.random() < 0.5 ? -1 : 1;
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? -firstSide : firstSide;
      for (let attempt = 0; attempt < 7; attempt++) {
        const x = clamp(boss.x + side * (7 + Math.random() * 19), 12, WIDTH - 12);
        const y = boss.y + 21 + i * 12 + Math.random() * 8 + attempt * 7;
        const screenDx = clamp((boss.x - x) / 19, -0.9, 0.9);
        if (y > this.camera + this.height - 16 || this.wallAt(x, y, 5) ||
            Math.hypot(this.player.x - x, this.player.y - y) < 12 ||
            this.enemies.some(e => e.active && e.hp > 0 && Math.hypot(e.x - x, e.y - y) < 10) ||
            this.stagedCrew.some(e => Math.hypot(e.x - x, e.y - y) < 10)) continue;
        this.stagedCrew.push({
          x, y, kind: i === 3 ? 1 : 0, hp: crewHealth(i === 3 ? 1 : 0, this.level), speed: 24,
          reinforcement: true, active: true, entered: true, reward: 0,
          screenTime: 1.1, screenOwner: boss.index, screenX: boss.x, screenDx, dropTime: 0.28,
          phase: 0, stun: 0, flash: 0, vx: 0, vy: 0,
        });
        break;
      }
    }
  }

  bossBand(index, weak = false) {
    const hitHeight = weak ? undefined : bossProfiles[index - 1].hitHalfHeight;
    const headroom = hitHeight ? Math.ceil(15 * hitHeight / 6 - hitHeight) : 20;
    const hudBottom = this.top + Math.max(28, (this.menuButton?.h ?? 21) + 4) + 22;
    const top = Math.ceil(hudBottom + headroom + 5);
    const bottom = Math.max(top + 22, Math.floor(this.height / (index === 2 ? 3 : 4)));
    return { top, bottom };
  }

  bossPosition(preferredX, index, weak = false) {
    const profile = bossProfiles[index - 1];
    const rx = (!weak && profile.hitHalfWidth) || 8;
    const ry = (!weak && profile.hitHalfHeight) || 8;
    const { top, bottom } = this.bossBand(index, weak);
    for (let y = bottom; y >= top; y -= 6) {
      for (const x of [preferredX, 42, 150, 18, WIDTH - 18, 61, 132, 81, 111]) {
        const center = clamp(x, rx, WIDTH - rx);
        if (!this.wallAt(center, y, rx, ry)) return { x: center, y };
      }
    }
    // A broad boss can be boxed out of its preferred band on short screens.
    for (let y = top; y <= this.height * 0.72; y += 3) {
      for (let x = rx; x <= WIDTH - rx; x += 3) {
        if (!this.wallAt(x, y, rx, ry)) return { x, y };
      }
    }
    return null;
  }

  chooseBossTarget(boss) {
    const { top, bottom } = this.bossBand(boss.index, boss.weak);
    for (let attempt = 0; attempt < 8; attempt++) {
      const inset = Math.max(17, boss.hitHalfWidth ?? 8);
      const x = inset + Math.random() * (WIDTH - inset * 2);
      const y = top + Math.random() * (Math.max(bottom, boss.y) - top);
      if (Math.hypot(x - boss.x, y - boss.y) < 23 || this.wallAt(x, y, boss.hitHalfWidth ?? 8, boss.hitHalfHeight ?? 8) ||
          !this.clearLine(boss, { x, y })) continue;
      boss.targetX = x;
      boss.targetY = y;
      return;
    }
    boss.targetX = boss.x;
    boss.targetY = boss.y;
  }

  moveBoss(boss, dt) {
    const { top, bottom } = this.bossBand(boss.index, boss.weak);
    if (Math.hypot(boss.targetX - boss.x, boss.targetY - boss.y) < 5) {
      if (boss.index === 2 && !boss.weak) return;
      this.chooseBossTarget(boss);
    }
    const y = clamp(boss.targetY, top, Math.max(bottom, boss.y));
    const dx = boss.targetX - boss.x;
    const dy = y - boss.y;
    const scale = Math.min(1, (boss.hp <= boss.maxHp / 2 ? 84 : 68) * dt / (Math.hypot(dx, dy) || 1));
    const fromX = boss.x;
    const fromY = boss.y;
    this.move(boss, dx * scale, dy * scale);
    boss.moving = boss.x !== fromX || boss.y !== fromY;
    if (boss.moving) boss.phase += dt;
    else if (dt > 0) this.chooseBossTarget(boss);
  }

  projectBossBeam(boss, fan) {
    const angle = Math.atan2(this.player.y - boss.y, this.player.x - boss.x);
    const spread = !fan ? [0] : boss.weak ? [-0.25, 0.25] : [0, -0.33, 0.33];
    const group = { hit: false };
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
        width: boss.weak ? 9 : 12,
        delay, time: delay + (boss.weak ? 0.23 : 0.34), damage: 14, group,
        color: '#bfa1ff', secondary: '#9cecff',
      });
    }
  }

  executeBossAction(boss, action) {
    if (action === 'screen') {
      this.enemies = this.enemies.filter(enemy => enemy.screenOwner !== boss.index || !enemy.hp);
      this.summonFlameScreen(boss);
      this.addFlameCover(boss);
      return;
    }
    if (action === 'summon') {
      this.summonCrew(boss);
      return;
    }
    if (action === 'beam' || action === 'fan') {
      this.projectBossBeam(boss, action === 'fan');
      return;
    }
    const angle = Math.atan2(this.player.y - boss.y, this.player.x - boss.x);
    if (action === 'electric' || action === 'electricFork') {
      fireBossElectric(this, boss, angle, action === 'electricFork');
      return;
    }
    const group = { hit: false };
    fireBossFlame(this, boss, angle, group, action === 'flameRush');
  }

  fallingPropLandingClear(block) {
    const { x, y, w, h } = block;
    const overlaps = other => x < other.x + other.w + 6 && x + w + 6 > other.x &&
      y < other.y + other.h + 6 && y + h + 6 > other.y;
    const near = actor => actor.x > x - 8 && actor.x < x + w + 8 &&
      actor.y > y - 8 && actor.y < y + h + 8;
    return !this.solids.some(wall => wall.hp > 0 && overlaps(wall)) &&
      !this.fallingProps.some(other => other !== block && overlaps(other)) &&
      !near(this.player) && !this.enemies.some(enemy => enemy.active && enemy.hp > 0 && near(enemy));
  }

  queueIceRain(boss) {
    const bottom = this.camera + this.height / 2;
    const ceiling = this.camera + this.top + 38;
    const visibleIce = this.solids.filter(wall => wall.ice && wall.hp > 0 &&
      wall.y + wall.h > this.camera && wall.y < this.camera + this.height);
    const slots = 3 - visibleIce.length - this.fallingProps.filter(block => block.ice).length;
    const count = Math.min(slots, Math.random() < 0.38 ? 2 : 1);
    const targetX = this.player.x;
    const side = Math.random() < 0.5 ? -1 : 1;
    for (let i = 0; i < count; i++) {
      const block = { ...iceBlocks[Math.random() < 0.36 ? 1 : 0], ice: true, time: 1.05 + i * 0.21, owner: boss };
      const depth = clamp((this.player.y + boss.y) / 2, ceiling, bottom - block.h);
      const lane = i === 0 ? -22 : 38;
      for (const [dx, dy] of [[0, 0], [20, 0], [-20, 0], [40, 0], [-40, 0],
        [0, 22], [22, 22], [-22, 22], [0, -22], [38, -22], [-38, -22]]) {
        block.x = Math.round(clamp(targetX + (lane + dx) * side - block.w / 2, 20, WIDTH - 20 - block.w));
        block.y = Math.round(clamp(depth + dy, ceiling, bottom - block.h));
        if (block.y < ceiling || block.y + block.h > bottom || !this.fallingPropLandingClear(block)) continue;
        this.fallingProps.push(block);
        break;
      }
    }
  }

  advanceBossIce(boss, dt) {
    boss.iceDelay ??= 0.65 + Math.random() * 2.2;
    boss.iceDelay -= dt;
    if (boss.iceDelay > 0) return;
    this.queueIceRain(boss);
    boss.iceDelay = 3.2 + Math.random() * 3.4;
  }

  updateFloorDrops() {
    const mark = this.floorDropMarks[this.nextFloorDrop];
    const span = this.floorLength - this.height;
    if (mark === undefined || this.camera <= 0 || span <= 0 || 1 - this.camera / span < mark) return;
    this.nextFloorDrop++;
    const ice = this.level >= 9;
    if (ice) {
      const occupied = this.solids.filter(wall => wall.ice && wall.hp > 0 &&
        wall.y + wall.h > this.camera && wall.y < this.camera + this.height).length;
      if (occupied + this.fallingProps.filter(block => block.ice).length >= 3) return;
    }
    const seed = this.floorSnapshot.seed ^ (this.nextFloorDrop * 193);
    const random = seededRandom(seed);
    const size = ice ? iceBlocks[Number(this.level >= 11 && random() < 0.45)] : { type: 'cartons', w: 18, h: 13 };
    const block = { ...size, ice, time: 1.05 };
    const upper = this.camera + this.top + 45;
    const lower = this.camera + this.height / 2 - block.h;
    if (upper > lower) return;
    const firstLane = Math.round(48 + random() * 96);
    for (const [dx, dy] of [[0, 0], [-24, 0], [24, 0], [-42, 14], [42, 14],
      [0, -20], [-23, -20], [23, -20], [-56, 24], [56, 24]]) {
      block.x = Math.round(clamp(firstLane + dx - block.w / 2, 20, WIDTH - 20 - block.w));
      block.y = Math.round(clamp((upper + lower) / 2 + dy, upper, lower));
      if (!this.fallingPropLandingClear(block)) continue;
      this.fallingProps.push(block);
      break;
    }
  }

  updateFallingProps(dt) {
    this.fallingProps = this.fallingProps.filter(block => {
      if (block.owner && !block.owner.hp) return false;
      block.time -= dt;
      if (block.time > 0) return true;
      if (this.fallingPropLandingClear(block)) {
        const { x, y, w, h, type } = block;
        this.solids.push({ x, y, w, h, type, ice: block.ice, hp: materials[type].hp });
        this.burst(x + w / 2, y + h / 2, block.ice ? '#b5e5f6' : '#b1a69a', 9, -Math.PI / 2);
      }
      return false;
    });
  }

  advanceBoss(boss, dt) {
    boss.flash = Math.max(0, boss.flash - dt);
    boss.burn = Math.max(0, (boss.burn || 0) - dt);
    boss.speechTime = Math.max(0, boss.speechTime - dt);
    boss.delay -= dt;
    boss.moving = false;
    if (boss.delay > 0) {
      if (!boss.action && boss.delay <= (boss.recovery ?? 0.9)) {
        this.moveBoss(boss, dt);
      }
      return;
    }
    if (boss.action) {
      this.executeBossAction(boss, boss.action);
      const attackTime = { screen: 1.1, flameRush: 1.65, flame: 1.8, electric: 1.65, electricFork: 1.75, fan: 1.6, beam: 1.1 }[boss.action] ?? 0.42;
      boss.recovery = boss.weak ? 1.65 : boss.index === 2 ? 2.05 : boss.hp <= boss.maxHp / 2 ? 0.78 : 1;
      boss.delay = attackTime + boss.recovery;
      boss.action = null;
      this.chooseBossTarget(boss);
      return;
    }
    const profile = bossProfiles[boss.style];
    const primary = profile.attack;
    const enhanced = { beam: 'fan', flame: 'flameRush', electric: 'electricFork' }[primary];
    const angry = !boss.weak && boss.hp <= boss.maxHp / 2;
    const sequence = boss.index === 2 && !boss.weak
      ? flameBossActions
      : boss.weak ? primary === 'beam' ? ['beam', 'fan'] : [primary] : angry
      ? [primary, 'summon', primary, enhanced]
      : [primary, 'summon', primary];
    boss.action = sequence[boss.attack++ % sequence.length];
    if (boss.index === 2 && angry && boss.action === primary) boss.action = enhanced;
    if (boss.action === 'summon' && this.enemies.filter(e => e.reinforcement && e.hp > 0).length >= summonCap) {
      boss.action = primary;
    }
    boss.speech = boss.action === 'screen' ? '前面挡一下！'
      : boss.action === 'summon' ? '把相关的人都拉进来！'
      : boss.action === 'fan' ? '刚收到一个新需求！'
      : boss.action === 'flameRush' ? '限时整改，现在！'
        : boss.action === 'electricFork' ? '备用线路也给我接上！' : profile.threat;
    boss.speechTime = 0.8;
    boss.delay = 0.25;
  }

  updateBoss(dt) {
    if (this.bossFloor && this.camera === 0 && !this.boss &&
        this.enemies.every(enemy => !enemy.planned || enemy.entered || !enemy.hp)) {
      this.boss = this.createBoss(this.encounter.bossIndex);
      this.boss.reward = this.encounter.bossReward;
      this.enemies.push(this.boss);
      if (this.boss.index === 2) this.addFlameCover(this.boss);
      if (!this.demo) {
        this.bossStart = JSON.parse(JSON.stringify({
          run: { ...this.snapshot(this.level), seed: this.floorSnapshot.seed },
          floorSnapshot: this.floorSnapshot, rooms: this.rooms, doorways: this.doorways, solids: this.solids, enemies: this.enemies, player: this.player,
        }));
        this.saveStory();
      }
    }
    for (const boss of this.enemies) {
      if (!boss.boss || !boss.active || boss.arrival) continue;
      if (boss.hp > 0) {
        if (boss.frozen > 0) continue;
        if (boss.index === 3 && !boss.weak) this.advanceBossIce(boss, dt);
        this.advanceBoss(boss, dt);
      } else if (!boss.resolved) {
        boss.resolved = true;
        this.hazards = this.hazards.filter(hazard => hazard.owner !== boss);
        if (!boss.weak && !this.demo) {
          if (!this.defeatedBosses.includes(boss.index)) this.defeatedBosses.push(boss.index);
          if (boss.index >= this.unlockedCount) {
            this.upgrades[boss.index] = 1;
            this.invested[boss.index] = 0;
            this.unlockedCount = boss.index + 1;
          }
          this.newWeapon = boss.weapon.name;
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
        ? y >= 0 && p.y <= (hazard.end ?? this.floorLength) && Math.abs(x) < hazard.width / 2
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

  updateCrewShooter(enemy, dt) {
    const player = this.player;
    if (enemy.aim) {
      enemy.aim.time -= dt;
      if (enemy.aim.time <= 0) {
        if (this.crewShots.length < 3) {
          const { dx, dy } = enemy.aim;
          this.crewShots.push({ x: enemy.x, y: enemy.y, dx, dy, life: 1.9 });
        }
        enemy.aim = null;
        enemy.shotCooldown = 4;
      }
      return true;
    }
    enemy.shotCooldown = Math.max(0, (enemy.shotCooldown ?? 1.2) - dt);
    const range = distance(enemy, player);
    if (enemy.shotCooldown > 0 || range < 36 || range > 110 || !this.clearLine(enemy, player)) return false;
    enemy.aim = { time: 0.65, dx: (player.x - enemy.x) / range, dy: (player.y - enemy.y) / range };
    return true;
  }

  updateCrewShots(dt) {
    for (const shot of this.crewShots) {
      const end = { x: shot.x + shot.dx * 76 * dt, y: shot.y + shot.dy * 76 * dt };
      shot.life -= dt;
      if (this.wallAt(shot.x, shot.y) || !this.clearLine(shot, end) || end.x < 0 || end.x > WIDTH || end.y < this.camera ||
          end.y > this.camera + this.height) shot.life = 0;
      else if (distance(end, this.player) < 7) {
        this.hitPlayer();
        shot.life = 0;
      }
      Object.assign(shot, end);
    }
    this.crewShots = this.crewShots.filter(shot => shot.life > 0);
  }

  updateCrew(dt) {
    const p = this.player;
    const span = Math.max(1, this.floorLength - this.height);
    const progress = span === 1 && this.camera === 0 ? 1 : 1 - this.camera / span;
    let activeCount = this.enemies.filter(e => e.active && e.hp > 0 &&
      !e.boss && e.y >= this.camera && e.y < this.camera + this.height).length;
    this.spawnGate = Math.max(0, this.spawnGate - dt);
    for (const e of this.enemies) {
      if (e.boss && !e.weak && !e.demoTarget) continue;
      e.burn = Math.max(0, (e.burn || 0) - dt);
      if (!e.hp) continue;
      if (e.active && !e.boss && !e.arrival && e.y > this.camera + this.height + 10 &&
          (!e.station || e.y > p.y)) {
        // Requeue the same survivor once the camera has fully passed them.
        e.active = false;
        e.entry = 'return';
        e.progress = 0;
        e.spawnDelay = 0.22;
        e.station = null;
        e.vx = e.vy = 0;
        e.pounce = null;
        continue;
      }
      if (!e.active) {
        if (progress < e.progress) continue;
        e.spawnDelay -= dt;
        if (e.spawnDelay > 0 || this.spawnGate > 0 ||
            (activeCount >= 7 && e.entry !== 'return' && (!this.bossFloor || this.camera > 0) && !e.reinforcement) ||
            !this.enterCrew(e)) continue;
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
      if (e.dropTime > 0) {
        e.dropTime = Math.max(0, e.dropTime - dt);
        continue;
      }
      e.speechTime = Math.max(0, (e.speechTime || 0) - dt);
      if (e.station) {
        const visible = e.y >= this.camera + this.top && e.y <= this.camera + this.height;
        if (!visible || !((distance(e, p) <= 76 && this.clearLine(e, p)) || p.y < e.y + 18)) continue;
        e.station = null;
      }
      const trailing = e.y > p.y + 10;
      if (!trailing && this.camera > 0 && distance(e, p) > Math.max(124, this.height * 0.72)) continue;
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
      if (e.screenTime > 0) {
        const owner = this.enemies.find(boss => boss.boss && boss.index === e.screenOwner && boss.active && boss.hp > 0);
        e.screenTime -= dt;
        if (owner && Math.abs(owner.x - e.screenX) <= 6 &&
            !this.wallAt(e.x + e.screenDx * e.speed * dt, e.y + e.speed * dt, 4)) {
          this.move(e, e.screenDx * e.speed * dt, e.speed * dt);
          continue;
        }
        e.screenTime = 0;
      }
      if (e.kind === 6 && !e.pounce && this.updateCrewShooter(e, dt)) continue;
      if ((!trailing || e.pounce) && this.updatePounce(e, dt)) continue;
      const d = distance(e, p);
      const angle = Math.atan2(p.y - e.y, p.x - e.x);
      let speed = e.speed;
      if (e.entryTime > 0) {
        e.entryTime -= dt;
        speed += 21;
      }
      if (trailing) speed *= 0.55;
      speed *= slowMultiplier(e);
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

    const top = Math.min(this.floorLength - 12, next + this.top + 36, this.liftReady ? this.elevator.y + 12 : Infinity);
    const bottom = Math.min(this.floorLength - 12, next + this.height - this.bottomInset - 33);
    const y = clamp(p.y, top, Math.max(top, bottom));
    if (y === p.y) return;
    if (!this.walkAt(p.x, y, 4)) {
      p.y = y;
      return;
    }
    for (let delta = 2; delta < WIDTH; delta += 2) {
      for (const x of [p.x - delta, p.x + delta]) {
        if (x < 8 || x > WIDTH - 8 || this.walkAt(x, y, 4)) continue;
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
          const chapterClear = bossIndexAt(this.level) > 0;
          this.level++;
          this.loadFloor();
          if (chapterClear) {
            this.chapterStart = this.floorSnapshot;
            this.bossStart = null;
          }
          this.saveStory();
          return;
        }
        if (!this.demo && this.level === FINAL_FLOOR) {
          this.mode = 'complete';
          this.combatAudio.stop();
          this.saveStory();
          return;
        }
        if (this.newWeapon) {
          this.armoryScroll = Math.max(0, this.unlockedCount * armoryRow - (liftLayout(this.height).listEnd - liftLayout(this.height).listTop));
        }
        this.mode = 'upgrade';
        this.saveStory();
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
    if (this.cooldown <= 0 && dt > 0 && !(this.demo && this.liftReady)) this.shoot();
    this.updateBullets(dt);
    updateFlames(this, dt);
    updateElectric(this, dt);
    updateCryo(this, dt);
    for (const mark of this.stapleMarks) mark.life -= dt;
    this.stapleMarks = this.stapleMarks.filter(mark => mark.life > 0);
    this.updateBoss(dt);
    this.updateFloorDrops();
    this.updateFallingProps(dt);
    this.updateHazards(dt);
    this.combatAudio.flushImpacts();
    this.updateCrew(dt);
    this.updateCrewShots(dt);
    for (const b of this.solids) {
      if (b.flash > 0) b.flash -= dt;
      if (b.dropTime > 0) b.dropTime -= dt;
    }
    for (const puddle of this.puddles) puddle.life -= dt;
    this.puddles = this.puddles.filter(puddle => puddle.life > 0);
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
    if (this.demo) {
      if (this.hp <= 0) this.finishDemo('Demo 结束');
      else if (this.liftReady && !this.enemies.some(enemy => !enemy.hp && enemy.shock?.remaining > 0)) {
        this.finishDemo('Demo 清场完成');
      }
    } else if (this.hp <= 0) {
      this.mode = 'over';
      this.touch = null;
      this.saveStory();
    } else if (this.liftReady && Math.abs(p.x - this.elevator.x) <= 24 &&
        Math.abs(p.y - this.elevator.y) <= 15) {
      this.best = this.level;
      this.mode = 'lift';
      this.liftLeg = 'entry';
      this.liftTime = LIFT_DURATION;
      this.touch = null;
      this.saveStory();
    }
  }
}
