# 1.2 新增地图与开源参考

![四张地图在游戏引擎中的出生视角](../preview/new-maps.png)

四张地图都在 [maps.js](../game/maps.js) 中定义。选图缩略图和实战使用同一份格网、贴图、天空与视角计算。墙体既挡住移动和射线，也会截断剑气，限制榴弹爆炸的伤害范围。

## 路线与取舍

| 地图 | 格网 | 可用模式 | 路线与玩法 |
| --- | --- | --- | --- |
| 泡泡水族馆 `reef` | 27 × 23 | 生存、生化 | 四个展厅围绕蓝色玻璃缸，厅内外都能转向。以中央鱼缸阻断长射线，贴墙绕行时要防备侧门。水母、橙色小鱼、珊瑚和鲸影标记方位。 |
| 橘子球场 `park` | 29 × 23 | 生存、生化 | 看台和计分牌隔开内外两条环路。球场中线适合持续火力，外圈可绕过中央器材箱。晴空、棒球图案和草地帮助辨认方向。 |
| 熔糖工厂 `sugar` | 35 × 25 | 爆破 | 北侧装卸区、中间搅糖厅、南侧生产线由错开的门洞连接。粉色糖果、烤饼干和暖色玻璃顶区分路口。A、B 中心分别在 (23.5, 5.5)、(23.5, 19.5)。 |
| 云端车站 `rail` | 33 × 25 | 爆破 | 候车厅、检票区、双站台逐段推进。检票口南北错位，中央可转点。蓝白站台、小列车和明黄色信号灯形成地标。A、B 中心分别在 (22.5, 5.5)、(21.5, 19.5)。 |

水族馆借鉴四角建筑围合中庭的思路，为展厅增加双向出口，中心改为不可穿越的大鱼缸。[OpenFire Compound](https://github.com/rokasjasonas/openfire/blob/main/scripts/world/compound.gd)
球场沿用环形竞技场的分流思路，把中央高台改为计分牌掩体，场边增设回防缺口。[OpenFire Arena](https://github.com/rokasjasonas/openfire/blob/main/scripts/world/arena.gd)
工厂采用三条平行通路，把高架和坡道的功能分配到地面侧路与门洞，按 A、B 双目标重新布置遮挡和出生区。[OpenStrike Foundry](https://github.com/pocket-nexus/openstrike/blob/main/src/maps/foundry.ts)
车站参考分段房间之间的通道，加入南北站台及攻守回防通路。实际测试时将中线箱体左移一格并拓宽 B 点入口，给 20v20 留出通过空间。[OpenFire Facility](https://github.com/rokasjasonas/openfire/blob/main/scripts/world/facility.gd)

上述项目的代码授权见 [OpenFire contributors 的 MIT 许可](https://github.com/rokasjasonas/openfire/blob/main/LICENSE) 和 [pocket-stack contributors 的 MIT 许可](https://github.com/pocket-nexus/openstrike/blob/main/LICENSE)。本项目只参考了通路与空间组织方式。格网坐标、碰撞、纹理、地标和绘制代码均独立完成，运行包未引入其源码、模型、贴图或音频。当前引擎为单层格网，高架、站台与建筑高度只做视觉表现。

## 验收

- `node --test tests/maps.test.cjs` 核对十二张地图的闭合边界、全空地连通、出生避碰和材质。六张爆破图额外逐格增加单点障碍，检查双方出生点与两个目标之间仍有通路。
- `node tests/achievements.cjs` 通过真实点按进入 18 种模式与地图组合，爆破按 20v20 开局。生存榜六图的存档往返见 `tests/rank.test.cjs`。
- `node tests/map-views.cjs` 重绘上图，`node tests/session.cjs` 按顺序在六张爆破图进退，再回到首图。
- [人机战术](TACTICS.md) 记录带有回合目标的实战模拟，[生化实测](BIO-BALANCE.md) 记录新旧图的差异。水族馆拐角和车站 A 点优先安排真人试玩。
