// 生存首领共用一套蓄力、释放和收招流程。预警和命中判定都读取世界坐标，暂停不依赖墙钟。
(function(){
  'use strict';
  const defs={
    rhino:{name:'铁甲犀',skill:'破阵冲锋',color:'#ff774e',desc:'锁定直线高速冲撞',second:'重新瞄准再冲一次',tip:'向侧面闪开，防第二撞',
      guard:{name:'铁壁',percent:30,life:.6,hint:'冲锋起步减伤 30%，至多 0.6 秒'},
      range:7,stop:1.4,wind:.84,cool:1.28},
    bear:{name:'熔炉熊',skill:'熔星炮',color:'#ffa42d',desc:'炮击地面并点燃目标',second:'横排三炮同时落地',tip:'沿炮线前后跑出火圈',
      guard:{name:'炉甲',percent:25,life:.55,hint:'蓄力末 0.55 秒减伤 25%'},
      range:11,stop:5,wind:1.05,cool:1.25},
    owl:{name:'霜翼鸮',skill:'寒光束',color:'#59e6ff',desc:'锁定光束命中减速',second:'光束横扫两条边线间',tip:'远离光束，横扫时找掩体',
      guard:{name:'冰镜',percent:20,life:.64,hint:'二阶段横扫 0.64 秒内减伤 20%'},
      range:12,stop:5.2,wind:.82,cool:1.05},
    wolf:{name:'雷牙狼',skill:'雷鸣环',color:'#bda0ff',desc:'向外释放贴地电环',second:'连续释放两道电环',tip:'电环接近时起跳',
      range:8,stop:2.4,wind:.64,cool:.72},
    frog:{name:'毒沼蛙',skill:'毒沼',color:'#9eef48',desc:'留下持续伤人的毒池',second:'毒池持续向外扩大',tip:'离开绿圈，别走回头路',
      range:9,stop:3.3,wind:.78,cool:.55},
    queen:{name:'蜂后',skill:'蜂群齐射',color:'#ffdb49',desc:'扇形射出三枚蜂刺',second:'五枚蜂刺覆盖更宽',tip:'穿过蜂刺空隙或躲在塔后',
      range:11,stop:4,wind:.7,cool:.85}
  };
  // 第二套动作沿用同一张预警表。数值与特效均以实际轨迹为准。
  const alternates={
    rhino:{skill:'裂地重踏',tip:'跳过冲击环',second:'两道冲击环',wind:.88},
    bear:{skill:'焚城火浪',tip:'起跳越过火环',second:'双环命中点燃',wind:1.02},
    owl:{skill:'冰晶坠落',tip:'离开冰圈，避免减速',second:'十字冰阵',wind:1.12},
    wolf:{skill:'电光突进',tip:'向侧面闪开雷牙',second:'突进后追加一次',wind:.86},
    frog:{skill:'毒针连射',tip:'钻过弹幕间隙',second:'七枚带毒飞针',wind:.91},
    queen:{skill:'蜂巢空袭',tip:'沿侧方离开轰炸区',second:'纵向五连轰炸',wind:1.06}
  };
  const ids=Object.keys(defs);
  for(const id of ids)defs[id].alt=alternates[id];
  const dash=t=>t.alt?t.id==='wolf':t.id==='rhino';
  const eps=1e-8;
  const gap=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
  const direction=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
  const point=(a,angle,d)=>({x:a.x+Math.cos(angle)*d,y:a.y+Math.sin(angle)*d});
  const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));

  // 选择下一位的唯一入口。只消耗本局首领序列，相邻首领不重复。
  function draw(b) {
    b.seed=(b.seed+0x9e3779b9)>>>0;
    let n=Math.imul(b.seed^(b.seed>>>16),0x7feb352d);
    n=Math.imul(n^(n>>>15),0x846ca68b);
    const pool=ids.filter(id=>id!==b.last);
    return pool[Math.floor(((n^(n>>>16))>>>0)/4294967296*pool.length)];
  }
  function init(s) {
    if(s.mode!=='survival'||s.bosses)return;
    const b=s.bosses={seed:(s.seed^0x63b82d77)>>>0,wave:0,next:'',last:'',owner:null,
      marks:[],flash:0,attack:null,follow:0};
    b.next=draw(b);
  }
  function peek(s) {
    return s.mode==='survival'&&s.bosses?s.bosses.next:'';
  }
  function end(s) {
    const b=s.bosses;
    if(!b)return;
    if(b.owner!==null && s.actors){
      const owner=s.actors.find(a=>a.id===b.owner);
      if(owner)owner.charge=0;
    }
    b.owner=null;b.marks=[];b.flash=b.follow=0;b.attack=null;
  }
  function spawn(s,a) {
    const b=s.bosses;
    if(!b||s.mode!=='survival'||s.wave<=0||s.wave%5||a.kind!=='boss'||a.dead)return '';
    if(b.wave===s.wave)return a.bossId||'';
    end(s);
    b.cycle=0;b.wave=s.wave;b.last=b.next;b.next=draw(b);b.owner=a.id;
    a.bossId=b.last;a.stage=1;a.charge=0;
    // 沿用敌方冷却时钟。首领初次攻击另有可见的蓄力，缩短开场空等。
    a.cd=Math.min(a.cd||0,.45);
    return a.bossId;
  }
  function phase(s,a) {
    const b=s.bosses;
    if(!b||!a.bossId||a.id!==b.owner||b.wave!==s.wave)return false;
    if(a.dead||a.hp<=0){a.charge=0;end(s);return false;}
    if(a.stage!==1||a.hp*2>a.maxHp)return false;
    // 即时换招，移除旧攻击。没有无敌帧，治疗回到半血以上也不回退。
    a.stage=2;a.charge=0;a.shot=0;a.cd=Math.max(a.cd,.24);
    b.cycle=0;b.marks=[];b.follow=0;b.attack=null;b.flash=1.5;
    return true;
  }

  // 护盾依附本轮攻击。打断、转阶或收招会同步撤盾，时停不会单独消耗盾的时间。
  function guard(s,a) {
    const b=s.bosses,t=b&&b.attack;
    if(!t||!a||a.dead||a.id!==b.owner||t.id!==a.bossId)return null;
    if(t.alt)return null;
    const g=defs[t.id].guard;
    if(!g||t.id==='owl'&&!t.second)return null;
    if(t.id==='bear'){
      if(t.launched)return null;
      return {spec:g,active:a.charge<=g.life+eps,left:Math.min(g.life,a.charge)};
    }
    if(t.launched&&t.age>=g.life-eps)return null;
    return {spec:g,active:!!t.launched,left:t.launched?g.life-t.age:g.life};
  }
  function mitigate(s,a,n) {
    if(s.clearing||n<=0)return n;
    const shield=guard(s,a);
    return shield&&shield.active?Math.max(1,Math.round(n*(100-shield.spec.percent)/100)):n;
  }

  function segmentDistance(p,x,y,tx,ty) {
    const dx=tx-x,dy=ty-y;
    const m=clamp(((p.x-x)*dx+(p.y-y)*dy)/Math.max(eps,dx*dx+dy*dy),0,1);
    return Math.hypot(p.x-x-m*dx,p.y-y-m*dy);
  }
  // 直线的终点停在首面墙前。活动弹道还会按实际经过的路径复查。
  function ray(s,api,origin,angle,len) {
    const end=point(origin,angle,len);
    if(api.visible(s.map,origin,end))return end;
    let near=0,far=len;
    for(let i=0;i<11;i++) {
      const d=(near+far)/2;
      if(api.visible(s.map,origin,point(origin,angle,d)))near=d;
      else far=d;
    }
    return point(origin,angle,near);
  }
  function mark(id,shape,from,to,radius,width,seconds,state='warn') {
    return {id,shape,state,x:from.x,y:from.y,tx:to.x,ty:to.y,radius,width,left:seconds,duration:seconds};
  }
  function aim(s,a,api,ctx) {
    const b=s.bosses,p=s.player,id=a.bossId,d=defs[id],second=a.stage===2;
    const follow=second&&b.follow>0;
    const alt=follow?id==='wolf':b.cycle%2===1;
    const wind=(follow ? .54 : alt?d.alt.wind:d.wind)*clamp(.6+.4*ctx.ai.reaction,.82,1.14);
    const angle=direction(a,p);
    const attack=b.attack={id,angle,second,follow,alt,hit:false,origin:{x:a.x,y:a.y},age:0};
    b.follow=0;a.charge=wind;a.a=angle;
    const lines=(arcs,length,width)=>arcs.map(delta=>mark(id,'line',a,
      ray(s,api,a,angle+delta,length),0,width,wind));
    if(alt){
      if(id==='wolf'){
        b.marks=lines([0],Math.min(9.5,gap(a,p)+1.85),.52);
      }else if(id==='rhino'||id==='bear'){
        attack.reach=Math.min(13,gap(a,p)+2.2);
        b.marks=[mark(id,'ring',a,a,.65,.24,wind)];
      }else if(id==='frog'){
        b.marks=lines((second?[-3,-2,-1,0,1,2,3]:[-2,-1,0,1,2]).map(i=>i*.235),d.range,.24);
      }else{
        const ice=id==='owl';
        const offsets=ice?(second?[[0,0],[0,1.9],[0,-1.9],[1.9,0],[-1.9,0]]:[[0,0]]):
          (second?[0,1,-1,2,-2]:[0,1,-1]).map(i=>[i*1.85,0]);
        b.marks=offsets.map(v=>point(point(p,angle,v[0]),angle+Math.PI/2,v[1]))
          .filter(c=>api.visible(s.map,a,c))
          .map(c=>mark(id,'disc',c,c,ice?1.4:1.11,0,wind));
      }
      for(const m of b.marks)m.alt=true;
    }else if(id==='rhino'){
      b.marks=lines([0],Math.min(8.2,gap(a,p)+1.35),.59);
    }else if(id==='bear'){
      const salvo=second?[0,-1.65,1.65]:[0];
      b.marks=salvo.map(offset=>point(p,angle+Math.PI/2,offset))
        .filter(pos=>api.visible(s.map,a,pos)).map(pos=>mark(id,'disc',pos,pos,1.18,0,wind));
    }else if(id==='owl'){
      b.marks=lines(second?[-.16,.16]:[0],d.range,.37);
    }else if(id==='wolf'){
      attack.reach=Math.min(9,gap(a,p)+1.55);
      b.marks=[mark(id,'ring',a,a,.66,.23,wind)];
    }else if(id==='frog'){
      b.marks=[mark(id,'disc',p,p,1.16,0,wind)];
    }else {
      b.marks=lines(second?[-.34,-.17,0,.17,.34]:[-.2,0,.2],d.range,.29);
    }
  }
  function release(s,a,ctx,api) {
    const b=s.bosses,t=b.attack;
    t.launched=true;a.shot=.16;
    const activate=(m,life)=>{
      m.state='live';m.left=m.duration=life;
    };
    if(t.alt&&(t.id==='rhino'||t.id==='bear')){
      t.travel=t.reach/(t.id==='bear'?5.6:6.1);
      activate(b.marks[0],t.travel);
      if(t.second)b.marks.push(Object.assign(mark(t.id,'ring',t.origin,t.origin,.65,.24,.92),{alt:true}));
    }else if(t.alt&&(t.id==='owl'||t.id==='queen')){
      for(const m of b.marks)activate(m,.34);
    }else if(dash(t)){
      const m=b.marks[0];
      m.speed=t.alt?clamp(10.5*ctx.speed,8,15):clamp(8.5*ctx.speed,6.2,13);
      m.speed*=api.paceScale||1;
      activate(m,Math.hypot(m.tx-a.x,m.ty-a.y)/m.speed+.05);
    }else if(t.id==='bear'){
      for(const m of b.marks)activate(m,.26);
    }else if(t.id==='owl'){
      b.marks.length=1;activate(b.marks[0],t.second ? .64 : .29);
    }else if(t.id==='wolf'){
      t.travel=t.reach/5.35;
      activate(b.marks[0],t.travel);
      if(t.second)b.marks.push(mark(t.id,'ring',t.origin,t.origin,.66,.23,.85));
    }else if(t.id==='frog'&&!t.alt){
      t.tick=0;activate(b.marks[0],2.85);
    }else{
      for(const m of b.marks){
        m.shape='orb';m.radius=m.width;
        m.speed=(t.second?6.5:5.6)*ctx.ai.speed;
        activate(m,Math.hypot(m.tx-m.x,m.ty-m.y)/m.speed);
      }
    }
  }
  // 正面直击可由沿途的炮塔拦截。落地爆炸、毒池和电环从实际效果中心检查遮挡。
  function damage(s,a,api,t,origin,ratio,direct,effect,seconds) {
    const p=s.player;
    if(t.hit||p.dead||!api.visible(s.map,origin,p))return;
    t.hit=true;
    const n=Math.max(1,Math.round(a.damage*ratio));
    if(direct&&api.block(s,a,n))return;
    api.strike(s,a,p,n);
    if(effect&&!p.dead)p.debuffs[effect]=Math.max(p.debuffs[effect]||0,seconds);
  }
  // 不能等犀牛已经跑过炮塔才检查射线。求本帧线段上玩家与所有炮塔的首次接触顺序。
  function intercept(s,a,api,t,m,x,y,power) {
    if(!api.hurtTower||!s.eng||!s.eng.towers.length)return false;
    const len=Math.hypot(m.x-x,m.y-y);
    if(len<=eps)return false;
    const u=(m.x-x)/len,v=(m.y-y)/len,isDash=dash(t);
    function contact(target,r) {
      const px=target.x-x,py=target.y-y,along=px*u+py*v;
      const disc=r*r-(px*v-py*u)**2;
      return disc<0||along<0?Infinity:Math.max(0,along-Math.sqrt(disc));
    }
    let first=Math.min(len,contact(s.player,m.width)),tower=null;
    for(const item of s.eng.towers) {
      const d=contact(item,item.radius+(isDash?a.radius:.08));
      if(d>first||!api.visible(s.map,m,item))continue;
      first=d;tower=item;
    }
    if(!tower)return false;
    m.left=0;
    if(isDash){a.x=x+u*first;a.y=y+v*first;}
    // 同一轮扇形蜂刺能被同一座塔连续挡下，但耐久只扣一次。
    const key=tower.x+','+tower.y;
    if(!t.blocked)t.blocked=[];
    if(!t.blocked.includes(key)){
      t.blocked.push(key);
      api.hurtTower(s,tower,Math.max(1,Math.round(a.damage*power)));
    }
    return true;
  }
  // 按真实位移做连续碰撞。冲锋使用角色半径和原移动函数；蜂刺只飞到墙前。
  function travel(s,a,m,t,dt,api) {
    const isDash=dash(t),body=isDash?a:m;
    const x=body.x,y=body.y,dx=m.tx-x,dy=m.ty-y;
    const d=Math.hypot(dx,dy),f=Math.min(1,m.speed*dt/Math.max(eps,d));
    if(isDash){
      api.move(s.map,a,dx*f,dy*f);
      m.x=a.x;m.y=a.y;
      if(Math.hypot(a.x-x-dx*f,a.y-y-dy*f)>eps)m.left=0;
    }else{
      m.x+=dx*f;m.y+=dy*f;
    }
    if(d<=m.speed*dt+eps)m.left=0;
    if(!api.visible(s.map,t.origin,m)){m.left=0;return;}
    const power=t.alt&&t.id==='frog'?.64:isDash?(t.follow ? .8 : 1.12):(t.second?1.05:.85);
    if(intercept(s,a,api,t,m,x,y,power))return;
    if(segmentDistance(s.player,x,y,m.x,m.y)<=m.width) {
      damage(s,a,api,t,m,power,true,t.alt&&t.id==='frog'?'poison':'',1.6);
      m.left=0;
    }
  }
  function impact(s,a,api,t,m,dt) {
    const p=s.player,second=t.second;
    if(t.alt&&m.shape==='disc'){
      if(t.age<=eps&&gap(p,m)<=m.radius)damage(s,a,api,t,m,.95,false,t.id==='owl'?'slow':'',1.8);
    }else if(t.alt&&m.shape==='ring'){
      m.radius=t.reach*(1-m.left/m.duration);
      if(!m.hit&&Math.abs(gap(p,m)-m.radius)<=m.width&&p.jump<=.12){
        t.hit=false;
        damage(s,a,api,t,m,second?.62:.86,false,t.id==='bear'?'burn':'',1.15);
        m.hit=t.hit;
      }
    }else if(dash(t)||m.shape==='orb') {
      travel(s,a,m,t,dt,api);
    }else if(t.id==='bear'){
      if(t.age<=eps && gap(p,m)<=m.radius)damage(s,a,api,t,m,second ? .88 : .82,false,'burn',second?2:1.4);
    }else if(t.id==='owl'){
      const angle=t.angle+(second ? .32*(1-m.left/m.duration)-.16 : 0);
      const end=ray(s,api,m,angle,defs.owl.range);
      m.tx=end.x;m.ty=end.y;a.a=angle;
      if(segmentDistance(p,m.x,m.y,m.tx,m.ty)<=m.width)
        damage(s,a,api,t,m,second?1:.9,true,'slow',second?2.1:1.6);
    }else if(t.id==='wolf'){
      m.radius=t.reach*(1-m.left/m.duration);
      if(!m.hit && Math.abs(gap(p,m)-m.radius)<=m.width && p.jump<=.12){
        t.hit=false;
        damage(s,a,api,t,m,second ? .66 : .92,false);
        m.hit=t.hit;
      }
    }else if(t.id==='frog'){
      m.radius=1.16+(second?1.28*(1-m.left/m.duration):0);
      t.tick-=dt;
      if(t.tick<=eps){
        t.tick+=.75;t.hit=false;
        if(gap(p,m)<=m.radius)damage(s,a,api,t,m,.27,false,'poison',1.45);
      }
    }
  }
  function recover(s,a,ctx,interrupted) {
    const b=s.bosses,t=b.attack;
    b.attack=null;b.marks=[];a.charge=0;
    if(!interrupted&&dash(t)&&t.second&&!t.follow) {
      b.follow=1.4;a.cd=.22;
    }else{
      if(!interrupted||t.follow)b.cycle++;
      a.cd=(interrupted ? .64 : defs[t.id].cool)*ctx.ai.interval;
    }
  }
  function execute(s,a,dt,api,ctx) {
    const b=s.bosses,t=b.attack;
    const jam=a.jammed>0;
    if(jam&&(!t.launched||dash(t)||(t.id==='owl'&&!t.alt))){
      recover(s,a,ctx,true);return;
    }
    if(!t.launched){
      a.charge=Math.max(0,a.charge-dt);
      for(const m of b.marks)m.left=a.charge;
      if(a.charge>eps)return;
      a.charge=0;
      release(s,a,ctx,api);
      if(window.Sim&&window.Sim.onSound)window.Sim.onSound(dash(t)?'blade':b.marks[0].shape==='disc'?'detonation':b.marks[0].shape==='ring'?'freeze':'launcher');
      dt=0;
    }
    t.age+=dt;
    for(let i=b.marks.length-1;i>=0;i--){
      const m=b.marks[i];
      m.left=Math.max(0,m.left-dt);
      if(m.state==='warn'){
        if(m.left>eps)continue;
        m.state='live';m.left=m.duration=t.travel;
      }
      impact(s,a,api,t,m,dt);
      // 反伤可在 strike 内部立即切到二阶段、击败首领或结束整场。
      if(b.attack!==t||ended(s,a))return;
      if(m.left<=eps)b.marks.splice(i,1);
    }
    if(!b.marks.length)recover(s,a,ctx,false);
  }
  function ended(s,a){return a.dead||a.hp<=0||s.player.dead;}
  // 未见目标且没有在途攻击时返回 false，复用原士兵的听声、巡逻和寻路。
  function step(s,a,dt,api,ctx) {
    const b=s.bosses;
    if(!b||!a.bossId||a.id!==b.owner||b.wave!==s.wave)return false;
    if(s.phase!=='fight'||s.freeze>0||!(dt>0))return true;
    if(ended(s,a)){end(s);return true;}
    phase(s,a);
    b.flash=Math.max(0,b.flash-dt);b.follow=Math.max(0,b.follow-dt);
    const p=s.player;
    if(ctx.seen){a.scan=null;api.report(s,a,p);}
    if(b.attack){execute(s,a,dt,api,ctx);return true;}
    if(a.jammed>0)return true;
    if(!ctx.seen)return false;
    const spec=defs[a.bossId],d=gap(a,p);
    if(ctx.ready&&d<=spec.range&&a.cd<=eps) {
      aim(s,a,api,ctx);
    }else{
      const stop=Math.max(1.1,spec.stop-ctx.ai.push*.38);
      if(d>stop)api.advance(s,a,p,ctx.speed*dt,null);
      a.a=direction(a,p);
    }
    return true;
  }
  window.Bosses={defs,ids,init,peek,spawn,phase,guard,mitigate,step,end};
}());
