import './reference-office/ns.js';
import './reference-office/util.js';
import './reference-office/config.js';
import './reference-office/pixel.js';

import { WIDTH } from './office.js';

const root = typeof GameGlobal !== 'undefined' ? GameGlobal : globalThis;
const { Pixel, C } = root.GAME;
const tile = C.TILE;
const floorTypes = { desks: 0, meeting: 2, storage: 1, activity: 3, studio: 0, pantry: 3, archive: 1 };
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
  chair: 'chair', plant: 'plant', box: 'boxes', cartons: 'boxes', glass: 'partition',
  sofa: 'sofa', bookshelf: 'shelf', coffee: 'coffee',
  set: 'partition', copier: 'printer', cooler: 'water', speaker: 'cabinet',
};
const naturalSizes = {
  chair: [12, 12], plant: [12, 12], water: [12, 12], boxes: [12, 12],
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
];

function facing(dx, dy) {
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 1 : 3;
  return dy < 0 ? 0 : 2;
}

export function drawReferenceActor(ctx, actor, game, isPlayer, showRing = true) {
  const time = game.last / 1000;
  const dx = isPlayer ? Math.cos(actor.angle) : (actor.station?.faceX ?? actor.arrival?.x ?? game.player.x) - actor.x;
  const dy = isPlayer ? Math.sin(actor.angle) : (actor.station?.faceY ?? actor.arrival?.y ?? game.player.y) - actor.y;
  const face = facing(dx, dy);
  const feet = actor.y + 5;
  const look = isPlayer ? playerStyle : actor.boss
    ? { ...crewStyles[2], shirt: ['#87616c', '#536a80', '#756385'][actor.style] }
    : crewStyles[actor.kind];
  const size = actor.boss ? 1.65 : actor.kind === 2 ? 1.25 : 1;
  if (isPlayer && showRing) Pixel.playerRing(ctx, actor.x, feet, time);
  ctx.save();
  ctx.translate(actor.x, feet);
  const pose = actor.pounce?.phase;
  if (pose === 'lunge') ctx.translate(0, -3);
  const height = actor.station?.seated ? 0.78 : pose === 'ready' ? 0.69 : pose === 'recover' ? 0.5 : 1;
  const width = pose === 'recover' ? 1.22 : 1;
  ctx.scale(size * width, size * height);
  softenEdges(ctx, () => {
    const moving = isPlayer ? game.walking > 0 : actor.stun <= 0 && !pose && !actor.station &&
      (!actor.boss || Boolean(actor.arrival));
    const walkPhase = isPlayer ? time * 24 : actor.phase * 24;
    Pixel.actor(ctx, {
    ...look, x: 0, y: 0, face, isPlayer,
    moving, walkPhase,
    shirt: (isPlayer ? game.hurt : actor.flash > 0) ? '#f1ded5' : look.shirt,
    }, time);
    const hairY = -13 - (moving && Math.abs(Math.sin(walkPhase)) > 0.5 ? 1 : 0);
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
