// 生存天赋。市场负责抽取和扣费，每次扳机只判一次，弹头及其衍生伤害不再判定。
(function () {
  'use strict';
  const skill = {
    ambush: ['伏击', '停火 0.4 秒后的第一枪', [35,55,75]],
    triple: ['三连', '连续命中，每第三枪', [40,65,90]],
    hunt:   ['追猎', '1.2 秒内换目标命中', [30,45,60]],
    skate:  ['游击', '移动命中 · 间隔 0.9 秒', [24,38,52]],
    refit:  ['回膛', '换弹后前两枪', [38,60,85]],
    rescue: ['救急', '3 格内命中 · 间隔 1 秒', [36,56,76]],
    pinpoint:['鹰眼', '命中头部或机体', [23,37,50]],
    tail:   ['尾弹', '弹匣末 1/4 命中', [46,67,90]],
    focus:  ['追击', '同目标连续每两枪', [18,28,38]],
    reprisal:['回敬', '受伤后 1.6 秒内首中', [55,80,105]],
    scope:  ['远瞄', '开镜命中 6 格外', [32,48,66]],
    leap:   ['腾空', '每次跳起首次命中', [40,62,84]]
  };
  const round = {
    bounce: ['跳弹', '追击附近残敌', [45,65,85], '% 伤害'],
    ice:    ['冰爪', '打断蓄力 · 减速', [30,40,50], '%'],
    fish:   ['小鱼干', '击杀掉鱼 · 回血', [5,8,12], ' 点'],
    bell:   ['猫铃', '引导集火 · 易伤', [12,20,28], '%'],
    fuse:   ['焰芯', '延时爆炸 · 范围伤害', [22,36,50], ' 点'],
    recycle:['弹匣回收', '从备弹装入', [1,2,3], ' 发'],
    pierce: ['穿甲针', '击穿后排一人', [55,75,95], '% 伤害'],
    shatter:['碎盾', '拆盾 · 强敌附伤翻倍', [12,19,26], ' 点附伤'],
    acid:   ['酸蚀', '持续腐蚀 3 秒', [6,10,14], ' 伤害/秒'],
    cleanse:['净化', '减异常 · 无异常补甲', [1,1.5,2], ' 秒'],
    mend:   ['维修', '修塔 · 无残塔回血', [10,18,26], ' 点耐久'],
    scatter:['星屑', '散射至多 3 人', [7,11,16], ' 伤害/人']
  };
  const pools = {skill,round};
  const owns = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
  const group = id => owns(skill,id) ? 'skill' : owns(round,id) ? 'round' : '';
  function info(id, level) {
    const kind=group(id), row=kind && pools[kind][id];
    if(!row) return null;
    const value=row[2][Math.max(1,Math.min(3,level||1))-1];
    const detail=kind==='skill' ? '强化伤害 +'+value+'%' : value+row[3];
    return {id,kind,name:row[0],desc:row[1],level:level||1,value,detail};
  }
  const eps=1e-8;
  function init(s) {
    s.rogue={levels:{},equipped:{skill:'',round:''},procs:0};
  }
  function allowed(s,id) {
    return typeof id==='string' && s.rogue && s.mode==='survival' && s.phase==='buy' &&
      !s.player.dead && group(id);
  }
  // 市场在完成库存、价格与购买权限检查后调用。换装不会经过这个入口。
  function acquire(s,id) {
    const kind=allowed(s,id);
    if(!kind)return false;
    const r=s.rogue,level=r.levels[id]||0;
    if(level>=3)return false;
    r.levels[id]=level+1;
    r.equipped[kind]=id;
    return true;
  }
  function select(s,action,id) {
    if(typeof action==='string'&&action.startsWith('equip:')&&id===undefined){
      id=action.slice(6);action='equip';
    }
    if(action!=='equip')return '';
    const kind=allowed(s,id),r=s.rogue;
    if(!kind||!r.levels[id]||r.equipped[kind]===id)return '';
    r.equipped[kind]=id;
    return '已装备 '+pools[kind][id][0]+' Lv.'+r.levels[id];
  }
  function begin(s) {
    const r=s.rogue,p=s.player;
    r.streak=r.focus=0;
    r.lastHit=-10;
    r.target=-1;
    r.avengedAt=p.hurtAt;
    r.airShot=false;
    r.mendAt=r.cleanAt=r.ready=r.fishAt=r.flash=0;
    r.corroding=[];r.bombs=[];
    r.quiet=.4;
    r.start=s.time;
    r.homeX=p.x;r.homeY=p.y;
    r.air=false;r.running=false;
    r.still=s.time;r.landed=r.stopped=-10;
    r.prev={shot:null,target:-1,older:-1,at:-10,gap:Infinity};
  }
  function reloaded(s) {
    s.rogue.loaded=s.player.weapon;
    s.rogue.charges=2;
  }
  const cooldown={hunt:.65,skate:.9,rescue:1,pinpoint:.55,tail:.6,scope:.85};
  const tips={
    ambush:'首枪或前后两枪相隔至少 0.4 秒，落空也计开火',
    triple:'连续命中三枪触发一次，落空或间隔超过 2.5 秒重计',
    hunt:'1.2 秒内命中另一个敌人，冷却 0.65 秒',
    skate:'移动命中，冷却 0.9 秒',
    refit:'换弹完成后该枪前两发，落空也消耗次数',
    rescue:'命中 3 格内敌人，冷却 1 秒',
    pinpoint:'命中头部或无人机机体，冷却 0.55 秒',
    tail:'开火前弹匣剩末 1/4，向上取整，冷却 0.6 秒',
    focus:'1.2 秒内连续命中同一敌人，每两枪触发',
    reprisal:'受伤后 1.6 秒内首次命中，打空不消耗',
    scope:'开镜命中至少 6 格外目标，冷却 0.85 秒',
    leap:'腾空后命中，落地重置，每跳一次',
    bounce:'在 5 格内弹向可见的低血敌人',
    ice:'减速 1.6 秒，打断蓄力与自爆引信',
    fish:'强化枪击败掉鱼，保留 7 秒，满血不捡',
    bell:'标记 3 秒，炮塔和浮游炮优先攻击',
    fuse:'0.55 秒后引爆，爆炸半径 2.5 格',
    recycle:'命中后转移备弹，单次短炮最多 1 发',
    pierce:'沿弹道击穿身后 6 格内的一个敌人',
    shatter:'额外拆盾 3 倍数值，对精英和首领附伤翻倍',
    acid:'持续 3 秒，每半秒结算，重复命中续时',
    cleanse:'削减燃烧、中毒和缓速，无异常时每秒最多补甲一次',
    mend:'修复 6 格内残塔，没塔可修则回血，间隔 0.7 秒',
    scatter:'碎片追击 3.5 格内最多三个邻近敌人'
  };
  const tailLimit=p=>Math.ceil(window.Sim.weapons[p.weapon].mag/4);
  const counter=(s,r,p)=>p.hurtAt>r.avengedAt&&s.time-p.hurtAt<=1.6+eps;
  const grounded=p=>p.moving<=.08&&!p.jump;
  const recent=(s,r,seconds)=>r.prev.target>=0&&s.time-r.prev.at<=seconds+eps;
  const inCamp=(r,p)=>Math.hypot(p.x-r.homeX,p.y-r.homeY)<=2+eps;
  const steady=(s,p,r)=>grounded(p)&&s.time-r.still>=.65-eps;
  const unharmed=(s,p,r)=>s.time-Math.max(r.start,p.hurtAt)>=3-eps;
  const ailment=p=>p.debuffs.burn>0||p.debuffs.poison>0||p.debuffs.slow>0;
  function nearWall(map,p) {
    const x=Math.floor(p.x),y=Math.floor(p.y),u=p.x-x,v=p.y-y,g=map.grid;
    return (u<=.55+eps&&g[y][x-1]!==0)||(u>=.45-eps&&g[y][x+1]!==0)||
      (v<=.55+eps&&g[y-1][x]!==0)||(v>=.45-eps&&g[y+1][x]!==0);
  }
  function closing(s) {
    let left=0;
    for(const a of s.actors)if(!a.dead&&a.team!==s.player.team&&++left>2)return false;
    return left>0;
  }
  // 移动后、射击前采样一次，未开火的落地帧也从当帧开始计时。
  function motion(s) {
    const r=s.rogue,p=s.player,id=r.equipped.skill;
    if(id!=='pawLand'&&id!=='pawBrake'&&id!=='pawSet')return;
    const flying=p.jump>0;
    if(r.air&&!flying)r.landed=s.time;
    if(flying)r.landed=-10;
    if(r.running&&grounded(p))r.stopped=s.time;
    if(!grounded(p)){
      r.still=s.time;r.stopped=-10;
    }
    r.air=flying;r.running=!flying&&p.moving>.22;
  }
  const added=Object.create(null);
  function talent(id,name,desc,levels,delay,hud,detail,match) {
    skill[id]=[name,desc,levels];
    cooldown[id]=delay;
    tips[id]=detail+(delay?'，冷却 '+delay+' 秒':'');
    added[id]={hud,match};
  }
  // 武器与弹量。模拟层已扣除一发，回收弹头在直伤结算后才返弹。
  talent('pawPocket','快拔','副枪不开镜命中',[28,44,60],.65,'副枪腰射',
    '用任一副武器腰射命中',(s,p,r,a,z,w)=>w.slot==='secondary'&&!p.zoom);
  talent('pawBrace','架枪','主枪站定开镜命中',[29,45,62],.78,'主枪开镜',
    '持主枪在地面站定、开镜并命中',(s,p,r,a,z,w)=>w.slot==='primary'&&grounded(p)&&p.zoom);
  talent('pawFan','双响','短炮第二发命中',[44,68,95],.45,'短炮末发',
    '短炮弹匣只剩一发时命中，整枪只强化主目标',(s,p)=>p.weapon==='shorty'&&p.ammo===0);
  talent('pawWheel','重锤','正义或狙击命中身体',[32,49,66],.48,'瞄身体',
    '用正义或狙击枪打中身体，不含机体',(s,p,r,a,z)=>
      (p.weapon==='sheriff'||p.weapon==='sniper')&&z==='body');
  talent('pawRush','过热','自动枪高后坐命中',[27,42,60],.46,'持续扫射',
    '狂怒、冲锋枪、步枪或机枪开火时后坐累积达上限八成',(s,p,r,a,z,w)=>
      w.interval<=.12&&p.bloom>=.8*w.limit-eps);
  talent('pawSwitch','接棒','1.5秒内主副枪接力',[44,65,90],.25,'换枪命中',
    '相邻两击不超过 1.5 秒，主副枪各中一次',(s,p,r,a,z,w)=>
      recent(s,r,1.5)&&r.prev.slot!==w.slot);
  talent('pawFresh','开罐','满弹匣首发命中',[42,65,92],.7,'满匣首发',
    '开火前弹匣全满，首发命中触发',(s,p,r,a,z,w)=>p.ammo+1===w.mag);
  talent('pawDry','孤注','没有备弹时命中',[44,64,86],.42,'用尽备弹',
    '当前枪备用弹药为零时命中，弹匣内可有多发',(s,p)=>p.reserve===0);

  // 移动只使用实际坐标、速度和朝向，不把对墙按住方向键算作走位。
  talent('pawLand','软垫','落地0.55秒内首中',[48,71,96],0,'落地开火',
    '每次跳跃落地后 0.55 秒内首次命中，落空保留机会',(s,p,r)=>s.time-r.landed<=.55+eps);
  talent('pawSet','蹲守','站定0.65秒后命中',[36,54,74],.8,'站稳',
    '在地面站定至少 0.65 秒后命中，移动或跳起重新计时',steady);
  talent('pawDash','飞扑','连中间前移0.65格',[40,62,84],.35,'迎上去',
    '1.2 秒内连续命中，沿本枪朝向前进至少 0.65 格',(s,p,r)=>
      recent(s,r,1.2)&&(p.x-r.prev.x)*Math.cos(p.a)+(p.y-r.prev.y)*Math.sin(p.a)>=.65-eps);
  talent('pawDodge','横跳','连中间横移0.65格',[40,62,84],.35,'横移',
    '1.2 秒内连续命中，沿本枪侧向左右净移至少 0.65 格',(s,p,r)=>
      recent(s,r,1.2)&&Math.abs((p.y-r.prev.y)*Math.cos(p.a)-(p.x-r.prev.x)*Math.sin(p.a))>=.65-eps);
  talent('pawBrake','急停','停步0.28秒内首中',[42,63,86],.48,'跑后停步',
    '地面跑动后立刻站定，0.28 秒内首次命中',(s,p,r)=>grounded(p)&&s.time-r.stopped<=.28+eps);
  talent('pawWall','贴墙','贴近墙面时命中',[34,51,70],.82,'贴墙',
    '玩家中心距相邻墙面不超过 0.55 格时命中',(s,p)=>nearWall(s.map,p));
  talent('pawFlank','绕背','命中敌人侧后方',[52,78,105],.38,'绕到侧后',
    '相对敌人正面偏离至少约 69 度命中，角度与绕盾一致',(s,p,r,a)=>
      Math.cos(Math.atan2(p.y-a.y,p.x-a.x)-a.a)<=.36);
  talent('pawSweep','甩尾','1秒内转向60°连中',[49,74,100],.32,'转身',
    '1 秒内连续命中两枪，水平朝向改变至少 60 度',(s,p,r)=>
      recent(s,r,1)&&Math.cos(p.a-r.prev.a)<=.5+eps);

  // 时间窗按真实命中时钟计算，落空不会沿用上一次命中的部位、目标或武器。
  talent('pawBeat','拍点','每隔0.22～0.38秒连中',[27,43,59],0,'匀速点射',
    '相邻两枪都命中且相隔 0.22 至 0.38 秒，第二枪强化',(s,p,r)=>
      recent(s,r,.38)&&s.time-r.prev.at>=.22-eps);
  talent('pawClutch','补救','射空0.8秒内下一枪中',[40,63,86],.5,'射空再中',
    '上一枪落空，0.8 秒内下一枪命中',(s,p,r)=>
      r.prev.shot&&r.prev.target<0&&s.time-r.prev.at<=.8+eps);
  talent('pawLift','挑眉','同敌先打身再爆头',[44,66,90],.2,'身再头',
    '1.2 秒内对同一敌人先命中身体、下一枪命中头部',(s,p,r,a,z)=>
      recent(s,r,1.2)&&r.prev.target===a.id&&r.prev.zone==='body'&&z==='head');
  talent('pawShuffle','变招','同敌开镜腰射交替',[32,49,67],.4,'切瞄准',
    '1.5 秒内对同一敌人交替开镜和腰射，两枪均命中',(s,p,r,a)=>
      recent(s,r,1.5)&&r.prev.target===a.id&&r.prev.zoom!==p.zoom);
  talent('pawLoop','回马','两敌交替连中三枪',[52,78,105],.5,'甲乙甲',
    '依次打中甲、乙、甲，每两枪间隔不超过 1.2 秒',(s,p,r,a)=>
      recent(s,r,1.2)&&r.prev.gap<=1.2+eps&&r.prev.target!==a.id&&r.prev.older===a.id);
  talent('pawCrown','乘胜','直击击败后2秒内再中',[33,52,70],.4,'击败接力',
    '上一枪用枪弹直接击败敌人，2 秒内下一枪命中',(s,p,r)=>
      recent(s,r,2)&&r.prev.shot.directKill);
  talent('pawOpening','早鸟','开波前5秒命中',[39,61,83],.65,'抢开局',
    '本波战斗开始后 5 秒内命中，倒数不计入',(s,p,r)=>s.time-r.start<=5+eps);
  talent('pawTempo','双拍','快连两中停顿再中',[47,71,96],0,'快快慢',
    '前两枪在 0.24 秒内连中，再隔 0.4 至 1.5 秒打中第三枪',(s,p,r)=>
      recent(s,r,1.5)&&r.prev.gap<=.24+eps&&s.time-r.prev.at>=.4-eps);

  // 使用扣血前的命中部位和目标状态。当前枪附加的燃烧、迟缓等要等下次命中才有资格。
  talent('pawFeet','绊脚','命中腿脚',[70,105,140],.4,'瞄脚',
    '命中腿脚，按腿脚基础伤害强化',(s,p,r,a,z)=>z==='feet');
  talent('pawPristine','摘桃','命中满血敌人',[32,50,68],.32,'打满血',
    '命中前敌人的生命值为满，持盾同样可触发',(s,p,r,a)=>a.hp===a.maxHp);
  talent('pawFinish','收尾','敌人生命剩35%以内',[47,74,102],.25,'打残血',
    '命中前敌人的生命不超过上限的 35%',(s,p,r,a)=>a.hp<=a.maxHp*.35+eps);
  talent('pawKing','狩王','命中精英或首领',[35,55,75],.55,'找强敌',
    '命中精英兵或任意阶段的首领',(s,p,r,a)=>a.kind==='elite'||a.kind==='boss');
  talent('pawFuse','拆招','命中蓄力或点火的敌人',[53,80,108],.38,'等蓄力',
    '敌人正在蓄力或自爆引信已点燃时命中',(s,p,r,a)=>a.charge>0);
  talent('pawSpicy','加料','敌已燃烧、中毒或酸蚀',[32,51,69],.45,'追灼毒',
    '命中前敌人已处于燃烧、中毒或酸蚀状态',(s,p,r,a)=>a.burn>0||a.poison>0||a.acid>0);
  talent('pawReply','对枪','趁敌出手或连射命中',[46,69,93],.48,'敌出手',
    '命中正处于攻击动作或一轮连射间隔中的敌人',(s,p,r,a)=>a.shot>0||a.burst>0);
  talent('pawCourier','追风','命中疾行兵或无人机',[42,61,84],.38,'打快敌',
    '命中疾行兵或飞行中的无人机',(s,p,r,a)=>a.kind==='runner'||a.kind==='drone');

  // 战况和搭配。仅装备单挑时按需数到第三个活敌，避免每次射击都扫描战场。
  talent('pawLast','单挑','只剩一两名敌人时命中',[38,56,77],.5,'剩两敌',
    '命中前全场只剩一至两名活敌',closing);
  talent('pawGlass','逆风','自身生命不超过40%',[42,66,90],.42,'低血量',
    '自己生命不超过上限的 40% 时命中',(s,p)=>p.hp<=p.maxHp*.4+eps);
  talent('pawIron','铁衣','自身护甲至少25点',[33,51,70],.74,'留护甲',
    '自己还有至少 25 点护甲时命中',(s,p)=>p.armor>=25);
  talent('pawIll','炸毛','自身有异常时命中',[48,71,95],.36,'有异常',
    '自己正在燃烧、中毒或受缓速影响时命中',(s,p)=>ailment(p));
  talent('pawCool','踩雪','命中已减速的敌人',[32,50,68],.42,'追减速',
    '命中已被缓速强化、冰爪或其他效果减速的敌人',(s,p,r,a)=>
      a.slow>0||(a.chill&&a.chill.left>0&&a.chill.strength>0));
  talent('pawPatrol','塔友','与炮塔同步出手',[41,62,85],.42,'配合塔',
    '我方地面塔射击或治疗动作期间命中，不含浮游炮',(s)=>
      s.eng&&s.eng.towers.some(t=>t.hp>0&&t.shot>0));
  talent('pawAnchor','守窝','本波起点2格内命中',[35,55,75],1,'守起点',
    '在本波开战位置周围 2 格内命中',(s,p,r)=>inCamp(r,p));
  talent('pawBuff','无伤','本波3秒未受伤后命中',[31,49,67],.75,'避伤3秒',
    '本波内连续 3 秒未受伤后命中，受伤重新计时',unharmed);

  function hint(s) {
    const r=s.rogue,p=s.player;
    if(!r||!r.prev)return '';
    const id=r.equipped.skill;
    if(!id)return '';
    if(s.time+eps<r.ready)return '冷却';
    if(id==='pinpoint')return '瞄头';
    if(id==='tail')return p.ammo>0&&p.ammo<=tailLimit(p)?'就绪':'末'+tailLimit(p)+'发';
    if(id==='focus')return (r.focus%2)+'/2';
    if(id==='reprisal')return counter(s,r,p)?'就绪':'待反击';
    if(id==='scope')return p.zoom?'6格外':'开镜';
    if(id==='leap')return r.airShot?'待落地':p.jump>=.12?'就绪':'跳起';
    if(!added[id])return '';
    if(id==='pawOpening'&&s.time-r.start>5+eps)return '已结束';
    if(id==='pawCrown'&&recent(s,r,2)&&r.prev.shot.directKill)return '就绪';
    if(id==='pawClutch'&&r.prev.shot&&r.prev.target<0&&s.time-r.prev.at<=.8+eps)return '就绪';
    if(id==='pawTempo'&&recent(s,r,1.5)&&r.prev.gap<=.24+eps)
      return s.time-r.prev.at<.4-eps?'稍等':'就绪';
    if(id==='pawRush'){
      const w=window.Sim.weapons[p.weapon];
      return w.interval>.12?'换连发枪':p.bloom+w.kick>=w.limit*.8-eps?'就绪':'持续扫射';
    }
    const now=readyCheck[id];
    if(now&&now(s,p,r))return '就绪';
    return added[id].hud;
  }
  // UI 只调用无副作用、无需预测部位或扫描敌人的条件。弹量比战斗判定早一发。
  const readyCheck={
    pawPocket:(s,p)=>window.Sim.weapons[p.weapon].slot==='secondary'&&!p.zoom,
    pawBrace:(s,p)=>window.Sim.weapons[p.weapon].slot==='primary'&&grounded(p)&&p.zoom,
    pawFan:(s,p)=>p.weapon==='shorty'&&p.ammo===1,
    pawFresh:(s,p)=>p.ammo===window.Sim.weapons[p.weapon].mag,
    pawDry:added.pawDry.match,pawLand:added.pawLand.match,pawSet:steady,pawBrake:added.pawBrake.match,
    pawWall:added.pawWall.match,pawDash:added.pawDash.match,pawDodge:added.pawDodge.match,
    pawSweep:added.pawSweep.match,pawOpening:added.pawOpening.match,pawBeat:added.pawBeat.match,
    pawGlass:added.pawGlass.match,pawIron:added.pawIron.match,pawIll:added.pawIll.match,
    pawAnchor:added.pawAnchor.match,pawBuff:unharmed
  };
  function triggered(s,a,id,zone,primed,changed,refit,w) {
    const p=s.player,r=s.rogue;
    if(s.time+eps<r.ready)return false;
    if(added[id])return added[id].match(s,p,r,a,zone,w);
    switch(id) {
      case 'ambush': return primed;
      case 'triple': return r.streak%3===0;
      case 'hunt': return changed;
      case 'skate': return p.moving>.22;
      case 'refit': return refit;
      case 'rescue': return Math.hypot(a.x-p.x,a.y-p.y)<=3;
      case 'pinpoint': return zone==='head'||zone==='hull';
      case 'tail': return p.ammo+1<=tailLimit(p);
      case 'focus': return r.focus%2===0;
      case 'reprisal':
        if(!counter(s,r,p))return false;
        r.avengedAt=p.hurtAt;
        return true;
      case 'scope': return p.zoom&&Math.hypot(a.x-p.x,a.y-p.y)>=6;
      case 'leap':
        if(r.airShot||!(p.jump>=.12))return false;
        r.airShot=true;
        return true;
      default: return false;
    }
  }
  // 只记相邻两枪的必要信息。上枪报告在直击结算后才写入 directKill，切枪不丢失这项记录。
  function remember(s,p,r,a,zone,w) {
    const m=r.prev;
    m.gap=a&&m.target>=0?s.time-m.at:Infinity;
    m.older=m.target;
    m.target=a?a.id:-1;
    m.x=p.x;m.y=p.y;m.a=p.a;m.zoom=p.zoom;
    m.zone=zone;m.slot=w.slot;m.at=s.time;
    m.shot=p.lastShot;
    r.target=m.target;
    r.lastHit=a?s.time:-10;
  }
  // 短炮先汇总弹丸，只交给主目标一次。落空也会消耗伏击与回膛。
  function shot(s,a,zone) {
    const p=s.player,r=s.rogue,w=window.Sim.weapons[p.weapon];
    if(!r||s.mode!=='survival'||s.phase!=='fight'||p.dead||!r.prev||!p.lastShot||
        r.prev.shot===p.lastShot||!w||!w.mag||p.weapon==='rocket'||p.weapon==='launcher')return 1;
    if(a&&(a.dead||a.team===p.team))return 1;
    const id=r.equipped.skill,shell=r.equipped.round;
    const age=s.time-r.lastHit,primed=r.quiet>=.4-eps;
    r.quiet=0;r.armed=false;
    const refit=r.loaded===p.weapon&&r.charges>0;
    if(refit)r.charges--;
    r.streak=a?1+(age<=2.5+eps?r.streak:0):0;
    const changed=a&&age<=1.2+eps&&r.target>=0&&r.target!==a.id;
    r.focus=a?1+(age<=1.2+eps&&r.target===a.id?r.focus:0):0;
    const part=zone||p.lastShot.zone;
    const proc=a&&owns(skill,id)&&r.levels[id]>0&&triggered(s,a,id,part,primed,changed,refit,w);
    remember(s,p,r,a,part,w);
    if(!proc)return 1;
    if(id==='pawLand')r.landed=-10;
    if(id==='pawBrake')r.stopped=-10;
    r.ready=s.time+(cooldown[id]||0);
    r.procs++;
    r.flash=.45;
    p.lastShot.talent=id;
    p.lastShot.round=shell;
    r.armed=!!shell;
    const core=s.bounty?window.Bounty.level(s,'core'):0;
    return (1+skill[id][2][r.levels[id]-1]/100)*(1+core*.15);
  }
  function slow(a,strength,seconds,source='ice') {
    if(a.kind==='boss')strength*=.5;
    if(!a.chill||strength>=a.chill.strength||a.chill.left<=0)
      a.chill={strength,left:seconds,source};
  }
  function interrupt(a,seconds,source='pulse') {
    a.charge=a.burst=0;
    if(!(a.jammed>seconds))a.jamSource=source;
    a.jammed=Math.max(a.jammed||0,seconds);
  }
  function timers(a,dt) {
    if(a.chill && (a.chill.left-=dt)<=1e-8)a.chill=null;
    if(a.jammed>0)a.jammed=Math.max(0,a.jammed-dt);
    if(a.bell>0)a.bell=Math.max(0,a.bell-dt);
    if(a.iceLock>0)a.iceLock=Math.max(0,a.iceLock-dt);
  }
  function indirect(s,a,b,group) {
    return b!==a&&!b.dead&&b.team!==s.player.team&&!(group&&group.has(b));
  }
  // 仅沿原方向穿透一个额外目标。短炮若只命中散弹，取主目标中心作为针尖方向。
  function penetrate(s,a,damage,value,api,group) {
    const p=s.player, report=p.lastShot, dx=Math.cos(p.a), dy=Math.sin(p.a);
    const start=(a.x-p.x)*dx+(a.y-p.y)*dy;
    if(start<.09)return;
    const lateral=group?((a.y-p.y)*dx-(a.x-p.x)*dy)/start:report.x;
    const rise=p.pitch+(group?0:report.y);
    let target=null,range=Infinity;
    for(const b of s.actors) {
      if(!indirect(s,a,b,group))continue;
      const x=b.x-p.x,y=b.y-p.y,d=x*dx+y*dy;
      if(d<=start||d>=range||d-start>6)continue;
      const offset=Math.abs(y*dx-x*dy-d*lateral),z=window.Sim.eyeHeight(p)+rise*d;
      if(!api.region(b,s.aiTime,z,offset))continue;
      const point={x:p.x+d*(dx-dy*lateral),y:p.y+d*(dy+dx*lateral)};
      if(!api.visible(s.map,p,point)||!api.visible(s.map,a,b))continue;
      target=b;range=d;
    }
    if(!target)return;
    api.arc(s,'pierce',a,target);
    api.hit(s,target,Math.max(1,Math.round(damage*value/100)));
  }
  function fragments(s,a,value,api,group) {
    const nearest=[];
    for(const b of s.actors){
      if(!indirect(s,a,b,group))continue;
      const d=api.dist(a,b);
      if(d<=3.5&&api.visible(s.map,a,b))nearest.push({actor:b,d});
    }
    nearest.sort((x,y)=>x.d-y.d||x.actor.id-y.actor.id);
    for(const hit of nearest.slice(0,3)){
      api.arc(s,'scatter',a,hit.actor);
      api.hit(s,hit.actor,value);
    }
  }
  function effect(s,a,type){
    s.effects.push({kind:'eng',type,x:a.x,y:a.y,radius:.4,z:a.kind==='drone'?.7:.34,
      duration:.23,life:.23});
  }
  function purify(s,value,lv) {
    const p=s.player,r=s.rogue,d=p.debuffs;
    if(d.burn>0||d.poison>0||d.slow>0){
      for(const key of ['burn','poison','slow'])d[key]=Math.max(0,d[key]-value);
      if(!d.burn&&!d.poison)p.dotRemainder=0;
    } else if(p.armor<50&&s.time+1e-8>=r.cleanAt){
      p.armor=Math.min(50,p.armor+lv);
      r.cleanAt=s.time+1;
    }else return;
    effect(s,p,'cleanse');
  }
  function repair(s,value,lv,api) {
    const p=s.player,r=s.rogue;
    if(s.time+1e-8<r.mendAt)return;
    let tower=null;
    if(s.eng)for(const b of s.eng.towers){
      if(b.hp<=0||b.hp>=b.maxHp||api.dist(p,b)>6||!api.visible(s.map,p,b))continue;
      if(!tower||b.hp/b.maxHp<tower.hp/tower.maxHp)tower=b;
    }
    if(tower) {
      api.arc(s,'mend',p,tower);
      tower.hp=Math.min(tower.maxHp,tower.hp+value);
    } else if(p.hp<p.maxHp){
      api.heal(p,lv+1);effect(s,p,'regen');
    }else return;
    r.mendAt=s.time+.7;
  }
  function corrode(s,a,value) {
    if(!a.acid){
      a.acidNext=.5;
      s.rogue.corroding.push(a);
    }
    a.acid=3;
    a.acidPower=value/2;
  }
  function corrosion(s,dt,api) {
    const list=s.rogue.corroding;
    for(let i=list.length-1;i>=0;i--){
      const a=list[i];
      a.acidNext-=Math.min(a.acid,dt);
      a.acid=Math.max(0,a.acid-dt);
      while(a.acidNext<=1e-8&&!a.dead){
        api.hit(s,a,a.acidPower);
        a.acidNext+=.5;
      }
      if(a.dead||a.acid<=1e-8){a.acid=0;list.splice(i,1);}
    }
  }
  function apply(s,a,damage,api,group) {
    const r=s.rogue,p=s.player;
    if(!r||!r.armed||!r.prev||r.prev.shot!==p.lastShot||r.prev.target!==a.id)return;
    r.armed=false;
    const id=r.equipped.round;
    if(!owns(round,id)||!r.levels[id])return;
    const lv=r.levels[id],value=round[id][2][lv-1];
    if(id==='bounce') {
      let target=null;
      for(const b of s.actors) {
        if(b===a||b.dead||(group&&group.has(b))||api.dist(a,b)>5||!api.visible(s.map,a,b))continue;
        if(!target||target.hp>b.hp)target=b;
      }
      if(!target)return;
      api.arc(s,'bounce',a,target);
      api.hit(s,target,Math.max(1,Math.round(damage*value/100)));
    } else if(id==='ice'&&!a.dead) {
      slow(a,value/100,1.6);
      if(!a.iceLock && (a.charge>0||a.burst>0)){
        interrupt(a,.55,'ice');
        a.iceLock=5-r.levels[id];
        r.breakUntil=s.time+.65;
      }
    } else if(id==='fish'&&a.dead&&s.time>=r.fishAt){
      r.fishAt=s.time+.9;
      s.drops.push({kind:'fish',x:a.x,y:a.y,life:7,heal:value});
    } else if(id==='bell'&&!a.dead){
      for(const other of s.actors)other.bell=0;
      a.bell=3;
      a.expose=value/100;
    } else if(id==='fuse'){
      r.bombs.push({actor:a,life:.55,power:value});
      a.fuseGlow=.55;
    } else if(id==='recycle'){
      const w=window.Sim.weapons[p.weapon];
      const count=Math.min(p.reserve,w.mag-p.ammo,w.pellets?1:value);
      p.reserve-=count;p.ammo+=count;
    } else if(id==='pierce')penetrate(s,a,damage,value,api,group);
    else if(id==='shatter'&&!a.dead){
      effect(s,a,'shatter');
      if(a.shield>0)a.shield=Math.max(0,a.shield-value*3);
      api.hit(s,a,value*(a.kind==='boss'||a.kind==='elite'?2:1));
    } else if(id==='acid'&&!a.dead)corrode(s,a,value);
    else if(id==='cleanse')purify(s,value,lv);
    else if(id==='mend')repair(s,value,lv,api);
    else if(id==='scatter')fragments(s,a,value,api,group);
  }
  function tick(s,dt,api){
    const r=s.rogue;
    r.quiet=Math.min(.4,r.quiet+dt);
    if(!s.player.jump)r.airShot=false;
    if(r.focus&&s.time-r.lastHit>1.20000001)r.focus=0;
    if(r.corroding.length)corrosion(s,dt,api);
    r.flash=Math.max(0,r.flash-dt);
    if(r.streak && s.time-r.lastHit>2.50000001)r.streak=0;
    // 同一目标可能同时携带多枚焰芯，保留最后一枚的倒计时。
    for(const b of r.bombs)b.actor.fuseGlow=0;
    for(let i=r.bombs.length-1;i>=0;i--) {
      const b=r.bombs[i];
      b.life-=dt;
      b.actor.fuseGlow=Math.max(b.actor.fuseGlow,b.life);
      if(b.life>1e-8)continue;
      r.bombs.splice(i,1);
      api.boom(s,b.actor,2.5);
      api.sound('detonation');
      for(const a of s.actors) {
        if(a.dead||api.dist(a,b.actor)>2.5||!api.visible(s.map,b.actor,a))continue;
        api.hit(s,a,b.power);
      }
    }
  }
  function end(s) {
    const r=s.rogue;
    for(const a of r.corroding)a.acid=0;
    r.prev=null;r.armed=false;
    r.corroding=[];r.bombs=[];r.charges=0;r.flash=0;r.breakUntil=0;
    s.drops=s.drops.filter(d=>d.kind!=='fish');
  }
  window.Rogue={skill,round,info,tips,hint,init,acquire,select,begin,motion,shot,reloaded,slow,interrupt,timers,apply,tick,end};
}());
