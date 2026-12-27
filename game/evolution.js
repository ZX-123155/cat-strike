// 本局材料决定进化阶段。选路、配方查询和附伤都不消耗随机数。
(function () {
  'use strict';
  const colors = { queen:'#ffdb49', rhino:'#ff7855', bear:'#ff973a', wolf:'#be93ff', frog:'#9eef48', owl:'#86eeff' };
  const paths = {}, recipes = {}, power = [0,.25,.55,1], eps = 1e-8;
  function path(id,name,skill,round,relic,desc,detail,color) {
    const list = paths[id] || (paths[id]=[]);
    const row = Object.freeze({id,route:list.length,name,skill,round,relic,desc,
      detail:detail+'对首领+50%。',color:color||colors[relic]});
    if (!list.length) recipes[id]=row;
    list.push(row);
  }

  path('pistol','蜂后双刺','triple','bounce','queen','双刺分击或集火',
    '命中追加两枚45点蜂刺，分击4格内近敌。独敌或打中首领时集火。');
  path('pistol','雷牙连弧','pawPocket','scatter','wolf','电弧逐次跳跃',
    '命中追加72点，向3.5格内近敌连跳两次，各42点。不重复电击同一敌人。');
  path('pistol','沼心汲取','pawMint','capSip','frog','汲取敌人生命',
    '命中追加102点。附伤扣血时回复4点生命，回复间隔1秒。');

  path('sheriff','赤角裁决','pinpoint','shatter','rhino','破盾追斩残血',
    '命中拆盾，追加160点及已损生命的15%，合计至多710点。');
  path('sheriff','霜羽钉锤','pawWheel','ice','owl','钉住后落锤',
    '命中使目标减速60%持续1.4秒，0.3秒后追踪重击310点。');
  path('sheriff','蜂王通缉','pawDebt','capWarrant','queen','二次命中引爆悬赏',
    '首中追加145点并通缉2秒。再中该敌引爆540点，2.4格内旁敌各230点。');

  path('shorty','熔炉双吼','rescue','fuse','bear','整枪引燃扇面',
    '任一弹丸命中，向前5.5格、74°喷火330点，2.8格内翻倍。');
  path('shorty','赤角冲车','pawFan','pierce','rhino','直线冲锋拆盾',
    '任一弹丸命中，沿枪口向前冲击8.5格，宽2.4格，拆盾并造成575点。');
  path('shorty','霜翼回潮','pawBlast','capTide','owl','随身两轮冰潮',
    '整枪命中震击身边4.5格195点，减速50%持续1秒。0.4秒后随身再震315点。');

  path('frenzy','雷牙幻影','focus','scatter','wolf','连中两枪召雷',
    '0.8秒内连续两枪命中同一敌人，0.12和0.24秒后各追击140点。');
  path('frenzy','沼毒蚀骨','pawSpicy','acid','frog','每枪独立追毒',
    '命中追加42点，0.25秒和0.5秒后各追毒36点。多枪可叠加。');
  path('frenzy','熔火弹鼓','pawRapid','capEmber','bear','第三枪喷出火幕',
    '每开3枪向前5.5格、90°喷火360点，落空也计数。');

  path('smg','毒沼喷泉','skate','acid','frog','四次命中留下毒泉',
    '每中4枪留2.4格毒泉，立即喷发，间隔0.3秒，每次70点，共5次。最多两处。');
  path('smg','金蜂散阵','pawDodge','bounce','queen','蜂针追猎残敌',
    '命中追加54点，分射蜂针追击3.5格内血量最低的两名旁敌，各64点。');
  path('smg','铁蹄震地','pawSlide','capQuake','rhino','近身震地缓速',
    '每命中4枪震击身边4.5格350点，减速50%持续0.9秒。');

  path('knife','霜翎月刃','leap','ice','owl','挥出减速月刃',
    '挥刀扫出4.5格、110°月刃，每敌260点并减速50%持续1.2秒。');
  path('knife','熔环旋刃','pawSweep','fuse','bear','旋身横扫背后',
    '挥刀横扫身边3.3格，前半圈250点，身后半圈370点。');
  path('knife','雷牙飞刃','pawGuard','capBolt','wolf','回旋刃两次贯穿',
    '向前掷出8格、宽1.2格飞刃155点，0.28秒后沿原线返回175点。');

  path('rifle','破阵战矛','refit','pierce','rhino','战矛贯穿整列',
    '命中追加80点，沿弹道继续贯穿9格，对宽1.1格内后排造成130点。','#ff9566');
  path('rifle','雷狼双轨','pawBeat','scatter','wolf','弹道分叉扫后排',
    '命中追加91点，向左右各偏15°分叉贯穿8格，宽1.2格，后排各146点。');
  path('rifle','毒棘丛生','pawRail','capBriar','frog','交叉引爆毒棘',
    '命中追加68点并种棘3秒。打中另一敌人时引爆上处毒棘，半径2.5格，162点。');

  path('mg','蜂巢机群','hunt','bell','queen','六枪放飞猎蜂',
    '每开6枪放飞3只猎蜂，间隔0.12秒，各追击10格内血量最高的敌人180点。','#fff282');
  path('mg','沼泽绞盘','pawWall','fish','frog','毒蔓缠住近敌',
    '每开5枪缠住9格内最近的4敌，各190点并减速45%持续0.9秒。');
  path('mg','雷网风暴','pawBelt','capNet','wolf','两处弹孔拉网',
    '命中追加86点。1秒内相邻两次命中点间拉电网，宽1.4格，旁敌各135点。');

  path('hmg','熔心重炮','tail','recycle','bear','连中升温引发熔爆',
    '0.3秒内连中每枪叠15点至120点。每8连中再熔爆2.6格350点。','#ff6535');
  path('hmg','寒潮阵列','pawBrace','mend','owl','横切冰墙封路',
    '命中处横扫左右各4格，宽1.4格，各99点并减速45%持续0.6秒。');
  path('hmg','王巢卫星','pawAnchor','capHive','queen','卫蜂环绕护身',
    '每中5枪放卫蜂，立即扫身边3.6格，间隔0.2秒，每次125点，共4次。');

  path('sniper','极光天镜','scope','cleanse','owl','定点十字冰爆',
    '命中处0.35秒后十字冰爆，四臂各4.5格、宽1.2格，600点。中心1格翻倍。','#67dcff');
  path('sniper','天坠熔星','ambush','fuse','bear','落星轰炸整片',
    '命中追加310点，0.45秒后熔星砸向原处，半径3.6格，880点。');
  path('sniper','铁角贯日','pawLens','capHorn','rhino','远射蓄能击穿',
    '命中拆盾追加740点，每整格再加48点至12格。贯穿后方10格、宽1.4格710点。');

  path('rocket','赤钢裂星','pawFresh','shatter','rhino','裂片追击拆盾',
    '爆心6.5格内最近的6名敌人各受780点裂片伤害并拆盾。');
  path('rocket','霜翼封界','pawFuse','ice','owl','冰封爆炸区',
    '爆心5.2格内520点，冰封1.4秒。首领仅减速35%持续2秒。');
  path('rocket','毒沼云爆','pawFinish','acid','frog','毒雾向外扩散',
    '爆心毒雾从2.8格扩至5.2格，立即喷发，间隔0.45秒，每次225点，共5次。');
  // 每把常规枪的分支由战术、枪型加成和材料组成。图标和持枪图读取同一份编号。
  // 明确列出材料编号，不依赖天赋表的加载顺序，也不会随新卡插入而改变存量路线。
  const tactics=[
    ['索敌','分弹寻找旁敌',
      'pawCourier pawJuggle pawSwitch hunt pawDrop pawTrio pawLoop pawMedic',
      'capHunter capDuel capViper capHive capFlank scatter bounce capMagnet capFlip capSwitch',[
      ['双燕','分击最近两敌',88,62,'4格内最近2名旁敌各受#点'],
      ['飞鸢','远射后排两敌',89,54,'6格内最远2名旁敌各受#点'],
      ['猎隼','补刀残血旁敌',95,103,'5格内血量最低的旁敌再受#点'],
      ['追鲸','锁定高血量旁敌',97,93,'5格内血量最高的旁敌再受#点'],
      ['飞梭','三跳连锁',80,47,'再跳3次，每次选3格内未中招的最近敌人，造成#点']]],
    ['贯穿','扫射直线或交叉火力',
      'pawBearing pawDodge pawChamber pawBreach pawLadder scope pawTag pawPeek',
      'capRange capSplit capHorn capMirror capRuin capFan capCross capHull capPin pierce',[
      ['长矛','破阵穿后排',91,119,'向后贯穿10格，宽1格，旁敌各受#点'],
      ['横锯','横切两侧',99,83,'向左右各扫5格，宽1.5格，旁敌各受#点'],
      ['双叉','分叉扫后排',89,108,'向后左右各偏25°贯穿7格，宽1.4格，旁敌各受#点'],
      ['四棱','斜向交叉扫射',88,86,'斜向四臂各扫4格，宽1.2格，旁敌各受#点'],
      ['倒钩','沿来路宽幅回扫',103,90,'沿来路扫回枪口，宽2.8格，旁敌各受#点']]],
    ['爆破','弹着点周围炸开',
      'pawRamp pawSpicy pawElement pawLast pawPeak pawCrowd pawDive pawFuse',
      'capSpark capEmber capAfter fuse capTwin capSkull capQuake capStorm capScald capMist',[
      ['绣球','弹着四周爆破',91,75,'2.4格内的旁敌各受#点'],
      ['日冕','外环高爆',112,82,'1.5至3.5格环带内旁敌各受#点'],
      ['破浪','身后扇面爆破',98,102,'向后5格80°扇区内旁敌各受#点'],
      ['并蒂','双翼同时炸开',96,83,'左右各1.8格处爆炸，半径2格，旁敌各受#点一次'],
      ['逆潮','向来路反喷',95,118,'朝枪口方向4格100°扇区内旁敌各受#点']]],
    ['追击','延迟锁定移动目标',
      'pawReply focus pawLoot pawLift pawRage pawFinish pawSteady pawJam',
      'capBolt capEcho capWatch capTide acid capRime capBriar capGlue capWarrant capAnchor',[
      ['落槌','延迟重击',39,85,'0.35秒后追击目标#点'],
      ['双拍','两次追击',50,36,'0.15和0.3秒后各追击目标#点'],
      ['蝉鸣','减速连击',42,22,'减速35%共1秒，每0.2秒再追击#点，共3次'],
      ['逐星','追踪爆炸',44,61,'0.4秒后目标身边2格爆炸，各受#点，死亡则在倒地点炸'],
      ['分蜂','追踪再分弹',96,60,'0.3秒后从存活目标处追击4格内最近3名旁敌各#点']]],
    ['布阵','延时覆盖命中位置',
      'pawPatrol pawFort pawEscort pawWall pawAnchor pawClock pawSet pawSiege',
      'capNet capFuse capThorns capBase capPulse capPatch capOrbiter capSilk capBeacon capMine',[
      ['地雷','定点延时引爆',48,72,'0.45秒后原地爆炸，半径3格，各受#点'],
      ['涟漪','三次扩张脉冲',41,24,'原处每0.2秒震击#点，半径依次为1、2、3格'],
      ['焰井','四轮定点热浪',39,21,'原处1.6格内每0.25秒受#点，共4次'],
      ['收网','两轮减速收网',50,32,'0.2和0.5秒后原处半径3、1.5格内各受#点，减速40%共1秒'],
      ['风车','纵横依次扫射',43,37,'原处0.2秒横扫、0.4秒纵扫，每臂4格，宽1.4格，各受#点']]],
    ['护卫','护身或拦截近敌',
      'rescue reprisal pawIron pawUnderdog pawRetreat pawPure pawSweep pawBuff',
      'mend cleanse capRear capSweep capWard capShell capHeart capTonic capSeal capTrade',[
      ['圆盾','贴身环击',76,48,'自己身边3.5格内敌人再受#点'],
      ['尾针','扫清背后',109,122,'自己背后5格半圆内敌人再受#点'],
      ['前锋','正面压制',65,62,'自己前方5格90°扇面内再受#点'],
      ['浪花','随身移动震荡',67,66,'0.3秒后随身震荡4格，再造成#点'],
      ['岗哨','攻击贴身旁敌',98,83,'再射击自己5格内最近的旁敌#点，并减速45%共1秒']]],
    ['特勤','破盾、迟滞和补给',
      'pawIll pawCool pawGlass pawBackup pawSprint pawAlone pawDash pawLuck',
      'capAntidote shatter capSap capShock capMute capPanic capStop fish ice capSip',[
      ['破甲','先破盾再追打',104,59,'先清盾，原有护盾再加#点'],
      ['冰钉','钉住目标',97,0,'目标减速65%共1.1秒'],
      ['静电','打断非首领',102,0,'打断非首领0.45秒，每敌冷却2秒'],
      ['甘泉','附伤回血',91,0,'附伤扣血时回复5生命，冷却1秒'],
      ['磐石','附伤回甲',85,0,'附伤扣血时回复4甲，上限50，冷却1.2秒']]],
    ['连击','累积命中解锁追招',
      'pawDry pawCrown pawShuffle pawFresh pawTwin pawHalf pawSpare triple',
      'capCache capFill capFeeder capRun capClock capKill capCombo capSupply capTempo recycle',[
      ['双印','同敌两击重创',75,85,'同敌每中2枪再受#点，逐敌计数'],
      ['火种','转火引爆上个点',97,95,'换敌命中引爆上个命中点，半径2.5格，各受#点'],
      ['三叠','第三击震荡',80,92,'每中3枪在目标周围震荡2.8格，各受#点'],
      ['脉冲','第四击贯穿',86,129,'每中4枪沿枪口向前贯穿10格，宽2.4格，各受#点'],
      ['滚雷','转火扯出电弧',103,125,'换敌命中时两次命中点间放电，宽2格，其他敌人各受#点']]],
    ['狩猎','看准距离与弱点',
      'pinpoint pawOpening pawKing pawFlank pawPristine ambush pawHorizon pawFeet',
      'capChest capFrozen capBloom capTap capDispel capFoot capPreserve capSight bell capBeaconShot',[
      ['重拳','贴身暴击',87,58,'距离不超过2.5格再加#点'],
      ['长弓','远射钉脚',90,49,'距离至少6格再加#点，且减速50%共1秒'],
      ['银冠','爆头溅射',104,118,'爆头时3格内旁敌各受#点'],
      ['独狼','落单目标增伤',92,45,'目标周围4格无可见旁敌再加#点'],
      ['绝响','收割残敌',101,57,'附伤前生命不超过40%再加#点']]],
    ['变招','移动与换招换来回报',
      'pawStride skate pawBrake leap refit tail pawRelay pawLand',
      'capPack capCool capWire capBravery capGlide capHome capShift capHaze capReturn capRoulette',[
      ['疾风','移动散射',97,70,'跑动时再射击4格内最近2名旁敌各#点'],
      ['飞跃','跳射震地',98,88,'空中命中在目标处震荡3格，各受#点'],
      ['定海','站定加力',88,36,'地面站定时再加#点，并减速35%共0.7秒'],
      ['归零','末发清场',99,169,'弹匣末发在目标处震荡4格，各受#点'],
      ['日月','切换瞄准增伤',94,52,'本枪相较上次命中切换开镜状态，再加#点']]]
  ];
  // 配方含原有编号，和同种武器无关的专属天赋不作为新路线的门槛。
  const frames=[
    ['pistol',82,30,'每敌首次命中','蜜桃 赤糖 暖阳 紫电 薄荷 霜铃'],
    ['sheriff',266,35,'爆头','金章 红莲 熔金 裂空 青铜 极昼'],
    ['shorty',430,30,'3格内','蜂窝 赤焰 火山 狂雷 沼王 雪崩'],
    ['frenzy',95,50,'每中3枪','金闪 朱雀 烈焰 幻影 毒牙 冷锋'],
    ['smg',76,23,'跑动','花蜜 赤霞 流火 霓虹 青柠 细雪'],
    ['rifle',88,25,'4至10格','蜂王 红隼 燎原 星轨 碧影 寒星'],
    ['mg',85,30,'换敌命中','金沙 赤鳞 焰潮 雷云 棘林 冰原'],
    ['hmg',98,22,'地面站定','黄铜 玄铁 熔岩 暴雷 钢藤 冻土'],
    ['sniper',917,30,'至少8格','日轮 赤霄 星火 天狼 密林 极光']
  ];
  const relics=['queen','rhino','bear','wolf','frog','owl'];
  function extend() {
    frames.forEach(([id,power,bonus,condition,prefixes],gun)=>{
      const prefix=prefixes.split(' ');
      tactics.forEach(([, ,talents,rounds,moves],form)=>{
        const skills=talents.split(' '),caps=rounds.split(' ');
        moves.forEach(([suffix,desc,main,extra,text],model)=>{
          const list=paths[id],route=list.length;
          const base=Math.round(power*main/100),side=Math.round(power*extra/100);
          const element=(50*gun+form*5+model)%6, relic=relics[element];
          const name=prefix[element]+suffix,skill=skills[(gun+model)%8],round=caps[(gun*2+model)%10];
          const trait=condition+'+'+bonus+'%';
          const detail='命中+'+base+'。'+text.replace('#',side)+'。'+trait+'，对首领+50%。';
          list.push(Object.freeze({id,route,name,skill,round,relic,desc,detail,trait,
            form,model,base,side,bonus,color:colors[relic]}));
        });
      });
    });
  }
  extend();
  const families=Object.freeze(tactics.map(([name,desc])=>Object.freeze({name,desc})));
  const ids = Object.keys(paths);
  for (const id of ids) Object.freeze(paths[id]);
  Object.freeze(paths);
  Object.freeze(recipes);

  function init(s) {
    if (s.mode !== 'survival' || s.evolution) return;
    s.evolution = { owned:{}, selected:{}, stages:{}, unlocked:{}, run:null };
    if (s.phase === 'fight') begin(s);
  }
  function begin(s) {
    const e = s.evolution;
    if (s.mode !== 'survival' || !e || e.run && e.run.wave === s.wave) return;
    e.run = { wave:s.wave, blocked:{}, hit:null, fired:null, focus:null, lastHeat:-1,
      heat:0, gas:0, bees:0, fireDrum:0, stomp:0, vine:0, swarm:0, sip:0, marks:new Map(),
      thorn:null, net:null, pending:[], pools:[], waves:[], patterns:{} };
  }
  function end(s) {
    if (s.evolution) s.evolution.run = null;
  }
  const validIndex = (id,i) => Number.isInteger(i)&&i>=0&&i<paths[id].length;
  function route(s,id) {
    if (!ids.includes(id) || !s.evolution) return 0;
    const i=s.evolution.selected[id];
    return validIndex(id,i) ? i : 0;
  }
  function recipe(s,id) {
    return ids.includes(id) ? paths[id][route(s,id)] : null;
  }
  // 预览也以本局所持材料为准，不修改选择、商店或终阶通知。
  function stage(s,id,index=route(s,id)) {
    if (s.mode!=='survival' || !s.evolution || !ids.includes(id) || !validIndex(id,index) ||
        !s.player.owned.includes(id) || !s.rogue) return 0;
    const row=paths[id][index], lv=s.rogue.levels;
    const count=Number(lv[row.skill]>0)+Number(lv[row.round]>0);
    return count===2 && s.treasures && s.treasures.levels[row.relic]>0 ? 3 : count;
  }
  function has(s,id) {
    return !!(s.mode==='survival' && s.evolution && ids.includes(id) && s.evolution.owned[id]);
  }
  function update(s,id) {
    const e=s.evolution, now=stage(s,id), old=e.stages[id]||0;
    if (old===now) return now;
    // 首领死亡可能发生在实弹结算途中。当枪保留原有小进化，不补发刚解锁的终阶。
    const shot=s.player.lastShot, r=e.run;
    if (r && shot && shot.weapon===id && (!r.blocked[id] || r.blocked[id].shot!==shot))
      r.blocked[id]={shot,level:old};
    e.stages[id]=now;
    if (now===3) e.owned[id]=true;
    else delete e.owned[id];
    return now;
  }
  function choose(s,id,index) {
    if (s.mode!=='survival' || s.phase!=='buy' || !s.evolution || !s.player ||
        s.player.dead || !(s.player.hp>0) || !ids.includes(id) ||
        !validIndex(id,index) || route(s,id)===index) return false;
    s.evolution.selected[id]=index;
    update(s,id);
    return true;
  }
  function sync(s) {
    const added=[], e=s.evolution, p=s.player;
    if (s.mode!=='survival' || !e || !s.rogue || !s.treasures || !p || p.dead || !(p.hp>0) ||
        (s.phase!=='buy' && s.phase!=='fight')) return added;
    for (const id of ids) {
      if (update(s,id)!==3) continue;
      // 通知按路线去重。切回已完成的路线只恢复能力。
      // 每枪可能有 53 条路线。位移运算只保留 32 位，不能记录高编号。
      const index=route(s,id),done=e.unlocked[id]||(e.unlocked[id]=[]);
      if (done[index]) continue;
      done[index]=true;
      added.push(id);
    }
    return added;
  }
  function active(s) {
    const r=s.evolution && s.evolution.run;
    return s.mode==='survival' && r && !r.applying && r.wave===s.wave && s.phase==='fight' &&
      !s.countdown && !s.player.dead && s.player.hp>0 ? r : null;
  }
  function strength(s,r) {
    const p=s.player, shot=p.lastShot, id=p.weapon;
    if (!shot || shot.weapon!==id || id==='rocket' || !ids.includes(id)) return 0;
    const block=r.blocked[id];
    return power[block && block.shot===shot ? block.level : s.evolution.stages[id] || 0];
  }
  const hostile = (s,a) => a && a.team !== s.player.team && !a.dead && a.hp>0;
  const point = (a,angle,d) => ({ x:a.x+Math.cos(angle)*d, y:a.y+Math.sin(angle)*d });
  const pos = a => ({x:a.x, y:a.y});
  function visible(s,api,from,a) {
    return hostile(s,a) && api.visible(s.map,s.player,a) && (from===s.player || api.visible(s.map,from,a));
  }
  function damage(s,api,a,n,k) {
    if (!hostile(s,a)) return;
    // 只走次生伤害。即使扣血回调内有其他效果，也不能再次进入进化的命中和扳机入口。
    const r=s.evolution.run;
    r.applying=true;
    try { api.hit(s,a,Math.round(n*k*(a.kind==='boss' ? 1.5 : 1))); }
    finally { r.applying=false; }
  }
  function strip(a,k) {
    if (a.shield>0) a.shield=Math.floor(a.shield*(1-k)+eps);
  }
  function ring(s,a,type,radius,life) {
    s.effects.push({kind:'eng', type, x:a.x, y:a.y, z:a.kind==='drone'?.7:.34, radius, life, duration:life});
  }
  // 限制光迹长度。伤害仍对每个实际受击位置单独判断遮挡。
  function endpoint(s,api,from,angle,range) {
    let d=range;
    while (d>.1 && !api.visible(s.map,from,point(from,angle,d))) d-=.25;
    return d>.1 ? point(from,angle,d) : null;
  }
  function ray(s,api,from,angle,range,form) {
    const end=endpoint(s,api,from,angle,range);
    if (end) api.arc(s,'pierce',from,end,form);
  }

  function stingers(s,api,a,k) {
    const near = nearby(s,api,a,4);
    const first = hostile(s,a) ? a : near.shift();
    if (!first) return;
    const second = first.kind==='boss' ? first : near[0] || first;
    api.arc(s,'bounce',s.player,first,'pistol',-1);
    api.arc(s,'bounce',s.player,second,'pistol',1);
    if (first===second) {
      ring(s,first,'shatter',.4,.22);
      damage(s,api,first,90,k);
    } else {
      damage(s,api,first,45,k);
      damage(s,api,second,45,k);
    }
  }
  function verdict(s,api,a,k) {
    if (!hostile(s,a)) return;
    strip(a,k);
    api.arc(s,'thorns',s.player,a,'sheriff');
    ring(s,a,'shatter',.5,.28);
    damage(s,api,a,160+Math.min(550,Math.max(0,a.maxHp-a.hp)*.15),k);
  }
  function flame(s,api,k,drum=false) {
    const p=s.player;
    // 只生成三束视觉火舌，伤害按每个敌人与扇面的交集结算一次。
    for (const offset of [-.48,0,.48]) {
      const a=p.a+offset, end=endpoint(s,api,p,a,5.5);
      if (!end) continue;
      s.effects.push({kind:'eng', type:'flame', a, x:p.x, y:p.y, tx:end.x, ty:end.y, tz:.35,
        life:.24, duration:.24});
    }
    for (const b of s.actors) {
      const d=api.dist(p,b);
      if (d<=5.5+eps && Math.cos(api.angle(p,b)-p.a)>=Math.cos((drum ? 45 : 37)*Math.PI/180)-eps && visible(s,api,p,b))
        damage(s,api,b,drum ? 360 : d<=2.8+eps ? 660 : 330,k);
    }
  }
  function lightning(s,r,api,a,k) {
    const f=r.focus;
    if (!f || f.actor!==a || s.time-f.time>.8+eps) {
      r.focus={actor:a,time:s.time};
      return;
    }
    r.focus=null;
    if (!hostile(s,a)) return;
    api.sound('chain');
    for (const delay of [.12,.24]) r.pending.push({type:'bolt', delay, from:pos(s.player), actor:a,k});
  }
  function spray(s,api,pool) {
    ring(s,pool,'gas',2.4,.3);
    area(s,api,pool,2.4,70,pool.k);
    pool.left--;
    pool.delay+=.3;
  }
  function fountain(s,r,api,a,k) {
    if (++r.gas<4) return;
    r.gas=0;
    if (r.pools.length===2) r.pools.shift();
    const pool={x:a.x,y:a.y,left:5,delay:0,k};
    r.pools.push(pool);
    spray(s,api,pool);
  }
  function crescent(s,api,w,d) {
    const before=w.radius;
    w.radius=Math.min(4.5,w.radius+d);
    // 以挥刀瞬间的位置和方向为准。新进入已经扫过的区域也不会补伤。
    for (const b of s.actors) {
      const gap=api.dist(w,b);
      if (gap<before-eps || gap>w.radius+eps || w.struck.has(b) ||
          Math.cos(api.angle(w,b)-w.a)<Math.cos(55*Math.PI/180)-eps || !visible(s,api,w,b)) continue;
      w.struck.add(b);
      api.slow(b,.5,1.2*w.k);
      damage(s,api,b,260,w.k);
    }
    if (w.radius+eps<w.drawAt) return;
    w.drawAt+=1;
    let prev=null;
    for (let i=-3;i<=3;i++) {
      const edge=point(w,w.a+i*55*Math.PI/540,w.radius);
      if (!api.visible(s.map,w,edge)) { prev=null; continue; }
      if (prev && api.visible(s.map,prev,edge)) api.arc(s,'pierce',prev,edge,'knife');
      prev=edge;
    }
  }
  function spear(s,api,a,k) {
    const p=s.player, angle=api.angle(p,a), inside=stripLine(a,angle,9,1.1);
    api.arc(s,'pierce',p,a,'rifle');
    ray(s,api,a,angle,9,'rifle');
    damage(s,api,a,80,k);
    for (const b of s.actors) {
      if (inside(b) && visible(s,api,a,b)) damage(s,api,b,130,k);
    }
  }
  function hunt(s,api,lane,k) {
    const p=s.player;
    let target=null;
    for (const b of s.actors) {
      if (api.dist(p,b)>10+eps || !visible(s,api,p,b)) continue;
      if (!target || b.hp>target.hp || b.hp===target.hp && b.id<target.id) target=b;
    }
    if (!target) return;
    api.arc(s,'bounce',p,target,'mg',lane);
    damage(s,api,target,180,k);
  }
  function furnace(s,r,api,a,k) {
    r.heat=s.time-r.lastHeat<=.3+eps ? r.heat+1 : 1;
    r.lastHeat=s.time;
    damage(s,api,a,15*Math.min(r.heat,8),k);
    if (r.heat%8) {
      ring(s,a,'break',.14+.04*Math.min(8,r.heat),.12);
      return;
    }
    api.boom(s,a,2.6);
    api.sound('detonation');
    area(s,api,a,2.6,350,k);
  }
  function iceCross(s,api,q) {
    const dx=Math.cos(q.a), dy=Math.sin(q.a);
    for (let i=0;i<4;i++) ray(s,api,q,q.a+i*Math.PI/2,4.5,'sniper');
    ring(s,q,'pulse',1,.35);
    for (const b of s.actors) {
      const x=b.x-q.x, y=b.y-q.y, u=Math.abs(x*dx+y*dy), v=Math.abs(y*dx-x*dy);
      const center=api.dist(q,b)<=1+eps;
      if ((center || Math.max(u,v)<=4.5+eps && Math.min(u,v)<=.6+eps) && visible(s,api,q,b))
        damage(s,api,b,center ? 1200 : 600,q.k);
    }
  }

  // 同一条线或同一片范围命中同一敌人一次。边缘宽度按中心到中线的距离判断。
  function stripLine(from,angle,reach,width) {
    const dx=Math.cos(angle), dy=Math.sin(angle);
    return b=>{
      const x=b.x-from.x, y=b.y-from.y, ahead=x*dx+y*dy;
      return ahead>0 && ahead<=reach+eps && Math.abs(y*dx-x*dy)<=width/2+eps;
    };
  }
  function area(s,api,from,radius,n,k,slow=0,seconds=0,skip=null) {
    for (const b of s.actors) {
      if (b===skip || api.dist(from,b)>radius+eps || !visible(s,api,from,b)) continue;
      if (slow) api.slow(b,slow,seconds*k);
      damage(s,api,b,n,k);
    }
  }
  function nearby(s,api,from,radius,weak=false) {
    const list=s.actors.filter(b=>b!==from && api.dist(from,b)<=radius+eps && visible(s,api,from,b));
    return list.sort((b,c)=>(weak ? b.hp-c.hp : api.dist(from,b)-api.dist(from,c)) || b.id-c.id);
  }
  function circuit(s,api,a,k) {
    const seen=new Set([a]);
    api.arc(s,'chain',s.player,a,'pistol');
    damage(s,api,a,72,k);
    for (let i=0;i<2;i++) {
      const next=nearby(s,api,a,3.5).find(b=>!seen.has(b));
      if (!next) break;
      api.arc(s,'chain',a,next,'pistol');
      damage(s,api,next,42,k);
      seen.add(next);
      a=next;
    }
  }
  function sip(s,r,api,a,k) {
    if (!hostile(s,a)) return;
    const p=s.player, before=a.hp;
    api.arc(s,'mend',a,p,'pistol');
    damage(s,api,a,102,k);
    if (before>a.hp && p.hp<p.maxHp && s.time+eps>=r.sip) {
      api.heal(p,4*k);
      r.sip=s.time+1;
    }
  }
  function hammer(s,r,api,a,k) {
    if (!hostile(s,a)) return;
    ring(s,a,'pulse',.6,.3);
    api.slow(a,.6,1.4*k);
    r.pending.push({type:'hammer',delay:.3,from:pos(s.player),actor:a,k});
  }
  function warrant(s,r,api,a,k) {
    const until=r.marks.get(a);
    if (!(until>=s.time-eps)) {
      if (!hostile(s,a)) return;
      r.marks.set(a,s.time+2);
      ring(s,a,'battery',.66,.32);
      damage(s,api,a,145,k);
      return;
    }
    r.marks.delete(a);
    api.boom(s,a,2.4);
    damage(s,api,a,540,k);
    area(s,api,a,2.4,230,k,0,0,a);
  }
  function ram(s,api,k) {
    const p=s.player, inside=stripLine(p,p.a,8.5,2.4);
    ray(s,api,p,p.a,8.5,'shorty');
    for (const b of s.actors) {
      if (!inside(b) || !visible(s,api,p,b)) continue;
      strip(b,k);
      ring(s,b,'shatter',.44,.24);
      damage(s,api,b,575,k);
    }
  }
  function tide(s,r,api,k) {
    ring(s,s.player,'pulse',4.5,.4);
    area(s,api,s.player,4.5,195,k,.5,1);
    r.pending.push({type:'tide',delay:.4,k});
  }
  function venom(s,r,api,a,k) {
    if (!hostile(s,a)) return;
    ring(s,a,'gas',.42,.22);
    damage(s,api,a,42,k);
    if (!hostile(s,a)) return;
    for (const delay of [.25,.5]) r.pending.push({type:'venom',delay,from:pos(s.player),actor:a,k});
  }
  function swarm(s,api,a,k) {
    const targets=nearby(s,api,a,3.5,true).slice(0,2);
    api.arc(s,'bounce',s.player,a,'smg');
    damage(s,api,a,54,k);
    for (const b of targets) {
      api.arc(s,'bounce',a,b,'smg',b===targets[0] ? -1 : 1);
      damage(s,api,b,64,k);
    }
  }
  function spin(s,api,k) {
    const p=s.player;
    ring(s,p,'break',3.3,.24);
    for (const b of s.actors) {
      if (api.dist(p,b)>3.3+eps || !visible(s,api,p,b)) continue;
      api.arc(s,'thorns',p,b,'knife');
      damage(s,api,b,Math.cos(api.angle(p,b)-p.a)<-eps ? 370 : 250,k);
    }
  }
  function blade(s,api,from,k,back) {
    const inside=stripLine(from,from.a,8,1.2), end=endpoint(s,api,from,from.a,8);
    if (end) api.arc(s,'chain',back ? end : from,back ? from : end,'knife');
    for (const b of s.actors) {
      if (inside(b) && visible(s,api,from,b)) damage(s,api,b,back ? 175 : 155,k);
    }
  }
  function rails(s,api,a,k) {
    const angle=api.angle(s.player,a), split=Math.PI/12;
    const left=stripLine(a,angle-split,8,1.2), right=stripLine(a,angle+split,8,1.2);
    api.arc(s,'chain',s.player,a,'rifle');
    for (const offset of [-split,split]) ray(s,api,a,angle+offset,8,'rifle');
    damage(s,api,a,91,k);
    for (const b of s.actors) {
      if (b!==a && (left(b)||right(b)) && visible(s,api,a,b)) damage(s,api,b,146,k);
    }
  }
  function thorns(s,r,api,a,k) {
    const prev=r.thorn;
    r.thorn={x:a.x,y:a.y,actor:a,until:s.time+3,k};
    ring(s,a,'gas',.48,.24);
    damage(s,api,a,68,k);
    if (!prev || prev.actor===a || prev.until<s.time-eps) return;
    ring(s,prev,'gas',2.5,.28);
    area(s,api,prev,2.5,162,prev.k);
  }
  function vines(s,api,k) {
    for (const b of nearby(s,api,s.player,9).slice(0,4)) {
      api.arc(s,'mend',s.player,b,'mg');
      api.slow(b,.45,.9*k,'gas');
      damage(s,api,b,190,k);
    }
  }
  function net(s,r,api,a,k) {
    const prev=r.net;
    r.net={x:a.x,y:a.y,until:s.time+1};
    api.arc(s,'chain',s.player,a,'mg');
    damage(s,api,a,86,k);
    if (!prev || prev.until<s.time-eps || !api.visible(s.map,prev,a)) return;
    const length=api.dist(a,prev);
    if (length<eps) return;
    const inside=stripLine(a,api.angle(a,prev),length,1.4);
    api.arc(s,'chain',prev,a,'mg');
    for (const b of s.actors) {
      if (b!==a && inside(b) && visible(s,api,prev,b) && api.visible(s.map,a,b)) damage(s,api,b,135,k);
    }
  }
  function iceWall(s,api,a,k) {
    const angle=api.angle(s.player,a), dx=Math.cos(angle), dy=Math.sin(angle);
    for (const side of [-1,1]) ray(s,api,a,angle+side*Math.PI/2,4,'hmg');
    for (const b of s.actors) {
      const x=b.x-a.x, y=b.y-a.y;
      if (Math.abs(x*dx+y*dy)>.7+eps || Math.abs(y*dx-x*dy)>4+eps || !visible(s,api,a,b)) continue;
      api.slow(b,.45,.6*k);
      damage(s,api,b,99,k);
    }
  }
  function guard(s,api,k) {
    ring(s,s.player,'battery',3.6,.2);
    area(s,api,s.player,3.6,125,k);
  }
  function meteor(s,r,api,a,k) {
    ring(s,a,'battery',3.6,.45);
    damage(s,api,a,310,k);
    r.pending.push({type:'meteor',delay:.45,x:a.x,y:a.y,k});
  }
  function lance(s,api,a,k) {
    const p=s.player, angle=api.angle(p,a), inside=stripLine(a,angle,10,1.4);
    api.arc(s,'pierce',p,a,'sniper');
    ray(s,api,a,angle,10,'sniper');
    strip(a,k);
    damage(s,api,a,740+48*Math.min(12,Math.floor(api.dist(p,a)+eps)),k);
    for (const b of s.actors) {
      if (inside(b) && visible(s,api,a,b)) damage(s,api,b,710,k);
    }
  }
  // 火箭按原生爆炸的三维距离判断，仰射越过头顶不会在地面触发范围伤害。
  function blastTargets(s,api,q,radius) {
    const sim=window.Sim, list=[];
    for (const b of s.actors) {
      if (!hostile(s,b)) continue;
      const z=sim.heightOf(b)*.42+sim.elevation(b,s.aiTime);
      const d=Math.hypot(q.x-b.x,q.y-b.y,q.z-z);
      if (d<=radius+eps && visible(s,api,q,b)) list.push({b,d});
    }
    return list;
  }
  function cloud(s,api,q,k,radius) {
    ring(s,q,'gas',radius,.45);
    for (const {b} of blastTargets(s,api,q,radius)) damage(s,api,b,225,k);
  }
  function rocket(s,q,api) {
    const r=active(s);
    // 最后一发离膛时库存已移除。只认弹体快照，不读取当前手持枪或爆炸之后的材料。
    if (!r || !q || q.kind!=='rocket' || !q.report || q.report.weapon!=='rocket' ||
        q.evoDone || !validIndex('rocket',q.evoRoute) || !Number.isInteger(q.evoStage) ||
        !power[q.evoStage] || ![q.x,q.y,q.z].every(Number.isFinite)) return false;
    const k=power[q.evoStage];
    q.evoDone=true;
    if (q.evoRoute===0) {
      ring(s,q,'break',6.5,.34);
      const list=blastTargets(s,api,q,6.5).sort((a,b)=>a.d-b.d || a.b.id-b.b.id);
      for (const {b} of list.slice(0,6)) {
        api.arc(s,'scatter',q,b,'rocket');
        ring(s,b,'shatter',.5,.27);
        strip(b,k);
        damage(s,api,b,780,k);
      }
    } else if (q.evoRoute===1) {
      ring(s,q,'pulse',5.2,.45);
      for (const {b} of blastTargets(s,api,q,5.2)) {
        if (b.kind==='boss') api.slow(b,.7,2*k);
        else api.interrupt(b,1.4*k,'ice');
        damage(s,api,b,520,k);
      }
    } else {
      cloud(s,api,q,k,2.8);
      for (let i=1;i<5;i++) r.pending.push({type:'cloud',delay:i*.45,x:q.x,y:q.y,z:q.z,k,radius:2.8+i*.6});
    }
    return true;
  }
  // 远近和圆形效果按脚下地形计入高差。扇区和贯穿宽度投影到地面，再逐敌核实视线。
  function gap(s,api,a,b) {
    const d=api.dist(a,b),sim=window.Sim;
    return s.map.elev && sim && sim.foot ? Math.hypot(d,sim.foot(s.map,a)-sim.foot(s.map,b)) : d;
  }
  function reach(s,api,o,radius,ignore) {
    const list=[];
    for (const actor of s.actors) {
      if (actor===ignore || !hostile(s,actor)) continue;
      const d=gap(s,api,o,actor);
      if (d<=radius+eps && visible(s,api,o,actor)) list.push({actor,d});
    }
    return list;
  }
  const nearer=(a,b)=>a.d-b.d||a.actor.id-b.actor.id;
  const ranks=[nearer,(a,b)=>b.d-a.d||a.actor.id-b.actor.id,
    (a,b)=>a.actor.hp-b.actor.hp||nearer(a,b),(a,b)=>b.actor.hp-a.actor.hp||nearer(a,b)];
  function scatter(s,api,q,o,range,limit,mode=0,slow=false) {
    const list=reach(s,api,o,range,q.actor).sort(ranks[mode]).slice(0,limit);
    for (let i=0;i<list.length;i++) {
      const b=list[i].actor;
      api.arc(s,'bounce',o,b,q.id,i%2?1:-1);
      if (slow) api.slow(b,.45,q.k);
      damage(s,api,b,q.n,q.force);
    }
  }
  function seeker(s,api,q) {
    const v=q.v;
    if (v<4) {
      scatter(s,api,q,q.actor,[4,6,5,5][v],v<2?2:1,v);
      return;
    }
    let from=q.actor;
    const struck=new Set([from]);
    for (let i=0;i<3;i++) {
      const next=reach(s,api,from,3,from).sort(nearer).find(h=>!struck.has(h.actor));
      if (!next) break;
      const b=next.actor;
      api.arc(s,'chain',from,b,q.id);
      damage(s,api,b,q.n,q.force);
      struck.add(b);
      from=b;
    }
  }
  const rails20=[
    [[0],10,1], [[-90,90],5,1.5], [[-25,25],7,1.4],
    [[-135,-45,45,135],4,1.2], [[180],0,2.8]
  ];
  function sweep(s,api,q,o,arms,len,width,skip,includeOrigin=false) {
    const lines=arms.map(deg=>{
      const angle=q.angle+deg*Math.PI/180;
      ray(s,api,o,angle,len,q.id);
      return stripLine(o,angle,len,width);
    });
    // 多臂交叠处仅一次伤害。双向扫描还包含位于原点截线上的敌人。
    for (const b of s.actors) {
      if (b===skip || !hostile(s,b)) continue;
      const axis=includeOrigin && api.dist(o,b)<=width/2+eps;
      if ((axis || lines.some(check=>check(b))) && visible(s,api,o,b)) damage(s,api,b,q.n,q.force);
    }
  }
  function cutter(s,api,q) {
    const [dirs,len,width]=rails20[q.v];
    sweep(s,api,q,q.actor,dirs,len||api.dist(s.player,q.actor),width,q.actor,q.v===1||q.v===3);
  }
  function pulse(s,api,q,o,radius,skip,min=0,slow=0) {
    ring(s,o,slow?'pulse':'break',radius,.24);
    for (const {actor,d} of reach(s,api,o,radius,skip)) {
      if (d+eps<min) continue;
      if (slow) api.slow(actor,slow,q.k);
      damage(s,api,actor,q.n,q.force);
    }
  }
  function spreadArc(s,api,q,o,angle,span,len,skip) {
    const half=span*Math.PI/360;
    for (const offset of [-half,0,half]) ray(s,api,o,angle+offset,len,q.id);
    for (const {actor} of reach(s,api,o,len,skip)) {
      if (Math.cos(api.angle(o,actor)-angle)>=Math.cos(half)-eps) damage(s,api,actor,q.n,q.force);
    }
  }
  function breaker(s,api,q) {
    const a=q.actor;
    if (q.v===0) pulse(s,api,q,a,2.4,a);
    if (q.v===1) {
      ring(s,a,'battery',1.5,.23);
      pulse(s,api,q,a,3.5,a,1.5);
    }
    if (q.v===2) spreadArc(s,api,q,a,q.angle,80,5,a);
    if (q.v===3) {
      const lobes=[-1,1].map(i=>point(a,q.angle+i*Math.PI/2,1.8)).filter(o=>api.visible(s.map,a,o));
      for (const o of lobes) ring(s,o,'break',2,.28);
      for (const b of s.actors) {
        if (b===a || !hostile(s,b)) continue;
        if (lobes.some(o=>gap(s,api,o,b)<=2+eps&&api.visible(s.map,o,b)) && visible(s,api,a,b))
          damage(s,api,b,q.n,q.force);
      }
    }
    if (q.v===4) spreadArc(s,api,q,a,q.angle+Math.PI,100,4,a);
  }
  // 延迟项只携带当枪参数。重新选枪、同枪升阶均不能更改已发出的攻击。
  function after(s,q,delay,radius=0) {
    s.evolution.run.pending.push(Object.assign({},q,{delay,radius,delayMarker:delay}));
  }
  function lockOn(s,api,q) {
    const a=q.actor;
    if (!hostile(s,a) && q.v!==3) return;
    if (q.v===2) api.slow(a,.35,q.k);
    ring(s,a,q.v===2?'pulse':'battery',q.v===3?2:.52,.3);
    for (const t of [[.35],[.15,.3],[.2,.4,.6],[.4],[.3]][q.v]) after(s,q,t);
  }
  function deploy(s,api,q) {
    const rows=[[[.45,3]],[[.2,1],[.4,2],[.6,3]],[[.25,1.6],[.5,1.6],[.75,1.6],[1,1.6]],
      [[.2,3],[.5,1.5]],[[.2,4],[.4,4]]][q.v];
    ring(s,q,'battery',rows[0][1],rows[0][0]);
    for (const [t,radius] of rows) after(s,q,t,radius);
  }
  function sentry(s,api,q) {
    const p=s.player;
    if (q.v===0) pulse(s,api,q,p,3.5);
    if (q.v===1) spreadArc(s,api,q,p,p.a+Math.PI,180,5);
    if (q.v===2) spreadArc(s,api,q,p,p.a,90,5);
    if (q.v===3) {
      ring(s,p,'battery',.9,.3);
      after(s,q,.3,4);
    }
    if (q.v===4) scatter(s,api,q,p,5,1,0,true);
  }
  function release(s,api,q) {
    if (q.form===5) {
      pulse(s,api,q,s.player,q.radius);
      return;
    }
    if (q.form===4) {
      if (q.v===4) sweep(s,api,q,q,q.delayMarker===.2?[-90,90]:[0,180],4,1.4,null,true);
      else pulse(s,api,q,q,q.radius,null,0,q.v===3?.4:0);
      return;
    }
    const a=q.actor;
    if (!s.actors.includes(a) || !api.visible(s.map,s.player,a) || !api.visible(s.map,q.start,a)) return;
    if (q.v===3) {
      pulse(s,api,q,a,2);
    } else if (hostile(s,a)) {
      if (q.v===4) scatter(s,api,q,a,4,3);
      else {
        api.arc(s,'bounce',s.player,a,q.id,q.delayMarker<.3?-1:1);
        damage(s,api,a,q.n,q.force);
      }
    }
  }
  function aid(s,api,q,tracker) {
    const p=s.player,a=q.actor;
    if (q.v===1 && hostile(s,a)) {
      api.slow(a,.65,1.1*q.k);
      ring(s,a,'pulse',.62,.26);
    }
    if (q.v===2 && hostile(s,a) && a.kind!=='boss') {
      const ready=tracker.jammed.get(a)||0;
      if (ready<=s.time+eps) {
        api.interrupt(a,.45*q.k);
        tracker.jammed.set(a,s.time+2);
        ring(s,a,'battery',.62,.25);
      }
    }
    if (q.v<3 || !q.drained || s.time+eps<tracker.ready) return;
    if (q.v===3 && p.hp<p.maxHp) {
      api.heal(p,5*q.k);
      tracker.ready=s.time+1;
    } else if (q.v===4 && (p.armor||0)<50) {
      p.armor=Math.min(50,(p.armor||0)+Math.round(4*q.k));
      tracker.ready=s.time+1.2;
    } else return;
    api.arc(s,'mend',a,p,q.id);
  }
  function combo(s,api,q,tracker) {
    const a=q.actor,p=s.player,last=tracker.last;
    if (q.v===0) {
      if (tracker.struck.get(a)%2===0) {
        ring(s,a,'shatter',.6,.25);
        damage(s,api,a,q.n,q.force);
      } else ring(s,a,'battery',.36,.21);
    }
    if (q.v===1) {
      ring(s,a,'battery',.55,.24);
      if (last && a!==last.actor) pulse(s,api,q,last,2.5);
    }
    if (q.v===2 && tracker.count%3===0) pulse(s,api,q,a,2.8);
    if (q.v===3 && tracker.count%4===0) {
      const line=stripLine(p,p.a,10,2.4);
      ray(s,api,p,p.a,10,q.id);
      for (const b of s.actors)
        if (line(b) && visible(s,api,p,b)) damage(s,api,b,q.n,q.force);
    }
    if (q.v!==4 || !last || a===last.actor || !api.visible(s.map,a,last)) return;
    const length=api.dist(a,last);
    if (length<eps) return;
    const between=stripLine(a,api.angle(a,last),length,2);
    api.arc(s,'chain',last,a,q.id);
    for (const b of s.actors) {
      if (b!==a && b!==last.actor && between(b) && visible(s,api,a,b) && api.visible(s.map,last,b))
        damage(s,api,b,q.n,q.force);
    }
  }
  function hunter(s,api,q) {
    const a=q.actor;
    if (q.v===2 && s.player.lastShot.zone==='head') {
      pulse(s,api,q,a,3,a);
      return;
    }
    if (q.v===1 && q.dist>=6-eps && hostile(s,a)) api.slow(a,.5,q.k);
    if (q.v===0 && q.dist<=2.5+eps || q.v===1 && q.dist>=6-eps ||
        q.v===3 && !reach(s,api,a,4,a).length || q.v===4 && q.low) {
      ring(s,a,'shatter',.65,.21);
      damage(s,api,a,q.n,q.force);
    }
  }
  const planted=p=>!p.jump&&!(p.moving>.22);
  function stance(s,api,q,tracker) {
    const p=s.player,a=q.actor;
    if (q.v===0 && p.moving>.22) scatter(s,api,q,a,4,2);
    if (q.v===1 && p.jump>0) pulse(s,api,q,a,3);
    if (q.v===2 && planted(p) && hostile(s,a)) {
      api.slow(a,.35,.7*q.k);
      damage(s,api,a,q.n,q.force);
    }
    if (q.v===3 && p.lastShot.empty) pulse(s,api,q,a,4);
    if (q.v===4 && tracker.last && !!p.zoom!==tracker.last.zoom) {
      api.arc(s,'chain',p,a,q.id);
      damage(s,api,a,q.n,q.force);
    }
  }
  const attacks=[seeker,cutter,breaker,lockOn,deploy,sentry,aid,combo,hunter,stance];
  const tracers=['bounce','pierce','scatter','bounce','mend','thorns','chain','chain','pierce','scatter'];
  // 命中奖励只乘本枪的进化附伤，治疗、控制时间和削盾仍只读实际进化阶。
  function primed(p,a,dist,t) {
    switch (p.weapon) {
      case 'pistol':return t.struck.get(a)===1;
      case 'sheriff':return p.lastShot.zone==='head';
      case 'shorty':return dist<=3+eps;
      case 'frenzy':return t.count%3===0;
      case 'smg':return p.moving>.22;
      case 'rifle':return dist>=4-eps && dist<=10+eps;
      case 'mg':return t.last && t.last.actor!==a;
      case 'hmg':return planted(p);
      case 'sniper':return dist>=8-eps;
    }
  }
  function pattern(s,api,row,a,k) {
    const r=s.evolution.run,p=s.player,{id,form,model:v,base,side,bonus}=row;
    const t=r.patterns[id]||(r.patterns[id]={count:0,last:null,struck:new Map(),jammed:new Map(),ready:0});
    t.count++;
    t.struck.set(a,(t.struck.get(a)||0)+1);
    const dist=gap(s,api,p,a),charged=primed(p,a,dist,t);
    const force=k*(charged?1+bonus/100:1),before=a.hp;
    const q={type:'pattern',id,form,v,x:a.x,y:a.y,k,actor:a,n:side,force,dist,start:pos(p),
      angle:api.angle(p,a),low:a.hp<=.4*a.maxHp+eps};
    const pierce=form===6 && !v && a.shield>0;
    if (pierce) strip(a,k);
    api.arc(s,tracers[form],p,a,id,v%2?1:-1);
    if (charged) ring(s,a,'shatter',.39,.16);
    damage(s,api,a,base+(pierce?side:0),force);
    q.drained=a.hp<before;
    attacks[form](s,api,q,t);
    t.last={actor:a,x:a.x,y:a.y,zoom:!!p.zoom};
  }
  function every(r,field,count) {
    r[field]=(r[field]+1)%count;
    return !r[field];
  }
  // 只接收整枪首个直接命中。按开枪时的阶段保存每一份延迟伤害。
  function hit(s,a,n,api) {
    const r=active(s), p=s.player;
    if (!r || r.hit===p.lastShot || !(n>0) || !a || a.team===p.team) return;
    const k=strength(s,r), i=route(s,p.weapon);
    if (!k || (p.lastShot.id!=null && p.lastShot.id!==a.id) ||
        !s.actors.includes(a) || !api.visible(s.map,p,a)) return;
    r.hit=p.lastShot;
    if (i>=3) {
      pattern(s,api,paths[p.weapon][i],a,k);
      return;
    }
    switch (p.weapon) {
      case 'pistol':
        if (i===0) stingers(s,api,a,k);
        if (i===1) circuit(s,api,a,k);
        if (i===2) sip(s,r,api,a,k);
        break;
      case 'sheriff':
        if (i===0) verdict(s,api,a,k);
        if (i===1) hammer(s,r,api,a,k);
        if (i===2) warrant(s,r,api,a,k);
        break;
      case 'frenzy':
        if (i===0) lightning(s,r,api,a,k);
        if (i===1) venom(s,r,api,a,k);
        break;
      case 'smg':
        if (i===0) fountain(s,r,api,a,k);
        if (i===1) swarm(s,api,a,k);
        if (i===2 && every(r,'stomp',4)) {
          ring(s,p,'break',4.5,.28);
          area(s,api,p,4.5,350,k,.5,.9);
        }
        break;
      case 'rifle':
        if (i===0) spear(s,api,a,k);
        if (i===1) rails(s,api,a,k);
        if (i===2) thorns(s,r,api,a,k);
        break;
      case 'mg':
        if (i===2) net(s,r,api,a,k);
        break;
      case 'hmg':
        if (i===0) furnace(s,r,api,a,k);
        if (i===1) iceWall(s,api,a,k);
        if (i===2 && every(r,'swarm',5)) {
          guard(s,api,k);
          for (const delay of [.2,.4,.6]) r.pending.push({type:'guard',delay,k});
        }
        break;
      case 'sniper':
        if (i===0) {
          ring(s,a,'battery',1,.35);
          r.pending.push({type:'cross',delay:.35,x:a.x,y:a.y,a:api.angle(p,a),k});
        }
        if (i===1) meteor(s,r,api,a,k);
        if (i===2) lance(s,api,a,k);
        break;
    }
  }
  // 短炮要等全部弹丸结算。刀、弹鼓和无人蜂群允许挥空或打空。
  function fire(s,connected,api) {
    const r=active(s), p=s.player;
    if (!r || !p.lastShot || r.fired===p.lastShot) return;
    r.fired=p.lastShot;
    if (p.weapon!=='frenzy' || !connected || r.hit!==p.lastShot) r.focus=null;
    if (p.weapon!=='hmg' || !connected || r.hit!==p.lastShot) r.heat=0;
    const k=strength(s,r), i=route(s,p.weapon);
    if (!k) return;
    if (p.weapon==='shorty' && connected) {
      if (i===0) flame(s,api,k);
      if (i===1) ram(s,api,k);
      if (i===2) tide(s,r,api,k);
    }
    if (p.weapon==='knife') {
      if (i===0) {
        const wave={x:p.x,y:p.y,a:p.a,radius:0,drawAt:1.5,struck:new Set(),k};
        r.waves.push(wave);
        crescent(s,api,wave,1.5);
      }
      if (i===1) spin(s,api,k);
      if (i===2) {
        blade(s,api,p,k,false);
        r.pending.push({type:'blade',delay:.28,x:p.x,y:p.y,a:p.a,k});
      }
    }
    if (p.weapon==='frenzy' && i===2 && every(r,'fireDrum',3)) flame(s,api,k,true);
    if (p.weapon==='mg' && i===0 && every(r,'bees',6)) {
      hunt(s,api,-1,k);
      r.pending.push({type:'bee',delay:.12,lane:1,k},{type:'bee',delay:.24,lane:0,k});
    }
    if (p.weapon==='mg' && i===1 && every(r,'vine',5)) vines(s,api,k);
  }
  function resolve(s,api,q) {
    const k=q.k;
    switch (q.type) {
      case 'pattern': release(s,api,q); break;
      case 'cross': iceCross(s,api,q); break;
      case 'bee': hunt(s,api,q.lane,k); break;
      case 'blade': blade(s,api,q,k,true); break;
      case 'guard': guard(s,api,k); break;
      case 'cloud': cloud(s,api,q,k,q.radius); break;
      case 'tide':
        ring(s,s.player,'pulse',4.5,.25);
        area(s,api,s.player,4.5,315,k);
        break;
      case 'meteor':
        api.boom(s,q,3.6);
        area(s,api,q,3.6,880,k);
        break;
      case 'bolt':
      case 'hammer':
      case 'venom':
        if (!visible(s,api,q.from,q.actor) || !s.actors.includes(q.actor)) break;
        if (q.type==='bolt') api.arc(s,'chain',s.player,q.actor,'frenzy');
        if (q.type==='hammer') api.arc(s,'pierce',s.player,q.actor,'sheriff');
        if (q.type==='venom') ring(s,q.actor,'gas',.36,.2);
        damage(s,api,q.actor,q.type==='bolt' ? 140 : q.type==='hammer' ? 310 : 36,k);
        break;
    }
  }
  function tick(s,dt,api) {
    const r=active(s);
    if (!r || !(dt>0) || !Number.isFinite(dt)) return;
    for (let i=0;i<r.pending.length;) {
      const q=r.pending[i];
      if ((q.delay-=dt)>eps) { i++; continue; }
      r.pending.splice(i,1);
      resolve(s,api,q);
    }
    for (let i=r.pools.length-1;i>=0;i--) {
      const pool=r.pools[i];
      pool.delay-=dt;
      while (pool.left && pool.delay<=eps) spray(s,api,pool);
      if (!pool.left) r.pools.splice(i,1);
    }
    for (let i=r.waves.length-1;i>=0;i--) {
      const w=r.waves[i];
      crescent(s,api,w,dt*16);
      if (w.radius>=4.5-eps) r.waves.splice(i,1);
    }
  }
  window.Evolution={recipes,paths,families,init,begin,end,route,stage,recipe,choose,has,sync,hit,fire,rocket,tick};
}());
