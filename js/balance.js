export const FIRST_BOSS_HP = 3600;
export const MAX_WEAPON_LEVEL = 99;

export const bossProfiles = [
  { name: '产品经理', hp: FIRST_BOSS_HP, line: '需求还没定！', threat: '紧急需求', damage: 14 },
  { name: '行政总监', hp: 5010, line: '盖完章才能走！', threat: '行政盖章', damage: 17 },
  { name: '演播总监', hp: 5410, line: '灯光组，准备！', threat: '追光扫射', damage: 20 },
];

export function bossFloorFor(index) {
  return index * (index + 5) / 2;
}

export function bossIndexAt(floor) {
  const index = Math.round((Math.sqrt(25 + 8 * floor) - 5) / 2);
  return index > 0 && bossFloorFor(index) === floor ? index : 0;
}

export function floorBudget(floor) {
  if (floor === 1) return 100;
  if (floor === 2) return 150;
  const n = floor - 3;
  return 300 + 90 * n + 10 * n * n;
}

export function upgradeCost(level) {
  const budget = floorBudget(level);
  return budget - Math.floor(budget / 5) +
    (level > 1 ? Math.floor(floorBudget(level - 1) / 5) : 0);
}

const crewStats = [
  { hp: 8, speed: 23, weight: 10 }, { hp: 8, speed: 33, weight: 13 },
  { hp: 24, speed: 18, weight: 26 }, { hp: 8, speed: 23, weight: 10 },
  { hp: 8, speed: 23, weight: 10 },
];

export function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function makeEncounter(level, seed, defeated) {
  const random = seededRandom(seed);
  const pick = values => values[Math.floor(random() * values.length)];
  const bossIndex = bossIndexAt(level);
  const weakIndex = !bossIndex && defeated.length && random() < 0.25 ? pick(defeated) : 0;
  const budget = floorBudget(level);
  const bossReward = bossIndex ? Math.round(budget * 0.35) : 0;
  const weakReward = weakIndex ? Math.round(budget * 0.15) : 0;
  const enemies = [];
  for (let wave = 0; wave < 10; wave++) {
    const count = 2 + Math.floor(random() * 2) + (wave > 0 && level > 1 && random() < Math.min(0.58, level * 0.065) ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const kind = wave === 0 ? pick([0, 3, 4]) : pick([0, 3, 4, 0, 3, 4, 1, 1, 2]);
      const stats = crewStats[kind];
      const entry = pick(['flank', 'run', 'room']);
      enemies.push({
        id: enemies.length, kind, hp: stats.hp, speed: stats.speed, weight: stats.weight,
        x: entry === 'flank' ? pick([15, 177]) : 28 + Math.floor(random() * 136), y: 0,
        progress: 0.05 + wave * 0.084, spawnDelay: 0.15 + i * 0.52 + random() * 0.28,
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
  return { seed, budget, bossIndex, bossReward, weakIndex, weakReward, enemies };
}

const coreWeapons = [
  { name: '钉锋', icon: '钉', mode: 'staple', accent: '#ffd489' },
  { name: '投影仪', icon: '光', mode: 'beam', accent: '#b3caff' },
  { name: '碎纸机', icon: '碎', mode: 'shred', accent: '#a5ffcd' },
  { name: '盖章机', icon: '印', mode: 'stamp', accent: '#ffa7be' },
];

export function weaponFor(index) {
  if (coreWeapons[index]) return coreWeapons[index];
  const series = 2 + Math.floor((index - 4) / 4);
  const base = coreWeapons[(index - 4) % 4];
  return { ...base, name: base.name + '·' + series, variant: series };
}
