/* 九九八十一难塔防 · 微信小游戏界面
   小游戏没有网页元素，状态栏、法宝架、详情条、难簿、结算页全部画在上屏画布上；
   战场由共用的 TD_VIEW 画到一张离屏画布，再整张贴上来 */
(function (root) {
  'use strict';
  const D = root.TD_DATA, SIM = root.TD_SIM, A = root.TD_ART, SC = root.TD_SCENE, ENV = root.TD_ENV;
  const TAU = Math.PI * 2;
  const COL = { ink: '#15110e', panel: '#211a15', panel2: '#2d241d', line: '#4b3d31', text: '#efe6d2', muted: '#a99a88', azurite: '#4b8fb8', malachite: '#58a88e', cinnabar: '#cf4a30', gold: '#dba843' };
  const MODES = { first: '最前', last: '最后', strong: '最强', weak: '最弱' };
  const MODE_ORDER = ['first', 'strong', 'weak', 'last'];
  const TITLE = '九九八十一难塔防';   // 与微信公众平台登记的小游戏名称一致
  const FONT_FILE = 'fonts/MaShanZheng-subset.ttf';
  let UI_FONT = '"PingFang SC","Helvetica Neue","Microsoft YaHei",sans-serif';
  let GLYPH_FONT = '"STKaiti","Kaiti SC","KaiTi",serif';

  /* ---------- 存档 ---------- */
  const KEY = 'xiyou81td.v1';
  let store = { unlocked: 1, stars: {}, sound: true, all: false };
  function load() {
    let s = ENV.load(KEY);
    if (typeof s === 'string') { try { s = JSON.parse(s); } catch (e) { s = null; } }
    if (s && typeof s === 'object') store = Object.assign(store, s);
  }
  function save() { ENV.save(KEY, JSON.stringify(store)); }

  /* ---------- 状态 ---------- */
  const screen = ENV.screen, ctx = A.ctx2d(screen);
  let V = null, SFX = null, L = null, G = null;
  let bookSel = 1, speed = 1, paused = false, bookOpen = true, endOpen = false, end = null;
  let shopSel = null, towerSel = null, pending = null;
  let lastT = 0, acc = 0, endTimer = 0, now = 0, hudHit = 0;
  let toast = null, press = null, hits = [], built = {}, buildBudget = 0;
  const T0 = Date.now();
  const snd = function (n) { if (SFX) SFX.play(n); };

  /* ---------- 版式 ---------- */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function layout() {
    const inf = ENV.info(), W = inf.w, H = inf.h, dpr = inf.dpr;
    const K = clamp(Math.min(W / 390, H / 780), 0.82, 1.5), r = function (n) { return Math.round(n * K); };
    const pad = r(10), gap = r(6), m = inf.menu;
    screen.width = Math.round(W * dpr); screen.height = Math.round(H * dpr);
    // 第一行与右上角胶囊按钮同高：难簿 + 关名；第二行：生命、金币、波次与三个开关
    const titleY = m ? m.top : inf.safeTop + r(6), titleH = m ? m.height : r(32), titleR = m ? m.left - r(8) : W - pad;
    const hudY = titleY + titleH + gap + 2, hudH = r(34);
    // 自下而上：法宝架、详情条、波次行
    const botPad = Math.max(pad, inf.safeBottom - 4);
    const cGap = r(3), cPad = r(6), cardW = Math.min(r(64), Math.floor((W - cPad * 2 - cGap * 8) / 9)), cardH = Math.round(Math.min(cardW * 1.55, r(66)));
    const shopY = H - botPad - cardH, detH = r(68), detY = shopY - gap - detH, waveH = r(42), waveY = detY - gap - waveH;
    const stageY = hudY + hudH + gap, stageH = waveY - gap - stageY;
    const cell = Math.max(12, Math.floor(Math.min((W - pad * 2 - 6) / 10, (stageH - 6) / 15)));
    const bw = cell * 10, bh = cell * 15;
    L = {
      W: W, H: H, dpr: dpr, K: K, r: r, pad: pad, gap: gap, menu: m,
      titleY: titleY, titleH: titleH, titleR: titleR, hudY: hudY, hudH: hudH,
      shopY: shopY, cardW: cardW, cardH: cardH, cGap: cGap, shopX: Math.round((W - cardW * 9 - cGap * 8) / 2),
      detY: detY, detH: detH, waveY: waveY, waveH: waveH, stageY: stageY, stageH: stageH,
      cell: cell, bx: Math.round((W - bw) / 2), by: Math.round(stageY + (stageH - bh) / 2), bw: bw, bh: bh,
      sheetTop: (m ? m.bottom : inf.safeTop + titleH) + gap, sheetBot: H - Math.max(pad, inf.safeBottom)
    };
    built = {};
  }

  /* ---------- 画图小工具 ---------- */
  function res(px) { return Math.round(px * L.dpr); }
  function font(size, bold, glyph) { return (bold ? 'bold ' : '') + size + 'px ' + (glyph ? GLYPH_FONT : UI_FONT); }
  /* o: { bold, glyph, align, base, maxW（超宽则缩小字号）, stroke, sw } */
  function txt(s, x, y, size, color, o) {
    o = o || {};
    ctx.font = font(size, o.bold, o.glyph);
    if (o.maxW) { const w = ctx.measureText(s).width; if (w > o.maxW) ctx.font = font(size * o.maxW / w, o.bold, o.glyph); }
    ctx.textAlign = o.align || 'left'; ctx.textBaseline = o.base || 'middle';
    if (o.stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = o.sw || 3; ctx.strokeStyle = o.stroke; ctx.strokeText(s, x, y); }
    ctx.fillStyle = color; ctx.fillText(s, x, y);
    return ctx.measureText(s).width;
  }
  /* 按宽度折行；标点不放在行首 */
  function wrap(s, maxW, size, bold) {
    ctx.font = font(size, bold);
    const out = []; let line = '';
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (line && ctx.measureText(line + ch).width > maxW && '，。；：、！？”’）》'.indexOf(ch) < 0) { out.push(line); line = ch; } else line += ch;
    }
    if (line) out.push(line);
    return out;
  }
  function para(s, x, y, maxW, size, lh, maxLines, color) {
    const lines = wrap(s, maxW, size);
    const n = Math.min(lines.length, maxLines);
    for (let i = 0; i < n; i++) {
      let t = lines[i];
      if (i === n - 1 && lines.length > n) t = t.slice(0, Math.max(1, t.length - 1)) + '…';
      txt(t, x, y + i * lh, size, color, { base: 'top' });
    }
    return n * lh;
  }
  function box(x, y, w, h, r, fill, stroke, lw) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = lw || 1; ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function vgrad(y0, y1, a, b) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
  function img(s, cx, cy, size, alpha) {
    if (alpha !== undefined) ctx.globalAlpha = alpha;
    ctx.drawImage(s.cv || s, cx - size / 2, cy - size / 2, size, size);
    if (alpha !== undefined) ctx.globalAlpha = 1;
  }
  function hit(x, y, w, h, fn, id) { hits.push({ x: x, y: y, w: w, h: h, fn: fn, id: id }); }
  function pressed(id) { return press && press.id === id && now - press.t < 0.14; }
  function coin(x, y, r) {
    A.el(ctx, x, y, r, r, '#1b120c'); A.el(ctx, x, y, r * 0.84, r * 0.84, '#f0c85a');
    ctx.lineWidth = Math.max(0.8, r * 0.16); ctx.strokeStyle = '#b0812a'; ctx.beginPath(); ctx.arc(x, y, r * 0.58, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#2a1d12'; ctx.fillRect(x - r * 0.24, y - r * 0.24, r * 0.48, r * 0.48);
  }
  function star5(x, y, r, col) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.44 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  }
  /* 线条图标：s 为图标边长 */
  function icon(name, x, y, s, col) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 20, s / 20);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.6;
    switch (name) {
      case 'book':
        ctx.beginPath(); ctx.moveTo(-7, -5.8); ctx.quadraticCurveTo(-3, -7.2, 0, -5.1); ctx.quadraticCurveTo(3, -7.2, 7, -5.8); ctx.lineTo(7, 5.5); ctx.quadraticCurveTo(3, 4.4, 0, 6.3); ctx.quadraticCurveTo(-3, 4.4, -7, 5.5); ctx.closePath(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(0, 6.2); ctx.stroke(); break;
      case 'pause': ctx.fillRect(-4.5, -6, 3, 12); ctx.fillRect(1.5, -6, 3, 12); break;
      case 'play': ctx.beginPath(); ctx.moveTo(-4, -6); ctx.lineTo(6, 0); ctx.lineTo(-4, 6); ctx.closePath(); ctx.fill(); break;
      case 'ff': ctx.beginPath(); ctx.moveTo(-6.5, -5); ctx.lineTo(-0.5, 0); ctx.lineTo(-6.5, 5); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(0.5, -5); ctx.lineTo(6.5, 0); ctx.lineTo(0.5, 5); ctx.closePath(); ctx.fill(); break;
      case 'sound': case 'mute':
        ctx.beginPath(); ctx.moveTo(-7, -2.5); ctx.lineTo(-4, -2.5); ctx.lineTo(0, -6); ctx.lineTo(0, 6); ctx.lineTo(-4, 2.5); ctx.lineTo(-7, 2.5); ctx.closePath(); ctx.fill();
        if (name === 'sound') { ctx.beginPath(); ctx.arc(0.5, 0, 4, -0.75, 0.75); ctx.stroke(); ctx.beginPath(); ctx.arc(0.5, 0, 7, -0.75, 0.75); ctx.stroke(); }
        else { ctx.beginPath(); ctx.moveTo(3, -2.5); ctx.lineTo(7.5, 2.5); ctx.moveTo(7.5, -2.5); ctx.lineTo(3, 2.5); ctx.stroke(); }
        break;
      case 'heart':
        ctx.beginPath(); ctx.moveTo(0, 7.2); ctx.bezierCurveTo(-11, -0.5, -6.5, -8.5, 0, -4.2); ctx.bezierCurveTo(6.5, -8.5, 11, -0.5, 0, 7.2); ctx.closePath();
        ctx.fillStyle = '#e8573c'; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = '#1b120c'; ctx.stroke(); break;
      case 'flag':
        ctx.lineWidth = 3; ctx.strokeStyle = '#1b120c'; ctx.beginPath(); ctx.moveTo(-5, -7.5); ctx.lineTo(-5, 8); ctx.stroke();
        ctx.lineWidth = 1.4; ctx.strokeStyle = '#c9a26b'; ctx.beginPath(); ctx.moveTo(-5, -7.5); ctx.lineTo(-5, 8); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-4.2, -6.8); ctx.lineTo(6.5, -6.8); ctx.lineTo(3.8, -3.2); ctx.lineTo(6.5, 0.4); ctx.lineTo(-4.2, 0.4); ctx.closePath(); ctx.fillStyle = '#4b8fb8'; ctx.fill(); ctx.strokeStyle = '#1b120c'; ctx.stroke(); break;
    }
    ctx.restore();
  }
  /* 通用按钮。o: { primary, disabled, on, size, sub, tone } */
  function button(id, x, y, w, h, label, o, fn) {
    o = o || {};
    const dis = !!o.disabled, dn = pressed(id) && !dis, r = Math.min(6, h * 0.2);
    let fill, stroke, color = COL.text;
    if (o.primary) { fill = dis ? vgrad(y, y + h, '#7a3a2c', '#5e2c22') : vgrad(y, y + h, dn ? '#c8452c' : '#e2573a', dn ? '#a83520' : '#c23f27'); stroke = dis ? '#5a2a20' : '#f08a6a'; color = dis ? '#cfa596' : '#fff3e4'; }
    else if (o.tone === 'dmg' && !dis) { fill = vgrad(y, y + h, '#4a2a20', '#33201a'); stroke = '#c0553d'; }
    else if (o.tone === 'rate' && !dis) { fill = vgrad(y, y + h, '#22384a', '#1c2b38'); stroke = '#4a86ad'; }
    else { fill = vgrad(y, y + h, dn ? '#2a211a' : '#3a2e24', dn ? '#221b15' : '#2a211a'); stroke = o.on ? COL.gold : '#6d5a45'; if (o.on) color = COL.gold; if (dis) color = COL.muted; }
    if (o.primary && !dis) box(x, y + 2, w, h, r, '#7a2416');
    box(x, y + (dn ? 1 : 0), w, h, r, fill, stroke, 1);
    if (dis && !o.primary) { ctx.globalAlpha = 0.6; }
    if (label) txt(label, x + w / 2, y + h / 2 + (dn ? 1 : 0) + 0.5, o.size || L.r(14), color, { align: 'center', maxW: w - 8, bold: !!o.primary });
    ctx.globalAlpha = 1;
    if (fn && !dis) hit(x, y, w, h, fn, id); else hit(x, y, w, h, function () { if (o.deny) o.deny(); }, id);
  }

  /* ---------- 提示条 ---------- */
  function say(msg, warn, ms) { toast = { msg: msg, warn: !!warn, until: now + (ms || 1800) / 1000 }; }

  /* ---------- 开局 ---------- */
  function startLevel(n) {
    G = new SIM.Game(n, { portrait: true });
    shopSel = null; towerSel = null; pending = null; clearTimeout(endTimer); paused = false; acc = 0; endOpen = false; end = null;
    V.setGame(G); V.fit(L.cell, Math.min(2.5, L.dpr));
  }
  function banner() { V.showBanner('level', G.info.name, '第' + D.cnNum(G.level) + '难 · ' + SC.THEMES[G.info.theme].label + ' · 妖王 ' + G.info.boss, 2.4); }
  function unlockedMax() { return store.all ? 81 : Math.min(81, store.unlocked); }

  /* ---------- 顶部两行 ---------- */
  function drawTop() {
    const r = L.r, y = L.titleY, h = L.titleH, bw = r(74);
    // 难簿
    const dn = pressed('book');
    box(L.pad, y, bw, h, h / 2, dn ? '#2a211a' : 'rgba(45,36,29,.9)', '#6d5a45', 1);
    icon('book', L.pad + r(20), y + h / 2, r(18), COL.text); txt('选关', L.pad + r(34), y + h / 2 + 0.5, r(14), COL.text);
    hit(L.pad, y, bw, h, function () { openBook(G.level); }, 'book');
    // 关名
    const tx = L.pad + bw + r(10), tw = L.titleR - tx;
    // 游戏名放在最显眼处，任何一张截图里都认得出是哪个游戏；关卡名作副题
    txt(TITLE, tx, y + h * 0.34, Math.min(r(20), h * 0.6), COL.gold, { glyph: true, maxW: tw });
    txt('第' + D.cnNum(G.level) + '难 · ' + G.info.name, tx, y + h * 0.84, Math.min(r(11), h * 0.34), COL.muted, { maxW: tw });

    // 生命、金币、波次
    const hy = L.hudY, hh = L.hudH, bs = hh, g = r(5), bx0 = L.W - L.pad - bs * 3 - g * 2, sw = (bx0 - g - L.pad - g * 2) / 3;
    const low = G.lives <= 5 && !G.over();
    const stat = function (i, ic, val, col) {
      const x = L.pad + i * (sw + g);
      const flash = i === 0 && hudHit > 0;
      box(x, hy, sw, hh, 5, flash ? 'rgba(122,36,22,' + Math.min(1, hudHit * 3) + ')' : COL.ink, i === 0 && low ? COL.cinnabar : COL.line, i === 0 && low ? 1.5 + Math.sin(now * 6) * 0.5 : 1);
      if (flash) box(x, hy, sw, hh, 5, null, COL.cinnabar, 1.5);
      if (ic === 'coin') coin(x + r(15), hy + hh / 2, r(8)); else icon(ic, x + r(15), hy + hh / 2, r(17));
      txt(val, x + sw - r(8), hy + hh / 2 + (i === 2 ? -r(2) : 0.5), r(17), col, { align: 'right', bold: true, maxW: sw - r(32) });
      return x;
    };
    stat(0, 'heart', String(G.lives), '#f08a72');
    stat(1, 'coin', String(Math.floor(G.gold)), COL.gold);
    const wx = stat(2, 'flag', Math.max(0, G.waveIdx + 1) + '/' + G.waves.length, '#8cc3e3');
    const wv = G.waveIdx >= 0 ? G.waves[G.waveIdx] : null, prog = wv ? Math.min(1, G.waveKilled / wv.total) : 0;
    box(wx + r(6), hy + hh - r(6), sw - r(12), r(3), 1.5, '#33291f');
    if (prog > 0) box(wx + r(6), hy + hh - r(6), (sw - r(12)) * prog, r(3), 1.5, COL.azurite);

    // 倍速、暂停、音效
    const sq = function (i, id, on, fn, draw) {
      const x = bx0 + i * (bs + g), dn2 = pressed(id);
      box(x, hy, bs, hh, 5, vgrad(hy, hy + hh, dn2 ? '#2a211a' : '#3a2e24', '#2a211a'), on ? COL.gold : '#6d5a45', 1);
      draw(x + bs / 2, hy + hh / 2, on ? COL.gold : COL.text);
      hit(x, hy, bs, hh, fn, id);
    };
    sq(0, 'speed', speed > 1, function () { speed = speed === 1 ? 2 : speed === 2 ? 3 : 1; }, function (cx, cy, c) { txt(speed + '×', cx, cy + 0.5, r(15), c, { align: 'center', bold: true }); });
    sq(1, 'pause', paused, function () { paused = !paused; }, function (cx, cy, c) { icon(paused ? 'play' : 'pause', cx, cy, r(17), c); });
    sq(2, 'sound', false, function () { store.sound = !store.sound; save(); if (store.sound) { SFX.unlock(); snd('build'); } }, function (cx, cy) { icon(store.sound ? 'sound' : 'mute', cx - (store.sound ? r(1) : 0), cy, r(17), store.sound ? COL.text : COL.muted); });
  }

  /* ---------- 战场 ---------- */
  function drawStage() {
    const x = L.bx, y = L.by, w = L.bw, h = L.bh;
    box(x - 5, y - 5, w + 10, h + 10, 6, '#0e0b09', '#6d5535', 1);
    ctx.drawImage(V.canvas, x, y, w, h);
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(219,168,67,.55)'; ctx.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3);
    hit(x, y, w, h, function (px, py) {
      tap({ x: clamp(Math.floor((px - x) / L.cell), 0, G.W - 1), y: clamp(Math.floor((py - y) / L.cell), 0, G.H - 1) });
    });
    if (toast && toast.until > now) {
      const a = Math.min(1, (toast.until - now) / 0.25), fs = L.r(13);
      ctx.font = font(fs); const tw = ctx.measureText(toast.msg).width + L.r(24), th = L.r(28), tx = x + (w - tw) / 2, ty = y + h - th - L.r(10);
      ctx.globalAlpha = a; box(tx, ty, tw, th, th / 2, 'rgba(20,14,10,.92)', toast.warn ? COL.cinnabar : COL.gold, 1);
      txt(toast.msg, x + w / 2, ty + th / 2 + 0.5, fs, toast.warn ? '#ffb7a6' : COL.text, { align: 'center' }); ctx.globalAlpha = 1;
    }
  }
  function tap(p) {
    if (G.over()) return;
    const t = G.grid[p.x + ',' + p.y];
    if (t) { towerSel = towerSel === t ? null : t; shopSel = null; pending = null; return; }
    if (!shopSel) { towerSel = null; return; }
    if (!G.canBuild(p.x, p.y)) { say('此处不可安放', true, 1000); snd('deny'); pending = null; return; }
    if (G.gold < shopSel.cost) { say('金币不足，还差 ' + (shopSel.cost - Math.floor(G.gold)), true, 1200); snd('deny'); return; }
    if (!(pending && pending.x === p.x && pending.y === p.y)) { pending = p; say('再点一次确认安放', false, 1200); return; }
    G.build(shopSel.id, p.x, p.y); pending = null;
    if (G.gold < shopSel.cost) shopSel = null;
  }

  /* ---------- 波次行 ---------- */
  function drawWaveRow() {
    const r = L.r, y = L.waveY, h = L.waveH, g = L.gap, skW = r(88), x0 = L.pad, w0 = L.W - L.pad * 2 - (skW + g) * 2;
    let label, dis = false;
    if (G.state === 'prep') label = '放妖出洞 · 第一波';
    else if (G.waveIdx >= G.waves.length - 1) { label = '决战 ' + G.info.boss; dis = true; }
    else if (G.state === 'between') label = '提前召唤 +' + G.earlyBonus() + '金（' + Math.ceil(G.countdown) + '秒）';
    else if (G.spawnQ.length === 0) label = '提前召唤 +' + G.earlyBonus() + '金';
    else { label = '第' + D.cnNum(G.waveIdx + 1) + '波 出洞中'; dis = true; }
    if (G.over()) dis = true;
    button('wave', x0, y, w0, h - 2, label, { primary: true, disabled: dis, size: r(15) }, function () { if (paused) paused = false; G.callNext(); });
    ['ding', 'hao'].forEach(function (id, i) {
      const sk = G.skills[id], off = sk.cd > 0 || G.state === 'prep' || G.over(), x = x0 + w0 + g + i * (skW + g), dn = pressed(id) && !off;
      box(x, y, skW, h, 6, vgrad(y, y + h, dn ? '#30261c' : '#3d3023', '#2a211a'), off ? '#5a4b3a' : COL.gold, off ? 1 : 1.5);
      ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, skW, h, 6); ctx.clip();
      if (sk.cd > 0) { ctx.fillStyle = COL.gold; ctx.fillRect(x, y + h - 3, skW * (1 - sk.cd / sk.max), 3); }
      ctx.restore();
      img(A.icon(id, res(r(34))), x + r(20), y + h / 2, r(34), off ? 0.45 : 1);
      txt(id === 'ding' ? '定身法' : '身外身', x + r(38), y + h / 2 + 0.5, r(14), off ? COL.muted : '#f6d57a', { maxW: skW - r(42) });
      hit(x, y, skW, h, function () { if (!off) G.useSkill(id); else if (sk.cd > 0) say('神通回气中，还要 ' + Math.ceil(sk.cd) + ' 秒', false, 900); }, id);
    });
  }

  /* ---------- 详情条 ---------- */
  function fmt(n, d) { return (Math.round(n * Math.pow(10, d)) / Math.pow(10, d)).toString(); }
  function pips(x, y, n, col) {
    const r = L.r, max = D.UPGRADE.max;
    for (let i = 0; i < max; i++) {
      ctx.beginPath(); ctx.arc(x + i * r(9) + r(3.5), y, r(3), 0, TAU);
      if (i < n) { ctx.fillStyle = col; ctx.fill(); } else { ctx.lineWidth = 1; ctx.strokeStyle = col; ctx.globalAlpha = 0.6; ctx.stroke(); ctx.globalAlpha = 1; }
    }
    return max * r(9);
  }
  function act(a) {
    if (!towerSel) return;
    if (a === 'dmg' || a === 'rate') { if (!G.upgrade(towerSel, a)) { snd('deny'); if (isFinite(G.upCost(towerSel, a))) say('金币不足', true, 900); } }
    else if (a === 'mode') towerSel.mode = MODE_ORDER[(MODE_ORDER.indexOf(towerSel.mode) + 1) % MODE_ORDER.length];
    else if (a === 'sell') { G.sell(towerSel); towerSel = null; }
  }
  function drawDetail() {
    const r = L.r, x = L.pad, y = L.detY, w = L.W - L.pad * 2, h = L.detH, ix = x + r(10), iw = w - r(20);
    box(x, y, w, h, 5, COL.ink, COL.line, 1);
    if (towerSel) {
      const t = towerSel, cd = G.upCost(t, 'dmg'), cr = G.upCost(t, 'rate'), y1 = y + r(17);
      let cx = ix + txt(t.def.name, ix, y1, r(19), COL.text, { glyph: true }) + r(10);
      cx += txt('伤害', cx, y1 + 1, r(12), COL.muted) + r(4);
      cx += txt(fmt(G.tDmg(t), 1), cx, y1 + 1, r(13), COL.text, { bold: true }) + r(5);
      cx += pips(cx, y1 + 1, t.dmgLv, '#e0745c') + r(6);
      cx += txt('间隔', cx, y1 + 1, r(12), COL.muted) + r(4);
      cx += txt(fmt(G.tCd(t), 2) + '秒', cx, y1 + 1, r(13), COL.text, { bold: true }) + r(5);
      if (cx + D.UPGRADE.max * r(9) <= ix + iw) pips(cx, y1 + 1, t.rateLv, '#6aa9d1');
      const g = r(6), bw = (iw - g * 3) / 4, by = y + h - r(34), bh = r(28);
      button('dmg', ix, by, bw, bh, isFinite(cd) ? '伤害 ' + cd : '伤害已满', { tone: 'dmg', disabled: G.gold < cd, size: r(13), deny: function () { if (isFinite(cd)) { say('金币不足', true, 900); snd('deny'); } } }, function () { act('dmg'); });
      button('rate', ix + (bw + g), by, bw, bh, isFinite(cr) ? '射速 ' + cr : '射速已满', { tone: 'rate', disabled: G.gold < cr, size: r(13), deny: function () { if (isFinite(cr)) { say('金币不足', true, 900); snd('deny'); } } }, function () { act('rate'); });
      button('mode', ix + (bw + g) * 2, by, bw, bh, '目标 ' + MODES[t.mode], { size: r(13) }, function () { act('mode'); });
      button('sell', ix + (bw + g) * 3, by, bw, bh, '卖 +' + G.sellValue(t), { size: r(13) }, function () { act('sell'); });
    } else if (shopSel) {
      const t = shopSel, ps = h - r(8), tx = ix + ps + r(2), tw = iw - ps - r(2);
      img(A.towerFull(t, res(ps), 0), ix + ps / 2 - r(4), y + h / 2, ps);
      const y1 = y + r(16), w1 = txt(t.name, tx, y1, r(19), COL.text, { glyph: true });
      txt(t.owner + ' · ' + t.tag, tx + w1 + r(8), y1 + 1, r(12), COL.muted, { maxW: tw - w1 - r(8) });
      let cx = tx; const y2 = y + r(36);
      [['伤害', String(t.dmg)], ['间隔', t.cd + '秒'], ['射程', String(t.range)]].forEach(function (p) {
        cx += txt(p[0], cx, y2, r(12), COL.muted) + r(4); cx += txt(p[1], cx, y2, r(13), COL.text, { bold: true }) + r(12);
      });
      txt(t.desc, tx, y + r(54), r(12), COL.muted, { maxW: tw });
    } else {
      // 波次预告
      const idx = G.state === 'wave' && G.spawnQ.length ? G.waveIdx : G.waveIdx + 1, lastIdx = G.waves.length - 1, wv = G.waves[Math.min(idx, lastIdx)];
      const label = idx > lastIdx ? '最后一波进行中' : idx === G.waveIdx ? '本波' : idx === lastIdx ? '最后一波' : '下一波';
      const y1 = y + r(22), ps = r(30);
      let cx = ix + txt(label, ix, y1, r(13), COL.muted) + r(10);
      Object.keys(wv.counts).forEach(function (k) {
        if (cx + ps + r(26) > ix + iw) return;
        img(k === 'boss' ? A.boss(G.level, res(ps)) : A.foe(k, res(ps), 0), cx + ps / 2, y1 - r(1), ps);
        cx += ps + r(1); cx += txt('×' + wv.counts[k], cx, y1 + 1, r(13), COL.text) + r(9);
      });
      txt(G.state === 'prep' ? '选一件法宝，点路旁空地安放；布置好后放妖出洞。' : '点已安放的法宝可升级、改目标或卖出。', ix, y + h - r(15), r(12), COL.muted, { maxW: iw });
    }
  }

  /* ---------- 法宝架 ---------- */
  function drawShop() {
    const r = L.r, w = L.cardW, h = L.cardH, y = L.shopY;
    D.TOWERS.forEach(function (t, i) {
      const sel = shopSel === t, poor = G.gold < t.cost, x = L.shopX + i * (w + L.cGap), yy = y - (sel ? r(3) : 0);
      box(x, yy, w, h, 6, vgrad(yy, yy + h, '#34291f', COL.panel2), sel ? '#ffe9a8' : COL.line, sel ? 2 : 1);
      // 法宝本色的一团光
      const gl = ctx.createRadialGradient(x + w / 2, yy + h * 0.36, 0, x + w / 2, yy + h * 0.36, w * 0.62);
      gl.addColorStop(0, t.color); gl.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save(); ctx.beginPath(); ctx.roundRect(x, yy, w, h, 6); ctx.clip(); ctx.globalAlpha = poor ? 0.08 : sel ? 0.42 : 0.24; ctx.fillStyle = gl; ctx.fillRect(x, yy, w, h); ctx.restore(); ctx.globalAlpha = 1;
      const ps = Math.min(w + r(4), h - r(16));
      img(A.towerFull(t, res(ps), 0), x + w / 2, yy + ps / 2 - r(1), ps, poor ? 0.4 : 1);
      const cy = yy + h - r(10), fs = r(12);
      ctx.font = font(fs, true); const tw = ctx.measureText(String(t.cost)).width, cr = r(4.2), tot = cr * 2 + r(2) + tw;
      ctx.globalAlpha = poor ? 0.6 : 1; coin(x + (w - tot) / 2 + cr, cy, cr);
      txt(String(t.cost), x + (w - tot) / 2 + cr * 2 + r(2), cy + 0.5, fs, poor ? '#c27a6a' : COL.gold, { bold: true }); ctx.globalAlpha = 1;
      hit(x, y - r(3), w, h + r(3), function () { shopSel = shopSel === t ? null : t; towerSel = null; pending = null; }, 'card' + i);
    });
  }

  /* ---------- 难簿（选关） ---------- */
  function openBook(sel) { bookOpen = true; if (sel) bookSel = clamp(sel, 1, unlockedMax()); }
  function bossThumb(lv, cx, cy, s, locked) {
    // 头像分批生成，免得第一次翻开难簿时卡一下
    const px = res(s * 1.42), k = lv + '@' + px;
    if (!built[k]) { if (buildBudget <= 0) return false; buildBudget--; built[k] = 1; }
    const sp = A.boss(lv, px);
    if (locked) img(A.darkOf(sp), cx, cy + s * 0.3, s * 1.42, 0.5); else img(sp, cx, cy + s * 0.3, s * 1.42);
    return true;
  }
  function drawBook() {
    const r = L.r, W = L.W, x = L.pad, y = L.sheetTop, w = W - L.pad * 2, h = L.sheetBot - y, p = r(12), max = unlockedMax();
    ctx.fillStyle = 'rgba(10,7,5,.82)'; ctx.fillRect(0, 0, W, L.H);
    hit(0, 0, W, L.H, function () {});
    box(x, y, w, h, 8, vgrad(y, y + h, '#2a2019', '#1c1611'), '#8a6d3b', 1.5);
    box(x + 4, y + 4, w - 8, h - 8, 5, null, 'rgba(219,168,67,.28)', 1);
    // 题头
    const hy = y + p, sealS = r(38);
    // 题头只出现游戏名这一个名字，左边放和小游戏头像一样的唐僧像，不再另写字
    box(x + p, hy, sealS, sealS, 5, vgrad(hy, hy + sealS, '#3f86ad', '#173746'));
    ctx.save(); ctx.beginPath(); ctx.roundRect(x + p, hy, sealS, sealS, 5); ctx.clip(); img(A.monk(res(sealS * 1.05)), x + p + sealS / 2, hy + sealS * 0.57, sealS * 1.05); ctx.restore();
    box(x + p, hy, sealS, sealS, 5, null, COL.gold, 1);
    txt(TITLE, x + p + sealS + r(10), hy + r(13), r(26), COL.gold, { glyph: true, maxW: w - p * 2 - sealS - r(10) - (G && !G.over() && G.state !== 'prep' ? r(104) : 0) });
    txt('沿路安放法宝，护送唐僧西行。妖王压阵，最后出场。', x + p + sealS + r(10), hy + r(33), r(11), COL.muted, { maxW: w - p * 2 - sealS - r(10) });
    const canClose = G && !G.over() && G.state !== 'prep';
    if (canClose) button('bookClose', x + w - p - r(96), hy - r(2), r(96), r(26), '继续当前关', { size: r(12) }, function () { bookOpen = false; });
    // 九九格
    const footH = r(40), headH = sealS + r(10), gg = r(3);
    let cs = Math.floor((w - p * 2 - gg * 8) / 9);
    cs = Math.max(20, Math.min(cs, Math.floor((h - p * 2 - headH - footH - r(178) - gg * 8) / 9)));
    const gw = cs * 9 + gg * 8, gx = x + (w - gw) / 2, gy = hy + headH;
    buildBudget = 7;
    for (let i = 0; i < 81; i++) {
      const lv = i + 1, cx = gx + (i % 9) * (cs + gg), cy = gy + Math.floor(i / 9) * (cs + gg), st = store.stars[lv] || 0, locked = lv > max, sel = lv === bookSel;
      box(cx, cy, cs, cs, 4, locked ? '#16110e' : lv % 9 === 0 ? '#3a2019' : '#2d241d');
      ctx.save(); ctx.beginPath(); ctx.roundRect(cx, cy, cs, cs, 4); ctx.clip();
      bossThumb(lv, cx + cs / 2, cy + cs / 2, cs, locked);
      ctx.fillStyle = vgrad(cy + cs * 0.55, cy + cs, 'rgba(14,10,8,0)', 'rgba(14,10,8,.85)'); ctx.fillRect(cx, cy + cs * 0.55, cs, cs * 0.45);
      ctx.restore();
      txt(String(lv), cx + cs / 2, cy + cs - r(6), r(9.5), locked ? '#7d7062' : COL.text, { align: 'center', bold: true });
      for (let s = 0; s < st; s++) star5(cx + cs / 2 + (s - (st - 1) / 2) * r(7), cy + r(5.5), r(3.4), '#f6cf5a');
      const cur = lv === store.unlocked && !st && !locked;
      box(cx, cy, cs, cs, 4, null, sel ? '#ffe9a8' : cur ? 'rgba(246,213,122,' + (0.55 + 0.4 * Math.sin(now * 4)) + ')' : st ? '#58a88e' : lv % 9 === 0 ? '#8c3a2a' : COL.line, sel ? 2 : 1);
      if (!locked) hit(cx, cy, cs, cs, function () { bookSel = lv; }, 'lv' + lv);
      else hit(cx, cy, cs, cs, function () { say('渡过前一难才能到这里', false, 1000); });
    }
    // 选中的那一难
    const lv = D.LEVELS[bookSel - 1], ab = D.ABILITIES[lv.ability], st = store.stars[lv.no] || 0;
    const dx = x + p, dw = w - p * 2, dTop = gy + cs * 9 + gg * 8 + r(10), dBot = y + h - p - footH;
    let dy = dTop;
    txt('第' + D.cnNum(lv.no) + '难' + (lv.no % 9 === 0 ? ' · 逢九大难，妖王更强、多一波' : ''), dx, dy + r(7), r(12), COL.muted, { maxW: dw - (st ? r(50) : 0) });
    for (let s = 0; s < st; s++) star5(dx + dw - r(8) - s * r(14), dy + r(7), r(6), '#f6cf5a');
    dy += r(18);
    const goW = r(92), goH = r(38);
    txt(lv.name, dx, dy + goH / 2, r(30), COL.text, { glyph: true, maxW: dw - goW - r(10) });
    const again = G && G.level === lv.no && G.state !== 'prep' && !G.over();
    button('go', dx + dw - goW, dy, goW, goH - 2, again ? '重新开战' : '开战', { primary: true, size: r(16) }, function () { SFX.unlock(); bookOpen = false; startLevel(bookSel); banner(); });
    dy += goH + r(6);
    // 余下的高度按内容紧要程度分：妖王必留，其次故事，再次出没妖怪
    const bossH = r(54), metaH = r(20), foeH = r(30), left = dBot - dy - bossH - metaH - r(8);
    const storyLines = clamp(Math.floor((left - (left >= foeH + r(40) ? foeH : 0)) / r(19)), 0, 3);
    if (storyLines > 0) dy += para(lv.story, dx, dy, dw, r(13), r(19), storyLines, '#d9cdb6') + r(6);
    box(dx, dy, dw, bossH, 5, COL.ink, COL.line, 1);
    const ms = bossH - r(10), mx = dx + r(8) + ms / 2, my = dy + bossH / 2;
    A.el(ctx, mx, my, ms / 2 + 2, ms / 2 + 2, '#1b120c');
    const mg = ctx.createRadialGradient(mx, my - ms * 0.2, 0, mx, my, ms / 2); mg.addColorStop(0, '#b3261a'); mg.addColorStop(1, '#4a120c');
    A.el(ctx, mx, my, ms / 2, ms / 2, mg);
    ctx.save(); ctx.beginPath(); ctx.arc(mx, my, ms / 2, 0, TAU); ctx.clip(); img(A.boss(lv.no, res(ms * 1.5)), mx, my + ms * 0.32, ms * 1.5); ctx.restore();
    ctx.lineWidth = 1.5; ctx.strokeStyle = COL.gold; ctx.beginPath(); ctx.arc(mx, my, ms / 2, 0, TAU); ctx.stroke();
    const bx = dx + ms + r(18), bw = dw - ms - r(26);
    txt('妖王 · ' + lv.boss, bx, dy + r(13), r(14), '#f6d57a', { bold: true, maxW: bw });
    para(ab.name + '：' + ab.desc, bx, dy + r(24), bw, r(11.5), r(15), 2, COL.muted);
    dy += bossH + r(8);
    txt('地貌 ' + D.THEMES[lv.theme].name + '　波次 ' + SIM.waveCount(lv.no) + '　起始金币 ' + SIM.startGold(lv.no) + '　生命 ' + SIM.TUNE.lives, dx, dy + r(7), r(12), COL.muted, { maxW: dw });
    dy += metaH;
    if (dBot - dy >= foeH) {
      let fx = dx; const fs = r(28);
      Object.keys(D.ENEMIES).forEach(function (k) {
        if (k === 'boss' || D.ENEMIES[k].from > lv.no || fx + fs > dx + dw) return;
        img(A.foe(k, res(fs), 0), fx + fs / 2, dy + fs / 2, fs); fx += fs + r(4);
      });
    }
    // 页脚：进度与全部解锁
    const fy = y + h - p - footH + r(8), done = Object.keys(store.stars).length, total = Object.keys(store.stars).reduce(function (s, k) { return s + store.stars[k]; }, 0);
    ctx.fillStyle = COL.line; ctx.fillRect(dx, fy - r(6), dw, 1);
    box(dx, fy + r(11), r(70), r(5), 2.5, '#33291f'); if (done) box(dx, fy + r(11), r(70) * done / 81, r(5), 2.5, COL.gold);
    txt('已渡 ' + done + ' / 81 难' + (done ? ' · ' + total + ' 星' : ''), dx + r(78), fy + r(14), r(12), COL.muted);
    const ck = r(16), cw = r(104), ckx = dx + dw - cw;
    box(ckx, fy + r(6), ck, ck, 3, store.all ? COL.gold : COL.ink, store.all ? COL.gold : '#6d5a45', 1);
    if (store.all) { ctx.lineWidth = 2; ctx.strokeStyle = '#1b120c'; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(ckx + ck * 0.24, fy + r(6) + ck * 0.52); ctx.lineTo(ckx + ck * 0.44, fy + r(6) + ck * 0.72); ctx.lineTo(ckx + ck * 0.78, fy + r(6) + ck * 0.3); ctx.stroke(); }
    txt('解锁全部关卡', ckx + ck + r(5), fy + r(14), r(12), COL.text);
    hit(ckx - r(6), fy - r(2), cw + r(12), r(32), function () { store.all = !store.all; save(); if (bookSel > unlockedMax()) bookSel = unlockedMax(); }, 'all');
  }

  /* ---------- 胜负 ---------- */
  function onWin() {
    const st = G.stars();
    if (!(store.stars[G.level] >= st)) store.stars[G.level] = st;
    if (G.level >= store.unlocked) store.unlocked = Math.min(81, G.level + 1);
    save(); snd('win');
    const g = G; clearTimeout(endTimer); endTimer = setTimeout(function () { if (G === g) { endOpen = true; end = { win: true, t: now, stars: st }; } }, 900);
  }
  function onLose() { snd('lose'); const g = G; clearTimeout(endTimer); endTimer = setTimeout(function () { if (G === g) { endOpen = true; end = { win: false, t: now, stars: 0 }; } }, 600); }
  function drawEnd() {
    const r = L.r, W = L.W, H = L.H, win = end.win, final = win && G.level === 81, age = now - end.t, pop = Math.min(1, age / 0.25), ease = 1 - Math.pow(1 - pop, 3);
    ctx.fillStyle = 'rgba(10,7,5,' + 0.78 * pop + ')'; ctx.fillRect(0, 0, W, H);
    hit(0, 0, W, H, function () {});
    const w = Math.min(W - L.pad * 2, r(340)), p = r(18);
    ctx.font = font(r(14));
    const text = win ? (final ? '九九归真，八十一难尽数渡过。师徒四人取得真经，径回东土，五圣成真。' : G.info.boss + '已被降伏，师徒继续西行。')
      : '唐僧被妖怪掳去，倒在第' + D.cnNum(Math.max(1, G.waveIdx + 1)) + '波。重整法宝，再来一回。';
    let lines = wrap(text, w - p * 2, r(14));
    // 多行时收窄一点重排，免得最后一行只剩一两个字
    for (let mw = w - p * 2 - r(12); lines.length > 1 && mw > r(120); mw -= r(12)) { const t = wrap(text, mw, r(14)); if (t.length > lines.length) break; lines = t; }
    const h = p * 2 + r(20) + r(118) + r(56) + (win ? r(40) : 0) + lines.length * r(21) + r(10) + r(52) + r(46);
    const x = (W - w) / 2, y = Math.max(L.sheetTop, (H - h) / 2) + (1 - ease) * r(18);
    ctx.globalAlpha = pop;
    box(x, y, w, h, 8, vgrad(y, y + h, '#2a2019', '#1c1611'), win ? '#8a6d3b' : '#7a2e22', 1.5);
    box(x + 4, y + 4, w - 8, h - 8, 5, null, win ? 'rgba(219,168,67,.3)' : 'rgba(207,74,48,.35)', 1);
    let cy = y + p;
    txt(TITLE + ' · 第' + D.cnNum(G.level) + '难 ' + G.info.name, W / 2, cy + r(8), r(13), COL.muted, { align: 'center', maxW: w - p * 2 }); cy += r(20);
    // 徽章：胜利是唐僧，背后金光旋转；失败是妖王
    const ms = r(92), mx = W / 2, my = cy + r(59);
    if (win) {
      ctx.save(); ctx.translate(mx, my); ctx.rotate(age * 0.35);
      for (let i = 0; i < 12; i++) {
        ctx.rotate(TAU / 12);
        const g = ctx.createLinearGradient(0, 0, ms * 1.1, 0); g.addColorStop(0.3, 'rgba(246,213,122,.4)'); g.addColorStop(1, 'rgba(246,213,122,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ms * 1.1, -ms * 0.13); ctx.lineTo(ms * 1.1, ms * 0.13); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    A.el(ctx, mx, my, ms / 2 + 3, ms / 2 + 3, '#1b120c');
    const mg = ctx.createRadialGradient(mx, my - ms * 0.2, 0, mx, my, ms / 2);
    mg.addColorStop(0, win ? '#f0c85a' : '#b3261a'); mg.addColorStop(1, win ? '#8a6420' : '#4a120c');
    A.el(ctx, mx, my, ms / 2, ms / 2, mg);
    img(win ? A.monk(res(ms * 1.2)) : A.boss(G.level, res(ms * 1.2)), mx, my - ms * 0.06, ms * 1.2);
    ctx.lineWidth = 2; ctx.strokeStyle = win ? COL.gold : '#e0745c'; ctx.beginPath(); ctx.arc(mx, my, ms / 2 + 1, Math.PI * 0.12, Math.PI * 0.88); ctx.stroke();
    cy += r(118);
    txt(win ? (final ? '功德圆满' : '此难已渡') : '取经受阻', W / 2, cy + r(24), r(44), win ? COL.gold : '#f08a72', { glyph: true, align: 'center', maxW: w - p * 2 }); cy += r(56);
    if (win) {
      for (let i = 0; i < 3; i++) {
        const k = clamp((age - 0.35 - i * 0.18) / 0.3, 0, 1), s = k < 1 ? k * (1.6 - 0.6 * k) : 1;
        if (i < end.stars) { if (k > 0) star5(W / 2 + (i - 1) * r(40), cy + r(14), r(15) * s, '#f6cf5a'); }
        else star5(W / 2 + (i - 1) * r(40), cy + r(14), r(15), '#4b3d31');
      }
      cy += r(40);
    }
    lines.forEach(function (ln, i) { txt(ln, W / 2, cy + r(10) + i * r(21), r(14), COL.text, { align: 'center' }); }); cy += lines.length * r(21) + r(10);
    const m = Math.floor(G.time / 60), s = Math.floor(G.time % 60);
    [['剩余生命', G.lives + '/' + G.maxLives], ['降妖', String(G.stats.kills)], ['用时', m + ':' + (s < 10 ? '0' : '') + s]].forEach(function (pair, i) {
      const sx = W / 2 + (i - 1) * (w - p * 2) / 3;
      txt(pair[0], sx, cy + r(8), r(12), COL.muted, { align: 'center' }); txt(pair[1], sx, cy + r(31), r(20), COL.text, { align: 'center', bold: true });
    });
    cy += r(52);
    ctx.globalAlpha = 1;
    if (pop < 1) return;
    const next = win && !final, n = next ? 3 : 2, g = r(8), bw = (w - p * 2 - g * (n - 1)) / n, bh = r(38); let bx = x + p;
    if (next) { button('next', bx, cy, bw, bh - 2, '下一难', { primary: true, size: r(15) }, function () { startLevel(Math.min(81, G.level + 1)); banner(); }); bx += bw + g; }
    button('again', bx, cy, bw, bh - (next ? 0 : 2), win ? '再战此难' : '重新开始', { primary: !next, size: r(15) }, function () { startLevel(G.level); }); bx += bw + g;
    button('toBook', bx, cy, bw, bh, '返回选关', { size: r(15) }, function () { const lv = G.state === 'won' ? G.level + 1 : G.level; endOpen = false; end = null; openBook(lv); });
  }

  /* ---------- 触摸 ---------- */
  function onTouch(x, y) {
    if (SFX) SFX.unlock();
    for (let i = hits.length - 1; i >= 0; i--) {
      const h = hits[i];
      if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) { if (h.id) press = { id: h.id, t: now }; h.fn(x, y); return; }
    }
    if (!bookOpen && !endOpen) { shopSel = null; towerSel = null; pending = null; }
  }

  /* ---------- 主循环 ---------- */
  const STEP = 1 / 60;
  function frame() {
    const ts = Date.now(), dt = Math.min(0.1, Math.max(0, (ts - lastT) / 1000)); lastT = ts; now = (ts - T0) / 1000;
    if (!paused && !bookOpen && !endOpen) {
      acc += dt * speed;
      let n = 0;
      while (acc >= STEP && n < 12) { G.step(STEP); acc -= STEP; n++; if (G.over()) break; }
      if (n >= 12) acc = 0;
      V.drain();
    }
    V.tick(dt, { speed: speed, paused: paused, bookOpen: bookOpen, endOpen: endOpen });
    if (hudHit > 0) hudHit = Math.max(0, hudHit - dt);
    if (towerSel && G.towers.indexOf(towerSel) < 0) towerSel = null;
    V.render(now, { shopSel: shopSel, towerSel: towerSel, pending: pending, veil: paused && !bookOpen && !endOpen });

    ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    ctx.globalAlpha = 1; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
    ctx.fillStyle = vgrad(0, L.H, '#1d1713', COL.ink); ctx.fillRect(0, 0, L.W, L.H);
    ctx.fillStyle = vgrad(L.waveY - L.gap, L.H, '#241c16', '#1b1511'); ctx.fillRect(0, L.waveY - L.gap, L.W, L.H);
    ctx.fillStyle = '#6d5535'; ctx.fillRect(0, L.waveY - L.gap, L.W, 1);
    hits = [];
    drawTop(); drawStage(); drawWaveRow(); drawDetail(); drawShop();
    if (bookOpen) drawBook();
    if (endOpen && end) drawEnd();
    if (bookOpen && toast && toast.until > now) { // 难簿盖住了战场，提示改画在页脚上方
      const fs = L.r(13); ctx.font = font(fs); const tw = ctx.measureText(toast.msg).width + L.r(24), th = L.r(28);
      box((L.W - tw) / 2, L.sheetBot - L.r(84), tw, th, th / 2, 'rgba(20,14,10,.95)', COL.gold, 1); txt(toast.msg, L.W / 2, L.sheetBot - L.r(84) + th / 2, fs, COL.text, { align: 'center' });
    }
    requestAnimationFrame(frame);
  }

  /* ---------- 启动 ---------- */
  function boot() {
    load();
    const fam = ENV.loadFont(FONT_FILE);
    if (fam) GLYPH_FONT = '"' + fam + '",' + GLYPH_FONT;
    SFX = root.TD_SFX.create({ enabled: function () { return store.sound; }, context: ENV.audioContext });
    V = root.TD_VIEW.create({
      canvas: A.newCanvas(8, 8), glyphFont: GLYPH_FONT, uiFont: UI_FONT, snd: snd,
      on: function (type, e) {
        if (type === 'won') onWin();
        else if (type === 'lost') onLose();
        else if (type === 'leak') { hudHit = 0.35; ENV.vibrate(e && e.boss); }
      }
    });
    layout();
    bookSel = clamp(store.unlocked || 1, 1, unlockedMax());
    startLevel(bookSel); bookOpen = true;
    ENV.onTouchStart(onTouch);
    ENV.onResize(function () { layout(); V.fit(L.cell, Math.min(2.5, L.dpr)); });
    ENV.onShow(function () { lastT = Date.now(); });
    ENV.share(TITLE + '：安放法宝，护送唐僧西行');
    lastT = Date.now();
    requestAnimationFrame(frame);
  }

  root.TD_UI = {
    boot: boot,
    // 供自动化检查使用
    debug: { game: function () { return G; }, layout: function () { return L; }, hits: function () { return hits; }, start: function (n) { bookOpen = false; startLevel(n); }, state: function () { return { bookOpen: bookOpen, endOpen: endOpen, paused: paused, speed: speed, shop: shopSel && shopSel.id, tower: !!towerSel, store: store }; } }
  };
})(GameGlobal);
