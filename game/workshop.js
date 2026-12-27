// 生存商店的专属货架。展示、选中和交易分离，打开页面不会消耗抽取次数。
(function(){
  'use strict';
  // 天赋脚本未加载时由启动页提示重试，避免注册不完整的货架。
  if(!window.Rogue||!window.Evolution)return;
  const icon=id=>'<span data-art="'+id+'"></span>';
  const coin=icon('coin');
  const tab=(id,title,on,cls='')=>'<button data-shelf="'+id+'" class="chip '+cls+(on?' chosen':'')+
    '" aria-pressed="'+!!on+'">'+title+'</button>';
  const tip=(name,n)=>name+(n?'<i class="point">'+n+'</i>':'');
  const combo=s=>['skill','round'].map(k=>{
    const ids=Rogue.loadout(s,k);
    if(ids.length>3)return ids.length+' 种'+typeNames[k];
    return ids.length?ids.map(id=>Rogue.info(id).name).join(' · '):k==='skill'?'待选天赋':'待选弹头';
  }).join(' × ');
  const paths=[].concat(...Object.values(Evolution.paths));
  const typeNames={growth:'强化',skill:'天赋',round:'弹头',special:'特殊道具'};
  const info=Rogue.tips;
  const locked=disabled=>disabled?' disabled':'';
  function navigation(s,page,refresh){
    const b=s.bounty,m=s.market;
    const vault=page==='vault'||page==='treasures';
    const main=page.startsWith('item-')?'growth':vault||page==='orders'?'bounty':page.split('-')[0];
    const opt=page==='growth'?refresh:page.startsWith('item-')?tab('growth','返回六格',false,'subpage'):
      main==='bounty'?tab(vault?'bounty':'vault',vault?'返回悬赏':'遗物收藏',false,'subpage'):
      '<span class="healthText">生命 '+s.player.hp+' / '+s.player.maxHp+'</span>';
    const due=b.free || (b.contracts.length && b.selected==='base'?'!':'');
    const names={growth:'商店',weapons:'武器',evo:tip('进化',m.earnedWave===s.wave&&m.unlocked.length?'新':''),
      album:'搭配图鉴',bounty:tip('悬赏',due),build:'成长'};
    return '<div class="shelves rogueTabs">'+Object.keys(names).map(k=>tab(k,names[k],main===k)).join('')+opt+'</div>';
  }
  function price(item){
    return item.sold?'已购入':coin+item.price;
  }
  function label(o){
    if(o.kind==='special')return !o.cap?'扳手':o.cap===1?'唯一':'Lv.'+(o.level+1);
    if(o.kind==='growth'&&o.id!==o.icon)return '补给';
    return 'Lv.'+(o.level+1);
  }
  function offer(o,recipe){
    const hint=recipe&&recipe[o.kind]===o.id&&!o.level?'配方 · ':'';
    const pin=o.sold?'':'<button class="pinStock" data-pin="'+o.id+'" aria-pressed="'+!!o.locked+
      '" aria-label="'+(o.locked?'解锁':'锁定')+o.name+'"><i></i>'+(o.locked?'解锁':'锁定')+'</button>';
    return '<article class="stockCard '+o.kind+(o.sold?' sold':o.locked?' pinned':'')+'">'+
      '<button data-shelf="item-'+o.id+'" class="inspect" aria-label="查看'+o.name+'详情">'+
      '<span class="stockArt">'+icon(o.icon)+'</span><span class="stockName"><b>'+o.name+'</b><em>'+label(o)+'</em></span>'+
      '<small>'+o.desc+'</small></button><footer>'+pin+'<span>'+(hint?'配方'+typeNames[o.kind]:typeNames[o.kind])+'</span>'+
      '<button class="chip take gold" data-good="'+o.id+'"'+locked(o.disabled)+
      ' aria-label="'+(o.sold?'已购入':'购买')+o.name+(o.sold?'':' '+o.price+'金币')+'">'+price(o)+'</button></footer></article>';
  }
  function market(s){
    const recipe=Evolution.recipe(s,s.market.tracked);
    return '<div id="goods" class="mixedStock">'+Market.items(s).map(o=>offer(o,recipe)).join('')+'</div>';
  }
  // 收集页只读当前持有状态，筛选、翻页与预览均不改动六格库存和随机流。
  function collection(s,kind){
    if(kind==='special')return Engineer.items(s).concat(Gadgets.items(s));
    const equipped=Rogue.loadout(s,kind);
    return Object.keys(Rogue[kind]).map(id=>{
      const lv=s.rogue.levels[id]||0;
      return Object.assign(Rogue.info(id,lv),{level:lv,icon:id,summary:lv?
        (equipped.includes(id)?'在用 ':'已学 ')+'Lv.'+lv:'未学会'});
    });
  }
  const families=['全部','工程','跑酷','枪械','侦察','护卫','救护','工事','捕猎','补给','共鸣'];
  function album(s,page){
    const parts=page.split('-'),kind=['skill','round','special'].includes(parts[1])?parts[1]:'skill';
    const owned=parts[2]==='owned',view=owned?'owned':'all',all=collection(s,kind);
    const tools=kind==='special',filter=tools&&families[parts[5]]?Number(parts[5]):0;
    const pool=filter?all.filter(o=>(o.family||'工程')===families[filter]):all;
    const held=pool.filter(a=>a.level),ordered=owned?held:held.concat(pool.filter(a=>!a.level));
    const pages=Math.max(1,Math.ceil(ordered.length/9)),n=Math.min(pages,Math.max(1,Number(parts[3])||1));
    const path='album-'+kind+'-'+view+'-',batch=ordered.slice((n-1)*9,n*9);
    const link=(num,id='')=>path+num+(id||filter?'-'+id:'')+(filter?'-'+filter:'');
    const current=batch.find(a=>a.id===parts[4])||batch[0];
    const count=k=>k==='special'?Gadgets.ids.length+Object.keys(s.eng.levels).length:Object.keys(Rogue[k]).length;
    const tabs=['skill','round','special'].map(k=>tab('album-'+k+'-'+view,typeNames[k]+' '+count(k),kind===k)).join('');
    const toggle='album-'+kind+'-'+(owned?'all':'owned')+(filter?'-1--'+filter:'');
    const menu='<div class="guideTop">'+tabs+tab(toggle,owned?'查看全部':'已得 '+held.length,owned)+
      '<div>'+tab(link(n===1?pages:n-1),'上一页',false)+'<b>'+n+' / '+pages+'</b>'+tab(link(n===pages?1:n+1),'下一页',false)+'</div></div>';
    const grid=batch.map(o=>{
      const status=!tools?o.summary:!o.level?'未获得':o.cap===1?'已持有':o.counts?
        (s.eng.lead===o.kind?'首发 ':'' )+o.counts.reduce((v,a)=>v+a,0)+' 座':'Lv.'+o.level;
      return mini(o,link(n,o.id),status,o===current);
    }).join('');
    const ids=Rogue.loadout(s,kind);
    const jump=i=>path+'1--'+((i+families.length)%families.length);
    const title=families[filter]+' · '+ordered.length+' 件';
    const live=tools?tab(jump(filter-1),'‹',false)+tab(path+'1--groups',title+' ▾',true)+tab(jump(filter+1),'›',false):
      '<b>已装 '+ids.length+' · '+typeNames[kind]+'无上限</b>'+
      tab('album-'+kind+'-owned','查看已得'+typeNames[kind],owned);
    const strip='<div class="gearStrip '+(tools?'families':'slots')+'">'+live+'</div>';
    if(tools&&parts[5]==='groups'){
      const groups=families.map((f,i)=>{
        const list=all.filter(o=>(!owned||o.level)&&(!i||(o.family||'工程')===f));
        return tab(jump(i),f+' <small>'+list.length+'</small>',false);
      }).join('');
      return {body:'<div class="guidePage">'+menu+'<div class="familyGrid">'+groups+'</div></div>',note:'按类别查找 · 工程含 4 种扳手和 8 种装置'};
    }
    const empty='<div class="emptyStock">本局还没有获得'+(filter?families[filter]+'道具':typeNames[kind])+'</div>';
    const body='<div class="shopBench guideShelf"><div class="guideLeft">'+strip+
      (current?'<div class="toolGrid">'+grid+'</div>':empty)+'</div>'+
      (current?panel(s,current,kind,null):'<div class="toolPane noKit">在六格商店购买后，可在这里查看。</div>')+'</div>';
    const note=tools?'特殊道具自动生效 · 扳手可设为首发':kind==='skill'?'天赋可全部装备，同枪可触发多项 · 同名升至三级':'触发射击天赋时，所有已装弹头独立判定 · 数量不限';
    return {body:'<div class="guidePage">'+menu+body+'</div>',note};
  }
  function mini(o,path,status,selected){
    return '<button class="toolCard'+(selected?' current':'')+'" data-shelf="'+path+'" aria-pressed="'+selected+'">'+
      icon(o.icon||o.id)+'<b>'+o.name+'</b><small>'+status+'</small></button>';
  }
  const growthTips={
    speed:'提升持枪、持刀和开镜时的移动速度。',crit:'直接命中有概率造成双倍伤害，可叠加爆头倍率。',
    regen:'战斗中也能持续回血，生命不会超过上限。',health:'提高本局最大生命，同时回复等量生命。',
    damage:'提升武器直接命中的伤害，可叠加暴击和天赋强化。',
    blast:'命中后波及目标周围 2.6 格内的可见敌人，按本次伤害计算。',
    burn:'命中后点燃敌人 2 秒。重复命中刷新时间，可与中毒并存。',
    slow:'命中后降低目标移速，重复命中刷新 2 秒时长。',
    poison:'命中后使敌人中毒 4 秒。重复命中刷新时间，可与燃烧并存。',
    haste:'缩短两次攻击的间隔，不改变换弹时间。',leech:'按直接命中造成的实际生命损失回血，不计溢出伤害。',
    chain:'命中后从目标跳向 4.5 格内的近敌，基础 3 跳，每跳伤害衰减 25%。',
    thorns:'受到直接伤害时，将护甲吸收后的一部分伤害反弹给攻击者。',
    magnet:'扩大自动吸取经验球和拾取弹药、武器箱等掉落的范围。',
    reload:'加快换弹，换弹仍会消耗备弹。',capacity:'常规枪弹匣按基础容量累加，向上取整。购买时只补新增弹位，火箭筒仍为 5 发。',
    engineering:'每级提高炮塔伤害和治疗量 15%，耐久提高 10%。此项属于强化。'
  };
  const craft={
    gunKit:'每 0.32 秒射击，射程 9～11 格',
    medicKit:'每 2 秒治疗，距离 5.5～6.5 格',
    flameKit:'近距扇形喷火，每 0.4 秒扫一轮',
    gasKit:'每 0.9 秒毒雾群伤，减速 1.2 秒',
    orbiter:['自动绕身，攻击 8 格内可见敌人','每级伤害 +2，射速 +10%'],
    mine:['脚下布雷，6 秒补一枚，最多三枚','爆炸范围 2.3 格，每级伤害 +20'],
    pulse:['8 秒充能，打断周围 4.5 格敌人','每级伤害 +9，打断 +0.05 秒'],
    battery:['每 8 秒恢复护甲，最多 50 点','初始回复 5 点，每级再加 2 点'],
    aegis:['开波即就绪，抵挡一次直击','先由炮塔拦截，升级缩短冷却'],
    serum:['受异常影响时自动净化与治疗','清除燃烧、中毒、缓速'],
    repair:['每 2 秒修复受损最重的塔','修理 8 格内一座可见炮塔'],
    harpoon:['每 3 秒自动发射一支穿透箭','穿透 11 格内同一直线的敌人']
  };
  function prediction(id,v) {
    if(id==='aegis')return '每 '+v.interval+' 秒抵挡一次直击';
    if(id==='serum')return '净化并回复 '+v.power+' 生命 · '+v.interval+' 秒';
    if(id==='repair')return '每 '+v.interval+' 秒修复 '+v.power+' 耐久';
    if(id==='harpoon')return '每支穿透箭造成 '+v.power+' 伤害';
    if(id==='orbiter')return '每 '+v.interval+' 秒造成 '+v.power+' 伤害';
    if(id==='mine')return '每枚伤害 '+v.power+' · 半径 2.3 格';
    if(id==='pulse')return v.power+' 伤害 · 打断 '+v.seconds+' 秒';
    return '每 8 秒恢复 '+v.armor+' 护甲';
  }
  function panel(s,a,kind,offer){
    const id=a.id,shop=!!offer,tech=craft[id],kit=!!a.counts;
    const equipped=Rogue.loadout(s,kind).includes(id);
    const lv=offer?(offer.level+(offer.sold?0:1)):(a.level||1);
    let action='',body='',caption='',subtitle=typeNames[kind];
    if(tech){
      const stats=Sim.deviceStats(s,id),type=id==='medicKit'?'治疗':'伤害';
      if(kit){
        subtitle='工程扳手';
        body='<div class="evolution">'+a.counts.map((n,i)=>'<div class="tier'+i+(n?' owned':'')+'">'+
          icon(a.kind+'Tower'+(i+1))+'<b>'+stats[i].name+' ×'+n+'</b><small>'+type+' '+stats[i].power+
          '<br>耐久 '+stats[i].hp+'</small></div>').join('<i>›</i>')+'</div>';
        caption='<span class="kitBrief">'+tech+'<br>每波重建，每 5 秒造一座 · 同阶 3 合 1</span><span class="kitFull">'+a.explain+'</span>';
        if(!shop&&a.level)action='<button class="chip leadTower'+(s.eng.lead===a.kind?' chosen':'')+
          '" aria-pressed="'+(s.eng.lead===a.kind)+'" data-good="lead:'+id+'">'+(s.eng.lead===a.kind?'取消首发':'设为首发')+'</button>';
      }else{
        body='<p>'+Engineer.explain(id,shop&&!offer.sold?a.level+1:a.level||1,s)+'</p>';
        caption=shop&&!offer.sold?'购入后 Lv.'+stats.level:a.level?'当前 Lv.'+a.level+(a.level===a.cap?' · 满级':'　下一级 '+prediction(id,stats)):'预览 Lv.1';
      }
    }else if(kind==='skill'||kind==='round'){
      const data=Rogue.info(id,lv);
      const recipes=paths.filter(r=>r[kind]===id);
      body='<p>'+(data.explain||info[id])+'</p>';
      caption='Lv.'+lv+' / 3'+(recipes.length?' · 适用 '+recipes.length+' 条路线':'');
      if(recipes.length){
        const top=bestPaths(s,recipes)[0];
        caption+='　<button class="toRecipe" data-shelf="evo-'+top.id+'-'+top.route+'">'+top.name+' ›</button>';
      }
      if(!shop&&a.level)action='<button class="chip '+(equipped?'remove':'gold')+'" data-good="equip:'+id+'">'+
        (equipped?'卸下'+typeNames[kind]:'装备'+typeNames[kind])+'</button>';
    }else if(kind==='growth'){
      body='<p>'+(a.explain||a.desc+(growthTips[id]?'<br>'+growthTips[id]:''))+'</p>';
      const now=Growth.details(s).find(g=>g.id===id);
      caption=now?'当前 Lv.'+now.level+' · '+now.desc+'<br>本局上限 Lv.10':'立即使用';
    }else{
      subtitle=a.family+'道具';
      body='<p>'+(a.explain||a.detail)+'</p>';
      caption=a.level?'已生效 · 本局触发 '+(s.gadgets.procs[id]||0)+' 次':'本局限购 1 件 · 获得后自动生效';
    }
    if(shop)action=(offer.sold?'':'<button class="chip pinDetail" data-pin="'+id+'" aria-pressed="'+offer.locked+'">'+(offer.locked?'解除锁定':'锁定本格')+'</button>')+
      '<button class="chip gold purchase" data-good="'+id+'"'+locked(offer.disabled)+'>'+
      (offer.sold?'已购入':offer.disabled?(s.player.money<offer.price?'还差 '+coin+(offer.price-s.player.money):'暂不可购'):'购买 '+price(offer))+'</button>';
    const study='<button type="button" class="readItem" data-read="'+id+'" aria-expanded="false">'+
      '<span>'+subtitle+' · </span><i>放大</i></button>';
    const levels=kind==='skill'||kind==='round'?'<span class="readLevels">'+[1,2,3].map(n=>
      '<span'+(n===lv?' class="selected"':'')+'>Lv.'+n+' '+Rogue.info(id,n).value+(kind==='skill'?'%':'')+'</span>').join('')+'</span>':'';
    return '<div class="toolPane entry'+(kit?' kit':'')+'"><b>'+icon(a.icon||a.id)+a.name+study+levels+
      '</b>'+body+'<small>'+caption+'</small>'+(action?'<div class="toolButtons">'+action+'</div>':'')+'</div>';
  }
  function inspect(s,page){
    const list=Market.items(s),chosen=list.find(a=>a.id===page.slice(5))||list[0];
    const data=chosen.kind==='growth'?chosen:collection(s,chosen.kind).find(a=>a.id===chosen.id);
    const cards=list.map(o=>mini(o,'item-'+o.id,price(o),o===chosen)).join('');
    return {body:'<div class="shopBench inspection"><div class="toolGrid">'+cards+'</div>'+panel(s,data,chosen.kind,chosen)+'</div>',
      note:'本批六件 · 未锁商品下波换新 · 锁定保留原价'};
  }
  // 推荐只做稳定排序，不调用市场抽取。优先能立刻生效或已持有可组合材料的路线。
  function bestPaths(s,rows){
    const lv=s.rogue.levels,loot=s.treasures.levels,next=Bosses.peek(s),owned=s.player.owned;
    const shelf=new Set(s.market.offers.filter(o=>!o.sold).map(o=>o.id));
    const score=r=>{
      const cards=Number(!!lv[r.skill])+Number(!!lv[r.round]);
      const offered=Number(!lv[r.skill]&&shelf.has(r.skill))+Number(!lv[r.round]&&shelf.has(r.round));
      return Evolution.stage(s,r.id,r.route)*100+cards*22+Number(!!loot[r.relic])*15+
        Number(owned.includes(r.id))*11+offered*5+Number(r.relic===next)*3+
        Number(s.market.tracked===r.id&&Evolution.route(s,r.id)===r.route);
    };
    return rows.map(r=>({r,n:score(r)})).sort((a,b)=>b.n-a.n||a.r.route-b.r.route||
      (a.r.id<b.r.id?-1:a.r.id>b.r.id?1:0)).slice(0,5).map(o=>o.r);
  }
  const routeIcon=(r,level=3)=>icon('evo:'+r.id+':'+r.route+':'+level);
  const routePage=(id,n,mode='')=>'evo-'+id+'-'+n+(mode?'-'+mode:'');
  const familyIndex=i=>i<3?0:1+Math.floor((i-3)/5);
  const firstPath=group=>group?3+(group-1)*5:0;
  const groupName=group=>group?Evolution.families[group-1].name:'经典';
  function gunGallery(s,id){
    const cells=Object.keys(Evolution.paths).map(base=>{
      const level=Evolution.stage(s,base),tracked=s.market.tracked===base;
      const has=s.player.owned.includes(base);
      const state=level===3?'终阶':level?(tracked?'追踪':'')+level+' 阶':
        tracked?'追踪中':has?'待进化':base==='rocket'?'捡武器箱':'待购';
      const art=level?'evo:'+base+':'+Evolution.route(s,base)+':'+level:base;
      return mini({icon:art,name:Sim.weapons[base].name},'evo-'+base,state,base===id);
    }).join('');
    return '<div class="toolGrid">'+cells+'</div>';
  }
  function directory(s,id,rows,index,active){
    const card=(link,name,info,row,on)=>'<button class="evoGenre'+(on?' previewed':'')+'" data-shelf="'+link+'">'+
      routeIcon(row)+'<b>'+name+'</b><small>'+info+'</small></button>';
    const best=bestPaths(s,rows)[0],family=familyIndex(index);
    let grid=card(routePage(id,best.route,'best'),'材料推荐','按本局匹配',best,false);
    for(let group=0;group<=Evolution.families.length;group++){
      const first=firstPath(group),last=first+(group?5:3),picked=familyIndex(active)===group;
      const route=picked?active:first;
      grid+=card(routePage(id,route),groupName(group)+(picked?' · 在用':''),'路线 '+(first+1)+'–'+last,rows[route],group===family);
    }
    return '<div class="evoIndex"><div class="evoIndexHead"><b>'+Sim.weapons[id].name+'　'+rows.length+' 条路线</b>'+
      tab(routePage(id,index),'返回配方',false)+'</div><div class="evoGenres">'+grid+'</div></div>';
  }
  function pathBar(view){
    const {id,group,rows,index,active,picks,best,show}=view;
    const go=i=>routePage(id,firstPath((i+11)%11));
    const groupLabel=groupName(group)+' '+(index+1)+'/'+rows.length+' ▾';
    const menu=rows.length===3?'<b class="singleSet">经典 · 3 条</b>':
      tab(go(group-1),'‹',false,'prevSet')+
      tab(routePage(id,index,'jump'),groupLabel,false,'pickSet')+
      tab(go(group+1),'›',false,'nextSet');
    const viewMode=show?best?'best':'':best?'bestview':'show';
    return '<div class="evoBar">'+menu+
      tab(routePage(id,picks[0].route,'best'),'材料推荐',best,'bestSet')+
      tab(routePage(id,active),'在用',false,'activeSet')+
      tab(routePage(id,index,viewMode),show?'看配方':'看立绘',show,'viewSet')+'</div>';
  }
  function routeTabs(s,view){
    const {id,index,active,rows,group,best,picks}=view,first=firstPath(group);
    const list=best?picks:rows.slice(first,first+(group?5:3));
    return '<div class="pathTabs">'+list.map(r=>{
      const lv=Evolution.stage(s,id,r.route);
      const tag=r.route===active?'在用':lv?lv+'阶':'';
      const label=routeIcon(r)+r.name+(tag?'<i>'+tag+'</i>':'');
      return tab(routePage(id,r.route,best?'best':''),label,r.route===index,r.route===active?'liveRoute':'');
    }).join('')+'</div>';
  }
  function modelShelf(r,stage){
    return '<div class="evoFigures">'+[1,2,3].map(n=>{
      const caption=['','天赋或弹头其一','天赋和弹头都齐','再加指定遗物'][n];
      return '<div class="evoFigure'+(n===stage?' acquired':'')+'"><b>'+n+' 阶 · '+['','25%','55%','100%'][n]+
        '</b><span data-evo-model="'+r.id+':'+r.route+':'+n+'"></span><small>'+caption+'</small></div>';
    }).join('')+'</div>';
  }
  function materials(s,r){
    const id=r.id,lv=s.rogue.levels;
    const need=[
      [icon(id),Sim.weapons[id].name,id==='rocket'?'拾取箱子':'武器',s.player.owned.includes(id)],
      [icon(r.skill),Rogue.skill[r.skill][0],'天赋',lv[r.skill],r.skill],
      [icon(r.round),Rogue.round[r.round][0],'弹头',lv[r.round],r.round],
      [badge(r.relic),Treasures.name(r.relic),'遗物',s.treasures.levels[r.relic]]];
    const tiles=need.map(([art,name,tag,owned,card])=>{
      const stock=card&&s.market.offers.some(o=>o.id===card&&!o.sold);
      const link=owned?'':stock?'item-'+card:tag==='武器'?'weapons':'';
      const status=owned?'已得':stock?'在售 ›':tag==='武器'?'去购枪 ›':tag;
      const el=link?'button':'div';
      return '<'+el+(link?' data-shelf="'+link+'"':'')+' class="material'+(owned?' owned':link?' available':'')+
        '">'+art+'<span><small>'+status+'</small><b>'+name+'</b></span></'+el+'>';
    });
    return '<div class="assembly">'+tiles.join('<i>+</i>')+'</div>';
  }
  function guidance(s,r,selected,stage){
    const id=r.id,m=s.market,tracking=m.tracked===id;
    const follow=!selected?'<button class="chip gold" data-good="path:'+id+':'+r.route+'">'+
      (stage===3?'切换并进化':'切换并追踪')+'</button>':
      stage===3?'<span class="complete">终阶已生效</span>':
      '<button class="chip '+(tracking?'chosen':'gold')+'" data-good="track:'+(tracking?'off':id)+'">'+
      (tracking?'取消追踪':'追踪配方')+'</button>'+
      (m.manual&&!tracking?'<button class="chip" data-good="track:auto">自动推荐</button>':'');
    const source=s.treasures.levels[r.relic]?'已获 '+Treasures.name(r.relic):'掉落 · '+Bosses.defs[r.relic].name+
      (Bosses.peek(s)===r.relic?' · 第 '+(Math.floor(s.wave/5)+1)*5+' 波':'');
    return '<div class="trackLine">'+portrait(r.relic)+'<span>'+source+'</span>'+follow+'</div>';
  }
  function evolve(s,page){
    const m=s.market,book=Evolution.paths,ids=Object.keys(book),fresh=m.earnedWave===s.wave&&m.unlocked[0];
    const [,key,preview,mode]=page.split('-'),id=ids.includes(key)?key:fresh||m.tracked||ids[0];
    const active=Evolution.route(s,id),rows=book[id],picks=bestPaths(s,rows);
    const best=mode==='best'||mode==='bestview',show=mode==='show'||mode==='bestview';
    let index=/^(0|[1-9]\d?)$/.test(preview)&&rows[+preview]?+preview:active;
    if(best&&!picks.some(r=>r.route===index))index=picks[0].route;
    const r=rows[index],selected=active===index,group=familyIndex(index),stage=Evolution.stage(s,id,index);
    const shell='<div class="shopBench arsenalBook pathBook">'+gunGallery(s,id);
    if(mode==='jump'&&rows.length>3)return {body:shell+directory(s,id,rows,index,active)+'</div>',
      note:'选分组直达 · 每组 5 条新路线，经典保留原有 3 条'};
    const view={id,index,active,group,rows,best,picks,show};
    const status='<div class="stageLine"><b>'+(selected?'当前':'预览')+' '+stage+' 阶</b>'+
      '<span>天赋或弹头 25%</span><i>›</i><span>两者齐 55%</span><i>›</i><span>加遗物 100%</span></div>';
    const content=show?modelShelf(r,stage):materials(s,r)+status;
    const detail='<p><b>终阶</b> '+r.detail+'</p>';
    const head=show?'<div class="modelName">'+routeIcon(r)+r.name+' · '+r.desc+'</div>':routeTabs(s,view);
    const hint=best?'优先展示已持有的材料，再看现货和下位首领':'材料无需装备 · 切换保留材料，按新配方重算进度';
    return {body:shell+'<div class="toolPane recipe'+(show?' showModel':'')+'" style="--tone:'+r.color+'">'+
      pathBar(view)+head+content+(show?'':detail)+guidance(s,r,selected,stage)+'</div></div>',
      note:show?'从左到右逐阶强化 · 百分比表示终阶附伤的比例':hint};
  }
  const badge=id=>'<span data-relic="'+id+'"></span>';
  const portrait=(id,stage=1,pose=0)=>'<span data-boss="'+id+'" data-stage="'+stage+'" data-pose="'+pose+'"></span>';
  function codex(s,requested){
    const current=s && s.actors && s.actors.find(a=>a.bossId&&!a.dead);
    const id=Bosses.ids.includes(requested)?requested:current?current.bossId:
      s && s.treasures && s.treasures.last?s.treasures.last.id:s&&s.bosses?Bosses.peek(s):Bosses.ids[0];
    const d=Bosses.defs[id],items=s&&s.treasures?Treasures.view(s):Treasures.catalog();
    const relic=items.find(i=>i.id===id);
    const faces=items.map(item=>{
      const data=Bosses.defs[item.id],on=item.id===id;
      return '<button class="bossFace'+(on?' selected':'')+'" aria-pressed="'+on+
        '" data-intel="bosses-'+item.id+'" style="--tone:'+data.color+'">'+portrait(item.id)+'<b>'+data.name+'</b></button>';
    }).join('');
    const loot=relic.level?' Lv.'+relic.level:'';
    const matches=paths.filter(row=>row.relic===id);
    const options=matches.filter(row=>row.route<3).map(row=>
      '<span title="'+row.name+'">'+icon('evo:'+row.id+':'+row.route+':3')+Sim.weapons[row.id].name+'</span>').join('');
    return '<div class="bossBook" style="--tone:'+d.color+'"><div class="bossRoster">'+faces+'</div>'+
      '<div class="bossFile" aria-live="polite"><div class="bossPair">'+portrait(id,1,4)+portrait(id,2,5)+
      '<b>'+d.name+' · '+d.skill+'</b></div><div class="bossTech"><span><b>初始</b>'+d.desc+'</span>'+
      '<span><b>交替</b>'+d.alt.skill+' · '+d.alt.tip+'</span><span><b>半血</b>'+d.second+' / '+d.alt.second+'</span><span><b>应对</b>'+d.tip+'</span></div></div>'+
      '<div class="bossPrize">'+badge(id)+'<div><b>'+relic.name+loot+
      '<span class="prizePath">共 '+matches.length+' 条'+options+'</span></b><span>'+relic.detail+'</span></div></div>'+
      '<div class="bossRule">'+(d.guard?d.guard.name+' · '+d.guard.hint+' · 蓝盾消失后集中攻击':'每 5 波随机出现 1 位 · 击败即获专属遗物 · 最高 Lv.3')+'</div></div>';
  }
  function treasureShelf(s){
    const items=Treasures.view(s);
    return items.map(a=>'<button data-detail="relic:'+a.id+'" class="jobCard'+(a.level?' equipped':'')+'">'+badge(a.id)+
      '<b>'+a.name+'</b><span>'+a.desc+'</span><em>'+Bosses.defs[a.id].name+'　Lv.'+a.level+'</em></button>').join('');
  }
  function jobs(s,page) {
    const b=Bounty.view(s),exclusive=page==='treasures',archive=page==='vault'||exclusive;
    const both=!archive&&b.offers.length>0&&b.contracts.length>0;
    const offers=b.offers.length>0 && (!both||page!=='orders');
    const list=archive?b.relics:offers?b.offers:b.contracts;
    const next=b.nextWave,id=Bosses.peek(s),d=Bosses.defs[id];
    const title=archive?(exclusive?'首领专属 · 直接获得':'悬赏遗物 · 挑战奖励'):offers?'悬赏达成 · 任选一件遗物　剩 '+b.free+' 次':
      list.length?portrait(id)+'第 '+next+' 波 · '+d.name+' · '+d.skill:'第 '+next+' 波 · 首领情报';
    const toggle=archive?tab(exclusive?'vault':'treasures',exclusive?'查看悬赏遗物':'查看首领专属',false,'jobSwitch'):both?tab(offers?'orders':'bounty',offers?'本轮接单':'待领遗物',false,'jobSwitch'):'';
    const cards=exclusive?treasureShelf(s):list.map(item=>{
      const relic=!item.gold;
      const tag=relic?(archive?'Lv.'+item.level:(item.level?'升级 ':'领取 ')+'Lv.'+(item.level+1)):
        (item.selected?'已接取 · ':'')+coin+item.gold;
      return '<button class="jobCard'+(item.selected||archive&&item.level?' equipped':'')+'" data-good="bounty:'+
        item.id+'"'+locked(archive||item.selected)+'>'+icon(item.id)+'<b>'+item.name+'</b><span>'+item.desc+'</span><em>'+tag+'</em></button>';
    }).join('');
    const prize=Treasures.view(s).find(a=>a.id===id);
    const guide='<div class="poster">'+portrait(id,1,4)+'<div><b>'+d.name+' · '+d.skill+'</b>'+
      '<span>'+d.desc+'，半血后'+d.second+'</span><span>应对　'+d.tip+'</span>'+
      '<span class="prizePreview">'+badge(id)+'击败获得　'+prize.name+' · '+prize.desc+'</span></div></div>';
    const note=archive?(exclusive?'点遗物查看效果 · 最高 Lv.3 · 满级再得补 12 甲':'守住首领波领取 · 重复领取可升级'):
      offers?'领取后立即生效，重复领取可升级':
      list.length?'半血后'+d.second+' · '+d.tip:'再守住 '+(next-s.wave-1)+' 波可接单 · 悬赏另奖金币与遗物';
    return {body:'<div class="contractZone'+(archive?' archive':'')+'"><b>'+title+toggle+'</b>'+
      (list.length?'<div class="jobs">'+cards+'</div>':guide)+'</div>',note};
  }
  function extra(s,page) {
    if(page.startsWith('item-'))return inspect(s,page);
    if(page.startsWith('album'))return album(s,page);
    if(page.startsWith('evo'))return evolve(s,page);
    if(page==='bounty'||page==='vault'||page==='treasures'||page==='orders') return jobs(s,page);
    return null;
  }
  function summary(s,page=0) {
    const pair=['skill','round'].map(kind=>{
      const ids=Rogue.loadout(s,kind);
      if(!ids.length)return '<div class="slotNote empty">'+typeNames[kind]+'待选 · 过波后逛商店</div>';
      if(ids.length>3)return '<div class="slotNote empty">已装备 '+ids.length+' 种'+typeNames[kind]+' · 下方翻页查看</div>';
      return '<div class="slotNote packSlots">'+ids.map(id=>{
        const a=Rogue.info(id,s.rogue.levels[id]);
        return '<div>'+icon(a.id)+'<b>'+a.name+' Lv.'+a.level+'</b><small>'+a.detail+'</small></div>';
      }).join('')+'</div>';
    }).join('');
    const slots=[];
    function add(art,name,stat){
      slots.push('<div class="loadCell owned">'+art+'<span>'+name+'</span><b>'+stat+'</b></div>');
    }
    for(const kind of ['skill','round']){
      const items=Rogue.loadout(s,kind);
      if(items.length>3)for(const id of items)add(icon(id),Rogue.info(id).name,'Lv.'+s.rogue.levels[id]);
    }
    for(const id of Object.keys(Evolution.paths)){
      const stage=Evolution.stage(s,id);
      if(stage)add(icon('evo:'+id+':'+Evolution.route(s,id)+':'+stage),Evolution.recipe(s,id).name,stage+' 阶');
    }
    for(const a of Engineer.items(s).filter(a=>a.level)){
      add(icon(a.id),a.name,a.counts?a.counts.reduce((n,m)=>n+m,0)+' 座':'Lv.'+a.level);
    }
    for(const a of Bounty.view(s).relics.concat(Treasures.view(s)).filter(a=>a.level)){
      add(Bosses.ids.includes(a.id)?badge(a.id):icon(a.id),a.name,'Lv.'+a.level);
    }
    for(const a of Gadgets.items(s).filter(a=>a.level)){
      add(icon(a.id),a.name,'×'+(s.gadgets.procs[a.id]||0));
    }
    const size=16,count=Math.max(1,Math.ceil(slots.length/size)),index=Math.max(0,Math.min(count-1,page));
    const turn=(n,text)=>'<button class="chip" data-log="items-'+n+'">'+text+'</button>';
    const nav='<div class="ledger"><span>本局持有 '+slots.length+' 件 · × 为道具触发次数</span>'+
      (count>1?turn((index+count-1)%count,'上一页')+'<b>'+(index+1)+' / '+count+'</b>'+turn((index+1)%count,'下一页'):'')+'</div>';
    return '<div class="runReport"><div class="pairNote">'+pair+'</div>'+nav+'<div class="loadoutGrid">'+
      slots.slice(index*size,(index+1)*size).join('')+'</div></div>';
  }
  // 移动端直接点遗物格查看完整说明。
  function detail(s,id) {
    if(id.startsWith('relic:')){
      const found=Treasures.view(s).find(a=>a.id===id.slice(6));
      return found?found.name+' · '+found.detail:'';
    }
    const a=Rogue.info(id,s.rogue.levels[id]);
    if(!a)return '';
    return a.name+' · '+(a.explain||a.detail+'　'+info[id]);
  }
  window.Workshop={navigation,market,extra,combo,info,detail,summary,codex};
}());
