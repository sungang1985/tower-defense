/* 西游八十一难塔防 · 画面与操作 */
(function () {
  'use strict';
  const D = window.TD_DATA, SIM = window.TD_SIM, A = window.TD_ART, SC = window.TD_SCENE;
  const $ = function (id) { return document.getElementById(id); };
  const TAU = Math.PI * 2;
  if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };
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
  let cell = 48, dpr = 1, terrain = null, gateG = null, caveBusy = false;
  const floats = [], parts = [], ghosts = [];
  let ambient = null, banner = null, endTimer = 0;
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
    floats.length = 0; parts.length = 0; ghosts.length = 0; banner = null; clearTimeout(endTimer); paused = false; acc = 0; shake = 0;
    ambient = new SC.Ambient(G.info.theme, G.W, G.H);
    $('lvNo').textContent = '第' + D.cnNum(n) + '难';
    $('lvName').textContent = G.info.name;
    document.title = '西游八十一难塔防';
    fit(); syncAll(true);
  }

  /* ---------- 尺寸与地貌底图 ---------- */
  let lastRes = 0;
  function fit() {
    if (!G) return;
    const box = stageBox();
    cell = Math.max(14, Math.min(84, Math.floor(Math.min(box.w / G.W, box.h / G.H))));
    dpr = Math.min(2.5, window.devicePixelRatio || 1);
    cv.style.width = G.W * cell + 'px'; cv.style.height = G.H * cell + 'px';
    cv.width = Math.round(G.W * cell * dpr); cv.height = Math.round(G.H * cell * dpr);
    const res = cell * dpr;
    if (res !== lastRes) { lastRes = res; A.clearCache(); }
    terrain = SC.buildTerrain(G, cell, dpr);
    gateG = SC.gateGeom(G.map);
    gateG.U = Math.round(cell * dpr * gateG.size) / dpr / 2.6;   // 与地貌里那张妖洞贴图逐像素对齐
  }

  /* ---------- 绘制 ---------- */
  const el = A.el, ln = A.ln;
  function ring(x, y, r, col, w, dash) {
    ctx.strokeStyle = col; ctx.lineWidth = w; if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); if (dash) ctx.setLineDash([]);
  }
  function oval(x, y, rx, ry, col, w, dash, off) {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.lineDashOffset = off || 0;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
  }
  function glow(x, y, r, col, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    const pa = ctx.globalAlpha; ctx.globalAlpha = pa * (a === undefined ? 1 : a);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.globalAlpha = pa;
  }
  function rangeCircle(x, y, r, ok, now) {
    const g = ctx.createRadialGradient(x, y, r * 0.55, x, y, r);
    g.addColorStop(0, ok ? 'rgba(255,230,160,.03)' : 'rgba(207,74,48,.05)'); g.addColorStop(1, ok ? 'rgba(255,230,160,.2)' : 'rgba(207,74,48,.24)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.lineCap = 'butt'; ctx.lineDashOffset = -now * 14;
    ring(x, y, r, ok ? 'rgba(255,233,170,.9)' : 'rgba(250,130,105,.9)', 1.6, [7, 6]); ctx.lineDashOffset = 0;
  }
  /* 贴图分辨率统一取整到 dpr，绘制时按 CSS 像素缩放 */
  function draw(s, x, y, size, alpha) {
    if (alpha !== undefined) ctx.globalAlpha = alpha;
    ctx.drawImage(s, x - size / 2, y - size / 2, size, size);
    if (alpha !== undefined) ctx.globalAlpha = 1;
  }
  function res(size) { return Math.round(size * dpr); }

  const TOWER_SIZE = 1.22, TOWER_LIFT = 0.13, ART_Y = -0.36; // 法宝重心相对格心的高度
  function drawTower(t, gt, now) {
    const c = cell, x = t.x * c, y = t.y * c, def = t.def, id = def.id;
    const S = c * TOWER_SIZE, u = S / 2.6, cy = y - c * TOWER_LIFT;
    const off = t.disabledUntil > gt, k = t.anim > 0 ? t.anim / 0.18 : 0;
    const born = Math.min(1, (gt - t.born) / 0.22), pop = born < 1 ? 0.6 + 0.4 * Math.sin(born * Math.PI * 0.5) + Math.sin(born * Math.PI) * 0.12 : 1;
    const sgn = Math.cos(t.angle) >= 0 ? 1 : -1, idle = Math.sin(now * 2.2 + t.id * 1.3);
    el(ctx, x, y + c * 0.33, c * 0.4, c * 0.11, 'rgba(0,0,0,.3)');
    draw(A.pedestal(res(S), def.color, A.tierOf(t)).cv, x, cy, S);
    // 升级标记：左朱（伤害）右青（射速）
    for (let i = 0; i < t.dmgLv; i++) { const px = x - c * (0.09 + i * 0.078), py = y + c * (0.39 - i * i * 0.007); el(ctx, px, py, c * 0.05, c * 0.05, '#1b120c'); el(ctx, px, py, c * 0.034, c * 0.034, '#ff6a4a'); }
    for (let i = 0; i < t.rateLv; i++) { const px = x + c * (0.09 + i * 0.078), py = y + c * (0.39 - i * i * 0.007); el(ctx, px, py, c * 0.05, c * 0.05, '#1b120c'); el(ctx, px, py, c * 0.034, c * 0.034, '#7fd0f5'); }

    if (!off && G.state !== 'prep' && t !== towerSel && Math.min(G.upCost(t, 'dmg'), G.upCost(t, 'rate')) <= G.gold) {
      const ay = cy - c * 0.86 + Math.sin(now * 4 + t.id) * c * 0.03, ax = x + c * 0.3;
      el(ctx, ax, ay, c * 0.115, c * 0.115, '#1b120c'); el(ctx, ax, ay, c * 0.09, c * 0.09, '#58a88e');
      ln(ctx, [ax - c * 0.042, ay + c * 0.012, ax, ay - c * 0.036, ax + c * 0.042, ay + c * 0.012], c * 0.03, '#f4fff8');
    }
    if (A.tierOf(t) === 2 && !off) {
      for (let i = 0; i < 2; i++) { const ph = (now * 0.8 + t.id * 0.37 + i * 0.5) % 1, sa = t.id * 2.4 + i * 2.6 + Math.floor(now * 0.8 + t.id * 0.37 + i * 0.5) * 1.9; A.star(ctx, x + Math.cos(sa) * c * 0.36, cy + c * 0.1 + Math.sin(sa) * c * 0.16, c * 0.09 * Math.sin(ph * Math.PI), '#fff6d0'); }
    }
    const art = A.artifact(id, res(S)).cv;
    ctx.save(); ctx.translate(x, cy);
    if (off) ctx.globalAlpha = 0.42;
    if (pop !== 1) { ctx.translate(0, u * 0.5); ctx.scale(pop, pop); ctx.translate(0, -u * 0.5); }
    const rotAt = function (px, py, a) { ctx.translate(px * u, py * u); ctx.rotate(a); ctx.translate(-px * u, -py * u); };
    switch (id) {
      case 'bang': ctx.translate(0, idle * c * 0.012); rotAt(0, 0.5, sgn * 1.25 * Math.sin(k * Math.PI)); break;
      case 'pa': ctx.translate(0, idle * c * 0.01); if (k > 0) rotAt(0, -0.1, sgn * (1 - k) * TAU); break;
      case 'shan': rotAt(0, 0.5, sgn * 0.7 * Math.sin(k * Math.PI) + idle * 0.05); break;
      case 'zhou': ctx.translate(0, idle * c * 0.02 - Math.sin(k * Math.PI) * c * 0.08); rotAt(0, 0.4, idle * 0.03); break;
      case 'jing': if (!off && (k > 0 || t.beamRamp > 0)) glow(0, -0.5 * u, u * (0.95 + 0.12 * Math.sin(now * 14)), 'rgba(170,225,255,.75)'); break;
      case 'zhuo': { const sp = Math.cos(now * (off ? 0 : 2.6) + t.id); ctx.translate(0, idle * c * 0.02 - u * 0.42); ctx.scale(Math.max(0.3, Math.abs(sp)) * (1 + k * 0.2), 1 + k * 0.2); ctx.translate(0, u * 0.42); break; }
      case 'hulu': rotAt(0, 0.4, sgn * 0.55 * Math.sin(k * Math.PI) + idle * 0.03); break;
      case 'ta': { const s2 = 1 + Math.sin(k * Math.PI) * 0.12; ctx.translate(0, u * 0.5); ctx.scale(s2, s2); ctx.translate(0, -u * 0.5); if (!off) glow(0, -1.16 * u, u * (0.3 + 0.06 * idle), 'rgba(255,240,180,.8)'); break; }
    }
    ctx.drawImage(art, -S / 2, -S / 2, S, S);
    if (id === 'huo' && !off) { ctx.scale(u, u); glow(0, -0.5, 0.75, 'rgba(255,170,70,.5)'); A.flame(ctx, 0, -0.1, 0.72 + Math.sin(k * Math.PI) * 0.4, now + t.id); }
    ctx.restore();
    if (off) {
      // 被收摄：锁链圈与封条
      oval(x, cy - c * 0.1, c * 0.34, c * 0.42, 'rgba(200,205,215,.9)', Math.max(1.5, c * 0.045), [c * 0.07, c * 0.05], now * 20);
      ctx.fillStyle = '#ffd9a0'; ctx.font = 'bold ' + (c * 0.24) + 'px ' + UI_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,14,10,.9)'; ctx.strokeText('失灵', x, cy - c * 0.72); ctx.fillText('失灵', x, cy - c * 0.72);
    }
  }

  function foeSprite(e, S, gt) {
    if (e.boss || e.mini) return A.boss(G.level, res(S));
    if (e.type === 'wolf') return A.foe('wolf', res(S), Math.floor(gt * 9 + e.id * 0.37) % 2);
    if (e.type === 'bat') return A.foe('bat', res(S), Math.floor(gt * 11 + e.id * 0.37) % 2);
    return A.foe(e.type, res(S));
  }
  /* ---------- 出洞 ----------
     妖怪在门槛线以内时只画在洞口里：越深越小越暗，走到洞口才现出全身 */
  function caveFit(S) { return Math.min(1, cell * 0.92 / S); }
  function gateClip() {
    const gg = gateG;
    ctx.save(); ctx.translate(gg.x * cell, gg.y * cell); ctx.scale(gg.U, gg.U); SC.gateMouth(ctx); ctx.restore();
    ctx.clip();
  }
  function drawInCave(e, S, dep, gt, now) {
    const c = cell, gg = gateG, u = Math.min(1, dep / 1.5), v = 1 - u;
    if (e._b === undefined) e._b = now;
    const al = Math.min(1, v / 0.3) * Math.min(1, (now - e._b) / 0.25);
    if (al <= 0.01) return;
    const stun = e.stunUntil > gt, ph = stun ? e.id : gt * (3.2 + e.speed * 3.2) + e.id * 1.7;
    const sc = caveFit(S) * (0.5 + 0.5 * v);
    const hop = e.type === 'bat' ? c * 0.16 : stun ? 0 : Math.abs(Math.sin(ph)) * c * 0.045;
    const s = foeSprite(e, S, gt);
    ctx.save(); gateClip();
    ctx.translate(gg.x * c, (gg.thr - 0.3 * u) * c - hop * sc); ctx.scale(sc, sc);
    ctx.globalAlpha = al; ctx.drawImage(e.flash > 0.05 ? A.flashOf(s) : s.cv, -S / 2, -S * 0.904, S, S);
    ctx.globalAlpha = al * (0.32 + 0.6 * u); ctx.drawImage(A.darkOf(s), -S / 2, -S * 0.904, S, S);
    ctx.restore(); ctx.globalAlpha = 1;
    caveBusy = true;
  }
  function drawGateFront() {
    if (!caveBusy) return;
    const gg = gateG;
    ctx.save(); ctx.translate(gg.x * cell, gg.y * cell); ctx.scale(gg.U, gg.U); SC.gateTeeth(ctx); ctx.restore();
  }

  function drawEnemy(e, gt, now) {
    const c = cell;
    let x = e.x * c, r = e.r * c, dim = 0, gs = 1;
    if (e._lx !== undefined) { const dx = e.x - e._lx; if (Math.abs(dx) > 1e-4) e._face = dx < 0 ? -1 : 1; }
    e._lx = e.x;
    const stun = e.stunUntil > gt, slow = e.slowUntil > gt, fly = e.type === 'bat';
    const ph = stun ? e.id : gt * (3.2 + e.speed * 3.2) * (slow ? 0.55 : 1) + e.id * 1.7;
    let S = r * (e.boss ? 3.25 : e.mini ? 2.9 : 2.85) * (e.charging > 0 ? 1.08 : 1);
    const gy = e.y * c + r * 0.5;                       // 脚底
    const dep = e.d < G.map.segs[0].len ? gateG.thr - (e.y + e.r * 0.5) : -9;   // 离门槛还有多深
    if (dep > 0) { e._in = 1; drawInCave(e, S, dep, gt, now); return; }
    if (dep > -0.45) { // 刚迈出洞口：身形长开，身上的暗影褪去
      const w = 1 + dep / 0.45, k = w * w * (3 - 2 * w);
      gs = 1 - (1 - caveFit(S)) * k; S *= gs; r *= gs; x += (gateG.x * c - x) * k; dim = 0.32 * Math.max(0, 1 + dep / 0.22);
    }
    if (e._in) { e._in = 0; burst(gateG.x, gateG.thr + 0.06, e.boss ? 7 : 3, 'smoke', 'rgba(196,180,152,.32)', e.boss ? 1.3 : 0.8, e.boss ? 0.065 : 0.045, 0.45, 0.05); }
    const hop = fly ? c * 0.2 + Math.sin(ph * 0.7) * c * 0.05 : stun ? 0 : Math.abs(Math.sin(ph)) * c * (e.boss ? 0.03 : 0.05);
    const cy = gy - hop - S * 0.404;                   // 贴图中心（脚底在贴图 0.904 处）
    const top = cy - S * 0.44;

    if (e.boss) {
      // 脚下妖阵
      const pr = r * 1.55, a = 0.55 + 0.2 * Math.sin(now * 3);
      ctx.save(); ctx.translate(x, gy - r * 0.1); ctx.scale(1, 0.42);
      glow(0, 0, pr * 1.25, e.charging > 0 ? 'rgba(255,90,50,.55)' : 'rgba(190,30,20,.5)');
      ctx.globalAlpha = a; ctx.rotate(now * 0.9);
      ring(0, 0, pr, '#e8b04a', Math.max(1.5, c * 0.04), [pr * 0.3, pr * 0.14]);
      ctx.rotate(-now * 2.1); ring(0, 0, pr * 0.72, '#ff6a4a', Math.max(1, c * 0.03), [pr * 0.12, pr * 0.12]);
      for (let i = 0; i < 4; i++) { ctx.rotate(TAU / 4); ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.moveTo(pr * 0.86, 0); ctx.lineTo(pr, -pr * 0.07); ctx.lineTo(pr * 1.14, 0); ctx.lineTo(pr, pr * 0.07); ctx.closePath(); ctx.fill(); }
      ctx.restore(); ctx.globalAlpha = 1;
    }
    el(ctx, x, gy, r * (fly ? 0.6 : 0.85), r * 0.26, 'rgba(0,0,0,' + (fly ? 0.2 : 0.32) + ')');
    if (slow && !e.immune) { // 风缠脚
      ctx.globalAlpha = 0.85;
      oval(x, gy - r * 0.05, r * 0.95, r * 0.34, '#9fe8cf', Math.max(1.5, c * 0.035), [r * 0.7, r * 0.5], -now * 40);
      oval(x, gy - r * 0.25, r * 0.7, r * 0.24, '#d7f5ea', Math.max(1, c * 0.025), [r * 0.5, r * 0.6], now * 30);
      ctx.globalAlpha = 1;
    }
    const s = foeSprite(e, S, gt);
    if (e._b === undefined) e._b = now;
    const bk = Math.min(1, (now - e._b) / 0.32), grow = bk < 1 ? 0.35 + 0.65 * bk + Math.sin(bk * Math.PI) * 0.16 : 1;
    ctx.save(); ctx.translate(x, gy - hop);
    ctx.globalAlpha = (e.mini ? 0.88 : 1) * Math.min(1, bk * 1.6);
    if (grow !== 1) ctx.scale(grow, grow);
    if (!fly && !stun && e.type !== 'wolf') ctx.rotate(Math.sin(ph) * (e.boss ? 0.035 : 0.07));
    ctx.scale((e._face || 1) * 1, 1 + (stun ? 0 : Math.sin(ph * 2) * 0.025));
    ctx.drawImage(e.flash > 0.05 ? A.flashOf(s) : s.cv, -S / 2, -S * 0.904, S, S);
    if (dim > 0.01) { ctx.globalAlpha = dim; ctx.drawImage(A.darkOf(s), -S / 2, -S * 0.904, S, S); }
    ctx.restore(); ctx.globalAlpha = 1;

    if (e.charging > 0) { // 驾风疾行：身后风痕
      ctx.globalAlpha = 0.7;
      for (let i = 0; i < 3; i++) { const yy = cy - S * 0.2 + i * S * 0.2, xx = x - (e._face || 1) * (S * 0.45 + ((now * 6 + i * 0.37) % 1) * S * 0.3); ln(ctx, [xx, yy, xx - (e._face || 1) * S * 0.3, yy], Math.max(1.5, c * 0.04), '#ffd9a0'); }
      ctx.globalAlpha = 1;
    }
    if (e.burnUntil > gt) {
      ctx.save(); ctx.translate(x, cy); ctx.scale(S / 2.6, S / 2.6);
      A.flame(ctx, -0.5, 0.5, 0.45, now * 1.3 + e.id); A.flame(ctx, 0.45, 0.2, 0.38, now * 1.1 + e.id * 2); A.flame(ctx, 0.05, -0.5, 0.34, now * 1.5 + e.id * 3);
      ctx.restore();
    }
    if (e.vulnUntil > gt) { // 照妖镜照出原形：四角准星
      const q = S * 0.42, t = q * 0.34, w = Math.max(1.5, c * 0.035);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (d) { ln(ctx, [x + d[0] * q, cy + d[1] * (q - t), x + d[0] * q, cy + d[1] * q, x + d[0] * (q - t), cy + d[1] * q], w, '#9fdcff'); });
    }
    if (e.shield > 0) { // 护体罡气
      const g = ctx.createRadialGradient(x, cy, S * 0.25, x, cy, S * 0.6);
      g.addColorStop(0, 'rgba(200,225,255,.05)'); g.addColorStop(1, 'rgba(200,225,255,.42)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, cy, S * 0.56, S * 0.6, 0, 0, TAU); ctx.fill();
      oval(x, cy, S * 0.56, S * 0.6, 'rgba(240,246,255,.95)', Math.max(1.5, c * 0.045));
      ctx.beginPath(); ctx.ellipse(x, cy, S * 0.46, S * 0.5, 0, Math.PI * 1.15, Math.PI * 1.45); ctx.lineWidth = Math.max(1.5, c * 0.05); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineCap = 'round'; ctx.stroke();
    }
    if (stun) { // 定身符贴额头
      const w = S * 0.13, h = S * 0.25, tx = x, ty = top + S * 0.02;
      ctx.save(); ctx.translate(tx, ty); ctx.rotate(Math.sin(now * 5 + e.id) * 0.08);
      ctx.fillStyle = '#1b120c'; ctx.fillRect(-w / 2 - 1.2, -1.2, w + 2.4, h + 2.4);
      ctx.fillStyle = '#f5d766'; ctx.fillRect(-w / 2, 0, w, h); ctx.fillStyle = '#c8322a'; ctx.fillRect(-w / 2, 0, w, h * 0.14);
      ln(ctx, [-w * 0.22, h * 0.3, w * 0.22, h * 0.4, -w * 0.22, h * 0.55, w * 0.22, h * 0.68, -w * 0.1, h * 0.86], Math.max(1, w * 0.13), '#b3261a');
      ctx.restore();
    }
    // 血条
    if (!e.boss && e.hp < e.maxHp) {
      const w = Math.max(c * 0.46, r * 1.9), h = Math.max(3, c * 0.075), bx = x - w / 2, by = top - h - c * 0.02, q = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = '#1b120c'; ctx.beginPath(); ctx.roundRect(bx - 1.5, by - 1.5, w + 3, h + 3, h); ctx.fill();
      ctx.fillStyle = '#4a2a22'; ctx.beginPath(); ctx.roundRect(bx, by, w, h, h / 2); ctx.fill();
      ctx.fillStyle = q > 0.5 ? '#8fd16b' : q > 0.25 ? '#f0bd45' : '#ef5a3c';
      ctx.beginPath(); ctx.roundRect(bx, by, Math.max(h, w * q), h, h / 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(bx + h / 2, by + h * 0.15, Math.max(0, w * q - h), h * 0.25);
    }
  }

  function drawMonk(now) {
    const c = cell, end = G.map.pts[G.map.pts.length - 1], S = c * 1.36;
    const x = Math.max(c * 0.72, Math.min(G.W * c - c * 0.72, end.x * c)), y = Math.max(c * 0.95, Math.min(G.H * c - c * 0.4, end.y * c));
    const gy = y + c * 0.32, bob = Math.sin(now * 1.6) * c * 0.015;
    // 悟空画下的护身金圈
    ctx.save(); ctx.translate(x, gy - c * 0.04); ctx.scale(1, 0.42);
    glow(0, 0, c * 0.95, monkFlash > 0 ? 'rgba(255,80,50,.6)' : 'rgba(255,220,130,.4)');
    ctx.rotate(now * 0.5); ring(0, 0, c * 0.66, monkFlash > 0 ? '#ff8f78' : '#f6d57a', Math.max(1.5, c * 0.05), [c * 0.16, c * 0.1]);
    ctx.rotate(-now * 1.2); ring(0, 0, c * 0.5, 'rgba(255,240,190,.6)', Math.max(1, c * 0.025), [c * 0.05, c * 0.09]);
    ctx.restore();
    el(ctx, x, gy, c * 0.34, c * 0.1, 'rgba(0,0,0,.3)');
    const s = A.monk(res(S));
    ctx.save(); ctx.translate(x + (monkFlash > 0 ? Math.sin(now * 60) * c * 0.03 : 0), gy + bob);
    ctx.drawImage(monkFlash > 0.25 ? A.flashOf(s) : s.cv, -S / 2, -S * 0.904, S, S);
    ctx.restore();
  }

  function slash(x, y, r, a0, a1, w, col) {
    // 月牙形刀光：外弧 + 内缩弧
    ctx.beginPath(); ctx.arc(x, y, r, a0, a1); ctx.arc(x, y, r - w, a1, a0, true); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  }
  function paper(x, y, w, h, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.fillStyle = '#1b120c'; ctx.fillRect(-w / 2 - 1.2, -h / 2 - 1.2, w + 2.4, h + 2.4);
    ctx.fillStyle = '#f5d766'; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.fillStyle = '#c8322a'; ctx.fillRect(-w / 2, -h / 2, w, h * 0.14);
    ln(ctx, [-w * 0.22, -h * 0.2, w * 0.22, -h * 0.1, -w * 0.22, h * 0.05, w * 0.22, h * 0.18, -w * 0.1, h * 0.36], Math.max(1, w * 0.13), '#b3261a');
    ctx.restore();
  }
  function drawFx(f, now) {
    const c = cell, k = Math.max(0, Math.min(1, f.ttl / f.max)), q = 1 - k;
    const ox = f.x * c, oy = (f.y + ART_Y) * c, tx = f.tx * c, ty = (f.ty - 0.14) * c;
    ctx.globalAlpha = k; ctx.lineCap = 'round';
    switch (f.k) {
      case 'swing': { // 金箍棒伸长一击
        const a = Math.atan2(ty - oy, tx - ox), d = Math.hypot(tx - ox, ty - oy), e = Math.min(1, q * 2.4);
        ctx.save(); ctx.translate(ox, oy); ctx.rotate(a);
        ln(ctx, [0, 0, d * e, 0], c * 0.17, '#1b120c'); ln(ctx, [0, 0, d * e, 0], c * 0.1, '#3a3440');
        ln(ctx, [d * e - c * 0.16, 0, d * e, 0], c * 0.12, '#f0c85a'); ln(ctx, [0, 0, c * 0.14, 0], c * 0.12, '#f0c85a');
        ctx.restore();
        if (e >= 1) {
          glow(tx, ty, c * 0.5, 'rgba(255,240,180,.9)');
          ctx.fillStyle = '#fff6d0'; ctx.beginPath();
          for (let i = 0; i < 16; i++) { const an = i / 16 * TAU + f.max, rr2 = c * (i % 2 ? 0.14 : 0.34 + q * 0.2); ctx.lineTo(tx + Math.cos(an) * rr2, ty + Math.sin(an) * rr2); }
          ctx.closePath(); ctx.fill();
        }
        break;
      }
      case 'sweep': { // 九齿钉钯横扫
        const a0 = q * TAU * 0.95 - 0.6, R = f.r * c * 0.92, gx = f.x * c, gyy = f.y * c;
        ctx.save(); ctx.translate(gx, gyy); ctx.scale(1, 0.62); ctx.translate(-gx, -gyy);
        for (let i = 0; i < 5; i++) { ctx.globalAlpha = k * (0.75 - i * 0.14); slash(gx, gyy, R, a0 - i * 0.42 - 0.5, a0 - i * 0.42, c * (0.3 - i * 0.045), i ? f.c : '#fff3c4'); }
        ctx.globalAlpha = k * 0.12; ctx.fillStyle = f.c; ctx.beginPath(); ctx.arc(gx, gyy, f.r * c, 0, TAU); ctx.fill();
        ctx.restore();
        break;
      }
      case 'gust': { // 芭蕉扇阴风
        const gx = tx, gyy = f.ty * c, R = f.r * c;
        ctx.save(); ctx.translate(gx, gyy); ctx.scale(1, 0.6);
        ctx.globalAlpha = k * 0.22; glow(0, 0, R, f.c);
        ctx.globalAlpha = k;
        for (let i = 0; i < 4; i++) { const rr2 = R * (0.3 + i * 0.22), a = q * 7 + i * 1.7; slash(0, 0, rr2, a, a + 1.9 - i * 0.2, c * 0.07, i % 2 ? '#d7f5ea' : '#8fe0c0'); }
        for (let i = 0; i < 5; i++) { const a = q * 6 + i * 1.26, rr2 = R * (0.4 + (i % 3) * 0.2); el(ctx, Math.cos(a) * rr2, Math.sin(a) * rr2, c * 0.06, c * 0.03, '#3f9478', a + 1.2); }
        ctx.restore();
        break;
      }
      case 'talisman': { // 定身符飞出贴上
        const e = Math.min(1, q * 3), px = ox + (tx - ox) * e, py = oy + (ty - c * 0.3 - oy) * e;
        ctx.globalAlpha = k * 0.6; ln(ctx, [ox, oy, px, py], Math.max(1.5, c * 0.035), '#f5d766');
        ctx.globalAlpha = Math.min(1, k * 2);
        if (e >= 1) { glow(tx, ty - c * 0.3, c * 0.42, 'rgba(255,225,120,.75)'); ring(tx, ty, c * (0.2 + q * 0.3), '#f5d766', Math.max(1.5, c * 0.04)); }
        paper(px, py, c * 0.2, c * 0.34, e < 1 ? q * 14 : 0);
        break;
      }
      case 'beam': { // 照妖镜光柱
        const my = oy - c * 0.02, w = 1 + f.w;
        ctx.globalAlpha = 0.3; ln(ctx, [ox, my, tx, ty], c * 0.13 * w, f.c);
        ctx.globalAlpha = 0.8; ln(ctx, [ox, my, tx, ty], c * 0.06 * w, '#9fdcff');
        ctx.globalAlpha = 1; ln(ctx, [ox, my, tx, ty], c * 0.022 * w, '#ffffff');
        glow(tx, ty, c * (0.2 + 0.06 * w), 'rgba(200,240,255,.95)');
        for (let i = 0; i < 4; i++) { const a = now * 9 + i * TAU / 4; ln(ctx, [tx + Math.cos(a) * c * 0.1, ty + Math.sin(a) * c * 0.1, tx + Math.cos(a) * c * (0.2 + 0.04 * w), ty + Math.sin(a) * c * (0.2 + 0.04 * w)], Math.max(1, c * 0.025), '#ffffff'); }
        break;
      }
      case 'chain': { // 金刚琢连环套
        const n = f.pts.length - 1, pos = q * n, i = Math.min(n - 1, Math.floor(pos)), u = pos - i;
        const P2 = f.pts.map(function (p, j) { return { x: p.x * c, y: (p.y + (j ? -0.14 : ART_Y)) * c }; });
        ctx.globalAlpha = 0.55; ctx.beginPath();
        P2.forEach(function (p, j) { if (j > i) return; if (j) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
        const a = P2[i], b = P2[i + 1], rx = a.x + (b.x - a.x) * u, ry = a.y + (b.y - a.y) * u;
        ctx.lineTo(rx, ry); ctx.lineWidth = Math.max(1.5, c * 0.04); ctx.strokeStyle = '#eef1f6'; ctx.stroke();
        ctx.globalAlpha = 1;
        for (let j = 1; j <= i; j++) ring(P2[j].x, P2[j].y, c * (0.16 + (pos - j) * 0.12), 'rgba(255,255,255,' + Math.max(0, 0.8 - (pos - j) * 0.6) + ')', Math.max(1, c * 0.03));
        glow(rx, ry, c * 0.34, 'rgba(255,255,255,.6)');
        ctx.save(); ctx.translate(rx, ry); ctx.scale(Math.max(0.35, Math.abs(Math.cos(now * 16))), 1);
        ring(0, 0, c * 0.17, '#1b120c', c * 0.12); ring(0, 0, c * 0.17, '#e6eaf0', c * 0.075); ctx.beginPath(); ctx.arc(0, 0, c * 0.17, Math.PI, Math.PI * 1.6); ctx.lineWidth = c * 0.03; ctx.strokeStyle = '#ffffff'; ctx.stroke();
        ctx.restore();
        break;
      }
      case 'boom': { // 真火炸开
        const R = f.r * c * (0.45 + q * 0.6), bx = f.x * c, by = f.y * c;
        ctx.globalAlpha = k * 0.8; glow(bx, by, R * 1.15, 'rgba(255,200,90,.95)');
        const bg = ctx.createRadialGradient(bx, by, R * 0.2, bx, by, R);
        bg.addColorStop(0, 'rgba(255,246,208,.9)'); bg.addColorStop(0.55, f.c); bg.addColorStop(1, 'rgba(120,20,10,0)');
        ctx.globalAlpha = k * 0.7; ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(bx, by, R, 0, TAU); ctx.fill();
        ctx.globalAlpha = k; ring(bx, by, R * 0.92, '#ffd98a', Math.max(1.5, c * 0.045));
        for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + f.max * 9; el(ctx, bx + Math.cos(a) * R * 1.05, by + Math.sin(a) * R * 1.05, c * 0.05 * k + 1, c * 0.05 * k + 1, '#fff3c4'); }
        break;
      }
      case 'thunder': { // 宝塔镇妖
        const bx = f.x * c, by = f.y * c, R = f.r * c;
        ctx.globalAlpha = k * 0.7; glow(bx, by, R * 1.1, 'rgba(255,230,140,.9)');
        ctx.save(); ctx.translate(bx, by); ctx.scale(1, 0.6);
        ctx.globalAlpha = k; ring(0, 0, R * (0.5 + q * 0.6), '#fff0b8', Math.max(2, c * 0.08)); ring(0, 0, R * (0.3 + q * 0.5), '#e8b04a', Math.max(1.5, c * 0.04));
        ctx.restore();
        ctx.globalAlpha = k * 0.55;
        const g = ctx.createLinearGradient(0, by - c * 3, 0, by); g.addColorStop(0, 'rgba(255,240,180,0)'); g.addColorStop(1, 'rgba(255,240,180,.9)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(bx - c * 0.16, by - c * 3); ctx.lineTo(bx + c * 0.16, by - c * 3); ctx.lineTo(bx + R * 0.5, by); ctx.lineTo(bx - R * 0.5, by); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = Math.min(1, k * 1.6);
        draw(A.artifact('ta', res(c * 1.1)).cv, bx, by - c * 0.3 + q * c * 0.1, c * 1.1);
        break;
      }
      case 'suck': { // 葫芦收妖
        const sx = tx + (ox - tx) * q, sy = ty + (oy - c * 0.3 - ty) * q;
        ctx.globalAlpha = k * 0.6; ln(ctx, [tx, ty, sx, sy], Math.max(1.5, c * 0.05), '#d3a6ef');
        ctx.globalAlpha = 1;
        for (let i = 0; i < 3; i++) { const a = now * 14 + i * 2.1; el(ctx, sx + Math.cos(a) * c * 0.14 * k, sy + Math.sin(a) * c * 0.14 * k, c * 0.05, c * 0.05, '#e7c8fa'); }
        glow(sx, sy, c * (0.14 + 0.2 * k), 'rgba(190,120,235,.95)');
        break;
      }
      case 'ring':
        ctx.save(); ctx.translate(f.x * c, f.y * c); ctx.scale(1, 0.62);
        ctx.globalAlpha = k * 0.25; glow(0, 0, f.r * c * (1 - k * 0.7), f.c);
        ctx.globalAlpha = k; ring(0, 0, f.r * c * (1 - k * 0.7), f.c, Math.max(2, c * 0.07));
        ctx.restore();
        break;
      case 'screen':
        ctx.globalAlpha = k * 0.3; ctx.fillStyle = f.c; ctx.fillRect(0, 0, G.W * c, G.H * c);
        break;
    }
    ctx.globalAlpha = 1;
  }

  function drawShot(s, now) {
    const c = cell, x = s.x * c, y = (s.y - 0.14) * c;
    const a = Math.atan2(s.ty - s.y, s.tx - s.x);
    if (s.k === 'fire') {
      glow(x, y, c * 0.34, 'rgba(255,150,60,.7)');
      ctx.save(); ctx.translate(x, y); ctx.rotate(a - Math.PI / 2); ctx.scale(c * 0.3, c * 0.3);
      A.flame(ctx, 0, -0.3, 0.9, now * 2); ctx.restore();
      el(ctx, x, y, c * 0.07, c * 0.07, '#fff6d0');
    } else if (s.k === 'snipe') {
      const bx = x - Math.cos(a) * c * 0.55, by = y - Math.sin(a) * c * 0.55;
      ctx.globalAlpha = 0.45; ln(ctx, [bx, by, x, y], c * 0.16, '#a05ac4');
      ctx.globalAlpha = 1; ln(ctx, [x - Math.cos(a) * c * 0.3, y - Math.sin(a) * c * 0.3, x, y], c * 0.08, '#e7c8fa');
      glow(x, y, c * 0.22, 'rgba(220,170,255,.9)'); el(ctx, x, y, c * 0.06, c * 0.06, '#ffffff');
    } else {
      // 宝塔从天而降
      const d = Math.hypot(s.tx - s.x, s.ty - s.y), lift = Math.min(1.4, d * 0.45) * c;
      el(ctx, s.x * c, s.y * c + c * 0.1, c * 0.2, c * 0.07, 'rgba(0,0,0,.3)');
      glow(x, y - lift, c * 0.4, 'rgba(255,225,130,.6)');
      draw(A.artifact('ta', res(c * 0.7)).cv, x, y - lift - c * 0.1, c * 0.7);
    }
  }

  /* 伏诛：身形化作白影，向上飘散 */
  function drawGhosts(gt) {
    const c = cell;
    for (let i = 0; i < ghosts.length; i++) {
      const g = ghosts[i], e = g.e, k = g.ttl / g.max, q = 1 - k, r = e.r * c;
      const S = r * (e.boss ? 3.25 : e.mini ? 2.9 : 2.85), gy = e.y * c + r * 0.5 - (e.type === 'bat' ? c * 0.2 : 0);
      const s = foeSprite(e, S, gt), solid = e.boss && k > 0.6;
      ctx.save(); ctx.translate(e.x * c + (solid ? Math.sin(q * 90) * c * 0.04 : 0), gy - (solid ? 0 : q * c * (e.boss ? 0.9 : 0.5)));
      ctx.globalAlpha = solid ? 1 : Math.min(1, k * (e.boss ? 1.9 : 1.3));
      ctx.scale((e._face || 1) * (solid ? 1 : 0.45 + 0.55 * k), solid ? 1 : 1 + q * 0.45);
      ctx.drawImage(solid && Math.floor(q * 30) % 2 ? s.cv : A.flashOf(s), -S / 2, -S * 0.904, S, S);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  /* 开战前：沿路流动的箭头，标出妖怪行军方向 */
  function drawRoute(now) {
    const c = cell, len = G.map.len, gap = 1.1, off = (now * 1.5) % gap, d0 = gateG.thr - G.map.pts[0].y + 0.1;   // 箭头从洞口外画起
    for (let d = d0 + off; d < len - 0.5; d += gap) {
      const a = G.posAt(d), b = G.posAt(d + 0.1), an = Math.atan2(b.y - a.y, b.x - a.x);
      const fade = Math.min(1, (d - d0 + 0.15) / 0.7, (len - 0.5 - d) / 1.2);
      ctx.save(); ctx.translate(a.x * c, a.y * c); ctx.rotate(an); ctx.globalAlpha = 0.65 * fade;
      ln(ctx, [-c * 0.08, -c * 0.12, c * 0.06, 0, -c * 0.08, c * 0.12], c * 0.09, 'rgba(27,18,12,.7)');
      ln(ctx, [-c * 0.08, -c * 0.12, c * 0.06, 0, -c * 0.08, c * 0.12], c * 0.045, '#ffe9a8');
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  /* 横幅：开局、每波来袭、妖王现身 */
  function showBanner(kind, title, sub, sec) { banner = { kind: kind, title: title, sub: sub || '', t: 0, max: sec || 1.8, level: G.level }; }
  function fitText(text, font, size, maxW) {
    ctx.font = size + 'px ' + font;
    const w = ctx.measureText(text).width;
    if (w > maxW) { size *= maxW / w; ctx.font = size + 'px ' + font; }
    return size;
  }
  function drawBanner() {
    if (!banner) return;
    const b = banner, c = cell, W = G.W * c, H = G.H * c, boss = b.kind === 'boss';
    const a = Math.min(1, b.t / 0.22) * Math.min(1, (b.max - b.t) / 0.4), inK = Math.min(1, b.t / 0.4), ease = 1 - Math.pow(1 - inK, 3);
    const tall = G.portrait ? 1.3 : 1, h = boss ? Math.min(H * 0.3, c * 2.5 * tall) : Math.min(H * 0.16, c * 1.25 * tall), y = H * (boss ? 0.46 : 0.24) - h / 2;
    const tint = boss || b.kind === 'last' ? '120,22,14' : '24,17,12', line = boss || b.kind === 'last' ? '#ff9a7a' : '#f0c85a';
    ctx.save(); ctx.globalAlpha = a;
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, 'rgba(' + tint + ',0)'); g.addColorStop(0.22, 'rgba(' + tint + ',.9)'); g.addColorStop(0.78, 'rgba(' + tint + ',.9)'); g.addColorStop(1, 'rgba(' + tint + ',0)');
    ctx.fillStyle = g; ctx.fillRect(0, y + h * (1 - ease) / 2, W, h * ease);
    const lg = ctx.createLinearGradient(0, 0, W, 0);
    lg.addColorStop(0, 'rgba(240,200,90,0)'); lg.addColorStop(0.3, line); lg.addColorStop(0.7, line); lg.addColorStop(1, 'rgba(240,200,90,0)');
    ctx.fillStyle = lg; const lw = Math.max(1.5, c * 0.035);
    ctx.fillRect(0, y + h * (1 - ease) / 2 - lw, W, lw); ctx.fillRect(0, y + h - h * (1 - ease) / 2, W, lw);
    ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    if (boss) {
      const S = h * 1.5, px0 = Math.max(S * 0.52, W * 0.5 - h * 1.05), px = px0 - (1 - ease) * W * 0.25, tx = px0 + S * 0.5 + (1 - ease) * W * 0.12, tw = W - tx - c * 0.4;
      glow(px, y + h * 0.5, h * 0.95, 'rgba(255,190,110,.55)');
      draw(A.boss(b.level, res(S)).cv, px, y + h * 0.42, S);
      ctx.textAlign = 'left';
      ctx.font = 'bold ' + h * 0.13 + 'px ' + UI_FONT; ctx.fillStyle = '#ffd9a0'; ctx.fillText('妖 王 现 身', tx, y + h * 0.2);
      const fs = fitText(b.title, GLYPH_FONT, h * 0.4, tw);
      ctx.lineWidth = fs * 0.12; ctx.strokeStyle = 'rgba(20,10,6,.9)'; ctx.strokeText(b.title, tx, y + h * 0.5); ctx.fillStyle = '#fff3d6'; ctx.fillText(b.title, tx, y + h * 0.5);
      fitText(b.sub, UI_FONT, h * 0.13, tw); ctx.fillStyle = '#f3c9b8'; ctx.fillText(b.sub, tx, y + h * 0.8);
    } else {
      ctx.textAlign = 'center';
      const fs = fitText(b.title, GLYPH_FONT, h * (b.sub ? 0.5 : 0.6), W * 0.7);
      ctx.lineWidth = fs * 0.12; ctx.strokeStyle = 'rgba(20,10,6,.9)';
      const ty = y + h * (b.sub ? 0.4 : 0.52) ;
      ctx.strokeText(b.title, W / 2, ty); ctx.fillStyle = b.kind === 'last' ? '#ffd9c8' : '#f6d57a'; ctx.fillText(b.title, W / 2, ty);
      if (b.sub) { fitText(b.sub, UI_FONT, h * 0.2, W * 0.7); ctx.fillStyle = '#d9cdb6'; ctx.fillText(b.sub, W / 2, y + h * 0.8); }
    }
    ctx.restore();
  }

  function drawParts() {
    const c = cell;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i], k = p.ttl / p.max;
      ctx.globalAlpha = Math.min(1, k * 1.6) * (p.a || 1);
      if (p.k === 'smoke') { const r = c * p.s * (1.5 - k * 0.8); el(ctx, p.x * c, p.y * c, r, r, p.c); }
      else if (p.k === 'spark') { A.star(ctx, p.x * c, p.y * c, c * p.s * (0.4 + k), p.c); }
      else if (p.k === 'coin') { el(ctx, p.x * c, p.y * c, c * 0.07, c * 0.07, '#1b120c'); el(ctx, p.x * c, p.y * c, c * 0.052 * Math.max(0.25, Math.abs(Math.cos(p.ttl * 14))), c * 0.052, '#f6cf5a'); }
      else { el(ctx, p.x * c, p.y * c, c * p.s * k, c * p.s * k, p.c); }
    }
    ctx.globalAlpha = 1;
  }
  function burst(x, y, n, kind, col, sp, size, life, up) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = sp * (0.4 + Math.random() * 0.8), l = life * (0.6 + Math.random() * 0.6);
      parts.push({ k: kind, x: x + Math.cos(a) * 0.08, y: y + Math.sin(a) * 0.08, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - (up || 0), g: kind === 'coin' ? 5 : kind === 'smoke' ? -0.4 : 0, ttl: l, max: l, c: Array.isArray(col) ? col[i % col.length] : col, s: size * (0.7 + Math.random() * 0.6) });
    }
    if (parts.length > 260) parts.splice(0, parts.length - 260);
  }

  function render(now) {
    if (!G || !terrain) return;
    const c = cell, gt = G.time;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, G.W * c, G.H * c);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * c * 0.25, (Math.random() - 0.5) * shake * c * 0.25);
    ctx.drawImage(terrain, 0, 0, G.W * c, G.H * c);

    if (G.state === 'prep') drawRoute(now);
    // 可安放位置提示
    if (shopSel) {
      const pulse = 0.5 + 0.5 * Math.sin(now * 3.2);
      for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) if (G.canBuild(x, y)) {
        ctx.beginPath(); ctx.roundRect((x + 0.1) * c, (y + 0.1) * c, c * 0.8, c * 0.8, c * 0.16);
        ctx.fillStyle = 'rgba(255,236,180,' + (0.07 + 0.05 * pulse) + ')'; ctx.fill();
        ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,236,180,' + (0.28 + 0.14 * pulse) + ')'; ctx.stroke();
      }
    }
    // 选中 / 悬停范围
    if (towerSel) {
      rangeCircle(towerSel.x * c, towerSel.y * c, G.tRange(towerSel) * c, true, now);
      oval(towerSel.x * c, towerSel.y * c + c * 0.24, c * 0.5, c * 0.24, '#ffe9a8', 2, [c * 0.14, c * 0.08], -now * 16);
    }
    const hv = pending || hover;
    let ghost = null;
    if (shopSel && hv) {
      const ok = G.canBuild(hv.x, hv.y);
      ctx.beginPath(); ctx.roundRect((hv.x + 0.05) * c, (hv.y + 0.05) * c, c * 0.9, c * 0.9, c * 0.16);
      ctx.fillStyle = ok ? 'rgba(255,230,160,.3)' : 'rgba(207,74,48,.4)'; ctx.fill();
      rangeCircle((hv.x + 0.5) * c, (hv.y + 0.5) * c, shopSel.range * c, ok && G.gold >= shopSel.cost, now);
      if (ok) ghost = hv;
    } else if (!shopSel && hover && G.grid[hover.x + ',' + hover.y] && G.grid[hover.x + ',' + hover.y] !== towerSel) {
      oval((hover.x + 0.5) * c, (hover.y + 0.5) * c + c * 0.24, c * 0.5, c * 0.24, 'rgba(255,240,200,.75)', 1.5);
    }

    G.fx.forEach(function (f) { if (f.k === 'gust' || f.k === 'sweep' || f.k === 'ring') drawFx(f, now); });

    // 按纵深排序：法宝、妖怪、唐僧互相遮挡
    const list = [], end = G.map.pts[G.map.pts.length - 1];
    for (let i = 0; i < G.towers.length; i++) list.push({ y: G.towers[i].y + 0.3, t: G.towers[i] });
    for (let i = 0; i < G.enemies.length; i++) list.push({ y: G.enemies[i].y + G.enemies[i].r * 0.5, e: G.enemies[i] });
    list.push({ y: end.y + 0.32, m: 1 });
    list.push({ y: gateG.thr - 0.001, g: 1 });
    list.sort(function (a, b) { return a.y - b.y; });
    caveBusy = false;
    for (let i = 0; i < list.length; i++) { const o = list[i]; if (o.t) drawTower(o.t, gt, now); else if (o.e) drawEnemy(o.e, gt, now); else if (o.g) drawGateFront(); else drawMonk(now); }
    if (ghost) {
      const S = c * TOWER_SIZE;
      draw(A.towerFull(shopSel, res(S), 0).cv, (ghost.x + 0.5) * c, (ghost.y + 0.5) * c - c * TOWER_LIFT, S, G.gold >= shopSel.cost ? 0.8 : 0.4);
    }

    drawGhosts(gt);
    G.shots.forEach(function (s) { drawShot(s, now); });
    G.fx.forEach(function (f) { if (f.k !== 'gust' && f.k !== 'sweep' && f.k !== 'ring') drawFx(f, now); });
    drawParts();
    if (ambient) ambient.draw(ctx, c);

    // 飘字
    floats.forEach(function (f) {
      const k = f.ttl / f.max;
      ctx.globalAlpha = Math.min(1, k * 2);
      ctx.font = (f.big ? 'bold ' : '') + (c * (f.size || 0.3)) + 'px ' + (f.glyph ? GLYPH_FONT : UI_FONT);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(3, c * 0.07); ctx.strokeStyle = 'rgba(20,14,10,.9)';
      const y = f.y * c - (1 - k) * c * 0.7;
      ctx.strokeText(f.text, f.x * c, y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x * c, y);
    });
    ctx.globalAlpha = 1;

    // 妖王血条：左侧头像 + 名号
    const boss = G.enemies.find(function (e) { return e.boss; });
    if (boss) {
      const h = Math.max(13, c * 0.27), av = h * 2.4, y = c * 0.2 + av * 0.2;
      let w = Math.min(G.W * c * 0.66, 520), x = (G.W * c - w) / 2 + av * 0.3;
      // 妖洞贴着顶边（竖屏）时，血条让到洞旁较宽的一侧，不挡洞口
      const gl = (gateG.x - gateG.u * 1.15) * c, gr = (gateG.x + gateG.u * 1.15) * c;
      if (gateG.y - gateG.u * 1.22 < 1.2 && x - av * 0.86 < gr && x + w > gl) {
        const m = c * 0.2, lw = gl - m, rw = G.W * c - gr - m;
        w = Math.min(w, Math.max(lw, rw) - av * 0.86 - 6);
        x = lw > rw ? m + av * 0.86 : G.W * c - m - 4 - w;
      }
      const q = Math.max(0, boss.hp / boss.maxHp);
      ctx.fillStyle = 'rgba(20,14,10,.88)'; ctx.beginPath(); ctx.roundRect(x - 4, y - 4, w + 8, h + 8, 4); ctx.fill();
      ctx.fillStyle = '#4a120c'; ctx.fillRect(x, y, w, h);
      const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#f0644a'); g.addColorStop(0.5, '#d4402b'); g.addColorStop(1, '#9c2416');
      ctx.fillStyle = g; ctx.fillRect(x, y, w * q, h);
      ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(x, y + 1, w * q, h * 0.25);
      if (boss.shield > 0) { ctx.fillStyle = 'rgba(225,238,255,.92)'; ctx.fillRect(x, y + h - 3, w * Math.min(1, boss.shield / (boss.shieldMax || 1)), 3); }
      ctx.strokeStyle = '#dba843'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x - 3.5, y - 3.5, w + 7, h + 7, 4); ctx.stroke();
      const ax = x - av * 0.3, ay = y + h / 2;
      ctx.fillStyle = '#1b120c'; ctx.beginPath(); ctx.arc(ax, ay, av * 0.56, 0, TAU); ctx.fill();
      const ag = ctx.createRadialGradient(ax, ay - av * 0.2, 0, ax, ay, av * 0.5); ag.addColorStop(0, '#b3261a'); ag.addColorStop(1, '#4a120c');
      ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(ax, ay, av * 0.5, 0, TAU); ctx.fill();
      ring(ax, ay, av * 0.5, '#dba843', 1.5);
      ctx.save(); ctx.beginPath(); ctx.arc(ax, ay, av * 0.5, 0, TAU); ctx.clip();
      draw(A.boss(G.level, res(av * 1.5)).cv, ax, ay + av * 0.32, av * 1.5); ctx.restore();
      let fs = Math.max(11, h * 0.88), label = boss.name + ' · ' + D.ABILITIES[boss.ability].name;
      ctx.font = 'bold ' + fs + 'px ' + UI_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (ctx.measureText(label).width > w - av * 0.4) label = boss.name;
      const lw2 = ctx.measureText(label).width;
      if (lw2 > w - av * 0.4) { fs *= (w - av * 0.4) / lw2; ctx.font = 'bold ' + fs + 'px ' + UI_FONT; }
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,14,10,.9)'; ctx.fillStyle = '#ffe9b8';
      ctx.strokeText(label, x + w / 2, y + h / 2 + 1); ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    }
    if (G.state === 'between') {
      const gg = gateG, r = c * 0.3, q = Math.max(0, Math.min(1, G.countdown / 12));
      // 倒计时环悬在妖洞上方；洞顶贴边放不下时挪到洞旁
      const above = gg.y - gg.u * 1.22 - 0.42 >= 0.42, side = gg.x > G.W - 1.7 ? -1 : 1;
      const x = (above ? gg.x : gg.x + side * (gg.u * 1.08 + 0.42)) * c, y = (above ? gg.y - gg.u * 1.22 - 0.42 : gg.y - gg.u * 0.5) * c;
      ctx.fillStyle = 'rgba(20,14,10,.85)'; ctx.beginPath(); ctx.arc(x, y, r * 1.22, 0, TAU); ctx.fill();
      ring(x, y, r, 'rgba(255,233,170,.22)', Math.max(2, c * 0.07));
      ctx.lineCap = 'round'; ctx.strokeStyle = '#f6d57a'; ctx.lineWidth = Math.max(2, c * 0.07);
      ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * q); ctx.stroke();
      ctx.fillStyle = '#fff3d6'; ctx.font = 'bold ' + r * 0.95 + 'px ' + UI_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(Math.ceil(G.countdown)), x, y + r * 0.06);
    }
    // 唐僧受惊：四周泛红
    if (monkFlash > 0) {
      const W = G.W * c, H = G.H * c, vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
      vg.addColorStop(0, 'rgba(200,30,20,0)'); vg.addColorStop(1, 'rgba(200,30,20,' + Math.min(0.55, monkFlash * 1.4) + ')');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    }
    drawBanner();
    if (paused && !bookOpen && !endOpen) {
      ctx.fillStyle = 'rgba(12,9,7,.55)'; ctx.fillRect(0, 0, G.W * c, G.H * c);
      ctx.fillStyle = '#efe6d2'; ctx.font = (c * 1.1) + 'px ' + GLYPH_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('暂 停', G.W * c / 2, G.H * c / 2);
    }
  }

  /* ---------- 事件 → 飘字 / 音效 ---------- */
  function drain() {
    const evs = G.events;
    for (let i = 0; i < evs.length; i++) {
      const e = evs[i];
      switch (e.t) {
        case 'kill':
          floats.push({ x: e.x, y: e.y - 0.3, text: '+' + e.gold, color: '#f2cc6b', ttl: 0.9, max: 0.9, size: e.boss ? 0.5 : 0.3, big: true });
          snd('kill');
          if (e.e) ghosts.push({ e: e.e, ttl: e.boss ? 1.1 : 0.42, max: e.boss ? 1.1 : 0.42 });
          burst(e.x, e.y - 0.15, e.boss ? 26 : 7, 'smoke', ['#2a1f33', '#4a3a5a', '#6b5a7a'], e.boss ? 2.4 : 1.1, e.boss ? 0.2 : 0.11, e.boss ? 0.9 : 0.5, 0.3);
          burst(e.x, e.y - 0.2, e.boss ? 14 : 2, 'coin', '#f6cf5a', e.boss ? 3 : 1.6, 0.06, 0.7, 2.2);
          if (e.boss) { burst(e.x, e.y - 0.2, 16, 'spark', ['#fff6d0', '#f6cf5a'], 3.2, 0.12, 0.8, 0.5); shake = 0.6; G.fx.push({ k: 'screen', ttl: 0.5, max: 0.5, c: '#fff6d0' }); G.fx.push({ k: 'ring', x: e.x, y: e.y, r: 3.2, ttl: 0.7, max: 0.7, c: '#f6d57a' }); }
          break;
        case 'shoot': snd('shoot'); break;
        case 'build': snd('build'); burst(e.x, e.y + 0.3, 9, 'smoke', ['#d9cdb6', '#a99a88'], 1.3, 0.09, 0.45, 0); break;
        case 'upgrade': snd('upgrade'); burst(e.x, e.y - 0.2, 10, 'spark', ['#fff6d0', '#f6cf5a', '#ffb347'], 1.6, 0.1, 0.7, 1.2); floats.push({ x: e.x, y: e.y - 0.5, text: '升', color: '#ffe9b8', ttl: 0.8, max: 0.8, size: 0.4, glyph: true }); break;
        case 'sell': snd('sell'); burst(e.x, e.y, 6, 'coin', '#f6cf5a', 1.8, 0.06, 0.7, 2.4); burst(e.x, e.y + 0.2, 6, 'smoke', ['#d9cdb6', '#a99a88'], 1.1, 0.09, 0.4, 0); break;
        case 'leak': {
          const end = G.map.pts[G.map.pts.length - 1];
          floats.push({ x: end.x, y: end.y - 0.5, text: '−' + e.n, color: '#ff8f78', ttl: 1.1, max: 1.1, size: 0.42, big: true });
          monkFlash = 0.4; shake = Math.max(shake, e.boss ? 0.8 : 0.3); snd('leak');
          burst(end.x, end.y - 0.3, 10, 'dot', ['#ff8f78', '#ffd9a0'], 2, 0.09, 0.5, 0.4);
          const s = document.querySelector('.stat.lives'); s.classList.remove('hit'); void s.offsetWidth; s.classList.add('hit');
          break;
        }
        case 'wave': snd(e.boss ? 'boss' : 'wave'); if (e.boss) showBanner('last', '最后一波', '妖王压阵，守住唐僧', 1.6); else showBanner('wave', '第' + D.cnNum(e.n) + '波', '', 1.3); break;
        case 'boss': showBanner('boss', e.name, '神通 · ' + D.ABILITIES[G.info.ability].name + (G.portrait ? '' : '：' + D.ABILITIES[G.info.ability].desc), 2.8); shake = Math.max(shake, 0.35); break;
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
  /* 界面里的小画像：先输出 canvas 占位，再把贴图画上去（不依赖 data: 图片） */
  function pic(key, cls, px) { px = px || 96; return '<canvas class="pic ' + (cls || '') + '" width="' + px + '" height="' + px + '" data-pic="' + key + '" aria-hidden="true"></canvas>'; }
  function paintPics(root) {
    root.querySelectorAll('canvas[data-pic]').forEach(function (cvs) {
      const k = cvs.dataset.pic.split(':'), px = cvs.width;
      const s = k[0] === 't' ? A.towerFull(D.TOWERS.find(function (t) { return t.id === k[1]; }), px, +k[2] || 0)
        : k[0] === 'b' ? A.boss(+k[1], px) : k[0] === 'm' ? A.monk(px) : k[0] === 'i' ? A.icon(k[1], px) : A.foe(k[1], px, 0);
      cvs.getContext('2d').drawImage(s.cv, 0, 0);
    });
  }
  function fmt(n, d) { return (Math.round(n * Math.pow(10, d)) / Math.pow(10, d)).toString(); }

  function buildShop() {
    $('shop').innerHTML = D.TOWERS.map(function (t, i) {
      return '<button class="card" type="button" data-tower="' + t.id + '" style="--tc:' + t.color + '" title=""' + t.name + '（' + t.owner + '）：' + t.desc + '">' +
        '<span class="key">' + (i + 1) + '</span>' + pic('t:' + t.id, '', 112) +
        '<span class="nm">' + t.name + '</span><span class="tag">' + t.tag + '</span><span class="cost">' + t.cost + '</span></button>';
    }).join('');
    paintPics($('shop'));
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
        pic(boss ? 'b:' + G.level : 'f:' + k, boss ? 'bossPic' : '', 64) + '×' + w.counts[k] + '</span>';
    });
    return h;
  }

  function detailHtml() {
    if (towerSel) {
      const t = towerSel, U = D.UPGRADE, cd = G.upCost(t, 'dmg'), cr = G.upCost(t, 'rate');
      const pips = function (n, cls) { let h = '<span class="pips ' + cls + '">'; for (let i = 0; i < U.max; i++) h += '<i' + (i < n ? ' class="on"' : '') + '></i>'; return h + '</span>'; };
      return pic('t:' + t.def.id + ':' + A.tierOf(t), 'opt', 112) +
        '<div class="info"><div class="hd"><span class="nm">' + t.def.name + '</span><span class="sub opt">射程 ' + fmt(G.tRange(t), 1) + ' · 降妖 ' + t.kills + '</span></div>' +
        '<span class="nums"><em>伤害</em><b>' + fmt(G.tDmg(t), 1) + '</b>' + pips(t.dmgLv, 'd') + '</span>' +
        '<span class="nums"><em>间隔</em><b>' + fmt(G.tCd(t), 2) + '秒</b>' + pips(t.rateLv, 'r') + '</span></div>' +
        '<span class="acts">' +
        '<button class="btn up-dmg" type="button" data-act="dmg"' + (G.gold < cd ? ' disabled' : '') + ' title="伤害 +40%（U）">' + (isFinite(cd) ? '<span class="opt">升</span>伤害 <b class="g">' + cd + '</b>' : '伤害已满') + '</button>' +
        '<button class="btn up-rate" type="button" data-act="rate"' + (G.gold < cr ? ' disabled' : '') + ' title="攻击间隔 −13%（I）">' + (isFinite(cr) ? '<span class="opt">升</span>射速 <b class="g">' + cr + '</b>' : '射速已满') + '</button>' +
        '<button class="btn" type="button" data-act="mode" title="切换优先攻击的目标"><span class="opt">目标 </span>' + MODES[t.mode] + '</button>' +
        '<button class="btn" type="button" data-act="sell" title="按投入的七成回收">卖<span class="opt">出</span> <b class="g">+' + G.sellValue(t) + '</b></button>' +
        '</span>';
    }
    if (shopSel) {
      const t = shopSel;
      return pic('t:' + t.id, 'opt', 112) +
        '<div class="info"><div class="hd"><span class="nm">' + t.name + '</span><span class="sub opt">' + t.owner + ' · ' + t.tag + '</span></div>' +
        '<span class="nums"><em>伤害</em><b>' + t.dmg + '</b></span><span class="nums"><em>间隔</em><b>' + t.cd + '秒</b></span><span class="nums"><em>射程</em><b>' + t.range + '</b></span>' +
        '<span class="desc">' + t.desc + '</span></div>' +
        '<span class="acts opt"><button class="btn" type="button" data-act="cancel">取消（Esc）</button></span>';
    }
    const prep = G && G.state === 'prep';
    return '<div class="pv">' + previewHtml() + '</div><span class="desc">' +
      (prep ? '<span class="opt">先</span>选一件法宝，点路旁空地安放<span class="opt">；布置好后按“放妖出洞”。点已安放的法宝可升级伤害或射速</span>。'
        : '<span class="opt">选法宝后点空地安放；</span>点已安放的法宝可升级、改目标或卖出。') + '</span>';
  }

  function syncAll(force) {
    if (!G) return;
    setText('vLives', String(G.lives));
    const low = G.lives <= 5 && !G.over(); if (cache.low !== low) { cache.low = low; document.querySelector('.stat.lives').classList.toggle('low', low); }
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
    if (force || cache.pk !== pk) { cache.pk = pk; $('wavePreview').innerHTML = previewHtml(); paintPics($('wavePreview')); }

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
    else dk = 'n' + (G.state === 'prep') + pk;
    if (force || cache.dk !== dk) { cache.dk = dk; $('detail').innerHTML = detailHtml(); paintPics($('detail')); }

    const sp = speed + '×'; if (cache.sp !== sp) { cache.sp = sp; $('lblSpeed').textContent = sp; $('btnSpeed').classList.toggle('on', speed > 1); }
    const pl = paused ? '继续' : '暂停'; if (cache.pl !== pl) { cache.pl = pl; $('lblPause').textContent = pl; $('btnPause').classList.toggle('on', paused); $('btnPause').setAttribute('aria-label', pl); }
    const sl = '音效 ' + (store.sound ? '开' : '关'); if (cache.sl !== sl) { cache.sl = sl; $('btnSound').classList.toggle('off', !store.sound); $('btnSound').setAttribute('aria-label', sl); $('btnSound').title = sl; }
  }

  /* ---------- 难簿（选关） ---------- */
  function unlockedMax() { return store.all ? 81 : Math.min(81, store.unlocked); }
  function renderBook() {
    const max = unlockedMax(), grid = $('grid');
    if (!grid.firstChild) {
      grid.innerHTML = D.LEVELS.map(function (lv) {
        return '<button type="button" role="option" class="cell" data-lv="' + lv.no + '">' + pic('b:' + lv.no, '', 120) + '<b class="n">' + lv.no + '</b><span class="st"></span></button>';
      }).join('');
      paintPics(grid);
    }
    for (let i = 0; i < grid.children.length; i++) {
      const lv = D.LEVELS[i], el2 = grid.children[i], st = store.stars[lv.no] || 0, locked = lv.no > max;
      el2.className = ['cell', st ? 'done' : '', lv.no % 9 === 0 ? 'nine' : '', locked ? 'locked' : '', lv.no === bookSel ? 'sel' : '', lv.no === store.unlocked && !st ? 'cur' : ''].join(' ');
      el2.disabled = locked; el2.setAttribute('aria-selected', lv.no === bookSel);
      el2.title = '第' + D.cnNum(lv.no) + '难 ' + lv.name + (locked ? '（未解锁）' : ' · ' + lv.boss);
      el2.lastChild.textContent = '★'.repeat(st);
    }
    const lv = D.LEVELS[bookSel - 1], th = D.THEMES[lv.theme], ab = D.ABILITIES[lv.ability];
    const foes = Object.keys(D.ENEMIES).filter(function (k) { return k !== 'boss' && D.ENEMIES[k].from <= lv.no; });
    const st = store.stars[lv.no] || 0;
    $('lvDetail').innerHTML =
      '<div class="no">第' + D.cnNum(lv.no) + '难' + (lv.no % 9 === 0 ? ' · 逢九大难，妖王更强、多一波' : '') + (st ? ' · 已渡 ' + '★'.repeat(st) : '') + '</div>' +
      '<div class="lvHead"><h3>' + lv.name + '</h3>' + '<button class="btn primary" type="button" id="btnGo">' + (G && G.level === lv.no && G.state !== 'prep' && !G.over() ? '重新开战' : '开战') + '</button>' + '</div>' +
      '<p class="story">' + lv.story + '</p>' +
      '<div class="bossRow">' + '<span class="medal">' + pic('b:' + lv.no, '', 176) + '</span>' + '<div><div class="bn">妖王 · ' + lv.boss + '</div><div class="ab">' + ab.name + '：' + ab.desc + '</div></div></div>' +
      '<div class="meta"><span>地貌 <b>' + th.name + '</b></span><span>波次 <b>' + SIM.waveCount(lv.no) + '</b></span><span>起始金币 <b>' + SIM.startGold(lv.no) + '</b></span><span>生命 <b>' + SIM.TUNE.lives + '</b></span><span>妖王闯关扣 <b>' + D.ENEMIES.boss.lives + '</b> 点</span></div>' +
      '<div class="foes" aria-label="出没妖怪">' + foes.map(function (k) { const d = D.ENEMIES[k]; return '<span class="foe" title="' + d.name + (d.note ? '：' + d.note : '') + '">' + pic('f:' + k, '', 80) + '<i>' + d.name + '</i></span>'; }).join('') + '</div>';
    paintPics($('lvDetail'));
    const done = Object.keys(store.stars).length;
    $('bookBar').style.width = (done / 81 * 100) + '%';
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
    $('endArt').innerHTML = '<span class="medal ' + (win ? 'good' : '') + '">' + pic(win ? 'm' : 'b:' + G.level, '', 200) + '</span>'; paintPics($('endArt'));
    $('endStars').innerHTML = win ? [0, 1, 2].map(function (i) { return '<span class="' + (i < st ? 'on' : 'off') + '" style="animation-delay:' + (0.35 + i * 0.18) + 's">★</span>'; }).join('') : '';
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
    save(); snd('win');
    const g = G; clearTimeout(endTimer); endTimer = setTimeout(function () { if (G === g) endScreen(true); }, 900);
  }
  function onLose() { snd('lose'); const g = G; clearTimeout(endTimer); endTimer = setTimeout(function () { if (G === g) endScreen(false); }, 600); }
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
    showBanner('level', G.info.name, '第' + D.cnNum(bookSel) + '难 · ' + SC.THEMES[G.info.theme].label + ' · 妖王 ' + G.info.boss, 2.4);
  });
  $('chkAll').addEventListener('change', function () { store.all = this.checked; save(); if (bookSel > unlockedMax()) bookSel = unlockedMax(); renderBook(); });
  $('btnRestart').addEventListener('click', function () { audio(); closeEnd(); startLevel(G.level); });
  $('btnNext').addEventListener('click', function () { audio(); closeEnd(); startLevel(Math.min(81, G.level + 1)); showBanner('level', G.info.name, '第' + D.cnNum(G.level) + '难 · ' + SC.THEMES[G.info.theme].label + ' · 妖王 ' + G.info.boss, 2.4); });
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
      for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.ttl -= dt; if (p.ttl <= 0) { parts.splice(i, 1); continue; } p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 2; }
      if (!paused && !bookOpen) {
        for (let i = ghosts.length - 1; i >= 0; i--) { ghosts[i].ttl -= dt * Math.min(2, speed); if (ghosts[i].ttl <= 0) ghosts.splice(i, 1); }
        if (banner) { banner.t += dt; if (banner.t >= banner.max) banner = null; }
      }
      if (G.over() && !endOpen) for (let i = G.fx.length - 1; i >= 0; i--) { G.fx[i].ttl -= dt; if (G.fx[i].ttl <= 0) G.fx.splice(i, 1); }
      if (ambient && !bookOpen) ambient.step(dt);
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
    buildShop(); paintPics(document.querySelector('.skills'));
    const lv = Math.max(1, Math.min(81, (hot && hot.level) || store.unlocked || 1));
    bookSel = Math.min(lv, unlockedMax());
    startLevel(bookSel);
    openBook(bookSel);
    requestAnimationFrame(frame);
    if (document.fonts && document.fonts.load) document.fonts.load('24px "Ma Shan Zheng"', '升暂停分身化形呼喝群妖驾风疾行护体罡气收摄法宝').catch(function () {});
    const h = window.claude && window.claude.hot;
    if (h && h.snapshot) h.snapshot(function () { return { store: store, level: G ? G.level : 1 }; });
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});

  // 供自动化检查使用
  window.__td = { game: function () { return G; }, start: startLevel, closeBook: closeBook, state: function () { return { bookOpen: bookOpen, endOpen: endOpen, paused: paused, speed: speed }; } };
})();
