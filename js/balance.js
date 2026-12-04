import { flameWeapon } from './flame-fan.js';
import { electricWeapon } from './electric-arc.js';

export const FIRST_BOSS_HP = 2800;
export const MAX_WEAPON_LEVEL = 99;
export const STORY_WEAPON_LIMIT = 30;

export const bossProfiles = [
  { name: '投影产品经理', floor: 3, hp: FIRST_BOSS_HP, line: '需求还没定！', threat: '需求投影', attack: 'beam' },
  { name: '烈焰行政总监', floor: 9, hp: 12000, weakHp: 2255, line: '加班申请还没批！', threat: '火速整改', attack: 'flame' },
  { name: '电弧运维主管', floor: 15, hp: 23700, weakHp: 2435, line: '故障还没排完！', threat: '紧急放电', attack: 'electric' },
];
export const FINAL_FLOOR = bossProfiles[bossProfiles.length - 1].floor;
export const WEAPON_COUNT = 4;

export function chapterAt(floor) {
  const index = bossProfiles.findIndex(profile => floor <= profile.floor);
  return index < 0 ? bossProfiles.length : index + 1;
}

export function bossIndexAt(floor) {
  return bossProfiles.findIndex(profile => profile.floor === floor) + 1;
}

const formalBossReward = floor => bossIndexAt(floor) ? 45 + floor * 2 : 0;

export function floorBudget(floor) {
  return 3 * floorEnemyCount(floor) + formalBossReward(floor);
}

export function upgradeCost(level) {
  return 18 + 4 * (level - 1);
}

export function storyWeaponLimit(floor) {
  return Math.min(STORY_WEAPON_LIMIT, floor >= FINAL_FLOOR - 1 ? STORY_WEAPON_LIMIT : 1 + floor * 2);
}

export const crewNames = ['普通员工 · 蓝灰', '快速员工', '大型员工', '普通员工 · 灰绿', '普通员工 · 暗红'];

const crewStats = [
  { hp: 2, speed: 23, weight: 10 }, { hp: 2, speed: 33, weight: 13 },
  { hp: 4, speed: 18, weight: 21 }, { hp: 2, speed: 23, weight: 10 },
  { hp: 2, speed: 23, weight: 10 },
];

export function crewHealth(kind) {
  return crewStats[kind].hp;
}

export function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function floorEnemyCount(level) {
  return 30 + (level - 1) * 3;
}

export function makeEncounter(level, seed, defeated) {
  const random = seededRandom(seed);
  const pick = values => values[Math.floor(random() * values.length)];
  const bossIndex = bossIndexAt(level);
  const weakIndex = !bossIndex && defeated.length && random() < 0.25 ? pick(defeated) : 0;
  const budget = floorBudget(level);
  const bossReward = formalBossReward(level);
  const weakReward = weakIndex ? Math.round(budget * 0.10) : 0;
  const enemies = [];
  const totalEnemies = floorEnemyCount(level);
  let remainingCrew = totalEnemies - Number(Boolean(bossIndex || weakIndex));
  const waves = [];
  while (remainingCrew > 0) {
    const count = Math.min(remainingCrew, 2 + Math.floor(random() * 3));
    waves.push(count);
    remainingCrew -= count;
  }
  for (const [wave, count] of waves.entries()) {
    for (let i = 0; i < count; i++) {
      const kind = wave === 0 ? pick([0, 3, 4]) : pick([0, 3, 4, 0, 3, 4, 1, 1, 2]);
      const stats = crewStats[kind];
      const entry = pick(['flank', 'run', 'room']);
      enemies.push({
        id: enemies.length, kind, hp: stats.hp, speed: stats.speed, weight: stats.weight,
        x: entry === 'flank' ? pick([15, 177]) : 28 + Math.floor(random() * 136), y: 0,
        progress: 0.05 + wave * 0.76 / Math.max(1, waves.length - 1), spawnDelay: 0.15 + i * 0.52 + random() * 0.28,
        entry, phase: random() * 6, stun: 0, flash: 0, vx: 0, vy: 0,
        active: false, speaks: (i + wave) % 3 === 0, planned: true,
      });
    }
  }

  const pool = budget - bossReward - weakReward;
  const weightTotal = enemies.reduce((sum, e) => sum + e.weight, 0);
  let remaining = pool;
  const shares = enemies.map(enemy => {
    const weighted = pool * enemy.weight;
    enemy.reward = Math.floor(weighted / weightTotal);
    remaining -= enemy.reward;
    return { enemy, remainder: weighted % weightTotal };
  });
  shares.sort((a, b) => b.remainder - a.remainder || a.enemy.id - b.enemy.id);
  for (let i = 0; i < remaining; i++) shares[i].enemy.reward++;
  return { seed, budget, totalEnemies, bossIndex, bossReward, weakIndex, weakReward, enemies };
}

export function makeDemoCrew(encounter, kinds) {
  if (!kinds.length) return [];
  const allowed = new Set(kinds);
  const crew = encounter.enemies.filter(enemy => allowed.has(enemy.kind));
  for (const kind of kinds) {
    if (crew.some(enemy => enemy.kind === kind)) continue;
    const sample = encounter.enemies[crew.length % encounter.enemies.length];
    crew.push({ ...sample, ...crewStats[kind], kind });
  }
  return crew.map((enemy, id) => ({
    ...enemy, id, reward: 0,
    progress: 0.05 + id * 0.74 / Math.max(1, crew.length - 1),
  }));
}

const coreWeapons = [
  { name: '钉锋', icon: '钉', mode: 'staple', accent: '#ffd489' },
  { name: '投影仪', icon: '光', mode: 'beam', accent: '#b3caff' },
  flameWeapon, electricWeapon,
];

export function weaponFor(index) {
  return coreWeapons[index];
}

export function migrateWeaponSnapshot(snapshot) {
  const kept = [];
  const ids = new Map();
  let refund = 0;
  for (let old = 0; old < snapshot.unlockedCount; old++) {
    if (old >= 2) {
      refund += snapshot.invested[old] || 0;
    } else {
      ids.set(old, kept.length);
      kept.push(old);
    }
  }
  const equipped = snapshot.equipped.filter(old => ids.has(old)).map(old => ids.get(old));
  if (!equipped.length) equipped.push(0);
  const weapon = ids.get(snapshot.weapon);
  return {
    ...snapshot, equipped, weapon: equipped.includes(weapon) ? weapon : equipped[0],
    upgrades: kept.map(old => snapshot.upgrades[old] || 1),
    invested: kept.map(old => snapshot.invested[old] || 0),
    unlockedCount: kept.length, heat: snapshot.heat + refund,
  };
}

const effectPalettes = {
  staple: ['#ffe6a4', '#ffaf67', '#ff806b', '#ffe270', '#fff9c2', '#f0b1ff', '#9be7ff', '#ff9871', '#fff1a1', '#ffd8ff'],
  beam: ['#9bd5ff', '#9aeaff', '#aeb8ff', '#d5a0ff', '#f49ada', '#85ffe4', '#8fbcff', '#ffaac1', '#dfccff', '#abfff4'],
};

export function weaponEffect(mode, level) {
  const tier = Math.min(9, Math.floor(level / 10));
  const colors = effectPalettes[mode];
  return { tier, color: colors[tier], accent: tier ? colors[(tier + 3) % colors.length] : '#fff8ef' };
}

export function projectionCooldown(level) {
  return 0.94 - (level - 1) * (0.38 / (MAX_WEAPON_LEVEL - 1));
}

const projectionRailDistances = [4.7, 7.3, 9.8, 12.5];

export function projectionLanes(level, random = Math.random) {
  const tier = Math.min(9, Math.floor(level / 10));
  const open = 0.92 + tier * 0.012;
  const pairs = projectionRailDistances.slice(0, Math.min(4, tier));
  const lanes = [{ offset: 0, near: 0, far: 0, width: 7 + Math.min(1, level / 75), tint: 0 }];
  for (const [index, distance] of pairs.entries()) {
    for (const side of [-1, 1]) {
      const length = 0.5 + random() * 0.4;
      const near = (1 - length) * random();
      lanes.push({
        offset: side * (distance * open + (random() - 0.5) * 1.3),
        near, far: 1 - length - near, width: 1,
        tint: tier >= 7 ? ((index * 2 + Number(side > 0)) % 5) + 1 : 0,
      });
    }
  }
  return lanes;
}
