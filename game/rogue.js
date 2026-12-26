// 生存天赋。选项使用独立的局内随机流，按一次扳机射击结算，与绘制帧率、弹丸数量无关。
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
  function init(s) {
    s.rogue={ levels:{}, last:{}, offers:{skill:[],round:[]}, credits:{skill:0,round:0},
      equipped:{skill:'',round:''}, seed:(s.seed^0x7f244071)>>>0, granted:0, procs:0 };
  }
  function offer(r,kind) {
    const pool=Object.keys(pools[kind]).filter(id=>!(r.levels[id]>=3));
    if(!pool.length) r.credits[kind]=0;
    const pick=[];
    while(pool.length && pick.length<3) {
      r.seed=(Math.imul(1664525,r.seed)+1013904223)>>>0;
      pick.push(pool.splice(Math.floor(pool.length*r.seed/4294967296),1)[0]);
    }
    r.offers[kind]=pick;
  }
  function open(s) {
    const r=s.rogue;
    if(!r || s.phase!=='buy'||r.granted>=s.wave) return;
    r.granted=s.wave;
    for(const kind of ['skill','round']) {
      const remaining=Object.keys(pools[kind]).reduce((n,id)=>n+3-(r.levels[id]||0),0);
      r.credits[kind]=Math.min(remaining,r.credits[kind]+1);
      if(r.credits[kind]&&!r.offers[kind].length)offer(r,kind);
    }
  }
  function select(s,action,id) {
    const r=s.rogue, kind=group(id);
    if(!kind||!r||s.mode!=='survival'||s.phase!=='buy'||s.player.dead)return '';
    const before=r.levels[id]||0;
    if(action==='learn'){
      if(!r.credits[kind]||!r.offers[kind].includes(id)||before>=3)return '';
      r.levels[id]=before+1;
      r.credits[kind]--;
      r.last[kind]=r.offers[kind];
      r.offers[kind]=[];
      if(r.credits[kind])offer(r,kind);
    } else if(action!=='equip'||!before||r.equipped[kind]===id)return '';
    r.equipped[kind]=id;
    return (action==='equip'?'已装备 ':before?'升级并装备 ':'学会并装备 ')+pools[kind][id][0]+' Lv.'+r.levels[id];
  }
  function begin(s) {
    const r=s.rogue;
    r.streak=0;
    r.lastHit=-10;
    r.target=-1;
    r.focus=0;
    r.avengedAt=s.player.hurtAt;
    r.airShot=false;
    r.mendAt=r.cleanAt=0;
    r.corroding=[];
    r.ready=0;
    r.quiet=.4;
    r.fishAt=0;
    r.bombs=[];
    r.flash=0;
  }
  function reloaded(s) {
    s.rogue.loaded=s.player.weapon;
    s.rogue.charges=2;
  }
  const cooldown={hunt:.65,skate:.9,rescue:1,pinpoint:.55,tail:.6,scope:.85};
  const tips={
    pinpoint:'命中头部或无人机机体，冷却 0.55 秒',
    tail:'开火前弹匣剩末 1/4，向上取整，冷却 0.6 秒',
    focus:'1.2 秒内连续命中同一敌人，每两枪触发',
    reprisal:'受伤后 1.6 秒内首次命中，打空不消耗',
    scope:'开镜命中至少 6 格外目标，冷却 0.85 秒',
    leap:'腾空后命中，落地重置，每跳一次',
    pierce:'沿弹道击穿身后 6 格内的一个敌人',
    shatter:'额外拆盾 3 倍数值，对精英和首领附伤翻倍',
    acid:'持续 3 秒，每半秒结算，重复命中续时',
    cleanse:'削减燃烧、中毒和缓速，无异常时每秒最多补甲一次',
    mend:'修复 6 格内残塔，没塔可修则回血，间隔 0.7 秒',
    scatter:'碎片追击 3.5 格内最多三个邻近敌人'
  };
  const tailLimit=p=>Math.ceil(window.Sim.weapons[p.weapon].mag/4);
  const counter=(s,r,p)=>p.hurtAt>r.avengedAt&&s.time-p.hurtAt<=1.60000001;
  function hint(s) {
    const r=s.rogue,p=s.player;
    if(!r)return '';
    const id=r.equipped.skill;
    if(!owns(tips,id))return '';
    if(s.time+1e-8<r.ready)return '冷却';
    if(id==='pinpoint')return '瞄头';
    if(id==='tail')return p.ammo>0&&p.ammo<=tailLimit(p)?'就绪':'末'+tailLimit(p)+'发';
    if(id==='focus')return (r.focus%2)+'/2';
    if(id==='reprisal')return counter(s,r,p)?'就绪':'待反击';
    if(id==='scope')return p.zoom?'6格外':'开镜';
    return r.airShot?'待落地':p.jump>=.12?'就绪':'跳起';
  }
  function triggered(s,a,id,zone,primed,changed,refit) {
    const p=s.player,r=s.rogue;
    if(s.time+1e-8<r.ready)return false;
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
  // 每枪在射线聚合后只调用一次，落空也会消耗伏击与回膛。
  function shot(s,a,zone) {
    const p=s.player, r=s.rogue, id=r.equipped.skill, shell=r.equipped.round;
    const age=s.time-r.lastHit;
    const primed=r.quiet>=.4-1e-8;
    r.quiet=0;
    const refit=r.loaded===p.weapon && r.charges>0;
    if(refit) r.charges--;
    r.streak=a ? 1+(age<=2.50000001 ? r.streak : 0) : 0;
    const changed=a && age<=1.20000001 && r.target>=0 && r.target!==a.id;
    r.focus=a ? 1+(age<=1.20000001&&r.target===a.id?r.focus:0) : 0;
    r.lastHit=a ? s.time : -10;
    r.target=a ? a.id : -1;
    if(!a||!id) return 1;
    if(!triggered(s,a,id,zone||p.lastShot.zone,primed,changed,refit))return 1;
    r.ready=s.time+(cooldown[id]||0);
    r.procs++;
    r.flash=.45;
    p.lastShot.talent=id;
    p.lastShot.round=shell;
    const core=s.bounty ? window.Bounty.level(s,'core') : 0;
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
    const r=s.rogue, id=r.equipped.round, p=s.player;
    if(!id)return;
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
    r.corroding=[];r.bombs=[];r.charges=0;r.flash=0;r.breakUntil=0;
    s.drops=s.drops.filter(d=>d.kind!=='fish');
  }
  window.Rogue={skill,round,info,tips,hint,init,open,select,begin,shot,reloaded,slow,interrupt,timers,apply,tick,end};
}());
