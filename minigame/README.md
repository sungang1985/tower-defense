# 九九八十一难塔防 · 微信小游戏版

小游戏在微信公众平台登记的名称是「九九八十一难塔防」，游戏内显示的名字由 `js/ui.js` 顶部的 `TITLE` 决定，改名时两处要一致。

和网页版同一套关卡、数值与美术，界面改为整屏画布绘制，竖屏游玩。

## 导入微信开发者工具

1. 打开[微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)，选择「小游戏」→「导入」，目录选这个 `minigame/` 文件夹。
2. AppID 填你自己在[微信公众平台](https://mp.weixin.qq.com/)注册的小游戏 AppID；只想先看效果可以用「测试号」。`project.config.json` 里的 `touristappid` 只是占位。
3. 编译后即可在模拟器里游玩；点「预览」用手机微信扫码可在真机上试。

不依赖任何第三方库、网络请求或云开发，整个包约 0.6 MB（主包上限 4 MB）。

## 目录

| 文件 | 说明 |
| --- | --- |
| `game.js` | 入口，按顺序加载各模块后启动 |
| `game.json` | 小游戏配置：竖屏、隐藏状态栏 |
| `project.config.json` | 开发者工具的项目配置 |
| `js/env.js` | 平台层：画布、触摸、存档、音频、字体、震动、转发等 `wx` 接口都收在这里 |
| `js/ui.js` | 小游戏界面：状态栏、战场、波次行、详情条、法宝架、选关页、结算页 |
| `js/data.js` `sim.js` `art.js` `scene.js` `sfx.js` `view.js` | 与网页版共用的模块，**由脚本复制生成，不要直接改** |
| `fonts/` | 马善政毛笔楷书的子集（只含游戏里用到的近 400 个字）与其 SIL OFL 许可证 |

## 改动共用模块之后

共用模块的源文件在仓库根目录的 `js/`。改完后在仓库根目录执行：

```bash
node tools/build-minigame.js     # 重新复制到 minigame/js/，并更新书法字清单
node tools/minigame-smoke.js     # 无浏览器冒烟检查：开战、安放、放妖、胜负、存档
```

如果新增了关名、妖王名、法宝名里的字，还需要按 `tools/minigame-glyphs.txt` 重新裁一次字体（需要 `pip install fonttools`，原字体见 [google/fonts](https://github.com/google/fonts/tree/main/ofl/mashanzheng)）：

```bash
pyftsubset MaShanZheng-Regular.ttf --text-file=tools/minigame-glyphs.txt \
  --output-file=minigame/fonts/MaShanZheng-subset.ttf --no-hinting --desubroutinize --layout-features=''
```

缺字不会报错，只是那个字会退回系统字体（原字体本身缺「衕」字，第 67 难「稀柿衕」的「衕」就是这样显示的）。

## 在浏览器里预览

`tools/minigame-preview/index.html` 用一小段脚本冒充了用到的 `wx` 接口，直接用浏览器打开就能看版式、跑流程（建议用开发者工具的手机模拟尺寸）。加 `?notch=0` 模拟没有刘海的机型。它只是开发辅助，真实表现以微信开发者工具和真机为准。

## 与网页版的差别

- 只有竖屏（10×15 的地图），不支持横屏。
- 触摸操作：选法宝 → 点空地预选 → 再点一次确认安放；点已安放的法宝可升级、改目标、卖出。
- 存档用 `wx.setStorageSync` 存在本机微信里，和网页版互不相通。
- 音效用 `wx.createWebAudioContext` 现场合成，没有音频文件；妖怪闯到唐僧处时手机会短震一下。
- 右上角菜单可转发给好友或分享到朋友圈（只带标题，不带截图）。
