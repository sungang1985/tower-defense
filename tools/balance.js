#!/usr/bin/env node
/* 自动对局：用两种水平的机器人跑完八十一难，检查难度曲线。
   用法：node tools/balance.js [起始关] [结束关] [--portrait] */
const D = require('../js/data.js');
const SIM = require('../js/sim.js');

const MULTI = { melee: 1, sweep: 2.0, gust: 1.6, fire: 1.8, stun: 1, beam: 1.7, bounce: 0.85, snipe: 1, bomb: 2.4 };

function dpsEq(g, def, dmgLv, rateLv) {
  const dmg = def.dmg * (1 + D.UPGRADE.dmgStep * dmgLv), cd = def.cd * Math.pow(D.UPGRADE.rateStep, rateLv);
  let per = dmg;
  if (def.kind === 'fire') per += def.burn * (1 + D.UPGRADE.dmgStep * dmgLv) * def.burnDur * 0.7;
  if (def.kind === 'bounce') per *= 1 + 0.75 + 0.56 + 0.42;
  if (def.kind === 'gust') per += 14;       // 减速的折算价值
  if (def.kind === 'stun') per += 30;
  return per / cd * MULTI[def.kind];
}

function makeCover(g) {
  const samples = [];
  for (let d = 0; d < g.map.len; d += 0.25) samples.push(g.posAt(d));
  const cache = {};
  return function (cx, cy, range) {
    const key = cx + ',' + cy + ',' + range.toFixed(2);
    if (cache[key] !== undefined) return cache[key];
    let n = 0;
    for (const p of samples) { const dx = p.x - cx - 0.5, dy = p.y - cy - 0.5; if (dx * dx + dy * dy <= range * range) n++; }
    return (cache[key] = n * 0.25);
  };
}

function play(level, skill, portrait) {
  const g = new SIM.Game(level, { portrait });
  const cover = makeCover(g), rng = SIM.mulberry32(level * 13 + 1);
  const dt = 1 / 30;
  let think = 0;
  function actions() {
    const acts = [];
    for (const def of D.TOWERS) {
      let best = null, bv = 0;
      for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) {
        if (!g.canBuild(x, y)) continue;
        const c = cover(x, y, def.range);
        if (c > bv) { bv = c; best = { x, y }; }
      }
      if (!best) continue;
      const util = (def.kind === 'gust' || def.kind === 'stun') ? 1 / (1 + g.towers.filter(t => t.def.kind === def.kind).length) : 1;
      acts.push({ cost: def.cost, v: dpsEq(g, def, 0, 0) * Math.pow(bv, 0.8) * util, run: () => g.build(def.id, best.x, best.y) });
    }
    for (const t of g.towers) {
      const c = Math.pow(cover(t.cx, t.cy, g.tRange(t)), 0.8), base = dpsEq(g, t.def, t.dmgLv, t.rateLv);
      for (const path of ['dmg', 'rate']) {
        const cost = g.upCost(t, path);
        if (!isFinite(cost)) continue;
        const nv = dpsEq(g, t.def, t.dmgLv + (path === 'dmg'), t.rateLv + (path === 'rate'));
        acts.push({ cost, v: (nv - base) * c, run: () => g.upgrade(t, path) });
      }
    }
    return acts;
  }
  function decide() {
    for (let guard = 0; guard < 20; guard++) {
      const acts = actions().filter(a => a.v > 0);
      if (!acts.length) return;
      if (skill === 'casual') {
        const ok = acts.filter(a => a.cost <= g.gold);
        if (!ok.length) return;
        // 随手玩：在还算划算的选择里随机挑
        ok.sort((a, b) => b.v / b.cost - a.v / a.cost);
        ok[Math.floor(rng() * Math.min(ok.length, 6))].run();
      } else {
        acts.sort((a, b) => b.v / b.cost - a.v / a.cost);
        const top = acts[0];
        if (top.cost <= g.gold) { top.run(); continue; }
        const aff = acts.find(a => a.cost <= g.gold);
        // 差一点就买得起最优解时才攒钱，否则先买眼前最划算的
        if (aff && (top.cost > g.gold * 1.4 || aff.v / aff.cost > 0.75 * top.v / top.cost)) { aff.run(); continue; }
        return;
      }
    }
  }
  decide();
  g.callNext();
  let steps = 0;
  while (!g.over() && steps < 30 * 60 * 40) {
    g.step(dt); steps++;
    think -= dt;
    if (think <= 0) {
      think = 0.5; decide();
      if (skill === 'greedy' && USE_SKILLS) {
        // 妖怪过半程时用神通
        const far = g.enemies.filter(e => e.d > g.map.len * 0.5);
        if (far.length >= 4 || far.some(e => e.boss)) { g.useSkill('hao'); g.useSkill('ding'); }
      }
    }
    g.events.length = 0;
  }
  return { level, state: g.state, lives: g.lives, wave: g.waveIdx + 1, waves: g.waves.length, gold: g.gold, towers: g.towers.length, time: Math.round(g.time), earned: g.stats.earned, len: g.map.len };
}

if (process.env.TUNE) Object.assign(SIM.TUNE, JSON.parse(process.env.TUNE));
const STEP = +(process.env.STEP || 1);
const USE_SKILLS = process.env.SKILLS === '1';

if (require.main === module) {
  const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
  const portrait = process.argv.includes('--portrait');
  const from = +(args[0] || 1), to = +(args[1] || 81);
  const sum = { greedy: [0, 0], casual: [0, 0] };
  for (let L = from; L <= to; L += STEP) {
    const a = play(L, 'greedy', portrait), b = play(L, 'casual', portrait);
    sum.greedy[a.state === 'won' ? 0 : 1]++; sum.casual[b.state === 'won' ? 0 : 1]++;
    const f = r => (r.state === 'won' ? '胜' : '败') + ' 命' + String(r.lives).padStart(2) + ' 波' + r.wave + '/' + r.waves + ' 塔' + String(r.towers).padStart(2) + ' ' + String(r.time).padStart(3) + 's';
    console.log(String(L).padStart(2), D.LEVELS[L - 1].name.padEnd(8, '　'), '路' + String(a.len).padStart(2), '| 精打细算', f(a), '| 随手玩', f(b));
  }
  console.log('精打细算 胜/败', sum.greedy.join('/'), ' 随手玩 胜/败', sum.casual.join('/'));
}
module.exports = { play };
