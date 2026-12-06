import { Pixel, TILE as tile } from './reference-office/pixel.js';
import { WIDTH, materials } from './office.js';

const floorTypes = { desks: 0, meeting: 2, storage: 1, activity: 3, studio: 0, canteen: 2, pantry: 3, archive: 1 };
const floorCache = new WeakMap();

function floorFor(rooms, floorLength) {
  if (floorCache.has(rooms)) return floorCache.get(rooms);
  const w = Math.ceil(WIDTH / tile);
  const h = Math.ceil(floorLength / tile);
  const floor = new Uint8Array(w * h).fill(1);
  for (let row = 0; row < h; row++) {
    for (let col = 0; col < w; col++) {
      const x = (col + 0.5) * tile;
      const y = (row + 0.5) * tile;
      const room = rooms.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
      if (room) floor[row * w + col] = floorTypes[room.style] ?? 1;
    }
  }
  const map = { w, h, floor };
  floorCache.set(rooms, map);
  return map;
}

export function drawReferenceFloor(ctx, rooms, camera, height, floorLength) {
  const map = floorFor(rooms, floorLength);
  const first = Math.max(0, Math.floor((camera - 8) / tile));
  const last = Math.min(map.h, Math.ceil((camera + height + 8) / tile));
  for (let row = first; row < last; row++) {
    for (let col = 0; col < map.w; col++) {
      Pixel.floor(ctx, map, col, row, col * tile, row * tile);
    }
  }
}

const props = {
  wall: 'partition', workstation: 'desk', desk: 'table', metal: 'cabinet',
  chair: 'chair', box: 'boxes', cartons: 'boxes', glass: 'partition',
  sofa: 'sofa', bookshelf: 'shelf', coffee: 'coffee',
  set: 'partition', copier: 'printer', speaker: 'cabinet',
};
const naturalSizes = {
  chair: [12, 12], boxes: [12, 12],
  printer: [24, 12], partition: [null, 12], coffee: [12, 12], sofa: [null, 12],
};
const decor = { whiteboard: ['whiteboard', 44, 12], screen: ['tv', null, 12], camera: ['laptop', 9, 6], lamp: ['callbtn', 12, 12] };

function softenEdges(ctx, draw) {
  ctx.save();
  const scale = ctx.getTransform?.()?.a || 2;
  ctx.shadowColor = 'rgba(161,179,201,0.22)';
  ctx.shadowBlur = Math.min(2.8, Math.max(1, scale * 0.45));
  draw();
  ctx.restore();
}

function fit(ctx, x, y, w, h, sourceWidth, sourceHeight, draw) {
  const naturalWidth = sourceWidth || w;
  const naturalHeight = sourceHeight || h;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / naturalWidth, h / naturalHeight);
  draw(naturalWidth / tile, naturalHeight / tile);
  ctx.restore();
}

export function drawReferenceProp(ctx, prop, time) {
  softenEdges(ctx, () => renderReferenceProp(ctx, prop, time));
}

function renderReferenceProp(ctx, prop, time) {
  const { x, y, w, h, type, variant } = prop;
  const pixel = (dx, dy, width, height, color) => Pixel.R(ctx, x + dx, y + dy, width, height, color);
  if (type === 'waterJug' || type === 'cooler') {
    const bottle = type === 'waterJug' ? h - 1 : h * 0.56;
    pixel(2, h - 1, w - 1, 3, '#122033aa');
    if (type === 'cooler') {
      pixel(0, bottle, w, h - bottle, '#a3b7c4');
      pixel(w - 3, bottle, 3, h - bottle, '#53687c');
      pixel(2, bottle + 2, w - 6, 2, '#39516b');
      pixel(3, h - 2, w - 6, 1, '#283a51');
    }
    const inset = type === 'cooler' ? 2 : 0;
    pixel(inset, 2, w - inset * 2, bottle - 1, '#3f83a4');
    pixel(inset + 1, 1, w - inset * 2 - 2, 2, '#79bed4');
    pixel(inset + 2, 3, 2, bottle - 3, '#acdcec');
    pixel(w - inset - 3, 3, 2, bottle - 3, '#2e5779');
    pixel(w / 2 - 1, 0, 3, 2, '#d2e8ed');
    return;
  }
  if (type === 'burstCanister') {
    pixel(1, h - 1, w, 3, '#181726a8');
    pixel(1, 2, w - 2, h - 2, '#ae5b4d');
    pixel(0, 3, 2, h - 4, '#e1906c');
    pixel(w - 3, 3, 3, h - 4, '#623137');
    pixel(3, 0, w - 6, 3, '#d2a28b');
    pixel(2, 5, w - 4, 3, '#f5c47c');
    pixel(w / 2, 5, 1, 3, '#754238');
    return;
  }
  if (type === 'plant') {
    const foliage = [
      [[2, 5, 5, 5], [5, 1, 3, 7], [7, 4, 3, 5]],
      [[0, 5, 5, 4], [2, 3, 6, 5], [6, 5, 5, 4]],
      [[3, 4, 5, 7], [5, 1, 2, 7], [7, 3, 2, 7]],
    ][variant % 3];
    pixel(3, h - 5, w - 5, 5, ['#856059', '#686d83', '#6c6855'][variant % 3]);
    for (const [index, [dx, dy, dw, dh]] of foliage.entries()) {
      pixel(dx, dy, dw, dh, ['#365d50', '#70a476', '#528366'][index]);
    }
    return;
  }
  if (type === 'desk' && variant >= 4) {
    const wood = variant === 4 ? '#ab806a' : '#918894';
    if (variant === 4) {
      ctx.beginPath();
      ctx.ellipse(x + w / 2 + 1, y + h / 2 + 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#151a2c';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.fillStyle = wood;
      ctx.fill();
      pixel(w / 2 - 13, h / 2 - 1, 26, 4, '#6b534e');
      pixel(w / 2 - 10, h / 2, 6, 2, '#cdc6ad');
      pixel(w / 2 + 5, h / 2, 5, 2, '#9aaeb4');
    } else {
      pixel(0, 0, w, h, wood);
      pixel(0, h - 2, w, 2, '#514c60');
      pixel(2, 1, w - 4, 1, '#c5adb1');
      for (let dx = 5; dx < w - 4; dx += 11) pixel(dx, 4, 4, 3, '#dcc9b4');
    }
    return;
  }
  if (prop.ice) {
    const peak = x % 3 === 0 ? 0.63 : 0.42;
    const face = (color, points) => {
      ctx.beginPath();
      for (const [i, [px, py]] of points.entries()) {
        if (i === 0) ctx.moveTo(x + px * w, y + py * h);
        else ctx.lineTo(x + px * w, y + py * h);
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };
    const ratio = (prop.hp ?? materials[type].hp) / materials[type].hp;
    const stage = ratio <= 0.25 ? 3 : ratio <= 0.5 ? 2 : ratio <= 0.75 ? 1 : 0;
    const tip = [peak + stage * 0.035, [-0.63, -0.42, -0.19, 0.12][stage]];
    const ridge = [peak - 0.12, 0.39];
    const rightTip = [0.82, stage >= 2 ? 0.26 : -0.05];
    face('#09182770', [[0.01, 0.76], [0.66, 0.63], [1.12, 0.88], [0.7, 1.1], [0.19, 1.07]]);
    face('#264f77', [[0, 0.81], [0.12, 0.25], tip, [0.65, 0.09], rightTip,
      [1, 0.75], [0.65, 0.98], [0.23, 0.99]]);
    const coldFace = ctx.createLinearGradient(x, y - h * 0.55, x, y + h);
    coldFace.addColorStop(0, '#e4fcff');
    coldFace.addColorStop(0.4, '#a1e8f6');
    coldFace.addColorStop(1, '#4f9dc4');
    face(coldFace, [[0.12, 0.25], tip, ridge, [0.23, 0.91], [0.04, 0.77]]);
    face('#4d8eba', [tip, [0.65, 0.09], [0.72, 0.62], [0.65, 0.91], [0.23, 0.91], ridge]);
    face('#75c0de', [[0.65, 0.09], rightTip, [0.72, 0.62]]);
    face('#39729e', [rightTip, [0.97, 0.74], [0.65, 0.91], [0.72, 0.62]]);
    face('#c6f3ff', [tip, [0.65, 0.09], [0.72, 0.62], [peak + 0.04, 0.2]]);
    if (stage < 2) face('#e8fcffb0', [[0.12, 0.25], tip, [peak - 0.15, -0.13], [0.16, 0.36]]);
    if (stage > 0) {
      face('#34678c', [[0.63, 0.27], [0.5, 0.53], [0.64, 0.56], [0.48, 0.81], [0.56, 0.58], [0.45, 0.55]]);
    }
    if (stage >= 2) {
      face('#2d5274', [[0.28, 0.34], [0.32, 0.55], [0.18, 0.67], [0.35, 0.64], [0.41, 0.91], [0.36, 0.55]]);
    }
    if (stage === 3) {
      face('#284868', [[0.72, 0.42], [0.64, 0.75], [0.72, 0.92], [0.86, 0.81], [0.73, 0.76], [0.82, 0.5]]);
    }
    face('#77b7dc', [[0.16, 0.81], [0.37, 0.68], [0.58, 0.81], [0.24, 0.92]]);
    return;
  }
  if (type === 'projectionCover') {
    const drop = Math.max(0, (prop.dropTime ?? 0) / 0.28);
    Pixel.R(ctx, x + 2, y + h - 1, w, 4, '#07121980');
    const top = y - drop * 21;
    Pixel.R(ctx, x, top, w, h, '#233945');
    Pixel.R(ctx, x + 2, top + 1, w - 4, h - 3, '#467d90');
    Pixel.R(ctx, x + 2, top + 1, w - 4, 1, '#addfec');
    for (let col = 4; col < w - 3; col += 5) {
      Pixel.R(ctx, x + col, top + 2, 1, h - 4, '#8dcedd');
    }
    Pixel.R(ctx, x, top + 1, 2, h - 1, '#26323d');
    Pixel.R(ctx, x + w - 2, top + 1, 2, h - 1, '#26323d');
    return;
  }
  if (variant === 3 && (type === 'wall' || type === 'glass')) {
    const glass = type === 'glass';
    Pixel.R(ctx, x + 2, y + 3, w, h, '#111824');
    Pixel.R(ctx, x, y, w, h, glass ? '#416173' : '#455365');
    Pixel.R(ctx, x, y, 2, h, glass ? '#92beca' : '#8393a6');
    Pixel.R(ctx, x + w - 2, y + 2, 2, h - 2, '#273742');
    Pixel.R(ctx, x + 1, y, w - 1, 2, glass ? '#b8e0df' : '#a4afbb');
    for (let seam = 13; seam < h - 4; seam += 13) {
      Pixel.R(ctx, x + 2, y + seam, w - 4, 1, glass ? '#7394a1' : '#627182');
    }
    return;
  }
  if (type === 'cartons') {
    for (const [dx, dy, width, height] of [
      [0, 5, w * 0.56, h - 5], [w * 0.44, 5, w * 0.56, h - 5], [variant === 1 ? 2 : w * 0.3, 0, w * 0.46, h * 0.59],
    ]) {
      fit(ctx, x + dx, y + dy, width, height, 12, 12,
        (cols, rows) => Pixel.prop(ctx, { t: 'boxes', x: 0, y: 0, w: cols, h: rows }, time));
    }
    return;
  }
  if (decor[type]) {
    const [t, sourceWidth, sourceHeight] = decor[type];
    fit(ctx, x, y, w, h, sourceWidth, sourceHeight,
      (cols, rows) => Pixel.decor(ctx, { t, x: 0, y: 0, w: cols, h: rows }, time));
    return;
  }

  const t = props[type];
  if (!t) return;
  const [sourceWidth, sourceHeight] = naturalSizes[t] || [];
  if (t === 'desk' || t === 'table' || t === 'cabinet') {
    Pixel.prop(ctx, {
      t, x: x / tile, y: y / tile, w: w / tile, h: h / tile,
      opt: { mine: type === 'workstation' && variant === 1 },
    }, time);
    return;
  }
  fit(ctx, x, y, w, h, sourceWidth, sourceHeight,
    (cols, rows) => Pixel.prop(ctx, { t, x: 0, y: 0, w: cols, h: rows }, time));
}

const playerStyle = { shirt: '#e8a33d', pants: '#262b35', skin: '#e6b48a', hair: '#241c1a', badge: '#ffd479' };
const crewStyles = [
  { shirt: '#5a6a8a', hair: '#241c18', skin: '#e6b48a' },
  { shirt: '#b39172', hair: '#342620', skin: '#e6b48a' },
  { shirt: '#2f3542', hair: '#1a1a20', skin: '#d9a179', isSuper: true },
  { shirt: '#657d68', hair: '#181d22', skin: '#dcb094' },
  { shirt: '#8f6069', hair: '#50392c', skin: '#f0c39b', pants: '#2a2f3a' },
  { shirt: '#5f536e', hair: '#292231', skin: '#d9a179', badge: '#d8b7f2' },
  { shirt: '#946134', hair: '#452b21', skin: '#e6b48a', badge: '#ffe08a' },
];

const playerWeaponColors = ['#d7af77', '#a9bcff', '#ff9465', '#8ee8f8'];

const bossStyles = [
  { shirt: '#70445d', pants: '#33283f', skin: '#f2ba91', hair: '#38293d', badge: '#e8adfa' },
  { shirt: '#344d68', pants: '#282d47', skin: '#db9b77', hair: '#3b2530', badge: '#ff9b62' },
  { shirt: '#393453', pants: '#282641', skin: '#bf907e', hair: '#343249', badge: '#81e2ff' },
];

function facing(dx, dy) {
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 1 : 3;
  return dy < 0 ? 0 : 2;
}

function drawElectricBossGear(ctx, face, headY, time, angry) {
  // Half-pixel details in the base sprite stay legible on the enlarged boss.
  const pixel = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const glow = angry && Math.sin(time * 14) > 0 ? '#ebfdff' : '#83d4ec';
  const torsoY = headY + 5;
  for (const side of [-1, 1]) {
    const x = side < 0 ? -4 : 2.5;
    pixel(x, torsoY + 0.5, 1.5, 2, '#323851');
    pixel(x + 0.25, torsoY + 0.25, 1, 0.5, '#7486a9');
    pixel(x + 0.5, torsoY + 2.5, 0.5, 1, '#4f6185');
    pixel(side < 0 ? -2.75 : 2.25, -1.75, 0.5, 1, '#697798');
  }
  pixel(-2.25, torsoY + 1, 4.5, 3.75, '#252942');
  pixel(-1.75, torsoY + 1.25, 3.5, 2.75, '#505b7a');
  pixel(-1.5, torsoY + 1.5, 3, 0.5, '#8798b5');
  pixel(-1, torsoY + 2.25, 2, 1, '#252f46');
  pixel(-0.75, torsoY + 2.5, 0.5, 0.5, glow);
  pixel(0.25, torsoY + 2.5, 0.5, 0.5, '#5a92b2');
  pixel(-2.25, torsoY + 4.25, 4.5, 0.5, '#9590ab');
  pixel(-3, headY - 0.25, 6, 1.5, '#30364d');
  pixel(-2.5, headY - 0.25, 5, 0.5, '#8590ae');
  if (face === 0) {
    pixel(-2, headY + 2, 4, 1, '#46546d');
    pixel(-0.75, headY + 2.25, 1.5, 0.5, glow);
  } else {
    const x = face === 1 ? -1.5 : -2.75;
    const w = face === 2 ? 5.5 : 4.25;
    pixel(x, headY + 1.5, w, 2, '#202b41');
    pixel(x + 0.25, headY + 1.75, w - 0.5, 0.5, glow);
    pixel(x + 0.5, headY + 2.25, w - 1, 0.5, '#4e7f9c');
    pixel(x + 0.25, headY + 3.25, 0.75, 0.5, '#9cb3cb');
  }
}

export function drawReferenceActor(ctx, actor, game, isPlayer, showRing = true) {
  const time = game.last / 1000;
  const dx = isPlayer ? Math.cos(actor.angle) : (actor.station?.faceX ?? actor.arrival?.x ?? game.player.x) - actor.x;
  const dy = isPlayer ? Math.sin(actor.angle) : (actor.station?.faceY ?? actor.arrival?.y ?? game.player.y) - actor.y;
  const face = facing(dx, dy);
  const feet = actor.y + (actor.hitHalfHeight ?? 5);
  const look = isPlayer ? playerStyle : actor.boss
    ? bossStyles[actor.style]
    : crewStyles[actor.kind];
  const size = actor.boss ? 1.65 : !isPlayer && actor.kind === 2 ? 1.12 : 0.87;
  if (isPlayer && showRing) Pixel.playerRing(ctx, actor.x, feet, time);
  ctx.save();
  ctx.translate(actor.x, feet);
  ctx.translate(0, -(actor.dropTime ?? 0) / 0.28 * 26);
  const pose = actor.pounce?.phase;
  if (pose === 'lunge') ctx.translate(0, -3);
  const height = actor.station?.seated ? 0.78 : pose === 'ready' ? 0.69 : pose === 'recover' ? 0.5 : 1;
  const width = pose === 'recover' ? 1.22 : 1;
  const scaleX = actor.hitHalfWidth ? actor.hitHalfWidth / 4 : size;
  const scaleY = actor.hitHalfHeight ? actor.hitHalfHeight / 6 : size;
  ctx.scale(scaleX * width, scaleY * height);
  softenEdges(ctx, () => {
    const moving = isPlayer ? game.walking > 0 : actor.stun <= 0 && !pose && !actor.station &&
      (!actor.boss || Boolean(actor.arrival || actor.moving));
    const walkPhase = isPlayer ? time * 24 : actor.phase * 24;
    Pixel.actor(ctx, {
      ...look, x: 0, y: 0, face, isPlayer, simpleFace: true,
      moving, walkPhase,
      shirt: (isPlayer ? game.hurt : actor.flash > 0) ? '#f1ded5' : look.shirt,
    }, time);
    const hairY = -13 - (moving && Math.abs(Math.sin(walkPhase)) > 0.5 ? 1 : 0);
    const gearSide = face === 3 ? -1 : 1;
    if (isPlayer) {
      Pixel.R(ctx, gearSide < 0 ? -6 : 3, -7, 3, 2, '#414c62');
      Pixel.R(ctx, gearSide < 0 ? -6 : 5, -7, 1, 1, playerWeaponColors[game.weapon] ?? playerWeaponColors[0]);
    } else if (actor.boss) {
      if (actor.index === 2) {
        Pixel.R(ctx, 3, -8, 1, 3, '#d87a50');
        Pixel.R(ctx, -4, -8, 1, 3, '#d87a50');
      } else if (actor.index === 3) {
        drawElectricBossGear(ctx, face, hairY, time, actor.hp <= actor.maxHp / 2);
      } else if (face !== 0) {
        Pixel.R(ctx, -3, hairY + 2, 6, 1, '#c4a6e6');
      }
    } else if (actor.kind === 5 || actor.kind === 6) {
      Pixel.R(ctx, gearSide < 0 ? -5 : 3, -7, 2, actor.kind === 5 ? 3 : 4,
        actor.kind === 5 ? '#c7ad85' : '#edbe68');
    }
    if (!isPlayer && !actor.boss && face !== 0) {
      if (actor.kind === 1) Pixel.R(ctx, face === 3 ? 2 : -3, hairY + 2, 2, 3, look.hair);
      if (actor.kind === 3) Pixel.R(ctx, -2, hairY, 4, 1, '#62706d');
      if (actor.kind === 4) {
        Pixel.R(ctx, -2, hairY - 1, 2, 1, look.hair);
        Pixel.R(ctx, 1, hairY - 1, 2, 1, look.hair);
      }
    }
  });
  ctx.restore();
}

export function drawReferenceElevator(ctx, lift, time, ready) {
  ctx.save();
  ctx.translate(lift.x + 22, lift.y - 12);
  ctx.rotate(Math.PI / 2);
  Pixel.elevator(ctx, { doorX: 0, doorY: 0, doorH: 44 / tile }, time, ready);
  ctx.restore();
}
