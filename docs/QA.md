# 离线验收与发布前检查

## 1.1.0 验收对象

2026-12-26，Windows，Node.js 24.19.0，npm 11.17.0，Chrome 159.0.8154.113。压缩包为 [dist/xhs-cat-strike.zip](../dist/xhs-cat-strike.zip)。

| 检查 | 结果 |
| --- | --- |
| 体积与入口 | 24 个文件，压缩后 1,650,041 字节，解压后 1,875,594 字节。根目录只有一个 HTML 入口 `index.html`。 |
| SHA-256 | `4c73370ba080fff46099eea547c74de78557db324c8edd55e6d2a846a978dd12` |
| 小工具规范检查 | `minitool-zip-builder` 1.11.1 先检查源目录全部文件，再检查 ZIP 体积。两项均通过，0 条警告。 |
| 构建脚本 | ES2017 解析、资源引用、禁止的网络与存储调用、路径、包大小均通过。解包后逐文件与源文件对比一致。 |
| 独立重建 | 将 Git 中的运行代码解到空目录，离线执行 `npm ci --offline --ignore-scripts` 后重建，ZIP 哈希一致，单元测试再次全部通过。首次安装仍需获取 npm 依赖。 |

平台规范见[小工具 ZIP 打包与验收](https://miniapp-sandbox.xiaohongshu.com/minitool/guide/docs/h5-zip)与[小工具容器能力清单](https://miniapp-sandbox.xiaohongshu.com/minitool/doc)。审计、桌面浏览器、本地 SDK 和实际小红书客户端分别记录。

## 复测范围

运行 `npm run verify`。SDK 模拟器和浏览器回归仅在本机执行，已阻止外网请求。排行榜和缓存写入测试使用内存替身。

| 环境 | 覆盖与结果 |
| --- | --- |
| 规则与输入测试 | 110 项全部通过，含三档难度、地图连通、枪械补给、敌军成长、医疗与状态、光幕、安拆、感染、排名、改键和布局。 |
| 启动与交互 | 通过。首屏加载态能显示，核心脚本缺失可点击重试，音效脚本缺失可静音开局。键鼠和双指均可走位、转向和开火。 |
| 生存实操 | 通过。用真实按键输入清除首波 5 人，播放奖励过渡，在自动弹出的商店等待 10.5 秒，战场保持冻结。验证六件商品、刷新、购买、手动关店、[倒计时](../preview/countdown.png)、下一波与重置。 |
| 兵种与渲染 | 通过。检查 12 个强化图标、12 组场景画面、5 项战斗特效、5 个新增兵种。离线布置第 7 波残局，核对三种异常命中、暂停、自然消退、清波移除和第 8 波开战。 |
| 清场过渡 | 通过。常规演出实测约 1.2 秒，减少动态效果实测约 0.46 秒。后台暂停、误触防护与返回商店均通过。 |
| 弹道与移动 | 手枪头、身体、腿脚实测 52 / 26 / 17。校验无人机高度、遮挡、盾牌、爆头、开镜、跳跃与连射散布、恢复、换弹结束状态以及五种武器移速。专项测试使用可控靶位。 |
| 地图与朝向 | 通过。三模式共 12 个地图选项逐个进入，14 类角色的八方向四帧图集共 448 帧。四张生存图绕行时能观察到侧面和背面。 |
| 成就与挂饰 | 通过。真实按键获得首杀，确认青铜自动佩戴与提示，切换到本地模拟存档复测选装、锁定、重开保留和暂停返回。规则测试额外覆盖 8 项达成、异步加载与写入失败。 |
| 爆破与生化 | 通过。三种队伍规模、10 秒购买限制、光幕碰撞、[生化自由走位与母体揭晓](../preview/bio.png)、180 秒时钟。多回合胜负和阵营切换另有规则测试。 |
| 编辑与适配 | 通过。大厅和暂停页改键、双手镜像、摇杆移至中央、重新打开恢复、键位交换、取消和还原。六种窗口尺寸及安全区延迟更新、零高度恢复、九键最大尺寸挤在同一角落均单独测试。 |
| 排行榜 | 本地模拟通过。检查自然结算、三档分榜、分页、最高分、主动提交、防重复、读取失败和权限不足。未提交线上成绩。 |
| 本地小工具 SDK | 使用 `@skillbuilder/miniapp-simulator` 0.3.1 的 `loadZip`，在本机回环地址加载同一压缩包。三种模式、成就页、改键页、图鉴、雪松营地、星港基地 20v20、暮光街市、光幕、买甲和退出均通过。 |

## 连续进退与帧间隔

单独运行 `node tests/session.cjs`。使用 844 × 390 触摸视口进入雾隐工坊、晴风群岛、赤沙遗迹、星港基地，再返回雾隐工坊，每次均为 20v20。准备期模拟窗口失焦、暂停、连续 10 次同尺寸通知、恢复，正式开战后各观察 3 秒，再暂停并返回大厅。

| 地图 | 3 秒内回调数 | 帧间隔中位数 | 帧间隔 P95 |
| --- | ---: | ---: | ---: |
| 雾隐工坊，首次 | 493 | 6.1 ms | 6.2 ms |
| 晴风群岛 | 495 | 6.1 ms | 6.2 ms |
| 赤沙遗迹 | 496 | 6.1 ms | 6.3 ms |
| 星港基地 | 497 | 6.1 ms | 6.2 ms |
| 雾隐工坊，再次 | 484 | 6.1 ms | 6.2 ms |

五次前台最多各有一个待执行绘制回调。暂停和大厅观测期间回调数、战斗步数均未增加，同尺寸通知没有重置画布。这里测量的是本机 Chrome 无头模式的帧回调间隔，手机实际呈现帧率、温升与功耗仍需单独实测。

## 数值反思

[1.1 生存实测](PLAYTEST.md)使用原图 2,016 次成长模拟，其中 144 次为重复对照，另有新图 864 次模拟。原图腰射组有 1 局达到 100 秒停止线，已保留该局记录和种子。中等难度下原图步枪瞄身体平均守住 7.25 波（只补给）、10.46 波（火力）、13.23 波（续航）。[1.0 结果](BALANCE.md)单独保留。

续航路线仍有优势，困难档第 10 波压力较大。原图步枪瞄身体时，火力和续航分别有 0/48、4/48 局守住第 10 波。代理玩家能稳定转向和跳跃，因此这些数据用于同种子对比，不能直接推算真人通关率。下一轮先看玩家实际购买、换弹、躲避和第 5、10 波的表现，再决定是否调整首领和强化卡。

## 待平台与真机验收

1. 用同一个成品 ZIP 在创服平台模拟器检查首次打开、选择模式、换装、结算和返回。若启用公开榜，上传时须勾选「用户头像昵称授权」，并检查拒绝权限后仍能玩和查看个人榜。[排行榜规范](https://miniapp-sandbox.xiaohongshu.com/minitool/doc#s3-17)
2. 分别在 Android 和 iOS 真机扫码运行。记录手机、系统、客户端、WebView 版本。优先检查首屏、刘海与平台胶囊、双指输入、布局重启恢复、切后台十秒再回来、重复进退和 20v20 长时间运行。
3. 再检查三档公开榜授权和个人名次。本报告不包含真机试玩和真实榜单读写。创服预览二维码和账号操作记录仅在本机保留，未送审、未发布。

## 调研方法

开发前查阅了 [Game Assets](https://github.com/PlayableIntelligence/game-creator/blob/main/skills/game-assets/SKILL.md)、[Web Game Foundations](https://github.com/openai/plugins/blob/main/plugins/game-studio/skills/web-game-foundations/SKILL.md) 和 [Game Playtest](https://github.com/openai/plugins/blob/main/plugins/game-studio/skills/game-playtest/SKILL.md)，据此分开处理像素资产、固定步长逻辑和可重复输入回归。

数值与敌人行为对照参考 [Game Balance Analysis](https://github.com/Yuki001/game-dev-skills/blob/main/skills/game-balance-analysis/SKILL.md)、[Headless Game Balance](https://github.com/nitzangames/headless-game-balance/blob/main/SKILL.md) 和 [Tune Enemy AI](https://github.com/MengTo/Skills/blob/main/agent-skills/game-development/tune-enemy-ai/SKILL.md)。同时查阅了 [Scrap and Gun](https://github.com/drsamonline/Scrap-and-Gun)、[Voidfall](https://github.com/GhosTnever-lkm/voidfall) 和 [Riftclass Arena](https://github.com/Juul94/riftclass-arena) 的项目介绍。项目独立实现角色、地图、战斗和成长曲线，未引入上述游戏的代码或美术包。
