(function (root) {
  'use strict';
  var G = root.GAME;

  var U = {
    clamp: function (v, a, b) { return v < a ? a : (v > b ? b : v); },
    lerp: function (a, b, t) { return a + (b - a) * t; },
    damp: function (a, b, lambda, dt) { return U.lerp(a, b, 1 - Math.exp(-lambda * dt)); },
    dist: function (ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); },
    dist2: function (ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; },
    sign: function (v) { return v < 0 ? -1 : (v > 0 ? 1 : 0); },
    angleDiff: function (a, b) {
      var d = (a - b) % (Math.PI * 2);
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      return d;
    },
    pad2: function (v) { return v < 10 ? '0' + v : '' + v; },
    clockText: function (sec, withSec) {
      sec = Math.floor(sec);
      var h = Math.floor(sec / 3600) % 24;
      var m = Math.floor(sec / 60) % 60;
      var s = sec % 60;
      return U.pad2(h) + ':' + U.pad2(m) + (withSec ? ':' + U.pad2(s) : '');
    },
    mmss: function (sec) {
      sec = Math.max(0, Math.floor(sec));
      var m = Math.floor(sec / 60);
      var s = sec % 60;
      return m + ':' + U.pad2(s);
    },
    rng: function (seed) {
      var a = seed >>> 0;
      return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        var t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    },
    hash: function (x, y, seed) {
      var h = (x * 374761393 + y * 668265263 + (seed || 0) * 69069) | 0;
      h = (h ^ (h >>> 13)) | 0;
      h = Math.imul(h, 1274126177) | 0;
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    },
    pick: function (rnd, arr) { return arr[Math.floor(rnd() * arr.length) % arr.length]; },
    shuffle: function (rnd, arr) {
      for (var i = arr.length - 1; i > 0; i--) {
        var j = Math.floor(rnd() * (i + 1));
        var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    },
    easeOutCubic: function (t) { return 1 - Math.pow(1 - t, 3); },
    easeInOut: function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },
    // 颜色工具：'#rrggbb' -> 'rgba(r,g,b,a)'
    rgba: function (hex, alpha) {
      var n = parseInt(hex.slice(1), 16);
      return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
    },
    shade: function (hex, amount) {
      var n = parseInt(hex.slice(1), 16);
      var r = U.clamp(((n >> 16) & 255) + amount, 0, 255);
      var g = U.clamp(((n >> 8) & 255) + amount, 0, 255);
      var b = U.clamp((n & 255) + amount, 0, 255);
      return 'rgb(' + r + ',' + g + ',' + b + ')';
    }
  };

  G.U = U;
})(typeof GameGlobal !== 'undefined' ? GameGlobal
  : (typeof window !== 'undefined' ? window : globalThis));
