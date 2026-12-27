# 1.8.0 战斗画面

## 看得见的战斗信息

- 三个模式均按自己当前生命上限判定。战斗中生命剩余 30% 及以下时，屏幕边缘出现红光，15% 及以下时加强。保留正中瞄准区，回血超过阈值或倒地便关闭。系统启用「减少动态效果」时保持稳定亮度。
- 经验球离地弹起后悬浮。小地图与场内颜色一致，单球 1–17 点为黄绿，18–39 点为青蓝，40 点及以上为金色。经验数值随拾取结算。
- 觉醒二选一有独立立绘。榴弹枪配飞行护目镜，星辉重剑配蓝晶护冠。四发榴弹鼓逐个熄灭，尾烟跟随抛物线，触碰后爆心、气浪和火星分层散去。挥剑先扫出短弧，随后两条浅色残影跟着弯月形剑气前飞。
- 直接射击从枪口连向实际散布落点。玩家短炮的 15 颗弹丸分别读取各自的真实射线，子弹撞击有溅射火星。人机射失时按原开枪方向偏离，横移后子弹轨迹不会追着玩家转弯。

## 首领招式

| 首领 | 首套招式 | 轮换招式 |
| --- | --- | --- |
| 铁甲犀 | 冲锋线、橙色风刃、残影和尘土 | 向外扩散的碎岩震波 |
| 熔炉熊 | 落区倒计时、熔星和火焰 | 点燃一圈的火浪 |
| 霜翼鸮 | 缠绕冰束的冷光轨迹 | 落冰与冰晶碎片 |
| 雷牙狼 | 电环和闪电 | 紫色电弧冲刺 |
| 毒沼蛙 | 绿色气泡和毒池 | 扇形毒针 |
| 蜂后 | 扇形蜂刺 | 蜂巢状落弹和爆点 |

地面警示、特效与伤害都读取 `s.bosses.marks` 的坐标、形状、状态与剩余时间。环形波中心和外缘分开显示。遮挡使用场景深度。时停期间攻击标记不推进，预警也同步暂停。

## 实现与取舍

`game/art.js` 缓存整数像素绘制的两幅 144×56 觉醒立绘。通过 `Art.icon('hero-launcher')` 与 `Art.icon('hero-blade')` 读取。普通武器图标保留 32×32 规格。枪焰与曳光共用 `Art.muzzlePoint`。世界坐标、投影、深度裁剪和低血辉光在 `game/render.js` 完成。

战斗元素可叠加。单帧超过 16 个次级事件时，渲染会合并相同种类、相同路径的重复画面，优先显示不同种类和最近触发的效果。高画质最多绘制 10 道射线、12 个装置特效和 5 次爆炸。低画质对应 7、9、4。击败碎片共用 240 颗上限。所有命中、伤害和冷却仍由模拟层完整结算。

参考了开源游戏 VOID//RUN 的攻击预警分离设计，以及 PixiJS Particle Emitter 和 Canvas Games 的生命周期、透明度与数量控制。项目沿用自己的像素画布和战斗逻辑，无新增运行库及外部美术素材。[VOID//RUN](https://github.com/litebanana/voidrun) [PixiJS Particle Emitter](https://github.com/pixijs-userland/particle-emitter) [Canvas Games](https://github.com/forinda/canvas-games/blob/main/tutorials/concepts/game-systems/g06-particles.md)

## 验证

使用本机 Node 24、Chrome 和 `playwright-core`。以下命令在项目根目录运行。

```powershell
node tests/effects18.cjs
node tests/hero-pixels.cjs
node tests/awakening.cjs
node tests/ballistics-browser.cjs
npm run build
node tests/effects18.cjs dist/cat-strike.html
node tests/boss-sight15.cjs
```

源码页通过低血阈值、动态效果偏好、经验球与雷达、曳光命中和射失、15 颗短炮弹丸、英雄立绘以及六位首领十二种攻击的逐帧画面检查。测试产物 `artifacts/effects18-hud.png` 和 `artifacts/effects18-proof.png` 分别展示战斗效果与招式。

固定 100 弹头组合，在一枪触发 48 件弹头、54 个效果事件的压力样本中，270p 单帧主画布的 `fillRect` 调用从 19,123 次降至 3,825 次，180p 从 13,593 次降至 2,462 次。测试同时比对绘制前后的状态、敌方生命、射击随机流与效果事件。调用次数只能反映该场景下的绘制工作量，真机帧率和不同屏幕上的可辨识度仍需要手机实测。
