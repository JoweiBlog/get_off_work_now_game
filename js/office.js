export const WIDTH = 192;
const baseFloorLength = 880;

export function crewStations(rooms, solids) {
  const stations = [];
  for (const room of rooms) {
    const seated = room.style === 'meeting';
    if (!seated && room.style !== 'desks') continue;
    const limit = seated ? 6 : 2;
    const furniture = solids.filter(item => item.type === (seated ? 'desk' : 'workstation') &&
      item.y >= room.y && item.y + item.h <= room.y + room.h);
    furniture.sort((a, b) => b.w * b.h - a.w * a.h);
    const group = [];
    for (const table of furniture) {
      const faceX = table.x + table.w / 2;
      const faceY = table.y + table.h / 2;
      const locations = [];
      if (seated) {
        locations.push([table.x - 10, faceY], [table.x + table.w + 10, faceY]);
        for (const fraction of table.w >= 34 ? [0.23, 0.5, 0.77] : [0.5]) {
          locations.push([table.x + table.w * fraction, table.y - 10],
            [table.x + table.w * fraction, table.y + table.h + 10]);
        }
      } else {
        locations.push([faceX, table.y + table.h + 13], [table.x - 10, faceY], [table.x + table.w + 10, faceY]);
      }
      for (const [seatX, seatY] of locations) {
        if (group.length >= limit) break;
        const count = group.length;
        const side = seatX < table.x ? -1 : seatX > table.x + table.w ? 1 : 0;
        for (const offset of [0, 4, 8]) {
          const x = seatX + side * offset;
          const y = seatY + (side ? 0 : Math.sign(seatY - faceY) * offset);
          const near = other => Math.hypot(x - other.x, y - other.y) < 14;
          if (x < 12 || x > WIDTH - 12 || y < room.y + 9 || y > room.y + room.h - 9 ||
              solids.some(item => x + 7 > item.x && x - 7 < item.x + item.w &&
                y + 7 > item.y && y - 7 < item.y + item.h) ||
              stations.some(near) || group.some(near)) continue;
          group.push({ x, y, faceX, faceY, seated });
          break;
        }
        if (!seated && group.length > count) break;
      }
      if (group.length >= limit) break;
    }
    stations.push(...group);
  }
  return stations;
}

export const materials = {
  sofa: { hp: 18, color: '#585268', top: '#9a8da6' },
  bookshelf: { hp: 18, color: '#6c5848', top: '#b2a088' },
  coffee: { hp: 18, color: '#554942', top: '#ac8b75' },
  whiteboard: { hp: 9, color: '#79858a', top: '#c7d0ce' },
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

export function office(level, random = Math.random, demo = false) {
  const solids = [];
  const rooms = [];
  const doorways = [];
  const extraRooms = level < 4 ? [] : level < 10 ? ['pantry'] : ['pantry', 'archive'];
  const extension = extraRooms.length * 128;
  const mirror = random() < 0.5;
  const xAt = (x, w = 0) => mirror ? WIDTH - x - w : x;
  const int = (min, max) => min + Math.floor(random() * (max - min + 1));
  const choose = values => values[int(0, values.length - 1)];
  const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const prop = (x, y, w, h, type, variant = 0) => {
    const left = Math.max(22, Math.min(WIDTH - 22 - w, xAt(x, w)));
    const item = { x: left, y, w, h, type, variant, hp: materials[type].hp };
    if (y < 62 || y + h > 700 + extension || solids.some(other => overlaps(item, other)) ||
        doorways.some(door => overlaps(item, door))) return false;
    solids.push(item);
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
    doorways.push({ x: xAt(24 + opening * 16, 32), y: row - 10, w: 32, h: 28 });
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
  zone(576 + extension, 166, 'desks');
  divider(649 + extension, ['glass', 'wall', 'glass']);
  // The first row is small. Most obstacles sit beyond it so the opening stays clear.
  deskRow(choose([24, 112]), int(667, 676) + extension, int(1, 2));
  if (random() < 0.78) deskRow(int(25, 42), int(610, 624) + extension, int(2, 3));
  if (random() < 0.78) deskRow(int(112, 127), int(598, 615) + extension, int(1, 2));
  scatter(int(2, 4), [20, 574 + extension, 172, 640 + extension], [['copier', 17, 11], ['cooler', 9, 13], ['plant', 12, 13]]);

  const roomsToPlace = ['meeting', 'storage', 'activity', 'studio', ...extraRooms];
  for (let i = roomsToPlace.length - 1; i > 0; i--) {
    const next = int(0, i);
    [roomsToPlace[i], roomsToPlace[next]] = [roomsToPlace[next], roomsToPlace[i]];
  }
  for (const [index, style] of roomsToPlace.entries()) {
    const y = 62 + index * 128 + int(0, 7);
    zone(y, 112, style);
    if (random() < 0.82) divider(y + int(82, 105), ['glass', 'wall', 'glass']);
    if (style === 'meeting') {
      const layout = int(0, 2);
      if (layout === 0) {
        prop(int(53, 85), y + int(44, 64), 58, 14, 'desk');
      } else if (layout === 1) {
        const x = choose([42, 109]);
        prop(x, y + int(30, 46), 20, 37, 'desk');
        prop(x + (x < 80 ? 52 : -52), y + int(61, 79), 32, 11, 'desk');
      } else {
        scatter(2, [24, y + 27, 168, y + 90], [['desk', 35, 13]]);
      }
      scatter(3, [27, y + 37, 165, y + 102], [['chair', 8, 7]]);
      prop(int(51, 95), y + int(12, 19), 43, 8, choose(['whiteboard', 'screen']));
      scatter(3, [18, y + 17, 174, y + 100], [['plant', 12, 12], ['coffee', 12, 13], ['sofa', 29, 12]]);
    } else if (style === 'storage') {
      scatter(int(6, 9), [20, y + 12, 172, y + 107],
        [['cartons', 24, 16], ['box', 14, 12], ['metal', 19, 12], ['bookshelf', 25, 14]]);
    } else if (style === 'activity') {
      prop(choose([23, 129]), y + int(19, 63), 38, 12, 'sofa');
      scatter(int(4, 7), [20, y + 9, 172, y + 102],
        [['desk', 25, 12], ['chair', 9, 8], ['plant', 13, 12], ['coffee', 12, 13], ['bookshelf', 22, 12]]);
    } else if (style === 'pantry') {
      prop(29, y + 26, 30, 14, 'desk');
      prop(37, y + 40, 12, 13, 'coffee');
      prop(71, y + 28, 10, 13, 'cooler');
      scatter(int(3, 5), [22, y + 42, 172, y + 102],
        [['sofa', 28, 12], ['chair', 9, 8], ['plant', 12, 12], ['desk', 25, 12]]);
    } else if (style === 'archive') {
      for (const x of [27, 70, 123]) prop(x, y + int(23, 36), 22, 13, 'bookshelf');
      scatter(int(3, 5), [22, y + 43, 171, y + 103],
        [['box', 14, 12], ['cartons', 22, 14], ['metal', 19, 12]]);
    } else {
      deskRow(choose([22, 113]), y + int(28, 63), int(1, 2));
      prop(int(57, 86), y + int(11, 21), 43, 7, 'screen');
      scatter(int(4, 7), [22, y + 15, 170, y + 107],
        [['set', 22, 8], ['camera', 13, 9], ['lamp', 10, 9], ['speaker', 11, 12], ['sofa', 27, 12]]);
    }
  }

  if (demo) {
    // Put a few targets in the first firing lanes and vary the materials deeper in the floor.
    for (const x of [58, 91, 124]) {
      prop(x, 632 + extension, 14, 9, 'box');
      prop(x, 606 + extension, 14, 8, 'glass');
    }
    scatter(5, [20, 563 + extension, 172, 627 + extension],
      [['workstation', 20, 14], ['desk', 24, 12], ['glass', 14, 8], ['chair', 9, 8]]);
    for (const room of rooms) {
      if (room.style === 'desks') continue;
      scatter(4, [22, room.y + 18, 171, room.y + 106],
        [['desk', 23, 12], ['cartons', 16, 12], ['glass', 14, 8], ['metal', 16, 11]]);
    }
  }

  for (const item of [...solids, ...rooms]) item.y += 48;
  return {
    solids, rooms, floorLength: baseFloorLength + extension, start: { x: 96, y: 843 + extension },
    elevator: { x: 96, y: 88 },
  };
}
