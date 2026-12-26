// 生存天赋。选项使用独立的局内随机流，按一次扳机射击结算，与绘制帧率、弹丸数量无关。
(function () {
  'use strict';
  const skill = {
    ambush: ['伏击', '停火 0.4 秒后的第一枪', [35,55,75]],
    triple: ['三连', '连续命中，每第三枪', [40,65,90]],
    hunt:   ['追猎', '1.2 秒内换目标命中', [30,45,60]],
    skate:  ['游击', '移动命中 · 间隔 0.9 秒', [24,38,52]],
    refit:  ['回膛', '换弹后前两枪', [38,60,85]],
    rescue: ['救急', '3 格内命中 · 间隔 1 秒', [36,56,76]]
  };
  const round = {
    bounce: ['跳弹', '追击附近残敌', [45,65,85], '% 伤害'],
    ice:    ['冰爪', '打断蓄力 · 减速', [30,40,50], '%'],
    fish:   ['小鱼干', '击杀掉鱼 · 回血', [5,8,12], ' 点'],
    bell:   ['猫铃', '引导集火 · 易伤', [12,20,28], '%'],
    fuse:   ['焰芯', '延时爆炸 · 范围伤害', [22,36,50], ' 点'],
    recycle:['弹匣回收', '从备弹装入', [1,2,3], ' 发']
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
  // 每枪在射线聚合后只调用一次，落空也会消耗伏击与回膛。
  function shot(s,a) {
    const p=s.player, r=s.rogue, id=r.equipped.skill, shell=r.equipped.round;
    const age=s.time-r.lastHit, ready=s.time+1e-8>=r.ready;
    const primed=r.quiet>=.4-1e-8;
    r.quiet=0;
    const refit=r.loaded===p.weapon && r.charges>0;
    if(refit) r.charges--;
    r.streak=a ? 1+(age<=2.50000001 ? r.streak : 0) : 0;
    const changed=a && age<=1.20000001 && r.target>=0 && r.target!==a.id;
    r.lastHit=a ? s.time : -10;
    r.target=a ? a.id : -1;
    if(!a||!id) return 1;
    const trigger=id==='ambush' ? primed : id==='triple' ? r.streak%3===0 :
      id==='hunt' ? changed&&ready : id==='skate' ? p.moving>.22&&ready :
      id==='refit' ? refit : ready&&Math.hypot(a.x-p.x,a.y-p.y)<=3;
    if(!trigger)return 1;
    r.ready=s.time+({hunt:.65,skate:.9,rescue:1}[id]||0);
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
  function apply(s,a,damage,api,group) {
    const r=s.rogue, id=r.equipped.round, p=s.player;
    if(!id)return;
    const value=round[id][2][r.levels[id]-1];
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
    }
  }
  function tick(s,dt,api){
    const r=s.rogue;
    r.quiet=Math.min(.4,r.quiet+dt);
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
    r.bombs=[];r.charges=0;r.flash=0;r.breakUntil=0;
    s.drops=s.drops.filter(d=>d.kind!=='fish');
  }
  window.Rogue={skill,round,info,init,open,select,begin,shot,reloaded,slow,interrupt,timers,apply,tick,end};
}());
