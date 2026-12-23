/* 由 tools/build-minigame.js 从 js/view.js 复制，请改源文件 */
/* 西游八十一难塔防 · 战场画面
   法宝、妖怪、特效、横幅都画在一张战场画布上；网页版与微信小游戏共用这一份 */
(function (root) {
  'use strict';
  const D = root.TD_DATA, A = root.TD_ART, SC = root.TD_SCENE;
  const TAU = Math.PI * 2;
  const GLYPH = '"Ma Shan Zheng","STKaiti","Kaiti SC","KaiTi","楷体","WenQuanYi Zen Hei",serif';
  const UI = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC","WenQuanYi Zen Hei",sans-serif';

  /* opt: { canvas, glyphFont, uiFont, snd(name), on(type, ev) }
     on 会收到 leak / won / lost 三种事件，由宿主决定界面上怎么反应 */
  function create(opt) {
    const cv = opt.canvas, ctx = A.ctx2d(cv);
    const GLYPH_FONT = opt.glyphFont || GLYPH, UI_FONT = opt.uiFont || UI;
    const snd = opt.snd || function () {}, emit = opt.on || function () {};
    let G = null, cell = 48, dpr = 1, terrain = null, gateG = null, caveBusy = false, lastRes = 0;
    let shopSel = null, towerSel = null, hover = null, pending = null, veil = false;   // 每帧由宿主传入
    const floats = [], parts = [], ghosts = [];
    let ambient = null, banner = null, shake = 0, monkFlash = 0;

    function setGame(g) {
      G = g; floats.length = 0; parts.length = 0; ghosts.length = 0; banner = null; shake = 0; monkFlash = 0;
      ambient = new SC.Ambient(G.info.theme, G.W, G.H);
    }
    /* c：每格的逻辑像素；d：设备像素比。地貌底图在这里重画 */
    function fit(c, d) {
      if (!G) return;
      cell = c; dpr = d;
      if (cv.style) { cv.style.width = G.W * cell + 'px'; cv.style.height = G.H * cell + 'px'; }
      cv.width = Math.round(G.W * cell * dpr); cv.height = Math.round(G.H * cell * dpr);
      const r = cell * dpr;
      if (r !== lastRes) { lastRes = r; A.clearCache(); }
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

    function render(now, ui) {
      if (!G || !terrain) return;
      ui = ui || {};
      shopSel = ui.shopSel || null; towerSel = ui.towerSel || null; hover = ui.hover || null; pending = ui.pending || null; veil = !!ui.veil;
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
      if (veil) {
        ctx.fillStyle = 'rgba(12,9,7,.55)'; ctx.fillRect(0, 0, G.W * c, G.H * c);
        ctx.fillStyle = '#efe6d2'; ctx.font = (c * 1.1) + 'px ' + GLYPH_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('暂 停', G.W * c / 2, G.H * c / 2);
      }
    }

    /* ---------- 对局事件 → 飘字 / 粒子 / 音效 ---------- */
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
            emit('leak', e);
            break;
          }
          case 'wave': snd(e.boss ? 'boss' : 'wave'); if (e.boss) showBanner('last', '最后一波', '妖王压阵，守住唐僧', 1.6); else showBanner('wave', '第' + D.cnNum(e.n) + '波', '', 1.3); break;
          case 'boss': showBanner('boss', e.name, '神通 · ' + D.ABILITIES[G.info.ability].name + (G.portrait ? '' : '：' + D.ABILITIES[G.info.ability].desc), 2.8); shake = Math.max(shake, 0.35); break;
          case 'ability': floats.push({ x: e.x, y: e.y - 0.8, text: e.name, color: '#ffd9a0', ttl: 1.3, max: 1.3, size: 0.34, glyph: true }); break;
          case 'split': floats.push({ x: e.x, y: e.y - 0.8, text: '分身化形', color: '#ffd9a0', ttl: 1.3, max: 1.3, size: 0.36, glyph: true }); break;
          case 'cleared': floats.push({ x: G.W / 2, y: G.H / 2, text: '清场赏金 +' + e.gold, color: '#f2cc6b', ttl: 1.4, max: 1.4, size: 0.42, big: true }); break;
          case 'bonus': floats.push({ x: G.W / 2, y: G.H / 2 - 0.6, text: '提前召唤 +' + e.gold, color: '#f2cc6b', ttl: 1.4, max: 1.4, size: 0.38, big: true }); break;
          case 'skill': snd('skill'); break;
          case 'won': emit('won', e); break;
          case 'lost': emit('lost', e); break;
        }
      }
      evs.length = 0;
    }

    /* 飘字、粒子、白影、横幅随时间消退 */
    function tick(dt, o) {
      o = o || {};
      const speed = o.speed || 1;
      for (let i = floats.length - 1; i >= 0; i--) { floats[i].ttl -= dt; if (floats[i].ttl <= 0) floats.splice(i, 1); }
      for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.ttl -= dt; if (p.ttl <= 0) { parts.splice(i, 1); continue; } p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 2; }
      if (!o.paused && !o.bookOpen) {
        for (let i = ghosts.length - 1; i >= 0; i--) { ghosts[i].ttl -= dt * Math.min(2, speed); if (ghosts[i].ttl <= 0) ghosts.splice(i, 1); }
        if (banner) { banner.t += dt; if (banner.t >= banner.max) banner = null; }
      }
      if (G && G.over() && !o.endOpen) for (let i = G.fx.length - 1; i >= 0; i--) { G.fx[i].ttl -= dt; if (G.fx[i].ttl <= 0) G.fx.splice(i, 1); }
      if (ambient && !o.bookOpen) ambient.step(dt);
      if (shake > 0) shake = Math.max(0, shake - dt * 2);
      if (monkFlash > 0) monkFlash = Math.max(0, monkFlash - dt);
    }

    return {
      canvas: cv, setGame: setGame, fit: fit, render: render, drain: drain, tick: tick, showBanner: showBanner,
      cell: function () { return cell; }, dpr: function () { return dpr; }
    };
  }

  root.TD_VIEW = { create: create, GLYPH_FONT: GLYPH, UI_FONT: UI };
})((typeof GameGlobal !== 'undefined' ? GameGlobal : typeof window !== 'undefined' ? window : globalThis));
