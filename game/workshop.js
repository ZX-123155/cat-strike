// 生存商店的专属货架。展示、选中和交易分离，打开页面不会消耗抽取次数。
(function(){
  'use strict';
  const icon=id=>'<span data-art="'+id+'"></span>';
  const coin=icon('coin');
  const tab=(id,title,on,cls='')=>'<button data-shelf="'+id+'" class="chip '+cls+(on?' chosen':'')+
    '" aria-pressed="'+!!on+'">'+title+'</button>';
  const tip=(name,n)=>name+(n?'<i class="point">'+n+'</i>':'');
  const current=(s,kind)=>Rogue.info(s.rogue.equipped[kind],s.rogue.levels[s.rogue.equipped[kind]]);
  const combo=s=>['skill','round'].map(k=>{
    const a=current(s,k);
    return a ? a.name+' Lv.'+a.level : k==='skill'?'待选能力':'待选弹头';
  }).join(' × ');
  function navigation(s,page,refresh){
    const r=s.rogue, b=s.bounty;
    const main=page==='album'?'talents':page==='vault'||page==='orders'?'bounty':page.split('-')[0];
    const opt=main==='growth'?refresh:
      main==='talents'?tab(page==='album'?'talents':'album',page==='album'?'返回抽取':'已学搭配',false,'subpage'):
      main==='bounty'?tab(page==='vault'?'bounty':'vault',page==='vault'?'返回悬赏':'遗物收藏',false,'subpage'):
      '<span class="healthText">生命 '+s.player.hp+' / '+s.player.maxHp+'</span>';
    const pending=r.credits.skill+r.credits.round;
    const due=b.free || (b.contracts.length && b.selected==='base'?'!':'');
    const names={growth:'强化',weapons:'武器',talents:tip('天赋',pending),workshop:'工坊',
      bounty:tip('悬赏',due),build:'成长'};
    return '<div class="shelves rogueTabs">'+Object.keys(names).map(k=>tab(k,names[k],main===k)).join('')+opt+'</div>';
  }
  const info={
    ambush:'首枪或前后两枪相隔至少 0.4 秒',triple:'连续命中三枪触发一次，落空或间隔超过 2.5 秒重计',
    hunt:'1.2 秒内命中另一个敌人，冷却 0.65 秒',skate:'移动时命中，冷却 0.9 秒',
    refit:'完成换弹后，前两枪强化',rescue:'命中 3 格内敌人，冷却 1 秒',
    bounce:'在 5 格内弹向可见的低血敌人',ice:'减速 1.6 秒，打断蓄力与自爆引信',
    fish:'强化枪击败掉鱼，保留 7 秒，满血不捡',bell:'标记 3 秒，炮塔和浮游炮优先攻击',
    fuse:'0.55 秒后引爆，爆炸半径 2.5 格',recycle:'命中后转移备弹，单次短炮最多 1 发'
  };
  const locked=disabled=>disabled?' disabled':'';
  function talentCard(s,id,readOnly){
    const r=s.rogue,lv=r.levels[id]||0,up=readOnly?lv:lv+1;
    const item=Rogue.info(id,up),selected=readOnly && r.equipped[item.kind]===id;
    const tag=readOnly?(selected?'已装备':'未选'):(lv?'升至 ':'学会 ')+'Lv.'+up;
    return '<button class="draftCard '+item.kind+(selected?' equipped':'')+'" data-good="learn:'+id+'"'+
      locked(readOnly)+' title="'+info[id]+'"><span>'+icon(id)+'<b>'+item.name+'</b><em>'+tag+
      '</em></span><small>'+item.desc+'</small><strong>'+item.detail+'</strong></button>';
  }
  function drawLine(s,kind) {
    const r=s.rogue,n=r.credits[kind],title=kind==='skill'?'能力':'弹头';
    const ids=n?r.offers[kind]:r.last[kind]||[];
    const cards=ids.map(id=>talentCard(s,id,!n)).join('');
    return '<div class="draftLine '+kind+'"><div class="draftTag">'+title+'<i>'+(n?'任选 1':'已选')+
      '</i><small>'+(n?'余 '+n:'本波')+'</small></div>'+cards+'</div>';
  }
  function talents(s){
    return '<div class="draftArea">'+drawLine(s,'skill')+drawLine(s,'round')+'</div>';
  }
  function album(s){
    return '<div class="draftArea album">'+['skill','round'].map(kind=>{
      const r=s.rogue;
      const cards=Object.keys(Rogue[kind]).map(id=>{
        const lv=r.levels[id]||0,selected=r.equipped[kind]===id,item=Rogue.info(id,lv);
        const cmd=lv&&!selected?'data-good="equip:'+id+'"':'data-detail="'+id+'"';
        return '<button class="folioCard '+kind+(selected?' equipped':!lv?' unseen':'')+'" '+
          cmd+' title="'+info[id]+'">'+icon(id)+'<b>'+item.name+'</b><small>'+
          (lv?(selected?'装备中 ':'换装 ')+'Lv.'+lv:'未学会')+'</small></button>';
      }).join('');
      return '<div class="folio">'+cards+'</div>';
    }).join('')+'</div>';
  }
  const craft={
    gunKit:'每 0.32 秒射击，射程 9～11 格',
    medicKit:'每 2 秒治疗，距离 5.5～6.5 格',
    flameKit:'近距扇形喷火，每 0.4 秒扫一轮',
    gasKit:'毒雾群伤，减速 25%～35%',
    engineering:['每级提高塔伤与治疗 15%，耐久 10%','升级对所有阶级的炮塔生效'],
    orbiter:['自动绕身，攻击 8 格内可见敌人','每级伤害 +2，射速 +10%'],
    mine:['脚下布雷，6 秒补一枚，最多三枚','爆炸范围 2.3 格，每级伤害 +20'],
    pulse:['8 秒充能，打断周围 4.5 格敌人','每级伤害 +9，打断 +0.05 秒'],
    battery:['每 8 秒恢复护甲，最多 50 点','初始回复 5 点，每级再加 2 点']
  };
  function prediction(id,v) {
    if(id==='engineering')return '伤疗 +'+v.power+'%　耐久 +'+v.armor+'%';
    if(id==='orbiter')return '每 '+v.interval+' 秒造成 '+v.power+' 伤害';
    if(id==='mine')return '每枚伤害 '+v.power+' · 半径 2.3 格';
    if(id==='pulse')return v.power+' 伤害 · 打断 '+v.seconds+' 秒';
    return '每 8 秒恢复 '+v.armor+' 护甲';
  }
  function workshop(s,page) {
    const list=Engineer.items(s);
    const chosen=list.find(a=>a.id===page.slice(9))||list.find(a=>a.id==='gunKit');
    const grid=Object.keys(craft).map(id=>{
      const a=list.find(item=>item.id===id);
      const status=a.kind===s.eng.lead?'首发':a.counts?a.counts.reduce((m,n)=>m+n,0)+' 座':'Lv.'+a.level;
      return '<button data-shelf="workshop-'+id+'" class="toolCard'+(a===chosen?' current':'')+
        '" aria-pressed="'+(a===chosen)+'">'+icon(id)+'<b>'+a.name+'</b><small>'+
        (a.level?status:coin+a.price)+'</small></button>';
    }).join('');
    const a=chosen,data=craft[a.id],kit=!!a.counts, max=a.cap && a.level>=a.cap;
    const stats=Sim.deviceStats(s,a.id),type=a.id==='medicKit'?'治疗':'伤害';
    const tiers=kit?'<div class="evolution">'+a.counts.map((n,i)=>'<div class="tier'+i+(n?' owned':'')+'">'+
      icon(a.kind+'Tower'+(i+1))+'<b>'+stats[i].name+' ×'+n+'</b><small>'+type+' '+stats[i].power+
      '</small><small>耐久 '+stats[i].hp+'</small></div>').join('<i>›</i>')+'</div>':
      '<div class="toolPower">'+icon(a.id)+'<span>'+(max?'满级':'购买后')+' Lv.'+stats.level+
      '<small>'+prediction(a.id,stats)+'</small></span></div>';
    const note=kit?'每 3 把同阶合成 1 把高阶':data[1];
    const lead=kit&&a.level?'<button class="chip leadTower'+(s.eng.lead===a.kind?' chosen':'')+
      '" aria-pressed="'+(s.eng.lead===a.kind)+'" data-good="lead:'+a.id+'">'+(s.eng.lead===a.kind?'取消首发':'设为首发')+'</button>':'';
    const buy='<button class="chip gold purchase" data-good="'+a.id+'"'+locked(a.disabled)+'>'+
      (max?'已经满级':(a.disabled?'金币不足':kit?'购买扳手':a.level?'升级':'购买')+'　'+coin+a.price)+'</button>';
    return '<div class="shopBench"><div class="toolGrid">'+grid+'</div><div class="toolPane"><b>'+a.name+
      '</b><span>'+(kit?data:data[0])+'</span>'+tiers+'<small>'+note+'</small><div class="toolButtons">'+lead+buy+'</div></div></div>';
  }
  function jobs(s,page) {
    const b=Bounty.view(s),archive=page==='vault';
    const both=!archive&&b.offers.length>0&&b.contracts.length>0;
    const offers=b.offers.length>0 && (!both||page!=='orders');
    const list=archive?b.relics:offers?b.offers:b.contracts;
    const next=b.nextWave;
    const title=archive?'本局遗物 · 被动生效，最高 Lv.3':offers?'悬赏达成 · 任选一件遗物　剩 '+b.free+' 次':
      list.length?'第 '+next+' 波 · 选择首领悬赏':'第 '+next+' 波 · 首领悬赏';
    const toggle=both?tab(offers?'orders':'bounty',offers?'本轮接单':'待领遗物',false,'jobSwitch'):'';
    const cards=list.map(item=>{
      const relic=!item.gold;
      const tag=relic?(archive?'Lv.'+item.level:(item.level?'升级 ':'领取 ')+'Lv.'+(item.level+1)):
        (item.selected?'已接取 · ':'')+coin+item.gold;
      return '<button class="jobCard'+(item.selected||archive&&item.level?' equipped':'')+'" data-good="bounty:'+
        item.id+'"'+locked(archive||item.selected)+'>'+icon(item.id)+'<b>'+item.name+'</b><span>'+item.desc+'</span><em>'+tag+'</em></button>';
    }).join('');
    const guide='<div class="poster">'+icon('base')+'<div><b>再守住 '+(next-s.wave-1)+' 波可接单</b>'+
      '<span>首领波之前选一张悬赏，完成后领取额外金币。</span>'+
      '<span>成功守住整波，还能三选一领取本局遗物。</span></div></div>';
    const note=offers?'领取后立即生效，重复领取可升级':archive?'守住首领波才能领取新遗物':
      list.length?'基础单默认接取，挑战失败无额外奖励':'每 5 波出现一次首领';
    return {body:'<div class="contractZone'+(archive?' archive':'')+'"><b>'+title+toggle+'</b>'+
      (list.length?'<div class="jobs">'+cards+'</div>':guide)+'</div>',note};
  }
  function extra(s,page) {
    if(page==='talents') return {body:talents(s),note:'强化枪触发弹头 · 重复升级 · 次数可攒'};
    if(page==='album') return {body:album(s),note:'点格子查看或换装 · '+combo(s)};
    if(page==='bounty'||page==='vault'||page==='orders') return jobs(s,page);
    if(page.startsWith('workshop')) return {body:workshop(s,page),note:'每波首座立即部署 · 每 5 秒补建一座'};
    return null;
  }
  function summary(s) {
    const pair=['skill','round'].map(kind=>{
      const a=current(s,kind);
      if(!a)return '<div class="slotNote empty">'+(kind==='skill'?'射击能力':'特殊弹头')+'待选 · 过波后点天赋</div>';
      return '<div class="slotNote">'+icon(a.id)+'<div><b>'+a.name+' Lv.'+a.level+' · '+
        a.detail+'</b><span>'+info[a.id]+'</span></div></div>';
    }).join('');
    const inventory=Engineer.items(s);
    const gear=Object.keys(craft).map(id=>{
      const a=inventory.find(item=>item.id===id);
      const amount=a.counts?a.counts.reduce((n,m)=>n+m,0)+' 座':'Lv.'+a.level;
      return '<div class="loadCell'+(a.level?' owned':'')+'">'+icon(id)+'<span>'+a.name+'</span><b>'+amount+'</b></div>';
    }).join('');
    const relics=Bounty.view(s).relics.map(a=>'<div class="loadCell'+(a.level?' owned':'')+'">'+
      icon(a.id)+'<span>'+a.name+'</span><b>Lv.'+a.level+'</b></div>').join('');
    return '<div class="runReport"><div class="pairNote">'+pair+'</div><div class="loadoutGrid">'+
      gear+'</div><div class="loadoutGrid">'+relics+'</div></div>';
  }
  // 移动端没有悬停。点已装备或未解锁格可查阅说明，点已学格直接换装。
  function detail(s,id) {
    const a=Rogue.info(id,s.rogue.levels[id]);
    if(!a)return '';
    return a.name+' · '+a.detail+'　'+info[id];
  }
  window.Workshop={navigation,extra,combo,info,detail,summary};
}());
