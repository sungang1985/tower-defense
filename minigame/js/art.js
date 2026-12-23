/* 由 tools/build-minigame.js 从 js/art.js 复制，请改源文件 */
/* 西游八十一难塔防 · 造型：法宝、妖怪、妖王、唐僧
   所有形象在单位坐标（约 ±1.2）内用路径绘制，再统一描一圈墨线，缓存成贴图。 */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, INK = '#1b120c', GOLD = '#e2b04a';

  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = n >> 8 & 255, b = n & 255;
    if (k >= 0) { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
    else { r *= 1 + k; g *= 1 + k; b *= 1 + k; }
    return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')';
  }

  /* ---------- 画笔 ---------- */
  function el(c, x, y, rx, ry, f, rot) { c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, TAU); c.fillStyle = f; c.fill(); }
  function pg(c, p, f) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fillStyle = f; c.fill(); }
  function ln(c, p, w, col) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.lineWidth = w; c.strokeStyle = col; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); }
  function rr(c, x, y, w, h, r, f) {
    c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
    c.fillStyle = f; c.fill();
  }
  function arc(c, x, y, r, a0, a1, w, col) { c.beginPath(); c.arc(x, y, r, a0, a1); c.lineWidth = w; c.strokeStyle = col; c.lineCap = 'round'; c.stroke(); }
  function star(c, x, y, r, col) { pg(c, [x, y - r, x + r * 0.22, y - r * 0.22, x + r, y, x + r * 0.22, y + r * 0.22, x, y + r, x - r * 0.22, y + r * 0.22, x - r, y, x - r * 0.22, y - r * 0.22], col); }

  /* ---------- 贴图缓存 ---------- */
  const cache = new Map();
  /* 画布由宿主提供：网页用 <canvas>，微信小游戏用 wx.createCanvas() */
  function newCanvas(w, h) {
    const env = root.TD_ENV, cv = env && env.createCanvas ? env.createCanvas() : document.createElement('canvas');
    cv.width = w; cv.height = h === undefined ? w : h; return cv;
  }
  /* 个别运行环境缺 ellipse / roundRect，取上下文时补齐 */
  function ctx2d(cv) {
    const c = cv.getContext('2d');
    if (!c.ellipse) c.ellipse = function (x, y, rx, ry, rot, a0, a1, ccw) { this.save(); this.translate(x, y); this.rotate(rot || 0); this.scale(rx, ry); this.arc(0, 0, 1, a0, a1, !!ccw); this.restore(); };
    if (!c.roundRect) c.roundRect = function (x, y, w, h, r) {
      r = Math.max(0, Math.min(typeof r === 'number' ? r : 0, w / 2, h / 2));
      this.moveTo(x + r, y); this.lineTo(x + w - r, y); this.arcTo(x + w, y, x + w, y + r, r); this.lineTo(x + w, y + h - r); this.arcTo(x + w, y + h, x + w - r, y + h, r);
      this.lineTo(x + r, y + h); this.arcTo(x, y + h, x, y + h - r, r); this.lineTo(x, y + r); this.arcTo(x, y, x + r, y, r); this.closePath();
    };
    return c;
  }
  function mk(S) { return newCanvas(S, S); }
  /* 画贴图用的两张草稿画布按尺寸复用，少建原生画布 */
  const scratch = {}; let depth = 0;   // 贴图里再画贴图时，各层用各自的草稿
  function tmp(tag, px) { const k = tag + px; let cv = scratch[k]; if (!cv) cv = scratch[k] = mk(px); else cv.width = px; return cv; }
  function sprite(key, px, draw, outline) {
    px = Math.max(8, Math.round(px));
    const k = key + '@' + px;
    let s = cache.get(k);
    if (s) return s;
    const lv = depth++, a = tmp('a' + lv + '_', px), ac = ctx2d(a);
    ac.translate(px / 2, px / 2); ac.scale(px / 2.6, px / 2.6); ac.lineCap = 'round'; ac.lineJoin = 'round';
    try { draw(ac); } finally { depth--; }
    const out = mk(px), oc = ctx2d(out);
    if (outline !== 0) {
      const sil = tmp('s' + lv + '_', px), sc = ctx2d(sil);
      sc.drawImage(a, 0, 0); sc.globalCompositeOperation = 'source-in'; sc.fillStyle = INK; sc.fillRect(0, 0, px, px);
      const ow = Math.max(1, px * 0.02 * (outline || 1));
      for (let i = 0; i < 12; i++) { const an = i / 12 * TAU; oc.drawImage(sil, Math.cos(an) * ow, Math.sin(an) * ow); }
    }
    oc.drawImage(a, 0, 0);
    s = { cv: out, size: px, flash: null, dark: null };
    cache.set(k, s);
    return s;
  }
  function flashOf(s) {
    if (!s.flash) {
      const f = mk(s.size), fc = ctx2d(f);
      fc.drawImage(s.cv, 0, 0); fc.globalCompositeOperation = 'source-atop'; fc.fillStyle = 'rgba(255,255,255,.72)'; fc.fillRect(0, 0, s.size, s.size);
      s.flash = f;
    }
    return s.flash;
  }
  /* 压暗的剪影：妖怪还在洞里时盖在身上 */
  function darkOf(s) {
    if (!s.dark) {
      const f = mk(s.size), fc = ctx2d(f);
      fc.drawImage(s.cv, 0, 0); fc.globalCompositeOperation = 'source-atop'; fc.fillStyle = '#0e0908'; fc.fillRect(0, 0, s.size, s.size);
      s.dark = f;
    }
    return s.dark;
  }
  function clearCache() { cache.clear(); }

  /* =====================================================================
     人形造型器：头大身小，耳、角、口鼻、纹饰、冠帽、兵器、背饰可自由组合
     ===================================================================== */
  const HY = -0.34; // 头心

  function drawBack(c, o) {
    const b = o.back;
    if (!b) return;
    if (b === 'cape') { pg(c, [-0.4, 0.1, -0.86, 0.94, 0.86, 0.94, 0.4, 0.1], o.capeC || '#8c1c13'); pg(c, [-0.4, 0.1, -0.86, 0.94, -0.6, 0.94, -0.3, 0.2], shade(o.capeC || '#8c1c13', 0.2)); }
    else if (b === 'wings') {
      const wc = o.wingC || GOLD;
      [-1, 1].forEach(function (s) {
        c.beginPath(); c.moveTo(s * 0.25, 0.05); c.quadraticCurveTo(s * 0.7, -0.95, s * 1.2, -0.75);
        c.lineTo(s * 1.02, -0.42); c.lineTo(s * 1.14, -0.3); c.lineTo(s * 0.92, -0.05); c.lineTo(s * 1.0, 0.1);
        c.lineTo(s * 0.76, 0.3); c.lineTo(s * 0.8, 0.46); c.lineTo(s * 0.3, 0.55); c.closePath(); c.fillStyle = wc; c.fill();
        ln(c, [s * 0.35, 0.05, s * 0.98, -0.42], 0.035, shade(wc, -0.35)); ln(c, [s * 0.35, 0.15, s * 0.9, -0.06], 0.035, shade(wc, -0.35)); ln(c, [s * 0.35, 0.28, s * 0.74, 0.28], 0.035, shade(wc, -0.35));
      });
    } else if (b === 'legs') {
      const lc = o.legC || '#2a1a2e';
      [-1, 1].forEach(function (s) { for (let i = 0; i < 3; i++) ln(c, [s * 0.3, 0.25 + i * 0.12, s * (0.85 + i * 0.05), -0.25 + i * 0.3, s * (1.12 - i * 0.02), 0.25 + i * 0.3], 0.1, lc); });
    } else if (b === 'tail') {
      const tc = o.tailC || '#7a3c8c', pts = [[0.42, 0.72], [0.74, 0.55], [0.98, 0.28], [1.08, -0.06], [1.04, -0.4], [0.9, -0.7], [0.68, -0.92]];
      pts.forEach(function (p, i) { el(c, p[0], p[1], 0.17 - i * 0.012, 0.17 - i * 0.012, i % 2 ? shade(tc, 0.18) : tc); });
      pg(c, [0.6, -1.02, 0.78, -0.92, 0.36, -1.18, 0.42, -0.86], '#f2cc6b');
    } else if (b === 'shell') {
      el(c, 0, 0.36, 0.8, 0.68, o.shellC || '#3f5a3a'); el(c, 0, 0.36, 0.66, 0.54, shade(o.shellC || '#3f5a3a', 0.2));
      for (let i = -1; i <= 1; i++) ln(c, [i * 0.34, -0.1, i * 0.42, 0.82], 0.04, shade(o.shellC || '#3f5a3a', -0.35));
      ln(c, [-0.62, 0.2, 0.62, 0.2], 0.04, shade(o.shellC || '#3f5a3a', -0.35)); ln(c, [-0.64, 0.56, 0.64, 0.56], 0.04, shade(o.shellC || '#3f5a3a', -0.35));
    } else if (b === 'flames') {
      [[-0.78, 0.2, 0.3], [0.78, 0.2, 0.3], [-0.6, -0.5, 0.26], [0.6, -0.5, 0.26], [0, -0.9, 0.3], [-0.9, 0.7, 0.22], [0.9, 0.7, 0.22]].forEach(function (f, i) {
        c.beginPath(); c.moveTo(f[0] - f[2], f[1] + f[2]); c.quadraticCurveTo(f[0] - f[2] * 1.2, f[1] - f[2] * 0.4, f[0] * 1.12, f[1] - f[2] * 1.5);
        c.quadraticCurveTo(f[0] + f[2] * 1.2, f[1] - f[2] * 0.4, f[0] + f[2], f[1] + f[2]); c.closePath(); c.fillStyle = i % 2 ? '#f2a53a' : '#e0562f'; c.fill();
      });
    } else if (b === 'heads') {
      const hc = o.headsC || shade(o.skin, -0.12);
      [[-0.86, -0.55], [0.86, -0.55], [-0.62, -0.98], [0.62, -0.98], [-0.98, -0.08], [0.98, -0.08], [-0.24, -1.14], [0.24, -1.14]].forEach(function (p) {
        ln(c, [p[0] * 0.45, p[1] * 0.4 - 0.2, p[0], p[1]], 0.14, shade(hc, -0.2));
        el(c, p[0], p[1], 0.17, 0.16, hc); el(c, p[0] - 0.06, p[1] - 0.02, 0.03, 0.035, '#ffe27a'); el(c, p[0] + 0.06, p[1] - 0.02, 0.03, 0.035, '#ffe27a');
      });
    } else if (b === 'tails') {
      const tc = o.tailC || '#f3efe6';
      [-1.15, -0.6, 0, 0.6, 1.15].forEach(function (a) {
        c.save(); c.translate(0, 0.75); c.rotate(a);
        el(c, 0, -0.75, 0.2, 0.58, tc); el(c, 0, -1.2, 0.12, 0.16, o.tipC || '#e79aa9');
        c.restore();
      });
    } else if (b === 'halo') {
      el(c, 0, HY, 0.92, 0.92, 'rgba(255,225,130,.55)'); arc(c, 0, HY, 0.86, 0, TAU, 0.07, '#f2cc6b');
    } else if (b === 'lotus') {
      for (let i = -3; i <= 3; i++) { c.save(); c.translate(i * 0.22, 0.86); c.rotate(i * 0.22); el(c, 0, -0.06, 0.16, 0.26, i % 2 ? '#f3c5cf' : '#e79aa9'); c.restore(); }
    } else if (b === 'fins') {
      const fc = o.finC || '#e8743a';
      pg(c, [0, -0.95, -0.14, -1.2, 0.08, -1.05, 0.2, -1.22, 0.28, -0.88], fc);
      pg(c, [-0.3, 0.3, -1.0, 0.05, -0.82, 0.42, -1.02, 0.7, -0.4, 0.7], fc); pg(c, [0.3, 0.3, 1.0, 0.05, 0.82, 0.42, 1.02, 0.7, 0.4, 0.7], fc);
    }
  }

  function drawHairBack(c, o) {
    const h = o.hairStyle, hair = o.hair || '#1f1611';
    if (h === 'mane') {
      const m = o.maneC || '#c9882f';
      for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; el(c, Math.cos(a) * 0.7, HY + Math.sin(a) * 0.66, 0.2, 0.2, i % 2 ? m : shade(m, -0.18)); }
      el(c, 0, HY, 0.72, 0.68, m);
    } else if (h === 'wild') {
      const m = o.maneC || '#b3301c', pts = [];
      for (let i = 0; i <= 14; i++) { const a = Math.PI + i / 14 * Math.PI, r = i % 2 ? 0.72 : 1.0; pts.push(Math.cos(a) * r * 0.9, HY + 0.05 + Math.sin(a) * r * 0.82); }
      pts.push(0.7, HY + 0.3, -0.7, HY + 0.3); pg(c, pts, m);
    } else if (h === 'lady') {
      el(c, 0, HY - 0.06, 0.68, 0.6, hair); rr(c, -0.7, HY - 0.1, 0.24, 0.72, 0.1, hair); rr(c, 0.46, HY - 0.1, 0.24, 0.72, 0.1, hair);
      el(c, -0.3, -0.98, 0.19, 0.17, hair); el(c, 0.3, -0.98, 0.19, 0.17, hair);
    } else if (h === 'long') {
      el(c, 0, HY - 0.04, 0.66, 0.6, hair); rr(c, -0.66, HY, 1.32, 0.7, 0.2, hair);
    } else if (h === 'hood') {
      const hc = o.hoodC || o.robe;
      c.beginPath(); c.moveTo(0, -1.18); c.quadraticCurveTo(0.86, -0.9, 0.76, 0.02); c.lineTo(-0.76, 0.02); c.quadraticCurveTo(-0.86, -0.9, 0, -1.18); c.closePath(); c.fillStyle = hc; c.fill();
      el(c, 0, HY + 0.02, 0.62, 0.58, shade(hc, -0.45));
    }
  }

  function drawWeapon(c, o) {
    const w = o.weapon, X = 0.72, wood = '#6b4326', steel = '#d5dae2';
    if (!w) return;
    const shaft = function (top, col) { ln(c, [X, 0.95, X, top], 0.075, col || wood); };
    switch (w) {
      case 'spear': shaft(-0.7); pg(c, [X, -1.18, X + 0.12, -0.82, X, -0.68, X - 0.12, -0.82], steel); el(c, X, -0.62, 0.09, 0.09, '#c8322a'); break;
      case 'blade': shaft(-0.55); c.beginPath(); c.moveTo(X - 0.04, -0.5); c.quadraticCurveTo(X + 0.5, -0.7, X + 0.16, -1.2); c.quadraticCurveTo(X - 0.02, -0.9, X - 0.04, -0.5); c.fillStyle = steel; c.fill(); rr(c, X - 0.12, -0.55, 0.24, 0.08, 0.03, GOLD); break;
      case 'club': shaft(-0.3); rr(c, X - 0.14, -1.1, 0.28, 0.82, 0.12, o.weaponC || '#3b3640'); [-0.95, -0.75, -0.55, -0.4].forEach(function (y, i) { el(c, X + (i % 2 ? 0.15 : -0.15), y, 0.05, 0.05, '#c9ced6'); }); break;
      case 'staff': shaft(-0.9, o.weaponC || wood); el(c, X, -0.98, 0.16, 0.16, o.orbC || '#7fe3b4'); el(c, X - 0.05, -1.03, 0.05, 0.05, '#fff'); break;
      case 'crook': shaft(-0.8, '#8a5a2b'); arc(c, X - 0.16, -0.82, 0.16, Math.PI, TAU * 0.98, 0.08, '#8a5a2b'); el(c, X - 0.3, -0.62, 0.08, 0.1, '#c8322a'); break;
      case 'fork': shaft(-0.62); ln(c, [X - 0.2, -0.98, X - 0.2, -0.66, X + 0.2, -0.66, X + 0.2, -0.98], 0.065, steel); ln(c, [X, -0.66, X, -1.18], 0.07, steel); if (o.fire) { el(c, X, -1.2, 0.09, 0.12, '#f2a53a'); } el(c, X, -0.58, 0.08, 0.08, '#c8322a'); break;
      case 'spade': shaft(-0.7); c.beginPath(); c.arc(X, -0.72, 0.3, Math.PI * 1.05, Math.PI * 1.95); c.quadraticCurveTo(X, -0.82, X - 0.29, -0.78); c.fillStyle = steel; c.fill(); arc(c, X, -1.0, 0.26, Math.PI * 1.1, Math.PI * 1.9, 0.07, steel); break;
      case 'rake': shaft(-0.8); rr(c, X - 0.34, -0.98, 0.68, 0.14, 0.05, GOLD); for (let i = 0; i < 5; i++) pg(c, [X - 0.3 + i * 0.15 - 0.04, -0.85, X - 0.3 + i * 0.15 + 0.04, -0.85, X - 0.3 + i * 0.15, -0.6], steel); break;
      case 'hammer': shaft(-0.6); rr(c, X - 0.26, -1.08, 0.52, 0.4, 0.1, o.weaponC || '#b0793d'); rr(c, X - 0.26, -0.94, 0.52, 0.1, 0.02, shade(o.weaponC || '#b0793d', 0.3)); break;
      case 'halberd': shaft(-0.7); pg(c, [X, -1.2, X + 0.1, -0.86, X - 0.1, -0.86], steel); c.beginPath(); c.arc(X + 0.14, -0.72, 0.22, -Math.PI * 0.5, Math.PI * 0.5); c.fillStyle = steel; c.fill(); break;
      case 'sword': pg(c, [X - 0.07, 0.42, X + 0.07, 0.42, X + 0.05, -0.72, X, -0.9, X - 0.05, -0.72], steel); ln(c, [X, 0.35, X, -0.7], 0.02, '#8d96a3'); rr(c, X - 0.17, 0.4, 0.34, 0.08, 0.03, GOLD); rr(c, X - 0.05, 0.46, 0.1, 0.22, 0.03, '#7a2f2f'); break;
      case 'fan': rr(c, X - 0.04, 0.2, 0.08, 0.5, 0.03, wood); c.beginPath(); c.moveTo(X, 0.28); c.bezierCurveTo(X - 0.55, 0.1, X - 0.45, -0.78, X, -0.86); c.bezierCurveTo(X + 0.45, -0.78, X + 0.55, 0.1, X, 0.28); c.fillStyle = '#4fa58a'; c.fill(); ln(c, [X, 0.2, X, -0.74], 0.03, '#2a6a55'); ln(c, [X, -0.1, X - 0.24, -0.42], 0.025, '#2a6a55'); ln(c, [X, -0.1, X + 0.24, -0.42], 0.025, '#2a6a55'); break;
      case 'whisk': ln(c, [X, 0.75, X, 0.0], 0.06, wood); c.beginPath(); c.moveTo(X - 0.05, 0.02); c.quadraticCurveTo(X - 0.1, -0.7, X + 0.3, -0.86); c.quadraticCurveTo(X + 0.36, -0.4, X + 0.06, 0.02); c.closePath(); c.fillStyle = '#f3efe6'; c.fill(); break;
      case 'pestle': rr(c, X - 0.09, -0.7, 0.18, 1.3, 0.09, '#9fd6b5'); rr(c, X - 0.13, -0.84, 0.26, 0.3, 0.1, '#c9eedb'); break;
      case 'ring': c.beginPath(); c.arc(X, -0.1, 0.3, 0, TAU); c.arc(X, -0.1, 0.19, 0, TAU, true); c.fillStyle = '#eef1f6'; c.fill(); break;
      case 'bag': el(c, X + 0.02, 0.36, 0.3, 0.36, '#c9a26b'); pg(c, [X - 0.12, 0.04, X + 0.16, 0.04, X + 0.24, -0.16, X - 0.2, -0.16], '#c9a26b'); ln(c, [X - 0.14, 0.04, X + 0.18, 0.04], 0.05, '#8c1c13'); break;
      case 'bell': shaft(0.1, wood); pg(c, [X - 0.24, 0.12, X + 0.24, 0.12, X + 0.14, -0.3, X - 0.14, -0.3], GOLD); el(c, X, -0.32, 0.14, 0.08, shade(GOLD, 0.25)); el(c, X, 0.16, 0.06, 0.06, '#8a5a2b'); break;
      case 'gourd': el(c, X, 0.3, 0.22, 0.22, '#a968c9'); el(c, X, 0.02, 0.15, 0.14, '#a968c9'); rr(c, X - 0.04, -0.2, 0.08, 0.1, 0.02, '#7a2f2f'); break;
      case 'banner': shaft(-1.05); pg(c, [X, -1.05, X - 0.6, -0.95, X - 0.46, -0.72, X - 0.6, -0.5, X, -0.45], o.weaponC || '#8c1c13'); break;
    }
  }

  function drawBody(c, o, skin) {
    const robe = o.robe || '#7a2f2f', trim = o.trim || GOLD, chest = o.chest;
    el(c, -0.22, 0.96, 0.19, 0.1, '#241710'); el(c, 0.22, 0.96, 0.19, 0.1, '#241710');
    const torso = chest === 'bib' || chest === 'loin' || chest === 'bare' ? skin : robe;
    c.save();
    c.beginPath(); c.moveTo(-0.34, 0.1); c.quadraticCurveTo(-0.68, 0.55, -0.58, 0.92); c.lineTo(0.58, 0.92); c.quadraticCurveTo(0.68, 0.55, 0.34, 0.1); c.closePath();
    c.fillStyle = torso; c.fill(); c.clip();
    if (chest === 'loin' || chest === 'bare') { pg(c, [-0.7, 0.52, 0.7, 0.52, 0.7, 1, -0.7, 1], robe); pg(c, [-0.5, 0.92, -0.38, 0.76, -0.26, 0.92, -0.12, 0.76, 0, 0.92, 0.12, 0.76, 0.26, 0.92, 0.38, 0.76, 0.5, 0.92, 0.7, 1, -0.7, 1], shade(robe, -0.3)); }
    if (chest === 'bib') { pg(c, [0, 0.12, 0.34, 0.5, 0, 0.9, -0.34, 0.5], robe); ln(c, [0, 0.16, 0.3, 0.5, 0, 0.86, -0.3, 0.5, 0, 0.16], 0.035, trim); el(c, 0, 0.5, 0.08, 0.08, trim); }
    el(c, 0.52, 0.62, 0.26, 0.6, 'rgba(0,0,0,.2)');
    if (chest !== 'bib') {
      c.fillStyle = trim; c.fillRect(-0.8, 0.8, 1.6, 0.06);
      if (chest !== 'loin' && chest !== 'bare') {
        c.fillStyle = o.belt || shade(robe, -0.4); c.fillRect(-0.8, 0.47, 1.6, 0.1); el(c, 0, 0.52, 0.09, 0.075, trim);
        ln(c, [-0.22, 0.1, 0, 0.4, 0.22, 0.1], 0.06, chest === 'armor' ? shade(robe, 0.3) : trim);
      }
    }
    if (chest === 'armor') {
      for (let r = 0; r < 2; r++) for (let i = -2; i <= 2; i++) arc(c, i * 0.2 + (r % 2 ? 0.1 : 0), 0.62 + r * 0.12, 0.1, 0.1, Math.PI - 0.1, 0.03, shade(robe, 0.35));
      el(c, 0, 0.3, 0.15, 0.13, trim); el(c, -0.03, 0.27, 0.05, 0.04, shade(trim, 0.5));
    } else if (chest === 'kasaya') {
      for (let i = -2; i <= 2; i++) ln(c, [i * 0.24, 0.1, i * 0.24, 0.95], 0.03, trim);
      ln(c, [-0.7, 0.3, 0.7, 0.3], 0.03, trim); ln(c, [-0.7, 0.66, 0.7, 0.66], 0.03, trim);
    } else if (chest === 'eyes') {
      [[-0.24, 0.3], [0.2, 0.26], [0, 0.68], [-0.34, 0.7], [0.34, 0.66], [0.02, 0.36]].forEach(function (p) { el(c, p[0], p[1], 0.085, 0.06, '#ffe27a'); el(c, p[0], p[1], 0.03, 0.04, INK); });
    } else if (chest === 'skulls') {
      for (let i = -2; i <= 2; i++) { const y = 0.24 + (2 - Math.abs(i)) * 0.06; el(c, i * 0.16, y, 0.075, 0.075, '#efe7d2'); el(c, i * 0.16 - 0.025, y - 0.01, 0.018, 0.02, INK); el(c, i * 0.16 + 0.025, y - 0.01, 0.018, 0.02, INK); }
    } else if (chest === 'stripe') {
      for (let i = -3; i <= 3; i++) ln(c, [i * 0.2 - 0.06, 0.6, i * 0.2 + 0.06, 0.74], 0.05, shade(robe, -0.35));
    }
    c.restore();
    // 手臂
    const arm = chest === 'bib' || chest === 'loin' || chest === 'bare' ? skin : robe;
    el(c, -0.52, 0.4, 0.15, 0.25, arm, 0.38); el(c, 0.54, 0.4, 0.15, 0.25, arm, -0.38);
    if (chest === 'armor') { el(c, -0.46, 0.2, 0.22, 0.14, shade(robe, 0.25), -0.25); el(c, 0.46, 0.2, 0.22, 0.14, shade(robe, 0.25), 0.25); arc(c, -0.46, 0.22, 0.17, Math.PI * 0.2, Math.PI * 0.9, 0.035, trim); arc(c, 0.46, 0.22, 0.17, Math.PI * 0.1, Math.PI * 0.8, 0.035, trim); }
    el(c, -0.6, 0.62, 0.11, 0.11, skin); el(c, 0.66, 0.58, 0.12, 0.12, skin);
  }

  function drawEars(c, o, skin, skin2) {
    const e = o.ears, inner = o.earIn || '#e79aa9';
    if (!e) return;
    [-1, 1].forEach(function (s) {
      if (e === 'round') { el(c, s * 0.5, -0.76, 0.21, 0.21, skin); el(c, s * 0.5, -0.74, 0.11, 0.11, o.earIn || skin2); }
      else if (e === 'mouse') { el(c, s * 0.56, -0.74, 0.29, 0.29, skin); el(c, s * 0.56, -0.72, 0.18, 0.18, inner); }
      else if (e === 'cat') { pg(c, [s * 0.18, -0.76, s * 0.58, -1.06, s * 0.64, -0.5], skin); pg(c, [s * 0.32, -0.76, s * 0.54, -0.94, s * 0.56, -0.64], o.earIn || skin2); }
      else if (e === 'point') { pg(c, [s * 0.14, -0.74, s * 0.46, -1.2, s * 0.62, -0.52], skin); pg(c, [s * 0.3, -0.76, s * 0.45, -1.02, s * 0.53, -0.66], o.earIn || skin2); }
      else if (e === 'long') { el(c, s * 0.27, -1.0, 0.14, 0.38, skin, s * 0.16); el(c, s * 0.27, -0.98, 0.07, 0.27, inner, s * 0.16); }
      else if (e === 'pig') { el(c, s * 0.62, -0.52, 0.3, 0.18, skin, s * 0.8); el(c, s * 0.64, -0.5, 0.17, 0.09, shade(skin, -0.2), s * 0.8); }
      else if (e === 'fan') { el(c, s * 0.76, -0.3, 0.36, 0.48, skin); el(c, s * 0.78, -0.3, 0.22, 0.34, o.earIn || shade(skin, -0.14)); }
      else if (e === 'goblin') { pg(c, [s * 0.46, -0.52, s * 1.1, -0.68, s * 0.5, -0.18], skin); pg(c, [s * 0.56, -0.44, s * 0.92, -0.58, s * 0.56, -0.28], shade(skin, -0.2)); }
      else if (e === 'fin') { pg(c, [s * 0.46, -0.6, s * 0.98, -0.78, s * 0.84, -0.44, s * 1.04, -0.24, s * 0.8, -0.12, s * 0.9, 0.08, s * 0.46, -0.06], o.finC || '#e8743a'); }
      else if (e === 'human') { el(c, s * 0.6, -0.3, 0.1, 0.13, skin); }
      else if (e === 'droop') { el(c, s * 0.62, -0.3, 0.16, 0.34, skin, s * -0.2); }
    });
  }

  function drawHorns(c, o) {
    const h = o.horns, hc = o.hornC || '#eadfc4';
    if (!h) return;
    if (h === 'one') { c.beginPath(); c.moveTo(-0.13, -0.78); c.quadraticCurveTo(-0.04, -1.1, 0.12, -1.24); c.quadraticCurveTo(0.14, -0.98, 0.13, -0.78); c.closePath(); c.fillStyle = hc; c.fill(); ln(c, [-0.08, -0.9, 0.12, -0.9], 0.025, shade(hc.charAt(0) === '#' ? hc : '#eadfc4', -0.3)); ln(c, [-0.02, -1.02, 0.13, -1.02], 0.025, shade(hc.charAt(0) === '#' ? hc : '#eadfc4', -0.3)); return; }
    [-1, 1].forEach(function (s) {
      if (h === 'bull') { c.beginPath(); c.moveTo(s * 0.28, -0.78); c.quadraticCurveTo(s * 1.02, -0.74, s * 0.84, -1.22); c.quadraticCurveTo(s * 0.72, -0.9, s * 0.42, -0.62); c.closePath(); c.fillStyle = hc; c.fill(); pg(c, [s * 0.84, -1.22, s * 0.9, -1.04, s * 0.8, -1.02], shade('#eadfc4', -0.5)); }
      else if (h === 'imp') { pg(c, [s * 0.24, -0.82, s * 0.4, -1.1, s * 0.5, -0.76], hc); }
      else if (h === 'antler') { ln(c, [s * 0.24, -0.8, s * 0.42, -1.02, s * 0.5, -1.22], 0.075, hc); ln(c, [s * 0.36, -0.96, s * 0.66, -1.06], 0.065, hc); ln(c, [s * 0.44, -1.08, s * 0.28, -1.22], 0.06, hc); }
      else if (h === 'ram') { arc(c, s * 0.62, -0.56, 0.24, s > 0 ? -Math.PI * 0.9 : -Math.PI * 0.1, s > 0 ? Math.PI * 0.8 : Math.PI * 0.9 + Math.PI, 0.15, hc); }
    });
    if (h === 'ram') { /* 卷角重画以保证方向正确 */
      [-1, 1].forEach(function (s) { c.beginPath(); c.arc(s * 0.62, -0.56, 0.24, 0, TAU); c.lineWidth = 0.15; c.strokeStyle = hc; c.stroke(); c.beginPath(); c.arc(s * 0.62, -0.56, 0.24, 0, TAU); c.lineWidth = 0.03; c.strokeStyle = shade('#eadfc4', -0.35); c.stroke(); });
    }
  }

  function drawSnout(c, o, skin, skin2) {
    const s = o.snout;
    if (!s) return false;
    const fang = function (y, sp) { pg(c, [-sp - 0.04, y, -sp + 0.04, y, -sp, y + 0.13], '#fff'); pg(c, [sp - 0.04, y, sp + 0.04, y, sp, y + 0.13], '#fff'); };
    switch (s) {
      case 'cat': el(c, -0.13, -0.1, 0.18, 0.15, skin2); el(c, 0.13, -0.1, 0.18, 0.15, skin2); pg(c, [-0.07, -0.2, 0.07, -0.2, 0, -0.12], o.noseC || '#3a2018'); ln(c, [0, -0.12, 0, -0.06], 0.03, INK); fang(-0.03, 0.1);
        [-1, 1].forEach(function (k) { ln(c, [k * 0.3, -0.12, k * 0.6, -0.16], 0.02, INK); ln(c, [k * 0.3, -0.06, k * 0.58, -0.02], 0.02, INK); }); break;
      case 'bear': el(c, 0, -0.1, 0.27, 0.2, skin2); el(c, 0, -0.19, 0.1, 0.07, INK); ln(c, [0, -0.12, 0, -0.05], 0.03, INK); ln(c, [-0.1, -0.02, 0, -0.05, 0.1, -0.02], 0.03, INK); break;
      case 'dog': el(c, 0, -0.08, 0.23, 0.22, skin2); el(c, 0, -0.2, 0.09, 0.065, INK); ln(c, [-0.14, -0.0, 0, 0.04, 0.14, -0.0], 0.035, INK); fang(0.0, 0.1); break;
      case 'pig': el(c, 0, -0.12, 0.22, 0.16, '#e3a08f'); el(c, -0.08, -0.12, 0.04, 0.06, '#7a3c32'); el(c, 0.08, -0.12, 0.04, 0.06, '#7a3c32'); pg(c, [-0.24, 0.0, -0.16, 0.0, -0.24, -0.16], '#fff'); pg(c, [0.24, 0.0, 0.16, 0.0, 0.24, -0.16], '#fff'); ln(c, [-0.1, 0.07, 0.1, 0.07], 0.03, INK); break;
      case 'trunk': c.beginPath(); c.moveTo(-0.14, -0.22); c.quadraticCurveTo(-0.16, 0.3, 0.06, 0.6); c.quadraticCurveTo(0.24, 0.68, 0.26, 0.48); c.quadraticCurveTo(0.14, 0.3, 0.14, -0.22); c.closePath(); c.fillStyle = skin; c.fill();
        [0, 0.16, 0.32].forEach(function (y) { ln(c, [-0.13, y, 0.13, y - 0.02], 0.022, shade(skin, -0.3)); });
        c.beginPath(); c.moveTo(-0.3, -0.06); c.quadraticCurveTo(-0.5, 0.3, -0.28, 0.46); c.quadraticCurveTo(-0.34, 0.2, -0.18, -0.04); c.closePath(); c.fillStyle = '#fffaf0'; c.fill();
        c.beginPath(); c.moveTo(0.3, -0.06); c.quadraticCurveTo(0.5, 0.3, 0.28, 0.46); c.quadraticCurveTo(0.34, 0.2, 0.18, -0.04); c.closePath(); c.fill(); break;
      case 'beak': pg(c, [-0.2, -0.24, 0.2, -0.24, 0.04, 0.2, -0.04, 0.12], o.beakC || '#f2b63a'); ln(c, [-0.14, -0.08, 0.14, -0.08], 0.025, shade('#f2b63a', -0.4)); break;
      case 'bull': el(c, 0, -0.06, 0.34, 0.2, skin2); el(c, -0.12, -0.08, 0.05, 0.06, INK); el(c, 0.12, -0.08, 0.05, 0.06, INK); arc(c, 0, 0.02, 0.1, 0.15, Math.PI - 0.15, 0.045, GOLD); break;
      case 'rhino': el(c, 0, -0.04, 0.32, 0.22, skin2); pg(c, [-0.1, -0.14, 0.1, -0.14, 0.03, -0.56], '#eadfc4'); el(c, -0.14, 0.02, 0.04, 0.05, INK); el(c, 0.14, 0.02, 0.04, 0.05, INK); break;
      case 'fish': el(c, 0, -0.03, 0.2, 0.1, '#d9534a'); ln(c, [-0.14, -0.03, 0.14, -0.03], 0.03, INK); break;
      case 'dragon': el(c, 0, -0.07, 0.31, 0.21, skin2); el(c, -0.12, -0.14, 0.04, 0.05, INK); el(c, 0.12, -0.14, 0.04, 0.05, INK); ln(c, [-0.2, 0.0, 0, 0.05, 0.2, 0.0], 0.035, INK); fang(0.0, 0.14);
        [-1, 1].forEach(function (k) { c.beginPath(); c.moveTo(k * 0.28, -0.1); c.quadraticCurveTo(k * 0.8, -0.2, k * 0.86, 0.3); c.lineWidth = 0.035; c.strokeStyle = o.whiskC || GOLD; c.stroke(); }); break;
      case 'monkey': el(c, -0.18, -0.36, 0.25, 0.25, skin2); el(c, 0.18, -0.36, 0.25, 0.25, skin2); el(c, 0, -0.12, 0.34, 0.26, skin2); el(c, -0.04, -0.16, 0.025, 0.03, INK); el(c, 0.04, -0.16, 0.025, 0.03, INK); ln(c, [-0.14, -0.02, 0, 0.03, 0.14, -0.02], 0.035, INK); return false;
      case 'turtle': pg(c, [-0.12, -0.14, 0.12, -0.14, 0, -0.02], shade(skin, -0.3)); ln(c, [-0.26, 0.02, 0, 0.08, 0.26, 0.02], 0.035, INK); break;
      case 'snake': el(c, -0.07, -0.14, 0.025, 0.035, INK); el(c, 0.07, -0.14, 0.025, 0.035, INK); ln(c, [-0.22, -0.02, 0, 0.03, 0.22, -0.02], 0.035, INK); ln(c, [0, 0.03, 0, 0.2, -0.07, 0.3], 0.03, '#c8322a'); ln(c, [0, 0.2, 0.07, 0.3], 0.03, '#c8322a'); fang(0.0, 0.14); break;
      case 'bug': pg(c, [-0.2, -0.08, -0.06, -0.08, -0.16, 0.18], '#2a1a12'); pg(c, [0.2, -0.08, 0.06, -0.08, 0.16, 0.18], '#2a1a12'); break;
    }
    return true;
  }

  function drawMarks(c, o, skin) {
    const m = o.marks, dk = o.markC || shade(skin, -0.6);
    if (!m) return;
    if (m === 'tiger') {
      ln(c, [-0.12, -0.74, 0.12, -0.74], 0.045, dk); ln(c, [-0.14, -0.65, 0.14, -0.65], 0.045, dk); ln(c, [-0.1, -0.56, 0.1, -0.56], 0.045, dk); ln(c, [0, -0.76, 0, -0.54], 0.045, dk);
      [-1, 1].forEach(function (s) { pg(c, [s * 0.59, -0.42, s * 0.38, -0.36, s * 0.58, -0.3], dk); pg(c, [s * 0.57, -0.22, s * 0.36, -0.18, s * 0.52, -0.1], dk); pg(c, [s * 0.44, -0.78, s * 0.3, -0.62, s * 0.5, -0.66], dk); });
    } else if (m === 'spots') {
      [[-0.4, -0.6], [0.42, -0.58], [-0.5, -0.28], [0.5, -0.26], [0, -0.74], [-0.2, -0.64], [0.22, -0.66], [-0.44, -0.06], [0.44, -0.06]].forEach(function (p) { arc(c, p[0], p[1], 0.05, 0, TAU, 0.035, dk); });
    } else if (m === 'scales') {
      for (let r = 0; r < 2; r++) for (let i = -2; i <= 2; i++) arc(c, i * 0.2 + (r ? 0.1 : 0), -0.68 + r * 0.1, 0.09, 0.15, Math.PI - 0.15, 0.028, shade(skin, 0.4));
    } else if (m === 'third') {
      el(c, 0, -0.64, 0.06, 0.1, '#fff'); el(c, 0, -0.64, 0.03, 0.06, '#c8322a');
    } else if (m === 'paint') {
      ln(c, [-0.44, -0.2, -0.24, -0.14], 0.05, '#c8322a'); ln(c, [0.44, -0.2, 0.24, -0.14], 0.05, '#c8322a'); ln(c, [0, -0.78, 0, -0.56], 0.05, '#c8322a'); ln(c, [-0.1, -0.7, 0.1, -0.7], 0.04, '#c8322a');
    } else if (m === 'cracks') {
      ln(c, [-0.3, -0.8, -0.2, -0.6, -0.34, -0.48], 0.03, dk); ln(c, [0.4, -0.7, 0.28, -0.54, 0.4, -0.4], 0.03, dk); ln(c, [0.05, -0.86, 0.1, -0.66], 0.03, dk);
    } else if (m === 'blush') {
      el(c, -0.4, -0.2, 0.1, 0.06, 'rgba(230,110,110,.55)'); el(c, 0.4, -0.2, 0.1, 0.06, 'rgba(230,110,110,.55)');
    } else if (m === 'dot') {
      el(c, 0, -0.62, 0.045, 0.045, '#c8322a');
    } else if (m === 'scar') {
      ln(c, [0.14, -0.62, 0.34, -0.2], 0.035, '#8c3b2a'); ln(c, [0.16, -0.44, 0.3, -0.48], 0.03, '#8c3b2a');
    } else if (m === 'manyeyes') {
      [[-0.3, -0.66], [0.3, -0.66], [0, -0.74], [-0.46, -0.16], [0.46, -0.16]].forEach(function (p) { el(c, p[0], p[1], 0.07, 0.05, '#ffe27a'); el(c, p[0], p[1], 0.025, 0.035, INK); });
    }
  }

  function drawEyes(c, o) {
    const st = o.eyes || 'angry', ex = 0.23, ey = o.eyeY || -0.38, bc = o.browC || INK;
    [-1, 1].forEach(function (s) {
      if (st === 'closed') { ln(c, [s * ex - 0.11, ey, s * ex, ey + 0.06, s * ex + 0.11, ey], 0.05, INK); ln(c, [s * (ex + 0.15), ey - 0.2, s * (ex - 0.1), ey - 0.22], 0.045, bc); return; }
      if (st === 'old') { ln(c, [s * ex - 0.1, ey + 0.02, s * ex, ey - 0.03, s * ex + 0.1, ey + 0.02], 0.05, INK); ln(c, [s * (ex + 0.24), ey - 0.06, s * (ex - 0.1), ey - 0.2], 0.1, bc); return; }
      if (st === 'socket') { el(c, s * ex, ey, 0.16, 0.18, INK); el(c, s * ex, ey + 0.02, 0.055, 0.055, o.eyeC || '#ff5a3c'); return; }
      if (st === 'glow') { el(c, s * ex, ey, 0.16, 0.105, o.eyeC || '#ffd84a', s * -0.28); el(c, s * ex, ey, 0.05, 0.05, '#fff'); }
      else if (st === 'sly') { el(c, s * ex, ey, 0.14, 0.09, '#fff', s * -0.2); el(c, s * ex + s * 0.01, ey, 0.065, 0.075, o.pupil || INK); ln(c, [s * (ex - 0.14), ey + 0.01, s * (ex + 0.02), ey - 0.09, s * (ex + 0.22), ey - 0.12], 0.045, INK); }
      else { el(c, s * ex, ey, 0.14, 0.155, o.eyeC || '#fff'); el(c, s * ex - s * 0.03, ey + 0.02, 0.078, 0.09, o.pupil || INK); el(c, s * ex - s * 0.055, ey - 0.02, 0.028, 0.028, '#fff'); }
      if (st === 'angry' || st === 'glow') ln(c, [s * (ex + 0.2), ey - 0.27, s * (ex - 0.15), ey - 0.12], 0.09, bc);
      else if (st === 'kind') ln(c, [s * (ex + 0.16), ey - 0.22, s * (ex - 0.1), ey - 0.25], 0.05, bc);
      else if (st === 'sly') ln(c, [s * (ex + 0.18), ey - 0.24, s * (ex - 0.1), ey - 0.2], 0.035, bc);
    });
  }

  function drawMouth(c, o) {
    const m = o.mouth, y = o.mouthY || -0.05;
    if (!m || m === 'none') return;
    if (m === 'fang') { ln(c, [-0.17, y, 0, y + 0.05, 0.17, y], 0.045, INK); pg(c, [-0.14, y + 0.01, -0.07, y + 0.03, -0.11, y + 0.14], '#fff'); pg(c, [0.14, y + 0.01, 0.07, y + 0.03, 0.11, y + 0.14], '#fff'); }
    else if (m === 'grin') { c.beginPath(); c.moveTo(-0.2, y - 0.03); c.quadraticCurveTo(0, y + 0.18, 0.2, y - 0.03); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 0.04; c.strokeStyle = INK; c.stroke(); ln(c, [-0.07, y - 0.01, -0.07, y + 0.07], 0.022, INK); ln(c, [0.07, y - 0.01, 0.07, y + 0.07], 0.022, INK); ln(c, [0, y - 0.01, 0, y + 0.08], 0.022, INK); }
    else if (m === 'lips') { el(c, 0, y, 0.075, 0.042, '#c8322a'); }
    else if (m === 'smile') { arc(c, 0, y - 0.07, 0.11, Math.PI * 0.2, Math.PI * 0.8, 0.04, INK); }
    else if (m === 'frown') { ln(c, [-0.11, y + 0.03, 0, y, 0.11, y + 0.03], 0.045, INK); }
    else if (m === 'teeth') { rr(c, -0.2, y - 0.05, 0.4, 0.13, 0.03, '#efe7d2'); for (let i = -2; i <= 2; i++) ln(c, [i * 0.07, y - 0.05, i * 0.07, y + 0.08], 0.02, INK); ln(c, [-0.2, y + 0.015, 0.2, y + 0.015], 0.02, INK); }
  }

  function drawHat(c, o, skin) {
    const h = o.hat, hair = o.hair || '#1f1611', trim = o.trim || GOLD;
    const cap = function (col, a0, a1) { c.beginPath(); c.ellipse(0, HY, 0.615, 0.565, 0, Math.PI * (a0 || 1.1), Math.PI * (a1 || 1.9)); c.closePath(); c.fillStyle = col; c.fill(); };
    if (!h) return;
    switch (h) {
      case 'hair': cap(hair, 1.06, 1.94); break;
      case 'crown': cap(hair, 1.1, 1.9); pg(c, [-0.44, -0.68, -0.46, -1.0, -0.22, -0.84, 0, -1.12, 0.22, -0.84, 0.46, -1.0, 0.44, -0.68], GOLD); rr(c, -0.46, -0.76, 0.92, 0.1, 0.03, shade(GOLD, -0.2)); el(c, 0, -0.9, 0.06, 0.07, '#c8322a'); el(c, -0.3, -0.71, 0.035, 0.035, '#58a88e'); el(c, 0.3, -0.71, 0.035, 0.035, '#58a88e'); break;
      case 'helmet': { const mc = o.helmC || '#6b6f7a'; cap(mc, 1.02, 1.98); rr(c, -0.63, -0.5, 1.26, 0.1, 0.03, trim); pg(c, [0, -0.86, 0.1, -0.74, -0.1, -0.74], trim); c.beginPath(); c.moveTo(-0.05, -0.86); c.quadraticCurveTo(-0.3, -1.3, 0.24, -1.2); c.quadraticCurveTo(0.08, -1.08, 0.06, -0.86); c.closePath(); c.fillStyle = o.plumeC || '#c8322a'; c.fill(); rr(c, -0.66, -0.46, 0.12, 0.36, 0.04, mc); rr(c, 0.54, -0.46, 0.12, 0.36, 0.04, mc); break; }
      case 'monk': [[-0.16, -0.72], [0, -0.74], [0.16, -0.72], [-0.08, -0.62], [0.08, -0.62]].forEach(function (p) { el(c, p[0], p[1], 0.028, 0.028, shade(skin, -0.4)); }); break;
      case 'pilu': pg(c, [-0.66, -0.56, -0.54, -1.08, -0.24, -0.94, 0, -1.2, 0.24, -0.94, 0.54, -1.08, 0.66, -0.56], '#b3261a'); ln(c, [-0.54, -1.08, -0.24, -0.94, 0, -1.2, 0.24, -0.94, 0.54, -1.08], 0.045, GOLD); rr(c, -0.66, -0.66, 1.32, 0.12, 0.03, GOLD); el(c, 0, -0.9, 0.09, 0.1, GOLD); rr(c, -0.74, -0.58, 0.12, 0.62, 0.04, '#b3261a'); rr(c, 0.62, -0.58, 0.12, 0.62, 0.04, '#b3261a'); break;
      case 'tao': cap(hair, 1.08, 1.92); el(c, 0, -0.98, 0.16, 0.15, hair); ln(c, [-0.26, -0.98, 0.26, -0.98], 0.045, o.pinC || '#eadfc4'); break;
      case 'buns': cap(hair, 1.12, 1.88); el(c, -0.42, -0.86, 0.19, 0.18, hair); el(c, 0.42, -0.86, 0.19, 0.18, hair); el(c, -0.38, -0.74, 0.07, 0.05, '#c8322a'); el(c, 0.38, -0.74, 0.07, 0.05, '#c8322a'); break;
      case 'bandana': cap(o.bandC || '#8c1c13', 1.05, 1.95); ln(c, [-0.6, -0.5, 0.6, -0.5], 0.07, shade(o.bandC || '#8c1c13', -0.3)); pg(c, [0.58, -0.5, 0.92, -0.4, 0.8, -0.26, 0.6, -0.42], o.bandC || '#8c1c13'); break;
      case 'official': cap('#1c1a22', 1.04, 1.96); rr(c, -0.4, -1.04, 0.8, 0.28, 0.1, '#1c1a22'); el(c, -0.84, -0.72, 0.24, 0.07, '#1c1a22'); el(c, 0.84, -0.72, 0.24, 0.07, '#1c1a22'); el(c, 0, -0.76, 0.06, 0.06, '#58a88e'); break;
      case 'band': arc(c, 0, HY + 0.2, 0.72, Math.PI * 1.2, Math.PI * 1.8, 0.055, GOLD); arc(c, -0.07, -0.8, 0.07, Math.PI * 0.2, Math.PI * 1.5, 0.04, GOLD); arc(c, 0.07, -0.8, 0.07, Math.PI * 1.5, Math.PI * 0.8, 0.04, GOLD); break;
      case 'flower': cap(hair, 1.1, 1.9); [[-0.44, -0.74, '#e79aa9'], [0.44, -0.74, '#e79aa9'], [0, -0.9, '#f3c5cf']].forEach(function (f) { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; el(c, f[0] + Math.cos(a) * 0.07, f[1] + Math.sin(a) * 0.07, 0.06, 0.06, f[2]); } el(c, f[0], f[1], 0.04, 0.04, '#f2cc6b'); }); break;
      case 'pins': el(c, 0, -0.82, 0.12, 0.08, GOLD); ln(c, [-0.5, -0.96, -0.16, -0.84], 0.035, GOLD); ln(c, [0.5, -0.96, 0.16, -0.84], 0.035, GOLD); el(c, -0.52, -0.97, 0.045, 0.045, '#c8322a'); el(c, 0.52, -0.97, 0.045, 0.045, '#c8322a'); break;
      case 'brows': ln(c, [-0.1, -0.56, -0.5, -0.46, -0.62, 0.0], 0.09, '#f2cc3a'); ln(c, [0.1, -0.56, 0.5, -0.46, 0.62, 0.0], 0.09, '#f2cc3a'); break;
      case 'tuft': pg(c, [-0.12, -0.84, 0, -1.14, 0.12, -0.84], o.maneC || hair); break;
      case 'straw': el(c, 0, -0.74, 0.86, 0.16, '#c9a26b'); pg(c, [-0.36, -0.76, 0, -1.14, 0.36, -0.76], '#b88f55'); break;
    }
  }

  function drawBeard(c, o) {
    const b = o.beard, bc = o.beardC || o.hair || '#1f1611';
    if (!b) return;
    if (b === 'long') { c.beginPath(); c.moveTo(-0.26, 0.0); c.quadraticCurveTo(-0.2, 0.5, 0, 0.72); c.quadraticCurveTo(0.2, 0.5, 0.26, 0.0); c.quadraticCurveTo(0, 0.16, -0.26, 0.0); c.fillStyle = bc; c.fill(); }
    else if (b === 'goat') { pg(c, [-0.09, 0.14, 0.09, 0.14, 0, 0.46], bc); }
    else if (b === 'stubble') { arc(c, 0, HY + 0.1, 0.44, Math.PI * 0.2, Math.PI * 0.8, 0.09, 'rgba(40,28,20,.45)'); }
    else if (b === 'barbel') { [-1, 1].forEach(function (s) { c.beginPath(); c.moveTo(s * 0.2, -0.04); c.quadraticCurveTo(s * 0.7, 0.0, s * 0.62, 0.5); c.lineWidth = 0.04; c.strokeStyle = bc; c.stroke(); }); }
    else if (b === 'whisker') { [-1, 1].forEach(function (s) { ln(c, [s * 0.2, -0.08, s * 0.72, -0.14], 0.022, bc); ln(c, [s * 0.2, -0.03, s * 0.7, 0.04], 0.022, bc); }); }
  }

  function spirit(c, o) {
    const body = o.body || '#5b3f96', inner = o.inner || shade(body, 0.35);
    [-1, 1].forEach(function (s) { c.beginPath(); c.moveTo(s * 0.5, 0.0); c.quadraticCurveTo(s * 1.15, -0.1, s * 1.0, -0.55); c.quadraticCurveTo(s * 0.86, -0.2, s * 0.6, 0.3); c.closePath(); c.fillStyle = body; c.fill(); });
    c.beginPath(); c.moveTo(0, -1.15);
    c.bezierCurveTo(0.6, -0.8, 0.95, -0.2, 0.78, 0.5);
    c.quadraticCurveTo(0.7, 0.95, 0.5, 0.78); c.quadraticCurveTo(0.34, 1.05, 0.16, 0.8); c.quadraticCurveTo(0, 1.08, -0.16, 0.8);
    c.quadraticCurveTo(-0.34, 1.05, -0.5, 0.78); c.quadraticCurveTo(-0.7, 0.95, -0.78, 0.5);
    c.bezierCurveTo(-0.95, -0.2, -0.6, -0.8, 0, -1.15); c.closePath(); c.fillStyle = body; c.fill();
    c.beginPath(); c.moveTo(0, -0.82); c.bezierCurveTo(0.4, -0.55, 0.62, -0.1, 0.5, 0.4); c.quadraticCurveTo(0, 0.7, -0.5, 0.4); c.bezierCurveTo(-0.62, -0.1, -0.4, -0.55, 0, -0.82); c.closePath(); c.fillStyle = inner; c.fill();
    if (o.crest === 'wave') { arc(c, -0.1, -0.95, 0.2, Math.PI * 0.9, Math.PI * 2.2, 0.1, '#eaf6fa'); arc(c, 0.42, -0.62, 0.14, Math.PI * 0.9, Math.PI * 2.2, 0.08, '#eaf6fa'); }
    if (o.crest === 'crack') { ln(c, [-0.2, -0.7, -0.05, -0.5, -0.22, -0.34], 0.035, shade(body, -0.5)); ln(c, [0.36, -0.3, 0.2, 0.1, 0.34, 0.3], 0.035, shade(body, -0.5)); ln(c, [-0.4, 0.2, -0.24, 0.42], 0.035, shade(body, -0.5)); }
    [-1, 1].forEach(function (s) { el(c, s * 0.24, -0.2, 0.17, 0.1, o.eyeC || '#ffe27a', s * -0.4); el(c, s * 0.22, -0.2, 0.05, 0.06, o.pupil || INK); });
    pg(c, [-0.26, 0.14, -0.14, 0.26, -0.04, 0.14, 0.06, 0.28, 0.16, 0.14, 0.26, 0.24, 0.22, 0.36, -0.22, 0.36], shade(body, -0.55));
  }

  function figure(c, o) {
    if (o.kind === 'spirit') { spirit(c, o); return; }
    const skin = o.skin || '#e9bd92', skin2 = o.skin2 || shade(skin, 0.32);
    drawBack(c, o);
    drawHairBack(c, o);
    drawWeapon(c, o);
    drawBody(c, o, o.bodySkin || skin);
    if (o.chest === 'skulls2') { /* reserved */ }
    drawHorns(c, o);
    drawEars(c, o, skin, skin2);
    if (o.head === 'skull') { el(c, 0, HY - 0.06, 0.56, 0.48, skin); rr(c, -0.3, -0.18, 0.6, 0.34, 0.1, skin); pg(c, [-0.05, -0.2, 0.05, -0.2, 0, -0.3], INK); }
    else {
      el(c, 0, HY, 0.6, 0.55, skin);
      c.save(); c.beginPath(); c.ellipse(0, HY, 0.6, 0.55, 0, 0, TAU); c.clip();
      el(c, 0.1, 0.24, 0.7, 0.3, 'rgba(0,0,0,.16)'); el(c, -0.22, -0.74, 0.3, 0.14, 'rgba(255,255,255,.16)');
      c.restore();
    }
    const hasSnout = drawSnout(c, o, skin, skin2);
    drawMarks(c, o, skin);
    drawEyes(c, o);
    if (!hasSnout) drawMouth(c, Object.assign({ mouth: 'fang' }, o));
    drawHat(c, o, skin);
    drawBeard(c, o);
    if (o.gem) el(c, 0, -0.6, 0.05, 0.06, o.gem);
  }

  /* =====================================================================
     小妖
     ===================================================================== */
  const FOES = {
    imp: { skin: '#86a85c', ears: 'goblin', horns: 'imp', hornC: '#e9dcb0', chest: 'loin', robe: '#8a5a33', trim: '#5c3a1e', weapon: 'spear', eyes: 'angry', eyeC: '#fff3a8', mouth: 'fang' },
    bear: { skin: '#5d4231', skin2: '#b9946c', ears: 'round', snout: 'bear', chest: 'armor', robe: '#4f5560', trim: '#c9a04a', weapon: 'club', eyes: 'angry' },
    shaman: { skin: '#ebe0c6', hairStyle: 'hood', robe: '#2f6f63', trim: '#e2b04a', weapon: 'staff', orbC: '#7fe3b4', eyes: 'glow', eyeC: '#7fe3b4', marks: 'paint', mouth: 'teeth', mouthY: -0.08 },
    elite: { skin: '#b9452f', horns: 'bull', hat: 'helmet', helmC: '#3d3a48', chest: 'armor', robe: '#3d3a48', trim: '#e2b04a', weapon: 'blade', back: 'cape', eyes: 'angry', eyeC: '#ffe9a8', mouth: 'fang' }
  };

  function wolf(c, f) {
    const fur = '#6f7480', dk = '#4a4e58', lt = '#a9aeb8';
    const legs = f ? [[-0.52, 0.2], [-0.3, -0.12], [0.26, 0.16], [0.46, -0.14]] : [[-0.5, -0.14], [-0.28, 0.18], [0.28, -0.12], [0.48, 0.18]];
    legs.forEach(function (l, i) { ln(c, [l[0], 0.4, l[0] + l[1], 0.92], 0.14, i % 2 ? fur : dk); el(c, l[0] + l[1] + 0.04, 0.95, 0.1, 0.06, INK); });
    c.beginPath(); c.moveTo(-0.6, 0.2); c.quadraticCurveTo(-1.2, -0.1, -1.05, -0.62); c.quadraticCurveTo(-0.78, -0.3, -0.5, 0.0); c.closePath(); c.fillStyle = dk; c.fill();
    el(c, -0.04, 0.26, 0.66, 0.32, fur); el(c, 0.1, 0.4, 0.44, 0.16, lt); ln(c, [-0.5, 0.06, 0.3, 0.02], 0.08, dk);
    pg(c, [0.36, -0.42, 0.42, -0.86, 0.62, -0.48], dk); pg(c, [0.56, -0.44, 0.7, -0.84, 0.82, -0.4], fur);
    el(c, 0.56, -0.12, 0.36, 0.3, fur); pg(c, [0.7, -0.26, 1.16, -0.06, 1.1, 0.1, 0.66, 0.12], fur); pg(c, [0.72, 0.02, 1.1, 0.1, 0.7, 0.16], lt);
    el(c, 1.13, -0.04, 0.06, 0.05, INK); pg(c, [0.86, 0.08, 0.92, 0.08, 0.89, 0.2], '#fff'); pg(c, [1.0, 0.09, 1.06, 0.09, 1.03, 0.19], '#fff');
    el(c, 0.66, -0.2, 0.09, 0.07, '#ff5a3c', -0.4); el(c, 0.67, -0.2, 0.03, 0.035, '#fff3a8'); ln(c, [0.5, -0.34, 0.78, -0.24], 0.06, INK);
  }

  function bat(c, f) {
    const b = '#5c4a7a', dk = '#3a2d52', mem = '#7f6aa6';
    const up = f ? -0.55 : -0.05;
    [-1, 1].forEach(function (s) {
      c.beginPath(); c.moveTo(s * 0.2, -0.2); c.lineTo(s * 0.72, -0.5 + up * 0.6); c.lineTo(s * 1.2, -0.3 + up);
      c.quadraticCurveTo(s * 1.02, -0.08 + up * 0.5, s * 0.98, 0.12 + up * 0.4); c.quadraticCurveTo(s * 0.84, -0.06 + up * 0.2, s * 0.7, 0.14 + up * 0.2);
      c.quadraticCurveTo(s * 0.56, -0.04, s * 0.42, 0.16); c.quadraticCurveTo(s * 0.32, 0.0, s * 0.2, 0.1); c.closePath(); c.fillStyle = mem; c.fill();
      ln(c, [s * 0.2, -0.2, s * 0.72, -0.5 + up * 0.6, s * 1.2, -0.3 + up], 0.06, dk); ln(c, [s * 0.72, -0.5 + up * 0.6, s * 0.98, 0.1 + up * 0.4], 0.035, dk); ln(c, [s * 0.72, -0.5 + up * 0.6, s * 0.7, 0.12 + up * 0.2], 0.035, dk);
    });
    pg(c, [-0.22, -0.4, -0.3, -0.84, -0.04, -0.5], b); pg(c, [0.22, -0.4, 0.3, -0.84, 0.04, -0.5], b);
    pg(c, [-0.2, -0.46, -0.26, -0.7, -0.1, -0.5], '#e79aa9'); pg(c, [0.2, -0.46, 0.26, -0.7, 0.1, -0.5], '#e79aa9');
    el(c, 0, -0.08, 0.3, 0.38, b); el(c, 0, 0.06, 0.18, 0.2, shade(b, 0.2));
    el(c, -0.11, -0.2, 0.08, 0.085, '#ffe27a'); el(c, 0.11, -0.2, 0.08, 0.085, '#ffe27a'); el(c, -0.1, -0.19, 0.03, 0.045, INK); el(c, 0.1, -0.19, 0.03, 0.045, INK);
    pg(c, [-0.09, -0.04, -0.03, -0.04, -0.06, 0.08], '#fff'); pg(c, [0.09, -0.04, 0.03, -0.04, 0.06, 0.08], '#fff');
    el(c, -0.1, 0.32, 0.05, 0.07, dk); el(c, 0.1, 0.32, 0.05, 0.07, dk);
  }

  function stone(c) {
    const g = '#86837c', lt = '#b3b0a6', dk = '#5a5852';
    el(c, -0.3, 0.9, 0.24, 0.12, dk); el(c, 0.3, 0.9, 0.24, 0.12, dk);
    el(c, -0.86, 0.3, 0.24, 0.28, g); el(c, 0.86, 0.3, 0.24, 0.28, g); el(c, -0.9, 0.24, 0.12, 0.1, lt); el(c, 0.82, 0.24, 0.12, 0.1, lt);
    pg(c, [-0.5, -0.88, 0.3, -1.0, 0.72, -0.58, 0.8, 0.2, 0.58, 0.78, -0.5, 0.84, -0.78, 0.3, -0.74, -0.46], g);
    pg(c, [-0.5, -0.88, 0.3, -1.0, 0.46, -0.6, -0.1, -0.42, -0.74, -0.46], lt);
    pg(c, [0.72, -0.58, 0.8, 0.2, 0.58, 0.78, 0.3, 0.3, 0.46, -0.6], dk);
    ln(c, [-0.1, -0.42, 0.04, 0.0, -0.14, 0.3, 0.0, 0.78], 0.04, INK); ln(c, [0.04, 0.0, 0.3, 0.3], 0.035, INK); ln(c, [-0.74, -0.46, -0.44, -0.3], 0.035, INK);
    el(c, -0.36, -0.88, 0.22, 0.1, '#6d8a4a'); el(c, 0.2, -0.98, 0.2, 0.08, '#7fa056'); el(c, -0.6, -0.6, 0.12, 0.08, '#6d8a4a');
    pg(c, [-0.5, -0.2, -0.14, -0.1, -0.16, 0.04, -0.46, -0.04], '#ffb340'); pg(c, [0.5, -0.2, 0.14, -0.1, 0.16, 0.04, 0.46, -0.04], '#ffb340');
    el(c, -0.3, -0.07, 0.05, 0.05, '#fff6d0'); el(c, 0.3, -0.07, 0.05, 0.05, '#fff6d0');
    ln(c, [-0.22, 0.34, -0.08, 0.42, 0.08, 0.34, 0.22, 0.42], 0.05, INK);
  }

  /* =====================================================================
     妖王造型表
     ===================================================================== */
  const P = {
    shade: function (b, i, e) { return { kind: 'spirit', body: b, inner: i, eyeC: e || '#ffe27a' }; },
    bandit: { skin: '#d6a074', hat: 'bandana', robe: '#3f4a45', trim: '#a87a44', weapon: 'blade', mouth: 'frown', marks: 'scar', beard: 'stubble', ears: 'human' },
    official: { skin: '#d6a074', hat: 'official', robe: '#8c2a22', trim: '#e2b04a', weapon: 'sword', mouth: 'frown', beard: 'goat', ears: 'human', eyes: 'sly' },
    monk: { skin: '#e3b48c', hat: 'monk', robe: '#c98a2b', trim: '#7a2f2f', chest: 'kasaya', weapon: 'crook', eyes: 'old', browC: '#f3efe6', beard: 'long', beardC: '#f3efe6', ears: 'human', mouth: 'none' },
    tao: { skin: '#ecd0ae', hat: 'tao', robe: '#3f6f9a', trim: '#eadfc4', weapon: 'whisk', eyes: 'kind', beard: 'long', ears: 'human', mouth: 'none' },
    child: { skin: '#f2caa4', hat: 'buns', chest: 'bib', robe: '#c8322a', weapon: 'fork', fire: true, eyes: 'angry', mouth: 'grin', ears: 'human', marks: 'dot' },
    soldier: { skin: '#86a85c', ears: 'goblin', hat: 'helmet', chest: 'armor', robe: '#4f5560', weapon: 'spear', mouth: 'fang' },
    lady: { skin: '#f6e0cf', hairStyle: 'lady', hat: 'pins', robe: '#58a88e', trim: '#e2b04a', eyes: 'sly', mouth: 'lips', marks: 'blush', ears: 'human' },
    skull: { skin: '#efe7d2', head: 'skull', hairStyle: 'long', hair: '#2a2230', robe: '#e8e3da', trim: '#8c1c13', eyes: 'socket', mouth: 'teeth', mouthY: -0.02, weapon: 'sword', hat: 'pins' },
    tiger: { skin: '#e0922f', skin2: '#f6ead2', ears: 'cat', snout: 'cat', marks: 'tiger', chest: 'armor', robe: '#5a3a26', weapon: 'blade', eyeC: '#ffe27a' },
    bear: { skin: '#3a2c26', skin2: '#9a7a5c', ears: 'round', snout: 'bear', chest: 'armor', robe: '#26242c', trim: '#c9a04a', weapon: 'spear', back: 'cape', capeC: '#3a2c26' },
    bull: { skin: '#6b4a34', skin2: '#d9b48c', horns: 'bull', ears: 'droop', snout: 'bull', chest: 'armor', robe: '#5a2622', weapon: 'club', back: 'cape' },
    rhino: { skin: '#7d8794', skin2: '#aab3bd', ears: 'point', snout: 'rhino', chest: 'armor', robe: '#2f4a6b', weapon: 'halberd', mouthY: 0.08 },
    dragon: { skin: '#e9eef2', skin2: '#c7d6de', horns: 'antler', hornC: '#e2b04a', ears: 'fin', finC: '#58a8c9', snout: 'dragon', marks: 'scales', chest: 'armor', robe: '#3f7fa6', weapon: 'spear', eyeC: '#ffe27a' },
    snake: { skin: '#c8402b', skin2: '#f2cc6b', snout: 'snake', marks: 'scales', eyes: 'glow', chest: 'stripe', robe: '#8c1c13', trim: '#f2cc6b', weapon: 'spear' },
    pig: { skin: '#4a4048', skin2: '#e3a08f', ears: 'pig', snout: 'pig', hat: 'tuft', robe: '#2f3a52', trim: '#c9a04a', weapon: 'rake', chest: 'bare' },
    marten: { skin: '#d9a23a', skin2: '#f3e6c4', ears: 'point', snout: 'dog', chest: 'armor', robe: '#8a6a2a', weapon: 'fork', back: 'cape', capeC: '#c98a2b', beard: 'whisker' },
    sha: { skin: '#4a5a8c', hairStyle: 'wild', maneC: '#b3301c', chest: 'skulls', robe: '#3a3a44', trim: '#c9a04a', weapon: 'spade', eyes: 'angry', eyeC: '#ffe27a', mouth: 'fang', ears: 'human' },
    demon: { skin: '#4f8a8c', horns: 'imp', ears: 'goblin', robe: '#d9a23a', trim: '#7a2f2f', weapon: 'blade', eyes: 'angry', eyeC: '#ffe27a', mouth: 'fang', hat: 'hair', hair: '#7a2f2f' },
    wolf: { skin: '#7a8090', skin2: '#d5dae2', ears: 'point', snout: 'dog', chest: 'armor', robe: '#c9a04a', trim: '#7a2f2f', weapon: 'blade', back: 'cape', capeC: '#d9a23a', eyeC: '#ffe27a' },
    horn: { skin: '#d9c9a8', horns: 'one', ears: 'goblin', hat: 'hair', hair: '#3a2c26', chest: 'armor', robe: '#5a5f6a', weapon: 'sword', eyes: 'angry', mouth: 'fang' },
    lion: { skin: '#e2b04a', skin2: '#f6ead2', hairStyle: 'mane', maneC: '#b9772a', ears: 'cat', snout: 'cat', chest: 'armor', robe: '#7a2f2f', weapon: 'blade', eyeC: '#ffe27a' },
    fish: { skin: '#e8743a', skin2: '#f6d28a', ears: 'fin', back: 'fins', marks: 'scales', snout: 'fish', chest: 'armor', robe: '#b9772a', weapon: 'hammer', eyes: 'normal', eyeC: '#fff3a8' },
    scorpion: { skin: '#f0d6c8', hairStyle: 'lady', hair: '#2a1a2e', hat: 'pins', robe: '#6b3a8c', trim: '#e2b04a', eyes: 'sly', mouth: 'lips', weapon: 'fork', back: 'tail', ears: 'human' },
    monkey: { skin: '#a8703a', skin2: '#f2caa4', ears: 'round', earIn: '#f2caa4', snout: 'monkey', hat: 'band', chest: 'armor', robe: '#c9a04a', trim: '#c8322a', weapon: 'staff', weaponC: '#2b2630', orbC: '#e2b04a', eyes: 'angry', eyeC: '#ffe27a', back: 'cape' },
    bird: { skin: '#3f6f9a', skin2: '#9cc4dd', snout: 'beak', hat: 'tuft', maneC: '#c8322a', back: 'wings', wingC: '#3f7fa6', chest: 'armor', robe: '#2f4a6b', weapon: 'spade', eyeC: '#ffe27a' },
    elephant: { skin: '#eceae4', skin2: '#d5d2c8', ears: 'fan', earIn: '#e9c1c1', snout: 'trunk', chest: 'armor', robe: '#8c6b3a', weapon: 'spear', hat: 'crown' },
    spider: { skin: '#f0d6c8', hairStyle: 'lady', hair: '#2a1a2e', hat: 'pins', robe: '#8c2a5a', trim: '#e2b04a', eyes: 'sly', pupil: '#8c1c13', mouth: 'lips', back: 'legs', ears: 'human', weapon: 'sword' },
    deer: { skin: '#c9905a', skin2: '#f3e6c4', horns: 'antler', hornC: '#eadfc4', ears: 'droop', snout: 'dog', robe: '#3f6f9a', trim: '#eadfc4', weapon: 'whisk', hat: 'none' },
    ram: { skin: '#eceae4', skin2: '#d9d2c2', horns: 'ram', hornC: '#b9a57a', ears: 'droop', snout: 'bear', beard: 'goat', beardC: '#eceae4', robe: '#6b4a8c', trim: '#eadfc4', weapon: 'whisk' },
    fox: { skin: '#f6f1ea', skin2: '#ffffff', ears: 'point', earIn: '#e79aa9', snout: 'dog', back: 'tails', robe: '#c8507a', trim: '#e2b04a', eyes: 'sly', marks: 'blush', weapon: 'fan' },
    mouse: { skin: '#f3efe6', skin2: '#ffffff', ears: 'mouse', snout: 'bear', noseGold: true, robe: '#c8507a', trim: '#e2b04a', eyes: 'sly', weapon: 'sword', beard: 'whisker', beardC: '#6b6258', hat: 'pins' },
    leopard: { skin: '#e0b04a', skin2: '#f6ead2', ears: 'cat', snout: 'cat', marks: 'spots', chest: 'armor', robe: '#4a5a3a', weapon: 'club', eyeC: '#ffe27a' },
    rabbit: { skin: '#f6f1ea', skin2: '#ffffff', ears: 'long', snout: 'bear', noseC: '#e79aa9', robe: '#e8e3da', trim: '#9fd6b5', eyes: 'normal', pupil: '#c8322a', weapon: 'pestle', marks: 'blush', hat: 'pins' },
    turtle: { skin: '#7d9a52', skin2: '#b9d08a', snout: 'turtle', back: 'shell', eyes: 'kind', browC: '#f3efe6', robe: '#3f5a3a', trim: '#c9a04a', chest: 'bare', beard: 'goat', beardC: '#f3efe6', weapon: 'crook' },
    brow: { skin: '#e8cf8a', ears: 'goblin', hat: 'brows', robe: '#c98a2b', trim: '#7a2f2f', weapon: 'club', eyes: 'angry', mouth: 'grin', chest: 'kasaya' },
    catfish: { skin: '#4a5a66', skin2: '#9aa8b0', ears: 'fin', finC: '#2f3a44', snout: 'fish', beard: 'barbel', beardC: '#2f3a44', hat: 'helmet', chest: 'armor', robe: '#3a4a5a', weapon: 'banner' },
    centipede: { skin: '#3a2c26', horns: 'antler', hornC: '#c8322a', hat: 'tao', robe: '#5a2622', trim: '#f2cc6b', chest: 'eyes', marks: 'manyeyes', eyes: 'glow', mouth: 'fang', back: 'legs', legC: '#8c1c13', weapon: 'sword' },
    king: { skin: '#d6a074', hat: 'crown', robe: '#8c6b1a', trim: '#e2b04a', back: 'cape', capeC: '#b3261a', beard: 'long', eyes: 'sly', ears: 'human', mouth: 'none', weapon: 'sword' }
  };
  function mix(base, over) { return Object.assign({}, typeof base === 'string' ? P[base] : base, over || {}); }

  /* 逐难指定妖王形象 */
  const LOOKS = [
    P.shade('#5b3f96', '#9a7bd6'),                                              // 1 轻慢心魔
    mix('bandit'),                                                              // 2 水贼刘洪
    mix('dragon', { skin: '#2f6f73', skin2: '#7fb8b0', horns: 'imp', robe: '#1f4a52', finC: '#7fe3d0' }), // 3 江心恶蛟
    mix('official'),                                                            // 4 贼首刘洪
    mix('tiger'),                                                               // 5 寅将军
    mix('bear', { skin: '#6b4a34', skin2: '#c9a47a', robe: '#4a3a2a', capeC: '#5a3a26', weapon: 'club' }), // 6 熊山君
    mix('bull', { skin: '#8a6a4a', back: null, robe: '#4a5a3a', weapon: 'hammer' }), // 7 特处士
    mix('bandit', { robe: '#5a2f5a', bandC: '#2f3a52', weapon: 'sword' }),      // 8 六贼
    mix('dragon'),                                                              // 9 鹰愁涧孽龙
    mix('monk'),                                                                // 10 金池长老
    mix('bear'),                                                                // 11 黑熊精
    mix('pig'),                                                                 // 12 猪刚鬣
    mix('tiger', { robe: '#8a6a2a', weapon: 'sword', back: 'cape', capeC: '#c98a2b' }), // 13 虎先锋
    mix('marten'),                                                              // 14 黄风怪
    Object.assign(P.shade('#b9924c', '#5fa3c4', '#fff'), { crest: 'wave' }),    // 15 流沙恶浪
    mix('sha'),                                                                 // 16 流沙河妖
    P.shade('#b04a7a', '#f2a5c4'),                                              // 17 色欲心魔
    mix('child', { chest: null, robe: '#3f6f9a', trim: '#eadfc4', weapon: 'whisk', mouth: 'frown', marks: 'blush' }), // 18 清风明月
    mix('tao', { robe: '#2f5a4a', trim: '#e2b04a', hat: 'tao', pinC: '#e2b04a' }), // 19 镇元大仙
    mix('skull'),                                                               // 20 白骨夫人
    mix('soldier', { weapon: 'banner' }),                                       // 21 波月洞妖头
    mix('demon'),                                                               // 22 黄袍怪
    mix('wolf'),                                                                // 23 奎木狼
    mix('horn', { hornC: '#dfe4ec', robe: '#6b7380', trim: '#dfe4ec', weapon: 'gourd' }), // 24 银角大王
    mix('horn', { hornC: '#f2cc3a', robe: '#8c6b1a', trim: '#f2cc3a', weapon: 'fan', skin: '#e3c08a' }), // 25 金角大王
    mix('king'),                                                                // 26 假乌鸡国王
    mix('lion', { skin: '#4f9a8c', skin2: '#d5efe6', maneC: '#2f6f63', robe: '#3a4a5a' }), // 27 青毛狮子
    mix('soldier', { skin: '#c8603a', hat: 'buns', hair: '#2a1a12', chest: 'bib', robe: '#e2b04a', weapon: 'banner', weaponC: '#e0562f' }), // 28 六健将
    mix('child'),                                                               // 29 红孩儿
    mix('child', { back: 'flames', eyes: 'glow', eyeC: '#ffd84a' }),            // 30 圣婴大王
    mix('child', { back: 'lotus', robe: '#e0562f' }),                           // 31 莲台红孩儿
    mix('dragon', { skin: '#3f5a3a', skin2: '#8aa86a', hornC: '#2a3a26', horns: 'imp', robe: '#26342a', weapon: 'hammer', finC: '#6d8a4a' }), // 32 小鼍龙
    mix('tiger', { hat: 'tao', hair: '#2a1a12', chest: null, robe: '#7a2f2f', trim: '#e2b04a', weapon: 'whisk' }), // 33 虎力大仙
    mix('deer'),                                                                // 34 鹿力大仙
    mix('ram'),                                                                 // 35 羊力大仙
    mix('fish', { skin: '#7a8a5a', skin2: '#d9d2a2', finC: '#4a5a3a', chest: 'stripe', robe: '#5a4a3a', weapon: 'crook', eyes: 'old', back: null }), // 36 斑衣鳜婆
    mix('fish'),                                                                // 37 灵感大王
    mix('fish', { skin: '#f2a53a', finC: '#c8322a', robe: '#c8322a', hat: 'crown' }), // 38 金鱼精
    mix('rhino', { skin: '#4f7a8c', skin2: '#9cc4c4', horns: 'one', snout: 'bull', ears: 'droop', robe: '#2f3a52', weapon: 'spear' }), // 39 独角兕大王
    mix('rhino', { skin: '#4f7a8c', skin2: '#9cc4c4', horns: 'one', snout: 'bull', ears: 'droop', robe: '#2f3a52', weapon: 'ring', back: 'cape' }), // 40 金刚琢兕王
    mix('bull', { skin: '#4f7a8c', skin2: '#9cc4c4', robe: '#3f5a6b', back: null, weapon: 'halberd', hat: 'crown' }), // 41 青牛精
    mix('tao', { robe: '#8c2a22', trim: '#e2b04a', weapon: 'crook', eyes: 'angry', beard: 'goat', mouth: 'frown' }), // 42 如意真仙
    P.shade('#c8507a', '#f6c5d6'),                                              // 43 情关心魔
    mix('scorpion'),                                                            // 44 蝎子精
    mix('bandit', { hat: 'straw', robe: '#5a4a3a', weapon: 'club', bandC: '#3a2c26' }), // 45 草寇头领
    mix('monkey'),                                                              // 46 六耳猕猴
    Object.assign(P.shade('#d9481f', '#f7b23a', '#fff6d0'), {}),                // 47 火焰山火精
    mix('lady', { weapon: 'fan', robe: '#2f7d62', back: 'cape', capeC: '#8c1c13' }), // 48 铁扇公主
    mix('bull', { skin: '#2f3a52', skin2: '#8c9ab0', hornC: '#f2e6c8', hat: null, robe: '#8c6b1a', trim: '#f2cc3a', capeC: '#8c1c13' }), // 49 牛魔王
    mix('catfish'),                                                             // 50 奔波儿灞
    mix('bird', { back: 'heads', headsC: '#3f6f9a' }),                          // 51 九头虫
    mix('lady', { hat: 'flower', robe: '#e79aa9', trim: '#f6ead2', weapon: null }), // 52 杏仙
    mix('brow'),                                                                // 53 黄眉大王
    mix('brow', { weapon: 'bag', robe: '#e2b04a', back: 'halo' }),              // 54 黄眉老佛
    mix('snake'),                                                               // 55 红鳞大蟒
    mix('soldier', { weapon: 'bell', hat: 'bandana', bandC: '#c98a2b', robe: '#6b5a3a', chest: null }), // 56 有来有去
    mix('soldier', { skin: '#b9452f', helmC: '#8c6b1a', robe: '#5a2622', weapon: 'halberd', back: 'cape' }), // 57 麒麟山先锋
    mix('lion', { skin: '#f2cc3a', maneC: '#e2902a', horns: 'imp', hornC: '#fff', robe: '#8c1c13', weapon: 'bell' }), // 58 赛太岁
    mix('spider'),                                                              // 59 七蜘蛛精
    mix('centipede'),                                                           // 60 百眼魔君
    mix('lion', { skin: '#4f9a8c', skin2: '#d5efe6', maneC: '#2f6f63', robe: '#26342a', hat: 'crown', back: 'cape' }), // 61 青毛狮王
    mix('elephant'),                                                            // 62 黄牙白象
    mix('bird', { skin: '#e2b04a', skin2: '#f6ead2', wingC: '#e2902a', maneC: '#c8322a', robe: '#8c1c13', weapon: 'halberd', hat: 'crown' }), // 63 金翅大鹏
    mix('lion', { skin: '#4f9a8c', skin2: '#d5efe6', maneC: '#2f6f63', back: 'wings', wingC: '#e2b04a', robe: '#3a2c4a', hat: 'crown', weapon: 'halberd' }), // 64 狮驼三魔
    mix('deer', { skin: '#f3efe6', skin2: '#ffffff', robe: '#6b4a8c', weapon: 'crook', beard: 'long', beardC: '#f3efe6', eyes: 'old', browC: '#f3efe6' }), // 65 白鹿国丈
    mix('fox'),                                                                 // 66 白面狐狸
    mix('mouse', { robe: '#58a88e', hat: 'flower', hair: '#2a1a12' }),          // 67 地涌夫人
    mix('mouse', { noseC: '#f2cc3a' }),                                         // 68 金鼻白毛鼠
    mix('mouse', { robe: '#e8e3da', trim: '#3f6f9a', back: 'halo', hat: 'crown' }), // 69 半截观音
    mix('soldier', { skin: '#d6a074', ears: 'human', helmC: '#8c6b1a', robe: '#7a2f2f', weapon: 'halberd', mouth: 'frown', beard: 'stubble' }), // 70 灭法国巡城将
    mix('leopard'),                                                             // 71 南山大王
    Object.assign(P.shade('#a8783a', '#e8cf8a', '#ff5a3c'), { crest: 'crack' }), // 72 旱魃
    mix('lion', { robe: '#5a4a2a', weapon: 'spade' }),                          // 73 黄狮精
    mix('lion', { skin: '#eceae4', skin2: '#ffffff', maneC: '#b0b6c0', robe: '#3f5a6b', weapon: 'rake' }), // 74 豹头山群狮
    mix('lion', { skin: '#e2b04a', maneC: '#8c4a1a', back: 'heads', headsC: '#e2b04a', hat: 'crown', robe: '#5a2622' }), // 75 九灵元圣
    mix('rhino', { skin: '#aab8c4', skin2: '#e3ecf2', robe: '#3f6f9a', weapon: 'halberd', back: 'cape', capeC: '#dfe9ef' }), // 76 辟寒大王
    mix('rhino', { skin: '#8a7a6a', skin2: '#c9bba8', robe: '#5a4a3a', weapon: 'hammer' }), // 77 辟尘大王
    mix('rabbit'),                                                              // 78 玉兔精
    mix('bandit', { robe: '#26242c', bandC: '#26242c', weapon: 'bag' }),        // 79 铜台府大盗
    P.shade('#6b6f7a', '#c9ced6', '#fff'),                                      // 80 凡胎业障
    mix('turtle')                                                               // 81 通天河老鼋
  ];

  const MONK = { skin: '#f6dcc2', hat: 'pilu', robe: '#c8322a', trim: '#f2cc6b', chest: 'kasaya', eyes: 'closed', mouth: 'smile', ears: 'human', back: 'halo', weapon: 'crook' };

  /* =====================================================================
     法宝
     ===================================================================== */
  const TIER = [['#9a9484', '#6f6a5d', '#c7c1b0'], ['#b9844a', '#7c5226', '#e0b47a'], ['#f0c85a', '#b0812a', '#fff0b8']];
  function pedestal(c, color, tier) {
    const t = TIER[tier];
    rr(c, -0.86, 0.5, 1.72, 0.5, 0.2, t[1]);
    for (let i = -3; i <= 3; i++) el(c, i * 0.24, 0.9, 0.13, 0.12, i % 2 ? t[1] : shade(t[1].charAt(0) === '#' ? t[1] : '#6f6a5d', 0.12));
    el(c, 0, 0.52, 0.86, 0.34, t[0]); el(c, 0, 0.5, 0.7, 0.26, t[2]);
    c.beginPath(); c.ellipse(0, 0.5, 0.7, 0.26, 0, 0, TAU); c.lineWidth = 0.09; c.strokeStyle = color; c.stroke();
    el(c, 0, 0.5, 0.5, 0.17, shade(color, -0.35));
  }
  function flame(c, x, y, s, t) {
    const w = Math.sin(t * 9) * 0.08, w2 = Math.cos(t * 7) * 0.06;
    [['#b3301c', 1], ['#ef7d2a', 0.74], ['#f9cf5a', 0.46], ['#fff6d0', 0.2]].forEach(function (f, i) {
      const k = f[1] * s, sw = (i ? w : w2) * s;
      c.beginPath(); c.moveTo(x - 0.42 * k, y); c.bezierCurveTo(x - 0.62 * k, y - 0.5 * k, x - 0.1 * k + sw, y - 0.8 * k, x + sw * 2, y - 1.5 * k);
      c.bezierCurveTo(x + 0.2 * k + sw, y - 0.8 * k, x + 0.62 * k, y - 0.5 * k, x + 0.42 * k, y); c.closePath(); c.fillStyle = f[0]; c.fill();
    });
  }
  const TOWER_ART = {
    bang: function (c) {
      rr(c, -0.1, -1.08, 0.2, 1.72, 0.06, '#2b2630'); rr(c, -0.1, -1.08, 0.07, 1.72, 0.03, '#5a5462');
      [[-1.16, 0.3], [0.38, 0.3]].forEach(function (b) { rr(c, -0.16, b[0], 0.32, b[1], 0.06, '#e2b04a'); rr(c, -0.16, b[0], 0.11, b[1], 0.04, '#fff0b8'); ln(c, [-0.16, b[0] + 0.1, 0.16, b[0] + 0.1], 0.03, '#b3261a'); ln(c, [-0.16, b[0] + 0.2, 0.16, b[0] + 0.2], 0.03, '#b3261a'); });
      star(c, 0.36, -1.0, 0.16, '#fff6d0');
    },
    pa: function (c) {
      rr(c, -0.07, -0.72, 0.14, 1.36, 0.05, '#8a5a2b'); rr(c, -0.07, -0.72, 0.05, 1.36, 0.02, '#b98a4a');
      for (let i = 0; i < 9; i++) pg(c, [-0.66 + i * 0.165 - 0.05, -0.78, -0.66 + i * 0.165 + 0.05, -0.78, -0.66 + i * 0.165, -0.36], '#dfe4ec');
      rr(c, -0.76, -1.02, 1.52, 0.28, 0.1, '#e2b04a'); rr(c, -0.76, -1.02, 1.52, 0.1, 0.05, '#fff0b8');
      el(c, 0, -0.88, 0.1, 0.1, '#b3261a'); el(c, -0.5, -0.88, 0.05, 0.05, '#8c6b1a'); el(c, 0.5, -0.88, 0.05, 0.05, '#8c6b1a');
      rr(c, -0.11, -0.74, 0.22, 0.12, 0.03, '#b3261a');
    },
    shan: function (c) {
      rr(c, -0.07, 0.08, 0.14, 0.52, 0.05, '#8a5a2b');
      c.beginPath(); c.moveTo(0, 0.24); c.bezierCurveTo(-1.08, -0.02, -0.92, -1.12, 0, -1.2); c.bezierCurveTo(0.92, -1.12, 1.08, -0.02, 0, 0.24); c.closePath(); c.fillStyle = '#3f9478'; c.fill();
      c.beginPath(); c.moveTo(0, 0.24); c.bezierCurveTo(-1.08, -0.02, -0.92, -1.12, 0, -1.2); c.lineTo(0, 0.24); c.closePath(); c.fillStyle = '#58b594'; c.fill();
      ln(c, [0, 0.2, 0, -1.1], 0.045, '#1f5a46');
      [-0.7, -0.4, -0.1].forEach(function (y, i) { ln(c, [0, y + 0.3, -0.5 + i * 0.08, y - 0.06], 0.03, '#1f5a46'); ln(c, [0, y + 0.3, 0.5 - i * 0.08, y - 0.06], 0.03, '#1f5a46'); });
      rr(c, -0.13, 0.12, 0.26, 0.12, 0.04, '#e2b04a');
      ln(c, [0.07, 0.56, 0.3, 0.42], 0.035, '#b3261a'); el(c, 0.34, 0.46, 0.07, 0.12, '#c8322a', 0.5);
    },
    huo: function (c, t) {
      ln(c, [-0.4, 0.3, -0.56, 0.6], 0.1, '#6b4326'); ln(c, [0.4, 0.3, 0.56, 0.6], 0.1, '#6b4326'); ln(c, [0, 0.36, 0, 0.6], 0.1, '#6b4326');
      c.beginPath(); c.moveTo(-0.62, -0.12); c.lineTo(0.62, -0.12); c.quadraticCurveTo(0.56, 0.42, 0, 0.44); c.quadraticCurveTo(-0.56, 0.42, -0.62, -0.12); c.closePath(); c.fillStyle = '#8a5a2b'; c.fill();
      c.beginPath(); c.moveTo(-0.62, -0.12); c.lineTo(-0.2, -0.12); c.quadraticCurveTo(-0.3, 0.3, -0.1, 0.44); c.quadraticCurveTo(-0.56, 0.42, -0.62, -0.12); c.closePath(); c.fillStyle = '#b9844a'; c.fill();
      ln(c, [-0.5, 0.1, 0.5, 0.1], 0.04, '#e2b04a'); el(c, 0, 0.1, 0.07, 0.07, '#e2b04a');
      el(c, 0, -0.12, 0.66, 0.14, '#c98d3f'); el(c, 0, -0.12, 0.52, 0.09, '#3a1a12');
      if (t !== undefined) flame(c, 0, -0.1, 0.72, t);
    },
    zhou: function (c) {
      el(c, 0, 0.44, 0.3, 0.1, '#6b4326'); rr(c, -0.2, 0.26, 0.4, 0.2, 0.06, '#8a5a2b'); ln(c, [-0.06, 0.26, -0.08, 0.02], 0.025, '#c9ced6'); ln(c, [0.06, 0.26, 0.08, 0.06], 0.025, '#c9ced6');
      rr(c, -0.36, -1.16, 0.72, 1.16, 0.04, '#f2d264'); rr(c, -0.36, -1.16, 0.72, 0.14, 0.03, '#c8322a');
      ln(c, [-0.28, -0.96, -0.28, -0.08, 0.28, -0.08, 0.28, -0.96], 0.03, '#c8322a');
      ln(c, [-0.16, -0.86, 0.16, -0.86], 0.06, '#b3261a'); ln(c, [0, -0.94, 0, -0.66], 0.06, '#b3261a'); ln(c, [-0.18, -0.7, 0.18, -0.7], 0.05, '#b3261a');
      ln(c, [-0.14, -0.56, 0.14, -0.5, -0.14, -0.4, 0.14, -0.32, -0.1, -0.22], 0.055, '#b3261a'); arc(c, 0.04, -0.2, 0.08, 0, TAU, 0.04, '#b3261a');
    },
    jing: function (c) {
      rr(c, -0.34, 0.36, 0.68, 0.18, 0.06, '#7c5226'); pg(c, [-0.1, 0.38, 0.1, 0.38, 0.06, 0.1, -0.06, 0.1], '#8a5a2b');
      ln(c, [-0.08, 0.2, -0.3, 0.44], 0.04, '#c8322a'); ln(c, [0.08, 0.2, 0.3, 0.44], 0.04, '#c8322a');
      el(c, 0, -0.5, 0.68, 0.68, '#b9844a'); el(c, 0, -0.5, 0.58, 0.58, '#7c5226');
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; el(c, Math.cos(a) * 0.63, -0.5 + Math.sin(a) * 0.63, 0.06, 0.06, '#f0c85a'); }
      const g = c.createLinearGradient(-0.4, -0.9, 0.4, -0.1); g.addColorStop(0, '#f4fbff'); g.addColorStop(0.5, '#9fd8f0'); g.addColorStop(1, '#4b8fb8');
      el(c, 0, -0.5, 0.48, 0.48, g);
      ln(c, [-0.28, -0.72, 0.02, -0.82], 0.07, 'rgba(255,255,255,.85)'); ln(c, [-0.3, -0.56, -0.14, -0.62], 0.05, 'rgba(255,255,255,.7)');
    },
    zhuo: function (c) {
      el(c, 0, 0.4, 0.2, 0.07, 'rgba(255,255,255,.35)');
      c.beginPath(); c.ellipse(0, -0.42, 0.64, 0.7, 0, 0, TAU); c.ellipse(0, -0.42, 0.38, 0.44, 0, 0, TAU, true); c.fillStyle = '#dfe4ec'; c.fill();
      c.beginPath(); c.ellipse(0, -0.42, 0.64, 0.7, 0, Math.PI * 0.9, Math.PI * 1.9); c.ellipse(0, -0.42, 0.5, 0.56, 0, Math.PI * 1.9, Math.PI * 0.9, true); c.closePath(); c.fillStyle = '#ffffff'; c.fill();
      c.beginPath(); c.ellipse(0, -0.42, 0.64, 0.7, 0, Math.PI * 0.05, Math.PI * 0.75); c.ellipse(0, -0.42, 0.52, 0.58, 0, Math.PI * 0.75, Math.PI * 0.05, true); c.closePath(); c.fillStyle = '#a3acba'; c.fill();
      star(c, -0.46, -0.94, 0.17, '#fff'); star(c, 0.56, -0.1, 0.11, '#fff');
    },
    hulu: function (c) {
      const g = c.createLinearGradient(-0.5, 0, 0.5, 0); g.addColorStop(0, '#c58ae0'); g.addColorStop(0.45, '#a05ac4'); g.addColorStop(1, '#5a2a7a');
      el(c, 0, 0.02, 0.56, 0.54, g); el(c, 0, -0.66, 0.36, 0.34, g);
      rr(c, -0.08, -1.12, 0.16, 0.2, 0.04, '#7a2f2f'); rr(c, -0.12, -1.0, 0.24, 0.1, 0.03, '#e2b04a');
      arc(c, -0.12, 0.06, 0.16, Math.PI * 0.3, Math.PI * 1.7, 0.04, '#f2cc6b'); arc(c, 0.16, 0.1, 0.12, Math.PI * 1.2, Math.PI * 2.6, 0.04, '#f2cc6b'); arc(c, 0, -0.64, 0.1, Math.PI * 0.4, Math.PI * 1.9, 0.035, '#f2cc6b');
      el(c, -0.26, -0.2, 0.09, 0.16, 'rgba(255,255,255,.55)', 0.4); el(c, -0.18, -0.8, 0.06, 0.1, 'rgba(255,255,255,.55)', 0.4);
      rr(c, -0.32, -0.42, 0.64, 0.1, 0.04, '#c8322a'); pg(c, [0.2, -0.38, 0.52, -0.56, 0.46, -0.3], '#c8322a'); pg(c, [0.2, -0.36, 0.5, -0.12, 0.34, -0.14], '#c8322a'); el(c, 0.2, -0.37, 0.07, 0.07, '#e2b04a');
    },
    ta: function (c) {
      const tiers = [[0.56, 0.5], [0.45, 0.14], [0.35, -0.2], [0.25, -0.52]];
      tiers.forEach(function (t, i) {
        const w = t[0], y = t[1];
        rr(c, -w * 0.8, y - 0.2, w * 1.6, 0.24, 0.02, '#e8c15c'); rr(c, -w * 0.8, y - 0.2, w * 0.5, 0.24, 0.02, '#fff0b8');
        rr(c, -0.06, y - 0.14, 0.12, 0.18, 0.05, '#5a2622');
        c.beginPath(); c.moveTo(-w - 0.2, y - 0.2); c.quadraticCurveTo(-w - 0.06, y - 0.24, -w * 0.72, y - 0.38); c.lineTo(w * 0.72, y - 0.38); c.quadraticCurveTo(w + 0.06, y - 0.24, w + 0.2, y - 0.2);
        c.quadraticCurveTo(w + 0.08, y - 0.14, w, y - 0.16); c.lineTo(-w, y - 0.16); c.quadraticCurveTo(-w - 0.08, y - 0.14, -w - 0.2, y - 0.2); c.closePath(); c.fillStyle = i % 2 ? '#a02419' : '#b3261a'; c.fill();
        ln(c, [-w, y - 0.17, w, y - 0.17], 0.03, '#f2cc6b');
      });
      ln(c, [0, -0.9, 0, -1.14], 0.06, '#e2b04a'); el(c, 0, -1.16, 0.09, 0.09, '#fff0b8'); el(c, 0, -1.0, 0.07, 0.05, '#e2b04a');
    }
  };

  /* ---------- 对外 ---------- */
  function tierOf(t) { const n = (t.dmgLv || 0) + (t.rateLv || 0); return n >= 8 ? 2 : n >= 4 ? 1 : 0; }
  const ART = {
    INK: INK, shade: shade, el: el, pg: pg, ln: ln, rr: rr, arc: arc, star: star, sprite: sprite, newCanvas: newCanvas, ctx2d: ctx2d, flashOf: flashOf, darkOf: darkOf, clearCache: clearCache, flame: flame,
    tierOf: tierOf,
    pedestal: function (px, color, tier) { return sprite('ped' + color + tier, px, function (c) { pedestal(c, color, tier); }); },
    artifact: function (id, px) { return sprite('art' + id, px, function (c) { TOWER_ART[id](c); }); },
    /* 整座法宝（带底座与静态火焰），用于商店缩略图和安放预览 */
    towerFull: function (def, px, tier) {
      return sprite('full' + def.id + (tier || 0), px, function (c) { pedestal(c, def.color, tier || 0); c.translate(0, def.id === 'zhuo' ? -0.02 : 0); if (def.id === 'huo') TOWER_ART.huo(c, 0.4); else TOWER_ART[def.id](c); });
    },
    foe: function (type, px, frame) {
      if (type === 'wolf') return sprite('wolf' + (frame || 0), px, function (c) { wolf(c, frame); });
      if (type === 'bat') return sprite('bat' + (frame || 0), px, function (c) { bat(c, frame); });
      if (type === 'stone') return sprite('stone', px, stone);
      return sprite('foe' + type, px, function (c) { figure(c, FOES[type] || FOES.imp); });
    },
    boss: function (level, px) { return sprite('boss' + level, px, function (c) { figure(c, LOOKS[level - 1] || LOOKS[0]); }, 1.1); },
    monk: function (px) { return sprite('monk', px, function (c) { figure(c, MONK); }); },
    /* 神通图标 */
    icon: function (name, px) {
      return sprite('icon' + name, px, function (c) {
        if (name === 'ding') {
          for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ln(c, [Math.cos(a) * 0.86, Math.sin(a) * 0.86, Math.cos(a) * 1.1, Math.sin(a) * 1.1], 0.09, '#f6d57a'); }
          c.save(); c.rotate(-0.14); c.scale(1.05, 1.05); c.translate(0, 0.52); TOWER_ART.zhou(c); c.restore();
        } else {
          [[-0.62, 0.16, 0.62, 0.55], [0.62, 0.16, 0.62, 0.55], [0, 0.02, 0.92, 1]].forEach(function (m) {
            c.save(); c.translate(m[0], m[1]); c.scale(m[2], m[2]); c.globalAlpha = m[3];
            figure(c, { skin: '#a8703a', skin2: '#f2caa4', ears: 'round', earIn: '#f2caa4', snout: 'monkey', hat: 'band', chest: 'armor', robe: '#c9a04a', trim: '#c8322a', eyes: 'angry', eyeC: '#ffe27a' });
            c.restore();
          });
        }
      });
    },
    figure: figure, LOOKS: LOOKS
  };
  root.TD_ART = ART;
})((typeof GameGlobal !== 'undefined' ? GameGlobal : typeof window !== 'undefined' ? window : globalThis));
