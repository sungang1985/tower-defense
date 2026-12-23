/* 由 tools/build-minigame.js 从 js/sim.js 复制，请改源文件 */
/* 西游八十一难塔防 · 对局逻辑（不依赖 DOM，可在 Node 中跑自动对局） */
(function (root) {
  'use strict';
  const D = root.TD_DATA || (typeof require !== 'undefined' ? require('./data.js') : null);

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* ---------- 难度曲线 ---------- */
  const TUNE = {
    hpBase: 1.0,
    hpLin: 0.045,        // 每关妖怪血量线性增长
    hpQuad: 0.0005,
    waveHp: 0.22,        // 每波血量增长
    rewardPow: 0.85,     // 赏金随血量倍率的幂次
    startGold: 230,
    budget: 250,
    budgetWave: 0.42,
    bossHp: 1.4,
    lives: 20
  };

  function hpScale(L) { return TUNE.hpBase + TUNE.hpLin * (L - 1) + TUNE.hpQuad * (L - 1) * (L - 1); }
  function rewardScale(L) { return Math.pow(hpScale(L), TUNE.rewardPow); }
  function waveCount(L) { return Math.min(10, 5 + Math.floor(L / 12)) + (L % 9 === 0 ? 1 : 0); }
  function startGold(L) { return Math.round(TUNE.startGold * rewardScale(L) / 5) * 5; }

  /* ---------- 地图：沿长轴单调前进的折线路径 ---------- */
  function buildMap(level, portrait) {
    const W = portrait ? 10 : 18, H = portrait ? 15 : 10;
    const rng = mulberry32(level * 7919 + (portrait ? 104729 : 0) + 20240);
    const horiz = W >= H, M = horiz ? W : H, C = horiz ? H : W;
    const maxK = Math.min(5, Math.floor((M - 3) / 3));
    const style = rng() < 0.5 ? 'snake' : 'wander';
    const k = 2 + Math.floor(rng() * (maxK - 1));
    // 拐点在长轴上的位置，间距至少 3
    const slack = (M - 2) - 1 - (k - 1) * 3;
    const cuts = [];
    for (let i = 0; i < slack; i++) cuts.push(Math.floor(rng() * (k + 1)));
    const extra = new Array(k + 1).fill(0);
    cuts.forEach(function (c) { extra[c]++; });
    const ms = [];
    let m = 1 + extra[0];
    for (let i = 0; i < k; i++) { ms.push(m); m += 3 + extra[i + 1]; }
    // 短轴坐标
    const lo = 1, hi = C - 2, cs = [];
    if (style === 'snake') {
      let side = rng() < 0.5;
      for (let i = 0; i <= k; i++) {
        cs.push(side ? lo + Math.floor(rng() * 2) : hi - Math.floor(rng() * 2));
        side = !side;
      }
    } else {
      cs.push(lo + Math.floor(rng() * (hi - lo + 1)));
      for (let i = 1; i <= k; i++) {
        const prev = cs[i - 1];
        let c = prev, tries = 0;
        do { c = lo + Math.floor(rng() * (hi - lo + 1)); tries++; } while (Math.abs(c - prev) < 3 && tries < 30);
        if (Math.abs(c - prev) < 3) c = prev - lo > hi - prev ? lo : hi;
        cs.push(c);
      }
    }
    // 拐角（长轴 m，短轴 c）
    // 妖洞洞口一律朝下：横屏时妖洞在第一格路的正上方，妖怪出洞后拐上大路；竖屏时妖洞在顶边，路径总长不变
    let corners = horiz ? [[0, cs[0] - 1], [0, cs[0]]] : [[-1, cs[0]]];
    for (let i = 0; i < k; i++) { corners.push([ms[i], cs[i]]); corners.push([ms[i], cs[i + 1]]); }
    corners.push([M - 1, cs[k]]);
    // 镜像：横屏左右翻，竖屏也左右翻（妖洞始终在上、唐僧在下）
    if (rng() < 0.5) corners = corners.map(function (p) { return horiz ? [M - 1 - p[0], p[1]] : [p[0], C - 1 - p[1]]; });
    // 路径格
    const cellSet = {}, cells = [];
    for (let i = 0; i < corners.length - 1; i++) {
      const a = corners[i], b = corners[i + 1];
      const dm = Math.sign(b[0] - a[0]), dc = Math.sign(b[1] - a[1]);
      let pm = a[0], pc = a[1];
      for (;;) {
        if (pm >= 0 && pm < M) {
          const x = horiz ? pm : pc, y = horiz ? pc : pm, key = x + ',' + y;
          if (!cellSet[key]) { cellSet[key] = true; cells.push({ x: x, y: y }); }
        }
        if (pm === b[0] && pc === b[1]) break;
        pm += dm; pc += dc;
      }
    }
    const pts = corners.map(function (p) {
      return horiz ? { x: p[0] + 0.5, y: p[1] + 0.5 } : { x: p[1] + 0.5, y: p[0] + 0.5 };
    });
    const segs = []; let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const len = Math.abs(pts[i + 1].x - pts[i].x) + Math.abs(pts[i + 1].y - pts[i].y);
      segs.push({ a: pts[i], b: pts[i + 1], len: len, start: total });
      total += len;
    }
    // 障碍：不可建造的山石水泽
    const blocked = {};
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!cellSet[x + ',' + y] && rng() < 0.075) blocked[x + ',' + y] = 1 + Math.floor(rng() * 3);
    }
    return { W: W, H: H, cells: cells, cellSet: cellSet, pts: pts, segs: segs, len: total, blocked: blocked, seed: Math.floor(rng() * 1e9) };
  }

  /* ---------- 波次 ---------- */
  const SPAWN_GAP = { imp: 0.7, wolf: 0.5, bat: 0.32, bear: 1.7, shaman: 1.5, stone: 1.25, elite: 3.2 };
  const WEIGHT = { imp: 3, wolf: 2, bat: 2, bear: 1.6, shaman: 1, stone: 1.4 };

  function genWaves(level, map) {
    const rng = mulberry32(level * 104651 + 777);
    const N = waveCount(level), S = hpScale(level);
    const pf = Math.pow(Math.min(1.6, Math.max(0.7, map.len / 32)), 0.75);
    const pool = Object.keys(WEIGHT).filter(function (k) { return D.ENEMIES[k].from <= level; });
    const waves = [];
    for (let w = 0; w < N; w++) {
      const last = w === N - 1;
      const hpMul = S * pf * (1 + TUNE.waveHp * w);
      let budget = TUNE.budget * (1 + TUNE.budgetWave * w) * (1 + 0.008 * level);
      if (last) budget *= 0.75;
      let g = 1;
      if (w >= 1 && rng() < 0.75) g++;
      if (w >= 3 && rng() < 0.45) g++;
      g = Math.min(g, pool.length);
      const picks = [], bag = pool.slice();
      for (let i = 0; i < g; i++) {
        let tot = 0; bag.forEach(function (k) { tot += WEIGHT[k]; });
        let r = rng() * tot, idx = 0;
        for (; idx < bag.length - 1; idx++) { r -= WEIGHT[bag[idx]]; if (r <= 0) break; }
        picks.push(bag.splice(idx, 1)[0]);
      }
      const spawns = []; let tEnd = 0;
      picks.forEach(function (type, gi) {
        const share = budget / picks.length;
        const n = Math.max(2, Math.round(share / D.ENEMIES[type].hp));
        const t0 = gi * (2.5 + rng() * 2.5);
        for (let i = 0; i < n; i++) {
          const t = t0 + i * SPAWN_GAP[type] * (0.9 + rng() * 0.2);
          spawns.push({ t: t, type: type, hpMul: hpMul });
          tEnd = Math.max(tEnd, t);
        }
      });
      if (level >= D.ENEMIES.elite.from && w >= 2 && (w % 3 === 2 || last)) {
        const ne = 1 + Math.floor((w - 2) / 3) + Math.floor(level / 40);
        for (let i = 0; i < ne; i++) {
          const t = tEnd * 0.5 + i * SPAWN_GAP.elite;
          spawns.push({ t: t, type: 'elite', hpMul: hpMul });
          tEnd = Math.max(tEnd, t);
        }
      }
      if (last) {
        let bk = TUNE.bossHp * (0.6 + 0.4 * Math.min(1, level / 36)) * (1 + 0.1 * (N - 5));
        if (level % 9 === 0) bk *= 1.35;
        if (level === 81) bk *= 1.3;
        spawns.push({ t: tEnd + 3, type: 'boss', hpMul: S * pf * (1 + TUNE.waveHp * w) * bk });
      }
      spawns.sort(function (a, b) { return a.t - b.t; });
      const counts = {};
      spawns.forEach(function (s) { counts[s.type] = (counts[s.type] || 0) + 1; });
      waves.push({ spawns: spawns, counts: counts, total: spawns.length, hpMul: hpMul });
    }
    return waves;
  }

  /* ---------- 对局 ---------- */
  function Game(level, opts) {
    opts = opts || {};
    this.level = level;
    this.info = D.LEVELS[level - 1];
    this.portrait = !!opts.portrait;
    this.map = buildMap(level, this.portrait);
    this.W = this.map.W; this.H = this.map.H;
    this.S = hpScale(level); this.R = rewardScale(level);
    this.waves = genWaves(level, this.map);
    this.gold = startGold(level);
    this.maxLives = TUNE.lives; this.lives = TUNE.lives;
    this.towers = []; this.enemies = []; this.shots = []; this.fx = []; this.events = [];
    this.grid = {};
    this.time = 0; this.waveIdx = -1; this.state = 'prep';
    this.spawnQ = []; this.countdown = 0; this.waveSpawned = 0; this.waveKilled = 0;
    this.skills = { ding: { cd: 0, max: 50 }, hao: { cd: 0, max: 40 } };
    this.stats = { kills: 0, earned: 0, built: 0, leaked: 0 };
    this.uid = 1;
    this.rng = mulberry32(level * 31 + 5);
  }

  const P = Game.prototype;

  P.posAt = function (d) {
    const segs = this.map.segs;
    if (d <= 0) return { x: segs[0].a.x, y: segs[0].a.y };
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      if (d <= s.start + s.len) {
        const t = (d - s.start) / s.len;
        return { x: s.a.x + (s.b.x - s.a.x) * t, y: s.a.y + (s.b.y - s.a.y) * t };
      }
    }
    const l = segs[segs.length - 1];
    return { x: l.b.x, y: l.b.y };
  };

  P.towerDef = function (id) { return D.TOWERS.find(function (t) { return t.id === id; }); };

  P.canBuild = function (cx, cy) {
    if (cx < 0 || cy < 0 || cx >= this.W || cy >= this.H) return false;
    const k = cx + ',' + cy;
    return !this.map.cellSet[k] && !this.map.blocked[k] && !this.grid[k];
  };

  P.build = function (id, cx, cy) {
    const def = this.towerDef(id);
    if (!def || !this.canBuild(cx, cy) || this.gold < def.cost || this.over()) return null;
    this.gold -= def.cost;
    const t = {
      id: this.uid++, def: def, cx: cx, cy: cy, x: cx + 0.5, y: cy + 0.5,
      dmgLv: 0, rateLv: 0, cool: 0.15, mode: def.kind === 'snipe' ? 'strong' : 'first',
      disabledUntil: 0, spent: def.cost, beamId: 0, beamRamp: 0, kills: 0, anim: 0, angle: 0, born: this.time
    };
    this.towers.push(t); this.grid[cx + ',' + cy] = t;
    this.stats.built++;
    this.events.push({ t: 'build', x: t.x, y: t.y });
    return t;
  };

  P.tDmg = function (t) { return t.def.dmg * (1 + D.UPGRADE.dmgStep * t.dmgLv); };
  P.tCd = function (t) { return t.def.cd * Math.pow(D.UPGRADE.rateStep, t.rateLv); };
  P.tRange = function (t) { return t.def.range * (1 + D.UPGRADE.rangeStep * (t.dmgLv + t.rateLv)); };
  P.upCost = function (t, path) {
    const lv = path === 'dmg' ? t.dmgLv : t.rateLv;
    return lv >= D.UPGRADE.max ? Infinity : D.UPGRADE.cost(t.def.cost, lv);
  };
  P.upgrade = function (t, path) {
    const c = this.upCost(t, path);
    if (this.gold < c || this.over()) return false;
    this.gold -= c; t.spent += c;
    if (path === 'dmg') t.dmgLv++; else t.rateLv++;
    this.events.push({ t: 'upgrade', x: t.x, y: t.y });
    return true;
  };
  P.sellValue = function (t) { return Math.floor(t.spent * D.UPGRADE.sellRatio); };
  P.sell = function (t) {
    const i = this.towers.indexOf(t);
    if (i < 0) return false;
    this.towers.splice(i, 1); delete this.grid[t.cx + ',' + t.cy];
    this.gold += this.sellValue(t);
    this.events.push({ t: 'sell', x: t.x, y: t.y });
    return true;
  };

  P.over = function () { return this.state === 'won' || this.state === 'lost'; };

  P.canCallNext = function () {
    if (this.over() || this.waveIdx >= this.waves.length - 1) return false;
    return this.state === 'prep' || this.state === 'between' || (this.state === 'wave' && this.spawnQ.length === 0);
  };
  P.earlyBonus = function () {
    if (this.state === 'between') return Math.round(Math.ceil(this.countdown) * 2 * this.R);
    if (this.state === 'wave' && this.spawnQ.length === 0) return Math.round(12 * this.R);
    return 0;
  };
  P.callNext = function () {
    if (!this.canCallNext()) return false;
    const bonus = this.earlyBonus();
    if (bonus > 0) { this.gold += bonus; this.stats.earned += bonus; this.events.push({ t: 'bonus', gold: bonus }); }
    this.waveIdx++;
    const w = this.waves[this.waveIdx], base = this.waveT0 = this.time;
    const q = this.spawnQ;
    w.spawns.forEach(function (s) { q.push({ at: base + s.t, type: s.type, hpMul: s.hpMul }); });
    this.state = 'wave';
    this.waveSpawned = 0; this.waveKilled = 0;
    this.events.push({ t: 'wave', n: this.waveIdx + 1, boss: this.waveIdx === this.waves.length - 1 });
    return true;
  };

  P.spawn = function (type, hpMul, d) {
    const def = D.ENEMIES[type], boss = type === 'boss';
    const hp = def.hp * hpMul;
    const e = {
      id: this.uid++, type: type, def: def, boss: boss,
      name: boss ? this.info.boss : def.name, glyph: boss ? this.info.glyph : def.glyph,
      d: d || 0, x: 0, y: 0, hp: hp, maxHp: hp,
      speed: def.speed, armor: (def.armor || 0) * Math.sqrt(this.S), reward: Math.round(def.reward * this.R),
      lives: def.lives || 1, r: def.r, immune: !!def.immune,
      slowUntil: 0, slowF: 1, stunUntil: 0, burnUntil: 0, burnDps: 0, vulnUntil: 0, vulnAmt: 0,
      shield: 0, flash: 0, dead: false, abT: 0, charging: 0, healT: 2.5, hpMul: hpMul
    };
    if (boss) {
      e.ability = this.info.ability; e.abilityN = this.info.abilityN;
      e.abT = e.ability === 'shield' ? 1 : 5;
    }
    const p = this.posAt(e.d); e.x = p.x; e.y = p.y;
    this.enemies.push(e);
    if (boss) this.events.push({ t: 'boss', name: e.name });
    return e;
  };

  P.hurt = function (e, amt, src, pierce) {
    if (e.dead) return;
    if (e.vulnUntil > this.time) amt *= 1 + e.vulnAmt;
    if (!pierce && e.armor > 0) amt = Math.max(amt * 0.3, amt - e.armor);
    if (e.shield > 0) { const a = Math.min(e.shield, amt); e.shield -= a; amt -= a; }
    e.hp -= amt; e.flash = 0.12;
    if (e.hp <= 0) this.kill(e, src);
  };

  P.kill = function (e, src) {
    e.dead = true; e.hp = 0;
    this.gold += e.reward; this.stats.earned += e.reward; this.stats.kills++;
    if (!e.child) this.waveKilled++;
    if (src) src.kills++;
    this.events.push({ t: 'kill', x: e.x, y: e.y, gold: e.reward, boss: e.boss, e: e });
    if (e.boss && e.ability === 'split') {
      const n = e.abilityN;
      for (let i = 0; i < n; i++) {
        const c = this.spawn('elite', e.hpMul * 0.9 / Math.sqrt(n), Math.max(0, e.d - i * 0.45));
        c.child = true; c.mini = true; c.name = e.name + '分身'; c.glyph = e.glyph; c.reward = Math.round(c.reward * 0.5);
      }
      this.events.push({ t: 'split', x: e.x, y: e.y });
    }
  };

  P.applySlow = function (e, f, dur) {
    if (e.immune || e.charging > 0) return;
    if (e.boss) f = 1 - (1 - f) * 0.5;
    if (e.slowUntil < this.time || f <= e.slowF) e.slowF = f;
    e.slowUntil = Math.max(e.slowUntil, this.time + dur);
  };
  P.applyStun = function (e, dur) {
    if (e.immune || e.charging > 0) return;
    if (e.boss) dur *= 0.3;
    e.stunUntil = Math.max(e.stunUntil, this.time + dur);
  };

  P.inRange = function (x, y, r) {
    const out = [], es = this.enemies;
    for (let i = 0; i < es.length; i++) {
      const e = es[i];
      if (e.dead) continue;
      const dx = e.x - x, dy = e.y - y, rr = r + e.r * 0.5;
      if (dx * dx + dy * dy <= rr * rr) out.push(e);
    }
    return out;
  };

  P.pickTarget = function (t, list) {
    const kind = t.def.kind, now = this.time;
    let best = null, bestV = -Infinity;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      let v;
      if (t.mode === 'first') v = e.d;
      else if (t.mode === 'last') v = -e.d;
      else if (t.mode === 'strong') v = e.hp + e.shield + e.d * 0.001;
      else v = -(e.hp + e.shield) + e.d * 0.001;
      if (kind === 'stun' && (e.immune || e.stunUntil > now + 0.2)) v -= 1e6;
      if (kind === 'gust' && (e.immune || e.slowUntil > now + 0.6)) v -= 1e6;
      if (v > bestV) { bestV = v; best = e; }
    }
    return best;
  };

  P.fire = function (t) {
    const def = t.def, range = this.tRange(t), list = this.inRange(t.x, t.y, range);
    if (!list.length) { t.beamId = 0; t.beamRamp = 0; return false; }
    const dmg = this.tDmg(t), now = this.time, self = this;
    let e;
    if (def.kind === 'beam' && t.beamId) {
      e = list.find(function (x) { return x.id === t.beamId; });
    }
    if (!e) { e = this.pickTarget(t, list); if (def.kind === 'beam') { t.beamId = e.id; t.beamRamp = 0; } }
    t.angle = Math.atan2(e.y - t.y, e.x - t.x); t.anim = 0.18;
    switch (def.kind) {
      case 'melee':
        this.fx.push({ k: 'swing', x: t.x, y: t.y, tx: e.x, ty: e.y, ttl: 0.14, max: 0.14, c: def.color });
        this.hurt(e, dmg, t);
        break;
      case 'sweep':
        this.fx.push({ k: 'sweep', x: t.x, y: t.y, r: range, ttl: 0.25, max: 0.25, c: def.color });
        list.forEach(function (x) { self.hurt(x, dmg, t); });
        break;
      case 'gust': {
        const hit = this.inRange(e.x, e.y, def.splash);
        this.fx.push({ k: 'gust', x: t.x, y: t.y, tx: e.x, ty: e.y, r: def.splash, ttl: 0.4, max: 0.4, c: def.color });
        hit.forEach(function (x) { self.applySlow(x, 1 - def.slow, def.slowDur); self.hurt(x, dmg, t); });
        break;
      }
      case 'stun':
        this.fx.push({ k: 'talisman', x: t.x, y: t.y, tx: e.x, ty: e.y, ttl: 0.35, max: 0.35, c: def.color });
        this.applyStun(e, def.stun * (1 + 0.1 * t.dmgLv));
        this.hurt(e, dmg, t);
        break;
      case 'beam': {
        const mult = 1 + Math.min(def.rampMax, t.beamRamp);
        t.beamRamp += def.ramp;
        e.vulnUntil = now + 1.2; e.vulnAmt = def.vuln;
        this.fx.push({ k: 'beam', x: t.x, y: t.y, tx: e.x, ty: e.y, ttl: 0.12, max: 0.12, c: def.color, w: mult });
        this.hurt(e, dmg * mult, t);
        break;
      }
      case 'bounce': {
        const chain = [e]; let cur = e, d = dmg;
        this.hurt(e, d, t);
        for (let b = 0; b < def.bounces; b++) {
          let nx = null, nd = def.hop * def.hop;
          for (let i = 0; i < this.enemies.length; i++) {
            const o = this.enemies[i];
            if (o.dead || chain.indexOf(o) >= 0) continue;
            const dd = (o.x - cur.x) * (o.x - cur.x) + (o.y - cur.y) * (o.y - cur.y);
            if (dd < nd) { nd = dd; nx = o; }
          }
          if (!nx) break;
          d *= def.falloff; chain.push(nx); cur = nx;
          this.hurt(nx, d, t);
        }
        this.fx.push({ k: 'chain', pts: [{ x: t.x, y: t.y }].concat(chain.map(function (c) { return { x: c.x, y: c.y }; })), ttl: 0.28, max: 0.28, c: def.color });
        break;
      }
      case 'fire':
      case 'snipe':
      case 'bomb':
        this.shots.push({
          k: def.kind, x: t.x, y: t.y, tx: e.x, ty: e.y, target: e, tower: t, dmg: dmg,
          speed: def.kind === 'snipe' ? 16 : def.kind === 'bomb' ? 9 : 8, c: def.color
        });
        break;
    }
    this.events.push({ t: 'shoot', k: def.kind });
    return true;
  };

  P.hitShot = function (s) {
    const def = s.tower.def, self = this;
    if (s.k === 'fire') {
      this.fx.push({ k: 'boom', x: s.tx, y: s.ty, r: def.splash, ttl: 0.3, max: 0.3, c: def.color });
      const burn = def.burn * (1 + D.UPGRADE.dmgStep * s.tower.dmgLv);
      this.inRange(s.tx, s.ty, def.splash).forEach(function (e) {
        self.hurt(e, s.dmg, s.tower);
        if (!e.dead) {
          e.burnDps = Math.max(e.burnUntil > self.time ? e.burnDps : 0, burn);
          e.burnUntil = self.time + def.burnDur; e.burnSrc = s.tower;
        }
      });
    } else if (s.k === 'bomb') {
      this.fx.push({ k: 'thunder', x: s.tx, y: s.ty, r: def.splash, ttl: 0.4, max: 0.4, c: def.color });
      this.inRange(s.tx, s.ty, def.splash).forEach(function (e) { self.hurt(e, s.dmg, s.tower); });
    } else if (s.k === 'snipe') {
      const e = s.target;
      if (e && !e.dead) {
        this.hurt(e, s.dmg, s.tower);
        if (!e.dead && !e.boss && e.type !== 'elite' && e.hp / e.maxHp < def.execute) {
          this.fx.push({ k: 'suck', x: e.x, y: e.y, tx: s.tower.x, ty: s.tower.y, ttl: 0.35, max: 0.35, c: def.color });
          this.kill(e, s.tower);
        } else {
          this.fx.push({ k: 'boom', x: s.tx, y: s.ty, r: 0.35, ttl: 0.2, max: 0.2, c: def.color });
        }
      }
    }
  };

  P.useSkill = function (id) {
    const sk = this.skills[id], self = this;
    if (!sk || sk.cd > 0 || this.over() || this.state === 'prep') return false;
    sk.cd = sk.max;
    if (id === 'ding') {
      this.enemies.forEach(function (e) { if (!e.dead) self.applyStun(e, 3.2); });
      this.fx.push({ k: 'screen', ttl: 0.6, max: 0.6, c: '#f0dc82' });
    } else if (id === 'hao') {
      const w = Math.max(0, this.waveIdx);
      const dmg = 55 * this.S * (1 + TUNE.waveHp * w);
      this.enemies.slice().forEach(function (e) {
        if (e.dead) return;
        self.fx.push({ k: 'swing', x: e.x - 0.5, y: e.y - 0.5, tx: e.x, ty: e.y, ttl: 0.25, max: 0.25, c: '#e0a526' });
        self.hurt(e, dmg, null, true);
      });
      this.fx.push({ k: 'screen', ttl: 0.4, max: 0.4, c: '#e0a526' });
    }
    this.events.push({ t: 'skill', id: id });
    return true;
  };

  P.bossTick = function (e, dt) {
    const ab = e.ability, self = this;
    if (e.charging > 0) e.charging -= dt;
    if (ab === 'heal') {
      if (e.burnUntil <= this.time && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.007 * dt);
      return;
    }
    if (ab === 'split') return;
    e.abT -= dt;
    if (e.abT > 0) return;
    if (ab === 'summon') {
      e.abT = 7.5;
      const type = this.level >= 2 && this.rng() < 0.4 ? 'wolf' : 'imp';
      for (let i = 0; i < 3; i++) { const c = this.spawn(type, e.hpMul * 0.8, Math.max(0, e.d - 0.3 - i * 0.4)); c.child = true; c.reward = Math.round(c.reward * 0.5); }
      this.events.push({ t: 'ability', name: '呼喝群妖', x: e.x, y: e.y });
    } else if (ab === 'charge') {
      e.abT = 9; e.charging = 2.2; e.slowUntil = 0; e.stunUntil = 0;
      this.events.push({ t: 'ability', name: '驾风疾行', x: e.x, y: e.y });
    } else if (ab === 'shield') {
      e.abT = 11; e.shield = e.maxHp * 0.07; e.shieldMax = e.shield;
      this.events.push({ t: 'ability', name: '护体罡气', x: e.x, y: e.y });
    } else if (ab === 'disarm') {
      e.abT = 10;
      const R = 2.6, until = this.time + 2.5;
      this.towers.forEach(function (t) {
        if ((t.x - e.x) * (t.x - e.x) + (t.y - e.y) * (t.y - e.y) <= R * R) t.disabledUntil = until;
      });
      this.fx.push({ k: 'ring', x: e.x, y: e.y, r: R, ttl: 0.6, max: 0.6, c: '#c9ced6' });
      this.events.push({ t: 'ability', name: '收摄法宝', x: e.x, y: e.y });
    }
  };

  P.step = function (dt) {
    if (this.over()) return;
    const now = this.time += dt, self = this;
    for (const k in this.skills) if (this.skills[k].cd > 0) this.skills[k].cd = Math.max(0, this.skills[k].cd - dt);

    if (this.state === 'between') {
      this.countdown -= dt;
      if (this.countdown <= 0) { this.countdown = 0; this.callNext(); }
    }
    while (this.spawnQ.length && this.spawnQ[0].at <= now) {
      const s = this.spawnQ.shift();
      this.spawn(s.type, s.hpMul, 0); this.waveSpawned++;
    }

    // 妖怪
    const es = this.enemies;
    for (let i = 0; i < es.length; i++) {
      const e = es[i];
      if (e.dead) continue;
      if (e.flash > 0) e.flash -= dt;
      if (e.burnUntil > now) { this.hurt(e, e.burnDps * dt, e.burnSrc, true); if (e.dead) continue; e.flash = 0; }
      if (e.boss) this.bossTick(e, dt);
      if (e.def.heal) {
        e.healT -= dt;
        if (e.healT <= 0) {
          e.healT = 2.5;
          let any = false;
          for (let j = 0; j < es.length; j++) {
            const o = es[j];
            if (o.dead || o === e || o.hp >= o.maxHp) continue;
            if ((o.x - e.x) * (o.x - e.x) + (o.y - e.y) * (o.y - e.y) <= 1.7 * 1.7) {
              o.hp = Math.min(o.maxHp, o.hp + o.maxHp * e.def.heal * (o.boss ? 0.2 : 1)); any = true;
            }
          }
          if (any) this.fx.push({ k: 'ring', x: e.x, y: e.y, r: 1.7, ttl: 0.5, max: 0.5, c: '#58c9a3' });
        }
      }
      if (e.stunUntil > now) continue;
      let sp = e.speed;
      if (e.charging > 0) sp *= 2.6; else if (e.slowUntil > now) sp *= e.slowF;
      e.d += sp * dt;
      if (e.d >= this.map.len) {
        e.dead = true; e.leaked = true;
        if (!e.child) this.waveKilled++;
        this.lives = Math.max(0, this.lives - e.lives); this.stats.leaked++;
        this.events.push({ t: 'leak', n: e.lives, boss: e.boss });
        continue;
      }
      const p = this.posAt(e.d); e.x = p.x; e.y = p.y;
    }

    // 法宝
    for (let i = 0; i < this.towers.length; i++) {
      const t = this.towers[i];
      if (t.anim > 0) t.anim -= dt;
      if (t.disabledUntil > now) continue;
      t.cool -= dt;
      if (t.cool <= 0) {
        if (this.fire(t)) t.cool += this.tCd(t); else t.cool = 0.08;
        if (t.cool < 0) t.cool = 0;
      }
    }

    // 飞行中的法宝
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      if (s.target && !s.target.dead) { s.tx = s.target.x; s.ty = s.target.y; }
      const dx = s.tx - s.x, dy = s.ty - s.y, dist = Math.sqrt(dx * dx + dy * dy), mv = s.speed * dt;
      if (dist <= mv) { this.shots.splice(i, 1); this.hitShot(s); }
      else { s.x += dx / dist * mv; s.y += dy / dist * mv; }
    }

    for (let i = this.fx.length - 1; i >= 0; i--) { this.fx[i].ttl -= dt; if (this.fx[i].ttl <= 0) this.fx.splice(i, 1); }
    if (es.some(function (e) { return e.dead; })) this.enemies = es.filter(function (e) { return !e.dead; });

    if (this.lives <= 0) { this.state = 'lost'; this.events.push({ t: 'lost' }); return; }
    if (this.state === 'wave' && this.spawnQ.length === 0 && this.enemies.length === 0) {
      if (this.waveIdx >= this.waves.length - 1) {
        this.state = 'won'; this.events.push({ t: 'won' });
      } else {
        const bonus = Math.round((15 + 5 * this.waveIdx) * this.R);
        this.gold += bonus; this.stats.earned += bonus;
        this.state = 'between'; this.countdown = 12;
        this.events.push({ t: 'cleared', n: this.waveIdx + 1, gold: bonus });
      }
    }
  };

  P.stars = function () {
    const f = this.lives / this.maxLives;
    return f >= 0.9 ? 3 : f >= 0.5 ? 2 : 1;
  };

  const SIM = { Game: Game, TUNE: TUNE, hpScale: hpScale, rewardScale: rewardScale, waveCount: waveCount, startGold: startGold, buildMap: buildMap, genWaves: genWaves, mulberry32: mulberry32 };
  if (typeof module !== 'undefined' && module.exports) module.exports = SIM;
  root.TD_SIM = SIM;
})((typeof GameGlobal !== 'undefined' ? GameGlobal : typeof window !== 'undefined' ? window : globalThis));
