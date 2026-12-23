#!/usr/bin/env node
/* 小游戏包的无浏览器冒烟检查：node 里没有 window / document，和微信小游戏的运行环境一样，
   共用模块里若还残留网页专有的写法，这里会直接抛错。画布用什么都接受的假对象顶替，只验证逻辑走得通。
   用法：node tools/minigame-smoke.js */
const path = require('path');
const calls = { fillText: 0, drawImage: 0 };
function fakeCtx() {
  const base = {
    measureText: function (s) { return { width: String(s).length * 8 }; },
    createLinearGradient: function () { return { addColorStop: function () {} }; },
    createRadialGradient: function () { return { addColorStop: function () {} }; },
    createPattern: function () { return {}; },
    getImageData: function (x, y, w, h) { return { width: w, height: h, data: new Uint8ClampedArray(Math.max(1, w * h * 4)) }; }
  };
  return new Proxy(base, {
    get: function (t, k) { if (k in t) return t[k]; if (k in calls) return function () { calls[k]++; }; if (typeof k === 'symbol') return undefined; return function () {}; },
    set: function (t, k, v) { t[k] = v; return true; }
  });
}
function fakeCanvas() { const c = fakeCtx(); return { width: 300, height: 150, getContext: function () { return c; } }; }

const touch = [], store = {};
let raf = null, clock = 1700000000000, vibrated = 0;
Date.now = function () { return clock; };
global.GameGlobal = global;
global.requestAnimationFrame = function (fn) { raf = fn; return 1; };
global.wx = {
  createCanvas: fakeCanvas,
  getSystemInfoSync: function () { return { windowWidth: 390, windowHeight: 844, pixelRatio: 3, statusBarHeight: 47, safeArea: { top: 47, bottom: 810 } }; },
  getMenuButtonBoundingClientRect: function () { return { width: 87, height: 32, top: 51, bottom: 83, left: 296, right: 383 }; },
  getStorageSync: function (k) { return store[k] || ''; }, setStorageSync: function (k, v) { store[k] = v; },
  loadFont: function () { return 'Ma Shan Zheng'; },
  vibrateShort: function () { vibrated++; }, showShareMenu: function () {}, onShareAppMessage: function () {}, onShow: function () {}, onWindowResize: function () {},
  onTouchStart: function (cb) { touch.push(cb); }
};
require(path.join(__dirname, '..', 'minigame', 'game.js'));

const UI = global.TD_UI.debug;
function frames(n) { for (let i = 0; i < n; i++) { clock += 16; const f = raf; raf = null; f(clock); } }
function tap(id) {
  const h = UI.hits().filter(function (x) { return x.id === id; }).pop();
  if (!h) throw new Error('界面上找不到 ' + id);
  const t = [{ clientX: h.x + h.w / 2, clientY: h.y + h.h / 2 }];
  touch.forEach(function (cb) { cb({ touches: t, changedTouches: t }); });
  frames(2);
}
function ok(cond, msg) { if (!cond) throw new Error('检查未通过：' + msg); console.log('  ✓ ' + msg); }

frames(20);
ok(UI.state().bookOpen, '启动后停在难簿');
tap('go'); ok(!UI.state().bookOpen && UI.game().state === 'prep', '开战进入第一难');
tap('card0'); ok(UI.state().shop === global.TD_DATA.TOWERS[0].id, '选中法宝');
const g = UI.game(), L = UI.layout();
let spot = null;
for (let i = 4; i < g.map.cells.length && !spot; i++) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { const c = g.map.cells[i]; if (!spot && g.canBuild(c.x + d[0], c.y + d[1])) spot = [c.x + d[0], c.y + d[1]]; });
const pt = [{ clientX: L.bx + (spot[0] + 0.5) * L.cell, clientY: L.by + (spot[1] + 0.5) * L.cell }];
touch.forEach(function (cb) { cb({ touches: pt }); }); frames(2);
ok(g.towers.length === 0, '第一次点空地只是预选');
touch.forEach(function (cb) { cb({ touches: pt }); }); frames(2);
ok(g.towers.length === 1, '第二次点同一格安放法宝');
tap('wave'); frames(200);
ok(g.state === 'wave' && g.enemies.length > 0, '放妖出洞，妖怪上路');
tap('ding'); ok(g.skills.ding.cd > 0, '定身法进入冷却');
tap('speed'); tap('speed'); ok(UI.state().speed === 3, '三倍速');
g.lives = 1; for (let i = 0; i < 400 && g.state !== 'lost'; i++) frames(30);
ok(g.state === 'lost', '生命耗尽判负'); ok(vibrated > 0, '妖怪闯关时触发震动');
clock += 700; frames(1);
/* 结算页靠 setTimeout 弹出，这里等真实时间 */
setTimeout(function () {
  frames(30);
  ok(UI.state().endOpen, '弹出结算页');
  tap('again'); ok(UI.game().state === 'prep' && !UI.state().endOpen, '重新开始');
  const g2 = UI.game(); g2.callNext(); g2.waveIdx = g2.waves.length - 1; g2.spawnQ.length = 0; g2.enemies.slice().forEach(function (e) { g2.kill(e); }); frames(10);
  ok(g2.state === 'won', '清完最后一波判胜');
  setTimeout(function () {
    frames(30);
    ok(JSON.parse(store['xiyou81td.v1']).unlocked === 2, '存档写入并解锁第二难');
    tap('next'); ok(UI.game().level === 2, '进入下一难');
    ok(calls.fillText > 0 && calls.drawImage > 0, '有实际绘制调用（文字 ' + calls.fillText + ' 次，贴图 ' + calls.drawImage + ' 次）');
    console.log('小游戏冒烟检查全部通过');
    process.exit(0);
  }, 1100);
}, 800);
