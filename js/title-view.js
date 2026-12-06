import { FINAL_FLOOR } from './balance.js';
import { WIDTH } from './office.js';
import { drawReferenceActor, drawReferenceProp } from './office-art.js';

const glyphs = [
  [[7,1,2,7],[3,4,2,4],[11,3,2,4],[9,6,3,2],[6,7,3,4],[5,10,2,3],[3,12,3,2],[1,14,4,2],[8,9,2,3],[9,11,2,3],[11,13,2,2],[12,14,3,2]],
  [[3,1,2,13],[1,5,6,2],[1,10,6,2],[1,14,4,2],[8,2,2,2],[12,1,2,3],[7,5,8,2],[7,9,8,2],[9,6,2,7],[8,12,2,3],[7,14,2,2],[12,6,2,10]],
  [[1,2,14,2],[7,3,2,13],[9,7,2,2],[10,8,2,2],[12,9,2,2]],
  [[1,2,5,2],[1,7,5,2],[1,12,5,2],[3,3,2,10],[7,3,1,7],[9,1,2,11],[8,11,2,3],[6,14,3,2],[11,2,4,2],[11,7,4,2],[11,12,4,2],[12,3,2,11]],
  [[1,2,6,2],[1,3,2,3],[5,3,2,3],[1,6,6,2],[3,7,2,7],[1,10,2,5],[5,10,2,2],[1,14,6,2],[9,1,2,4],[10,3,5,2],[13,4,2,3],[12,6,2,2],[10,8,3,2],[8,9,3,2],[8,5,2,2],[10,7,2,2],[13,9,2,2],[9,11,6,2],[9,12,2,4],[13,12,2,4],[10,15,4,1]],
];

function titleOffset(game) {
  return Math.max(37, game.top + 28);
}

export function menuLayout(game) {
  const mid = game.height / 2;
  const bottom = game.height - game.bottomInset;
  const button = (id, x, y, w, h = 25) => ({ id, x, y, w, h });
  if (game.mode === 'complete') return { buttons: [button('exit', 27, mid + 75, 138, 28)] };
  if (game.mode === 'settings') {
    return { buttons: [button('haptics', 30, mid - 24, 132), button('audio', 30, mid + 6, 132),
      button('back', 30, mid + 44, 132)] };
  }
  if (game.mode === 'resetConfirm') {
    return { buttons: [button('cancel', 26, mid + 29, 62), button('reset', 96, mid + 29, 70)] };
  }
  const top = titleOffset(game);
  const controls = bottom - 115;
  const hasSave = Boolean(game.storySave);
  return { top, controls, title: button('title', 15, top - 4, 164, 47), buttons: [
    button(hasSave ? 'continue' : 'new', 53, controls, 86, 26),
    ...(hasSave ? [button('new', 56, controls + 31, 80, 23)] : []),
    button('settings', 56, controls + (hasSave ? 58 : 33), 80, 23),
  ] };
}

const roomFurniture = [
  [{ type: 'workstation', x: 3, w: 20, h: 15 }, { type: 'chair', x: 18, w: 9, h: 9 },
    { type: 'plant', x: 29, w: 10, h: 13, variant: 2 }],
  [{ type: 'desk', x: 5, w: 26, h: 13, variant: 4 }, { type: 'chair', x: 1, w: 8, h: 8 },
    { type: 'chair', x: 29, w: 8, h: 8 }],
  [{ type: 'bookshelf', x: 1, w: 14, h: 20 }, { type: 'cartons', x: 15, w: 12, h: 9 },
    { type: 'plant', x: 29, w: 10, h: 13, variant: 1 }],
];

export function drawElevatorShaft(game, rect, titleTop, controls, restingFloor) {
  const ctx = game.ctx;
  const height = game.height;
  const center = WIDTH / 2;
  const resting = restingFloor !== undefined;
  const shaftLeft = resting ? 65 : 53;
  const shaftRight = WIDTH - shaftLeft;
  const carLeft = shaftLeft + (resting ? 5 : 10);
  const carRight = shaftRight - (resting ? 5 : 9);
  const carFloor = resting ? Math.round(restingFloor)
    : Math.round(Math.min(controls - 47, titleTop + (height - titleTop) * 0.42));
  const carHeight = resting ? 44 : Math.max(37, Math.min(52, carFloor - titleTop - 45));
  const carTop = carFloor - carHeight;
  const time = (game.last || 0) / 1000;
  const roomsStep = Math.max(53, Math.round(height * 0.205));

  rect(0, 0, WIDTH, height, '#080d17');
  rect(0, 0, shaftLeft, height, '#202938');
  rect(shaftRight, 0, WIDTH - shaftRight, height, '#202938');
  for (const side of [0, shaftRight]) {
    for (let y = 4, row = 0; y < height; y += 16, row++) {
      rect(side, y, shaftLeft, 1, '#151d2c');
      for (const joint of [row % 2 ? 9 : 22, row % 2 ? 37 : 43]) {
        rect(side + joint, y, 1, 16, '#192131');
        if (row % 4 === 1) rect(side + joint + 2, y + 4, 2, 1, '#303b49');
      }
    }
  }
  for (const rail of [shaftLeft, shaftRight - 4]) {
    rect(rail, 0, 4, height, '#354458');
    rect(rail + 1, 0, 1, height, '#4b5d70');
    rect(rail + 3, 0, 1, height, '#131c29');
    for (let y = 12; y < height; y += 26) {
      rect(rail - 1, y, 6, 3, '#293646');
      rect(rail + 1, y, 1, 1, '#637087');
    }
  }

  const furniture = (side, floor, layout, exposed) => {
    const left = side === 'left';
    ctx.save();
    ctx.globalAlpha *= exposed ? 0.88 : 0.42;
    for (const item of roomFurniture[layout]) {
      const inset = resting ? 7 : 12;
      const x = left ? shaftLeft - inset - item.x - item.w : shaftRight + inset + item.x;
      drawReferenceProp(ctx, { variant: 0, ...item, x, y: floor - item.h }, time);
    }
    ctx.restore();
  };

  const closedFloor = (side, floor, layout) => {
    if (floor < (resting ? 26 : titleTop + 53) || floor >= height + 7) return;
    const left = side === 'left';
    const roomX = left ? 0 : shaftRight;
    const roomW = shaftLeft;
    const openingX = left ? shaftLeft - 5 : shaftRight;
    const doorHeight = carHeight - 3;
    rect(roomX, floor - doorHeight - 3, roomW, doorHeight + 3, '#131c2b');
    rect(roomX, floor - doorHeight - 3, roomW, 2, '#283344');
    rect(roomX, floor, roomW, 5, '#354052');
    rect(roomX, floor, roomW, 1, '#4a5769');
    rect(roomX, floor + 5, roomW, 3, '#161f2d');
    furniture(side, floor, layout, false);
    // See the metal leaf edge-on in the wall, with the corridor beyond it.
    rect(openingX, floor - doorHeight, 6, doorHeight, '#253346');
    rect(openingX + 2, floor - doorHeight + 1, 2, doorHeight - 1, '#4a586b');
    rect(openingX - 1, floor - doorHeight, 8, 2, '#526176');
    rect(left ? openingX - 4 : openingX + 8, floor - 20, 2, 5, '#586276');
  };

  const roomAnchor = resting ? Math.round(height * 0.46) : carFloor;
  closedFloor('left', roomAnchor - roomsStep, 0);
  closedFloor('right', roomAnchor - roomsStep + 8, 1);
  closedFloor('left', roomAnchor, 2);
  if (resting) closedFloor('right', roomAnchor + 4, 1);
  closedFloor('left', roomAnchor + roomsStep, 1);
  closedFloor('right', roomAnchor + roomsStep + 4, 0);
  closedFloor('left', roomAnchor + roomsStep * 2, 0);
  closedFloor('right', roomAnchor + roomsStep * 2 + 7, 2);

  if (resting && carFloor + 8 < 0) return;
  for (const cableX of [center - 15, center + 15]) {
    rect(cableX, 0, 3, Math.max(0, carTop - 5), '#4a5565');
    rect(cableX + 2, 0, 1, Math.max(0, carTop - 5), '#202938');
    for (let y = 2; y < carTop - 8; y += 5) {
      rect(cableX, y + 1, 1, 1, '#6d7987');
      rect(cableX + 1, y, 1, 1, '#778291');
    }
    rect(cableX - 2, carTop - 9, 7, 10, '#293748');
    rect(cableX - 1, carTop - 9, 5, 1, '#627286');
    rect(cableX, carTop - 6, 3, 6, '#4b586a');
  }

  // Uniform amber inside the car; the corridor darkens past the open side door.
  const warm = ctx.createLinearGradient(carLeft, 0, WIDTH, 0);
  warm.addColorStop(0, '#6f5944');
  warm.addColorStop(0.54, '#786047');
  warm.addColorStop(0.63, '#68513d');
  warm.addColorStop(1, '#151928');
  const litRight = resting ? carRight : WIDTH;
  rect(carLeft, carTop + 3, litRight - carLeft, carHeight - 3, resting ? '#615341' : warm);
  rect(carLeft, carTop, carRight - carLeft, 3, '#596477');
  rect(carLeft, carTop, 3, carHeight, '#3d4658');
  rect(carLeft + 3, carTop + 4, 1, carHeight - 4, '#9a8063');
  rect(carLeft, carFloor, litRight - carLeft, 1, '#a18a6f');
  rect(carLeft, carFloor + 1, carRight - carLeft, 4, '#4a5362');
  rect(carLeft + 2, carFloor + 5, carRight - carLeft - 4, 3, '#202a3a');
  if (resting) {
    rect(carRight - 2, carTop, 2, carHeight, '#3d4658');
    rect(carLeft + 5, carTop + 8, 3, 8, '#2d3745');
    rect(carLeft + 6, carTop + 9, 1, 2, '#9ee2c0');
  } else {
    rect(carRight, carFloor + 1, WIDTH - carRight, 4, '#343d4e');

    // Cut through the side door pocket, leaving the full walking aperture open.
    const frame = shaftRight - 1;
    rect(frame - 6, carTop - 4, 17, 6, '#263345');
    rect(frame - 4, carTop - 2, 13, 2, '#667182');
    rect(frame - 4, carTop + 1, 12, 2, '#b0997b');
    rect(frame + 3, carTop + 3, 5, 3, '#8b745b');
    rect(frame - 4, carFloor - 1, 14, 1, '#c4a47d');
    rect(frame - 4, carFloor + 1, 14, 3, '#5a606d');
    rect(frame + 4, carFloor - 4, 4, 3, '#8c745b');
    for (const mark of [frame - 2, frame + 3]) rect(mark, carFloor + 1, 1, 1, '#a7a6aa');

    furniture('right', carFloor - 1, 0, true);
    rect(177, carFloor - 10, 5, 5, '#7b756a');
    rect(176, carFloor - 5, 7, 2, '#9a8871');
    rect(177, carFloor - 3, 1, 2, '#494b4f');
    rect(181, carFloor - 3, 1, 2, '#494b4f');
    const shadow = ctx.createLinearGradient(154, 0, WIDTH, 0);
    shadow.addColorStop(0, '#15192800');
    shadow.addColorStop(1, '#151928cf');
    rect(154, carTop + 7, WIDTH - 154, carHeight - 7, shadow);
  }
  ctx.save();
  ctx.translate(resting ? center : 99, carFloor);
  ctx.scale(1.2, 1.2);
  drawReferenceActor(ctx, { x: 0, y: -5, angle: resting ? Math.PI / 2 : 0 }, { ...game, walking: 0, hurt: 0 }, true, false);
  ctx.restore();

  if (resting) return;
  const footFade = ctx.createLinearGradient(0, controls - 43, 0, height);
  footFade.addColorStop(0, '#080d1700');
  footFade.addColorStop(1, '#080d17ed');
  rect(0, controls - 43, WIDTH, height - controls + 43, footFade);
}

export function paintTitle(game, rect, label) {
  const ctx = game.ctx;
  const height = game.height;
  const { top, controls, buttons } = menuLayout(game);
  const mid = height / 2;
  const finished = game.mode === 'complete';
  const closed = game.mode === 'settings' || game.mode === 'resetConfirm';
  const titleTop = titleOffset(game);
  drawElevatorShaft(game, rect, titleTop, controls ?? height - game.bottomInset - 115);

  const panel = (x, y, w, h, accent = '#68dcba') => {
    rect(x + 3, y + 4, w, h, '#060a12');
    rect(x + 3, y, w - 6, h, '#53677b');
    rect(x, y + 3, w, h - 6, '#53677b');
    rect(x + 2, y + 2, w - 4, h - 4, '#182332');
    rect(x + 3, y + 3, w - 6, 24, '#202f40');
    rect(x + 2, y + 26, w - 4, 1, '#385065');
    rect(x + 3, y + 3, 18, 2, accent);
    rect(x + w - 10, y + h - 8, 5, 2, accent);
  };
  const drawButton = (button, text, primary = false, danger = false) => {
    const { x, y, w, h } = button;
    const accent = danger ? '#ff9680' : '#78dfbf';
    rect(x + 2, y + 3, w, h, '#0b101a');
    rect(x, y, w, h, primary || danger ? accent : '#43586c');
    rect(x + 1, y + 1, w - 2, h - 2, danger ? '#5e383e' : primary ? '#224a49' : '#253449');
    if (primary || danger) rect(x + 4, y + 4, 2, h - 8, accent);
    label(text, x + w / 2, y + Math.floor((h - 10) / 2), 10, '#e8f3f2', 'center');
  };
  const drawSwitch = ({ x, y, w, h }, text, enabled) => {
    rect(x, y, w, h, '#243346');
    rect(x, y + h - 1, w, 1, '#364b60');
    label(text, x + 8, y + 8, 9, '#dae7ea');
    const track = x + w - 38;
    const ty = y + 7;
    const edge = enabled ? '#69d9b9' : '#64748a';
    rect(track + 2, ty, 29, 12, edge);
    rect(track, ty + 2, 33, 8, edge);
    rect(track + 2, ty + 2, 29, 8, enabled ? '#2e6460' : '#303e50');
    const knob = track + (enabled ? 21 : 3);
    rect(knob, ty + 2, 9, 8, enabled ? '#e0fdf1' : '#aab8c6');
    rect(knob + 7, ty + 4, 1, 4, enabled ? '#93bfb8' : '#667d91');
  };

  if (!closed && !finished) {
    for (const [i, glyph] of glyphs.entries()) {
      const x = 18 + i * 32;
      for (const [gx, gy, w, h] of glyph) rect(x + gx * 2 + 2, top + gy * 2 + 4, w * 2, h * 2, '#a63749');
      for (const [gx, gy, w, h] of glyph) rect(x + gx * 2, top + gy * 2, w * 2, h * 2, gy < 9 ? '#fff0be' : '#ffaf79');
    }
    rect(27, top + 38, 49, 2, '#e86f64');
    rect(80, top + 38, 12, 2, '#9a4556');
    rect(150, top + 1, 18, 1, '#ff615d');
    rect(160, top + 4, 17, 1, '#ac4655');
    const floor = game.storySave?.run.level ?? 1;
    label('当前楼层 B' + floor, 96, controls - 19, 10, '#ebba86', 'center');
    if (game.demoNotice) label(game.demoNotice, 96, controls - 33, 8, '#f6d3b0', 'center');
    const labels = { continue: '继续游戏', new: '新游戏', settings: '设置' };
    for (const [i, button] of buttons.entries()) {
      if (i === 0) {
        rect(button.x, button.y, button.w, button.h, '#d7a36e');
        rect(button.x + 1, button.y + 1, button.w - 2, 1, '#f6c485');
        rect(button.x + 1, button.y + button.h - 2, button.w - 2, 1, '#9a714f');
        label(labels[button.id], 96, button.y + 8, 10, '#141a25', 'center');
      } else {
        label(labels[button.id], 96, button.y + 7, 9, '#a9b4c1', 'center');
      }
    }
    return;
  }

  rect(0, 0, WIDTH, height, '#080912a0');
  if (finished) {
    panel(18, mid - 66, 156, 133);
    label('B' + FINAL_FLOOR, 96, mid - 46, 19, '#ffd5ae', 'center');
    label('三关已通关', 96, mid - 17, 9, '#e18d92', 'center');
    label('???', 96, mid + 10, 15, '#e5cdd1', 'center');
    if (game.newWeapon) label('已获得 ' + game.newWeapon + ' Lv.1', 96, mid + 53, 8, '#ffd090', 'center');
    drawButton(buttons[0], '退出到主界面', true);
  } else if (game.mode === 'settings') {
    panel(20, mid - 64, 152, 141);
    label('设置', 30, mid - 55, 14, '#b6f2df');
    drawSwitch(buttons[0], '命中振动', game.hapticsEnabled);
    drawSwitch(buttons[1], '游戏音效', game.combatAudio.enabled);
    drawButton(buttons[2], '返回', true);
  } else {
    panel(18, mid - 66, 156, 132, '#ff9680');
    label('开始新游戏？', 29, mid - 56, 14, '#ffb09b');
    label('将清空关卡进度、已获得武器、', 29, mid - 27, 8, '#f2d8ce');
    label('升级和火气，重新从第 1 层开始。', 29, mid - 13, 8, '#f2d8ce');
    drawButton(buttons[0], '取消');
    drawButton(buttons[1], '确认重置', false, true);
  }
}
