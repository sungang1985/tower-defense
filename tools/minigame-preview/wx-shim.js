/* 在普通浏览器里预览微信小游戏版：用网页接口冒充用到的那几个 wx 接口。
   只为开发时看版式和跑流程，真机表现以微信开发者工具为准。
   地址参数：?notch=0 模拟没有刘海的机型；?capsule=0 不画右上角的胶囊按钮（位置照样留出） */
(function () {
  'use strict';
  const notch = new URLSearchParams(location.search).get('notch') !== '0';
  const top = notch ? 47 : 20, bottom = notch ? 34 : 0;
  const cv = document.getElementById('screen'), cap = document.getElementById('capsule');
  const touch = [];
  let first = true;
  function capsule() { return { width: 87, height: 32, top: top + 4, bottom: top + 36, left: innerWidth - 7 - 87, right: innerWidth - 7 }; }
  const c = capsule();
  if (new URLSearchParams(location.search).get('capsule') === '0') cap.style.display = 'none';
  cap.style.cssText += ';left:' + c.left + 'px;top:' + c.top + 'px;width:' + c.width + 'px;height:' + c.height + 'px';
  window.GameGlobal = window;
  window.wx = {
    createCanvas: function () { if (first) { first = false; return cv; } return document.createElement('canvas'); },
    getSystemInfoSync: function () { return { windowWidth: innerWidth, windowHeight: innerHeight, pixelRatio: devicePixelRatio || 1, statusBarHeight: top, safeArea: { top: top, bottom: innerHeight - bottom } }; },
    getMenuButtonBoundingClientRect: capsule,
    getStorageSync: function (k) { return localStorage.getItem('wx:' + k) || ''; },
    setStorageSync: function (k, v) { localStorage.setItem('wx:' + k, v); },
    createWebAudioContext: function () { return new (window.AudioContext || window.webkitAudioContext)(); },
    loadFont: function () { return 'TDGlyph'; },
    vibrateShort: function () {}, showShareMenu: function () {}, onShareAppMessage: function () {}, onShow: function () {},
    onWindowResize: function (cb) { addEventListener('resize', cb); },
    onTouchStart: function (cb) { touch.push(cb); }
  };
  cv.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    const t = [{ clientX: e.clientX, clientY: e.clientY }];
    touch.forEach(function (cb) { cb({ touches: t, changedTouches: t }); });
  });
})();
