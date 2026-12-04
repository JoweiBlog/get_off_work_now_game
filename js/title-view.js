import { bossProfiles, chapterAt, FINAL_FLOOR } from './balance.js';
import { WIDTH } from './office.js';

const glyphs = [
  [[7,1,2,7],[3,4,2,4],[11,3,2,4],[9,6,3,2],[6,7,3,4],[5,10,2,3],[3,12,3,2],[1,14,4,2],[8,9,2,3],[9,11,2,3],[11,13,2,2],[12,14,3,2]],
  [[3,1,2,13],[1,5,6,2],[1,10,6,2],[1,14,4,2],[8,2,2,2],[12,1,2,3],[7,5,8,2],[7,9,8,2],[9,6,2,7],[8,12,2,3],[7,14,2,2],[12,6,2,10]],
  [[1,2,14,2],[7,3,2,13],[9,7,2,2],[10,8,2,2],[12,9,2,2]],
  [[1,2,5,2],[1,7,5,2],[1,12,5,2],[3,3,2,10],[7,3,1,7],[9,1,2,11],[8,11,2,3],[6,14,3,2],[11,2,4,2],[11,7,4,2],[11,12,4,2],[12,3,2,11]],
  [[1,2,6,2],[1,3,2,3],[5,3,2,3],[1,6,6,2],[3,7,2,7],[1,10,2,5],[5,10,2,2],[1,14,6,2],[9,1,2,4],[10,3,5,2],[13,4,2,3],[12,6,2,2],[10,8,3,2],[8,9,3,2],[8,5,2,2],[10,7,2,2],[13,9,2,2],[9,11,6,2],[9,12,2,4],[13,12,2,4],[10,15,4,1]],
];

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
  const top = Math.max(28, game.top + 19);
  const controls = bottom - 119;
  const secondary = controls + (game.storySave ? 63 : 33);
  return { top, controls, buttons: [button(game.storySave ? 'continue' : 'new', 21, controls, 150, 28),
    ...(game.storySave ? [button('new', 21, controls + 33, 150, 25)] : []), button('settings', 21, secondary, 72),
    button('demo', 99, secondary, 72)] };
}

export function paintTitle(game, rect, label) {
  const ctx = game.ctx;
  const height = game.height;
  const { top, controls, buttons } = menuLayout(game);
  const mid = height / 2;
  const finished = game.mode === 'complete';
  const closed = game.mode === 'settings' || game.mode === 'resetConfirm';
  const perspective = Math.round(height * 0.43);
  const time = game.last / 1000;
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, '#080a13');
  gradient.addColorStop(0.52, '#231925');
  gradient.addColorStop(1, '#090b13');
  rect(0, 0, WIDTH, height, gradient);

  const polygon = (points, color) => {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  polygon([[0, 8], [65, perspective - 39], [65, perspective + 34], [0, height - 20]], '#171824');
  polygon([[192, 8], [127, perspective - 39], [127, perspective + 34], [192, height - 20]], '#171824');
  polygon([[65, perspective + 34], [127, perspective + 34], [192, height], [0, height]], '#111421');
  for (const [size, offset] of [[105, 39], [76, 23], [48, 10]]) {
    rect(96 - size, perspective - offset - 30, 3, 73 + offset * 2, '#252735');
    rect(93 + size, perspective - offset - 30, 3, 73 + offset * 2, '#252735');
  }
  for (let i = 0; i < 9; i++) {
    const y = perspective + 34 + i * i * 2.2;
    rect(3, y, 186, 1, '#272432');
  }
  rect(65, perspective - 44, 62, 85, '#10121a');
  rect(68, perspective - 41, 56, 80, '#4b3b49');
  rect(73, perspective - 34, 46, 71, '#211923');
  rect(92, perspective - 34, 8, 71, '#781e33');
  rect(95, perspective - 30, 2, 64, '#fc6a65');
  rect(69, perspective + 37, 54, 3, '#5e4350');
  rect(85, perspective - 49, 22, 8, '#321626');
  rect(89, perspective - 47, 14, 2, Math.sin(time * 5) > 0.94 ? '#592433' : '#ff726e');
  // One silhouette in the elevator and two in the hall.
  for (const [x, y, width] of [[96, perspective + 9, 8], [34, perspective + 48, 10], [158, perspective + 56, 12]]) {
    rect(x - width / 2, y, width, 8, '#0c1019');
    rect(x - width / 2 - 2, y + 8, width + 4, 15, '#0c1019');
    rect(x - 3, y + 4, 2, 1, '#c65d68');
    rect(x + 2, y + 4, 2, 1, '#c65d68');
  }
  for (let i = 0; i < 29; i++) {
    const x = (11 + i * 67) % WIDTH;
    const y = (35 + i * 59 + (i % 3 ? 0 : time * 9)) % height;
    rect(x, y, i % 4 ? 1 : 2, 1, i % 5 ? '#78506543' : '#ff8e6f9e');
  }

  const panel = (x, y, w, h) => {
    rect(x, y, w, h, '#4a394a');
    rect(x + 2, y + 2, w - 4, h - 4, '#141420');
    rect(x, y, 13, 2, '#fa766c');
  };
  const drawButton = (button, text, primary = false, danger = false) => {
    const { x, y, w, h } = button;
    rect(x + 2, y + 3, w, h, '#0a0c13');
    rect(x, y, w, h, primary ? '#f0dbac' : danger ? '#ad4f55' : '#44374a');
    rect(x + 1, y + 1, w - 2, h - 2, primary ? '#a94348' : danger ? '#6b2a3a' : '#201d2c');
    rect(x + 3, y + 3, 3, 3, primary ? '#ffd6a2' : '#925b68');
    label(text, x + w / 2, y + Math.floor((h - 10) / 2), 10, '#fce5d4', 'center');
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
    const save = game.storySave;
    const chapter = chapterAt(save?.run.level ?? 1);
    const statusY = controls - 41;
    panel(21, statusY, 150, 34);
    label(save?.mode === 'complete' ? '三关已通关' : '当前关卡  ' + chapter + ' / ' + bossProfiles.length,
      30, statusY + 6, 8, '#c58b94');
    label(bossProfiles[chapter - 1].name, 30, statusY + 17, 11, '#f0dccb');
    label('B' + bossProfiles[chapter - 1].floor, 162, statusY + 17, 8, '#f7a276', 'right');
    if (game.demoNotice) label(game.demoNotice, 96, statusY - 13, 8, '#f6d3b0', 'center');
    const labels = { continue: '继续游戏', new: '新游戏', settings: '设置', demo: 'Demo 关卡' };
    for (const [i, button] of buttons.entries()) {
      drawButton(button, labels[button.id], i === 0);
    }
    label('@Jowei', 96, height - game.bottomInset - 19, 8, '#b88790', 'center');
    return;
  }

  rect(0, 0, WIDTH, height, '#080912a0');
  if (finished) {
    panel(18, mid - 66, 156, 133);
    label('电梯已到终点', 96, mid - 53, 15, '#ffd5ae', 'center');
    label('B' + FINAL_FLOOR + '  ·  三关已通关', 96, mid - 29, 8, '#e18d92', 'center');
    for (const [i, text] of ['下班？那是不可能滴！', '后面还有夺命催单王、', '深夜开会狂和周报审核官。', '游戏关卡陆续放开中。'].entries()) {
      label(text, 96, mid - 8 + i * 14, 9, '#e5cdd1', 'center');
    }
    if (game.newWeapon) label('已获得 ' + game.newWeapon + ' Lv.1', 96, mid + 53, 8, '#ffd090', 'center');
    drawButton(buttons[0], '退出到主界面', true);
  } else if (game.mode === 'settings') {
    panel(20, mid - 64, 152, 141);
    label('设置', 30, mid - 52, 15, '#ffd5ae');
    drawButton(buttons[0], '命中振动  ' + (game.hapticsEnabled ? '开启' : '关闭'));
    drawButton(buttons[1], '游戏音效  ' + (game.combatAudio.enabled ? '开启' : '关闭'));
    drawButton(buttons[2], '返回', true);
  } else {
    panel(18, mid - 66, 156, 132);
    label('开始新游戏？', 29, mid - 53, 14, '#ffd5ae');
    label('将清空关卡进度、已获得武器、', 29, mid - 27, 8, '#f2d8ce');
    label('升级和火气，重新从第 1 层开始。', 29, mid - 13, 8, '#f2d8ce');
    drawButton(buttons[0], '取消');
    drawButton(buttons[1], '确认重置', false, true);
  }
}
