/* 西游八十一难塔防 · 画面与操作 */
(function () {
  'use strict';
  const D = window.TD_DATA, SIM = window.TD_SIM;
  const $ = function (id) { return document.getElementById(id); };
  const TAU = Math.PI * 2;
  const GLYPH_FONT = '"Ma Shan Zheng","STKaiti","Kaiti SC","KaiTi","楷体","WenQuanYi Zen Hei",serif';
  const UI_FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC","WenQuanYi Zen Hei",sans-serif';
  const MODES = { first: '最前', last: '最后', strong: '最强', weak: '最弱' };
  const MODE_ORDER = ['first', 'strong', 'weak', 'last'];

  /* ---------- 存档（仅本机浏览器） ---------- */
  const KEY = 'xiyou81td.v1';
  let store = { unlocked: 1, stars: {}, sound: true, all: false };
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && typeof s === 'object') store = Object.assign(store, s);
    } catch (e) { /* 无存储时照常游玩 */ }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* ignore */ } }

  /* ---------- 状态 ---------- */
  let G = null, curLevel = 1, bookSel = 1;
  let speed = 1, paused = false, bookOpen = true, endOpen = false;
  let shopSel = null, towerSel = null, hover = null, pending = null;
  let cell = 48, dpr = 1, terrain = null;
  const floats = [];
  let shake = 0, monkFlash = 0, lastT = 0, acc = 0, toastTimer = 0;
  const cv = $('cv'), ctx = cv.getContext('2d'), stage = $('stage');

  /* ---------- 音效：五声音阶小合成器 ---------- */
  let AC = null; const lastSnd = {};
  const PENTA = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3, 784.0, 880.0];
  function audio() {
    if (!store.sound) return null;
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (AC.state === 'suspended') AC.resume().catch(function () {});
    return AC;
  }
  function tone(f, dur, type, vol, when, slide) {
    const a = audio(); if (!a) return;
    try {
      const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + (when || 0);
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.1, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* ignore */ }
  }
  function snd(name) {
    const now = performance.now();
    const gap = { shoot: 90, kill: 60 }[name] || 0;
    if (gap && now - (lastSnd[name] || 0) < gap) return;
    lastSnd[name] = now;
    switch (name) {
      case 'shoot': tone(PENTA[3 + Math.floor(Math.random() * 3)] * 2, 0.05, 'triangle', 0.015); break;
      case 'kill': tone(PENTA[5 + Math.floor(Math.random() * 4)], 0.09, 'triangle', 0.04); break;
      case 'build': tone(PENTA[2], 0.09, 'square', 0.04); tone(PENTA[5], 0.14, 'square', 0.04, 0.08); break;
      case 'upgrade': [4, 6, 8].forEach(function (n, i) { tone(PENTA[n], 0.12, 'triangle', 0.06, i * 0.07); }); break;
      case 'sell': tone(PENTA[5], 0.1, 'triangle', 0.05); tone(PENTA[2], 0.14, 'triangle', 0.05, 0.08); break;
      case 'leak': tone(110, 0.3, 'sawtooth', 0.08, 0, 55); break;
      case 'wave': tone(98, 1.4, 'sine', 0.16); tone(147.5, 1.2, 'sine', 0.07); tone(196.6, 0.9, 'triangle', 0.04); break;
      case 'boss': tone(65.4, 2.0, 'sine', 0.2); tone(98.6, 1.8, 'sine', 0.09); tone(131.4, 1.5, 'sawtooth', 0.03); break;
      case 'skill': tone(PENTA[9], 0.35, 'triangle', 0.07, 0, PENTA[4]); break;
      case 'deny': tone(150, 0.12, 'square', 0.04); break;
      case 'win': [0, 2, 4, 5, 7, 9].forEach(function (n, i) { tone(PENTA[n], 0.3, 'triangle', 0.08, i * 0.13); }); break;
      case 'lose': [5, 4, 2, 0].forEach(function (n, i) { tone(PENTA[n] / 2, 0.4, 'sawtooth', 0.05, i * 0.22); }); break;
    }
  }

  /* ---------- 提示条 ---------- */
  function toast(msg, warn, ms) {
    const t = $('toast');
    t.textContent = msg; t.className = 'show' + (warn ? ' warn' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = ''; }, ms || 1800);
  }

  /* ---------- 关卡开局 ---------- */
  function stageBox() {
    const r = stage.getBoundingClientRect(), cs = getComputedStyle(stage);
    return {
      w: r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 12,
      h: r.height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 12
    };
  }
  /* 哪种朝向的地图格子更大就用哪种：横版 18×10，竖版 10×15 */
  function wantPortrait() {
    const b = stageBox();
    return Math.min(b.w / 10, b.h / 15) > Math.min(b.w / 18, b.h / 10);
  }
  function startLevel(n) {
    curLevel = n;
    G = new SIM.Game(n, { portrait: wantPortrait() });
    shopSel = null; towerSel = null; hover = null; pending = null;
    floats.length = 0; paused = false; acc = 0; shake = 0;
    $('lvNo').textContent = '第' + D.cnNum(n) + '难';
    $('lvName').textContent = G.info.name;
    document.title = '西游八十一难塔防';
    fit(); syncAll(true);
  }

  /* ---------- 尺寸与地貌底图 ---------- */
  function fit() {
    if (!G) return;
    const box = stageBox();
    cell = Math.max(14, Math.min(84, Math.floor(Math.min(box.w / G.W, box.h / G.H))));
    dpr = Math.min(2.5, window.devicePixelRatio || 1);
    cv.style.width = G.W * cell + 'px'; cv.style.height = G.H * cell + 'px';
    cv.width = Math.round(G.W * cell * dpr); cv.height = Math.round(G.H * cell * dpr);
    buildTerrain();
  }

  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = n >> 8 & 255, b = n & 255;
    if (k >= 0) { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
    else { r *= 1 + k; g *= 1 + k; b *= 1 + k; }
    return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')';
  }

  function drawDeco(c, type, x, y, s, rnd) {
    c.save(); c.translate(x, y);
    switch (type) {
      case 'tree':
        c.fillStyle = '#3a2a1c'; c.fillRect(-s * 0.04, s * 0.05, s * 0.08, s * 0.28);
        ['#2e4a2c', '#3b5c35', '#4c7243'].forEach(function (col, i) {
          c.fillStyle = col; c.beginPath(); c.arc((i - 1) * s * 0.1, -s * 0.05 - i * s * 0.06, s * (0.24 - i * 0.04), 0, TAU); c.fill();
        });
        break;
      case 'pine':
        c.fillStyle = '#3a2a1c'; c.fillRect(-s * 0.03, s * 0.15, s * 0.06, s * 0.2);
        for (let i = 0; i < 3; i++) {
          c.fillStyle = i === 2 ? '#eef4f6' : '#33584d'; const w = s * (0.3 - i * 0.07), yy = s * (0.18 - i * 0.2);
          c.beginPath(); c.moveTo(-w, yy); c.lineTo(w, yy); c.lineTo(0, yy - s * 0.3); c.closePath(); c.fill();
        }
        break;
      case 'rock':
        c.fillStyle = '#4b4741'; c.beginPath();
        c.moveTo(-s * 0.3, s * 0.22); c.lineTo(-s * 0.2, -s * 0.1); c.lineTo(s * 0.02, -s * 0.26); c.lineTo(s * 0.28, -s * 0.02); c.lineTo(s * 0.3, s * 0.22); c.closePath(); c.fill();
        c.fillStyle = '#7a756b'; c.beginPath(); c.moveTo(-s * 0.2, -s * 0.1); c.lineTo(s * 0.02, -s * 0.26); c.lineTo(s * 0.04, s * 0.02); c.closePath(); c.fill();
        break;
      case 'wave':
        c.fillStyle = 'rgba(18,48,66,.55)'; c.fillRect(-s * 0.5, -s * 0.5, s, s);
        c.strokeStyle = 'rgba(200,232,240,.6)'; c.lineWidth = Math.max(1, s * 0.035);
        for (let i = -1; i <= 1; i++) { c.beginPath(); c.arc(-s * 0.15, i * s * 0.24 + s * 0.1, s * 0.14, Math.PI, 0); c.arc(s * 0.13, i * s * 0.24 + s * 0.1, s * 0.14, Math.PI, 0); c.stroke(); }
        break;
      case 'lotus':
        c.fillStyle = 'rgba(30,70,60,.7)'; c.beginPath(); c.arc(0, s * 0.05, s * 0.33, 0, TAU); c.fill();
        for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.5; c.fillStyle = i % 2 ? '#f3c5cf' : '#e79aa9'; c.beginPath(); c.ellipse(Math.cos(a) * s * 0.12, Math.sin(a) * s * 0.12, s * 0.16, s * 0.07, a, 0, TAU); c.fill(); }
        break;
      case 'flame':
        c.fillStyle = '#2a1512'; c.beginPath(); c.ellipse(0, s * 0.22, s * 0.3, s * 0.1, 0, 0, TAU); c.fill();
        [['#b3301c', 0.3], ['#e8742c', 0.22], ['#f7c85a', 0.12]].forEach(function (f) {
          c.fillStyle = f[0]; c.beginPath(); c.moveTo(-f[1] * s, s * 0.2); c.quadraticCurveTo(-f[1] * s * 1.1, -s * 0.05, 0, -f[1] * s * 1.3 - s * 0.02); c.quadraticCurveTo(f[1] * s * 1.1, -s * 0.05, f[1] * s, s * 0.2); c.closePath(); c.fill();
        });
        break;
      case 'dune':
        c.fillStyle = '#8f6e36'; c.beginPath(); c.moveTo(-s * 0.42, s * 0.25); c.quadraticCurveTo(-s * 0.05, -s * 0.35, s * 0.42, s * 0.25); c.closePath(); c.fill();
        c.fillStyle = '#d2b36c'; c.beginPath(); c.moveTo(-s * 0.42, s * 0.25); c.quadraticCurveTo(-s * 0.05, -s * 0.35, s * 0.05, s * 0.25); c.closePath(); c.fill();
        break;
      case 'spike':
        for (let i = -1; i <= 1; i++) { c.fillStyle = i ? '#5a4f6b' : '#746786'; const h = s * (i ? 0.38 : 0.56); c.beginPath(); c.moveTo(i * s * 0.2 - s * 0.12, s * 0.28); c.lineTo(i * s * 0.2, s * 0.28 - h); c.lineTo(i * s * 0.2 + s * 0.12, s * 0.28); c.closePath(); c.fill(); }
        break;
      case 'crystal':
        c.fillStyle = '#6a59a8'; c.beginPath(); c.moveTo(0, -s * 0.32); c.lineTo(s * 0.18, 0); c.lineTo(0, s * 0.28); c.lineTo(-s * 0.18, 0); c.closePath(); c.fill();
        c.fillStyle = '#a99be0'; c.beginPath(); c.moveTo(0, -s * 0.32); c.lineTo(s * 0.18, 0); c.lineTo(0, s * 0.02); c.closePath(); c.fill();
        break;
      case 'house':
        c.fillStyle = '#d8cdb8'; c.fillRect(-s * 0.28, -s * 0.04, s * 0.56, s * 0.3);
        c.fillStyle = '#3b2f2a'; c.fillRect(-s * 0.06, s * 0.08, s * 0.12, s * 0.18);
        c.fillStyle = '#7f2f24'; c.beginPath(); c.moveTo(-s * 0.4, -s * 0.02); c.quadraticCurveTo(-s * 0.2, -s * 0.12, 0, -s * 0.34); c.quadraticCurveTo(s * 0.2, -s * 0.12, s * 0.4, -s * 0.02); c.closePath(); c.fill();
        break;
      case 'lantern':
        c.strokeStyle = '#3b2f2a'; c.lineWidth = Math.max(1, s * 0.04); c.beginPath(); c.moveTo(0, -s * 0.36); c.lineTo(0, s * 0.3); c.stroke();
        c.fillStyle = '#c8432b'; c.beginPath(); c.ellipse(0, -s * 0.08, s * 0.17, s * 0.2, 0, 0, TAU); c.fill();
        c.fillStyle = '#f2c14e'; c.fillRect(-s * 0.1, -s * 0.3, s * 0.2, s * 0.05); c.fillRect(-s * 0.1, s * 0.1, s * 0.2, s * 0.05);
        break;
      case 'ice':
        c.fillStyle = '#dff1f7'; c.beginPath(); c.moveTo(-s * 0.3, s * 0.25); c.lineTo(-s * 0.12, -s * 0.28); c.lineTo(s * 0.08, -s * 0.05); c.lineTo(s * 0.22, -s * 0.2); c.lineTo(s * 0.32, s * 0.25); c.closePath(); c.fill();
        c.fillStyle = '#8fb7c9'; c.beginPath(); c.moveTo(s * 0.08, -s * 0.05); c.lineTo(s * 0.22, -s * 0.2); c.lineTo(s * 0.32, s * 0.25); c.lineTo(s * 0.02, s * 0.25); c.closePath(); c.fill();
        break;
      case 'cloud':
        c.fillStyle = 'rgba(240,244,250,.85)';
        [[-0.18, 0.06, 0.16], [0.02, -0.06, 0.2], [0.2, 0.06, 0.15], [0, 0.1, 0.18]].forEach(function (b) { c.beginPath(); c.arc(b[0] * s, b[1] * s, b[2] * s, 0, TAU); c.fill(); });
        break;
    }
    c.restore();
    void rnd;
  }

  function buildTerrain() {
    const th = D.THEMES[G.info.theme], m = G.map, c = cell * dpr;
    const cvs = document.createElement('canvas'); cvs.width = cv.width; cvs.height = cv.height;
    const t = cvs.getContext('2d'), rnd = SIM.mulberry32(m.seed);
    for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) {
      t.fillStyle = shade((x + y) % 2 ? th.g1 : th.g2, (rnd() - 0.5) * 0.08);
      t.fillRect(Math.floor(x * c), Math.floor(y * c), Math.ceil(c), Math.ceil(c));
    }
    // 壁画斑驳
    for (let i = 0; i < G.W * G.H * 5; i++) {
      t.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.07)';
      const s = c * (0.03 + rnd() * 0.06); t.fillRect(rnd() * cvs.width, rnd() * cvs.height, s, s);
    }
    // 道路
    function trace() { t.beginPath(); m.pts.forEach(function (p, i) { if (i) t.lineTo(p.x * c, p.y * c); else t.moveTo(p.x * c, p.y * c); }); }
    t.lineJoin = 'round'; t.lineCap = 'round';
    trace(); t.strokeStyle = 'rgba(0,0,0,.28)'; t.lineWidth = c * 0.98; t.stroke();
    trace(); t.strokeStyle = th.edge; t.lineWidth = c * 0.88; t.stroke();
    trace(); t.strokeStyle = th.path; t.lineWidth = c * 0.72; t.stroke();
    trace(); t.strokeStyle = 'rgba(0,0,0,.16)'; t.lineWidth = Math.max(1, c * 0.05); t.setLineDash([c * 0.12, c * 0.3]); t.stroke(); t.setLineDash([]);
    // 障碍
    Object.keys(m.blocked).forEach(function (k) {
      const xy = k.split(','), x = +xy[0], y = +xy[1], type = th.deco[m.blocked[k] - 1];
      t.fillStyle = 'rgba(0,0,0,.16)'; t.fillRect(Math.floor(x * c), Math.floor(y * c), Math.ceil(c), Math.ceil(c));
      drawDeco(t, type, (x + 0.5) * c, (y + 0.5) * c, c, rnd);
    });
    // 妖洞入口
    const ex = (m.cells[0].x + 0.5) * c, ey = (m.cells[0].y + 0.5) * c;
    t.fillStyle = '#120d0b'; t.beginPath(); t.arc(ex, ey, c * 0.44, 0, TAU); t.fill();
    t.strokeStyle = '#7a2f22'; t.lineWidth = c * 0.07; t.beginPath(); t.arc(ex, ey, c * 0.44, 0, TAU); t.stroke();
    t.fillStyle = '#d0563c'; t.font = (c * 0.5) + 'px ' + GLYPH_FONT; t.textAlign = 'center'; t.textBaseline = 'middle';
    t.fillText('洞', ex, ey + c * 0.03);
    terrain = cvs;
  }

  /* ---------- 绘制 ---------- */
  function piece(x, y, r, top, bot, rim, glyph, ink, sc) {
    ctx.save(); ctx.translate(x, y); if (sc && sc !== 1) ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(0, r * 0.2, r * 1.02, r * 0.96, 0, 0, TAU); ctx.fill();
    const g = ctx.createLinearGradient(0, -r, 0, r); g.addColorStop(0, top); g.addColorStop(1, bot);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.lineWidth = r * 0.15; ctx.strokeStyle = rim; ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, TAU); ctx.stroke();
    ctx.fillStyle = ink; ctx.font = (r * 1.28) + 'px ' + GLYPH_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(glyph, 0, r * 0.08);
    ctx.restore();
  }
  function ring(x, y, r, col, w, dash) {
    ctx.strokeStyle = col; ctx.lineWidth = w; if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); if (dash) ctx.setLineDash([]);
  }
  function rangeCircle(x, y, r, ok) {
    ctx.fillStyle = ok ? 'rgba(240,220,150,.12)' : 'rgba(207,74,48,.14)';
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ring(x, y, r, ok ? 'rgba(240,220,150,.75)' : 'rgba(240,120,100,.8)', 1.5, [6, 5]);
  }

  function drawTower(t, now) {
    const c = cell, x = t.x * c, y = t.y * c, r = c * 0.4, def = t.def;
    const off = t.disabledUntil > now;
    const sc = 1 + Math.max(0, t.anim) * 0.7;
    piece(x, y, r, off ? '#9c9a94' : '#f7edd8', off ? '#77746d' : '#d5c5a1', off ? '#55524d' : def.color, def.glyph, '#2b1d14', sc);
    // 升级标记：左红（伤害）右青（射速）
    for (let i = 0; i < t.dmgLv; i++) { const a = Math.PI * 0.5 + 0.3 + i * 0.3; ctx.fillStyle = '#e8573c'; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 1.08, y + Math.sin(a) * r * 1.08, c * 0.055, 0, TAU); ctx.fill(); }
    for (let i = 0; i < t.rateLv; i++) { const a = Math.PI * 0.5 - 0.3 - i * 0.3; ctx.fillStyle = '#6ec0ea'; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 1.08, y + Math.sin(a) * r * 1.08, c * 0.055, 0, TAU); ctx.fill(); }
    if (off) { ctx.fillStyle = '#ffd9a0'; ctx.font = (c * 0.26) + 'px ' + UI_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('失灵', x, y - r * 1.25); }
  }

  function drawEnemy(e, now) {
    const c = cell, x = e.x * c, y = e.y * c, r = e.r * c;
    const bob = Math.sin(now * 7 + e.id) * c * 0.02;
    if (e.boss) {
      // 金刺光环
      ctx.save(); ctx.translate(x, y + bob); ctx.rotate(now * 0.6);
      ctx.fillStyle = '#dba843';
      for (let i = 0; i < 10; i++) { ctx.rotate(TAU / 10); ctx.beginPath(); ctx.moveTo(r * 0.92, -r * 0.16); ctx.lineTo(r * 1.28, 0); ctx.lineTo(r * 0.92, r * 0.16); ctx.closePath(); ctx.fill(); }
      ctx.restore();
      piece(x, y + bob, r, e.flash > 0 ? '#fff' : '#b3261a', e.flash > 0 ? '#fbb' : '#5f100b', '#f2cc6b', e.glyph, '#ffe9b8', e.charging > 0 ? 1.12 : 1);
    } else {
      const col = e.def.color;
      piece(x, y + bob, r, e.flash > 0 ? '#ffffff' : shade(col, 0.18), e.flash > 0 ? '#dddddd' : shade(col, -0.3), e.type === 'elite' ? '#dba843' : 'rgba(255,255,255,.4)', e.glyph, '#f3e8d0');
    }
    if (e.shield > 0) ring(x, y + bob, r * 1.3, 'rgba(235,240,255,.9)', Math.max(2, c * 0.06));
    if (e.slowUntil > now) ring(x, y + bob, r * 1.12, 'rgba(110,200,170,.9)', Math.max(1.5, c * 0.04), [c * 0.1, c * 0.08]);
    if (e.vulnUntil > now) ring(x, y + bob, r * 1.22, 'rgba(120,200,240,.8)', 1.5, [3, 4]);
    if (e.burnUntil > now) {
      ctx.fillStyle = 'rgba(245,150,50,.9)';
      for (let i = 0; i < 3; i++) { const a = now * 5 + i * 2.1 + e.id; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.8, y - r * 0.7 + Math.sin(a * 1.3) * r * 0.25, c * 0.06, 0, TAU); ctx.fill(); }
    }
    if (e.stunUntil > now) { ctx.fillStyle = '#f5dc6a'; ctx.font = (c * 0.3) + 'px ' + GLYPH_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('定', x + r * 0.9, y - r * 0.95); }
    // 血条
    if (!e.boss && e.hp < e.maxHp) {
      const w = Math.max(c * 0.5, r * 2), h = Math.max(3, c * 0.07), bx = x - w / 2, by = y - r - h - c * 0.1;
      ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(bx - 1, by - 1, w + 2, h + 2);
      ctx.fillStyle = e.hp / e.maxHp > 0.5 ? '#7fc96b' : e.hp / e.maxHp > 0.25 ? '#e3b341' : '#e5533a';
      ctx.fillRect(bx, by, w * Math.max(0, e.hp / e.maxHp), h);
    }
  }

  function drawFx(f) {
    const c = cell, k = f.ttl / f.max;
    ctx.globalAlpha = Math.max(0, Math.min(1, k));
    switch (f.k) {
      case 'swing':
        ctx.strokeStyle = f.c; ctx.lineWidth = c * 0.12; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(f.x * c, f.y * c); ctx.lineTo(f.tx * c, f.ty * c); ctx.stroke();
        ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(f.tx * c, f.ty * c, c * 0.16 * (1.4 - k), 0, TAU); ctx.fill();
        break;
      case 'sweep': {
        const a0 = (1 - k) * TAU * 0.9;
        ctx.strokeStyle = f.c; ctx.lineWidth = c * 0.16;
        ctx.beginPath(); ctx.arc(f.x * c, f.y * c, f.r * c * 0.85, a0, a0 + 2.2); ctx.stroke();
        ctx.fillStyle = f.c; ctx.globalAlpha *= 0.15; ctx.beginPath(); ctx.arc(f.x * c, f.y * c, f.r * c, 0, TAU); ctx.fill();
        break;
      }
      case 'gust':
        ctx.fillStyle = f.c; ctx.globalAlpha *= 0.22; ctx.beginPath(); ctx.arc(f.tx * c, f.ty * c, f.r * c, 0, TAU); ctx.fill();
        ctx.globalAlpha = k; ctx.strokeStyle = '#d7f5ea'; ctx.lineWidth = Math.max(1.5, c * 0.04);
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(f.tx * c, f.ty * c, f.r * c * (0.35 + i * 0.25), (1 - k) * 5 + i, (1 - k) * 5 + i + 1.8); ctx.stroke(); }
        break;
      case 'talisman':
        ctx.strokeStyle = f.c; ctx.lineWidth = Math.max(1.5, c * 0.04); ctx.setLineDash([c * 0.1, c * 0.1]);
        ctx.beginPath(); ctx.moveTo(f.x * c, f.y * c); ctx.lineTo(f.tx * c, f.ty * c); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#f0dc82'; ctx.fillRect(f.tx * c - c * 0.13, f.ty * c - c * 0.62 - (1 - k) * c * 0.1, c * 0.26, c * 0.38);
        ctx.fillStyle = '#b3261a'; ctx.font = (c * 0.26) + 'px ' + GLYPH_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('定', f.tx * c, f.ty * c - c * 0.42 - (1 - k) * c * 0.1);
        break;
      case 'beam':
        ctx.globalAlpha = 0.85; ctx.strokeStyle = f.c; ctx.lineCap = 'round'; ctx.lineWidth = c * 0.05 * (1 + f.w);
        ctx.beginPath(); ctx.moveTo(f.x * c, f.y * c); ctx.lineTo(f.tx * c, f.ty * c); ctx.stroke();
        ctx.strokeStyle = '#f4fbff'; ctx.lineWidth = c * 0.025 * (1 + f.w * 0.5);
        ctx.beginPath(); ctx.moveTo(f.x * c, f.y * c); ctx.lineTo(f.tx * c, f.ty * c); ctx.stroke();
        break;
      case 'chain': {
        const n = f.pts.length - 1, pos = (1 - k) * n, i = Math.min(n - 1, Math.floor(pos)), u = pos - i;
        ctx.strokeStyle = 'rgba(230,235,245,.6)'; ctx.lineWidth = Math.max(1, c * 0.03);
        ctx.beginPath(); f.pts.forEach(function (p, j) { if (j > i + 1) return; if (j) ctx.lineTo(p.x * c, p.y * c); else ctx.moveTo(p.x * c, p.y * c); }); ctx.stroke();
        const a = f.pts[i], b = f.pts[i + 1];
        ctx.globalAlpha = 1; ring((a.x + (b.x - a.x) * u) * c, (a.y + (b.y - a.y) * u) * c, c * 0.17, '#f1f3f7', Math.max(2, c * 0.07));
        break;
      }
      case 'boom':
        ctx.fillStyle = f.c; ctx.globalAlpha = k * 0.45; ctx.beginPath(); ctx.arc(f.x * c, f.y * c, f.r * c * (1.05 - k * 0.5), 0, TAU); ctx.fill();
        ctx.globalAlpha = k; ring(f.x * c, f.y * c, f.r * c * (1.05 - k * 0.5), '#ffd98a', Math.max(1.5, c * 0.05));
        break;
      case 'thunder':
        ctx.fillStyle = f.c; ctx.globalAlpha = k * 0.4; ctx.beginPath(); ctx.arc(f.x * c, f.y * c, f.r * c, 0, TAU); ctx.fill();
        ctx.globalAlpha = k; ring(f.x * c, f.y * c, f.r * c * (1.1 - k * 0.3), '#fff0b8', Math.max(2, c * 0.07));
        ctx.fillStyle = '#fff6d0'; ctx.font = (c * 0.9) + 'px ' + GLYPH_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('镇', f.x * c, f.y * c - (k) * c * 0.5);
        break;
      case 'suck': {
        const x = f.tx + (f.x - f.tx) * k, y = f.ty + (f.y - f.ty) * k;
        ctx.fillStyle = f.c; ctx.beginPath(); ctx.arc(x * c, y * c, c * 0.22 * k + 2, 0, TAU); ctx.fill();
        break;
      }
      case 'ring':
        ring(f.x * c, f.y * c, f.r * c * (1 - k * 0.7), f.c, Math.max(2, c * 0.07));
        break;
      case 'screen':
        ctx.globalAlpha = k * 0.3; ctx.fillStyle = f.c; ctx.fillRect(0, 0, G.W * c, G.H * c);
        break;
    }
    ctx.globalAlpha = 1;
  }

  function drawShot(s) {
    const c = cell, x = s.x * c, y = s.y * c;
    if (s.k === 'fire') {
      ctx.fillStyle = 'rgba(232,116,44,.45)'; ctx.beginPath(); ctx.arc(x, y, c * 0.2, 0, TAU); ctx.fill();
      ctx.fillStyle = '#f7c85a'; ctx.beginPath(); ctx.arc(x, y, c * 0.11, 0, TAU); ctx.fill();
    } else if (s.k === 'snipe') {
      const a = Math.atan2(s.ty - s.y, s.tx - s.x);
      ctx.strokeStyle = '#d3a6ef'; ctx.lineWidth = c * 0.1; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * c * 0.4, y - Math.sin(a) * c * 0.4); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, c * 0.07, 0, TAU); ctx.fill();
    } else {
      ctx.fillStyle = '#e8c15c'; ctx.beginPath(); ctx.moveTo(x, y - c * 0.24); ctx.lineTo(x + c * 0.16, y + c * 0.16); ctx.lineTo(x - c * 0.16, y + c * 0.16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7a5a1c'; ctx.fillRect(x - c * 0.18, y + c * 0.12, c * 0.36, c * 0.06);
    }
  }

  function render(now) {
    if (!G || !terrain) return;
    const c = cell, gt = G.time;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, G.W * c, G.H * c);
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * c * 0.25, (Math.random() - 0.5) * shake * c * 0.25);
    ctx.drawImage(terrain, 0, 0, G.W * c, G.H * c);

    // 可安放位置提示
    if (shopSel) {
      ctx.fillStyle = 'rgba(255,240,200,.28)';
      for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) if (G.canBuild(x, y)) { ctx.beginPath(); ctx.arc((x + 0.5) * c, (y + 0.5) * c, c * 0.07, 0, TAU); ctx.fill(); }
    }
    // 选中 / 悬停范围
    if (towerSel) { rangeCircle(towerSel.x * c, towerSel.y * c, G.tRange(towerSel) * c, true); }
    const hv = pending || hover;
    if (shopSel && hv) {
      const ok = G.canBuild(hv.x, hv.y);
      ctx.fillStyle = ok ? 'rgba(240,220,150,.25)' : 'rgba(207,74,48,.35)';
      ctx.fillRect(hv.x * c, hv.y * c, c, c);
      rangeCircle((hv.x + 0.5) * c, (hv.y + 0.5) * c, shopSel.range * c, ok && G.gold >= shopSel.cost);
      if (ok) { ctx.globalAlpha = 0.7; piece((hv.x + 0.5) * c, (hv.y + 0.5) * c, c * 0.4, '#f7edd8', '#d5c5a1', shopSel.color, shopSel.glyph, '#2b1d14'); ctx.globalAlpha = 1; }
    } else if (!shopSel && hover && G.grid[hover.x + ',' + hover.y] && G.grid[hover.x + ',' + hover.y] !== towerSel) {
      ring((hover.x + 0.5) * c, (hover.y + 0.5) * c, c * 0.47, 'rgba(255,240,200,.7)', 1.5);
    }

    G.fx.forEach(function (f) { if (f.k === 'gust' || f.k === 'sweep' || f.k === 'ring') drawFx(f); });
    G.towers.forEach(function (t) { drawTower(t, gt); });
    if (towerSel) ring(towerSel.x * c, towerSel.y * c, c * 0.47, '#ffe9b8', 2);

    // 唐僧
    const end = G.map.pts[G.map.pts.length - 1];
    piece(end.x * c, end.y * c, c * 0.42, monkFlash > 0 ? '#ffb3a1' : '#f2d98a', monkFlash > 0 ? '#e0604a' : '#c99a3a', '#8c2f1e', '僧', '#4a1c10', 1 + monkFlash * 0.3);

    const es = G.enemies.slice().sort(function (a, b) { return a.y - b.y; });
    es.forEach(function (e) { drawEnemy(e, gt); });
    G.shots.forEach(drawShot);
    G.fx.forEach(function (f) { if (f.k !== 'gust' && f.k !== 'sweep' && f.k !== 'ring') drawFx(f); });

    // 飘字
    floats.forEach(function (f) {
      const k = f.ttl / f.max;
      ctx.globalAlpha = Math.min(1, k * 2);
      ctx.font = (f.big ? 'bold ' : '') + (c * (f.size || 0.3)) + 'px ' + (f.glyph ? GLYPH_FONT : UI_FONT);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,14,10,.85)';
      const y = f.y * c - (1 - k) * c * 0.7;
      ctx.strokeText(f.text, f.x * c, y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x * c, y);
    });
    ctx.globalAlpha = 1;

    // 妖王血条
    const boss = G.enemies.find(function (e) { return e.boss; });
    if (boss) {
      const w = Math.min(G.W * c * 0.7, 520), h = Math.max(10, c * 0.22), x = (G.W * c - w) / 2, y = c * 0.16;
      ctx.fillStyle = 'rgba(20,14,10,.85)'; ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
      ctx.fillStyle = '#5f100b'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#d4402b'; ctx.fillRect(x, y, w * Math.max(0, boss.hp / boss.maxHp), h);
      if (boss.shield > 0) { ctx.fillStyle = 'rgba(235,240,255,.85)'; ctx.fillRect(x, y + h - 3, w * Math.min(1, boss.shield / (boss.shieldMax || 1)), 3); }
      ctx.strokeStyle = '#dba843'; ctx.lineWidth = 1.5; ctx.strokeRect(x - 2.5, y - 2.5, w + 5, h + 5);
      ctx.font = 'bold ' + Math.max(11, h * 0.9) + 'px ' + UI_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,14,10,.9)'; ctx.fillStyle = '#ffe9b8';
      const label = boss.name + ' · ' + D.ABILITIES[boss.ability].name;
      ctx.strokeText(label, G.W * c / 2, y + h / 2 + 1); ctx.fillText(label, G.W * c / 2, y + h / 2 + 1);
    }
    if (paused && !bookOpen && !endOpen) {
      ctx.fillStyle = 'rgba(12,9,7,.55)'; ctx.fillRect(0, 0, G.W * c, G.H * c);
      ctx.fillStyle = '#efe6d2'; ctx.font = (c * 1.1) + 'px ' + GLYPH_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('暂 停', G.W * c / 2, G.H * c / 2);
    }
    void now;
  }

  /* ---------- 事件 → 飘字 / 音效 ---------- */
  function drain() {
    const evs = G.events;
    for (let i = 0; i < evs.length; i++) {
      const e = evs[i];
      switch (e.t) {
        case 'kill':
          floats.push({ x: e.x, y: e.y - 0.3, text: '+' + e.gold, color: '#f2cc6b', ttl: 0.9, max: 0.9, size: e.boss ? 0.5 : 0.3, big: true });
          snd('kill'); if (e.boss) { shake = 0.5; toast('妖王伏诛'); }
          break;
        case 'shoot': snd('shoot'); break;
        case 'build': snd('build'); break;
        case 'upgrade': snd('upgrade'); floats.push({ x: e.x, y: e.y - 0.5, text: '升', color: '#ffe9b8', ttl: 0.8, max: 0.8, size: 0.4, glyph: true }); break;
        case 'sell': snd('sell'); break;
        case 'leak': {
          const end = G.map.pts[G.map.pts.length - 1];
          floats.push({ x: end.x, y: end.y - 0.5, text: '−' + e.n, color: '#ff8f78', ttl: 1.1, max: 1.1, size: 0.42, big: true });
          monkFlash = 0.4; shake = Math.max(shake, e.boss ? 0.8 : 0.3); snd('leak');
          const s = document.querySelector('.stat.lives'); s.classList.remove('hit'); void s.offsetWidth; s.classList.add('hit');
          break;
        }
        case 'wave': snd(e.boss ? 'boss' : 'wave'); toast(e.boss ? '最后一波 · 妖王压阵' : '第' + D.cnNum(e.n) + '波 来袭'); break;
        case 'boss': toast(e.name + ' 现身', true, 2600); break;
        case 'ability': floats.push({ x: e.x, y: e.y - 0.8, text: e.name, color: '#ffd9a0', ttl: 1.3, max: 1.3, size: 0.34, glyph: true }); break;
        case 'split': floats.push({ x: e.x, y: e.y - 0.8, text: '分身化形', color: '#ffd9a0', ttl: 1.3, max: 1.3, size: 0.36, glyph: true }); break;
        case 'cleared': floats.push({ x: G.W / 2, y: G.H / 2, text: '清场赏金 +' + e.gold, color: '#f2cc6b', ttl: 1.4, max: 1.4, size: 0.42, big: true }); break;
        case 'bonus': floats.push({ x: G.W / 2, y: G.H / 2 - 0.6, text: '提前召唤 +' + e.gold, color: '#f2cc6b', ttl: 1.4, max: 1.4, size: 0.38, big: true }); break;
        case 'skill': snd('skill'); break;
        case 'won': onWin(); break;
        case 'lost': onLose(); break;
      }
    }
    evs.length = 0;
  }

  /* ---------- 界面同步 ---------- */
  const cache = {};
  function setText(id, v) { if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; } }
  function pc(glyph, color, cls) { return '<span class="pc ' + (cls || '') + '" style="--pc:' + color + '">' + glyph + '</span>'; }
  function fmt(n, d) { return (Math.round(n * Math.pow(10, d)) / Math.pow(10, d)).toString(); }

  function buildShop() {
    $('shop').innerHTML = D.TOWERS.map(function (t, i) {
      return '<button class="card" type="button" data-tower="' + t.id + '" title="' + t.name + '（' + t.owner + '）：' + t.desc + '">' +
        '<span class="key">' + (i + 1) + '</span>' + pc(t.glyph, t.color) +
        '<span class="nm">' + t.name + '</span><span class="cost">' + t.cost + '</span></button>';
    }).join('');
  }

  function previewHtml() {
    if (!G) return '';
    const idx = G.state === 'wave' && G.spawnQ.length ? G.waveIdx : G.waveIdx + 1;
    const lastIdx = G.waves.length - 1;
    const w = G.waves[Math.min(idx, lastIdx)];
    const label = idx > lastIdx ? '最后一波进行中' : idx === G.waveIdx ? '本波' : idx === lastIdx ? '最后一波' : '下一波';
    let h = '<span>' + label + '</span>';
    Object.keys(w.counts).forEach(function (k) {
      const boss = k === 'boss', def = D.ENEMIES[k];
      h += '<span class="chip" title="' + (boss ? G.info.boss : def.name + (def.note ? '：' + def.note : '')) + '">' +
        pc(boss ? G.info.glyph : def.glyph, def.color, boss ? 'bossPc' : 'foe') + '×' + w.counts[k] + '</span>';
    });
    return h;
  }

  function detailHtml() {
    if (towerSel) {
      const t = towerSel, U = D.UPGRADE, cd = G.upCost(t, 'dmg'), cr = G.upCost(t, 'rate');
      const dots = function (n) { return '●'.repeat(n) + '○'.repeat(U.max - n); };
      return '<span class="nm">' + t.def.name + '</span>' +
        '<span class="nums"><em>伤害</em>' + fmt(G.tDmg(t), 1) + ' <span class="lv d">' + dots(t.dmgLv) + '</span></span>' +
        '<span class="nums"><em>间隔</em>' + fmt(G.tCd(t), 2) + '秒 <span class="lv r">' + dots(t.rateLv) + '</span></span>' +
        '<span class="nums opt"><em>射程</em>' + fmt(G.tRange(t), 1) + '</span>' +
        '<span class="nums opt"><em>击杀</em>' + t.kills + '</span>' +
        '<span class="acts">' +
        '<button class="btn up-dmg" type="button" data-act="dmg"' + (G.gold < cd ? ' disabled' : '') + ' title="伤害 +40%（U）">' + (isFinite(cd) ? '<span class="opt">升</span>伤害 ' + cd + '金' : '伤害已满') + '</button>' +
        '<button class="btn up-rate" type="button" data-act="rate"' + (G.gold < cr ? ' disabled' : '') + ' title="攻击间隔 −13%（I）">' + (isFinite(cr) ? '<span class="opt">升</span>射速 ' + cr + '金' : '射速已满') + '</button>' +
        '<button class="btn" type="button" data-act="mode" title="切换优先攻击的目标"><span class="opt">目标 </span>' + MODES[t.mode] + '</button>' +
        '<button class="btn" type="button" data-act="sell" title="按投入的七成回收">卖<span class="opt">出</span> +' + G.sellValue(t) + '<span class="opt">金</span></button>' +
        '</span>';
    }
    if (shopSel) {
      const t = shopSel;
      return '<span class="nm">' + t.name + '</span><span class="opt">' + t.owner + '</span>' +
        '<span class="nums"><em>伤害</em>' + t.dmg + '</span><span class="nums"><em>间隔</em>' + t.cd + '秒</span>' +
        '<span class="nums"><em>射程</em>' + t.range + '</span><span class="desc">' + t.desc + '</span>' +
        '<span class="acts opt"><button class="btn" type="button" data-act="cancel">取消（Esc）</button></span>';
    }
    if (G && G.state === 'prep') return '<span class="desc">先选一件法宝，点路旁空地安放；布置好后按“放妖出洞”。点已安放的法宝可升级伤害或射速。</span>';
    return '<span class="desc">选法宝后点空地安放；点已安放的法宝可升级、改目标或卖出。</span>';
  }

  function syncAll(force) {
    if (!G) return;
    setText('vLives', String(G.lives));
    setText('vGold', String(Math.floor(G.gold)));
    setText('vWave', Math.max(0, G.waveIdx + 1) + '/' + G.waves.length);
    const w = G.waveIdx >= 0 ? G.waves[G.waveIdx] : null;
    const prog = w ? Math.min(1, G.waveKilled / w.total) : 0;
    const pv = Math.round(prog * 100) + '%';
    if (cache.bar !== pv) { cache.bar = pv; $('waveBar').style.width = pv; }

    // 波次按钮
    let label, dis = false;
    if (G.state === 'prep') label = '放妖出洞 · 第一波';
    else if (G.waveIdx >= G.waves.length - 1) { label = '决战 ' + G.info.boss; dis = true; }
    else if (G.state === 'between') label = '提前召唤 +' + G.earlyBonus() + '金（' + Math.ceil(G.countdown) + '秒）';
    else if (G.spawnQ.length === 0) label = '提前召唤 +' + G.earlyBonus() + '金';
    else { label = '第' + D.cnNum(G.waveIdx + 1) + '波 出洞中'; dis = true; }
    if (G.over()) dis = true;
    const bw = $('btnWave');
    if (cache.wl !== label) { cache.wl = label; bw.textContent = label; }
    if (cache.wd !== dis) { cache.wd = dis; bw.disabled = dis; }
    const pk = G.level + ':' + G.waveIdx + ':' + (G.spawnQ.length ? 1 : 0) + ':' + G.state;
    if (force || cache.pk !== pk) { cache.pk = pk; $('wavePreview').innerHTML = previewHtml(); }

    // 神通
    ['ding', 'hao'].forEach(function (id) {
      const sk = G.skills[id], b = $(id === 'ding' ? 'skDing' : 'skHao'), off = sk.cd > 0 || G.state === 'prep' || G.over();
      if (b.disabled !== off) b.disabled = off;
      const wv = sk.cd > 0 ? Math.round((1 - sk.cd / sk.max) * 100) + '%' : '0%';
      if (cache['sk' + id] !== wv) { cache['sk' + id] = wv; b.querySelector('i').style.width = wv; }
    });

    // 法宝架
    const gk = D.TOWERS.map(function (t) { return G.gold >= t.cost ? 1 : 0; }).join('') + (shopSel ? shopSel.id : '');
    if (force || cache.gk !== gk) {
      cache.gk = gk;
      document.querySelectorAll('#shop .card').forEach(function (el, i) {
        const t = D.TOWERS[i];
        el.classList.toggle('poor', G.gold < t.cost); el.classList.toggle('sel', shopSel === t);
        el.setAttribute('aria-pressed', shopSel === t ? 'true' : 'false');
      });
    }
    // 详情条
    let dk;
    if (towerSel) dk = 't' + towerSel.id + ':' + towerSel.dmgLv + ':' + towerSel.rateLv + ':' + towerSel.mode + ':' + towerSel.kills + ':' + (G.gold >= G.upCost(towerSel, 'dmg')) + (G.gold >= G.upCost(towerSel, 'rate'));
    else if (shopSel) dk = 's' + shopSel.id;
    else dk = 'n' + (G.state === 'prep');
    if (force || cache.dk !== dk) { cache.dk = dk; $('detail').innerHTML = detailHtml(); }

    const sp = speed + '×'; if (cache.sp !== sp) { cache.sp = sp; $('btnSpeed').textContent = sp; $('btnSpeed').classList.toggle('on', speed > 1); }
    const pl = paused ? '继续' : '暂停'; if (cache.pl !== pl) { cache.pl = pl; $('btnPause').textContent = pl; $('btnPause').classList.toggle('on', paused); }
    const sl = '音效 ' + (store.sound ? '开' : '关'); if (cache.sl !== sl) { cache.sl = sl; $('btnSound').textContent = sl; }
  }

  /* ---------- 难簿（选关） ---------- */
  function unlockedMax() { return store.all ? 81 : Math.min(81, store.unlocked); }
  function renderBook() {
    const max = unlockedMax();
    $('grid').innerHTML = D.LEVELS.map(function (lv) {
      const st = store.stars[lv.no] || 0, locked = lv.no > max;
      const cls = ['cell', st ? 'done' : '', lv.no % 9 === 0 ? 'nine' : '', locked ? 'locked' : '', lv.no === bookSel ? 'sel' : '', lv.no === store.unlocked && !st ? 'cur' : ''].join(' ');
      return '<button type="button" role="option" class="' + cls + '" data-lv="' + lv.no + '"' + (locked ? ' disabled' : '') +
        ' aria-selected="' + (lv.no === bookSel) + '" title="第' + D.cnNum(lv.no) + '难 ' + lv.name + (locked ? '（未解锁）' : '') + '">' +
        lv.no + '<span class="st">' + '★'.repeat(st) + '</span></button>';
    }).join('');
    const lv = D.LEVELS[bookSel - 1], th = D.THEMES[lv.theme], ab = D.ABILITIES[lv.ability];
    const foes = Object.keys(D.ENEMIES).filter(function (k) { return k !== 'boss' && D.ENEMIES[k].from <= lv.no; });
    const st = store.stars[lv.no] || 0;
    $('lvDetail').innerHTML =
      '<div class="no">第' + D.cnNum(lv.no) + '难' + (lv.no % 9 === 0 ? ' · 逢九大难，妖王更强、多一波' : '') + (st ? ' · 已渡 ' + '★'.repeat(st) : '') + '</div>' +
      '<div class="lvHead"><h3>' + lv.name + '</h3>' + '<button class="btn primary" type="button" id="btnGo">' + (G && G.level === lv.no && G.state !== 'prep' && !G.over() ? '重新开战' : '开战') + '</button>' + '</div>' +
      '<p class="story">' + lv.story + '</p>' +
      '<div class="bossRow">' + pc(lv.glyph, '#dba843', 'bossPc') + '<div><div class="bn">妖王 · ' + lv.boss + '</div><div class="ab">' + ab.name + '：' + ab.desc + '</div></div></div>' +
      '<div class="meta"><span>地貌 <b>' + th.name + '</b></span><span>波次 <b>' + SIM.waveCount(lv.no) + '</b></span><span>起始金币 <b>' + SIM.startGold(lv.no) + '</b></span><span>生命 <b>' + SIM.TUNE.lives + '</b></span><span>妖王闯关扣 <b>' + D.ENEMIES.boss.lives + '</b> 点</span></div>' +
      '<div class="foes" aria-label="出没妖怪">' + foes.map(function (k) { const d = D.ENEMIES[k]; return '<span title="' + d.name + (d.note ? '：' + d.note : '') + '">' + pc(d.glyph, d.color, 'foe') + '</span>'; }).join('') + '</div>';
    const done = Object.keys(store.stars).length;
    $('bookProgress').textContent = '已渡 ' + done + ' / 81 难' + (done ? '，共 ' + Object.keys(store.stars).reduce(function (s, k) { return s + store.stars[k]; }, 0) + ' 星' : '') + '。进度只保存在这台设备的浏览器里。';
    $('chkAll').checked = !!store.all;
    $('btnBookClose').hidden = !(G && !G.over() && G.state !== 'prep');
  }
  function openBook(sel) {
    bookOpen = true; if (sel) bookSel = sel;
    $('book').hidden = false; renderBook();
  }
  function closeBook() { bookOpen = false; $('book').hidden = true; }

  /* ---------- 胜负 ---------- */
  function endScreen(win) {
    endOpen = true;
    const sheet = document.querySelector('.endSheet'), final = win && G.level === 81;
    sheet.classList.toggle('win', win); sheet.classList.toggle('lose', !win);
    $('endKicker').textContent = '第' + D.cnNum(G.level) + '难 · ' + G.info.name;
    $('endTitle').textContent = win ? (final ? '功德圆满' : '此难已渡') : '取经受阻';
    const st = win ? G.stars() : 0;
    $('endStars').innerHTML = win ? '★'.repeat(st) + '<span class="off">' + '★'.repeat(3 - st) + '</span>' : '';
    $('endStars').hidden = !win;
    $('endText').textContent = win
      ? (final ? '九九归真，八十一难尽数渡过。师徒四人取得真经，径回东土，五圣成真。' : G.info.boss + '已被降伏，师徒继续西行。')
      : '唐僧被妖怪掳去，倒在第' + D.cnNum(Math.max(1, G.waveIdx + 1)) + '波。重整法宝，再来一回。';
    const m = Math.floor(G.time / 60), s = Math.floor(G.time % 60);
    $('endStats').innerHTML = '<dt>剩余生命</dt><dd>' + G.lives + '/' + G.maxLives + '</dd><dt>降妖</dt><dd>' + G.stats.kills + '</dd><dt>用时</dt><dd>' + m + ':' + (s < 10 ? '0' : '') + s + '</dd>';
    $('btnNext').hidden = !win || final;
    $('btnRestart').textContent = win ? '再战此难' : '重新开始';
    $('btnRestart').className = 'btn' + (win && !final ? '' : ' primary');
    $('end').hidden = false;
    (win && !final ? $('btnNext') : $('btnRestart')).focus();
  }
  function onWin() {
    const st = G.stars();
    if (!(store.stars[G.level] >= st)) store.stars[G.level] = st;
    if (G.level >= store.unlocked) store.unlocked = Math.min(81, G.level + 1);
    save(); snd('win'); endScreen(true);
  }
  function onLose() { snd('lose'); endScreen(false); }
  function closeEnd() { endOpen = false; $('end').hidden = true; }

  /* ---------- 操作 ---------- */
  function selectShop(t) {
    shopSel = shopSel === t ? null : t; towerSel = null; pending = null;
    syncAll();
  }
  function cellAt(ev) {
    const r = cv.getBoundingClientRect();
    const x = Math.floor((ev.clientX - r.left) / r.width * G.W), y = Math.floor((ev.clientY - r.top) / r.height * G.H);
    return x >= 0 && y >= 0 && x < G.W && y < G.H ? { x: x, y: y } : null;
  }
  function tap(p, touch) {
    if (!p || G.over()) return;
    const t = G.grid[p.x + ',' + p.y];
    if (t) { towerSel = towerSel === t ? null : t; shopSel = null; pending = null; syncAll(); return; }
    if (!shopSel) { towerSel = null; syncAll(); return; }
    if (!G.canBuild(p.x, p.y)) { toast('此处不可安放', true, 1000); snd('deny'); pending = null; return; }
    if (G.gold < shopSel.cost) { toast('金币不足，还差 ' + (shopSel.cost - Math.floor(G.gold)), true, 1200); snd('deny'); return; }
    if (touch && !(pending && pending.x === p.x && pending.y === p.y)) { pending = p; toast('再点一次确认安放', false, 1200); return; }
    G.build(shopSel.id, p.x, p.y); pending = null;
    if (G.gold < shopSel.cost) shopSel = null;
    syncAll();
  }
  cv.addEventListener('pointermove', function (ev) { if (ev.pointerType !== 'touch') hover = cellAt(ev); });
  cv.addEventListener('pointerleave', function () { hover = null; });
  cv.addEventListener('pointerdown', function (ev) {
    if (ev.button === 2) return;
    ev.preventDefault(); audio();
    tap(cellAt(ev), ev.pointerType === 'touch');
  });
  cv.addEventListener('contextmenu', function (ev) { ev.preventDefault(); shopSel = null; towerSel = null; pending = null; syncAll(); });

  $('shop').addEventListener('click', function (ev) {
    const b = ev.target.closest('[data-tower]'); if (!b) return;
    audio(); selectShop(D.TOWERS.find(function (t) { return t.id === b.dataset.tower; }));
  });
  function act(a) {
    if (a === 'cancel') { shopSel = null; pending = null; }
    else if (towerSel) {
      if (a === 'dmg' || a === 'rate') { if (!G.upgrade(towerSel, a)) { snd('deny'); if (isFinite(G.upCost(towerSel, a))) toast('金币不足', true, 900); } }
      else if (a === 'mode') { towerSel.mode = MODE_ORDER[(MODE_ORDER.indexOf(towerSel.mode) + 1) % MODE_ORDER.length]; }
      else if (a === 'sell') { G.sell(towerSel); towerSel = null; }
    }
    syncAll();
  }
  $('detail').addEventListener('click', function (ev) { const b = ev.target.closest('[data-act]'); if (b) { audio(); act(b.dataset.act); } });
  $('btnWave').addEventListener('click', function () { audio(); if (paused) paused = false; G.callNext(); syncAll(); });
  document.querySelectorAll('.btn.skill').forEach(function (b) {
    b.addEventListener('click', function () { audio(); G.useSkill(b.dataset.skill); syncAll(); });
  });
  $('btnSpeed').addEventListener('click', function () { speed = speed === 1 ? 2 : speed === 2 ? 3 : 1; syncAll(); });
  $('btnPause').addEventListener('click', function () { paused = !paused; syncAll(); });
  $('btnSound').addEventListener('click', function () { store.sound = !store.sound; save(); if (store.sound) { audio(); snd('build'); } syncAll(); });
  $('btnBook').addEventListener('click', function () { openBook(G.level); });
  $('btnBookClose').addEventListener('click', closeBook);
  $('grid').addEventListener('click', function (ev) {
    const b = ev.target.closest('[data-lv]'); if (!b || b.disabled) return;
    bookSel = +b.dataset.lv; renderBook();
    const again = $('grid').querySelector('[data-lv="' + bookSel + '"]'); if (again) again.focus();
  });
  $('lvDetail').addEventListener('click', function (ev) {
    if (!ev.target.closest('#btnGo')) return;
    audio(); closeEnd(); closeBook(); startLevel(bookSel);
    toast('第' + D.cnNum(bookSel) + '难 · ' + G.info.name, false, 2200);
  });
  $('chkAll').addEventListener('change', function () { store.all = this.checked; save(); if (bookSel > unlockedMax()) bookSel = unlockedMax(); renderBook(); });
  $('btnRestart').addEventListener('click', function () { audio(); closeEnd(); startLevel(G.level); });
  $('btnNext').addEventListener('click', function () { audio(); closeEnd(); startLevel(Math.min(81, G.level + 1)); toast('第' + D.cnNum(G.level) + '难 · ' + G.info.name, false, 2200); });
  $('btnEndBook').addEventListener('click', function () { closeEnd(); openBook(Math.min(unlockedMax(), G.state === 'won' ? G.level + 1 : G.level)); });

  window.addEventListener('keydown', function (ev) {
    if (ev.target && /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
    if (bookOpen || endOpen) { if (ev.key === 'Escape' && bookOpen && !$('btnBookClose').hidden) closeBook(); return; }
    const k = ev.key;
    if (k >= '1' && k <= '9') { const t = D.TOWERS[+k - 1]; if (t) selectShop(t); }
    else if (k === 'Escape') { shopSel = null; towerSel = null; pending = null; syncAll(); }
    else if (k === ' ') { ev.preventDefault(); paused = !paused; syncAll(); }
    else if (k === 'Enter' || k === 'n' || k === 'N') { if (document.activeElement && document.activeElement.tagName === 'BUTTON' && k === 'Enter') return; G.callNext(); syncAll(); }
    else if (k === 'q' || k === 'Q') G.useSkill('ding');
    else if (k === 'w' || k === 'W') G.useSkill('hao');
    else if (k === 'u' || k === 'U') act('dmg');
    else if (k === 'i' || k === 'I') act('rate');
    else if (k === 'f' || k === 'F') { speed = speed === 1 ? 2 : speed === 2 ? 3 : 1; syncAll(); }
  });

  let rzT = 0;
  window.addEventListener('resize', function () {
    clearTimeout(rzT);
    rzT = setTimeout(function () {
      if (!G) return;
      // 尚未开打且未布置时，转屏会换成对应朝向的地图
      if (G.state === 'prep' && G.towers.length === 0 && wantPortrait() !== G.portrait) startLevel(G.level); else fit();
    }, 120);
  });

  if (window.ResizeObserver) {
    let last = '';
    new ResizeObserver(function () {
      const b = stageBox(), k = Math.round(b.w) + 'x' + Math.round(b.h);
      if (k !== last && G) { last = k; fit(); }
    }).observe(stage);
  }

  /* ---------- 主循环 ---------- */
  const STEP = 1 / 60;
  function frame(ts) {
    const dt = Math.min(0.1, (ts - lastT) / 1000 || 0); lastT = ts;
    if (G) {
      if (!paused && !bookOpen && !endOpen) {
        acc += dt * speed;
        let n = 0;
        while (acc >= STEP && n < 12) { G.step(STEP); acc -= STEP; n++; if (G.over()) break; }
        if (n >= 12) acc = 0;
        drain();
      }
      for (let i = floats.length - 1; i >= 0; i--) { floats[i].ttl -= dt; if (floats[i].ttl <= 0) floats.splice(i, 1); }
      if (shake > 0) shake = Math.max(0, shake - dt * 2);
      if (monkFlash > 0) monkFlash = Math.max(0, monkFlash - dt);
      if (towerSel && G.towers.indexOf(towerSel) < 0) towerSel = null;
      syncAll();
      render(ts / 1000);
    }
    requestAnimationFrame(frame);
  }

  /* ---------- 启动 ---------- */
  function boot(hot) {
    load();
    if (hot && hot.store) store = Object.assign(store, hot.store);
    buildShop();
    const lv = Math.max(1, Math.min(81, (hot && hot.level) || store.unlocked || 1));
    bookSel = Math.min(lv, unlockedMax());
    startLevel(bookSel);
    openBook(bookSel);
    requestAnimationFrame(frame);
    if (document.fonts && document.fonts.load) {
      const glyphs = D.TOWERS.map(function (t) { return t.glyph; }).join('') + Object.keys(D.ENEMIES).map(function (k) { return D.ENEMIES[k].glyph; }).join('') +
        D.LEVELS.map(function (l) { return l.glyph; }).join('') + '僧妖洞定镇升暂停失灵分身化形';
      document.fonts.load('24px "Ma Shan Zheng"', glyphs).then(function () { if (G) buildTerrain(); }).catch(function () {});
    }
    const h = window.claude && window.claude.hot;
    if (h && h.snapshot) h.snapshot(function () { return { store: store, level: G ? G.level : 1 }; });
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});

  // 供自动化检查使用
  window.__td = { game: function () { return G; }, start: startLevel, closeBook: closeBook, state: function () { return { bookOpen: bookOpen, endOpen: endOpen, paused: paused, speed: speed }; } };
})();
