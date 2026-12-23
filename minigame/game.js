/* 西游八十一难塔防 · 微信小游戏入口
   js/ 下除 env.js、ui.js 外都由仓库根目录的 js/ 复制而来（node tools/build-minigame.js），不要直接改 */
require('./js/env.js');
require('./js/data.js');
require('./js/sim.js');
require('./js/art.js');
require('./js/scene.js');
require('./js/sfx.js');
require('./js/view.js');
require('./js/ui.js');

GameGlobal.TD_UI.boot();
