/* 由 tools/build-minigame.js 从 js/scene.js 复制，请改源文件 */
/* 西游八十一难塔防 · 地貌：地表、路面、障碍物、妖洞、环境粒子 */
(function (root) {
  'use strict';
  const A = root.TD_ART, SIM = root.TD_SIM;
  const el = A.el, pg = A.pg, ln = A.ln, rr = A.rr, arc = A.arc, shade = A.shade, TAU = Math.PI * 2;

  const TH = {
    mount: { label: '山林', base: '#5c7a47', blots: ['#6d9053', '#4a673b', '#7a9a58'], path: { style: 'dirt', fill: '#cbb584', edge: '#7d6840', stone: '#a8946a' }, props: ['tree', 'bush', 'rock'], amb: 'petal' },
    water: { label: '水域', base: '#35708c', blots: ['#4588a6', '#2a5d78', '#5599b4'], path: { style: 'plank', fill: '#b68f5a', edge: '#4a331d', stone: '#6f5030' }, props: ['reef', 'lotus', 'reed'], amb: 'ripple' },
    fire: { label: '火山', base: '#6a2d21', blots: ['#853826', '#4f2018', '#974828'], path: { style: 'basalt', fill: '#3b2d30', edge: '#1c1416', stone: '#c95a24' }, props: ['vent', 'basalt', 'deadtree'], amb: 'ember' },
    sand: { label: '沙漠', base: '#bf9950', blots: ['#d1ad64', '#a68140', '#dbba76'], path: { style: 'sand', fill: '#e8d9aa', edge: '#93743a', stone: '#c7ae78' }, props: ['mesa', 'cactus', 'bones'], amb: 'wind' },
    cave: { label: '洞窟', base: '#373045', blots: ['#463c58', '#292334', '#51466a'], path: { style: 'slab', fill: '#877a98', edge: '#1f1a28', stone: '#5c516b' }, props: ['spike', 'crystal', 'shroom'], amb: 'mote' },
    city: { label: '城郭', base: '#7b735f', blots: ['#8c836f', '#676050', '#978d76'], path: { style: 'slab', fill: '#c6baa4', edge: '#433d33', stone: '#978c79' }, props: ['house', 'lantern', 'well'], amb: 'firefly' },
    snow: { label: '雪岭', base: '#bfd0d9', blots: ['#d6e4ea', '#a4b9c5', '#e8f1f5'], path: { style: 'ice', fill: '#8aa3b1', edge: '#566a76', stone: '#b4c9d3' }, props: ['pine', 'ice', 'snowrock'], amb: 'snow' },
    cloud: { label: '云天', base: '#687ea6', blots: ['#7d93b9', '#556a93', '#92a6c9'], path: { style: 'gold', fill: '#eedfa9', edge: '#9c874f', stone: '#f8efcc' }, props: ['cloud', 'glotus', 'pillar'], amb: 'mist' }
  };

  /* ---------- 障碍物造型（单位坐标，底在 y≈0.85） ---------- */
  const PROPS = {
    tree: function (c) {
      rr(c, -0.11, 0.3, 0.22, 0.62, 0.06, '#5a3a22'); rr(c, -0.11, 0.3, 0.08, 0.62, 0.04, '#7a5232');
      el(c, 0, -0.2, 0.8, 0.68, '#3c6638'); el(c, -0.34, -0.42, 0.44, 0.4, '#4d7d43'); el(c, 0.32, -0.06, 0.44, 0.38, '#335a32'); el(c, 0.1, -0.6, 0.4, 0.3, '#4d7d43');
      el(c, -0.3, -0.58, 0.2, 0.13, '#72a05a'); el(c, 0.16, -0.72, 0.14, 0.08, '#72a05a');
    },
    bush: function (c) {
      el(c, -0.42, 0.48, 0.48, 0.4, '#447339'); el(c, 0.4, 0.52, 0.5, 0.36, '#3a6535'); el(c, 0, 0.24, 0.54, 0.48, '#55873f');
      el(c, -0.12, 0.04, 0.2, 0.12, '#7aa85a');
      [[-0.5, 0.36, '#f3c5cf'], [0.1, 0.12, '#fff6d0'], [0.5, 0.42, '#f3c5cf'], [-0.14, 0.5, '#fff6d0'], [0.3, 0.2, '#f2cc6b']].forEach(function (f) { el(c, f[0], f[1], 0.075, 0.075, f[2]); el(c, f[0], f[1], 0.03, 0.03, '#e2902a'); });
    },
    rock: function (c) {
      pg(c, [-0.7, 0.8, -0.82, 0.2, -0.4, -0.5, 0.2, -0.66, 0.72, -0.1, 0.84, 0.8], '#7c7a72'); pg(c, [-0.82, 0.2, -0.4, -0.5, 0.2, -0.66, 0.1, -0.1, -0.4, 0.06], '#a9a79c'); pg(c, [0.2, -0.66, 0.72, -0.1, 0.84, 0.8, 0.3, 0.8, 0.1, -0.1], '#5b5953');
      pg(c, [0.36, 0.82, 0.44, 0.44, 0.74, 0.3, 0.98, 0.56, 0.98, 0.82], '#8d8b82');
      ln(c, [-0.9, 0.82, -0.8, 0.58], 0.05, '#4d7d43'); ln(c, [-0.76, 0.82, -0.72, 0.52], 0.05, '#72a05a'); ln(c, [-0.62, 0.82, -0.56, 0.62], 0.05, '#4d7d43');
    },
    reef: function (c) {
      el(c, 0, 0.66, 1.0, 0.3, 'rgba(236,247,251,.75)'); el(c, 0, 0.64, 0.84, 0.22, '#2a5d78');
      pg(c, [-0.62, 0.66, -0.7, 0.1, -0.3, -0.5, 0.18, -0.3, 0.3, -0.7, 0.66, -0.1, 0.7, 0.66], '#4a5560'); pg(c, [-0.7, 0.1, -0.3, -0.5, 0.18, -0.3, 0, 0.1, -0.36, 0.2], '#7b8894'); pg(c, [0.3, -0.7, 0.66, -0.1, 0.7, 0.66, 0.34, 0.66, 0.24, -0.1], '#39424c');
      el(c, -0.36, -0.34, 0.2, 0.08, '#6d8a4a', -0.6); el(c, -0.52, -0.04, 0.1, 0.05, '#7fa056', -1.1);
      el(c, 0.2, 0.44, 0.05, 0.05, '#c9d2d8'); el(c, 0.34, 0.5, 0.035, 0.035, '#c9d2d8'); el(c, -0.3, 0.5, 0.04, 0.04, '#9aa6b0');
    },
    lotus: function (c) {
      c.beginPath(); c.ellipse(0, 0.46, 0.95, 0.44, 0, 0.35, TAU - 0.1); c.lineTo(0, 0.46); c.closePath(); c.fillStyle = '#2d6b55'; c.fill();
      c.beginPath(); c.ellipse(0, 0.44, 0.76, 0.33, 0, 0.5, TAU - 0.2); c.lineTo(0, 0.44); c.closePath(); c.fillStyle = '#3f8a6a'; c.fill();
      el(c, -0.74, -0.34, 0.3, 0.15, '#3f8a6a');
      [-1.1, -0.55, 0, 0.55, 1.1].forEach(function (a, i) { c.save(); c.translate(0.08, 0.26); c.rotate(a); el(c, 0, -0.42, 0.2, 0.46, i % 2 ? '#f6cdd6' : '#e995a8'); c.restore(); });
      [-0.4, 0.4].forEach(function (a) { c.save(); c.translate(0.08, 0.3); c.rotate(a); el(c, 0, -0.3, 0.17, 0.36, '#fbe3e8'); c.restore(); });
      el(c, 0.08, 0.14, 0.13, 0.1, '#f2cc6b');
    },
    reed: function (c) {
      el(c, 0, 0.74, 0.8, 0.2, 'rgba(236,247,251,.6)');
      [[-0.4, -0.5, 0.06], [-0.1, -0.9, -0.03], [0.2, -0.6, 0.08], [0.46, -0.3, -0.06], [-0.6, -0.1, -0.1]].forEach(function (r, i) {
        ln(c, [r[0], 0.76, r[0] + r[2], r[1]], 0.055, i % 2 ? '#5a8a48' : '#3f6a3a');
        if (i < 3) rr(c, r[0] + r[2] - 0.07, r[1] - 0.26, 0.14, 0.34, 0.07, '#7a4a26');
      });
      ln(c, [0.0, 0.76, 0.5, 0.2], 0.05, '#6d9a55'); ln(c, [-0.24, 0.76, -0.74, 0.3], 0.05, '#6d9a55');
    },
    vent: function (c) {
      pg(c, [-0.9, 0.82, -0.44, -0.12, -0.2, -0.3, 0.24, -0.26, 0.5, -0.06, 0.92, 0.82], '#3a2a2a'); pg(c, [-0.9, 0.82, -0.44, -0.12, -0.2, -0.3, -0.1, 0.2, -0.4, 0.82], '#5a4040');
      el(c, 0.02, -0.2, 0.34, 0.13, '#f7b23a'); el(c, 0.02, -0.2, 0.2, 0.07, '#fff6d0');
      ln(c, [0.1, -0.1, 0.2, 0.3, 0.1, 0.56], 0.07, '#ef7d2a'); ln(c, [-0.2, -0.12, -0.34, 0.24], 0.06, '#ef7d2a');
      A.flame(c, 0.02, -0.22, 0.5, 0.5);
    },
    basalt: function (c) {
      [[-0.62, -0.1, '#3d3336'], [-0.2, -0.6, '#4a3f42'], [0.24, -0.3, '#352c2f'], [0.6, 0.14, '#443a3d']].forEach(function (b) {
        rr(c, b[0] - 0.24, b[1], 0.48, 0.86 - b[1], 0.04, b[2]); pg(c, [b[0] - 0.24, b[1], b[0] - 0.12, b[1] - 0.12, b[0] + 0.12, b[1] - 0.12, b[0] + 0.24, b[1], b[0] + 0.12, b[1] + 0.1, b[0] - 0.12, b[1] + 0.1], '#6b5e60');
      });
      ln(c, [-0.36, 0.84, -0.36, 0.3], 0.04, '#ef7d2a'); ln(c, [0.42, 0.84, 0.42, 0.5], 0.04, '#ef7d2a');
    },
    deadtree: function (c) {
      ln(c, [0, 0.84, 0, -0.2, -0.3, -0.8], 0.16, '#2c2220'); ln(c, [0, 0.0, 0.46, -0.5, 0.4, -0.9], 0.1, '#2c2220'); ln(c, [-0.1, -0.36, -0.6, -0.42], 0.08, '#2c2220'); ln(c, [0.3, -0.34, 0.74, -0.3], 0.07, '#2c2220');
      ln(c, [-0.04, 0.8, -0.04, 0.0], 0.04, '#5a4640'); el(c, 0, 0.84, 0.3, 0.08, '#2c2220');
      el(c, 0.4, -0.9, 0.05, 0.05, '#ef7d2a'); el(c, -0.3, -0.8, 0.05, 0.05, '#f7b23a');
    },
    mesa: function (c) {
      [[0.86, 0.5, '#a8743a'], [0.74, 0.14, '#c98d4a'], [0.6, -0.2, '#b07a3c'], [0.42, -0.52, '#d9a55a']].forEach(function (m, i) { rr(c, -m[0] + (i % 2 ? 0.06 : 0), m[1], m[0] * 2 - (i % 2 ? 0.1 : 0), 0.4, 0.1, m[2]); });
      rr(c, -0.4, -0.52, 0.3, 0.12, 0.05, '#ecc27a'); rr(c, -0.7, 0.14, 0.4, 0.1, 0.05, '#e0b06a');
    },
    cactus: function (c) {
      el(c, 0, 0.82, 0.5, 0.1, '#a68140');
      rr(c, -0.18, -0.8, 0.36, 1.62, 0.18, '#4f8a4a'); rr(c, -0.18, -0.8, 0.13, 1.62, 0.07, '#6da860');
      ln(c, [-0.18, 0.2, -0.56, 0.2, -0.56, -0.24], 0.2, '#4f8a4a'); ln(c, [0.18, -0.06, 0.58, -0.06, 0.58, -0.5], 0.2, '#467d42');
      el(c, 0, -0.84, 0.12, 0.1, '#e995a8'); el(c, 0.58, -0.6, 0.08, 0.07, '#f2cc6b');
    },
    bones: function (c) {
      [-0.5, -0.24, 0.02, 0.28].forEach(function (x, i) { arc(c, x + 0.3, 0.7, 0.42 - i * 0.04, Math.PI * 1.05, Math.PI * 1.6, 0.07, '#efe7d2'); });
      ln(c, [-0.5, 0.72, 0.7, 0.72], 0.08, '#efe7d2');
      el(c, -0.56, 0.3, 0.3, 0.27, '#efe7d2'); rr(c, -0.74, 0.42, 0.34, 0.2, 0.06, '#efe7d2'); el(c, -0.66, 0.28, 0.08, 0.09, A.INK); el(c, -0.46, 0.28, 0.08, 0.09, A.INK);
    },
    spike: function (c) {
      [[-0.5, 0.0, 0.3, '#5c5170'], [0.46, -0.2, 0.32, '#514763'], [0, -0.86, 0.38, '#6f6386']].forEach(function (s) {
        pg(c, [s[0] - s[2], 0.84, s[0], s[1], s[0] + s[2], 0.84], s[3]); pg(c, [s[0] - s[2], 0.84, s[0], s[1], s[0] - s[2] * 0.2, 0.84], shade(s[3], 0.25));
      });
    },
    crystal: function (c) {
      el(c, 0, 0.3, 0.9, 0.7, 'rgba(140,200,255,.18)');
      [[-0.44, 0.1, 0.22, -0.3, '#7a6ad0'], [0.4, 0.2, 0.2, 0.36, '#58b8d8'], [0, -0.3, 0.28, 0, '#8fd8f0']].forEach(function (k) {
        c.save(); c.translate(k[0], 0.84); c.rotate(k[3]);
        const h = 0.84 - k[1] + 0.5;
        pg(c, [-k[2], 0, -k[2], -h * 0.7, 0, -h, k[2], -h * 0.7, k[2], 0], k[4]); pg(c, [-k[2], 0, -k[2], -h * 0.7, 0, -h, 0, 0], shade(k[4], 0.35));
        c.restore();
      });
    },
    shroom: function (c) {
      el(c, 0, 0.4, 0.9, 0.6, 'rgba(120,255,210,.14)');
      [[-0.4, 0.3, 0.34], [0.36, 0.44, 0.28], [0.02, -0.2, 0.44]].forEach(function (m) {
        rr(c, m[0] - 0.07, m[1], 0.14, 0.84 - m[1], 0.06, '#e6e0d0');
        c.beginPath(); c.ellipse(m[0], m[1] + 0.02, m[2], m[2] * 0.72, 0, Math.PI, TAU); c.closePath(); c.fillStyle = '#3fb89a'; c.fill();
        el(c, m[0] - m[2] * 0.4, m[1] - m[2] * 0.3, m[2] * 0.14, m[2] * 0.1, '#d6fff0'); el(c, m[0] + m[2] * 0.3, m[1] - m[2] * 0.4, m[2] * 0.1, m[2] * 0.08, '#d6fff0');
      });
    },
    house: function (c) {
      rr(c, -0.66, -0.04, 1.32, 0.88, 0.03, '#e3dac6'); rr(c, 0.3, -0.04, 0.36, 0.88, 0.03, '#c4b9a2');
      rr(c, -0.16, 0.3, 0.32, 0.54, 0.03, '#5a2f22'); el(c, 0.08, 0.58, 0.03, 0.03, '#e2b04a'); rr(c, -0.54, 0.16, 0.24, 0.22, 0.02, '#3a2c26'); ln(c, [-0.42, 0.16, -0.42, 0.38], 0.025, '#e3dac6');
      c.beginPath(); c.moveTo(-1.02, 0.04); c.quadraticCurveTo(-0.8, -0.06, -0.56, -0.5); c.lineTo(0.56, -0.5); c.quadraticCurveTo(0.8, -0.06, 1.02, 0.04); c.quadraticCurveTo(0.86, 0.08, 0.8, 0.06); c.lineTo(-0.8, 0.06); c.quadraticCurveTo(-0.86, 0.08, -1.02, 0.04); c.closePath(); c.fillStyle = '#4a5560'; c.fill();
      for (let i = -3; i <= 3; i++) ln(c, [i * 0.17, -0.48, i * 0.24, 0.04], 0.03, '#39424c');
      rr(c, -0.6, -0.6, 1.2, 0.12, 0.05, '#2f363d'); el(c, -0.6, -0.56, 0.08, 0.1, '#2f363d'); el(c, 0.6, -0.56, 0.08, 0.1, '#2f363d');
    },
    lantern: function (c) {
      el(c, 0, 0.84, 0.32, 0.08, '#3a2c26'); ln(c, [0, 0.84, 0, -0.9], 0.09, '#3a2c26'); ln(c, [0, -0.86, 0.5, -0.86], 0.08, '#3a2c26');
      el(c, 0.5, -0.1, 0.6, 0.6, 'rgba(255,190,90,.22)');
      ln(c, [0.5, -0.86, 0.5, -0.56], 0.03, '#3a2c26');
      el(c, 0.5, -0.16, 0.3, 0.36, '#c8322a'); el(c, 0.4, -0.2, 0.1, 0.26, '#e8604a'); ln(c, [0.5, -0.5, 0.5, 0.18], 0.025, '#8c1c13');
      rr(c, 0.34, -0.56, 0.32, 0.09, 0.03, '#e2b04a'); rr(c, 0.34, 0.14, 0.32, 0.09, 0.03, '#e2b04a'); ln(c, [0.5, 0.22, 0.5, 0.5], 0.04, '#e2b04a');
    },
    well: function (c) {
      ln(c, [-0.5, 0.3, -0.5, -0.6], 0.09, '#5a3a22'); ln(c, [0.5, 0.3, 0.5, -0.6], 0.09, '#5a3a22');
      pg(c, [-0.8, -0.5, 0, -0.96, 0.8, -0.5, 0.66, -0.42, -0.66, -0.42], '#4a5560'); ln(c, [0, -0.5, 0, 0.1], 0.03, '#c9a26b'); rr(c, -0.1, 0.02, 0.2, 0.2, 0.03, '#7a5232');
      rr(c, -0.66, 0.26, 1.32, 0.58, 0.12, '#8d8b82'); el(c, 0, 0.28, 0.66, 0.2, '#a9a79c'); el(c, 0, 0.28, 0.48, 0.13, '#1c2a34');
      ln(c, [-0.3, 0.5, -0.3, 0.8], 0.03, '#5b5953'); ln(c, [0.2, 0.52, 0.2, 0.82], 0.03, '#5b5953'); ln(c, [-0.64, 0.62, 0.64, 0.62], 0.03, '#5b5953');
    },
    pine: function (c) {
      rr(c, -0.09, 0.5, 0.18, 0.36, 0.04, '#5a3a22');
      [[0.74, 0.6], [0.58, 0.16], [0.4, -0.28]].forEach(function (t, i) {
        pg(c, [-t[0], t[1], 0, t[1] - 0.66, t[0], t[1]], i % 2 ? '#3c6a58' : '#2f5a4a');
        pg(c, [-t[0] * 0.56, t[1] - 0.26, 0, t[1] - 0.66, t[0] * 0.56, t[1] - 0.26, t[0] * 0.3, t[1] - 0.2, 0, t[1] - 0.3, -t[0] * 0.3, t[1] - 0.2], '#f2f8fa');
      });
    },
    ice: function (c) {
      el(c, 0, 0.8, 0.84, 0.14, 'rgba(255,255,255,.7)');
      [[-0.44, 0.0, 0.24, -0.2, '#a8d2e6'], [0.42, 0.1, 0.22, 0.28, '#8fc0d8'], [0, -0.7, 0.3, 0.04, '#c7e6f2']].forEach(function (k) {
        c.save(); c.translate(k[0], 0.84); c.rotate(k[3]); const h = 0.84 - k[1];
        pg(c, [-k[2], 0, -k[2] * 0.7, -h * 0.8, 0, -h, k[2] * 0.8, -h * 0.72, k[2], 0], k[4]); pg(c, [-k[2], 0, -k[2] * 0.7, -h * 0.8, 0, -h, -k[2] * 0.1, 0], '#eef8fc');
        c.restore();
      });
    },
    snowrock: function (c) {
      pg(c, [-0.76, 0.82, -0.8, 0.26, -0.36, -0.36, 0.3, -0.42, 0.78, 0.1, 0.84, 0.82], '#6f7a84'); pg(c, [0.3, -0.42, 0.78, 0.1, 0.84, 0.82, 0.36, 0.82, 0.2, 0.0], '#566069');
      c.beginPath(); c.moveTo(-0.82, 0.24); c.quadraticCurveTo(-0.4, -0.6, 0.3, -0.5); c.quadraticCurveTo(0.7, -0.2, 0.82, 0.12); c.quadraticCurveTo(0.56, 0.3, 0.3, 0.06); c.quadraticCurveTo(0.06, 0.36, -0.2, 0.1); c.quadraticCurveTo(-0.5, 0.42, -0.82, 0.24); c.closePath(); c.fillStyle = '#f6fbfd'; c.fill();
    },
    cloud: function (c) {
      [[-0.5, 0.36, 0.36], [0.5, 0.36, 0.34], [0, 0.1, 0.5], [-0.26, 0.5, 0.4], [0.3, 0.52, 0.38]].forEach(function (b) { el(c, b[0], b[1], b[2], b[2] * 0.86, '#f3f6fb'); });
      el(c, 0, 0.66, 0.8, 0.2, '#cfd8ea');
      arc(c, -0.06, 0.16, 0.2, Math.PI * 0.2, Math.PI * 1.8, 0.05, '#aab7d4'); arc(c, -0.06, 0.16, 0.09, Math.PI * 1.2, Math.PI * 2.6, 0.045, '#aab7d4'); arc(c, 0.48, 0.4, 0.13, Math.PI * 0.2, Math.PI * 1.7, 0.045, '#aab7d4'); arc(c, -0.52, 0.42, 0.13, Math.PI * 1.3, Math.PI * 2.8, 0.045, '#aab7d4');
    },
    glotus: function (c) {
      [[-0.44, 0.6, 0.32], [0.44, 0.6, 0.32], [0, 0.66, 0.4]].forEach(function (b) { el(c, b[0], b[1], b[2], b[2] * 0.7, '#f3f6fb'); });
      [-1.15, -0.6, 0, 0.6, 1.15].forEach(function (a, i) { c.save(); c.translate(0, 0.42); c.rotate(a); el(c, 0, -0.44, 0.2, 0.48, i % 2 ? '#f8e08a' : '#e8b83a'); c.restore(); });
      [-0.36, 0.36].forEach(function (a) { c.save(); c.translate(0, 0.44); c.rotate(a); el(c, 0, -0.32, 0.17, 0.36, '#fff3c4'); c.restore(); });
      el(c, 0, 0.28, 0.14, 0.1, '#c8322a');
    },
    pillar: function (c) {
      [[-0.4, 0.74, 0.3], [0.4, 0.74, 0.3], [0, 0.78, 0.36]].forEach(function (b) { el(c, b[0], b[1], b[2], b[2] * 0.6, '#f3f6fb'); });
      rr(c, -0.22, -0.74, 0.44, 1.46, 0.06, '#e6edf2'); rr(c, -0.22, -0.74, 0.16, 1.46, 0.05, '#ffffff'); rr(c, 0.1, -0.74, 0.12, 1.46, 0.04, '#b8c6d4');
      rr(c, -0.32, -0.9, 0.64, 0.2, 0.05, '#e2b04a'); rr(c, -0.28, 0.5, 0.56, 0.14, 0.04, '#e2b04a'); ln(c, [-0.22, -0.3, 0.22, -0.4], 0.05, '#e2b04a'); ln(c, [-0.22, 0.1, 0.22, 0.0], 0.05, '#e2b04a');
      el(c, 0, -1.0, 0.16, 0.14, '#58a88e');
    }
  };

  /* 洞口轮廓与洞顶石牙单独成形：妖怪出洞时按洞口裁切，石牙再盖在它们身上 */
  function gateMouth(c) { c.beginPath(); c.moveTo(-0.62, 0.9); c.quadraticCurveTo(-0.7, -0.5, 0, -0.56); c.quadraticCurveTo(0.7, -0.5, 0.62, 0.9); c.closePath(); }
  function gateTeeth(c) { [-0.36, -0.12, 0.12, 0.36].forEach(function (x, i) { pg(c, [x - 0.1, -0.5 + Math.abs(x) * 0.3, x + 0.1, -0.5 + Math.abs(x) * 0.3, x, -0.16 + (i % 2) * 0.08], '#6b5d54'); }); }
  /* 妖洞的位置（单位：格）。洞口朝下，thr 是门槛线：脚过了这条线才算出洞 */
  const GATE = 1.5;
  function gateGeom(m) {
    const g0 = m.cells[0], u = GATE / 2.6;
    const x = Math.max(1.08 * u, Math.min(m.W - 1.08 * u, g0.x + 0.5)), y = Math.max(1.22 * u, g0.y + 0.63);
    return { x: x, y: y, size: GATE, u: u, thr: y + 0.86 * u };
  }
  function gate(c) {
    pg(c, [-1.1, 0.9, -1.0, 0.0, -0.62, -0.7, 0.0, -1.0, 0.66, -0.74, 1.02, -0.06, 1.1, 0.9], '#4a3f3a');
    pg(c, [-1.0, 0.0, -0.62, -0.7, 0.0, -1.0, -0.1, -0.5, -0.6, -0.1], '#6b5d54'); pg(c, [0.66, -0.74, 1.02, -0.06, 1.1, 0.9, 0.74, 0.9, 0.7, -0.1], '#352c28');
    const mg = c.createLinearGradient(0, -0.56, 0, 0.9); mg.addColorStop(0, '#070404'); mg.addColorStop(0.7, '#120b09'); mg.addColorStop(1, '#2a1a14');
    gateMouth(c); c.fillStyle = mg; c.fill();
    gateTeeth(c);
    el(c, -0.2, 0.2, 0.13, 0.07, '#ff5a3c', 0.3); el(c, 0.2, 0.2, 0.13, 0.07, '#ff5a3c', -0.3); el(c, -0.2, 0.2, 0.04, 0.04, '#fff3a8'); el(c, 0.2, 0.2, 0.04, 0.04, '#fff3a8');
    el(c, 0, -1.0, 0.2, 0.18, '#efe7d2'); rr(c, -0.12, -0.92, 0.24, 0.14, 0.04, '#efe7d2'); el(c, -0.07, -1.02, 0.05, 0.06, A.INK); el(c, 0.07, -1.02, 0.05, 0.06, A.INK);
    ln(c, [-0.9, 0.9, -0.84, 0.66], 0.05, '#55873f'); ln(c, [0.9, 0.9, 0.86, 0.7], 0.05, '#55873f');
  }

  /* ---------- 路径取样 ---------- */
  function samples(m, step) {
    const out = [];
    for (let d = 0; d < m.len; d += step) {
      for (let i = 0; i < m.segs.length; i++) {
        const s = m.segs[i];
        if (d <= s.start + s.len) { const t = (d - s.start) / s.len; out.push({ x: s.a.x + (s.b.x - s.a.x) * t, y: s.a.y + (s.b.y - s.a.y) * t, dx: Math.sign(s.b.x - s.a.x), dy: Math.sign(s.b.y - s.a.y) }); break; }
      }
    }
    return out;
  }

  /* ---------- 地表细节 ---------- */
  function detail(t, theme, x, y, c, r) {
    switch (theme) {
      case 'mount':
        if (r() < 0.75) { const g = r() < 0.5 ? '#3f6a36' : '#7ba55c'; ln(t, [x - c * 0.05, y, x - c * 0.08, y - c * 0.12], c * 0.025, g); ln(t, [x, y, x, y - c * 0.16], c * 0.025, g); ln(t, [x + c * 0.05, y, x + c * 0.09, y - c * 0.11], c * 0.025, g); }
        else { const f = ['#fff6d0', '#f3c5cf', '#f2cc6b'][Math.floor(r() * 3)]; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; el(t, x + Math.cos(a) * c * 0.03, y + Math.sin(a) * c * 0.03, c * 0.022, c * 0.022, f); } }
        break;
      case 'water': t.globalAlpha = 0.3 + r() * 0.25; arc(t, x - c * 0.07, y, c * 0.07, Math.PI * 1.1, Math.PI * 1.9, c * 0.025, '#dff3f8'); arc(t, x + c * 0.07, y - c * 0.01, c * 0.07, Math.PI * 1.1, Math.PI * 1.9, c * 0.025, '#dff3f8'); t.globalAlpha = 1; break;
      case 'fire': {
        const p = [x - c * 0.16, y + (r() - 0.5) * c * 0.1, x - c * 0.04, y + (r() - 0.5) * c * 0.14, x + c * 0.06, y + (r() - 0.5) * c * 0.12, x + c * 0.18, y + (r() - 0.5) * c * 0.1];
        ln(t, p, c * 0.07, 'rgba(20,8,6,.55)'); ln(t, p, c * 0.03, '#e8742c'); ln(t, p, c * 0.012, '#ffd98a'); break;
      }
      case 'sand':
        if (r() < 0.7) { arc(t, x, y + c * 0.2, c * 0.24, Math.PI * 1.25, Math.PI * 1.75, c * 0.03, 'rgba(255,240,200,.4)'); arc(t, x, y + c * 0.23, c * 0.24, Math.PI * 1.25, Math.PI * 1.75, c * 0.025, 'rgba(110,80,30,.25)'); }
        else { el(t, x, y, c * 0.035, c * 0.028, '#8f7340'); el(t, x + c * 0.07, y + c * 0.03, c * 0.022, c * 0.018, '#dcc288'); }
        break;
      case 'cave':
        if (r() < 0.5) { el(t, x, y, c * 0.04, c * 0.03, '#4f4563'); el(t, x + c * 0.07, y + c * 0.02, c * 0.025, c * 0.02, '#262030'); }
        else if (r() < 0.7) ln(t, [x - c * 0.12, y, x - c * 0.02, y + c * 0.05, x + c * 0.1, y - c * 0.02], c * 0.022, 'rgba(15,10,22,.6)');
        else { el(t, x, y, c * 0.06, c * 0.06, 'rgba(120,220,255,.14)'); el(t, x, y, c * 0.02, c * 0.02, '#9fe8ff'); }
        break;
      case 'city':
        if (r() < 0.4) { el(t, x, y, c * 0.09, c * 0.06, 'rgba(80,110,60,.3)'); } break;
      case 'snow':
        if (r() < 0.6) { arc(t, x, y + c * 0.16, c * 0.2, Math.PI * 1.2, Math.PI * 1.8, c * 0.04, 'rgba(255,255,255,.75)'); arc(t, x, y + c * 0.2, c * 0.2, Math.PI * 1.2, Math.PI * 1.8, c * 0.025, 'rgba(110,140,160,.3)'); }
        else { ln(t, [x - c * 0.04, y, x + c * 0.04, y], c * 0.015, '#fff'); ln(t, [x, y - c * 0.04, x, y + c * 0.04], c * 0.015, '#fff'); }
        break;
      case 'cloud': t.globalAlpha = 0.12 + r() * 0.14; arc(t, x, y, c * 0.11, Math.PI * 0.2, Math.PI * 1.8, c * 0.03, '#eef2fb'); arc(t, x, y, c * 0.05, Math.PI * 1.2, Math.PI * 2.6, c * 0.026, '#eef2fb'); ln(t, [x + c * 0.1, y + c * 0.05, x + c * 0.26, y + c * 0.05], c * 0.03, '#eef2fb'); t.globalAlpha = 1; break;
    }
  }

  const LAND = {
    sand: { per: 9, light: 'rgba(255,242,205,.42)', dark: 'rgba(110,78,28,.24)' },
    snow: { per: 10, light: 'rgba(255,255,255,.75)', dark: 'rgba(100,130,150,.26)' },
    water: { per: 8, light: 'rgba(222,244,249,.2)', dark: 'rgba(16,52,72,.22)' },
    cloud: { per: 9, light: 'rgba(240,244,252,.2)', dark: 'rgba(52,70,110,.18)' },
    cave: { per: 16, jag: true, dark: 'rgba(12,8,18,.55)' },
    fire: { per: 14, jag: true, dark: 'rgba(20,8,6,.55)', light: '#e8742c', core: '#ffd98a' }
  };
  const DENS = { mount: 3, water: 0.5, fire: 0.45, sand: 0.3, cave: 2, city: 0.6, snow: 0.3, cloud: 0.3 };

  /* ---------- 整张底图 ---------- */
  function buildTerrain(G, cell, dpr) {
    const th = TH[G.info.theme], m = G.map, c = cell * dpr, W = G.W * c, H = G.H * c;
    const cvs = A.newCanvas(Math.round(W), Math.round(H));
    const t = A.ctx2d(cvs), r = SIM.mulberry32(m.seed + 7);
    t.lineCap = 'round'; t.lineJoin = 'round';
    t.fillStyle = th.base; t.fillRect(0, 0, W, H);
    // 大色块晕染
    for (let i = 0; i < G.W * G.H * 0.55; i++) {
      const x = r() * W, y = r() * H, rad = c * (0.8 + r() * 2.2), col = th.blots[Math.floor(r() * th.blots.length)];
      const g = t.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      t.globalAlpha = 0.22 + r() * 0.2; t.fillStyle = g; t.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    t.globalAlpha = 1;
    // 跨格的大地形：沙脊、雪垄、水纹、云丝、地裂，打破一格一格的重复感
    const LF = LAND[G.info.theme];
    if (LF) for (let i = 0; i < G.W * G.H / LF.per; i++) {
      let x = r() * W, y = r() * H; const len = c * (1.6 + r() * 3.4), pts = [x, y];
      if (LF.jag) { let a = r() * TAU; for (let j = 0; j < 7; j++) { a += (r() - 0.5) * 1.5; x += Math.cos(a) * len / 7; y += Math.sin(a) * len / 7 * 0.7; pts.push(x, y); } }
      else { const amp = c * (0.12 + r() * 0.3), ph = r() * TAU; for (let j = 1; j <= 12; j++) pts.push(x + len * j / 12, y + Math.sin(ph + j * 0.55) * amp * Math.sin(j / 12 * Math.PI)); }
      t.globalAlpha = 0.55 + r() * 0.45;
      if (LF.dark) { t.save(); t.translate(0, LF.jag ? 0 : c * 0.045); ln(t, pts, c * (LF.jag ? 0.075 : 0.05), LF.dark); t.restore(); }
      if (LF.light) ln(t, pts, c * (LF.jag ? 0.03 : 0.04), LF.light);
      if (LF.core) ln(t, pts, c * 0.012, LF.core);
    }
    t.globalAlpha = 1;
    if (G.info.theme === 'city') { // 城砖
      t.strokeStyle = 'rgba(30,24,18,.16)'; t.lineWidth = Math.max(1, c * 0.02);
      const bh = c / 3, bw = c * 0.5;
      for (let j = 0; j * bh < H; j++) { t.beginPath(); t.moveTo(0, j * bh); t.lineTo(W, j * bh); t.stroke(); for (let i = 0; i * bw < W + bw; i++) { const x = i * bw + (j % 2 ? bw / 2 : 0); t.beginPath(); t.moveTo(x, j * bh); t.lineTo(x, (j + 1) * bh); t.stroke(); } }
    }
    // 可安放的地块
    for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) {
      const k = x + ',' + y;
      if (m.cellSet[k] || m.blocked[k]) continue;
      rr(t, (x + 0.07) * c, (y + 0.07) * c, c * 0.86, c * 0.86, c * 0.16, 'rgba(255,255,255,.03)');
      t.lineWidth = Math.max(1, c * 0.014); t.strokeStyle = 'rgba(0,0,0,.055)'; t.stroke();
    }
    // 地表细节
    for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) {
      if (m.cellSet[x + ',' + y]) continue;
      const n = DENS[G.info.theme] >= 1 ? Math.floor(r() * (DENS[G.info.theme] + 1)) : (r() < DENS[G.info.theme] ? 1 : 0);
      for (let i = 0; i < n; i++) detail(t, G.info.theme, (x + 0.15 + r() * 0.7) * c, (y + 0.15 + r() * 0.7) * c, c, r);
    }
    // 道路
    const P = th.path;
    function trace() { t.beginPath(); m.pts.forEach(function (p, i) { if (i) t.lineTo(p.x * c, p.y * c); else t.moveTo(p.x * c, p.y * c); }); }
    function stroke(w, col, dash, cap, off) { trace(); t.lineWidth = w * c; t.strokeStyle = col; t.setLineDash(dash ? dash.map(function (d) { return d * c; }) : []); t.lineDashOffset = (off || 0) * c; t.lineCap = cap || 'round'; t.stroke(); t.setLineDash([]); t.lineCap = 'round'; }
    t.save(); t.translate(0, c * 0.06); stroke(0.96, 'rgba(0,0,0,.32)'); t.restore();
    stroke(0.92, P.edge);
    const sp = samples(m, 0.11), loose = P.style === 'dirt' || P.style === 'sand' || P.style === 'ice';
    if (!loose) stroke(0.92, P.stone, [0.17, 0.11], 'butt');
    stroke(0.74, P.edge);
    stroke(0.7, P.fill);
    if (loose) { // 土路、沙径、冰道：路沿散落石子，不用整齐的条石
      const hi = shade(P.stone, 0.3), lo = shade(P.stone, -0.28);
      sp.forEach(function (s) {
        [-1, 1].forEach(function (side) {
          if (r() > 0.62) return;
          const o = side * (0.385 + r() * 0.06), rx = c * (0.028 + r() * 0.04), ry = rx * (0.6 + r() * 0.3);
          const x = (s.x - s.dy * o + s.dx * (r() - 0.5) * 0.1) * c, y = (s.y + s.dx * o + s.dy * (r() - 0.5) * 0.1) * c, a = r() * 3;
          el(t, x, y + ry * 0.35, rx * 1.12, ry * 1.12, P.edge, a); el(t, x, y, rx, ry, r() < 0.5 ? P.stone : lo, a); el(t, x - rx * 0.2, y - ry * 0.3, rx * 0.5, ry * 0.4, hi, a);
        });
      });
    }
    if (P.style === 'plank') {
      stroke(0.7, '#6f5030'); stroke(0.7, P.fill, [0.2, 0.035], 'butt'); stroke(0.7, 'rgba(255,240,200,.1)', [0.2, 0.27], 'butt', 0.1);
      stroke(0.72, 'rgba(0,0,0,0)');
      sp.forEach(function (s, i) { if (i % 2) return; const nx = -s.dy, ny = s.dx; [-0.29, 0.29].forEach(function (o) { el(t, (s.x + nx * o) * c, (s.y + ny * o) * c, c * 0.018, c * 0.018, '#3a2816'); }); });
    } else if (P.style === 'slab') {
      stroke(0.7, shade(P.fill, -0.35)); stroke(0.7, P.fill, [0.44, 0.04], 'butt'); stroke(0.7, 'rgba(255,255,255,.08)', [0.44, 0.52], 'butt', 0.2);
      stroke(0.03, shade(P.fill, -0.35));
      sp.forEach(function (s) { if (r() < 0.12) el(t, (s.x + (r() - 0.5) * 0.5) * c, (s.y + (r() - 0.5) * 0.5) * c, c * 0.025, c * 0.02, 'rgba(0,0,0,.18)'); });
    } else if (P.style === 'basalt') {
      stroke(0.7, P.fill, [0.5, 0.03], 'butt');
      sp.forEach(function (s) {
        if (r() > 0.16) return;
        const x = (s.x + (r() - 0.5) * 0.4) * c, y = (s.y + (r() - 0.5) * 0.4) * c, p = [x, y];
        let px = x, py = y; for (let i = 0; i < 3; i++) { px += (r() - 0.5) * c * 0.26; py += (r() - 0.5) * c * 0.26; p.push(px, py); }
        ln(t, p, c * 0.07, 'rgba(232,116,44,.3)'); ln(t, p, c * 0.028, '#e8742c'); ln(t, p, c * 0.011, '#ffe2a0');
      });
    } else if (P.style === 'sand') {
      sp.forEach(function (s, i) { if (r() < 0.3) el(t, (s.x + (r() - 0.5) * 0.56) * c, (s.y + (r() - 0.5) * 0.56) * c, c * 0.014, c * 0.014, 'rgba(120,90,40,.4)'); if (i % 5 === 0) { const nx = -s.dy, ny = s.dx, o = (i % 10 ? 0.09 : -0.09); el(t, (s.x + nx * o) * c, (s.y + ny * o) * c, c * 0.045, c * 0.03, 'rgba(120,90,40,.28)', Math.atan2(s.dy, s.dx)); } });
    } else if (P.style === 'ice') {
      stroke(0.5, 'rgba(255,255,255,.14)'); stroke(0.3, 'rgba(255,255,255,.1)');
      sp.forEach(function (s) { if (r() < 0.16) { const x = (s.x + (r() - 0.5) * 0.5) * c, y = (s.y + (r() - 0.5) * 0.5) * c; ln(t, [x - c * 0.07, y + c * 0.04, x + c * 0.07, y - c * 0.04], c * 0.02, 'rgba(255,255,255,.7)'); } });
    } else if (P.style === 'gold') {
      stroke(0.5, 'rgba(255,255,255,.2)');
      sp.forEach(function (s, i) { if (i % 9 === 0) { const x = s.x * c, y = s.y * c; arc(t, x, y, c * 0.09, Math.PI * 0.2, Math.PI * 1.8, c * 0.028, '#c9a85a'); arc(t, x, y, c * 0.04, Math.PI * 1.2, Math.PI * 2.6, c * 0.024, '#c9a85a'); } });
    } else { // dirt
      stroke(0.4, 'rgba(110,80,40,.12)'); stroke(0.26, P.fill);
      sp.forEach(function (s) {
        if (r() < 0.35) el(t, (s.x + (r() - 0.5) * 0.56) * c, (s.y + (r() - 0.5) * 0.56) * c, c * (0.012 + r() * 0.02), c * 0.016, r() < 0.5 ? 'rgba(90,65,30,.4)' : 'rgba(255,245,210,.45)');
        if (r() < 0.07) { const nx = -s.dy, ny = s.dx, o = r() < 0.5 ? 0.38 : -0.38, x = (s.x + nx * o) * c, y = (s.y + ny * o) * c; ln(t, [x, y, x - c * 0.03, y - c * 0.1], c * 0.025, '#55873f'); ln(t, [x + c * 0.04, y, x + c * 0.06, y - c * 0.09], c * 0.025, '#7ba55c'); }
      });
    }
    // 障碍物（自上而下，保证遮挡正确）
    const keys = Object.keys(m.blocked).map(function (k) { const xy = k.split(','); return { x: +xy[0], y: +xy[1], v: m.blocked[k] }; }).sort(function (a, b) { return a.y - b.y; });
    keys.forEach(function (b) {
      const type = th.props[b.v - 1], px = Math.round(c * 1.16);
      const s = A.sprite('prop' + type, px, PROPS[type], 0.9);
      el(t, (b.x + 0.5) * c, (b.y + 0.84) * c, c * 0.36, c * 0.1, 'rgba(0,0,0,.25)');
      t.drawImage(s.cv, (b.x + 0.5) * c - px / 2, (b.y + 0.46) * c - px / 2);
    });
    // 妖洞
    const gg = gateGeom(m), gp = Math.round(c * gg.size), gs = A.sprite('gate', gp, gate, 0.9);
    const gx = gg.x * c, gy = gg.y * c;
    el(t, gx, gy + gp * 0.345, gp * 0.4, gp * 0.07, 'rgba(0,0,0,.3)');
    t.drawImage(gs.cv, gx - gp / 2, gy - gp / 2);
    // 四角压暗与左上受光
    const v = t.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.72);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(10,6,4,.42)');
    t.fillStyle = v; t.fillRect(0, 0, W, H);
    const lg = t.createLinearGradient(0, 0, W * 0.6, H * 0.8);
    lg.addColorStop(0, 'rgba(255,236,190,.1)'); lg.addColorStop(1, 'rgba(255,236,190,0)');
    t.fillStyle = lg; t.fillRect(0, 0, W, H);
    // 纸面颗粒
    for (let i = 0; i < G.W * G.H * 9; i++) { t.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.045)' : 'rgba(0,0,0,.06)'; const s = c * (0.015 + r() * 0.03); t.fillRect(r() * W, r() * H, s, s); }
    return cvs;
  }

  /* ---------- 环境粒子 ---------- */
  function Ambient(theme, W, H) {
    this.kind = TH[theme].amb; this.W = W; this.H = H; this.p = [];
    const n = { petal: 14, ripple: 12, ember: 30, wind: 12, mote: 26, firefly: 16, snow: 60, mist: 7 }[this.kind];
    for (let i = 0; i < n; i++) this.p.push(this.spawn(true));
  }
  Ambient.prototype.spawn = function (init) {
    const W = this.W, H = this.H, R = Math.random, k = this.kind;
    const p = { x: R() * W, y: R() * H, a: R() * TAU, s: 0.6 + R() * 0.8, life: 0, max: 2 + R() * 4 };
    if (init) p.life = R() * p.max;
    if (k === 'petal') { p.vx = 0.25 + R() * 0.3; p.vy = 0.15 + R() * 0.2; if (!init) { p.x = -0.3; } p.max = 99; }
    else if (k === 'ripple') { p.max = 2.5 + R() * 2; }
    else if (k === 'ember') { p.vx = (R() - 0.5) * 0.2; p.vy = -(0.3 + R() * 0.6); if (!init) p.y = H + 0.2; p.max = 99; }
    else if (k === 'wind') { p.vx = 2.2 + R() * 1.6; p.vy = 0; if (!init) p.x = -1.5; p.max = 99; p.len = 0.5 + R() * 0.9; }
    else if (k === 'mote' || k === 'firefly') { p.vx = (R() - 0.5) * 0.14; p.vy = (R() - 0.5) * 0.14; p.max = 5 + R() * 6; }
    else if (k === 'snow') { p.vx = -0.15 + R() * 0.3; p.vy = 0.45 + R() * 0.7; if (!init) p.y = -0.2; p.max = 99; }
    else if (k === 'mist') { p.vx = 0.1 + R() * 0.12; p.vy = 0; if (!init) p.x = -2.5; p.max = 99; p.s = 1.4 + R() * 1.4; }
    return p;
  };
  Ambient.prototype.step = function (dt) {
    for (let i = 0; i < this.p.length; i++) {
      const p = this.p[i];
      p.life += dt; p.a += dt;
      if (p.vx !== undefined) { p.x += p.vx * dt; p.y += p.vy * dt; }
      if (this.kind === 'petal' || this.kind === 'snow') p.x += Math.sin(p.a * 1.7) * dt * 0.25;
      if (p.life > p.max || p.x > this.W + 3 || p.y > this.H + 0.5 || p.y < -0.5 || p.x < -3.2) this.p[i] = this.spawn(false);
    }
  };
  Ambient.prototype.draw = function (ctx, c) {
    const k = this.kind;
    for (let i = 0; i < this.p.length; i++) {
      const p = this.p[i], x = p.x * c, y = p.y * c, f = Math.sin(Math.min(1, p.life / p.max) * Math.PI);
      if (k === 'petal') { ctx.globalAlpha = 0.75; el(ctx, x, y, c * 0.055 * p.s, c * 0.03 * p.s, i % 3 ? '#f6cdd6' : '#fff6d0', p.a); }
      else if (k === 'ripple') { const q = p.life / p.max; ctx.globalAlpha = (1 - q) * 0.4; ctx.beginPath(); ctx.ellipse(x, y, c * 0.36 * q * p.s, c * 0.16 * q * p.s, 0, 0, TAU); ctx.lineWidth = Math.max(1, c * 0.025); ctx.strokeStyle = '#e6f6fa'; ctx.stroke(); }
      else if (k === 'ember') { ctx.globalAlpha = 0.5 + 0.4 * Math.sin(p.a * 6); el(ctx, x + Math.sin(p.a * 2) * c * 0.08, y, c * 0.03 * p.s, c * 0.03 * p.s, i % 2 ? '#ffb347' : '#ff7a3c'); }
      else if (k === 'wind') { ctx.globalAlpha = 0.2; ln(ctx, [x, y, x + p.len * c, y], Math.max(1, c * 0.02), '#fff3d0'); }
      else if (k === 'mote') { ctx.globalAlpha = f * 0.8; el(ctx, x, y, c * 0.07 * p.s, c * 0.07 * p.s, 'rgba(140,210,255,.25)'); el(ctx, x, y, c * 0.022 * p.s, c * 0.022 * p.s, i % 3 ? '#a8e6ff' : '#d0b8ff'); }
      else if (k === 'firefly') { ctx.globalAlpha = f * (0.5 + 0.5 * Math.sin(p.a * 5)); el(ctx, x, y, c * 0.08, c * 0.08, 'rgba(255,220,120,.25)'); el(ctx, x, y, c * 0.022, c * 0.022, '#ffe9a0'); }
      else if (k === 'snow') { ctx.globalAlpha = 0.85; el(ctx, x, y, c * 0.028 * p.s, c * 0.028 * p.s, '#ffffff'); }
      else if (k === 'mist') { ctx.globalAlpha = 0.06; el(ctx, x, y, c * 1.5 * p.s, c * 0.4 * p.s, '#ffffff'); el(ctx, x + c * 0.7, y + c * 0.15, c * 1.0 * p.s, c * 0.3 * p.s, '#ffffff'); }
    }
    ctx.globalAlpha = 1;
  };

  root.TD_SCENE = { buildTerrain: buildTerrain, Ambient: Ambient, THEMES: TH, PROPS: PROPS, gate: gate, gateGeom: gateGeom, gateMouth: gateMouth, gateTeeth: gateTeeth };
})((typeof GameGlobal !== 'undefined' ? GameGlobal : typeof window !== 'undefined' ? window : globalThis));
