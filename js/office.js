export const WIDTH = 192;
const baseFloorLength = 880;
const roomLayout = {
  canteenStart: 4,
  canteenChance: 0.58,
  roundTableChance: 0.68,
  thirdDeskRowChance: 0.56,
};

export function crewStations(rooms, solids) {
  const stations = [];
  for (const room of rooms) {
    const seated = room.style === 'meeting';
    if (!seated && room.style !== 'desks') continue;
    const limit = seated ? 6 : 2;
    const furniture = solids.filter(item => item.type === (seated ? 'desk' : 'workstation') &&
      item.x >= room.x && item.x + item.w <= room.x + room.w &&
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
          if (x < Math.max(12, room.x + 5) || x > Math.min(WIDTH - 12, room.x + room.w - 5) || y < room.y + 9 || y > room.y + room.h - 9 ||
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

export const iceBlocks = [
  { type: 'iceSmall', w: 16, h: 11 },
  { type: 'iceLarge', w: 30, h: 17 },
];

export const materials = {
  waterJug: { hp: 12, color: '#437e9c', top: '#b1e9f5' },
  burstCanister: { hp: 1, color: '#92524a', top: '#ffd195' },
  iceSmall: { hp: 125, color: '#3c7da1', top: '#a7e5f4' },
  iceLarge: { hp: 250, color: '#396b96', top: '#c5edff' },
  projectionCover: { hp: 420, color: '#355368', top: '#9de6f9' },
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
  cooler: { hp: 12, color: '#456779', top: '#a3c6d4' },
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
    if (y < 62 || y + h > (type === 'projectionCover' || type.startsWith('ice') ? 750 : 700) + extension || solids.some(other => overlaps(item, other)) ||
        doorways.some(door => overlaps(item, door))) return false;
    solids.push(item);
    return item;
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
    const preferred = int(1, 6);
    const row = y + int(-5, 5);
    const opening = [preferred, 1, 2, 3, 4, 5, 6].find(slot => {
      const passage = { x: xAt(24 + slot * 16, 32), y: row - 10, w: 32, h: 28 };
      return !solids.some(item => overlaps(item, passage));
    });
    if (opening === undefined) return;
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
  // Keep the opening and the middle approach open while varying the work bays.
  const leftBay = random() < 0.5;
  deskRow(leftBay ? 28 : 104, 672 + extension, int(2, 3));
  deskRow(leftBay ? 104 : 28, 618 + extension, int(2, 3));
  if (random() < roomLayout.thirdDeskRowChance) deskRow(leftBay ? 28 : 104, 582 + extension, 3);
  scatter(3, [22, 568 + extension, 170, 640 + extension],
    [['copier', 17, 11], ['cooler', 11, 14], ['plant', 12, 13]]);

  const socialRoom = level >= roomLayout.canteenStart && random() < roomLayout.canteenChance ? 'canteen' : 'activity';
  const roomsToPlace = ['meeting', 'storage', socialRoom, 'studio', ...extraRooms];
  for (let i = roomsToPlace.length - 1; i > 0; i--) {
    const next = int(0, i);
    [roomsToPlace[i], roomsToPlace[next]] = [roomsToPlace[next], roomsToPlace[i]];
  }
  const splitCount = level >= 13 ? 3 : level >= 10 ? 2 : level >= 8 ? 1 : 0;
  const splitRooms = roomsToPlace.filter(room => !['meeting', 'canteen', 'studio'].includes(room)).slice(0, splitCount);
  for (const [index, style] of roomsToPlace.entries()) {
    const y = 62 + index * 128 + int(0, 7);
    if (splitRooms.includes(style)) {
      const split = index % 2 ? 112 : 72;
      rooms.push(
        { x: xAt(8, split - 8), y, w: split - 8, h: 112, style },
        { x: xAt(split + 8, 176 - split), y, w: 176 - split, h: 112,
          style: style === 'storage' || style === 'archive' ? 'activity' : 'storage' },
      );
      prop(split, y + 6, 8, 31, 'wall', 3);
      prop(split, y + 72, 8, 33, 'glass', 3);
      doorways.push({ x: xAt(split - 12, 32), y: y + 37, w: 32, h: 35 });
    } else {
      zone(y, 112, style);
      if (random() < 0.82) divider(y + int(82, 105), ['glass', 'wall', 'glass']);
    }
    if (style === 'meeting') {
      if (random() < roomLayout.roundTableChance) {
        const tableY = y + 47;
        prop(70, tableY, 52, 26, 'desk', 4);
        for (const [seatX, offset] of [[72, -12], [90, -15], [108, -12], [58, 8], [126, 8],
          [72, 29], [91, 32], [108, 29]]) {
          prop(seatX, tableY + offset, 8, 7, 'chair');
        }
      } else {
        prop(60, y + 49, 69, 15, 'desk');
        for (const x of [62, 79, 96, 113]) {
          prop(x, y + 37, 8, 7, 'chair');
          prop(x, y + 71, 8, 7, 'chair');
        }
      }
      prop(int(51, 95), y + int(12, 19), 43, 8, choose(['whiteboard', 'screen']));
      scatter(3, [18, y + 17, 174, y + 100], [['plant', 12, 12], ['coffee', 12, 13], ['sofa', 29, 12]]);
    } else if (style === 'storage') {
      scatter(int(6, 9), [20, y + 12, 172, y + 107],
        [['cartons', 24, 16], ['box', 14, 12], ['metal', 19, 12], ['bookshelf', 25, 14]]);
    } else if (style === 'activity') {
      prop(choose([23, 129]), y + int(19, 63), 38, 12, 'sofa');
      scatter(int(4, 7), [20, y + 9, 172, y + 102],
        [['desk', 25, 12], ['chair', 9, 8], ['plant', 13, 12], ['coffee', 12, 13], ['bookshelf', 22, 12]]);
    } else if (style === 'canteen') {
      prop(37, y + 13, 86, 12, 'desk', 5);
      prop(136, y + 12, 11, 15, 'cooler');
      for (const x of [39, 112]) {
        for (const dy of [46, 76]) {
          prop(x, y + dy, 24, 13, 'desk', 5);
          prop(x + 8, y + dy - 8, 8, 7, 'chair');
          prop(x + 8, y + dy + 14, 8, 7, 'chair');
        }
      }
    } else if (style === 'pantry') {
      prop(29, y + 26, 30, 14, 'desk');
      prop(37, y + 40, 12, 13, 'coffee');
      prop(71, y + 28, 10, 13, 'cooler');
      prop(87, y + 35, 12, 11, 'waterJug');
      scatter(int(3, 5), [22, y + 42, 172, y + 102],
        [['sofa', 28, 12], ['chair', 9, 8], ['plant', 12, 12], ['desk', 25, 12]]);
    } else if (style === 'archive') {
      for (const x of [27, 70, 123]) prop(x, y + int(23, 36), 22, 13, 'bookshelf');
      scatter(int(3, 5), [22, y + 43, 171, y + 103],
        [['box', 14, 12], ['cartons', 22, 14], ['metal', 19, 12]]);
    } else {
      prop(62, y + 15, 64, 9, 'screen');
      for (const dy of [41, 56, 71]) {
        for (const x of [37, 51, 65, 110, 124, 138]) prop(x, y + dy, 8, 7, 'chair', 2);
      }
      scatter(int(4, 7), [22, y + 15, 170, y + 107],
        [['set', 22, 8], ['camera', 13, 9], ['lamp', 10, 9], ['speaker', 11, 12], ['sofa', 27, 12]]);
    }
  }

  for (const room of rooms) {
    if (room.w < 160) continue;
    const y = room.y + int(28, 70);
    prop(22, y, 10, 13, 'plant', int(0, 2));
    prop(160, y + 9, 10, 13, 'plant', int(0, 2));
  }
  const effects = [
    { type: 'waterJug', w: 13, h: 11, rows: [692, 548] },
    { type: 'burstCanister', w: 12, h: 12, rows: level < 5 ? [425] : [425, 214] },
  ];
  for (const { type, w, h, rows } of effects) for (const row of rows) {
    for (const dx of [0, 35, -35, 60, -60, 20, -20]) {
      if (prop(90 + dx, row + extension, w, h, type) ||
          prop(90 + dx, row - 19 + extension, w, h, type)) break;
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
      scatter(4, [Math.max(22, room.x), room.y + 18, Math.min(171, room.x + room.w), room.y + 106],
        [['desk', 23, 12], ['cartons', 16, 12], ['glass', 14, 8], ['metal', 16, 11]]);
    }
  }

  if (level >= 3 && level <= 9) {
    const rows = level === 3 ? [730] : level <= 6 ? [730, 490] : [730, 490, 250];
    for (const [index, row] of rows.entries()) {
      const lane = index % 2 ? 114 : 58;
      for (const [dx, dy] of [[0, 0], [0, 14], [0, -14], [0, 28], [0, -28],
        [24, 0], [-24, 0], [24, 20], [-24, -20], [48, 0], [-48, 0]]) {
        const panel = prop(lane + dx, row + dy + extension, 28, 8, 'projectionCover');
        if (!panel) continue;
        Object.assign(panel, { projectionCover: true, hp: level === 3 ? 36 : 54 + (level - 4) * 6 });
        break;
      }
    }
  }

  if (level >= 9) {
    const positions = [[116, 711], [58, 550], [109, 397], [49, 238]];
    const count = 1 + Math.floor((level - 9) / 2);
    for (let i = 0; i < count; i++) {
      const [x, y] = positions[i];
      const { type, w, h } = iceBlocks[Number(i > 0 && (i + level) % 2 === 0)];
      for (const [dx, dy] of [[0, 0], [-40, 0], [24, -24], [-56, -25], [39, -35], [0, 23]]) {
        const block = prop(x + dx, y + dy + extension, w, h, type);
        if (!block) continue;
        block.ice = true;
        break;
      }
    }
  }

  for (const item of [...solids, ...rooms, ...doorways]) item.y += 48;
  return {
    solids, rooms, doorways, floorLength: baseFloorLength + extension, start: { x: 96, y: 843 + extension },
    elevator: { x: 96, y: 88 },
  };
}
