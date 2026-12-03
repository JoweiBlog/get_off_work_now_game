/* 全局命名空间：微信小游戏用 GameGlobal，浏览器/Node 用 globalThis。
 * 所有模块通过 require 顺序加载，互相挂载到 GAME 上，避免小程序对 ESM 的兼容问题。 */
(function (root) {
  'use strict';
  var G = root.GAME || (root.GAME = {});
  G.VERSION = '0.1.0';
  G.isWx = (typeof wx !== 'undefined' && typeof wx.createCanvas === 'function');
})(typeof GameGlobal !== 'undefined' ? GameGlobal
  : (typeof window !== 'undefined' ? window : globalThis));
