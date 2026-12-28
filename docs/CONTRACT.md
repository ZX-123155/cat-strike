# 模块接口与状态流

`game/index.html` 是开发入口，独立版入口为 `dist/cat-strike.html`。构建脚本保持依赖次序，逐项嵌入样式、经典脚本、字体、图像和许可，检查没有遗留本地相对引用。模拟不依赖 DOM。渲染、操作、界面与本机缓存各自独立。

## 2.1.1 近战、变异与初始弹药

- 生化模式先判定回合结束。仍在战斗且 `s.alive[0] * 5 < s.size` 时，`awakenBots` 对存活的人类人机逐个调用 `becomeHero`，同一模拟步完成。武器由独立的种子序列抽取。玩家的 `s.canHero` 仍以剩余 3 人为门槛。
- 普通枪击倒感染者时，只在判定倒地的模拟步给 `a.maxHp` 加 100 或 200。4 秒后的 `revive` 读取新上限，出生点重试不会重复加血。被英雄或近战终结时无增益。新回合重置。人机通过视线校验后独立评估变异技能和普攻冷却。
- `initialReserve(p,id)` 统一首购和爆破局间补足。重机枪 `reserveMags` 为 3，其他常规枪默认为 4。扩容后按实际弹匣计算。付费补给仍给每把常规枪加四匣备弹。
- `lastShot.swingAt` 和 `duration` 控制出手到收招。剑气延迟命中更新战报时间，不能倒拨挥刀进度。`Art.weapon` 的可选末参包含 `left`、`charge`、`wind` 和 `heavy`。轻斩按松手前的蓄力姿势选起始角。进化刀复用 `Art.knifePose`。弧带随刃尖转动，命中判定照旧。
- 武器层先把拖尾单独淡化，再绘制刀身。挥过画面中央时，`clearAim` 在生成缓存帧时降低准星附近的不透明度。世界剑气逐段计算 `arcVisibility`，按屏幕高归一化并保留深度测试。
- 输入 `fire` 持续时给 `p.bladeCharge` 累加模拟秒数。未满 0.5 秒松手触发轻斩，蓄满自动发出重击。重击之后的松手不补刀。失焦、暂停、取消触控或换装调用 `Sim.cancelBlade` 清除蓄力。弹体持有 `owner`、`heavy` 和发射瞬间的火力，近斩与剑气共享去重名单。玩家报告 `s.player.lastShot.heavy` 和人机动作分开记录。
- `render_game_to_text()` 增加人机 `heroes` 的编号、武器和蓄力秒数，弹体导出发射者和重击标记。英雄朝向图用 `Art.sprite(kind,frame,team,direction,gear)` 按装备和蓄力状态缓存。
## 2.1.0 楼梯与手机布局

- `m.steps[y][x]` 用 ±1 表示东西走向、±2 表示南北走向，0 为普通格。`Sim.stairHeight` 结合方向与格内坐标返回半格高度，移动、`Sim.rayStop` 和地面投影共用分界。`Sim.canStep` 检查相邻格交界处两半，允许直接下行。距离场默认从目标反搜，按起点向外搜索时使用 `~起点格号` 作为缓存键。`Sim.foot` 包括下落高度，视角和命中共用。`onLadder` 令 `Sim.spread` 使用全速移动项，保留瞄准与连射修正。

## 2.0 战场、批次与战斗性能

- `Sim.groundAt(map,x,y)` 读取格面高度，`Sim.foot(map,a)` 计算角色脚底与当前楼梯或梯面的连续高度。地图 `elev`、`terrain`、`grid` 分别表示平台、地形类别和障碍。角色视线、射线与移动共享高度数据。每个平面位置最多一个可站立高度。
- `Growth.wavePercent(wave)` 返回整个百分数，包含第一波的 100%。`Sim.roster(wave,level)` 给出总编制，`Sim.batches(total,level)` 返回各批的累计截止人数。未入场者只存在于 `s.arrivals`，按 `warnAt`、`enterAt` 和战场时钟决定预警与入场。已入场存活数加候场人数等于界面剩余数。时停不推进战场时钟，升级与清波商店冻结游戏。
- `Sim.passPack(s,id)` 仅在进攻备战时可交接，未给 id 时顺序切换。`Sim.carrier(s)` 返回持包角色或 null。未结算的爆破回合中，`s.pack.owner >= 0`、`s.pack.drop` 有值、`s.bomb` 有值恰有一项成立。掉包后由 `runner` 和 `jobs` 指定唯一回收者和掩护位。进攻玩家在点外按住 `use` 0.65 秒可主动丢包，1.45 秒内不能自己捡回。
- 生化在 `s.size` 记录房间总人数，`s.motherCount` 是母体数。母体用 `Sim.chooseMutation(s,'sprint')` 或 `Sim.chooseMutation(s,'guard')` 二选一。普通变异体感染时随机获得一个。激活用 `Sim.activateMutation(s)` 或在输入里传 `hero:true`，持续与冷却由 `Sim.mutationState(s)` 提供。
- `s.units` 超过 48 人时使用空间网格挑选近邻。格宽 1.25，大于当前角色的最大排斥距离，按原角色索引递增处理，移动跨格立即更新。小队保留全扫描路径。逻辑不依赖画质。
- `View.draw` 复用静止机位的背景和深度，机位、高度、分辨率、地图或点位变化时失效。画面拥挤时合并同类同路径特效，保留伤害、随机流和完整模拟事件。20 名或更多存活敌人时复用状态与爆炸像素帧。世界画布按 270、225、180 三档自动调节，低负载持续 4.5 秒回升一档。HUD 与触控坐标保持原尺寸。
- `render_game_to_text()` 增加 `incoming`、`pack`、`mutation`、`size` 和 `motherCount`。备战快照不泄露母体身份。开发测试的时间控制与批量造景仅存在于本地测试进程。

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
| `rank.js` | `Ranks.record(s)` 记录三模式正常结束的对局。`matchScore(s)` 计算爆破、生化评分。`list(id)` 返回个人榜。`globalList(id)` 查询平台榜，结算自动提交，`receipt()` 返回最近一局状态 `pending / sent / local / denied / unknown`，成功时含最高分 `best`。 |
| `layout.js`、`settings.js` | `PadLayout` 换算按键位置、处理镜像与冲突。`Editor.open(done)` 新建草稿，`Editor.resize(view)` 同步编辑页与实际战场。 |
| `shop.js`、`interface.js` | `ShopView` 显示商品、下波提示、成长和时限。`Screens` 管理菜单、商店、图鉴、结算、排行、战场提示。界面不直接结算金币和伤害。 |
| `audio.js`、`main.js` | `Sfx` 在首次互动后生成短音效。主循环负责场景切换、安全区、固定时间步、画质调整、失焦暂停与恢复。 |

## 1.9 画面和移动

- `game/sim.js` 用现有路线、短时视野及队员位置寻找下一落脚点，见[编队与射击对照](formation19.md)。不改变对战输入、伤害与武器表。
- `View.draw` 与 `View.map` 共用相对朝向的八区规则，用开火、主动脚步和视线触发近敌提示。经验球仅调小绘制尺寸。见[近敌方位与经验球](alert19.md)。
- 枪械图标和第一人称图共用 `Art`，`Art.muzzlePoint` 给枪口和曳光定位。对照图和姿势测试见[武器立绘](weapons19.md)。

- `Sim.onSound` 的头部反馈按一次扳机发出 `headHit` 或 `headKill`，替代该枪原命中与爆头击杀提示。普通命中仍用 `hit`，其他击杀仍用 `kill`。每个真实爆头击杀仍单独计算成就与金币。`s.headBurst` 保存落点、战场时间和击杀数，`s.headMedal` 只在直接击杀时写入。二者与 `lastShot` 分开，后续开火不会清掉之前的勋章。
- `Sfx.play` 复用两段由独立噪声种子合成的 PCM，后发声源压低前一个命中声的尾音。暂停时画面跟随战场时钟停住。减少动态效果时碎光和勋章使用固定姿态。最后一击勋章由 `Interlude.play` 复用像素图标，不加过渡时长。

## 模拟入参

- `mode` 可取 `survival`、`bomb`、`bio`。生存和生化使用 `dock` 工业区、`town` 居民小区、`pine` 雪松营地、`market` 暮光街市、`reef` 泡泡水族馆、`park` 橘子球场、`school` 樱风学校、`tower` 星环大楼。爆破使用 `mill` 雾隐工坊、`isle` 晴风群岛、`ruins` 赤沙遗迹、`orbit` 星港基地、`sugar` 熔糖工厂、`rail` 云端车站。
- `size` 在爆破中代表每队人数，可选 5、10、20。在生化中代表全房总人数，可选 7、12、18，缺省 12。`side` 选 `attack` 或 `defend`。种子可省略。`difficulty` 为 `easy`、`normal`、`hard`、`impossible`，默认中等。
- `input.forward` 与 `input.right` 是归一化移动分量，`turn` 是本步水平转角增量，`tilt` 是俯仰坡度增量，正值向上，`level` 回正。`fire`、`aim`、`use` 可以保持，`jump`、`reload`、`hero` 与 `slot` 仅在首个子步消费。兼容模拟器传来的 `switchTo`，只允许直取当前槽位中的装备。
- `s.player` 表示玩家，`s.actors` 只含 AI，`s.units` 包含所有角色。队伍 0、1、2 分别对应我方或人类、敌方、感染者。生化会随感染切换阵营。`s.player.lastShot` 提供实际弹着偏移、命中部位、扣血、护甲吸收量和击败标记。`View.direction` 按观察方位选择 0 至 7 的造型。数值见[1.3 规则](UPDATE13.md)。

## 英雄、弹道与人机

- 输入层按英雄键时发送一次 `hero: true`。主循环拦截该意图，满足 `s.canHero` 时切到 `awakening`，暂停步进。关闭只清空输入，选武器时调用 `Sim.awaken(s, id)`。内核再次检查模式、阶段、身份、双方人数和可选武器。有效时返回 true，记录 `p.heroWeapon`。模拟控制器也可向 `Sim.step` 直接传 `hero: 'launcher'` 或 `hero: 'blade'`。布尔值不能代替具体选择。
- `s.projectiles` 保存飞行中的火箭、榴弹和剑气。每次攻击持有独立的命中记录。近斩与剑气共享该次攻击的命中名单，命中部位依次用 `slash`、`wave` 表示，爆炸使用 `blast`。切换装备不改变已经发射的弹体。感染时只移除被感染者自己在飞的弹体，回合切换时清空。
- `Sim.launchAim(s)` 计算准星中线上的榴弹触点，不消耗弹药和随机数。散布、目标移动可能改变实际命中。`Sim.suppressionScale(a)` 返回移动速度保留比例，供实际移动和 HUD 共用。
- `a.lane`、`a.waypoint`、`a.trail`、`a.scan` 和 `a.roundsFired` 分别用于分路、中继目标、报点搜索、生存收尾排查与开火计数。详见[协作验证](AI13.md)和[基础战术](TACTICS.md)。

## 1.7 装备、击杀和结算

| 入口或字段 | 规则 |
| --- | --- |
| `Rogue.loadout(s,'skill')` 和 `Rogue.loadout(s,'round')` | 读取各自的有序副本。天赋和弹头均不限装备数量。新购自动装备，保留先前选择。等级和已学材料另存。再次调用 `Sim.buy(s,'equip:ice')` 可卸下已穿戴的冰爪 |
| `p.lastShot.talents`、`rounds` 和 `applied` | 分别记录当枪触发天赋、进入判定的弹头和实际执行的弹头。弹头按固定顺序只各判一次。伤害加成取最高项全额加其余一半，最多 160%。短炮先保留每个直击目标，对尚未计算的目标延后执行溅射 |
| `s.headGold`、`p.lastShot.headGold` | 仅生存直接枪击爆头击败时，按难度折算后的赏金乘 0.5 取整。分别记全局和本枪额外金币，不占用记录射击加成的 `bonus` |
| `Sim.capacity(p,id)` | 常规枪按 `ceil(基础容量 × (100 + 12 × 等级) ÷ 100)` 计算。枪店、换弹、补给、已消耗弹位及弹头返匣共用此口径。特殊武器使用原容量。仅真实完成装填才增加 `p.loads` |
| `Sim.buy(s,'path:rifle:1')` | 生存商店把步枪切到第二条路线。九把普通枪索引 0 至 52，小刀和火箭筒索引 0 至 2。未集齐材料仍可预选。通过 `Evolution.route(s,id)`、`recipe(s,id)`、`stage(s,id,index)` 分别读选中路线、配方和指定路线阶段。图标使用 `evo:武器:路线:阶段` |
| `render_game_to_text()` | 增加 `routes`、`magazine`、`headGold`、`rogue.slots` 与 `killFeed`。大字模式只改变展示。预览和转线都不刷新现货 |
| `s.feed` | 爆破、生化各自创建。最多三条，名称、双方阵营、武器、爆头、感染和个人标记按事发瞬间记录。先记录再改变感染者阵营。八倍观战时按真实步进累计 `radioTime`。切换回合清空 |

更多实现见[天赋和弹头触发](cards18.md)、[特殊道具](GADGETS17.md)、[进化分组](paths20.md)、[人机交火](ai18.md)。

## 1.3 配装、掉落和时钟

- `Sim.slots(p)` 返回主、副、近战三格的副本。点击图标传入 `input.slot`，值为 `primary`、`secondary` 或 `melee`。空格传空字符串。`p.owned` 记录购买和临时持有的装备，`p.stock[id]` 按枪保存弹匣和备弹。`Sim.items(s)` 区分已购 `owned` 与已装备 `equipped`。`Sim.resupply(p,magazines,fill)` 只由已通过条件判断的交易或拾取流程调用。
- 领取火箭筒时，`p.previousPrimary` 保留将恢复的主枪。持有期间在商店换主枪会更新该字段。第五发出膛就清理临时库存、换回主枪或副枪，弹体仍独立飞行和结算。
- `Sim.rules` 为各档数量、金币和伤害参数。`Sim.roster(wave,level)` 确定该波配置，`Sim.gold(level,amount)` 逐笔四舍五入。`Sim.impactPower(weapon,zone,distance)` 处理枪弹分区与衰减。`Sim.lootTable` 的 odds 以万分之一为单位，`s.drops` 记录种类、位置与剩余秒数。
- 战斗弹道、暴击、掉落、AI 和强化抽卡拥有独立随机序列。`s.freeze` 是剩余时停秒数。敌人行动、侦察冷却与引信用 `s.aiTime` 和敌方计时器，时停中暂停。玩家行动与火箭按正常战斗时间推进。生存商店同时冻结两套时钟。

## 生存商店、进化、首领和专属遗物

规则脚本依次加载 `maps → growth → rogue → engineer → bounty → bosses → treasures → evolution → gadgets → market → sim`。生存开局创建 `s.growth`、`s.rogue`、`s.eng`、`s.bounty`、`s.bosses`、`s.treasures`、`s.evolution`、`s.gadgets`、`s.market`、`s.xp` 和 `s.xpOrbs`。其他模式跳过初始化。交易、换装与追踪均由 `Sim.buy` 统一检查阶段。切换页面不消费随机数。

| 商店调用 | 条件和效果 |
| --- | --- |
| `Market.items(s)` | 读取六件商品的编号、类别、图标、说明、价格、等级、售出和禁用状态。只读快照，重复调用不改变库存 |
| `Sim.buy(s,'refresh')` | 花费 `Growth.refreshCost(s)` 刷新未锁格。全锁时不扣费。初次 100，每次多 100，下一波重置。余额不足不改库存 |
| `Sim.buy(s,'triple')` | 商品在本批中才可学，天赋与弹头始终按 260、400、540 金币分级扣款。学后自动装备，最高三级。旧的 `learn:` 路径已关闭 |
| `Sim.buy(s,'lock:triple')` | 切换未售出商品的锁定状态。`Market.items(s)` 返回 `locked`，刷新及跨波维持原价和格位，购买后自动解锁 |
| `Sim.claim(s,id)` | 仅接受当次 `s.xp.choices` 中的编号，成功时返回 `true`。若剩余经验足够，立即生成下一组三张卡 |
| `Sim.buy(s,'equip:ice')` | 免费切换冰爪的装备状态，保留另一栏 |
| `Sim.buy(s,'track:rifle')` | 切换到步枪配方，优先在新货中补齐材料。上一批的商品只有手动锁定才会保留。传入 `track:off` 暂停、`track:auto` 恢复自动推荐。追踪不改现货、首领或持有状态 |
| `Sim.buy(s,'engineering')` | 仅在强化格出现且可购买时生效，等级记在 `s.growth.levels.engineering`，四系炮塔按等级结算 |
| `Sim.buy(s,'gunKit')` | 从特殊道具格买机枪系扳手，三件同阶自动合成一件高阶 |
| `Sim.buy(s,'gdPrism')` | 购买本批出现的唯一道具。事件在下一波按已持有商品登记，再次购买或从图鉴购买无效 |
| `Sim.buy(s,'lead:gunKit')` | 指定或取消一座机枪塔首发，只影响蓝图队列的第一座 |
| `Sim.deviceStats(s,id)` | 扳手返回三阶的输出、耐久、射程、间隔。其他装备预览购买后数值。取值与部署和开火共用公式 |
| `Sim.buy(s,'bounty:rush')` | 选择当前提供的闪电追缉。可在关店前免费改选 |
| `Sim.buy(s,'bounty:gear')` | 只有待领遗物中有发条齿轮时才能领取。等级、候选和展示金币取自 `Bounty.view(s)` |

- `Sim.xpValues` 按兵种定义经验。`s.xpOrbs` 的球在无遮挡且足够近时飞向玩家，抵达后才累计到 `s.xp.points`。`Market.draft` 只消费独立的 `s.xp.rng`，跳过锁定商品。在 `s.xp.choices` 非空时 `Sim.frozen(s)` 为真，`Sim.canBuy(s)` 仍为假。
- 清场时 `Market.open` 每波执行一次。通常抽两项强化、一项天赋、一项弹头、两件特殊道具。抽完的有限池使用补给或其他道具补足，扳手可以反复合成，确保六件互异。售出不补货。天赋最多同时装备三个，弹头不限。商店拒绝零价、负数及非安全整数报价。天赋和弹头以 260 加已学等级乘 140 报价，交易时重新核对等级。波内首批及每第三次刷新优先提供追踪缺项，切换追踪也会触发下一批优先。图鉴列出整个目录，不生成报价或购买入口。
- `market.js` 的内部函数 `stock`先预留锁住且未售出的格位，再从强化、天赋、弹头和特殊道具池中剔除上一批的全部编号，包括已售出的格。即使指定了追踪目标，刷新或换波也不会连续抽到它。单批上限六件。接近全满级时以四系扳手配合八种可重复补给填足空位。`Growth.backfill` 只在常规库存不足时补位，并把补给写回实际可交易的强化清单。
- 自动追踪先匹配已获遗物，其次匹配下一位首领。已有武器和已学材料优先。新购材料、基础武器或获得首领专属遗物时调用 `Evolution.sync(s)`。进化键为基础武器编号，武器槽和弹药库存不变。战斗中取得最后材料时，当前扳机及其他弹丸不会倒算进化伤害。详见[三阶段进化](PATHS17.md)。
- 正式开波重置射击连段、应用开波遗物、登记本波首领，启动工程队列、进化攻击和当前道具事件。倒计时不扣建造冷却。我方击败首领时立即通过 `Treasures.award` 结算专属遗物。清场后由 `Bounty.open` 支付悬赏、生成奖励选项或下一波委托。时停冻结敌方技能进度，玩家部署、悬赏时钟、进化追击和焰芯引信继续。
- `Bosses.peek(s)` 只读下个首领 ID。`Bosses.spawn(s,a)` 在指定波次消费首领序列。`a.kind` 为 `boss`，按 `bossId`、`stage`、`charge` 和 `shot` 选择像素帧。跨半血后 `Bosses.phase` 清掉上个技能及护盾。地板与雷达共用 `s.bosses.marks` 的坐标、形状、尺寸和生效时间。炮塔拦截沿途先接触的目标。
- 全部生存敌人按 1.6 取整后数值乘三，首领为早期基数取整后乘九。`Bosses.guard(s,a)` 依照技能阶段返回 `null` 或带有 `spec`、`active`、`left` 的护盾状态。铁甲犀冲锋起步至多 0.60 秒、熔炉熊蓄力最后 0.55 秒、霜翼鸮二阶段横扫开始后 0.64 秒分别减伤 30%、25%、20%。`Bosses.mitigate` 在扣血处统一处理，正伤害至少为 1，清图炸弹豁免。
- `Treasures.begin(s)` 绑定当波首领，防止同波重复发放。普通枪每次开火的首个直接命中可触发 `Treasures.hit`、`Evolution.hit` 和 `Gadgets.hit`。单次射击只判定一次 `Rogue.shot`，强化枪通过 `Rogue.apply` 结算弹头。短炮聚合后只触发一次开火事件。派生伤害共用生命、击败与奖励入口，不递归触发射击天赋。清场或阵亡后清除延迟效果和场上装置。
- `RogueArt` 缓存分方向的炮塔画布。`TalentArt`、`GadgetArt` 和 `EvoArt` 与 `Art.icon` 对接，`evo:` 前缀选择进化图标。`View.draw` 将炮塔、地雷和浮游炮放进深度队列，光效按墙深度裁剪。进化弹道的 `form` 和 `lane` 只影响图案与轨迹，不参与伤害计算。商店与暂停摘要由 `Workshop` 生成。
- `render_game_to_text()` 返回 `market` 的报价、锁定及售出状态、追踪、刷新价格及本波新进化，`evolved`、`gadgets` 的持有编号，`rogue` 的等级、装备、触发和连击，`eng` 的设备及队列，`bounty` 的委托和进度，`boss` 的当前与下位首领及预警，`treasures` 的专属遗物与最新奖励。测试驱动只存在于浏览器测试进程，交付页面没有改钱或跳波入口。

## 阶段与交易

| 模式 | 正常顺序 |
| --- | --- |
| 生存 | `fight` 已入场与候场敌人均清空后进入 `buy`，战场冻结。界面先显示 `clear`，过渡后显示 `shop`。手动关店后进入 `countdown`，3 秒到时波次加一并进入 `fight`。阵亡进入 `end`。 |
| 爆破 | `buy` 持续 10 秒，双方受 `s.barriers` 限制。随后 `fight` 最多 180 秒。安放后另计 30 秒，单方满 12 分即 `end`，否则进入 4 秒 `between`。 |
| 生化 | `buy` 开始即抽取母体，10 秒可购买和全图走位。`fight` 开始揭晓身份，战斗最多 180 秒。非英雄的普通枪击杀感染体后 `reviveAt` 指向 4 秒后，有待复活角色时不判全灭。回合间 `between` 持续 4 秒。人类或感染方达到 12 分进入 `end`。 |

任何消费都先检查 `Sim.canBuy(s)`，再由 `Sim.buy(s,id)` 检验余额、库存、售出和等级上限。常规货架用 `Sim.items(s)`，生存六格用 `Market.items(s)`，刷新传入 `refresh`。只有生存商店会使 `Sim.frozen(s)` 为真。此时 `Sim.step` 不推进，`Sim.closeShop(s)` 仅第一次生效。另两种模式关闭面板仍维持原有购买时间。

## 设置、排行榜与诊断

桌面主输入为鼠标时，画面与坐标不旋转。小工具宿主和手机竖握时，从大厅到对局统一顺时针旋转 90°。普通浏览器用粗指针与悬停能力识别触屏，宽度超过 1024 像素的近方形触屏仍保留原方向。加载中使用 CSS 横屏，启动后由 `layout()` 根据逻辑宽高更新方向、排版和安全区。显示尺寸和控制输入共用同一标志。触屏布局以当前安全区内的归一化中心坐标和整数百分比保存。默认坐标使用边缘锚点。横竖屏切换时重新计算可触范围，计算避让时保留原始偏好。键位通过 `Keymap.assign` 处理冲突，通过 `Keymap.apply` 一次切换整份配置。取消不写入，保存同时应用触屏和键盘草稿。

三个缓存键分别为 `cat_strike.controls.v1`、`cat_strike.survival.v1` 和 `cat_strike.achievements.v1`。`Keymap.migrate` 读取旧 20 键、23 键或当前 20 键存档并按槽合并枪械快捷键，玩家自定义键优先。成就缓存写入 `progress` 和 `equipped`，异步读档期间的事件先排队。写入依次执行，重复完成不会改回自动佩戴。读取失败时使用会话数据，避免以空数据覆盖旧记录。只有版本与接口都符合条件时才启用相应平台能力。独立 HTML 注入 `catStrikeStorage` 适配浏览器本地存储。用户禁用存储时退回会话内存，原始开发页面保留平台缓存测试路径。

独立版仅使用个人榜。个人榜用 bomb、bio 分开记录两种对战成绩，公开榜用 versus 对应第 5 榜。平台适配器把简单、中等、困难、不可能映射到 1、2、3、4 号榜，使用总榜。读取并发合并，短期缓存 45 秒。昵称仅以文本显示。提交由自然结算触发，一局最多提交一次，结果未知时不自动重复写入。平台权限不足时仍可查看个人榜。

`window.render_game_to_text()` 导出当前画面、阶段、玩家、敌人及成就进度等 JSON 快照，供离线测试读取。快照不包含平台身份、键位缓存、排行榜或待揭晓的母体。特殊情景的构造逻辑只在测试进程内生效。
