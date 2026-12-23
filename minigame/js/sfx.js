/* 由 tools/build-minigame.js 从 js/sfx.js 复制，请改源文件 */
/* 西游八十一难塔防 · 音效：五声音阶小合成器（网页版与微信小游戏共用） */
(function (root) {
  'use strict';
  const PENTA = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3, 784.0, 880.0];

  /* opt: { context() 返回 AudioContext 或 null, enabled() 是否开着音效 } */
  function create(opt) {
    let AC = null, dead = false; const lastSnd = {};
    function audio() {
      if (dead || !opt.enabled()) return null;
      if (!AC) { try { AC = opt.context(); } catch (e) { AC = null; } if (!AC) { dead = true; return null; } }
      if (AC.state === 'suspended' && AC.resume) { try { const p = AC.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) { /* ignore */ } }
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
    function play(name) {
      const now = Date.now();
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
    return { unlock: audio, play: play };
  }

  root.TD_SFX = { create: create };
})((typeof GameGlobal !== 'undefined' ? GameGlobal : typeof window !== 'undefined' ? window : globalThis));
