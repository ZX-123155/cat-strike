// 生存天赋。每枪独立判定所有已装天赋，任一发动时，逐一尝试所有已装备弹头。
(function () {
  'use strict';
  const skill = {
    ambush: ['伏击', '停火 0.4 秒后的第一枪', [35,55,75]],
    triple: ['三连', '连续命中第3枪', [40,65,90]],
    hunt:   ['追猎', '1.2 秒内换目标命中', [30,45,60]],
    skate:  ['游击', '跑动命中', [24,38,52]],
    refit:  ['回膛', '换弹后前两枪', [38,60,85]],
    rescue: ['救急', '3格内命中', [36,56,76]],
    pinpoint:['鹰眼', '爆头或击中无人机', [23,37,50]],
    tail:   ['尾弹', '弹匣末 1/4 命中', [46,67,90]],
    focus:  ['追击', '同敌每连中2枪', [18,28,38]],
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
  const group = id => typeof id!=='string'?'':owns(skill,id) ? 'skill' : owns(round,id) ? 'round' : '';
  function info(id, level) {
    const kind=group(id), row=kind && pools[kind][id];
    if(!row) return null;
    const lv=Math.max(1,Math.min(3,Math.floor(level)||1)),value=row[2][lv-1];
    const detail=kind==='skill' ? '本枪伤害+'+value+'%' : value+row[3];
    const desc=kind==='skill' ? row[1].replace(/ /g,'')+'，伤害+'+value+'%' : briefRound(id,value,lv);
    return {id,kind,name:row[0],desc,level:lv,value,detail,explain:explain(id,lv),cooldown:cooldown[id]||0};
  }
  const eps=1e-8,limit=Infinity;
  const capacity=(p,id=p.weapon)=>window.Sim.capacity?window.Sim.capacity(p,id):window.Sim.weapons[id].mag;
  function init(s) {
    const slots={skill:[],round:[]},equipped={};
    // 旧接口直接写主编号视作单件换装。读取和序列化仍然得到两个字符串。
    for(const kind of ['skill','round']){
      Object.defineProperty(equipped,kind,{
        enumerable:true,
        get(){const list=slots[kind];return list[list.length-1]||'';},
        set(id){slots[kind]=typeof id==='string'&&group(id)===kind?[id]:[];}
      });
    }
    const r=s.rogue={levels:{},slots,procs:0};
    Object.defineProperty(r,'equipped',{
      enumerable:true,get(){return equipped;},
      set(data){for(const kind of ['skill','round'])equipped[kind]=data&&data[kind];}
    });
  }
  function loadout(s,kind) {
    const r=s&&s.rogue;
    if(!r||typeof kind!=='string'||!owns(pools,kind))return [];
    if(!r.slots)return r.equipped[kind]?[r.equipped[kind]]:[];
    return r.slots[kind].slice();
  }
  function wear(r,kind,id) {
    const list=r.slots[kind],index=list.indexOf(id);
    if(index>=0)list.splice(index,1);
    list.push(id);
  }
  function allowed(s,id) {
    return typeof id==='string' && s.rogue && s.mode==='survival' && s.phase==='buy' &&
      !s.player.dead && !(s.player.hp<=0) && group(id);
  }
  // 市场在完成库存、价格与购买权限检查后调用。换装不会经过这个入口。
  function acquire(s,id) {
    const kind=allowed(s,id);
    if(!kind)return false;
    return learn(s,id,kind);
  }
  // 仅供经验升级三选一使用。学习不重建本波状态，保留已装备项的所有冷却与计数。
  function grant(s,id) {
    if(s.mode!=='survival'||s.phase!=='fight'||s.countdown||!s.rogue||s.player.dead||
       !(s.player.hp>0)||group(id)!=='skill')return false;
    return learn(s,id,'skill');
  }
  function learn(s,id,kind) {
    const r=s.rogue,level=r.levels[id]||0;
    if(level>=3)return false;
    r.levels[id]=level+1;
    wear(r,kind,id);
    return true;
  }
  function select(s,action,id) {
    if(typeof action==='string'&&action.startsWith('equip:')&&id===undefined){
      id=action.slice(6);action='equip';
    }
    if(action!=='equip')return '';
    const kind=allowed(s,id),r=s.rogue;
    if(!kind||!r.levels[id])return '';
    const list=r.slots[kind],index=list.indexOf(id),name=pools[kind][id][0];
    if(index>=0){
      list.splice(index,1);
      return '已卸下 '+name;
    }
    wear(r,kind,id);
    return '已装备 '+name+' Lv.'+r.levels[id];
  }
  function begin(s) {
    const r=s.rogue,p=s.player;
    r.streak=r.focus=0;
    r.lastHit=-10;
    r.target=-1;
    r.avengedAt=p.hurtAt;
    r.airShot=false;
    r.mendAt=r.cleanAt=r.ready=r.fishAt=r.flash=0;
    r.readyBy=Object.create(null);r.roundAt=Object.create(null);
    r.queue=[];r.armed=false;r.pending=[];r.before=null;r.lastProc=null;
    r.roundCount=Object.create(null);r.notes=Object.create(null);
    r.corroding=[];r.bombs=[];
    r.quiet=.4;
    r.start=s.time;
    r.homeX=p.x;r.homeY=p.y;
    r.air=false;r.running=false;r.zoom=false;r.zoomAt=-10;
    r.kills=p.kills;r.gunRun=0;r.travel=0;r.stepX=p.x;r.stepY=p.y;
    r.weapon=p.weapon;r.swapped=-10;r.fromBlade=false;
    r.atWall=false;r.leftWall=-10;
    r.still=s.time;r.landed=r.stopped=-10;
    r.prev={shot:null,target:-1,older:-1,at:-10,gap:Infinity};
  }
  function reloaded(s) {
    s.rogue.loaded=s.player.weapon;
    s.rogue.charges=2;
    s.rogue.lastReload=s.time;
  }
  const cooldown={hunt:.65,skate:.9,rescue:1,pinpoint:.55,tail:.6,scope:.85,fish:.9,mend:.7};
  const triggers={
    ambush:'本波第一枪或停火至少0.4秒后第一枪命中，打空也消耗机会',
    triple:'每连续命中3枪，第3枪触发。打空或相邻两枪超过2.5秒就重计',
    hunt:'1.2秒内连续两枪打中不同敌人，第2枪触发',
    skate:'移动速度超过当前上限的22%时命中敌人',
    refit:'完成装填后该枪前两发命中，打空也消耗次数',
    rescue:'命中距离不超过3格的敌人',
    pinpoint:'命中敌人头部或无人机机体',
    tail:'开枪前弹匣剩余不超过容量的1/4时命中，余弹门槛向上取整',
    focus:'对同一敌人每连中2枪，第2枪触发。打空、换目标或相隔超过1.2秒重计',
    reprisal:'受伤后1.6秒内首次命中，打空不消耗机会',
    scope:'开镜命中距离至少6格的敌人',
    leap:'跳起高度达到0.12格时命中，每次跳跃限1次'
  };
  const bulletText={
    bounce:n=>'弹向目标5格内剩余生命最低的另一名可见敌人，造成这枪伤害的'+n+'%。',
    ice:(n,lv)=>'使目标减速'+n+'%，持续1.6秒，首领减速减半。若正在蓄力或连射，还会打断并使其停顿0.55秒。同一目标打断冷却'+(5-lv)+'秒。',
    fish:n=>'若这枪直接击败主目标，敌人脚下掉落小鱼干。7秒内拾取回复'+n+'点生命，满血不捡。',
    bell:n=>'标记目标3秒，使其受到的伤害增加'+n+'%，炮塔和浮游炮优先攻击。换人标记时移除旧猫铃。',
    fuse:n=>'在目标身上挂炸弹，0.55秒后炸开，2.5格内敌人各受'+n+'点伤害。目标阵亡也会爆炸。',
    recycle:n=>'从当前枪备弹补入最多'+n+'发子弹，短炮最多补1发。',
    pierce:n=>'沿本枪弹道贯穿目标身后6格内的第1个敌人，造成这枪伤害的'+n+'%。',
    shatter:n=>'目标若有盾，先削减最多'+3*n+'点盾值。再追加'+n+'点伤害，对精英和首领改为'+2*n+'点。无盾也能追加伤害。',
    acid:n=>'腐蚀目标3秒，每秒造成'+n+'点伤害，每0.5秒结算一次。再次触发刷新时长，伤害不叠加。',
    cleanse:(n,lv)=>'身上的燃烧、中毒和缓速各缩短'+n+'秒。没有这些异常则恢复'+lv+'点护甲，补甲冷却1秒。',
    mend:(n,lv)=>'为6格内耐久比例最低的可见受损炮塔恢复'+n+'点耐久。没有可修的塔则恢复自己'+(lv+1)+'点生命。',
    scatter:n=>'碎片飞向目标3.5格内最近的3名其他敌人，每人受'+n+'点伤害。'
  };
  function briefRound(id,n,lv) {
    if(extra[id])return '天赋触发时，'+extra[id].brief(n,lv);
    const core={
      bounce:'跳弹造成'+n+'%枪伤',ice:'减速'+n+'%并打断蓄力',fish:'直接击败掉鱼，回血'+n,
      bell:'标记使敌多受'+n+'%伤害',fuse:'延时爆炸，群伤'+n,recycle:'从备弹装入'+n+'发',
      pierce:'穿透后排，造成'+n+'%枪伤',shatter:'削盾'+3*n+'，追加'+n+'点伤害',acid:'腐蚀3秒，每秒伤'+n,
      cleanse:'异常缩短'+n+'秒或补'+lv+'甲',mend:'修塔'+n+'或回血'+(lv+1),scatter:'追击3人，各伤'+n
    };
    return '天赋触发时，'+core[id];
  }
  function explain(id,level) {
    const kind=group(id);
    if(!kind)return '';
    const lv=Math.max(1,Math.min(3,Math.floor(level)||1)),n=pools[kind][id][2][lv-1];
    const cd=cooldown[id],tail=cd?'冷却'+cd+'秒。':id==='ice'?'减速无冷却。':id==='cleanse'?'净化无冷却。':'无额外冷却。';
    if(kind==='skill')return triggers[id].replace(/ /g,'')+'。本枪直接伤害+'+n+'%，可触发已装弹头。'+tail;
    return '这枪命中并触发任一天赋时，'+bulletText[id](n,lv)+tail;
  }
  const tailLimit=p=>Math.ceil(capacity(p)/4);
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
    const r=s.rogue,p=s.player;
    if(!r||!r.prev)return;
    if(p.zoom&&!r.zoom)r.zoomAt=s.time;
    r.zoom=p.zoom;
    if(p.weapon!==r.weapon){
      r.swapped=s.time;r.fromBlade=r.weapon==='knife';r.weapon=p.weapon;r.gunRun=0;
    }
    if(r.slots.skill.includes('pawPeek')){
      const atWall=nearWall(s.map,p);
      if(r.atWall&&!atWall)r.leftWall=s.time;
      r.atWall=atWall;
    }
    r.travel=Math.min(4,r.travel+Math.hypot(p.x-r.stepX,p.y-r.stepY));
    r.stepX=p.x;r.stepY=p.y;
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
    triggers[id]=detail;
    added[id]={hud,match};
  }
  // 武器与弹量。模拟层已扣除一发，回收弹头在直伤结算后才返弹。
  talent('pawPocket','快拔','副枪不开镜命中',[28,44,60],.65,'副枪腰射',
    '用任一副枪不开镜命中',(s,p,r,a,z,w)=>w.slot==='secondary'&&!p.zoom);
  talent('pawBrace','架枪','主枪站定开镜命中',[29,45,62],.78,'主枪开镜',
    '持主枪在地面站定、开镜并命中',(s,p,r,a,z,w)=>w.slot==='primary'&&grounded(p)&&p.zoom);
  talent('pawFan','双响','短炮弹匣末发命中',[44,68,95],.45,'短炮末发',
    '短炮弹匣只剩一发时命中，整枪只强化主目标',(s,p)=>p.weapon==='shorty'&&p.ammo===0);
  talent('pawWheel','重锤','正义或狙击命中身体',[32,49,66],.48,'瞄身体',
    '用正义或狙击枪打中身体，不含机体',(s,p,r,a,z)=>
      (p.weapon==='sheriff'||p.weapon==='sniper')&&z==='body');
  talent('pawRush','过热','自动枪高后坐命中',[27,42,60],.46,'持续扫射',
    '狂怒、冲锋枪、步枪或机枪连续射击，后坐力达到上限80%时命中',(s,p,r,a,z,w)=>
      w.interval<=.12&&p.bloom>=.8*w.limit-eps);
  talent('pawSwitch','接棒','1.5秒内主副枪接力',[44,65,90],.25,'换枪命中',
    '相邻两击不超过 1.5 秒，主副枪各中一次',(s,p,r,a,z,w)=>
      recent(s,r,1.5)&&r.prev.slot!==w.slot);
  talent('pawFresh','开罐','满弹匣首发命中',[42,65,92],.7,'满匣首发',
    '开火前弹匣全满，首发命中触发',(s,p)=>p.ammo+1===capacity(p));
  talent('pawDry','孤注','没有备弹时命中',[44,64,86],.42,'用尽备弹',
    '当前枪备用弹药为零时命中，弹匣内可有多发',(s,p)=>p.reserve===0);

  // 移动只使用实际坐标、速度和朝向，不把对墙按住方向键算作走位。
  talent('pawLand','软垫','落地0.55秒内首中',[48,71,96],0,'落地开火',
    '每次跳跃落地后 0.55 秒内首次命中，落空保留机会',(s,p,r)=>s.time-r.landed<=.55+eps);
  talent('pawSet','蹲守','站定0.65秒后命中',[36,54,74],.8,'站稳',
    '在地面站定至少 0.65 秒后命中，移动或跳起重新计时',steady);
  talent('pawDash','飞扑','前移0.65格连中',[40,62,84],.35,'迎上去',
    '1.2秒内连中两枪，期间沿当前枪口方向前移至少0.65格',(s,p,r)=>
      recent(s,r,1.2)&&(p.x-r.prev.x)*Math.cos(p.a)+(p.y-r.prev.y)*Math.sin(p.a)>=.65-eps);
  talent('pawDodge','横跳','横移0.65格连中',[40,62,84],.35,'横移',
    '1.2秒内连中两枪，期间向当前枪口左侧或右侧净移至少0.65格',(s,p,r)=>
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
  talent('pawBeat','拍点','0.22～0.38秒连中',[27,43,59],0,'匀速点射',
    '相邻两枪都命中且相隔0.22至0.38秒，第2枪触发',(s,p,r)=>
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
  talent('pawOpening','早鸟','开战后5秒内命中',[39,61,83],.65,'抢开局',
    '本波战斗开始后 5 秒内命中，倒数不计入',(s,p,r)=>s.time-r.start<=5+eps);
  talent('pawTempo','双拍','快连两中停顿再中',[47,71,96],0,'快快慢',
    '前两枪在 0.24 秒内连中，再隔 0.4 至 1.5 秒打中第三枪',(s,p,r)=>
      recent(s,r,1.5)&&r.prev.gap<=.24+eps&&s.time-r.prev.at>=.4-eps);

  // 使用扣血前的命中部位和目标状态。当前枪附加的燃烧、迟缓等要等下次命中才有资格。
  talent('pawFeet','绊脚','命中腿脚',[70,105,140],.4,'瞄脚',
    '命中腿脚，伤害加成按腿脚基础伤害计算',(s,p,r,a,z)=>z==='feet');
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

  // 1.7 专长。距离按双方中心计算。可见性与正式射线共用格线遮挡。
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const within=(s,a,b,d)=>gap(a,b)<=d+eps&&window.Sim.visible(s.map,a,b);
  const same=(s,r,a,t)=>recent(s,r,t)&&r.prev.target===a.id;
  const neighbor=(s,a,d)=>s.actors.some(b=>indirect(s,a,b)&&within(s,a,b,d));
  const guarded=(s,p,d)=>s.eng&&s.eng.towers.some(t=>t.hp>0&&within(s,p,t,d));
  const charged=a=>a.charge>0||a.burst>0;
  talent('pawMint','点睛','标配手枪爆头',[42,65,88],.42,'标配爆头',
    '使用标配手枪打中头部，不含无人机机体',(s,p,r,a,z)=>p.weapon==='pistol'&&z==='head');
  talent('pawDebt','清账','正义命中受伤敌人',[36,54,73],.58,'正义补枪',
    '用正义命中已经损失生命的敌人，仅损失盾牌不算',(s,p,r,a)=>p.weapon==='sheriff'&&a.hp<a.maxHp);
  talent('pawBlast','贴脸','短炮命中 2.8 格内',[30,46,63],.64,'短炮近身',
    '短炮命中2.8格内的主目标，按击中它的弹丸总伤害计算',(s,p,r,a)=>p.weapon==='shorty'&&gap(p,a)<=2.8+eps);
  talent('pawRapid','疯爪','狂怒在 0.2 秒内连中',[26,41,56],.42,'狂怒连中',
    '相邻两枪均用狂怒命中，间隔不超过 0.2 秒',(s,p,r)=>p.weapon==='frenzy'&&recent(s,r,.2)&&r.prev.shot.weapon==='frenzy');
  talent('pawSlide','滑步','冲锋枪移动腰射',[27,42,58],.52,'移动腰射',
    '使用冲锋枪在地面移动、不开镜时命中',(s,p)=>p.weapon==='smg'&&p.moving>.22&&!p.zoom&&!p.jump);
  talent('pawGuard','护身','同敌 3 格内连中',[32,49,67],.5,'近身连中',
    '0.8 秒内连续命中同一敌人，两次距离均不超过 3 格',(s,p,r,a)=>
      same(s,r,a,.8)&&r.prev.range<=3+eps&&gap(p,a)<=3+eps);
  talent('pawRail','准线','步枪命中 4～10 格',[31,48,65],.59,'步枪中距',
    '使用步枪命中距离 4 至 10 格的敌人，包含边界',(s,p,r,a)=>
      p.weapon==='rifle'&&gap(p,a)>=4-eps&&gap(p,a)<=10+eps);
  talent('pawBelt','弹带','机枪每连中 4 枪',[34,53,72],0,'机枪连射',
    '轻机枪或重机枪每连中四枪触发，换枪、射空或相隔超过 0.5 秒重计',(s,p,r)=>
      (p.weapon==='mg'||p.weapon==='hmg')&&r.gunRun%4===0);
  talent('pawLens','瞬镜','狙击开镜 0.4 秒内',[37,56,76],.85,'狙击快瞄',
    '狙击枪开镜后 0.4 秒内命中，持续开镜不重计',(s,p,r)=>
      p.weapon==='sniper'&&p.zoom&&s.time-r.zoomAt<=.4+eps);
  talent('pawBulk','重装','重机枪站定扫射',[35,53,71],.58,'站定重机',
    '重机枪站定命中，开火前余弹超过当前弹匣容量的一半',(s,p)=>
      p.weapon==='hmg'&&grounded(p)&&p.ammo+1>capacity(p)/2);
  talent('pawHorizon','天际','腰射命中 7 格外',[46,69,94],.57,'远距腰射',
    '不开镜命中距离至少 7 格的目标',(s,p,r,a)=>!p.zoom&&gap(p,a)>=7-eps);
  talent('pawHalf','对折','打到半匣的那枪',[56,82,110],.46,'剩半匣',
    '本枪扣弹后恰好剩下弹匣容量的一半，奇数容量向下取整，返弹前判定',(s,p)=>p.ammo===Math.floor(capacity(p)/2));
  talent('pawSpare','后备','备弹不足一匣',[40,61,83],.53,'留少量备弹',
    '持枪的备弹至少有一发，但不足当前弹匣容量',(s,p)=>p.reserve>0&&p.reserve<capacity(p));
  talent('pawRelay','抽刀','从近战切枪即命中',[50,76,104],.88,'刀切枪',
    '从近战武器切换到常规枪后的 0.55 秒内命中',(s,p,r)=>r.fromBlade&&s.time-r.swapped<=.55+eps);
  talent('pawSteady','复位','后坐回零后再命中',[34,52,70],.59,'等后坐回零',
    '同枪 1.5 秒内连中，第二次开火前后坐已完全恢复',(s,p,r,a,z,w)=>
      recent(s,r,1.5)&&r.prev.shot.weapon===p.weapon&&p.bloom<=w.kick+eps);
  talent('pawChamber','抢装','装填完成后立刻开火',[48,72,98],.68,'装完即射',
    '完成换弹后 0.25 秒内用这把枪命中',(s,p,r)=>r.loaded===p.weapon&&s.time-r.lastReload<=.25+eps);

  // 真实移动轨迹和上枪状态。
  talent('pawStride','远足','每走满 4 格后首中',[45,67,90],0,'累计走 4 格',
    '本波累计移动满 4 格后首次命中，触发即重新累计，多走不储存次数',(s,p,r)=>r.travel>=4-eps);
  talent('pawRetreat','后撤','后撤0.6格连中',[41,63,86],.35,'后撤连中',
    '1.2 秒内连中，沿当前枪口反方向净移至少 0.6 格',(s,p,r)=>
      recent(s,r,1.2)&&(p.x-r.prev.x)*Math.cos(p.a)+(p.y-r.prev.y)*Math.sin(p.a)<=-.6+eps);
  talent('pawPeak','凌空','跳跃顶点附近命中',[52,78,105],.43,'跳到最高',
    '在跳跃最高点附近命中，上升或下落速度不超过每秒0.65格',(s,p)=>p.jump>0&&Math.abs(p.vz)<=.65+eps);
  talent('pawDive','俯冲','下落时向下射击',[45,68,92],.41,'下落俯射',
    '跳起后下落期间，枪口朝下并命中目标',(s,p)=>p.jump>0&&p.vz<0&&p.pitch<0);
  talent('pawVault','翻越','同敌先地面后空中',[46,71,96],.37,'打完再跳',
    '0.9 秒内连续命中同一敌人，第一枪在地面，第二枪在空中',(s,p,r,a)=>
      same(s,r,a,.9)&&!r.prev.air&&p.jump>0);
  talent('pawSprint','起跑','站定命中后跑射',[39,60,82],.46,'先停后跑',
    '1 秒内先站定命中，下一枪在地面跑动命中',(s,p,r)=>
      recent(s,r,1)&&r.prev.stand&&!p.jump&&p.moving>.22);
  talent('pawPeek','探头','从墙边移出后命中',[44,67,92],.54,'离墙射击',
    '从贴墙位置移到开阔处后 0.5 秒内命中，贴墙按墙距不超过 0.55 格判定',(s,p,r)=>
      !r.atWall&&s.time-r.leftWall<=.5+eps);
  talent('pawBearing','回望','回头命中来袭方向',[52,79,106],.54,'看受击方向',
    '受伤后 1 秒内瞄向来袭方向左右 20 度内命中',(s,p)=>
      s.time-p.hurtAt<=1+eps&&Math.cos(p.a-p.hurtAngle)>=Math.cos(Math.PI/9)-eps);

  // 连段只从相邻的有效枪击构造。射空会令较早的记录失效。
  talent('pawLadder','攀登','连续打脚、身、头',[76,110,145],0,'脚身头',
    '按腿脚、身体、头部顺序连续命中三枪，每两枪不超过 1.2 秒，不限同一敌人',(s,p,r,a,z)=>
      recent(s,r,1.2)&&r.prev.gap<=1.2+eps&&r.prev.olderZone==='feet'&&r.prev.zone==='body'&&z==='head');
  talent('pawTrio','巡场','三枪连中三个敌人',[47,72,98],.45,'三枪三敌',
    '连续命中三个不同敌人，每两枪间隔不超过 1 秒',(s,p,r,a)=>
      recent(s,r,1)&&r.prev.gap<=1+eps&&new Set([r.prev.older,r.prev.target,a.id]).size===3);
  talent('pawJuggle','轮换','三枪主副交替连中',[57,86,115],.47,'主副主',
    '主副主或副主副三枪连中，每两枪间隔不超过 1.5 秒',(s,p,r,a,z,w)=>
      recent(s,r,1.5)&&r.prev.gap<=1.5+eps&&r.prev.olderSlot===w.slot&&r.prev.slot!==w.slot);
  talent('pawLuck','鸿运','上枪暴击后再中',[41,62,84],.38,'暴击接力',
    '上一枪产生暴击，1.2 秒内下一枪也命中',(s,p,r)=>recent(s,r,1.2)&&r.prev.shot.crit);
  talent('pawBackup','救场','打空弹匣后换枪命中',[58,88,118],.42,'打空换枪',
    '上一枪命中且扣弹后弹匣清空，1.5 秒内切到另一把枪命中，返弹不改变判定',(s,p,r)=>
      recent(s,r,1.5)&&r.prev.shot.empty&&r.prev.shot.weapon!==p.weapon);
  talent('pawCharge','加速','慢点后接快速连中',[47,71,96],.3,'慢后快',
    '三枪连中，前两枪相隔 0.45 至 1.5 秒，第三枪在第二枪后 0.2 秒内命中',(s,p,r)=>
      recent(s,r,.2)&&r.prev.gap>=.45-eps&&r.prev.gap<=1.5+eps);
  talent('pawTwin','双星','换目标连续爆头',[52,80,108],.29,'换敌爆头',
    '1.2 秒内对两个不同敌人连续命中头部',(s,p,r,a,z)=>
      recent(s,r,1.2)&&r.prev.target!==a.id&&r.prev.zone==='head'&&z==='head');
  talent('pawDrop','落差','从远敌转打近敌',[48,72,98],.4,'远转近',
    '上一枪命中至少 6 格外敌人，1.5 秒内下一枪命中 3 格内敌人',(s,p,r,a)=>
      recent(s,r,1.5)&&r.prev.range>=6-eps&&gap(p,a)<=3+eps);

  // 敌人类型、状态和队形。
  talent('pawBreach','破阵','正面命中持盾敌人',[63,94,126],.38,'正打盾牌',
    '从正面命中盾牌仍有耐久的敌人，狙击枪同样可触发',(s,p,r,a)=>
      a.shield>0&&Math.cos(Math.atan2(p.y-a.y,p.x-a.x)-a.a)>.36);
  talent('pawJam','封喉','命中已被打断的敌人',[47,71,96],.38,'追击停顿',
    '敌人正处于脉冲等效果造成的打断停顿时命中',(s,p,r,a)=>a.jammed>0);
  talent('pawTag','铃声','命中已标记敌人',[32,48,65],.49,'追标记',
    '命中已有猫铃或通缉令易伤标记的敌人',(s,p,r,a)=>a.bell>0);
  talent('pawMedic','断援','命中医疗兵或治疗对象',[50,76,102],.43,'找医疗兵',
    '命中医疗兵，或命中其正在显示治疗连线的对象',(s,p,r,a)=>a.kind==='medic'||
      s.actors.some(b=>!b.dead&&b.kind==='medic'&&b.healFx>0&&b.healTarget===a.id));
  talent('pawElement','灭源','命中火、毒、冰兵',[40,61,83],.46,'属性兵',
    '命中燃烧兵、毒雾兵或冰霜兵，无需等其发动攻击',(s,p,r,a)=>
      a.kind==='flamer'||a.kind==='toxic'||a.kind==='frost');
  talent('pawRage','决战','命中二阶段首领',[44,66,90],.48,'等二阶段',
    '命中已进入第二阶段的首领，触发转阶的那一枪不算',(s,p,r,a)=>a.kind==='boss'&&a.stage===2);
  talent('pawCrowd','扎堆','命中成群敌人',[31,47,64],.59,'打密集处',
    '主目标周围 2 格内还有与它互相可见的活敌时命中',(s,p,r,a)=>neighbor(s,a,2));
  talent('pawAlone','离群','命中落单敌人',[33,50,68],.67,'找落单者',
    '主目标周围 4 格内没有与它互相可见的其他活敌时命中',(s,p,r,a)=>!neighbor(s,a,4));

  // 玩家资源、场上装置和波次节奏。
  talent('pawPure','白衣','满血无甲命中',[31,48,66],.65,'满血无甲',
    '生命值为满且没有护甲时命中',(s,p)=>p.hp===p.maxHp&&p.armor===0);
  talent('pawUnderdog','以小搏大','生命比例低于敌人',[32,49,67],.57,'血量劣势',
    '自身剩余生命比例低于目标时命中，双方护甲不计',(s,p,r,a)=>p.hp*a.maxHp<a.hp*p.maxHp);
  talent('pawClock','停摆','时停期间命中',[58,87,117],.37,'拾取时停',
    '敌方处于全场时停时命中，单体减速或停顿不算',(s)=>s.freeze>0);
  talent('pawRamp','连胜','本波已击败 3 人',[30,45,62],.68,'本波三杀',
    '本波已获得至少三次击败后命中，炮塔等我方击败也计入',(s,p,r)=>p.kills-r.kills>=3);
  talent('pawLoot','守财','掉落物旁命中',[44,66,90],.45,'靠近掉落',
    '自身距离任一可见掉落物不超过 3 格时命中，已拾取的不算',(s,p)=>s.drops.some(d=>within(s,p,d,3)));
  talent('pawFort','哨所','炮塔 3 格内命中',[33,50,68],.61,'守炮塔',
    '自身在存活且可见的地面塔 3 格内时命中，浮游炮不算',(s,p)=>guarded(s,p,3));
  talent('pawSiege','解围','近身至少两名敌人',[40,63,86],.48,'被围攻',
    '距自己 3 格内有至少两名可见活敌时命中，主目标可在圈外',(s,p)=>{
      let count=0;
      for(const b of s.actors)if(!b.dead&&b.team!==p.team&&within(s,p,b,3)&&++count===2)return true;
      return false;
    });
  talent('pawEscort','护航','浮游炮射击时命中',[45,68,92],.42,'配合浮游炮',
    '我方浮游炮正在显示开火动作时命中',(s)=>s.eng&&s.eng.orbiter&&s.eng.orbiter.shot>0);

  function hint(s,id) {
    const r=s.rogue,p=s.player;
    if(!r||!r.prev)return '';
    if(!id)id=r.equipped.skill;
    if(!id)return '';
    if(s.time+eps<r.readyBy[id])return '冷却';
    if(id==='ambush')return r.quiet>=.4-eps?'就绪':'停火蓄力';
    if(id==='triple')return (r.streak%3)+'/3';
    if(id==='hunt')return recent(s,r,1.2)?'换目标':'先命中';
    if(id==='skate')return p.moving>.22?'就绪':'移动射击';
    if(id==='refit')return r.loaded===p.weapon&&r.charges?'余 '+r.charges:'换弹';
    if(id==='rescue')return '3格内';
    if(id==='pinpoint')return '瞄头';
    if(id==='tail')return p.ammo>0&&p.ammo<=tailLimit(p)?'就绪':'末'+tailLimit(p)+'发';
    if(id==='focus')return (r.focus%2)+'/2';
    if(id==='reprisal')return counter(s,r,p)?'就绪':'待反击';
    if(id==='scope')return p.zoom?'6格外':'开镜';
    if(id==='leap')return r.airShot?'待落地':p.jump>=.12?'就绪':'跳起';
    if(!added[id])return '';
    if(id==='pawOpening'&&s.time-r.start>5+eps)return '已结束';
    if(id==='pawBelt'&&(p.weapon==='mg'||p.weapon==='hmg'))return (recent(s,r,.5)?r.gunRun%4:0)+'/4';
    if(id==='pawStride')return r.travel>=4-eps?'就绪':Math.floor(r.travel)+'/4格';
    if(id==='pawRamp')return p.kills-r.kills>=3?'就绪':(p.kills-r.kills)+'/3人';
    if(id==='pawHalf'&&p.ammo===Math.floor(capacity(p)/2)+1)return '就绪';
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
    pawFresh:(s,p)=>p.ammo===capacity(p),
    pawDry:added.pawDry.match,pawLand:added.pawLand.match,pawSet:steady,pawBrake:added.pawBrake.match,
    pawWall:added.pawWall.match,pawDash:added.pawDash.match,pawDodge:added.pawDodge.match,
    pawSweep:added.pawSweep.match,pawOpening:added.pawOpening.match,pawBeat:added.pawBeat.match,
    pawGlass:added.pawGlass.match,pawIron:added.pawIron.match,pawIll:added.pawIll.match,
    pawAnchor:added.pawAnchor.match,pawBuff:unharmed,
    pawSlide:added.pawSlide.match,pawLens:added.pawLens.match,pawSpare:added.pawSpare.match,
    pawRelay:added.pawRelay.match,pawChamber:added.pawChamber.match,pawRetreat:added.pawRetreat.match,
    pawPeak:added.pawPeak.match,pawDive:added.pawDive.match,pawSprint:added.pawSprint.match,
    pawPeek:added.pawPeek.match,pawBearing:added.pawBearing.match,pawLuck:added.pawLuck.match,
    pawBackup:added.pawBackup.match,pawCharge:added.pawCharge.match,pawPure:added.pawPure.match,
    pawClock:added.pawClock.match,pawEscort:added.pawEscort.match
  };
  function triggered(s,a,id,zone,primed,changed,refit,w) {
    const p=s.player,r=s.rogue;
    if(s.time+eps<r.readyBy[id])return false;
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
    m.air=p.jump>0;m.stand=grounded(p);
    m.range=a?Math.hypot(a.x-p.x,a.y-p.y):0;
    m.olderZone=m.zone;m.olderSlot=m.slot;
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
    const age=s.time-r.lastHit,primed=r.quiet>=.4-eps;
    r.quiet=0;r.armed=false;
    const refit=r.loaded===p.weapon&&r.charges>0;
    if(refit)r.charges--;
    r.streak=a?1+(age<=2.5+eps?r.streak:0):0;
    r.gunRun=a?1+(recent(s,r,.5)&&r.prev.shot.weapon===p.weapon?r.gunRun:0):0;
    const changed=a&&age<=1.2+eps&&r.target>=0&&r.target!==a.id;
    r.focus=a?1+(age<=1.2+eps&&r.target===a.id?r.focus:0):0;
    const part=zone||p.lastShot.zone;
    // 所有天赋复用同一份扳机记录。全部判定后才重置移动动作和各自的冷却。
    const matches=[];
    let total=0,peak=0;
    if(a)for(const id of r.slots.skill){
      if(!(r.levels[id]>0)||!triggered(s,a,id,part,primed,changed,refit,w))continue;
      const value=skill[id][2][r.levels[id]-1];
      total+=value;peak=Math.max(peak,value);
      matches.push(id);
    }
    remember(s,p,r,a,part,w);
    if(!matches.length)return 1;
    for(const id of matches){
      if(id==='pawLand')r.landed=-10;
      if(id==='pawBrake')r.stopped=-10;
      if(id==='pawStride')r.travel=0;
      r.readyBy[id]=s.time+(cooldown[id]||0);
    }
    r.ready=r.readyBy[r.equipped.skill]||0;
    r.procs++;
    r.flash=.45;
    r.lit=matches.slice();
    p.lastShot.applied=[];
    const shells=r.slots.round.filter(id=>r.levels[id]>0);
    p.lastShot.talents=matches;
    p.lastShot.talent=matches[matches.length-1];
    p.lastShot.rounds=shells;
    p.lastShot.round=shells[shells.length-1]||'';
    // 以固定规则序结算共享资源，改变装备顺序不改变同一组弹头的伤害与补给结果。
    r.pending=shells.slice().sort((x,y)=>roundOrder[x]-roundOrder[y]);
    r.armed=shells.length>0;
    if(r.armed)r.before={
      hp:a.hp,shield:a.shield,bell:a.bell>0,slow:!!a.chill||a.slow>0,
      acid:a.acid>0,poison:a.poison>0,burn:a.burn>0,
      range:gap(p,a),flank:Math.cos(Math.atan2(p.y-a.y,p.x-a.x)-a.a)<=.36,
      armor:p.armor,health:p.hp,zoom:p.zoom,burning:p.debuffs&&p.debuffs.burn>0,slowed:p.debuffs&&p.debuffs.slow>0
    };
    const bonus=Math.min(160,(total+peak)/2);
    p.lastShot.bonus=bonus;
    const core=s.bounty?window.Bounty.level(s,'core'):0;
    return (1+bonus/100)*(1+core*.15);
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
  // 猫铃仅标一个目标，通缉令、背刺各有自己的计时。显示最长剩余时间，易伤倍率只取最高值。
  function refreshMark(a,dt=0){
    let time=0,power=0;
    for(const id of Object.keys(a.marks)){
      const m=a.marks[id];
      if((m.time-=dt)<=eps){delete a.marks[id];continue;}
      time=Math.max(time,m.time);
      power=Math.max(power,m.power);
    }
    a.bell=time;
    a.expose=power;
    if(!time)a.marks=null;
  }
  function setMark(a,id,time,power){
    if(!a.marks)a.marks={};
    const old=a.marks[id];
    a.marks[id]={time:Math.max(time,old?old.time:0),power};
    refreshMark(a);
  }
  function extendMark(a){
    if(!a.marks){a.bell=Math.min(4,a.bell+1.5);return;}
    for(const m of Object.values(a.marks))m.time=Math.min(4,m.time+1.5);
    refreshMark(a);
  }
  function timers(a,dt) {
    if(a.chill && (a.chill.left-=dt)<=1e-8)a.chill=null;
    if(a.jammed>0)a.jammed=Math.max(0,a.jammed-dt);
    if(a.marks)refreshMark(a,dt);
    else if(a.bell>0)a.bell=Math.max(0,a.bell-dt);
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
    return true;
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
    return nearest.length>0;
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
    return true;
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
    return true;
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
  // 同枪弹头共用命中前快照。冷却只在效果实际发动时消费，未找到目标时保留机会。
  const extra=Object.create(null);
  function shell(id,name,brief,values,unit,cd,detail,fire) {
    round[id]=[name,brief(values[0],1),values,unit];
    cooldown[id]=cd;
    bulletText[id]=detail;
    extra[id]={cd,fire,brief};
  }
  const hostile=(c,b)=>b&&!b.dead&&b.hp>0&&b.team!==c.p.team;
  const point=a=>({x:a.x,y:a.y});
  const reach=(c,o,b,r)=>gap(o,b)<=r+eps&&c.api.visible(c.s.map,o,b);
  const strong=a=>a.kind==='elite'||a.kind==='boss';
  const vulnerable=a=>a.kind!=='boss';
  // 除指定可包含主目标的范围效果外，追踪弹不抢短炮尚未结算的散弹目标。
  function targets(c,o,rad,count,match,rank,include=false) {
    // 追踪弹通常只要 1～4 名目标。只对有机会入选的敌人检查遮挡，排序仍按分数、距离、编号。
    const list=[],radius=rad+eps;
    if(count<=0)return list;
    for(const b of c.s.actors){
      if(!hostile(c,b))continue;
      if(b===c.a?!include:c.group&&c.group.has(b))continue;
      if(Math.abs(b.x-o.x)>radius||Math.abs(b.y-o.y)>radius)continue;
      const d=gap(o,b);
      if(d>radius||match&&!match(b,d))continue;
      const score=rank?rank(b,d):d;
      let i=list.length;
      while(i){
        const prev=list[i-1];
        if((score-prev.score||d-prev.d||b.id-prev.b.id)>=0)break;
        i--;
      }
      if(i>=count||!c.api.visible(c.s.map,o,b))continue;
      if(list.length===count)list.pop();
      list.splice(i,0,{b,d,score});
    }
    return list.map(entry=>entry.b);
  }
  function strike(c,b,n,from=c.p,type='pierce') {
    if(!hostile(c,b)||n<=0||!c.api.visible(c.s.map,from,b))return false;
    if(b!==from) c.api.arc(c.s,type,from,b);
    else effect(c.s,b,'shatter');
    c.api.hit(c.s,b,Math.max(1,Math.round(n)));
    return true;
  }
  function area(c,o,rad,count,n,match,include=true) {
    const list=targets(c,o,rad,count,match,null,include);
    if(!list.length)return false;
    c.api.boom(c.s,o,rad);
    for(const b of list)strike(c,b,n,o,'scatter');
    return true;
  }
  function chill(c,b,n,t) {
    if(!hostile(c,b))return false;
    slow(b,n/100,t);
    effect(c.s,b,'gas');
    return true;
  }
  function jam(c,b,t) {
    if(!hostile(c,b)||!vulnerable(b))return false;
    interrupt(b,t,'pulse');effect(c.s,b,'pulse');
    return true;
  }
  function heal(c,n) {
    const p=c.p;
    if(p.dead||p.hp>=p.maxHp||n<=0)return false;
    c.api.heal(p,n);effect(c.s,p,'regen');
    return true;
  }
  function armor(c,n) {
    const p=c.p;
    if(p.dead||p.armor>=50||n<=0)return false;
    p.armor=Math.min(50,p.armor+n);effect(c.s,p,'battery');
    return true;
  }
  function mark(c,b,t,x) {
    if(!hostile(c,b))return false;
    setMark(b,c.id,t,x/100);
    effect(c.s,b,'pulse');
    return true;
  }
  // 仅战斗时钟推进，引信在清波、死亡或重开时统一丢弃。
  function schedule(c,delays,run) {
    for(let i=0;i<delays.length;i++)c.r.queue.push({at:c.s.time+delays[i],run,index:i});
    return true;
  }
  function later(s) {
    const queue=s.rogue.queue;
    for(let i=0;i<queue.length;){
      const item=queue[i];
      if(s.time+eps<item.at){i++;continue;}
      queue.splice(i,1);
      item.run(item.index);
    }
  }

  // 元素弹。地面效果锁定最初落点，追踪效果跟随目标；均逐段重新查墙。
  shell('capBolt','雷矢',n=>'连电两敌，各伤'+n,[12,19,26],' 点/段',.55,
    n=>'从命中点开始，向3.5格内最近的新敌人跳电，最多2次，每次'+n+'点伤害。同一敌人只电一次。',c=>{
      let from=c.a;
      const seen=new Set();
      for(let i=0;i<2;i++){
        const b=targets(c,from,3.5,1,t=>!seen.has(t))[0];
        if(!b)break;
        seen.add(b);strike(c,b,c.v,from,'chain');from=b;
      }
      return seen.size>0;
    });
  shell('capTide','冰潮',n=>'扩散减速'+n+'%',[27,36,45],'% 减速',.75,
    n=>'敌人减速'+n+'%，持续1.5秒。0.35秒后，落点3格内最近4名其他敌人也减速相同时间。首领减速减半。',c=>{
      chill(c,c.a,c.v,1.5);
      return schedule(c,[.35],()=>{
        for(const b of targets(c,c.origin,3,4))chill(c,b,c.v,1.5);
      });
    });
  shell('capEmber','焦土',n=>'灼烧3次，每次'+n,[5,8,11],' 点/次',1.25,
    n=>'命中点在0.4、0.8、1.2秒后各爆发一次，1.9格内最近4名敌人各受'+n+'点伤害，可重复受伤。',c=>
      schedule(c,[.4,.8,1.2],()=>area(c,c.origin,1.9,4,c.v)));
  shell('capQuake','地震',n=>'震伤'+n+'并打断蓄力',[12,18,25],' 点/人',1.15,
    n=>'震击距落点1至4格的最近4名敌人，每人受'+n+'点伤害。打断正在蓄力或连射的非首领，使其停顿0.25秒。',c=>{
      const list=targets(c,c.a,4,4,(b,d)=>d>=1);
      if(list.length)c.api.boom(c.s,c.origin,4);
      for(const b of list){
        if(charged(b))jam(c,b,.25);
        strike(c,b,c.v,c.a,'thorns');
      }
      return list.length>0;
    });
  shell('capBriar','毒棘',n=>'刺伤3次，每次'+n,[6,9,13],' 点/次',1.5,
    n=>'目标每0.5秒受'+n+'点伤害，共3次。受伤时若已离开落点至少0.8格，再减速30%持续1秒，首领减速减半。',c=>
      hostile(c,c.a)&&schedule(c,[.5,1,1.5],()=>{
        if(strike(c,c.a,c.v,c.a)&&gap(c.a,c.origin)>=.8)chill(c,c.a,30,1);
      }));
  shell('capNet','电网',n=>'双敌连线，各伤'+n,[12,19,26],' 点/人',1.1,
    n=>'把目标与4格内最近的敌人相连。0.6秒后若双方仍存活、互相可见且相隔不超过4格，各受'+n+'点伤害。',c=>{
      const b=targets(c,c.a,4,1)[0];
      if(!b||!hostile(c,c.a))return false;
      c.api.arc(c.s,'chain',c.a,b);
      return schedule(c,[.6],()=>{
        if(!hostile(c,c.a)||!hostile(c,b)||!reach(c,c.a,b,4))return;
        strike(c,b,c.v,c.a,'chain');strike(c,c.a,c.v,b,'chain');
      });
    });
  shell('capHive','蜂巢',n=>'召3只蜂，每只伤'+n,[7,11,15],' 点/只',1.05,
    n=>'落点每0.25秒放出1只蜂，共3只。每只对4格内当前血量最高的敌人造成'+n+'点伤害，可重复选中。',c=>
      schedule(c,[.25,.5,.75],()=>{
        const b=targets(c,c.origin,4,1,null,t=>-t.hp,true)[0];
        if(b)strike(c,b,c.v,c.origin,'bounce');
      }));
  shell('capHorn','铁角',n=>'削盾'+(4*n)+'并追加'+n+'伤害',[17,27,38],' 点附伤',.65,
    n=>'追加'+n+'点伤害。若开枪前目标有盾，再削减最多'+(4*n)+'点盾值，并令非首领停顿0.5秒。',c=>{
      if(c.before.shield>0){
        c.a.shield=Math.max(0,c.a.shield-4*c.v);
        jam(c,c.a,.5);
      }
      return strike(c,c.a,c.v);
    });

  // 印记、生命和元素联动。
  shell('capSip','吮吸',n=>'按实际失血吸取'+n+'%',[8,12,16],'% 吸取',.75,
    (n,lv)=>'按敌人被这枪直接扣掉的生命值回复其'+n+'%，向下取整，最多回'+(lv*2+1)+'点，不计过量伤害。',c=>
      heal(c,Math.min(1+2*c.lv,Math.floor(Math.min(c.before.hp,c.report.damage)*c.v/100))));
  shell('capWarrant','通缉令',n=>'标记残敌，多受'+n+'%伤害',[9,14,19],'% 易伤',.8,
    n=>'标记落点5格内剩余生命比例最低的受伤敌人2.2秒，可选中主目标。它多受'+n+'%伤害并被炮塔优先攻击。同类增伤取最高值。',c=>{
      const b=targets(c,c.a,5,1,t=>t.hp<t.maxHp,t=>t.hp/t.maxHp,true)[0];
      return mark(c,b,2.2,c.v);
    });
  shell('capPin','三棱钉',n=>'同敌3枪引爆，各伤'+n,[23,36,50],' 点/人',0,
    n=>'同一敌人3秒内被触发天赋的枪弹打中3次，就爆炸并清零计数。2格内最近4名敌人各受'+n+'点伤害。',c=>{
      const pins=c.r.notes.pins||(c.r.notes.pins={});
      const times=(pins[c.a.id]||[]).filter(t=>c.s.time-t<=3+eps);
      times.push(c.s.time);
      pins[c.a.id]=times.length===3?[]:times;
      effect(c.s,c.a,'place');
      return times.length<3||area(c,c.a,2,4,c.v);
    });
  shell('capSplit','分流',n=>'转火后追击上个目标'+n+'点',[14,22,31],' 点追击',.3,
    n=>'若2秒内先后对两个不同敌人触发天赋，且两敌相距不超过6格，追击上一名敌人'+n+'点伤害。',c=>{
      if(!c.last||c.s.time-c.last.at>2+eps||c.last.id===c.a.id)return false;
      const b=targets(c,c.a,6,1,t=>t.id===c.last.id)[0];
      return b&&strike(c,b,c.v,c.a,'bounce');
    });
  shell('capRuin','崩解',n=>'追加已损生命的'+n+'%伤害',[4,6,8],'% 已损生命',.45,
    (n,lv)=>'按目标中枪前已损失生命的'+n+'%追加伤害，最多'+(6+lv*12)+'点。',c=>
      strike(c,c.a,Math.min(c.lv*12+6,(c.a.maxHp-c.before.hp)*c.v/100)));
  shell('capScald','火星',n=>'打燃烧敌，群伤'+n,[12,19,27],' 点/人',.65,
    n=>'若目标中枪前已燃烧，3格内最近3名其他敌人各受'+n+'点伤害。',c=>
      c.before.burn&&area(c,c.a,3,3,c.v,null,false));
  shell('capRime','雾凇',n=>'打减速敌，追加'+n,[15,23,32],' 点附伤',.58,
    n=>'若目标中枪前已减速，追加'+n+'点伤害。若还带有寒意，寒意延长0.8秒，剩余最多3秒。',c=>{
      if(!c.before.slow||!strike(c,c.a,c.v))return false;
      if(c.a.chill)c.a.chill.left=Math.min(3,c.a.chill.left+.8);
      return true;
    });
  shell('capAntidote','萃取',n=>'命中毒敌，解毒回血'+n,[3,5,7],' 点治疗',1.25,
    n=>'目标中枪前已中毒或被酸蚀时，清除自己的中毒并回复'+n+'点生命。',c=>{
      if(!(c.before.poison||c.before.acid))return false;
      const d=c.p.debuffs,cleared=d.poison>0;
      d.poison=0;
      if(!d.burn)c.p.dotRemainder=0;
      return heal(c,c.v)||cleared;
    });

  // 方向与队形。局部坐标的 x 轴朝枪口，y 轴朝玩家右侧。
  function along(c,o,b) {
    return (b.x-o.x)*Math.cos(c.angle)+(b.y-o.y)*Math.sin(c.angle);
  }
  function sideways(c,o,b) {
    return (b.y-o.y)*Math.cos(c.angle)-(b.x-o.x)*Math.sin(c.angle);
  }
  shell('capHunter','猎首',n=>'优先追击强敌'+n+'点',[15,24,34],' 点追击',.5,
    n=>'攻击目标5格内最近的精英或首领，造成'+n+'点伤害。没有强敌则改打最近的射击中敌人，均不含主目标。',c=>{
      const b=targets(c,c.a,5,1,t=>strong(t)||t.shot>0,t=>strong(t)?0:1)[0];
      return b&&strike(c,b,c.v,c.a,'pierce');
    });
  shell('capMirror','双翼',n=>'左右各追击1人，伤'+n,[10,16,23],' 点/翼',.47,
    n=>'以弹道为中线，追击落点左右4格内各1名最近敌人，各受'+n+'点伤害。中线上的敌人不受影响。',c=>{
      let hit=false;
      for(const sign of [-1,1]){
        const b=targets(c,c.a,4,1,t=>sideways(c,c.a,t)*sign>eps)[0];
        if(b)hit=strike(c,b,c.v,c.a,'scatter')||hit;
      }
      return hit;
    });
  shell('capCross','十字星',n=>'十字溅射，各伤'+n,[11,17,24],' 点/人',.63,
    n=>'从落点沿地图横纵方向溅射，半宽0.6格、半径4格。十字内最近4名其他敌人各受'+n+'点伤害。',c=>
      area(c,c.a,4,4,c.v,t=>Math.min(Math.abs(t.x-c.a.x),Math.abs(t.y-c.a.y))<=.6,false));
  shell('capFan','鱼尾',n=>'向前扇射，各伤'+n,[12,19,27],' 点/人',.57,
    n=>'从目标沿弹道继续向前扇射，左右各30°、距离5格内最近3名其他敌人各受'+n+'点伤害。',c=>
      area(c,c.a,5,3,c.v,(t,d)=>along(c,c.a,t)>=d*.8660254,false));
  shell('capRear','回防',n=>'反击背后追兵'+n+'点',[19,29,40],' 点追击',.73,
    n=>'攻击自己背后5格内最近的另一名敌人，造成'+n+'点伤害并减速30%持续1秒，首领减速减半。',c=>{
      const b=targets(c,c.p,5,1,t=>along(c,c.p,t)<0)[0];
      return b&&strike(c,b,c.v,c.p,'thorns')&&(chill(c,b,30,1)||b.dead);
    });
  shell('capReturn','折返',n=>'折返贯穿，各伤'+n,[14,22,30],' 点/人',.57,
    n=>'沿主目标到自己的连线折返，半宽0.85格，沿途最多3名其他敌人各受'+n+'点伤害，优先靠近主目标者。',c=>{
      const d=Math.max(.01,c.before.range),dx=(c.a.x-c.p.x)/d,dy=(c.a.y-c.p.y)/d;
      const list=targets(c,c.a,d,3,t=>{
        const x=t.x-c.p.x,y=t.y-c.p.y,k=x*dx+y*dy;
        return k>0&&k<d&&Math.abs(y*dx-x*dy)<=.85&&c.api.visible(c.s.map,c.p,t);
      });
      for(const t of list)strike(c,t,c.v,c.a,'pierce');
      return list.length>0;
    });
  shell('capStorm','风暴眼',n=>'远端落雷，各伤'+n,[12,19,26],' 点/人',.82,
    n=>'在落点5格内最远的另一名敌人处引爆，1.6格内最近3名敌人各受'+n+'点伤害，不含主目标。',c=>{
      const b=targets(c,c.a,5,1,null,(t,d)=>-d)[0];
      return b&&area(c,b,1.6,3,c.v,null,false);
    });
  shell('capSweep','扫堂',n=>'震击身旁，各伤'+n,[13,20,28],' 点/人',.75,
    n=>'震击身边2.5格内最近3名敌人，每人受'+n+'点伤害，主目标在范围内也能受伤。',c=>
      area(c,c.p,2.5,3,c.v));

  // 延时引信、陷阱与追击。延迟攻击使用发射当时记录的坐标。
  shell('capEcho','回响',n=>'延时追击本枪伤害的'+n+'%',[19,28,37],'% 直伤',.7,
    (n,lv)=>'0.4秒后从开枪位置追击仍可见且存活的主目标，追加这枪直接伤害的'+n+'%，最多'+(10+lv*20)+'点。',c=>{
      const n=Math.min(10+c.lv*20,c.report.damage*c.v/100);
      return n>0&&hostile(c,c.a)&&schedule(c,[.4],()=>strike(c,c.a,n,c.muzzle,'pierce'));
    });
  shell('capTwin','双环',n=>'两圈爆炸，各伤'+n,[14,22,31],' 点/人',.96,
    n=>'落点0.2秒后引爆1.5格内圈，0.5秒后引爆1.5至3.5格外圈。每圈最近3名敌人各受'+n+'点伤害，同一敌人只炸1次。',c=>{
      const hit=new Set();
      return schedule(c,[.2,.5],i=>{
        const list=targets(c,c.origin,i?3.5:1.5,3,(t,d)=>!hit.has(t)&&(!i||d>1.5),null,true);
        if(list.length)c.api.boom(c.s,c.origin,i?3.5:1.5);
        for(const b of list){hit.add(b);strike(c,b,c.v,c.origin,'scatter');}
      });
    });
  shell('capMine','埋伏雷',n=>'埋雷3秒，各伤'+n,[21,32,44],' 点/人',1.65,
    n=>'落点布雷3秒，每0.5秒检查一次。其他敌人进入1.3格内就引爆，2.2格内最近4名敌人各受'+n+'点伤害。',c=>{
      let spent=false;
      effect(c.s,c.origin,'place');
      return schedule(c,[.5,1,1.5,2,2.5,3],()=>{
        if(spent||!targets(c,c.origin,1.3,1).length)return;
        spent=true;area(c,c.origin,2.2,4,c.v);
      });
    });
  shell('capAnchor','定锚',n=>'打滞留者'+n+'点并减速',[20,32,45],' 点附伤',.75,
    n=>'0.75秒后若敌人仍在落点0.8格内，追加'+n+'点伤害并减速35%持续1秒。首领减速减半。',c=>
      hostile(c,c.a)&&schedule(c,[.75],()=>{
        if(reach(c,c.origin,c.a,.8)&&strike(c,c.a,c.v,c.origin))chill(c,c.a,35,1);
      }));
  shell('capSilk','绊线',n=>'敌人移开受'+n+'点伤害',[16,26,36],' 点附伤',1.25,
    n=>'1.5秒内每0.25秒检查一次。敌人离开落点至少1格且与落点互相可见时受'+n+'点伤害，非首领再停顿0.4秒。只触发1次。',c=>{
      let spent=false;
      return hostile(c,c.a)&&schedule(c,[.25,.5,.75,1,1.25,1.5],()=>{
        if(!spent&&gap(c.a,c.origin)>=1&&strike(c,c.a,c.v,c.origin,'thorns')){
          spent=true;jam(c,c.a,.4);
        }
      });
    });
  shell('capWatch','警戒哨',n=>'反击蓄力敌人'+n+'点',[17,27,38],' 点反击',1.6,
    n=>'2秒内每0.2秒检查一次。敌人若蓄力或连射，从落点反击'+n+'点伤害并打断非首领0.35秒。只反击1次。',c=>{
      let spent=false;
      return hostile(c,c.a)&&schedule(c,[.2,.4,.6,.8,1,1.2,1.4,1.6,1.8,2],()=>{
        if(!spent&&charged(c.a)&&strike(c,c.a,c.v,c.origin,'chain')){
          spent=true;jam(c,c.a,.35);
        }
      });
    });
  shell('capAfter','余震',n=>'死亡余震，各伤'+n,[16,25,35],' 点/人',.94,
    n=>'1秒后若目标已经阵亡，它倒下处3格内最近4名其他敌人各受'+n+'点伤害。',c=>
      schedule(c,[1],()=>{if(c.a.dead)area(c,c.a,3,4,c.v,null,false);}));
  shell('capShock','震荡针',n=>'追加'+n+'，击败则震邻敌',[15,24,33],' 点附伤',.64,
    n=>'追加'+n+'点伤害。若这枪直接击败目标，改为震击2.5格内最近2名其他敌人，各造成'+n+'点伤害。',c=>
      c.direct?area(c,c.a,2.5,2,c.v,null,false):strike(c,c.a,c.v));

  // 牵制。停顿与攻击延后不影响首领，减速沿用首领折半规则。
  shell('capMute','消音',n=>'敌人出手延后'+n+'秒',[.3,.45,.6],' 秒延后',1.35,
    n=>'目标的攻击冷却增加'+n+'秒，保留已蓄力的进度。首领和自爆兵免疫。',c=>{
      if(!hostile(c,c.a)||!vulnerable(c.a)||c.a.kind==='bomber')return false;
      c.a.cd+=c.v;effect(c.s,c.a,'block');return true;
    });
  shell('capStop','麻醉',n=>'打断并停顿'+n+'秒',[.25,.39,.55],' 秒停顿',1.55,
    n=>'打断目标蓄力或连射，使其停止行动'+n+'秒。首领免疫。',c=>jam(c,c.a,c.v));
  shell('capPanic','惊群',n=>'打断邻敌'+n+'秒',[.35,.5,.7],' 秒停顿',1.2,
    n=>'打断目标4格内最近3名正蓄力或连射的其他敌人，使其停顿'+n+'秒。首领免疫。',c=>{
      const list=targets(c,c.a,4,3,b=>vulnerable(b)&&charged(b));
      for(const b of list)jam(c,b,c.v);
      return list.length>0;
    });
  shell('capGlue','捕虫胶',n=>'敌人减速'+n+'%',[30,41,52],'% 减速',.68,
    n=>'目标减速'+n+'%持续1秒，疾行兵、无人机和自爆兵改为持续2.8秒。首领减速减半。',c=>
      chill(c,c.a,c.v,['runner','drone','bomber'].includes(c.a.kind)?2.8:1));
  shell('capMist','雾弹',n=>'冰雾令邻敌减速'+n+'%',[21,30,39],'% 减速',1.42,
    n=>'存活的目标每0.5秒放出冰雾，共3次。它身边2.5格内最近3名其他敌人减速'+n+'%持续1.3秒，首领减速减半。',c=>
      hostile(c,c.a)&&schedule(c,[.5,1,1.5],()=>{
        if(hostile(c,c.a))for(const b of targets(c,c.a,2.5,3))chill(c,b,c.v,1.3);
      }));
  shell('capHaze','遮目',n=>'远敌出手延后'+n+'秒',[.4,.6,.8],' 秒延后',1.6,
    n=>'自己4至9格内攻击冷却最短的2名敌人，攻击延后'+n+'秒。不含首领、自爆兵和主目标。',c=>{
      const list=targets(c,c.p,9,2,(b,d)=>d>=4&&vulnerable(b)&&b.kind!=='bomber',b=>b.cd);
      for(const b of list){b.cd+=c.v;c.api.arc(c.s,'thorns',c.p,b);}
      return list.length>0;
    });
  shell('capWire','导电盾',n=>'打盾放电，各伤'+n,[20,31,43],' 点/人',.66,
    n=>'若目标中枪前有盾，它4格内最近2名其他敌人各受'+n+'点伤害并减速25%持续1.5秒，首领减速减半。',c=>{
      if(!c.before.shield)return false;
      const list=targets(c,c.a,4,2);
      for(const b of list){strike(c,b,c.v,c.a,'chain');chill(c,b,25,1.5);}
      return list.length>0;
    });
  shell('capSap','拆弹线',n=>'打断自爆兵'+n+'秒',[.6,.9,1.2],' 秒停顿',1.35,
    n=>'打断身边5格内最近2名已点燃引信的自爆兵，使其停顿'+n+'秒，可选中主目标。',c=>{
      const list=targets(c,c.p,5,2,b=>b.kind==='bomber'&&b.charge>0,null,true);
      for(const b of list)jam(c,b,c.v);
      return list.length>0;
    });

  // 生存补给。回血与护甲分开结算，护甲总量不超过 50。
  shell('capSeal','隔热层',n=>'灭火并补'+n+'甲',[4,7,10],' 点护甲',1.5,
    n=>'若自己正在燃烧，自动灭火并恢复'+n+'点护甲。不解除中毒和缓速。',c=>{
      const d=c.p.debuffs;
      if(!c.before.burning)return false;
      d.burn=0;if(!d.poison)c.p.dotRemainder=0;
      armor(c,c.v);return true;
    });
  shell('capShell','应急甲',n=>'无甲时补'+n+'甲',[4,7,10],' 点护甲',2.3,
    n=>'若开枪前自己没有护甲，立即恢复'+n+'点护甲。',c=>c.before.armor===0&&armor(c,c.v));
  shell('capHeart','急救包',n=>'低血量时回血'+n+'点',[7,11,15],' 点治疗',2.5,
    n=>'若开枪前自己的生命不超过上限35%，立即回复'+n+'点生命。',c=>c.before.health<=c.p.maxHp*.35&&heal(c,c.v));
  shell('capTonic','温泉水',n=>'回血3次，每次'+n+'点',[1,2,3],' 点/次',2.15,
    n=>'在0.5、1和1.5秒后各回复'+n+'点生命。满血时跳过该次治疗。',c=>
      schedule(c,[.5,1,1.5],()=>heal(c,c.v)));
  shell('capWard','满溢',n=>'回血'+n+'点，满血补甲',[3,5,7],' 点恢复',1.95,
    n=>'若开枪前满血则恢复'+n+'点护甲，否则回复'+n+'点生命。溢出的治疗不转为护甲。',c=>
      c.before.health===c.p.maxHp?armor(c,c.v):heal(c,c.v));
  shell('capTrade','硬糖',n=>'受伤后补'+n+'甲并削盾',[4,7,10],' 点护甲',1.75,
    n=>'若受伤后不超过1秒且护甲未满，恢复'+n+'点护甲。若目标有盾，再削减最多'+n+'点盾值。',c=>{
      if(c.s.time-c.p.hurtAt>1+eps||!armor(c,c.v))return false;
      if(c.a.shield>0)c.a.shield=Math.max(0,c.a.shield-c.v);
      return true;
    });
  shell('capBloom','渔获',n=>'远距击败掉鱼，回血'+n,[5,8,11],' 点治疗',1.4,
    n=>'直接击败距离至少5格的目标，就在自己脚下留下小鱼干。4秒内拾取回复'+n+'点生命，满血不捡。',c=>{
      if(!c.direct||c.before.range<5)return false;
      c.s.drops.push({kind:'fish',x:c.p.x,y:c.p.y,life:4,heal:c.v});return true;
    });
  shell('capBravery','搏命',n=>'贴身击败，生命护甲各+'+n,[3,5,7],' 点/项',1.8,
    n=>'若直接击败3格内的目标，立即回复'+n+'点生命和'+n+'点护甲。',c=>{
      if(!c.direct||c.before.range>3)return false;
      const gained=heal(c,c.v);return armor(c,c.v)||gained;
    });

  // 枪械协作。仅处理常规库存，返匣只能从该枪备弹划转。
  const otherGun=p=>p.slots[window.Sim.weapons[p.weapon].slot==='primary'?'secondary':'primary'];
  function stock(c,id,n,load) {
    const pile=c.p.stock[id];
    if(!pile||id==='rocket'||id==='launcher'||!capacity(c.p,id))return false;
    if(load){
      const amount=Math.min(n,pile.reserve,capacity(c.p,id)-pile.ammo);
      if(amount<=0)return false;
      pile.ammo+=amount;pile.reserve-=amount;
    }else pile.reserve+=n;
    effect(c.s,c.p,'place');return true;
  }
  shell('capFeeder','副送弹',n=>'给另一把枪装'+n+'发',[2,4,6],' 发装填',.72,
    n=>'若手持主枪就为副枪装弹，手持副枪则为主枪装弹。从对应备弹装入最多'+n+'发，不含火箭筒。',c=>
      stock(c,otherGun(c.p),c.v,true));
  shell('capSupply','战利匣',n=>'直接击败补'+n+'发备弹',[2,3,5],' 发备弹',.75,
    n=>'这枪直接击败主目标时，为当前枪增加'+n+'发备弹。',c=>c.direct&&stock(c,c.p.weapon,c.v,false));
  shell('capSight','阻尼器',n=>'累积后坐降低'+n+'%',[35,55,75],'% 消减',.42,
    n=>'当前枪累积的后坐力降低'+n+'%，使下一枪散布更小。',c=>{
      if(!(c.p.bloom>0))return false;
      c.p.bloom*=1-c.v/100;effect(c.s,c.p,'cleanse');return true;
    });
  shell('capCool','速栓',n=>'下枪等待缩短'+n+'%',[14,21,28],'% 缩短',.68,
    n=>'到下一次开火的剩余等待时间缩短'+n+'%，只影响本次间隔。',c=>{
      if(!(c.p.cd>0))return false;
      c.p.cd*=1-c.v/100;effect(c.s,c.p,'pulse');return true;
    });
  shell('capCache','储粮',n=>'备弹不足补'+n+'发',[2,4,6],' 发备弹',2.8,
    n=>'若当前枪的备弹不足半个弹匣，立即增加'+n+'发备弹。',c=>
      c.p.reserve<capacity(c.p)/2&&stock(c,c.p.weapon,c.v,false));
  shell('capFill','压簧',n=>'末发后自动装'+n+'发',[1,2,3],' 发装填',1.1,
    n=>'若这枪刚好打空弹匣，0.3秒后从这把枪的备弹装入最多'+n+'发。换枪仍生效，短炮最多装1发。',c=>{
      const id=c.p.weapon,n=id==='shorty'?1:c.v;
      return c.report.empty&&schedule(c,[.3],()=>stock(c,id,n,true));
    });
  shell('capGlide','风箱',n=>'移动命中给另枪补'+n+'发',[1,2,3],' 发备弹',1.25,
    n=>'若在地面跑动，为另一把已装备的常规枪增加'+n+'发备弹，不含火箭筒。',c=>
      !c.p.jump&&c.p.moving>.22&&stock(c,otherGun(c.p),c.v,false));
  shell('capRoulette','幸运轮',n=>'暴击消除后坐并装'+n+'发',[1,2,3],' 发装填',.6,
    n=>'若本枪暴击，清空累积后坐力并从当前枪备弹装入最多'+n+'发。短炮最多装1发。',c=>{
      if(!c.report.crit)return false;
      c.p.bloom=0;stock(c,c.p.weapon,c.p.weapon==='shorty'?1:c.v,true);
      return true;
    });

  // 工程联动。先核实已有装置，不能凭空授予扳手、塔或额外地雷。
  function towers(c,o,r,match) {
    if(!c.s.eng)return [];
    return c.s.eng.towers.filter(t=>t.hp>0&&(!match||match(t))&&reach(c,o,t,r))
      .sort((x,y)=>gap(o,x)-gap(o,y));
  }
  function shorten(c,e,key) {
    if(!e||!(e[key]>0))return false;
    e[key]=Math.max(0,e[key]-c.v);
    effect(c.s,c.p,'place');return true;
  }
  shell('capClock','上弦',n=>'炮塔提前'+n+'秒行动',[.12,.2,.3],' 秒提前',.85,
    n=>'使6格内最近1座正在冷却的可见地面塔，攻击或治疗的剩余等待缩短'+n+'秒。',c=>
      shorten(c,towers(c,c.p,6,t=>t.cd>0)[0],'cd'));
  shell('capBeacon','施工灯',n=>'造塔加快'+n+'秒',[.4,.65,.9],' 秒提前',.95,
    n=>'若有炮塔等待部署或重建，下一座炮塔的施工时间缩短'+n+'秒。',c=>
      c.s.eng&&c.s.eng.queue.length&&shorten(c,c.s.eng,'buildCd'));
  shell('capPatch','铆钉雨',n=>'修复3塔，各回'+n+'耐久',[7,11,16],' 耐久/座',1.1,
    n=>'修复目标5格内最近3座可见的受损地面塔，每座恢复'+n+'点耐久。已毁塔无法修复。',c=>{
      const list=towers(c,c.a,5,t=>t.hp<t.maxHp).slice(0,3);
      for(const t of list){c.api.arc(c.s,'mend',c.a,t);t.hp=Math.min(t.maxHp,t.hp+c.v);}
      return list.length>0;
    });
  shell('capOrbiter','引力弹',n=>'浮游炮追加'+n+'伤害',[12,19,27],' 点追击',.58,
    n=>'若已有浮游炮，且它能看见射程内的目标，就补射'+n+'点伤害，不影响原来的开火间隔。',c=>{
      const orb=c.s.eng&&c.s.eng.orbiter;
      return orb&&reach(c,orb,c.a,orb.range)&&strike(c,c.a,c.v,orb,'chain');
    });
  shell('capThorns','塔刺',n=>'两塔补射，各伤'+n,[8,13,19],' 点/座',.85,
    n=>'目标5格内最近2座可见的非医疗地面塔各补射1次，对目标各造成'+n+'点伤害。',c=>{
      const list=towers(c,c.a,5,t=>t.kind!=='medic').slice(0,2);
      if(!hostile(c,c.a))return false;
      for(const t of list)strike(c,c.a,c.v,t,'thorns');
      return list.length>0;
    });
  shell('capFuse','踩雷区',n=>'雷区敌人减速'+n+'%',[29,41,54],'% 减速',1,
    n=>'每枚就绪地雷使2.5格内最近2名敌人减速'+n+'%持续1.5秒，不消耗地雷。多雷不叠加，首领减速减半。',c=>{
      const seen=new Set();
      if(c.s.eng)for(const m of c.s.eng.mines){
        if(m.arm>0)continue;
        for(const b of targets(c,m,2.5,2,null,null,true))seen.add(b);
      }
      for(const b of seen)chill(c,b,c.v,1.5);
      return seen.size>0;
    });
  shell('capBase','维护站',n=>'医疗塔旁补'+n+'甲',[3,5,7],' 点护甲',1.4,
    n=>'自己4格内有可见的存活医疗塔时，恢复'+n+'点护甲，不影响塔的治疗间隔。',c=>
      towers(c,c.p,4,t=>t.kind==='medic').length&&armor(c,c.v));
  shell('capPulse','充能片',n=>'装置冷却缩短'+n+'秒',[.35,.55,.75],' 秒提前',1.1,
    n=>'已拥有的脉冲环、护盾电池和折光盾，剩余冷却各缩短'+n+'秒。已就绪的装置不额外储存次数。',c=>{
      let used=false;
      const e=c.s.eng;
      for(const id of ['pulse','battery','aegis']){
        if(e&&e.levels[id]&&shorten(c,e,id+'Cd'))used=true;
      }
      return used;
    });

  // 部位、距离与姿态。每枚弹只读这枪的主命中部位。
  shell('capSkull','礼花',n=>'爆头溅射，各伤'+n,[10,16,23],' 点/人',.6,
    n=>'若本枪击中头部，碎片追击目标4格内最近4名其他敌人，各受'+n+'点伤害。无人机机体不触发。',c=>
      c.report.zone==='head'&&area(c,c.a,4,4,c.v,null,false));
  shell('capFoot','锁踝',n=>'打脚停顿'+n+'秒',[.3,.46,.62],' 秒停顿',1.1,
    (n,lv)=>'命中非首领的脚部使其停顿'+n+'秒。其他部位改为减速'+(15+lv*10)+'%持续1秒。首领只减速'+((15+lv*10)/2)+'%持续1秒。',c=>
      c.report.zone==='feet'&&vulnerable(c.a)?jam(c,c.a,c.v):chill(c,c.a,15+c.lv*10,1));
  shell('capChest','胸针',n=>'打身体转移'+n+'点盾',[4,7,10],' 点护甲',1,
    n=>'若打中身体且目标还有盾，将最多'+n+'点盾值转成自己的护甲。转移量不超过可补的护甲。',c=>{
      if(c.report.zone!=='body'||!(c.a.shield>0))return false;
      const n=Math.min(c.a.shield,c.v,50-c.p.armor);
      if(!armor(c,n))return false;
      c.a.shield-=n;return true;
    });
  shell('capRange','测距弹',n=>'每整格追加'+n+'点',[2,3,4],' 点/整格',.52,
    n=>'按你与目标的距离，每满1格追加'+n+'点伤害，最多计算9格，不足1格无附加伤害。',c=>
      strike(c,c.a,c.v*Math.min(9,Math.floor(c.before.range))));
  shell('capFlank','背刺',n=>'正面追加'+n+'，绕后翻倍',[11,17,24],' 点基础附伤',.57,
    n=>'正面命中追加'+n+'点伤害。侧后方命中追加'+(n*2)+'点伤害，并使敌人受到的伤害增加10%，持续1.5秒。',c=>{
      if(!strike(c,c.a,c.v*(c.before.flank?2:1)))return false;
      if(c.before.flank)mark(c,c.a,1.5,10);
      return true;
    });
  shell('capViper','空投',n=>'跳射时震地，各伤'+n,[17,26,36],' 点/人',.7,
    n=>'人在空中时，0.3秒后在开枪时脚下的位置震地，3格内最近3名敌人各受'+n+'点伤害。',c=>
      c.p.jump>0&&schedule(c,[.3],()=>area(c,c.muzzle,3,3,c.v)));
  shell('capTap','聚光',n=>'站定开镜，追加敌血量'+n+'%',[8,13,18],'% 最大生命',.82,
    (n,lv)=>'若在地面站定且开镜，追加目标最大生命的'+n+'%伤害，最多'+(lv*12+8)+'点。',c=>
      grounded(c.p)&&c.before.zoom&&strike(c,c.a,Math.min(c.lv*12+8,c.a.maxHp*c.v/100)));
  shell('capHull','防空针',n=>'打无人机，连电'+n+'点',[18,27,38],' 点附伤',.75,
    n=>'若击中无人机机体，追加'+n+'点伤害并使其停顿0.6秒。3格内最近2架其他无人机也各受'+n+'点伤害。',c=>{
      if(c.report.zone!=='hull')return false;
      jam(c,c.a,.6);
      const hit=strike(c,c.a,c.v);
      return area(c,c.a,3,2,c.v,b=>b.kind==='drone',false)||hit;
    });

  // 强化枪之间的配合。未强化的射击不计入下列计数，也不打断连段。
  const follows=(c,t)=>c.last&&c.s.time-c.last.at<=t+eps;
  shell('capCombo','四拍鼓',n=>'每4次震场，各伤'+n,[25,39,54],' 点/人',0,
    n=>'本波每第4次触发天赋的射击，身边5格内最近4名敌人各受'+n+'点伤害。不限时间间隔。',c=>
      c.r.roundCount[c.id]%4===0&&area(c,c.p,5,4,c.v));
  shell('capRun','磨牙',n=>'连打同敌，每层伤'+n,[6,10,14],' 点/层',0,
    n=>'每次追加'+n+'点伤害。1秒内连续对同一敌人触发天赋，每次多叠1层，首枪1层，最多3层，换敌或超时重计。',c=>{
      const notes=c.r.notes;
      notes.grind=follows(c,1)&&c.last.id===c.a.id?Math.min(3,(notes.grind||0)+1):1;
      return strike(c,c.a,c.v*notes.grind);
    });
  shell('capFlip','换位弹',n=>'切瞄准追击'+n+'点',[19,29,40],' 点追击',.35,
    n=>'若距上次触发天赋不超过2秒，且两枪开镜状态不同，落点5格内生命比例最低的另一名敌人受'+n+'点伤害。',c=>{
      if(!follows(c,2)||c.last.zoom===c.before.zoom)return false;
      const b=targets(c,c.a,5,1,null,t=>t.hp/t.maxHp)[0];
      return b&&strike(c,b,c.v,c.a,'bounce');
    });
  shell('capTempo','蓄电池',n=>'蓄电后追加'+n+'并消后坐',[21,33,46],' 点附伤',0,
    n=>'本波首次触发或距上次触发天赋至少2秒，目标追加'+n+'点伤害，并清空当前枪累积后坐力。',c=>{
      if(c.last&&c.s.time-c.last.at<2-eps)return false;
      c.p.bloom=0;strike(c,c.a,c.v,c.p,'chain');return true;
    });
  shell('capKill','连斩',n=>'上次直击击败，群伤'+n,[19,30,42],' 点/人',0,
    n=>'若上次触发天赋的枪弹直接击败敌人且距今不超过2.5秒，落点2.5格内最近3名敌人各受'+n+'点伤害。',c=>
      follows(c,2.5)&&c.last.direct&&area(c,c.a,2.5,3,c.v));
  shell('capSpark','孤火',n=>'落单蓄能，每层伤'+n,[11,17,24],' 点/层',0,
    n=>'若目标3格内无其他敌人，蓄1层，最多3层。有其他敌人时消耗全部层数，每层对最近2名其他敌人各造成'+n+'点伤害。',c=>{
      const notes=c.r.notes,list=targets(c,c.a,3,2);
      if(!list.length){
        notes.spark=Math.min(3,(notes.spark||0)+1);effect(c.s,c.p,'battery');return true;
      }
      if(!notes.spark)return false;
      for(const b of list)strike(c,b,c.v*notes.spark,c.a,'chain');
      notes.spark=0;return true;
    });
  shell('capSwitch','接力棒',n=>'换枪时给旧枪装'+n+'发',[2,3,5],' 发装填',.5,
    n=>'若2秒内上次触发天赋用的是另一把枪，就从旧枪备弹装入最多'+n+'发，并清空当前枪累积后坐力。',c=>{
      if(!follows(c,2)||c.last.weapon===c.p.weapon)return false;
      c.p.bloom=0;stock(c,c.last.weapon,c.v,true);return true;
    });
  shell('capShift','变距',n=>'拉远补'+n+'甲，靠近伤'+(3*n),[5,8,11],' 点护甲',.95,
    n=>'若2秒内也触发过天赋，本枪射程比上次远至少3格时恢复'+n+'点护甲，近至少3格时追加'+(3*n)+'点伤害。',c=>{
      if(!follows(c,2))return false;
      const diff=c.before.range-c.last.range;
      return diff>=3?armor(c,c.v):diff<=-3&&strike(c,c.a,c.v*3);
    });

  // 战场资源与特殊状态。
  shell('capMagnet','鱼线',n=>'吸回'+n+'格内补给',[3,4.5,6],' 格牵引',1.5,
    n=>'拉回自己'+n+'格内最近的1包可见弹药或1条小鱼干，正常结算拾取，满血不捡鱼。',c=>{
      let chosen=null,best=c.v;
      for(const d of c.s.drops){
        if(!['ammo','fish'].includes(d.kind)||!reach(c,c.p,d,best))continue;
        const distance=gap(c.p,d);
        if(distance<.1)continue;
        best=distance;chosen=d;
      }
      if(!chosen)return false;
      c.api.arc(c.s,'mend',chosen,c.p);
      chosen.x=c.p.x;chosen.y=c.p.y;return true;
    });
  shell('capPreserve','保鲜袋',n=>'掉落延长'+n+'秒',[2,4,6],' 秒保留',1.4,
    n=>'落点5格内可见的弹药包和小鱼干各延长'+n+'秒保留时间。每件掉落每波只延长一次。',c=>{
      let changed=false;
      for(const d of c.s.drops){
        if(d.preserved||!['ammo','fish'].includes(d.kind)||!reach(c,c.a,d,5))continue;
        d.preserved=true;d.life+=c.v;changed=true;effect(c.s,d,'place');
      }
      return changed;
    });
  shell('capFrozen','冻雨',n=>'时停追击，各伤'+n,[15,24,34],' 点/人',.57,
    n=>'时停期间，身边8格内当前生命值最低的3名其他敌人各受'+n+'点伤害。',c=>{
      if(!(c.s.freeze>0))return false;
      const list=targets(c,c.p,8,3,null,t=>t.hp);
      for(const b of list)strike(c,b,c.v,c.p,'scatter');
      return list.length>0;
    });
  shell('capHome','据点',n=>'守起点震击，各伤'+n,[15,24,33],' 点/人',.86,
    n=>'若自己在开波起点2格内，从起点震击4格内最近3名可见敌人，各受'+n+'点伤害。',c=>
      inCamp(c.r,c.p)&&area(c,{x:c.r.homeX,y:c.r.homeY},4,3,c.v));
  shell('capBeaconShot','追光',n=>'标记引来反射，每束伤'+n,[18,28,40],' 点/束',.85,
    n=>'若目标中枪前已有易伤标记，从它3格内最近2名其他敌人处各反射1束光，主目标每束受'+n+'点伤害。',c=>{
      if(!c.before.bell||!hostile(c,c.a))return false;
      const list=targets(c,c.a,3,2);
      for(const b of list)strike(c,c.a,c.v,b,'bounce');
      return list.length>0;
    });
  shell('capDispel','祛障',n=>'解自身缓速，敌减速'+n+'%',[33,46,59],'% 减速',1.8,
    n=>'若自己正被减速，解除缓速并让仍存活的目标减速'+n+'%持续2秒，首领减速减半。',c=>{
      if(!c.before.slowed)return false;
      c.p.debuffs.slow=0;chill(c,c.a,c.v,2);effect(c.s,c.p,'cleanse');return true;
    });
  shell('capPack','破围',n=>'被围时敌出手延后'+n+'秒',[.35,.5,.65],' 秒延后',1.85,
    n=>'若自己3格内有至少2名可见活敌，使其中最近4名非首领的攻击延后'+n+'秒，并各造成6点伤害。',c=>{
      if(targets(c,c.p,3,2,null,null,true).length<2)return false;
      const list=targets(c,c.p,3,4,vulnerable,null,true);
      for(const b of list){b.cd+=c.v;strike(c,b,6,c.p,'thorns');}
      return list.length>0;
    });
  shell('capDuel','角斗',n=>'仅剩一敌时追击'+n+'点',[16,25,35],' 点附伤',.58,
    n=>'若场上只剩主目标，追加'+n+'点伤害。它是精英或首领时，下次开火提前0.2秒，最多缩短剩余间隔的一半。',c=>{
      if(c.s.actors.some(b=>indirect(c.s,c.a,b))||!strike(c,c.a,c.v))return false;
      if(strong(c.a))c.p.cd-=Math.min(.2,c.p.cd*.5);
      return true;
    });
  const roundOrder=Object.create(null);
  Object.keys(round).forEach((id,i)=>{roundOrder[id]=i;});
  function apply(s,a,damage,api,group) {
    const r=s.rogue,p=s.player;
    if(!r||!r.armed||!r.prev||!a||r.prev.shot!==p.lastShot||r.prev.target!==a.id||
        s.mode!=='survival'||s.phase!=='fight'||p.dead)return;
    r.armed=false;
    const shells=r.pending;
    r.pending=[];
    const before=r.before,report=p.lastShot,last=r.lastProc;
    const direct=!!report.directKill;
    const origin=point(a),muzzle=point(p),angle=p.a;
    for(const id of shells){
      const row=extra[id];
      if(!row){if(applyOne(s,a,damage,api,group,id))report.applied.push(id);continue;}
      if(s.time+eps<r.roundAt[id])continue;
      const lv=r.levels[id],v=round[id][2][lv-1];
      const c={s,r,p,a,api,group,id,lv,v,damage,before,report,last,direct,origin,muzzle,angle};
      r.roundCount[id]=(r.roundCount[id]||0)+1;
      if(row.fire(c)){
        report.applied.push(id);
        r.roundAt[id]=s.time+row.cd;
      }
    }
    r.lit=r.lit.concat(report.applied);
    r.lastProc={at:s.time,id:a.id,range:before.range,zoom:before.zoom,weapon:p.weapon,direct};
    r.before=null;
  }
  function applyOne(s,a,damage,api,group,id) {
    const r=s.rogue,p=s.player;
    if(!owns(round,id)||!r.levels[id])return;
    const lv=r.levels[id],value=round[id][2][lv-1];
    if(id==='bounce') {
      let target=null;
      for(const b of s.actors) {
        if(!indirect(s,a,b,group)||api.dist(a,b)>5||!api.visible(s.map,a,b))continue;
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
    } else if(id==='fish'&&p.lastShot.directKill&&s.time>=r.fishAt){
      r.fishAt=s.time+.9;
      s.drops.push({kind:'fish',x:a.x,y:a.y,life:7,heal:value});
    } else if(id==='bell'&&!a.dead){
      for(const other of s.actors)if(other!==a&&other.marks&&other.marks.bell){
        delete other.marks.bell;
        refreshMark(other);
      }
      setMark(a,'bell',3,value/100);
    } else if(id==='fuse'){
      r.bombs.push({actor:a,life:.55,power:value});
      a.fuseGlow=.55;
    } else if(id==='recycle'){
      const w=window.Sim.weapons[p.weapon];
      const count=Math.max(0,Math.min(p.reserve,capacity(p)-p.ammo,w.pellets?1:value));
      p.reserve-=count;p.ammo+=count;
      return count>0;
    } else if(id==='pierce')return penetrate(s,a,damage,value,api,group);
    else if(id==='shatter'&&!a.dead){
      effect(s,a,'shatter');
      if(a.shield>0)a.shield=Math.max(0,a.shield-value*3);
      api.hit(s,a,value*(a.kind==='boss'||a.kind==='elite'?2:1));
    } else if(id==='acid'&&!a.dead)corrode(s,a,value);
    else if(id==='cleanse')return purify(s,value,lv);
    else if(id==='mend')return repair(s,value,lv,api);
    else if(id==='scatter')return fragments(s,a,value,api,group);
    else return false;
    return true;
  }
  function tick(s,dt,api){
    const r=s.rogue;
    if(!r||!r.prev||s.mode!=='survival'||s.phase!=='fight'||s.player.dead||!(dt>0))return;
    r.quiet=Math.min(.4,r.quiet+dt);
    if(!s.player.jump)r.airShot=false;
    if(r.focus&&s.time-r.lastHit>1.20000001)r.focus=0;
    if(r.corroding.length)corrosion(s,dt,api);
    if(r.queue.length)later(s);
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
        if(a.dead||a.team===s.player.team||api.dist(a,b.actor)>2.5||!api.visible(s.map,b.actor,a))continue;
        api.hit(s,a,b.power);
      }
    }
  }
  function end(s) {
    const r=s.rogue;
    for(const a of r.corroding)a.acid=0;
    r.prev=null;r.armed=false;r.pending=[];r.queue=[];
    r.before=r.lastProc=null;r.notes={};r.roundCount={};
    r.corroding=[];r.bombs=[];r.charges=0;r.lastReload=-10;r.flash=0;r.breakUntil=0;
    s.drops=s.drops.filter(d=>d.kind!=='fish');
  }
  const tips={};
  for(const id of Object.keys(skill).concat(Object.keys(round)))tips[id]=explain(id,1);
  window.Rogue={skill,round,info,explain,tips,hint,limit,loadout,init,acquire,grant,select,begin,motion,shot,reloaded,slow,interrupt,extendMark,timers,apply,tick,end};
}());
