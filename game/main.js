(function () {
  'use strict';
  const $=id=>document.getElementById(id);
  const config={mode:'survival',map:'dock',size:5,bioSize:12,side:'attack',difficulty:'normal'};
  const root=$('root'), battle=$('battle'), home=$('home');
  if (!document.createElement('canvas').getContext('2d') || !window.Art || !window.Maps || !window.Textures || !window.Sim || !window.UIArt ||
      !window.View || !window.Controls || !window.Screens || !window.Ranks || !window.ShopView || !window.Workshop || !window.RogueArt || !window.Growth || !window.Engineer || !window.Bounty || !window.Rogue ||
      !window.Bosses || !window.BossArt || !window.Treasures || !window.Evolution || !window.Market || !window.Gadgets ||
      !window.EvoArt || !window.GadgetArt || !window.TalentArt ||
      !window.Keymap || !window.Editor || !window.PadLayout || !window.Interlude ||
      !window.Achievements || !window.Charms) {
    $('loading').disabled=false;
    $('loading').textContent='资源加载失败，请点击重试';
    $('loading').addEventListener('click',()=>location.reload());
    return;
  }
  if (!window.Sfx) {
    const silent=function(){};
    window.Sfx={play:silent,unlock:silent,enabled:()=>false,toggle:silent};
    home.querySelector('.sound').hidden=true;
  }
  let s=null, demo=null, last=0, raf=0, accumulator=0, tick=0, lastInput={}, width=0, height=0;
  let quality=270, slow=0, warm=0, stable=0, head=0, safe=0, left=0, right=0, hidden=false;
  const step=1/60;
  function safeArea() {
    const el=document.createElement('div');
    el.style.cssText='position:fixed;visibility:hidden;'+['top','right','bottom','left'].map(side=>
      'padding-'+side+':var(--safe-area-inset-'+side+', env(safe-area-inset-'+side+',0px))').join(';');
    root.appendChild(el);
    const style=getComputedStyle(el);
    const vals=['Top','Right','Bottom','Left'].map(side=>parseFloat(style['padding'+side])||0);
    root.removeChild(el);
    head=vals[0];right=vals[1];safe=vals[2];left=vals[3];
  }
  let viewportVersion=0;
  async function hostWindow(seq) {
    const api=window.xhs && window.xhs.miniTool;
    if (!api || !api.getWindowInfo) return;
    try {
      const version=await Ranks.version();
      if(version<9490 || seq!==viewportVersion) return;
      const info=await api.getWindowInfo(), area=info.safeArea||{}, buttons=info.menuButtons||{};
      if(seq!==viewportVersion || document.hidden) return;
      const valid=r=>r && r.width>0 && r.height>0 && r.bottom>0;
      const rects=valid(buttons.capsule)?[buttons.capsule]:[buttons.me,buttons.share,buttons.back];
      head=Math.max(head,area.top||0);
      rects.filter(valid).forEach(r=>{head=Math.max(head,r.bottom);});
      if (area.left) left=Math.max(left,area.left);
      if (area.right) right=Math.max(right,innerWidth-area.right);
      if (area.bottom) safe=Math.max(safe,innerHeight-area.bottom);
      layout();
    } catch(e) { /* Browser and older clients use CSS safe areas. */ }
  }
  function layout() {
    if(document.hidden || !(innerWidth>0 && innerHeight>0) || !Number.isFinite(innerWidth/innerHeight)) return;
    const vertical=innerWidth<innerHeight;
    const onField=!!s || Editor.opened();
    // 分屏和侧栏会让桌面视口变成竖长。只有竖握的触屏才需要交换游戏坐标轴。
    const touchOnly=matchMedia('(pointer:coarse)').matches && !matchMedia('(any-hover:hover)').matches;
    const host=!!(window.xhs && window.xhs.miniTool);
    const turn=vertical && (host || (touchOnly && (innerWidth<=1024 || innerWidth<innerHeight*.85)));
    width=turn?innerHeight:innerWidth; height=turn?innerWidth:innerHeight;
    // 从大厅到战场使用同一横屏坐标系。CSS 的 orientation 只反映画面旋转之前的窗口。
    const landscape=width>=height;
    root.classList.remove('boot');
    root.classList.toggle('rotated',turn);
    root.classList.toggle('portrait',!landscape);
    root.classList.toggle('landscape',landscape);
    root.classList.toggle('wide',width>=1.4*height);
    root.classList.toggle('compact',landscape && height<=540);
    root.classList.toggle('short',landscape && height<=360);
    root.style.width=width+'px';root.style.height=height+'px';
    const top=turn?right:head, bottom=turn?left:safe;
    root.style.setProperty('--head',top+'px');root.style.setProperty('--safe',bottom+'px');
    root.style.setProperty('--left',(turn?head:left)+'px');root.style.setProperty('--right',(turn?safe:right)+'px');
    const l=turn?head:left,r=turn?safe:right;
    const w=Math.max(1,width-l-r), h=Math.max(1,height-top-bottom);
    const u=onField?Math.min(w/1430,h/900):landscape?Math.min(w/1600,h/900):Math.min(w/800,h/1130);
    document.documentElement.style.fontSize=Math.max(.14,u)+'px';
    Controls.resize(width,height,turn);
    if(onField) Editor.resize({w:w,h:h,left:l,top:top,height:height,rotated:turn,u:Math.max(.14,u)});
    if (s) paint(true);
    else if(demo) {View.draw(demo,width,height,false,false,270);Screens.update(demo,false,true);}
  }
  function resize() {
    const seq=++viewportVersion;
    Controls.reset(); safeArea();layout();hostWindow(seq);
  }
  function playing(){return !!s && !Screens.current() && s.phase!=='end' && !Sim.frozen(s);}
  function active(){return playing() || (s && Screens.current()==='shop' && s.phase==='buy' && !Sim.frozen(s));}
  function paint(force) {
    View.draw(s,width,height,lastInput.aim,!!(lastInput.forward||lastInput.right),quality);
    Screens.update(s,lastInput.aim,force);
  }
  function start() {
    Interlude.cancel();
    const size=config.mode==='bio'?config.bioSize:config.size;
    s=Sim.create(config.mode,config.map,size,config.side,undefined,config.difficulty);
    lastInput={};quality=270;slow=0;warm=stable=0;tick=0;
    Screens.close(); Controls.reset();
    home.hidden=true; battle.hidden=false;
    layout();
    wake();
  }
  function lobby() {
    Interlude.cancel();
    s=null;Controls.reset();Screens.close();
    home.hidden=false; battle.hidden=true;layout();stop();
  }
  function toggleSound() {
    Sfx.toggle();
    const el=home.querySelector('.sound');
    el.dataset.ui=Sfx.enabled()?'sound':'mute';
    el.setAttribute('aria-label',Sfx.enabled()?'关闭音效':'开启音效');
    UIArt.populate(home.querySelector('.tools'));
    if(Screens.current()==='pause') Screens.pause(s,Sfx.enabled());
  }
  function settings() {
    if(Editor.opened() || (s && Screens.current()!=='pause')) return;
    Controls.reset();stop();
    if(!s) demo=Sim.create('survival','dock',5,'attack',741,'normal');
    home.hidden=true;battle.hidden=false;
    Editor.open(()=>{
      Controls.reset();demo=null;
      if(s) Screens.pause(s,Sfx.enabled());
      else {home.hidden=false;battle.hidden=true;}
      layout();
    });
    layout();
  }
  function back() {
    const shown=Screens.current();
    if (shown==='level') return;
    if (shown==='manual') {
      if(manualOrigin==='shop')return Screens.shop(s);
      if(manualOrigin==='pause')return Screens.pause(s,Sfx.enabled());
    }
    if (!shown && s) return command('pause');
    if (shown==='ranks') {
      if (s && s.phase==='end') return Screens.end(s);
      if (Screens.rankOrigin()==='setup') return Screens.setup(config);
      return Screens.close();
    }
    if (shown==='end') return lobby();
    if (shown==='intel') return s?Screens.pause(s,Sfx.enabled()):Screens.setup(config);
    if (shown==='rewards') return s?Screens.pause(s,Sfx.enabled()):Screens.close();
    if (shown==='build') return Screens.pause(s,Sfx.enabled());
    if (shown==='help' && Screens.fromPause() && s) return Screens.pause(s,Sfx.enabled());
    if (shown==='shop' && s && Sim.frozen(s)) Sim.closeShop(s);
    Screens.close();Controls.reset();
    if(s) {lastInput={};paint(true);wake();}
  }
  let manualOrigin='';
  function command(which) {
    if(Interlude.active()) return;
    const shown=Screens.current();
    if(shown==='level')return;
    if(which==='manual'&&s&&s.mode==='survival'){
      manualOrigin=shown;
      stop();Screens.manual(s);return;
    }
    if(which==='back') back();
    if(which==='settings') return settings();
    if(which==='ranks') Screens.ranks(config.difficulty,shown);
    if(which==='rewards') Screens.rewards();
    if(which==='intel') Screens.intel(s,config.difficulty);
    if(which==='help') Screens.help(!!s);
    if(which==='sound') toggleSound();
    if(which==='home') lobby();
    if(which==='start') start();
    if (!s) return;
    if(which==='pause' && !Sim.frozen(s) && (!shown || shown==='shop')) {
      Controls.reset();Screens.pause(s,Sfx.enabled());stop();
    } else if(which==='build' && shown==='pause' && s.mode==='survival') {
      Screens.build(s);
    } else if(which==='shop') {
      if(shown==='shop') back();
      else if(!shown && Sim.canBuy(s)) Screens.shop(s);
    }
  }
  function chooseHero(id) {
    if(s && Screens.current()==='awakening' && Sim.awaken(s,id)) back();
  }
  function chooseMutation(id) {
    if(s && Screens.current()==='mutation' && Sim.chooseMutation(s,id)) back();
  }
  function showMutations() {
    stop();lastInput={};paint(true);Screens.mutation();
  }
  function reward(id){
    if(!s||Screens.current()!=='level'||!Sim.claim(s,id))return;
    if(s.xp.choices.length)return Screens.level(s);
    Screens.close();Controls.reset();lastInput={};paint(true);wake();
  }
  function heroKey(e) {
    if(Screens.current()==='level'&&!e.defaultPrevented&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&/^(Digit|Numpad)[123]$/.test(e.code)){
      e.preventDefault();
      reward(s.xp.choices[Number(e.code.slice(-1))-1].id);return;
    }
    const mutation=Screens.current()==='mutation';
    if((!mutation && Screens.current()!=='awakening') || e.defaultPrevented || e.isComposing ||
        e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
    if(!/^(Digit|Numpad)[12]$/.test(e.code)) return;
    e.preventDefault();
    if(mutation) return chooseMutation(e.code.endsWith('1')?'sprint':'guard');
    chooseHero(e.code.endsWith('1')?'launcher':'blade');
  }
  function click(e) {
    if(Interlude.active()) return;
    const el=e.target.closest('button');
    if(!el||el.disabled||el.dataset.act) return;
    Sfx.unlock();Sfx.play('click');
    if(el.closest('#configurator')) return Editor.action(el);
    if(Editor.opened()) return;
    if(el.dataset.reward) return reward(el.dataset.reward);
    if(el.dataset.manual && s && Screens.current()==='manual')return Screens.manual(s,el.dataset.manual);
    if(el.dataset.mode) {
      config.mode=el.dataset.mode;config.map=config.mode==='bomb'?'mill':'dock';
      Screens.setup(config);
    } else if(el.dataset.rank) Screens.rankAction(el.dataset.rank);
    else if(el.dataset.awaken) chooseHero(el.dataset.awaken);
    else if(el.dataset.mutation) chooseMutation(el.dataset.mutation);
    else if(el.dataset.charm) Screens.rewards(Number(el.dataset.charm));
    else if(el.dataset.wear) Achievements.equip(Number(el.dataset.wear));
    else if(el.dataset.intel) Screens.intel(s,config.difficulty,el.dataset.intel);
    else if(el.dataset.enemy) Screens.describe(el.dataset.enemy);
    else if(el.dataset.choice) Screens.choose(el,config);
    else if(el.dataset.read && s && Sim.frozen(s)){
      const enlarged=el.closest('.shopBench').classList.toggle('reading');
      el.setAttribute('aria-expanded',String(enlarged));
      el.querySelector('i').textContent=enlarged?'收起':'放大';
    }
    else if(el.dataset.carry&&s&&s.phase==='buy'&&s.mode==='bomb'&&!s.attack){
      const choice=el.dataset.carry;
      if(choice==='list')Screens.shop(s,'点击任意队员即可交接','carrier');
      else if(choice==='cancel')Screens.shop(s);
      else if(Sim.passPack(s,Number(choice)))Screens.shop(s,Sim.carrier(s)===s.player?'你携带装置':'装置已交给 '+Sim.carrier(s).callsign);
    }
    else if(el.dataset.pin && s && s.phase==='buy') Screens.shop(s,Sim.buy(s,'lock:'+el.dataset.pin));
    else if(el.dataset.shelf && s && s.phase==='buy') Screens.shop(s,'',el.dataset.shelf);
    else if(el.dataset.detail && s && s.phase==='buy') {
      $('shopInfo').textContent=Workshop.detail(s,el.dataset.detail);
    } else if(el.dataset.good && s && s.phase==='buy') {
      const id=el.dataset.good, msg=Sim.buy(s,id);
      Screens.shop(s,msg);Screens.update(s,false,true);
    } else if(el.dataset.log && s && s.mode==='survival' && Screens.current()==='build') {
      const dest=el.dataset.log;
      Screens.build(s,dest!=='base',dest.startsWith('items-')?Number(dest.slice(6)):0);
    }
    else if(el.classList.contains('sound')) toggleSound();
    else command(el.dataset.cmd || (el.id==='buy'?'shop':el.id));
  }
  function advance(dt) {
    accumulator+=dt;
    // RAF 时间戳以毫秒取整时会在 16/17 ms 间交替，容忍不足 1 毫秒的余差，仍按固定步长结算。
    const slack=.0008;
    if(accumulator+slack<step)return;
    while(accumulator+slack>=step && active()) {
      const phase=s.phase;
      lastInput=playing()?Controls.read(step):{};
      if(lastInput.hero && s.canHero) {
        lastInput={};stop();paint(true);Screens.awakening();
        return;
      }
      if(lastInput.hero && s.player.kind==='mother' && s.player.mutation && !s.player.mutation.id && !s.player.dead)
        return showMutations();
      Sim.step(s,lastInput,step);
      accumulator-=step;tick++;
      if(s.xp&&s.xp.choices.length){
        stop();lastInput={};paint(true);Screens.level(s);
        return;
      }
      if (s.phase==='end') {
        paint(true);
        if (s.mode==='survival') Ranks.record(s).then(Screens.rankUpdate);
        Screens.end(s);
        break;
      }
      if (phase!==s.phase) {
        if (s.phase==='buy' && s.mode==='survival') {
          const cleared=s;
          Controls.reset();paint(true);
          Interlude.play(cleared,()=>{
            if(s===cleared && Sim.frozen(s)) Screens.shop(s,'','growth');
          });
        }
        else if (Screens.current()==='shop') {Screens.close();Controls.reset();}
        if (phase==='buy' && s.phase==='fight' && s.player.kind==='mother') return showMutations();
      }
    }
    if(!s) return;
    if(Screens.current()==='shop' && s.phase==='buy') {Screens.tickShop(s);Screens.update(s,false,false);}
    else if(!Screens.current()) paint(false);
  }
  function loop(now) {
    raf=0;
    if (!active()||hidden) return;
    const dt=last?Math.min(.1,Math.max(0,(now-last)/1000)):step;
    last=now;
    const before=tick,start=performance.now();
    advance(dt);
    // 开场短暂编译耗时不决定整局画质，密集交火已经开始时则尽快响应。
    if(tick!==before&&playing()&&warm++>(s.mode==='survival'&&s.alive[1]>=20?2:16)){
      const cost=performance.now()-start;
      // 只调世界画布。持续超时尽快降级，空闲数秒后逐档恢复，避免爆炸结束后长期模糊。
      const heavy=cost>18||dt>.041||dt>.026&&cost>10;
      slow=Math.min(15,Math.max(0,slow+(heavy?(cost>28?3:1):-.35)));
      // 高刷屏上有些 RAF 不需要出帧。用本次实际推进的步数计时，30 Hz 锁帧时也能恢复。
      const elapsed=(tick-before)*step;
      stable=!heavy&&cost<8&&dt<.04?stable+elapsed:Math.max(0,stable-(heavy?.1:elapsed));
      if(slow>=8&&quality>180){quality-=45;slow=stable=0;}
      else if(stable>4.5&&quality<270){quality+=45;slow=stable=0;}
    }
    if(active()&&!hidden) raf=requestAnimationFrame(loop);
  }
  function stop() {
    if(raf) cancelAnimationFrame(raf);
    raf=last=accumulator=0;
  }
  function wake() {
    stop();if(active()&&!hidden) raf=requestAnimationFrame(loop);
  }
  function suspend() {
    Controls.reset();
    if(s && active()) command('pause');
    stop();
  }
  document.addEventListener('visibilitychange',()=>{
    hidden=document.hidden;
    if(hidden) suspend();
    else {resize();if(active()) wake();}
  });
  window.addEventListener('blur',suspend);
  window.addEventListener('pagehide',suspend);
  window.addEventListener('resize',resize);
  Editor.bind();
  Controls.bind({playing:playing,command:command,state:()=>s});
  Sim.onSound=Sfx.play;
  Sim.onMilestone=Achievements.record;
  UIArt.populate(document);
  Charms.mount($('rewardIcon'),3);
  document.addEventListener('click',click);
  document.addEventListener('keydown',heroKey);
  resize();
  Ranks.init().then(Screens.rankUpdate);
  Achievements.init(Screens.earned);
  home.classList.remove('preparing');
  $('loading').hidden=true;

  // Read-only state for browser playtests, independent of renderer resolution.
  window.render_game_to_text=function(){
    const data={screen:Interlude.active()?'clear':Editor.opened()?'settings':Screens.current()||(s?'battle':'home'),config:config,steps:tick};
    data.achievements=Achievements.snapshot();
    if (s) Object.assign(data,{
      map:s.map.name,mode:s.mode,difficulty:s.difficulty,phase:s.phase,time:s.time,timer:s.timer,wave:s.wave,round:s.round,
      coords:'x east, y south, clockwise radians',alive:s.alive,score:s.score,player:s.player,
      xp:s.xp||null,xpOrbs:s.xpOrbs||[],killFeed:s.feed||[],headGold:s.headGold||0,
      pack:s.pack||null,action:s.action,progress:s.progress,objective:s.objective,result:s.result,bomb:s.bomb,
      canHero:s.canHero,buff:s.buff,barriers:s.barriers||null,levels:s.growth?Growth.levels(s):null,
      size:s.size,motherCount:s.motherCount,mutation:Sim.mutationState(s),
      rogue:s.rogue?{levels:s.rogue.levels,equipped:s.rogue.equipped,slots:s.rogue.slots,
        procs:s.rogue.procs,streak:s.rogue.streak,charges:s.rogue.charges}:null,
      market:s.market?{offers:Market.items(s),tracked:s.market.tracked,
        refresh:Growth.refreshCost(s),unlocked:s.market.earnedWave===s.wave?s.market.unlocked:[]}:null,
      evolved:s.evolution?Object.keys(s.evolution.owned):null,
      routes:s.evolution?Object.keys(Evolution.paths).reduce((rows,id)=>{
        rows[id]={route:Evolution.route(s,id),stage:Evolution.stage(s,id),name:Evolution.recipe(s,id).name};return rows;
      },{}):null,
      magazine:Sim.capacity(s.player),
      gadgets:s.gadgets?Object.keys(s.gadgets.levels).filter(id=>s.gadgets.levels[id]):null,
      boss:s.bosses ? {next:Bosses.peek(s),active:s.bosses.owner===null?'':s.bosses.last,
        stage:(s.actors.find(a=>a.bossId&&!a.dead)||{}).stage||0,marks:s.bosses.marks,flash:s.bosses.flash} : null,
      treasures:s.treasures ? {items:Treasures.view(s),last:s.treasures.last} : null,
      eng:s.eng||null,bounty:s.bounty?Object.assign(Bounty.view(s),{hud:Bounty.hud(s)}):null,
      freeze:s.freeze,drops:s.drops,clearGold:s.clearGold,pickup:s.pickup,
      heroes:s.mode==='bio'?s.actors.filter(a=>!a.dead&&(a.awakenAt||a.kind==='hero')).map(a=>({
        id:a.id,weapon:a.heroWeapon||'',wait:a.awakenAt?Math.max(0,a.awakenAt-s.time):0,charge:a.bladeCharge||0})):[],
      projectiles:s.projectiles.map(q=>({kind:q.kind,x:q.x,y:q.y,z:q.z,owner:q.owner,heavy:q.heavy})),
      target:s.phase==='fight' && !!Sim.target(s),
      incoming:(s.arrivals||[]).map(a=>({kind:a.kind,x:a.x,y:a.y,warning:a.warning,eta:a.enterAt-s.aiTime})),
      others:s.actors.filter(a=>!a.dead).map(a=>[a.kind,a.team,a.x,a.y,a.hp])
    });
    return JSON.stringify(data);
  };
}());
