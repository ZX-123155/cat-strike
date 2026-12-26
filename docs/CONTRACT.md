# 模块接口与状态流

`game/index.html` 是开发入口，独立版入口为 `dist/cat-strike.html`。构建脚本保持依赖次序，逐项嵌入样式、经典脚本、字体、图像和许可，检查没有遗留本地相对引用。模拟不依赖 DOM。渲染、操作、界面与本机缓存各自独立。

## 从输入到画面

| 文件 | 负责的接口与约定 |
| --- | --- |
| `maps.js` | `Maps[id]` 提供地图、出生点、目标点及 `grid[y][x]`，零为空地，正数为墙。坐标向东为正 x，向南为正 y，朝东为 0，顺时针正弧度。`Textures` 按场景按需生成和复用贴图。 |
| `ui-art.js`、`art.js` | `UIArt.populate(root)` 绘制界面图标。`Art.sprite(kind,frame,team,direction)` 提供角色，`Art.weapon(id,phase,recoil,aim,ammo)` 提供持枪图层，`Art.icon(id)` 提供物品及状态图标。 |
| `growth.js` | `Growth.enemy(wave,kind)` 计算各波生命与攻击。`items`、`refreshCost`、`stats`、`levels`、`details` 读取本局商品与加成。以独立随机序列生成货架。 |
| `sim.js` | `Sim.create(mode,mapId,size,side,seed,difficulty)` 创建状态。`Sim.step(s,input,dt)` 推进秒数，按最长 1/60 秒拆步。`Sim.target(s)` 沿准星中心线找目标，不消耗弹道随机数。`Sim.aimAt(s,a,zone)` 求目标部位的俯仰坡度。`Sim.spread(s.player)` 返回当前散布半角的正切。 |
| `render.js` | `View.draw(s,width,height,aim,moving,quality)` 通过 Canvas 2D 射线投射绘制地面、墙体、角色与武器。`View.map(s)` 和 `View.preview(canvas,id,mode)` 绘制雷达与选图缩略图。 |
| `keymap.js`、`input.js` | `Keymap` 维护动作和按键的映射。`Controls.read(dt)` 汇总键鼠、触摸点和一次性动作。`reset()` 在离开战场、暂停、旋转或被打断时清空按住状态。 |
| `interlude.js` | `Interlude.play(s,done)` 接收已清场的对局与开店回调。战场在此之前已冻结。`active()` 用于锁定输入，切后台暂停，`cancel()` 清理未结束的演出。 |
| `achievements.js`、`charms.js` | `Sim.onMilestone(id,value)` 触发 `Achievements.record`。首次达标用完成总数设置佩戴档位。`equip(level)` 只接受已解锁的正整数档位。`Charms.mount` 与 `Charms.hang` 共用缓存的像素挂饰。 |
| `rank.js` | `Ranks.record(s)` 记录正常结束的生存对局。`list(id)` 返回个人榜。`globalList(id)` 查询平台榜，`submit(row)` 仅接受刚结束的一局。 |
| `layout.js`、`settings.js` | `PadLayout` 换算按键位置、处理镜像与冲突。`Editor.open(done)` 新建草稿，`Editor.resize(view)` 同步编辑页与实际战场。 |
| `shop.js`、`interface.js` | `ShopView` 显示商品、下波提示、成长和时限。`Screens` 管理菜单、商店、图鉴、结算、排行、战场提示。界面不直接结算金币和伤害。 |
| `audio.js`、`main.js` | `Sfx` 在首次互动后生成短音效。主循环负责场景切换、安全区、固定时间步、画质调整、失焦暂停与恢复。 |

## 模拟入参

- `mode` 可取 `survival`、`bomb`、`bio`。生存和生化使用 `dock` 工业区、`town` 居民小区、`pine` 雪松营地、`market` 暮光街市、`reef` 泡泡水族馆、`park` 橘子球场。爆破使用 `mill` 雾隐工坊、`isle` 晴风群岛、`ruins` 赤沙遗迹、`orbit` 星港基地、`sugar` 熔糖工厂、`rail` 云端车站。
- `size` 是爆破每队人数，可选 5、10、20。`side` 选 `attack` 或 `defend`。种子可省略。`difficulty` 为 `easy`、`normal`、`hard`、`impossible`，默认中等。
- `input.forward` 与 `input.right` 是归一化移动分量，`turn` 是本步水平转角增量，`tilt` 是俯仰坡度增量，正值向上，`level` 回正。`fire`、`aim`、`use` 可以保持，`jump`、`reload`、`hero` 与 `slot` 仅在首个子步消费。兼容模拟器传来的 `switchTo`，只允许直取当前槽位中的装备。
- `s.player` 表示玩家，`s.actors` 只含 AI，`s.units` 包含所有角色。队伍 0、1、2 分别对应我方或人类、敌方、感染者。生化会随感染切换阵营。`s.player.lastShot` 提供实际弹着偏移、命中部位、扣血、护甲吸收量和击败标记。`View.direction` 按观察方位选择 0 至 7 的造型。数值见[1.3 规则](UPDATE13.md)。

## 英雄、弹道与人机

- 输入层按英雄键时发送一次 `hero: true`。主循环拦截该意图，满足 `s.canHero` 时切到 `awakening`，暂停步进。关闭只清空输入，选武器时调用 `Sim.awaken(s, id)`。内核再次检查模式、阶段、身份、双方人数和可选武器。有效时返回 true，记录 `p.heroWeapon`。模拟控制器也可向 `Sim.step` 直接传 `hero: 'launcher'` 或 `hero: 'blade'`。布尔值不能代替具体选择。
- `s.projectiles` 保存飞行中的火箭、榴弹和剑气。每次攻击持有独立的命中记录。近斩与剑气共享该次攻击的命中名单，命中部位依次用 `slash`、`wave` 表示，爆炸使用 `blast`。切换装备不改变已经发射的弹体。感染和回合切换时清除弹体。
- `Sim.launchAim(s)` 计算准星中线上的榴弹触点，不消耗弹药和随机数。散布、目标移动可能改变实际命中。`Sim.suppressionScale(a)` 返回移动速度保留比例，供实际移动和 HUD 共用。
- `a.lane`、`a.waypoint`、`a.trail`、`a.scan` 和 `a.roundsFired` 分别用于分路、中继目标、报点搜索、生存收尾排查与开火计数。详见[协作验证](AI13.md)和[基础战术](TACTICS.md)。

## 1.3 配装、掉落和时钟

- `Sim.slots(p)` 返回主、副、近战三格的副本。点击图标传入 `input.slot`，值为 `primary`、`secondary` 或 `melee`。空格传空字符串。`p.owned` 记录购买和临时持有的装备，`p.stock[id]` 按枪保存弹匣和备弹。`Sim.items(s)` 区分已购 `owned` 与已装备 `equipped`。`Sim.resupply(p,magazines,fill)` 只由已通过条件判断的交易或拾取流程调用。
- 领取火箭筒时，`p.previousPrimary` 保留将恢复的主枪。持有期间在商店换主枪会更新该字段。第五发出膛就清理临时库存、换回主枪或副枪，弹体仍独立飞行和结算。
- `Sim.rules` 为各档数量、金币和伤害参数。`Sim.roster(wave,level)` 确定该波配置，`Sim.gold(level,amount)` 逐笔四舍五入。`Sim.impactPower(weapon,zone,distance)` 处理枪弹分区与衰减。`Sim.lootTable` 的 odds 以万分之一为单位，`s.drops` 记录种类、位置与剩余秒数。
- 战斗弹道、暴击、掉落、AI 和强化抽卡拥有独立随机序列。`s.freeze` 是剩余时停秒数。敌人行动、侦察冷却与引信用 `s.aiTime` 和敌方计时器，时停中暂停。玩家行动与火箭按正常战斗时间推进。生存商店同时冻结两套时钟。

## 阶段与交易

| 模式 | 正常顺序 |
| --- | --- |
| 生存 | `fight` 清场后进入 `buy`，战场冻结。界面先显示 `clear`，过渡后显示 `shop`。手动关店后进入 `countdown`，3 秒到时波次加一并进入 `fight`。阵亡进入 `end`。 |
| 爆破 | `buy` 持续 10 秒，双方受 `s.barriers` 限制。随后 `fight` 最多 180 秒。安放后另计 30 秒，回合分胜负后进入 4 秒 `between` 或整场 `end`。 |
| 生化 | `buy` 开始即抽取母体，10 秒可购买和全图走位。`fight` 开始揭晓身份，战斗最多 180 秒，回合间 `between` 持续 4 秒。满 3 回合进入 `end`。 |

任何消费都先检查 `Sim.canBuy(s)`，再由 `Sim.buy(s,id)` 检验余额、库存、售出和等级上限。常规货架用 `Sim.items(s)`，强化货架用 `Growth.items(s)`，刷新传入 `refresh`。只有生存商店会使 `Sim.frozen(s)` 为真。此时 `Sim.step` 不推进，`Sim.closeShop(s)` 仅第一次生效。另两种模式关闭面板仍维持原有购买时间。

## 设置、排行榜与诊断

触屏布局以当前安全区内的归一化中心坐标和整数百分比保存。默认坐标使用边缘锚点。横竖屏切换时重新计算可触范围，计算避让时保留原始偏好。键位通过 `Keymap.assign` 处理冲突，通过 `Keymap.apply` 一次切换整份配置。取消不写入，保存同时应用触屏和键盘草稿。

三个缓存键分别为 `cat_strike.controls.v1`、`cat_strike.survival.v1` 和 `cat_strike.achievements.v1`。`Keymap.migrate` 读取旧 20 键、23 键或当前 20 键存档并按槽合并枪械快捷键，玩家自定义键优先。成就缓存写入 `progress` 和 `equipped`，异步读档期间的事件先排队。写入依次执行，重复完成不会改回自动佩戴。读取失败时使用会话数据，避免以空数据覆盖旧记录。只有版本与接口都符合条件时才启用相应平台能力。独立 HTML 注入 `catStrikeStorage` 适配浏览器本地存储。用户禁用存储时退回会话内存，原始开发页面保留平台缓存测试路径。

独立版仅使用个人榜。原平台适配器把简单、中等、困难、不可能映射到 1、2、3、4 号榜，使用总榜。读取并发合并，短期缓存 45 秒。昵称仅以文本显示。提交仅由玩家点击触发，一局最多提交一次，结果未知时不自动重复写入。平台权限不足时仍可查看个人榜。

`window.render_game_to_text()` 导出当前画面、阶段、玩家、敌人及成就进度等 JSON 快照，供离线测试读取。快照不包含平台身份、键位缓存、排行榜或待揭晓的母体。特殊情景的构造逻辑只在测试进程内生效。
