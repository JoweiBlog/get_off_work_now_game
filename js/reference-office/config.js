(function (root) {
  'use strict';
  var G = root.GAME;

  var C = {
    // ---------- 基础 ----------
    TILE: 12,                 // 世界像素 / 格
    MAP_W: 112,
    MAP_H: 84,
    WORLD_W: 112 * 12,
    WORLD_H: 84 * 12,
    VW: 224,                  // 低分辨率虚拟画布宽（再整数/近整数放大）
    SEED: 20251202,

    // ---------- 时间 ----------
    START_CLOCK: 17 * 3600 + 55 * 60,       // 17:55:00
    END_CLOCK: 18 * 3600,                    // 18:00:00
    ELEV_OPEN_CLOCK: 17 * 3600 + 59 * 60,   // 17:59:00 电梯开始运行
    ELEV_GRADE_CLOCK: 17 * 3600 + 59 * 60 + 45,
    REAL_DURATION: 100,                      // 一局 100 秒真实时间
    GAME_SPAN: 300,                          // 对应 5 分钟游戏内时间

    // ---------- 玩家 ----------
    PLAYER_SPEED: 37,
    PLAYER_CROUCH_MULT: 0.56,
    PLAYER_SPRINT_MULT: 1.72,
    PLAYER_RADIUS: 3.2,
    SPRINT_DRAIN: 34,
    SPRINT_REGEN: 20,
    CROUCH_VISION_MULT: 0.94,

    // ---------- 视野 ----------
    VISION_BASE: 94,
    VISION_COFFEE: 132,
    COFFEE_TIME: 16,
    VISION_RAYS: 200,
    VISION_RAY_STEP: 3,
    FOG_ALPHA: 0.985,
    TITLE_VISION: 156,

    // ---------- 感知 ----------
    FOV: Math.PI * 0.62,          // 约 112 度
    FOV_SEATED: Math.PI * 0.5,
    VIEW_RANGE: 112,
    VIEW_RANGE_SEATED: 66,
    VIEW_RANGE_SUPER: 142,
    ALERT_RISE: 0.52,
    ALERT_DECAY: 0.26,
    SUSPICIOUS_AT: 0.46,
    CONFRONT_AT: 0.82,
    CAUGHT_AT: 1.0,

    // ---------- 交互 ----------
    INTERACT_DIST: 34,
    DIALOGUE_TIMEOUT: 7,
    DIALOGUE_TIME_WORK: 2.6,
    DIALOGUE_TIME_COFFEE: 2.2,
    DIALOGUE_TIME_PLAY: 6.0,

    // ---------- 道具 ----------
    COFFEE_MAX: 2,
    BOX_TIME: 5.2,
    PHONE_TIME: 7,
    PHONE_CD: 24,
    PRINTER_CD: 42,
    PRINTER_RADIUS: 15 * 12,
    PRINTER_DISTRACT_TIME: 7.5,

    // ---------- 员工 ----------
    EMP_SPEED: 26,
    EMP_SPEED_SUPER: 31,
    EMP_RADIUS: 3.0,
    SEEK_TIMEOUT: 24,
    SEEK_LOSE_TIME: 5,

    // ---------- 调色板 ----------
    COL: {
      bg: '#05070b',
      fog: '#04060b',
      carpet: '#2a3442',
      carpet2: '#2f3a4a',
      carpetLine: '#202936',
      concrete: '#3a4350',
      concrete2: '#37404d',
      wood: '#4a372d',
      wood2: '#543f34',
      tile: '#3e4750',
      tile2: '#3a424b',
      wall: '#12161e',
      wallTop: '#303b4c',
      wallEdge: '#080b10',
      glass: '#7fd0e0',
      partition: '#3f4c61',
      partitionTop: '#61738d',
      desk: '#775c42',
      deskTop: '#977858',
      deskEdge: '#503d2c',
      screen: '#58d8ff',
      screenDim: '#1f6f86',
      chair: '#2a2f38',
      plant: '#2f6b4b',
      plantHi: '#4d9166',
      plantPot: '#5b4335',
      sofa: '#4a3f52',
      sofaHi: '#5f5268',
      metal: '#6b7480',
      metalHi: '#9aa4b0',
      accent: '#ffb454',
      accent2: '#ff7a45',
      cyan: '#63e0d8',
      red: '#ff5d5d',
      green: '#7ee787',
      uiText: '#f4ecdc',
      uiDim: '#9aa3b2',
      uiPanel: '#12161f',
      uiLine: '#3c4759',
      gold: '#ffd479',
      leaf: '#7a9a5a'
    }
  };

  C.REAL_PER_GAME = C.REAL_DURATION / C.GAME_SPAN;
  C.CLOCK_SCALE = C.GAME_SPAN / C.REAL_DURATION;

  G.C = C;
})(typeof GameGlobal !== 'undefined' ? GameGlobal
  : (typeof window !== 'undefined' ? window : globalThis));
