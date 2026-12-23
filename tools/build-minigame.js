#!/usr/bin/env node
/* 把共用模块复制进 minigame/js/，并列出书法字体要保留的字。
   改过根目录 js/ 下的 data / sim / art / scene / sfx / view 之后跑一次：node tools/build-minigame.js */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'minigame', 'js');
const SHARED = ['data.js', 'sim.js', 'art.js', 'scene.js', 'sfx.js', 'view.js'];
SHARED.forEach(function (f) {
  const src = fs.readFileSync(path.join(root, 'js', f), 'utf8');
  fs.writeFileSync(path.join(out, f), '/* 由 tools/build-minigame.js 从 js/' + f + ' 复制，请改源文件 */\n' + src);
});

/* 书法字体只用在关名、妖王名、法宝名、神通名和几处题字上，子集化后才放得进小游戏包 */
const D = require(path.join(root, 'js', 'data.js'));
let text = '九九八十一难塔防第一二三四五六七八九十波难最后八十一难西游此难已渡功德圆满取经受阻暂停升分身化形妖王现身';
D.LEVELS.forEach(function (l) { text += l.name + l.boss; });
D.TOWERS.forEach(function (t) { text += t.name; });
Object.keys(D.ABILITIES).forEach(function (k) { text += D.ABILITIES[k].name; });
const chars = Array.from(new Set(Array.from(text))).filter(function (c) { return c.trim(); }).sort().join('');
fs.writeFileSync(path.join(__dirname, 'minigame-glyphs.txt'), chars + '\n');
console.log('已复制 ' + SHARED.length + ' 个模块；书法字 ' + Array.from(chars).length + ' 个 → tools/minigame-glyphs.txt');
