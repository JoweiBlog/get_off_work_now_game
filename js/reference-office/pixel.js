export const TILE = 12;
const T = TILE;
const COL = {
  carpet: '#2a3442',
  carpet2: '#2f3a4a',
  concrete: '#3a4350',
  concrete2: '#37404d',
  wood: '#4a372d',
  wood2: '#543f34',
  tile: '#3e4750',
  partition: '#3f4c61',
  partitionTop: '#61738d',
  desk: '#775c42',
  deskTop: '#977858',
  deskEdge: '#503d2c',
  screenDim: '#1f6f86',
  chair: '#2a2f38',
  sofa: '#4a3f52',
  sofaHi: '#5f5268',
};

const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

function hash(x, y, seed) {
  var h = (x * 374761393 + y * 668265263 + (seed || 0) * 69069) | 0;
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function shade(hex, amount) {
  var n = parseInt(hex.slice(1), 16);
  var r = clamp(((n >> 16) & 255) + amount, 0, 255);
  var g = clamp(((n >> 8) & 255) + amount, 0, 255);
  var b = clamp((n & 255) + amount, 0, 255);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

function px(v) { return Math.round(v); }
function R(ctx, x, y, w, h, c) {
  ctx.fillStyle = c;
  ctx.fillRect(px(x), px(y), Math.max(1, px(w)), Math.max(1, px(h)));
}

export const Pixel = {
  R,

  // ---------------- 地面 ----------------
  floor: function (ctx, map, tx, ty, x, y) {
    var f = map.floor[ty * map.w + tx];
    var h = hash(tx, ty, 7);
    if (f === 0) {
      R(ctx, x, y, T, T, h < 0.5 ? COL.carpet : COL.carpet2);
      if (h > 0.82) R(ctx, x + 2, y + 2, T - 4, T - 4, '#2b3546');
      if (h < 0.08) R(ctx, x + 4, y + 6, 4, 2, '#1c2432');
      if (ty % 4 === 0) R(ctx, x, y, T, 1, 'rgba(10,14,20,0.35)');
      if (tx % 4 === 0) R(ctx, x, y, 1, T, 'rgba(10,14,20,0.25)');
    } else if (f === 1) {
      R(ctx, x, y, T, T, h < 0.5 ? COL.concrete : COL.concrete2);
      if (ty % 3 === 0) R(ctx, x, y, T, 1, '#3a4452');
      if (h > 0.9) R(ctx, x + 3, y + 5, 3, 1, '#3b4552');
    } else if (f === 2) {
      R(ctx, x, y, T, T, (tx % 3 === 0) ? COL.wood : COL.wood2);
      R(ctx, x, y + 5, T, 1, 'rgba(30,20,16,0.55)');
      R(ctx, x, y + 11, T, 1, 'rgba(30,20,16,0.35)');
      if (h > 0.85) R(ctx, x + 2, y + 7, 5, 1, 'rgba(120,90,70,0.25)');
    } else if (f === 3) {
      R(ctx, x, y, T, T, COL.tile);
      R(ctx, x, y, T, 1, '#4a535d');
      R(ctx, x, y, 1, T, '#4a535d');
      R(ctx, x + 6, y + 6, 1, 1, 'rgba(20,26,32,0.3)');
    } else if (f === 4) {
      R(ctx, x, y, T, T, '#3a414b');
      R(ctx, x, y, T, 1, '#59616d');
      R(ctx, x, y + 6, T, 1, '#2b313a');
    } else {
      R(ctx, x, y, T, T, '#141922');
    }
  },

  // ---------------- 道具 ----------------
  prop: function (ctx, p, time) {
    var x = p.x * T, y = p.y * T, w = p.w * T, h = p.h * T;
    switch (p.t) {
      case 'desk': this.desk(ctx, x, y, w, h, p, time); break;
      case 'chair': this.chair(ctx, x, y, p); break;
      case 'partition': this.partition(ctx, x, y, w); break;
      case 'table': this.table(ctx, x, y, w, h); break;
      case 'sofa': this.sofa(ctx, x, y, w); break;
      case 'shelf': this.shelf(ctx, x, y, w, h); break;
      case 'coffee': this.coffee(ctx, x, y, time); break;
      case 'printer': this.printer(ctx, x, y, time); break;
      case 'boxes': this.boxes(ctx, x, y); break;
      case 'cabinet': this.shelf(ctx, x, y, w, h); break;
      default: R(ctx, x, y, w, h, '#333');
    }
  },

  desk: function (ctx, x, y, w, h, p, time) {
    R(ctx, x + 1, y + h - 2, w - 2, 3, 'rgba(0,0,0,0.28)');
    R(ctx, x + 1, y + 4, w - 2, h - 5, COL.desk);
    R(ctx, x + 1, y + 3, w - 2, 3, COL.deskTop);
    R(ctx, x + 1, y + h - 2, w - 2, 1, COL.deskEdge);
    // 显示器
    var mx = x + w / 2 - 4;
    R(ctx, mx, y + 1, 9, 6, '#0b0f16');
    var sh = hash(p.x, p.y, 33);
    R(ctx, mx + 1, y + 2, 7, 4, p.opt && p.opt.mine ? '#ffd479' : (sh > 0.78 ? '#20506a' : COL.screenDim));
    if (p.opt && p.opt.mine) R(ctx, mx + 2, y + 3, 3, 2, '#fff0b8');
    else if (sh > 0.2) R(ctx, mx + 2, y + 3, 4, 2, sh > 0.78 ? 'rgba(255,180,84,0.75)' : 'rgba(88,216,255,0.75)');
    R(ctx, mx + 3, y + 7, 3, 1, '#0b0f16');
    // 键盘与杂物
    R(ctx, x + 4, y + 8, 7, 2, '#2f343d');
    R(ctx, x + 4, y + 8, 7, 1, '#454b55');
    if (hash(p.x, p.y, 21) > 0.55) R(ctx, x + w - 6, y + 8, 2, 2, '#c9c1ae');
    if (hash(p.x, p.y, 22) > 0.7) R(ctx, x + 2, y + 8, 3, 2, '#d8d2c2');
    if (p.opt && p.opt.mine) {
      R(ctx, x + w - 5, y + 4, 2, 2, '#ff7a45');
      R(ctx, x + w - 4, y + 3, 1, 1, '#ffd479');
    }
  },

  chair: function (ctx, x, y, p) {
    var cx = x + 6, cy = y + 6;
    var face = (p.opt && p.opt.face) || 0;
    R(ctx, cx - 4, cy + 3, 8, 2, 'rgba(0,0,0,0.25)');
    R(ctx, cx - 4, cy - 3, 8, 7, COL.chair);
    R(ctx, cx - 3, cy - 2, 6, 5, '#343b47');
    // 靠背在面朝方向的反侧
    if (face === 0) R(ctx, cx - 4, cy + 2, 8, 2, '#1d222a');
    else if (face === 2) R(ctx, cx - 4, cy - 4, 8, 2, '#1d222a');
    else if (face === 1) R(ctx, cx - 5, cy - 3, 2, 7, '#1d222a');
    else R(ctx, cx + 3, cy - 3, 2, 7, '#1d222a');
  },

  partition: function (ctx, x, y, w) {
    R(ctx, x, y + 7, w, 5, 'rgba(0,0,0,0.25)');
    R(ctx, x, y + 1, w, 9, COL.partition);
    R(ctx, x, y, w, 3, COL.partitionTop);
    R(ctx, x, y + 9, w, 1, '#222a36');
    for (var i = 0; i < w; i += 8) R(ctx, x + i, y + 4, 1, 5, 'rgba(0,0,0,0.12)');
    // 便利贴
    for (var k = 0; k < w / 24; k++) {
      var nx = x + 8 + k * 24 + Math.floor(hash(k, 1, 4) * 5);
      if (hash(k, 2, 6) > 0.45) R(ctx, nx, y + 3, 3, 3, '#e8d477');
      if (hash(k, 3, 6) > 0.6) R(ctx, nx + 5, y + 4, 3, 2, '#e89a9a');
    }
  },

  table: function (ctx, x, y, w, h) {
    R(ctx, x + 2, y + h - 1, w - 4, 2, 'rgba(0,0,0,0.3)');
    R(ctx, x + 1, y + 1, w - 2, h - 2, '#3b2c24');
    R(ctx, x + 2, y + 1, w - 4, h - 4, '#57402f');
    R(ctx, x + 2, y + 1, w - 4, 2, '#6b513c');
    R(ctx, x + 1, y + h - 3, w - 2, 2, '#2a1f19');
  },

  sofa: function (ctx, x, y, w) {
    R(ctx, x + 1, y + 8, w - 2, 4, 'rgba(0,0,0,0.28)');
    R(ctx, x + 1, y + 2, w - 2, 8, COL.sofa);
    R(ctx, x + 1, y + 1, w - 2, 3, COL.sofaHi);
    R(ctx, x + 1, y + 8, w - 2, 2, '#372f40');
    for (var i = 1; i < w / 12; i++) R(ctx, x + i * 12, y + 3, 1, 6, '#3b3348');
  },

  shelf: function (ctx, x, y, w, h) {
    R(ctx, x + 1, y + h - 2, w - 2, 2, 'rgba(0,0,0,0.3)');
    R(ctx, x, y, w, h, '#2a2e36');
    R(ctx, x + 1, y + 1, w - 2, h - 2, '#3a3f49');
    for (var s = 0; s < h / 6; s++) {
      R(ctx, x + 1, y + 4 + s * 6, w - 2, 1, '#22262d');
      for (var b = 0; b < 4; b++) {
        var bh = 2 + Math.floor(hash(b, s, 8) * 2);
        R(ctx, x + 2 + b * 2, y + 4 + s * 6 - bh, 1, bh, ['#7a5a4a', '#4a6a7a', '#6a7a4a', '#8a6a3a'][b]);
      }
    }
  },

  coffee: function (ctx, x, y, time) {
    R(ctx, x + 1, y + 1, 10, 10, '#20242b');
    R(ctx, x + 2, y + 2, 8, 6, '#343a43');
    R(ctx, x + 3, y + 3, 5, 3, '#1a1e24');
    R(ctx, x + 9, y + 3, 1, 1, '#ff5d5d');
    if (Math.sin(time * 3) > 0) R(ctx, x + 9, y + 5, 1, 1, '#7ee787');
    R(ctx, x + 4, y + 9, 3, 2, '#d8d2c2');
    R(ctx, x + 4, y + 11, 4, 1, '#6b543c');
  },

  printer: function (ctx, x, y, time) {
    R(ctx, x + 1, y + 9, 22, 2, 'rgba(0,0,0,0.3)');
    R(ctx, x + 1, y + 2, 22, 9, '#5b626b');
    R(ctx, x + 2, y + 3, 20, 4, '#707882');
    R(ctx, x + 3, y + 4, 10, 2, '#2a2f36');
    R(ctx, x + 16, y + 4, 3, 2, '#8a939e');
    R(ctx, x + 4, y + 8, 12, 3, '#d8d2c2');
    R(ctx, x + 4, y + 8, 12, 1, '#efe9d9');
    var blink = Math.sin(time * 4 + x) > 0.3;
    R(ctx, x + 19, y + 8, 1, 1, blink ? '#7ee787' : '#2f6b4b');
  },

  boxes: function (ctx, x, y) {
    R(ctx, x + 1, y + 3, 10, 8, '#7a5c3c');
    R(ctx, x + 1, y + 3, 10, 2, '#8f6d48');
    R(ctx, x + 5, y + 3, 2, 8, '#a8895e');
    R(ctx, x + 1, y + 9, 10, 2, '#5c4429');
  },

  // ---------------- 装饰 ----------------
  decor: function (ctx, d, time) {
    var x = d.x * T, y = d.y * T, w = d.w * T, h = d.h * T;
    switch (d.t) {
      case 'whiteboard':
        R(ctx, x, y, w, 12, '#d6d9d2');
        R(ctx, x, y, w, 12, 'rgba(220,225,218,0.9)');
        R(ctx, x + 4, y + 3, 14, 1, '#5a6b7a');
        R(ctx, x + 4, y + 6, 22, 1, '#7a5a5a');
        R(ctx, x + 30, y + 4, 10, 1, '#3a5a7a');
        R(ctx, x, y + 11, w, 1, '#9aa39a');
        break;
      case 'tv':
        R(ctx, x + 2, y + 1, w - 4, 10, '#0a0d12');
        R(ctx, x + 4, y + 2, w - 8, 7, '#12333d');
        R(ctx, x + 5, y + 3, w - 10, 2, 'rgba(88,216,255,0.35)');
        R(ctx, x + 4, y + 9, w - 8, 1, '#1a2029');
        break;
      case 'callbtn':
        R(ctx, x + 3, y + 3, 6, 6, '#1a1e24');
        R(ctx, x + 4, y + 4, 4, 4, '#3a414a');
        R(ctx, x + 5, y + 5, 2, 2, '#ffb454');
        break;
      case 'laptop':
        R(ctx, x, y, 9, 6, '#2a2f36');
        R(ctx, x + 1, y + 1, 7, 4, '#58d8ff');
        R(ctx, x + 1, y + 5, 7, 1, '#1a1e24');
        break;
    }
  },

  // ---------------- 电梯 ----------------
  elevator: function (ctx, el, time, open) {
    var x = el.doorX * T, y = el.doorY * T, h = el.doorH * T;
    var pulse = 0.5 + Math.sin(time * 2.5) * 0.5;
    // 门框
    R(ctx, x - 4, y - 4, 6, 4, '#8a939e');
    R(ctx, x - 4, y + h, 6, 4, '#8a939e');
    R(ctx, x - 4, y - 4, 1, h + 8, '#aab3bf');
    // 门内灯光
    var a = open ? (0.20 + pulse * 0.16) : (0.05 + pulse * 0.03);
    ctx.fillStyle = 'rgba(255,214,140,' + a + ')';
    ctx.fillRect(x + 2, y + 2, 40, h - 4);
    ctx.fillStyle = 'rgba(255,240,190,' + (a * 1.6) + ')';
    ctx.fillRect(x + 2, y + 2, 2, h - 4);
    // 回收的门扇
    R(ctx, x - 2, y - 1, 2, 8, open ? '#6d7681' : '#7d8794');
    R(ctx, x - 2, y + h - 7, 2, 8, open ? '#6d7681' : '#7d8794');
    R(ctx, x - 2, y - 1, 1, 8, '#aab3bf');
    R(ctx, x - 2, y + h - 7, 1, 8, '#aab3bf');
    // 上方楼层灯
    var sy = y - 15;
    R(ctx, x - 8, sy, 12, 9, '#0d1118');
    R(ctx, x - 7, sy + 1, 10, 7, open ? '#2a3a2e' : '#1a1f28');
    if (open) {
      R(ctx, x - 4, sy + 3, 4, 1, '#7ee787');
      R(ctx, x - 3, sy + 2, 2, 3, '#7ee787');
      R(ctx, x + 1, sy + 3, 3, 1, '#7ee787');
    } else {
      R(ctx, x - 3, sy + 3, 2, 2, '#4a5563');
    }
    // 门口地面高光
    ctx.fillStyle = 'rgba(255,200,120,' + (open ? 0.10 : 0.04) + ')';
    ctx.fillRect(x - 26, y + 2, 26, h - 4);
  },

  // ---------------- 角色 ----------------
  actor: function (ctx, a, time) {
    var x = a.x, y = a.y;
    var face = a.face || 0;
    var moving = a.moving;
    var step = moving ? Math.sin(a.walkPhase) : 0;
    var seated = a.seated;
    var crouch = a.crouching;
    var bob = moving ? (Math.abs(step) > 0.5 ? 1 : 0) : 0;
    if (crouch) bob = 1;

    R(ctx, x - 3, y - 1, 6, 2, 'rgba(0,0,0,0.35)');
    var baseY = y - bob;
    var shirt = a.shirt || '#5a6a80';
    var pants = a.pants || '#252a34';
    var skin = a.skin || '#e0aa82';
    var hair = a.hair || '#20202a';

    if (!seated) {
      var l1 = Math.round(step * 2), l2 = -l1;
      R(ctx, x - 3 + (l1 > 0 ? 1 : 0), baseY - 3 + Math.max(0, l1), 2, 3 - Math.abs(l1 / 2), pants);
      R(ctx, x + 1 + (l2 > 0 ? 1 : 0), baseY - 3 + Math.max(0, l2), 2, 3 - Math.abs(l2 / 2), pants);
      R(ctx, x - 3, baseY - 1, 2, 1, '#15181e');
      R(ctx, x + 1, baseY - 1, 2, 1, '#15181e');
    } else {
      R(ctx, x - 3, baseY - 3, 6, 2, pants);
    }

    var bodyY = seated ? baseY - 8 : baseY - 8;
    var bodyH = crouch ? 4 : 5;
    R(ctx, x - 3, bodyY, 6, bodyH, shirt);
    R(ctx, x - 3, bodyY, 2, bodyH, shade(shirt, -18));
    // 手臂
    if (!crouch) {
      var swing = moving ? Math.round(step * 2) : 0;
      R(ctx, x - 4, bodyY + 1 + Math.max(0, swing), 1, 3, shirt);
      R(ctx, x + 3, bodyY + 1 + Math.max(0, -swing), 1, 3, shirt);
      R(ctx, x - 4, bodyY + 3 + Math.max(0, swing), 1, 1, skin);
      R(ctx, x + 3, bodyY + 3 + Math.max(0, -swing), 1, 1, skin);
    }
    // 头
    var headY = bodyY - 5;
    R(ctx, x - 3, headY, 6, 5, skin);
    // 头发
    if (face === 0) {
      R(ctx, x - 3, headY, 6, 4, hair);
      R(ctx, x - 3, headY + 3, 1, 2, hair);
      R(ctx, x + 2, headY + 3, 1, 2, hair);
    } else if (face === 2) {
      R(ctx, x - 3, headY, 6, 2, hair);
      R(ctx, x - 3, headY + 1, 1, 2, hair);
      R(ctx, x + 2, headY + 1, 1, 2, hair);
      if (!a.simpleFace) R(ctx, x - 2, headY + 2, 1, 1, '#1a1a22');
      if (!a.simpleFace) R(ctx, x + 1, headY + 2, 1, 1, '#1a1a22');
    } else if (face === 1) {
      R(ctx, x - 3, headY, 6, 2, hair);
      R(ctx, x - 3, headY + 1, 2, 3, hair);
      if (!a.simpleFace) R(ctx, x + 1, headY + 2, 1, 1, '#1a1a22');
    } else {
      R(ctx, x - 3, headY, 6, 2, hair);
      R(ctx, x + 1, headY + 1, 2, 3, hair);
      if (!a.simpleFace) R(ctx, x - 2, headY + 2, 1, 1, '#1a1a22');
    }
    // 工牌
    if (face !== 0 && !crouch) R(ctx, x + (face === 1 ? 1 : -2), bodyY + 2, 1, 2, a.badge || '#ffb454');
    // 玩家背包
    if (a.isPlayer && face === 0) R(ctx, x - 2, bodyY + 1, 4, 4, '#3a2e26');
    // 主管红臂章
    if (a.isSuper) {
      R(ctx, x + 2, bodyY, 2, 2, '#ff5d5d');
    }
  },

  playerRing: function (ctx, x, y, t) {
    ctx.strokeStyle = 'rgba(255,212,121,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px(x), px(y - 1), 7 + Math.sin(t * 2) * 0.6, 0, Math.PI * 2);
    ctx.stroke();
  }
};
