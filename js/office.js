export const WIDTH = 192;
export const FLOOR = 880;

export const materials = {
  wall: { hp: 18, color: '#596778', top: '#9eabb6' },
  workstation: { hp: 18, color: '#78604c', top: '#bfa17d' },
  cartons: { hp: 18, color: '#9c7b53', top: '#c9ae83' },
  desk: { hp: 18, color: '#79604b', top: '#bda083' },
  box: { hp: 9, color: '#947753', top: '#d0b48a' },
  metal: { hp: 27, color: '#495763', top: '#849aa5' },
  chair: { hp: 9, color: '#475766', top: '#91a0a5' },
  screen: { hp: 18, color: '#3d5568', top: '#91bacb' },
  camera: { hp: 18, color: '#414b5b', top: '#aab6c4' },
  set: { hp: 9, color: '#505461', top: '#8897a5' },
  glass: { hp: 9, color: '#4c6e7d', top: '#a6c8d0' },
  plant: { hp: 9, color: '#4e695b', top: '#9ab18a' },
  lamp: { hp: 9, color: '#516170', top: '#afc2ca' },
  copier: { hp: 18, color: '#65728f', top: '#c8d9ef' },
  cooler: { hp: 9, color: '#456779', top: '#a3c6d4' },
  speaker: { hp: 18, color: '#454c58', top: '#9ca6af' },
};

export function office(level, random = Math.random) {
  const solids = [];
  const rooms = [];
  const mirror = random() < 0.5;
  const xAt = (x, w = 0) => mirror ? WIDTH - x - w : x;
  const int = (min, max) => min + Math.floor(random() * (max - min + 1));
  const choose = values => values[int(0, values.length - 1)];
  const prop = (x, y, w, h, type, variant = 0) => {
    // The two outer lanes and first stretch remain walkable without breaking objects.
    const left = Math.max(18, Math.min(WIDTH - 18 - w, xAt(x, w)));
    if (y + h > 700 || solids.some(other => left < other.x + other.w && left + w > other.x &&
        y < other.y + other.h && y + h > other.y)) return false;
    solids.push({ x: left, y, w, h, type, variant, hp: materials[type].hp });
    return true;
  };
  const zone = (y, h, style) => rooms.push({ x: 8, y, w: 176, h, style });
  const scatter = (count, bounds, options) => {
    const [minX, minY, maxX, maxY] = bounds;
    for (let i = 0, attempts = 0; i < count && attempts < count * 8; attempts++) {
      const [type, w, h] = choose(options);
      if (prop(int(minX, maxX - w), int(minY, maxY - h), w, h, type, int(0, 2))) i++;
    }
  };
  const divider = (y, options) => {
    const opening = int(1, 6);
    const row = y + int(-5, 5);
    for (let i = 0; i < 9; i++) {
      if (i === opening || i === opening + 1 || random() < 0.24) continue;
      prop(24 + i * 16, row, 16, 8, choose(options));
    }
  };
  const deskRow = (x, y, count) => {
    for (let i = 0; i < count; i++) {
      const left = x + i * 20;
      if (prop(left, y, 20, 14, 'workstation', int(0, 3)) && random() < 0.8) {
        prop(left + 6, y + 16, 8, 7, 'chair');
      }
    }
  };
  zone(576, 166, 'desks');
  // The first row is small. Most obstacles sit beyond it so the opening stays clear.
  deskRow(choose([24, 112]), int(667, 676), int(1, 2));
  if (random() < 0.78) deskRow(int(25, 42), int(610, 624), int(2, 3));
  if (random() < 0.78) deskRow(int(112, 127), int(598, 615), int(1, 2));
  divider(649, ['glass', 'wall', 'glass']);
  scatter(int(2, 4), [20, 574, 172, 640], [['copier', 17, 11], ['cooler', 9, 13], ['plant', 12, 13]]);

  zone(418, 145, 'meeting');
  divider(520, ['glass', 'wall']);
  scatter(int(1, 2), [38, 454, 154, 493], [['desk', 37, 13]]);
  scatter(int(2, 4), [39, 471, 154, 511], [['chair', 8, 7]]);
  prop(int(62, 86), int(427, 438), 42, 7, 'screen');
  scatter(int(2, 4), [18, 435, 174, 510], [['plant', 12, 12], ['cooler', 9, 12], ['copier', 16, 12]]);

  zone(300, 105, 'storage');
  divider(360, ['wall', 'glass', 'metal']);
  scatter(int(3, 6), [20, 375, 172, 402], [['cartons', 24, 16], ['box', 14, 12]]);
  scatter(int(2, 4), [22, 308, 170, 350], [['metal', 19, 12], ['box', 14, 12], ['cartons', 23, 16]]);

  zone(159, 128, 'activity');
  divider(255, ['glass', 'wall']);
  for (const y of [int(186, 194), int(215, 229)]) {
    for (const x of [int(24, 40), int(45, 62), int(125, 138), int(143, 155)]) {
      if (random() < 0.85) prop(x, y, 9, 8, 'chair');
    }
  }
  scatter(int(3, 5), [20, 168, 172, 234], [['plant', 13, 12], ['lamp', 10, 8], ['speaker', 10, 10]]);

  zone(62, 91, 'studio');
  divider(138, ['glass', 'wall']);
  scatter(int(4, 6), [22, 73, 170, 130], [['set', 22, 8], ['camera', 13, 9], ['lamp', 10, 9], ['speaker', 11, 12]]);
  prop(int(64, 86), int(73, 85), 42, 7, 'screen');

  for (const item of [...solids, ...rooms]) item.y += 48;
  return {
    solids, rooms, start: { x: 96, y: 843 },
    elevator: { x: 96, y: 88 },
  };
}
