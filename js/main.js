/* 西游八十一难塔防 · 画面与操作 */
(function () {
  'use strict';
  const D = window.TD_DATA, SIM = window.TD_SIM, A = window.TD_ART, SC = window.TD_SCENE;
  const $ = function (id) { return document.getElementById(id); };
  const TAU = Math.PI * 2;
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
  let endTimer = 0, lastT = 0, acc = 0, toastTimer = 0;
  const cv = $('cv'), stage = $('stage');

  /* ---------- 音效 ---------- */
  const SFX = window.TD_SFX.create({
    enabled: function () { return store.sound; },
    context: function () { return new (window.AudioContext || window.webkitAudioContext)(); }
  });
  const audio = SFX.unlock, snd = SFX.play;

  /* ---------- 战场画面 ---------- */
  const V = window.TD_VIEW.create({
    canvas: cv, snd: snd,
    on: function (type) {
      if (type === 'won') onWin();
      else if (type === 'lost') onLose();
      else if (type === 'leak') { const s = document.querySelector('.stat.lives'); s.classList.remove('hit'); void s.offsetWidth; s.classList.add('hit'); }
    }
  });
  const showBanner = V.showBanner;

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
    clearTimeout(endTimer); paused = false; acc = 0;
    V.setGame(G);
    $('lvNo').textContent = '第' + D.cnNum(n) + '难';
    $('lvName').textContent = G.info.name;
    document.title = '西游八十一难塔防';
    fit(); syncAll(true);
  }

  /* ---------- 尺寸 ---------- */
  function fit() {
    if (!G) return;
    const box = stageBox();
    V.fit(Math.max(14, Math.min(84, Math.floor(Math.min(box.w / G.W, box.h / G.H)))), Math.min(2.5, window.devicePixelRatio || 1));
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
        V.drain();
      }
      V.tick(dt, { speed: speed, paused: paused, bookOpen: bookOpen, endOpen: endOpen });
      if (towerSel && G.towers.indexOf(towerSel) < 0) towerSel = null;
      syncAll();
      V.render(ts / 1000, { shopSel: shopSel, towerSel: towerSel, hover: hover, pending: pending, veil: paused && !bookOpen && !endOpen });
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