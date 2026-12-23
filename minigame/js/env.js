/* 西游八十一难塔防 · 微信小游戏平台层
   把用到的 wx 接口收拢在这里，界面代码只认 TD_ENV */
(function (root) {
  'use strict';
  const screen = wx.createCanvas();   // 第一次创建的是上屏画布，之后创建的都是离屏画布
  const noop = function () {};
  function safe(fn, fallback) { try { const v = fn(); return v === undefined ? fallback : v; } catch (e) { return fallback; } }

  root.TD_ENV = {
    screen: screen,
    createCanvas: function () { return wx.createCanvas(); },

    /* 屏幕尺寸、像素比、刘海与底部横条的留白、右上角胶囊按钮的位置 */
    info: function () {
      const s = safe(function () { return wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync(); }, {}) || {};
      const w = s.windowWidth || s.screenWidth || 375, h = s.windowHeight || s.screenHeight || 667;
      const sa = s.safeArea || { top: s.statusBarHeight || 0, bottom: h };
      const m = safe(function () { return wx.getMenuButtonBoundingClientRect(); }, null);
      return {
        w: w, h: h, dpr: Math.min(3, s.pixelRatio || 2),
        safeTop: Math.max(sa.top || 0, s.statusBarHeight || 0), safeBottom: Math.max(0, h - (sa.bottom || h)),
        menu: m && m.width > 0 && m.top >= 0 && m.bottom <= h * 0.3 ? { top: m.top, bottom: m.bottom, left: m.left, right: m.right, height: m.height } : null
      };
    },

    /* 存档：只在本机微信里 */
    load: function (key) { return safe(function () { return wx.getStorageSync(key); }, null); },
    save: function (key, value) { safe(function () { wx.setStorageSync(key, value); }); },

    audioContext: function () { return wx.createWebAudioContext ? wx.createWebAudioContext() : null; },
    loadFont: function (path) { return safe(function () { return wx.loadFont(path); }, null) || null; },
    vibrate: function (heavy) { safe(function () { wx.vibrateShort({ type: heavy ? 'heavy' : 'light', fail: noop }); }); },

    onTouchStart: function (cb) {
      wx.onTouchStart(function (e) {
        const t = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]);
        if (t) cb(t.clientX, t.clientY);
      });
    },
    onResize: function (cb) { if (wx.onWindowResize) wx.onWindowResize(cb); },
    onShow: function (cb) { if (wx.onShow) wx.onShow(cb); },

    /* 右上角菜单里的“转发” */
    share: function (title) {
      safe(function () { wx.showShareMenu({ menus: ['shareAppMessage', 'shareTimeline'], fail: noop }); });
      safe(function () { wx.onShareAppMessage(function () { return { title: title }; }); });
    }
  };
})(GameGlobal);
