(function () {
  'use strict';
  const $ = id=>document.getElementById(id);
  const names = {survival:'生存模式', bomb:'爆破模式', bio:'生化模式'};
  const levels = {easy:'简单',normal:'中等',hard:'困难',impossible:'不可能'};
  const key=id=>Keymap.key(id);
  const moveKeys=()=>['forward','left','back','right'].map(key).join('');
  const intro = {
    survival: '拾取经验球升级，免费三选一。天赋和弹头不限数量。每 5 波挑战首领。',
    bomb: '准备时选持包人。持包到 A 或 B 安放，阵亡掉包，进攻方靠近拾取。先得 12 分获胜。',
    bio: '备战 10 秒，坚守 180 秒。母体自选疾跑或护盾，普通感染者随机获得一个。阵营先得 12 分获胜。'
  };
  const label = (id,text)=>{
    const el = $(id);
    if (el.textContent !== String(text)) el.textContent = String(text);
  };
  const icon = id=>'<span data-art="'+id+'"></span>';
  const btn = (id,text,css)=>'<button class="big '+(css||'')+'" data-cmd="'+id+'">'+text+'</button>';
  const row = text=>'<div class="row">'+text+'</div>';
  const trophy='<span data-ui="trophy" aria-hidden="true"></span>';
  const rankBtn=()=>btn('ranks',trophy+'排行榜','rankBtn');
  const bookBtn=()=>btn('intel','<span data-ui="book"></span>图鉴','bookBtn');
  const clock = n=>{
    const sec = Math.max(0,Math.ceil(n));
    return Math.floor(sec/60)+':'+('0'+(sec%60)).slice(-2);
  };
  let shown = '', guideFromPause=false, phaseText='', mapTick=0;
  const veil = $('overlay'), box = $('panel');
  function close() {
    shown=''; veil.hidden=true; box.innerHTML='';
    if (document.activeElement) document.activeElement.blur();
  }
  function show(id,title,body,style,mark) {
    Controls.reset(); shown=id;
    const x = '<button class="square" data-ui="close" aria-label="关闭" data-cmd="back"></button>';
    const header = '<header><h2 id="panelTitle">'+(mark?icon(mark):'')+title+'</h2>'+
      (id==='shop'?'<span id="bank"></span>':'')+(id==='end'||id==='level'?'':x)+'</header>';
    box.className = style || '';
    veil.classList.toggle('rewardInHeader',box.classList.contains('runShop'));
    box.innerHTML = header + '<div class="content">'+body+'</div>';
    UIArt.populate(box); veil.hidden=false; box.scrollTop=0;
  }
  function choices(title,key,values,selected) {
    const chips = Object.keys(values).map(id=>'<button aria-pressed="'+(String(selected)===id)+'" class="chip'+(String(selected)===id?' chosen':'')+
      '" data-choice="'+key+'" data-value="'+id+'">'+values[id]+'</button>');
    return '<div class="choices"><label>'+title+'</label>'+chips.join('')+'</div>';
  }
  function intensity(level) {
    const r=Sim.rules[level];
    return '敌人数 ×'+r.count+'　金币 '+r.gold+'%'+(level==='impossible'?'　敌伤 +32%':'');
  }
  function setup(config) {
    const mode=config.mode;
    const maps = mode==='bomb'?['mill','isle','ruins','orbit','sugar','rail']:['dock','town','pine','market','reef','park','school','tower'];
    const cards = maps.map(id=>'<button class="map'+(config.map===id?' chosen':'')+
      '" data-choice="map" data-value="'+id+'" aria-pressed="'+(config.map===id)+'"><canvas id="prev-'+id+'"></canvas>'+Maps[id].name+'</button>');
    const difficulty=mode==='survival'?'<span id="intensity">'+intensity(config.difficulty)+'</span>':'';
    const tip=window.xhs?({
      survival:'每 5 波挑战首领。结算自动上榜，公开昵称和分数。',
      bomb:'持包到 A 或 B 安放。先得 12 分。结算自动公开昵称和对战评分。',
      bio:'坚守 180 秒。先得 12 分。结算自动公开昵称和对战评分。'
    })[mode]:intro[mode];
    let html='<p>'+tip+difficulty+'</p><div class="row mapSet'+(maps.length>6?' expanded':'')+'">'+cards.join('')+'</div>';
    if (mode==='bomb') {
      html+=choices('对战人数','size',{'5':'5v5','10':'10v10','20':'20v20'},config.size)+
        choices('我的阵营','side',{attack:'进攻方',defend:'防守方'},config.side);
    }
    if (mode==='bio') {
      const rooms={};
      for (const n of Object.keys(Sim.bioRooms)) rooms[n]=n+' 人<small>'+Sim.bioRooms[n]+' 母体</small>';
      html+=choices('总人数','bioSize',rooms,config.bioSize||12);
    }
    html+=choices('人机难度','difficulty',levels,config.difficulty);
    html+=row((mode==='survival'?bookBtn()+rankBtn():'')+btn('start','开始战斗','gold'));
    show('setup',names[mode],html,mode==='bomb'?'setup tactical':mode==='bio'?'setup infection':'setup',mode);
    maps.forEach(id=>View.preview($('prev-'+id),id,mode));
  }
  function choose(el,config) {
    const key=el.dataset.choice;
    config[key]=key==='size'||key==='bioSize'?Number(el.dataset.value):el.dataset.value;
    if(key==='difficulty' && $('intensity')) label('intensity',intensity(config.difficulty));
    for (const b of box.querySelectorAll('[data-choice="'+key+'"]')) {
      b.classList.toggle('chosen',b===el);
      b.setAttribute('aria-pressed',b===el?'true':'false');
    }
  }
  function awakening() {
    const card=(id,n,style,tip,detail)=>'<button class="heroPick '+style+'" data-awaken="'+id+'">'+
      '<span class="heroArt">'+icon('hero-'+id)+'</span><b>'+Sim.weapons[id].name+'</b>'+
      '<span class="heroDetail">'+tip+'<br>'+detail+'</span><strong>'+
      (Controls.isTouch()?'':'['+n+'] ')+'选择装备</strong></button>';
    show('awakening','猫猫英雄觉醒','<p>生命回满至 200 · 你击杀的感染体本回合无法复活</p><div class="heroPair">'+
      card('launcher',1,'sun','每匣 4 发 · 触碰爆炸','爆炸半径 3.3 格')+
      card('blade',2,'ice','近斩 500 · 剑气 200','长按 0.5 秒伤害翻倍')+
      '</div><small>战斗已暂停 · 剑气穿透 10 格并减速 · 关闭后仍可选</small>','awakening','bio');
  }
  function mutation() {
    const card=(id,i)=>{
      const skill=Sim.mutations[id], spec=skill.mother, sprint=id==='sprint';
      return '<button class="heroPick '+(sprint?'sun':'ice')+'" data-mutation="'+id+'">'+
        '<span class="heroArt" data-mutant-art="'+id+'"></span><b>'+skill.name+'</b>'+
        '<span class="heroDetail">'+(sprint?'移速提升':'伤害减免')+' '+spec.power+'% · '+spec.duration+' 秒<br>'+
        '冷却 '+spec.cooldown+' 秒</span><strong>'+(Controls.isTouch()?'':'['+i+'] ')+
        '选择'+skill.name+'</strong></button>';
    };
    const trigger=Controls.isTouch()?'点技能键':'按 '+key('hero');
    show('mutation','你是母体 · 选择技能','<p>每回合选一种 · 选择后'+trigger+'释放</p><div class="heroPair">'+
      card('sprint',1)+card('guard',2)+'</div><small>战斗已暂停 · 关闭后可'+trigger+'再选</small>','awakening mutation','bio');
  }
  function level(s){
    const names={growth:'属性强化',special:'特殊道具',skill:'射击天赋',bonus:'补给'};
    const slots=Rogue.loadout(s,'skill');
    const cards=s.xp.choices.map((o,i)=>{
      const replace=o.kind==='skill'&&slots.length===3&&!slots.includes(o.id)?'换下「'+Rogue.info(slots[0]).name+'」':'';
      const extra=o.kind==='special'?'本局唯一':o.kind==='bonus'?'一次补给':'Lv.'+o.level;
      return '<button class="xpCard '+o.kind+'" data-reward="'+o.id+'"><span class="xpType">'+names[o.kind]+
        '　'+extra+'</span><span class="xpArt">'+icon(o.icon)+'</span><b>'+o.name+'</b><span class="xpDesc">'+
        o.explain+'</span><strong>'+(Controls.isTouch()?'':'['+(i+1)+'] ')+(replace||'免费领取')+'</strong></button>';
    });
    show('level','升级！ Lv.'+s.xp.level+' <small>战场暂停 · 免费任选一张</small>',
      '<div class="xpDeck">'+cards.join('')+'</div>','level','survival');
  }
  function equippedGuide(s,page) {
    const rows=[], r=s.rogue;
    for(const kind of ['skill','round']){
      for(const id of Rogue.loadout(s,kind)){
        const info=Rogue.info(id,r.levels[id]);
        const times=kind==='skill'?r.readyBy:r.roundAt;
        const left=times&&s.phase==='fight'?(times[id]||0)-s.time:0;
        const label=left>0?'还需 '+(Math.ceil(left*10)/10).toFixed(1)+' 秒':(kind==='skill'?'天赋':'弹头')+' Lv.'+info.level;
        rows.push([id,info.name,label,info.explain]);
      }
    }
    for(const o of Engineer.items(s))if(o.level)rows.push([o.id,o.name,o.counts?'工程扳手':'Lv.'+o.level,Engineer.explain(o.id,o.level,s)]);
    for(const id of Gadgets.ids)if(s.gadgets.levels[id]){
      const o=Gadgets.defs[id];
      rows.push([id,o.name,'已触发 '+(s.gadgets.procs[id]||0)+' 次',o.explain]);
    }
    for(const o of Bounty.view(s).relics)if(o.level)rows.push([o.id,o.name,'悬赏 Lv.'+o.level,o.detail]);
    for(const o of Treasures.view(s))if(o.level)rows.push(['relic:'+o.id,o.name,'遗物 Lv.'+o.level,o.detail]);
    for(const o of Growth.details(s))if(o.level)rows.push([o.id,o.name,'强化 Lv.'+o.level,o.explain]);
    if(!rows.length)return '<div class="emptyGuide">还没有装备。拾取经验球升级，或在清波后的商店购买。</div>';
    const pages=Math.ceil(rows.length/3),n=Math.max(0,Math.min(pages-1,page||0));
    const link=(i,t)=>'<button class="chip" data-manual="gear-'+((i+pages)%pages)+'">'+t+'</button>';
    const list=rows.slice(3*n,3*n+3).map(o=>'<article>'+(o[0].startsWith('relic:')?'<span data-relic="'+o[0].slice(6)+'"></span>':icon(o[0]))+'<b>'+o[1]+'<small>'+o[2]+'</small></b><span>'+o[3]+'</span></article>').join('');
    return '<div class="myGear">'+list+'</div>'+(pages===1?'':'<div class="guideTurn">'+link(n-1,'上一页')+'<b>'+(n+1)+' / '+pages+'</b>'+link(n+1,'下一页')+'</div>');
  }
  function manual(s,tab='grow'){
    const pages={
      grow:['成长',[
        ['拾取经验','走到发光经验球附近，它会飞向你。墙会阻挡吸取，磁吸可扩大范围。没捡的球留到下波。'],
        ['不同敌人','普通兵 10 点，盾兵 16 点，精英 32 点，首领 120 点。拾取后才计入经验。'],
        ['升级奖励','满条暂停，在强化、特殊道具、天赋中免费选 1 张。多余经验保留，等级越高所需经验越多。'],
        ['当前进度','Lv.'+s.xp.level+'　'+s.xp.points+' / '+s.xp.next+' 经验。属性强化可叠到 10 级。点左下经验条可再次打开说明。']
      ]],
      skills:['天赋与弹头',[
        ['学习与升级','天赋和弹头每次升 1 级，最高 3 级。商店依次花 260、400、540 金币。升级三选一可免费领天赋。'],
        ['天赋搭配','同时装备不限数量。学会即生效。可去商店「搭配图鉴」卸下或再装备，等级保留。'],
        ['强化命中','命中时触发任一天赋即为强化命中。这一枪最高的天赋加成全算，其余折半，最多增伤 160%。'],
        ['弹头联动','弹头不限数量。强化命中时，所有条件满足且冷却完毕的弹头都能触发。小刀和火箭筒不触发射击天赋。']
      ]],
      store:['商店与进化',[
        ['保留商品','每波自动换新，手动刷新另付金币。锁定的格子保留位置和原价，直到买下或解锁。全锁不收刷新费。'],
        ['工程扳手','同类同阶 3 合 1。开波造首座，之后每 5 秒造一座。工程学提高伤害、治疗和炮塔耐久。'],
        ['武器进化','在进化页选武器和路线。收集指定天赋或弹头进入一阶，两者齐全到二阶，再拿到对应首领遗物升到三阶。'],
        ['路线追踪','切换路线时材料保留，按新配方重算进度。材料只需拥有，无需装备。追踪优先补缺，想留当前材料请锁定。']
      ]],
      wave:['波次',[
        ['出怪预警','地面橙色交叉是小兵出生点，紫色皇冠代表首领。倒数结束才会出现，预警期间无法攻击。'],
        ['分批入场','每批占整波的比例为简单 10%、中等 25%、困难 33%、不可能 50%。按累计人数取整，每批至少 1 名。'],
        ['波次增长','怪物数量、生命与伤害按首波基数累加。第 2 至 20 波每波加 10%，第 21 至 40 波加 20%，之后每波加 30%。'],
        ['地形通行','雷达上橙色是楼梯，浅黄色是梯子。沿台阶走或朝梯面持续前进即可上楼，反向可下楼。']
      ]],
      bosses:['首领战',[
        ['半血变招','每 5 波出现一名首领。两种招式交替释放，生命降到一半进入二阶段。蓝盾亮起时有短暂减伤。'],
        ['直线冲撞','铁甲犀和雷牙狼会冲锋。看预警线侧移，二阶段可能回头再冲。炮塔能拦截。'],
        ['贴地环形冲击','等发光圆环接近脚下再起跳，二阶段注意第二圈。站在墙后也能躲。'],
        ['炮击与弹幕','离开地面标出的落点，遇到扇形弹幕从空隙穿过。暂停菜单的图鉴可查每位首领的招式和专属遗物。']
      ]]
    };
    pages.gear=['我的搭配',[]];
    const gear=tab.split('-')[0]==='gear';
    const current=gear?pages.gear:pages[tab]||pages.grow;
    const nav=Object.keys(pages).map(k=>'<button data-manual="'+k+'" class="chip'+(pages[k]===current?' chosen':'')+'">'+pages[k][0]+'</button>').join('');
    const list=current[1].map(a=>'<div><b>'+a[0]+'</b><span>'+a[1]+'</span></div>').join('');
    const content=gear?equippedGuide(s,Number(tab.split('-')[1])):'<div class="controls">'+list+'</div>';
    show('manual','生存手册','<div class="manualTabs">'+nav+'</div>'+content+
      row(btn('back','返回','gold')),'guide manual','survival');
  }
  function help(fromPause) {
    guideFromPause=fromPause;
    const entries = [
      ['移动与转向','左摇杆移动，右侧滑动或拖动开火键瞄准。拿刀跑得最快。'],
      ['瞄准与开火','停步开镜更准。移动、跳跃和连射时子弹更分散。'],
      ['随身武器','主副武器各一把。点图标拿枪或拔刀，在商店换枪。'],
      ['弹药与补给','点环形箭头换弹。生存清波自动开店，买弹同时补满弹匣。'],
      ['战场标记','右上金框显示你的交战。爆头有金光和脆响，击杀亮猫耳勋章。'],
      ['装置交接','商店点持包人换人。阵亡或点外按住安拆 0.65 秒丢包，攻方靠近拾取。'],
      ['近敌方位','爪印指向近敌，上前下后。双箭头表示贴近，红弧表示受击。'],
      ['生化对决','剩 3 人玩家可选英雄。人类不足全房 20% 时人机一起觉醒。英雄、近战可终结。'],
      ['键鼠操作',moveKeys()+' 移动，右键拖动瞄准，左键或 '+key('fire')+' 开火。'+key('lookUp')+' / '+key('lookDown')+' 调高低，'+key('level')+' 回正。']
    ];
    const list=entries.map(pair=>'<div><b>'+pair[0]+'</b><span>'+pair[1]+'</span></div>');
    show('help','玩法说明','<div class="controls">'+list.join('')+'</div>'+
      '<p class="desktopHelp">'+key('primary')+' 主武器　'+key('secondary')+' 副武器　'+key('melee')+' 近战　'+key('shop')+' 商店　'+key('reload')+' 换弹<br>'+
      key('jump')+' 跳跃　'+key('aim')+' 瞄准　长按 '+key('use')+' 安拆　'+key('hero')+' 觉醒或技能　Esc 暂停</p>'+row(btn('back','知道了','gold')),'guide');
  }
  let currentShelf='growth';
  function shop(s,message,shelf) {
    if(!Sim.canBuy(s)) return;
    if(shelf) currentShelf=shelf;
    const picking=s.mode==='bomb'&&!s.attack&&shelf==='carrier';
    const ui=ShopView.render(s,s.mode==='survival'?currentShelf:picking?'carrier':'weapons',message);
    show('shop',ui.title,ui.body,ui.style);
    label('bank',s.player.money+' 金币');
    // 开店时把未消失的成就提示放进标题空位，给天赋换装和刷新键让出位置。
    const toast=$('rewardToast');
    if(s.mode==='survival' && !toast.hidden) {
      const badge=document.createElement('span');
      badge.id='shopPrize';
      badge.innerHTML='<span></span><b></b>';
      badge.lastElementChild.textContent=toast.querySelector('small').textContent;
      Charms.mount(badge.firstElementChild,Achievements.equipped());
      $('bank').before(badge);
    }
    ShopView.tick(s);
  }
  function build(s,special=false,page=0) {
    const swap='<button class="big" data-log="'+(special?'base':'special')+'">'+(special?'基础强化':'天赋与装备')+'</button>';
    const content=special?Workshop.summary(s,page):ShopView.inventory(s);
    show('build',special?'天赋与装备':'本局成长',content+row(swap+btn('back','返回暂停菜单','gold')),'build','survival');
  }
  const counterPlay={
    grunt:'正面追击，靠近后点射。利用集装箱拉开距离。',
    shield:'正面盾牌能挡下大部分伤害。贴身绕后或用狙击枪穿盾。',
    runner:'高速冲刺，贴身后挥刀。向侧面移动，拉开距离再开火。',
    bomber:'近身点火，0.9 秒后自爆。撤到 3.25 格外或躲墙后，也能引它炸伤敌军。',
    drone:'抬枪瞄准空中的机体，跟随它左右转向。开镜点射更准。',
    sniper:'远距离蓄力重击。发现红色瞄准线，马上躲进掩体。',
    medic:'能给附近的受伤队友回血。看到绿色十字，优先消灭医疗兵。',
    flamer:'命中后燃烧 2 秒，每秒扣 4 点生命。趁红光蓄力时躲到墙后。',
    elite:'金色标记，体型、生命和火力都更强。保持距离，集中火力。',
    boss:'每 5 波出现一位，半血变招。点首领头像查看招式、应对方法和专属遗物。',
    toxic:'命中后中毒 4 秒，每秒扣 2 点生命。看到紫光，立即脱离视线。',
    frost:'命中后移速降低 25%，持续 2.5 秒。蓝光蓄力时优先躲避。'
  };
  let intelLevel='normal';
  const lootNotes={
    ammo:'主副武器备弹各加一匣。没捡到的弹药在清波时回收。',
    crate:'临时装备火箭筒，共 5 发。范围爆炸，打完换回原主武器。',
    freeze:'冻结敌军行动和自爆引信 5 秒。你仍能移动、换弹和攻击。',
    nuke:'消灭已入场敌人，含首领。候场者保留。给金币，不掉道具。'
  };
  function intel(s,difficulty,tab) {
    intelLevel=s?s.difficulty:difficulty || 'normal';
    const loot=tab==='drops',boss=tab&&tab.startsWith('bosses');
    const sections={units:'敌军图鉴',bosses:'首领图鉴',drops:'战场掉落'};
    const active=boss?'bosses':loot?'drops':'units';
    const toggle=Object.keys(sections).filter(key=>key!==active).map(key=>
      '<button class="chip intelToggle" data-intel="'+key+'">'+sections[key]+'</button>').join('');
    if(boss)return show('intel',sections.bosses+toggle,Workshop.codex(s,tab.slice(7)),'intel bestiary','survival');
    if(loot) {
      const cards=Sim.lootTable.slice().reverse().map(item=>'<div class="lootCard">'+icon(item.kind)+
        '<div><b>'+item.name+'</b><em>'+Sim.lootOdds(s,item)/100+'%</em><p>'+lootNotes[item.kind]+'</p></div></div>');
      return show('intel','战场掉落'+toggle,'<div class="lootList">'+cards.join('')+'</div>'+
        '<div class="lootNote">靠近拾取　·　弹药保留 18 秒，其余 36 秒　·　商店内暂停计时</div>','intel loot','survival');
    }
    const units=Object.keys(Sim.enemies);
    const activeBoss=s && s.actors.find(a=>a.bossId&&!a.dead);
    const featured=activeBoss?activeBoss.bossId:s&&s.bosses?Bosses.peek(s):Bosses.ids[0];
    const gallery=units.map(id=>{
      const character=id==='boss'?' data-intel="bosses-'+featured+'"><span data-boss="'+featured+
        '" data-stage="'+(activeBoss?activeBoss.stage:1)+'"></span>':'><span data-unit="'+id+'"></span>';
      return '<button class="unit" data-enemy="'+id+'"'+character+Sim.enemies[id].name+'</button>';
    }).join('');
    const detail='<div class="intelDetail" aria-live="polite"><div id="intelSummary"></div><div id="intelTip"></div></div>';
    show('intel','敌军图鉴'+toggle,'<div class="gallery">'+gallery+'</div>'+detail,'intel','survival');
    const threat=s && s.actors.find(a=>!a.dead && a.kind!=='grunt');
    describe(threat?threat.kind:'elite');
  }
  function describe(id) {
    const unit=Sim.enemies[id];
    if(!unit || shown!=='intel') return;
    box.querySelectorAll('[data-enemy]').forEach(el=>{
      const active=el.dataset.enemy===id;
      el.classList.toggle('chosen',active);el.setAttribute('aria-pressed',String(active));
    });
    label('intelSummary',unit.name+'　·　第 '+unit.wave+' 波登场　·　击败 +'+Sim.gold(intelLevel,unit.reward)+' 金币　'+Sim.xpValues[id]+' 经验');
    label('intelTip',counterPlay[id]);
  }
  let highlighted=0, rewardTimer=0;
  function rewards(level) {
    const earned=Achievements.count(), wearing=Achievements.equipped();
    highlighted=level || wearing || 1;
    const snapshot=Achievements.snapshot(), chosen=Charms.names[highlighted-1];
    const storage={session:'仅本次打开有效',device:'已保存在本机',readError:'读取失败 · 仅本次有效',writeError:'保存失败 · 仅本次有效'};
    const hint=Achievements.ready()?storage[Achievements.storage()]:'正在读取本机成就';
    const act=highlighted>earned?'还差 '+(highlighted-earned)+' 项':wearing===highlighted?'已佩戴':'佩戴挂饰';
    const hero='<div class="caseHeader"><span id="heroCharm"></span><div><b>'+chosen+' · 猫爪挂饰</b>'+
      '<small>完成任意新成就，自动佩戴下一档</small></div><button class="chip gold" data-wear="'+highlighted+'"'+
      (highlighted>earned || wearing===highlighted?' disabled':'')+'>'+act+'</button></div>';
    const list=Charms.names.map((name,i)=>{
      const n=i+1;
      return '<button class="charmTile'+(n>earned?' locked':'')+(n===wearing?' worn':'')+'" data-charm="'+n+
        '" aria-label="'+name+(n>earned?'未解锁':n===wearing?'已佩戴':'已解锁')+'" aria-pressed="'+
        (n===highlighted)+'"><span></span>'+name+'</button>';
    });
    const tasks=Achievements.goals.map(g=>{
      const n=snapshot.progress[g.id], done=n===g.need;
      return '<div class="challenge'+(done?' done':'')+'"><b>'+g.name+'</b><span>'+g.desc+'</span><em>'+
        (done?'达成':n+'/'+g.need)+'</em><i></i></div>';
    });
    show('rewards','成就与挂饰　'+earned+' / 8',hero+'<div class="medalTray">'+list.join('')+
      '</div><div class="challenges">'+tasks.join('')+'</div><div id="caseStatus">'+hint+'</div>','rewards');
    Charms.mount($('heroCharm'),highlighted);
    box.querySelectorAll('.challenge i').forEach((el,i)=>{
      const g=Achievements.goals[i];
      el.style.width=(100*snapshot.progress[g.id]/g.need)+'%';
    });
    box.querySelectorAll('[data-charm]').forEach(el=>Charms.mount(el.firstElementChild,Number(el.dataset.charm)));
  }
  function earned(goal) {
    const level=Achievements.equipped();
    Charms.mount($('rewardIcon'),level || 3);
    if(shown==='rewards') rewards(highlighted);
    if(!goal) return;
    const toast=$('rewardToast');
    clearTimeout(rewardTimer);
    toast.innerHTML='<span></span><div><b>'+goal.name+'</b><small>'+Charms.names[level-1]+'挂饰已佩戴</small></div>';
    Charms.mount(toast.firstElementChild,level);
    toast.hidden=false;
    rewardTimer=setTimeout(()=>{
      toast.hidden=true;
      const badge=$('shopPrize');
      if(badge)badge.remove();
    },2400);
  }
  function pause(s,sound) {
    show('pause','战斗暂停','<p>'+names[s.mode]+'　/　'+s.map.name+'　/　'+levels[s.difficulty]+'</p>'+
      '<div id="soundLine"><button class="chip" data-cmd="rewards">成就挂饰</button>音效<button class="chip" data-cmd="sound">'+(sound?'已开启':'已关闭')+'</button></div>'+
      row(btn('settings','按键设置')+btn('back','继续战斗','gold'))+
      (s.mode==='survival'?row(btn('build','成长')+bookBtn()+btn('manual','手册')):'')+
      row(btn('help','操作说明')+btn('home','返回大厅')),'narrow');
  }
  function rankStatus(){
    const r=Ranks.receipt();
    if(!r || r.state==='local')return '仅记录个人榜';
    if(r.state==='sent')return '已自动提交　·　个人最佳 '+r.best+' 分';
    if(r.state==='denied')return '公开榜未授权　·　仅记录个人榜';
    if(r.state==='unknown')return '提交结果未确认　·　可稍后查看公开榜';
    return Ranks.online()?'正在自动提交成绩…':'正在记录成绩…';
  }
  function end(s) {
    const text = s.mode==='survival'?'本次防守结束':s.won?'行动胜利':'行动结束';
    const record = s.mode==='survival'?'Lv.'+s.xp.level+'　用时 '+clock(s.time):s.mode==='bio'?'人类 '+s.score.join(' : ')+' 感染':'比分 '+s.score.join(' : ');
    const n=s.player.infections||0;
    const detail='击败 '+(s.player.kills-n)+(s.mode==='bio'?'　感染 '+n:'');
    const survival=s.mode==='survival';
    const points=survival?Ranks.score(s.wave,s.player.kills):Ranks.matchScore(s);
    const grade=points>=8500?'S':points>=7000?'A':points>=5000?'B':points>=3000?'C':'D';
    const score='<div class="scoreStrip">'+trophy+(survival?'本局得分':'对战评分 '+grade)+'<b>'+points+'</b></div><div id="scoreStatus" role="status">'+rankStatus()+'</div>';
    const contribution=survival?'':'　胜 '+s.roundWins+'/'+s.round+'　'+(s.mode==='bomb'?'安拆 ':'守住 ')+s.objectives;
    show('end',text,score+'<p>'+names[s.mode]+'　/　'+s.map.name+'　/　'+levels[s.difficulty]+'</p><p>'+s.result+'</p><p>'+detail+contribution+'　'+record+'</p>'+
      row(btn('home','返回大厅')+rankBtn()+btn('start','再来一局','gold')),'result',s.mode);
  }
  let board=null;
  const storageNote={
    session:'仅本次打开保留前十名',device:'本机保存每档前十名',saving:'正在保存本局成绩…',
    readError:'本机记录读取失败，仅显示本次成绩',writeError:'未能保存，成绩仅本次可见'
  };
  function rankButton(id,text,selected,disabled) {
    return '<button data-rank="'+id+'" class="chip'+(selected?' chosen':'')+'"'+
      (disabled?' disabled':'')+(selected===null?'':' aria-pressed="'+selected+'"')+'>'+text+'</button>';
  }
  const versus=id=>id==='bomb'||id==='bio';
  const rankNames=Object.assign({},levels,{bomb:'爆破',bio:'生化'});
  function rankTable(rows,online) {
    if(!rows.length) {
      return '<div class="noScores">'+icon('survival')+(online?'还没有玩家上榜':'完成一局'+rankNames[board.level]+(versus(board.level)?'战':'生存战')+'就能留下成绩')+'</div>';
    }
    const offset=board.page*5;
    const cells=items=>items.map(value=>'<span>'+value+'</span>').join('');
    const titles=online?['名次','玩家','积分']:['名次','地图',versus(board.level)?'胜局':'波次',board.level==='bio'?'击败/感染':'击败','积分'];
    const lines=rows.slice(offset,offset+5).map((r,i)=>{
      const rank=online?r.rank:offset+i+1;
      const values=online?[rank,'',r.score]:[rank,Maps[r.map].name,r.level?r.wins+'/'+r.wave:r.wave,r.difficulty==='bio'?(r.kills-r.infections)+'/'+r.infections:r.kills,r.score];
      return '<div class="rankLine'+(r===Ranks.last()?' recent':'')+(rank<=3?' medal medal'+rank:'')+'">'+cells(values)+'</div>';
    });
    return '<div class="tableBoard'+(online?' global':'')+'"><div class="rankLine titles">'+cells(titles)+'</div>'+lines.join('')+'</div>';
  }
  function myRank(mine) {
    if(!mine) return '';
    if(mine.status==='EXACT') return '我的排名　'+mine.rank+'　·　最佳 '+mine.score+' 分';
    if(mine.status==='OVER_LIMIT') return '我的排名　500+';
    return mine.status==='NO_SCORE'?'暂无公开成绩':'暂未参与公开榜';
  }
  function paintRank(model,data,notice) {
    if(shown!=='ranks' || model!==board) return;
    const online=model.online,level=model.level;
    const modes=Ranks.online()?'<div class="tabGroup">'+rankButton('local','个人榜',!online)+rankButton('online','公开榜',online)+'</div>':'';
    const tabs=Object.keys(levels).map(id=>rankButton(id,levels[id],level===id)).join('')+
      (online?rankButton('bomb','对战',versus(level)):rankButton('bomb','爆破',level==='bomb')+rankButton('bio','生化',level==='bio'));
    let html='<div class="rankTabs">'+modes+'<div class="tabGroup">'+tabs+'</div></div>';
    const rows=online?data && data.rows:Ranks.list(level);
    const pages=rows?Math.ceil(rows.length/5):0;
    const foot=notice || (online?myRank(data && data.mine):storageNote[Ranks.storage()]);
    html+='<div class="rankInfo">'+(versus(level)?(online?'爆破及生化共榜 · 满分 10000 · 保留个人最高分':
      (level==='bomb'?'击败与安拆':'击败、感染与守住')+'场均贡献 60% · 胜率 40% · 难度加权'):
      online?'全服前 100 名 · 每人保留最高分':'每守完一波 +100 分，每击败一名敌人 +10 分')+'</div>';
    html+=rows?rankTable(rows,online):'<div class="noScores">'+(notice?'暂时无法读取公开榜':'正在读取公开榜…')+'</div>';
    html+='<div class="rankFoot"><span role="status">'+foot+'</span>';
    if(pages>1) html+='<div class="pager">'+rankButton('prev','上页',null,model.page===0)+
      '<b>'+(model.page+1)+' / '+pages+'</b>'+rankButton('next','下页',null,model.page>=pages-1)+'</div>';
    if(online && notice) html+=rankButton('retry','重试',null);
    html+='</div>';
    const last=Ranks.last();
    if(online && data && model.origin==='end' && last && last.difficulty===level) {
      html+='<div class="submitLine">'+rankStatus()+'</div>';
    }
    show('ranks',trophy+'排行榜',html,'ranking');
    // Platform nicknames are untrusted plain text and never become HTML.
    if(online && rows) box.querySelectorAll('.global .rankLine:not(.titles)').forEach((line,i)=>{
      line.children[1].textContent=rows[model.page*5+i].nickname;
    });
  }
  function refreshRank(model,notice) {
    board=model;
    paintRank(model,null,notice);
    if(!model.online) return;
    Ranks.globalList(versus(model.level)?'versus':model.level).then(data=>{
      if(model!==board || shown!=='ranks') return;
      model.data=data;
      paintRank(model,data);
    },()=>{
      if(model!==board || shown!=='ranks') return;
      if(!Ranks.online()) return refreshRank({level:model.level,origin:model.origin,online:false,page:0},'公开榜未授权，已切换到个人榜');
      paintRank(model,null,'稍后可再次尝试');
    });
  }
  function ranks(level,origin) {
    shown='ranks';
    refreshRank({level:level,origin:origin,online:false,page:0});
  }
  function rankUpdate(row) {
    if(row && row!==Ranks.last())return;
    if(shown==='end' && $('scoreStatus'))label('scoreStatus',rankStatus());
    if(shown!=='ranks')return;
    if(!board.online)paintRank(board,null);
    else if(row && (board.level===row.difficulty || !Ranks.online()))
      refreshRank({level:board.level,origin:board.origin,online:Ranks.online(),page:0},
        Ranks.online()?'':'公开榜未授权，已切换到个人榜');
  }
  function rankAction(id) {
    if(shown!=='ranks') return;
    if(id==='prev' || id==='next') {
      board.page+=id==='next'?1:-1;
      paintRank(board,board.data);
    } else {
      const level=rankNames[id]?id:board.level;
      const online=id==='local'?false:id==='online'?true:board.online;
      refreshRank({level:level,origin:board.origin,online:online,page:0});
    }
  }
  function header(s) {
    let str='';
    if(s.mode==='survival') str='第 <b>'+s.wave+'</b> 波　剩余 '+(s.alive[1]+s.arrivals.length);
    if(s.mode==='bomb') str='<b>'+s.score[0]+' : '+s.score[1]+'</b>　'+clock(s.timer)+'　'+s.alive.join(' v ');
    if(s.mode==='bio') str='人类 <b>'+s.score.join(' : ')+'</b> 感染　'+clock(s.timer);
    if(s.phase==='buy') str=Sim.frozen(s)?'第 <b>'+s.wave+'</b> 波已守住':'回合 '+s.round+'　准备 <b>'+clock(s.timer)+'</b>';
    const next=s.phase==='countdown';
    $('waveLaunch').hidden=!next;
    if(next) {
      str='已守住 <b>'+s.wave+'</b> 波';
      label('waveTarget','第 '+(s.wave+1)+' 波');
      label('waveSeconds',Math.ceil(s.timer));
    }
    if(s.phase==='between') str=(s.mode==='bio'?'人类 ':'')+'<b>'+s.score.join(' : ')+'</b>'+(s.mode==='bio'?' 感染':'')+'　下回合 '+clock(s.timer);
    let goal=s.objective;
    if(s.xp&&s.phase==='fight'&&s.xp.level===1&&s.xpOrbs.length&&s.wave<3)goal='靠近光球拾取经验 · 点击经验条看手册';
    if(s.arrivals&&s.arrivals.length&&s.phase==='fight') {
      const a=s.arrivals[0],n=a.groupSize;
      const wait=Math.max(1,Math.ceil(a.enterAt-s.aiTime));
      if(a.warning||!s.alive[1])goal=(a.bossId?'首领降临':n+' 名敌人即将入场')+' · '+wait+' 秒';
    }
    if(next) goal=ShopView.forecast(s) || '可走位、换弹';
    if (s.mode==='bomb' && s.phase!=='between') {
      if(!s.attack&&s.pack&&!s.bomb){
        const holder=Sim.carrier(s);
        const runner=s.pack.drop&&s.actors.find(a=>a.id===s.pack.runner);
        goal=s.pack.drop?(runner?runner.callsign+' 去捡包 · 请掩护':'装置掉落 · 靠近拾取'):
          (holder===s.player?'你持包':holder?'护送 '+holder.callsign:'回收装置')+' · 主攻 '+s.map.sites[s.route].name;
      }
      goal='第 '+s.round+' 回合 · '+goal;
    }
    const gauge=$('bossGauge'),alert=$('bossAlert');
    const bossWave=s.mode==='survival' && s.phase==='fight' && s.wave%5===0;
    const boss=bossWave && s.actors.find(a=>a.bossId&&!a.dead);
    gauge.hidden=!boss;alert.hidden=true;
    if(boss) {
      const def=Bosses.defs[boss.bossId],second=boss.stage===2;
      const guard=Bosses.guard(s,boss),shielded=guard&&guard.active;
      const tone=shielded?'#65eaff':second?'#ff675f':def.color;
      const status=guard?(shielded?guard.spec.name+' 减伤 '+guard.spec.percent+'%':guard.spec.name+' 蓄能'):'';
      if(status)str+='<em id="bossWard" class="'+(shielded?'active':'')+'">'+status+'</em>';
      goal=def.name+' · '+(second?'二阶段':'一阶段')+'　'+boss.hp+' / '+boss.maxHp;
      gauge.firstChild.style.transform='scaleX('+Math.min(1,boss.hp/boss.maxHp)+')';
      gauge.firstChild.style.background=tone;
      const flash=s.bosses.flash>0, warning=boss.charge>0;
      if(!s.player.dead&&(flash||warning||s.bosses.marks.length)) {
        alert.hidden=false;
        alert.style.setProperty('--tone',tone);
        const move=s.bosses.attack&&s.bosses.attack.alt?def.alt:def;
        const tip=flash&&!s.bosses.attack?'二阶段 · '+def.second:
          move.skill+(warning?' '+(Math.ceil(boss.charge*10)/10).toFixed(1)+'s':'')+' · '+move.tip;
        label('bossAlert',tip);
      }
    }else if(bossWave)goal='清除敌人';
    if (s.phase==='buy') {
      goal=s.mode==='survival'?'补给中 · 战场暂停':s.mode==='bomb'?(s.attack?'防守方':'进攻方')+' · 等待光幕解除':
        s.size+' 人 · '+s.motherCount+' 名母体待揭晓 · 自由跑位';
    } else if (s.mode==='bio' && !s.player.team && s.phase==='fight') goal=(s.player.kind==='hero'?'英雄 · ':'')+'火力 ×'+s.buff.toFixed(2);
    if (s.mode==='bio' && s.player.team===2 && s.phase==='fight') {
      const m=Sim.mutationState(s);
      let status='近战感染';
      if (s.player.protectedUntil-s.time>1e-8) status='初始减伤 65%';
      else if (m && m.id) status=m.name+(m.active?' · '+m.effect+(m.id==='sprint'?'+':'')+m.power+'%':
        m.wait?'冷却中':'就绪');
      goal=(s.player.kind==='mother'?'母体':'变异体')+' · '+status;
    }
    if(s.mode==='bio'&&s.phase==='fight'){
      goal='人 '+s.alive[0]+' / 感染 '+s.alive[1]+'　'+goal;
      if(s.canHero)goal='剩 '+s.alive[0]+' 人 · 可觉醒猫猫英雄';
      if(!s.alive[1])goal='感染体复活中 · 抓紧换弹';
    }
    if (s.player.dead && s.phase==='fight') goal=s.player.reviveAt?
      Math.max(1,Math.ceil(s.player.reviveAt-s.time))+' 秒后复活 · '+s.player.maxHp+' 生命':(s.mode==='bio'?'本回合已被终结 · ':'')+'观战中 · 8 倍速';
    if(phaseText!==str){$('stats').innerHTML=str;phaseText=str;}
    label('objective',goal);
  }
  // 局内状态只在配置改变时重建图标，避免在战斗帧反复创建画布。
  let lastFeed=null, feedCount=0;
  function killFeed(s){
    const feed=s.feed || [], el=$('killFeed');
    if (feed[0]===lastFeed && feed.length===feedCount) return;
    lastFeed=feed[0]; feedCount=feed.length;
    el.hidden=!feedCount;
    const toast=$('rewardToast');
    if(feedCount)toast.style.setProperty('--feedTop',(122+52*feedCount)+'rem');
    else toast.style.removeProperty('--feedTop');
    el.innerHTML=feed.map(f=>{
      const flag=f.head?'爆头':f.infected?'感染':'击杀';
      const text=f.from+'用'+Sim.weapons[f.weapon].name+flag+'了'+f.to;
      return '<div class="'+(f.ally?'blue':'red')+(f.personal?' personal':'')+'" aria-label="'+text+'">'+
        '<b>'+f.from+'</b>'+icon(f.weapon)+'<i>'+flag+'</i><b>'+f.to+'</b></div>';
    }).join('');
    if (feed.length) UIArt.populate(el);
  }
  function runHud(s){
    const box=$('runHud'), r=s.rogue, e=s.eng;
    const active=!!r && s.phase==='fight' && !s.player.dead;
    const order=active && s.wave%5===0 ? Bounty.hud(s) : '';
    $('hud').classList.toggle('hasContract',!!order);
    const badge=order&&s.bounty.active&&s.bounty.active.id==='base'&&s.bosses.owner!==null?
      '首领通缉 · '+Treasures.name(s.bosses.last):order;
    label('contractHud',badge.replace(' · ','\n'));
    box.hidden=!active;
    if(!active){$('rewardToast').classList.remove('belowTalents');return;}
    const skill=r.equipped.skill, shot=r.equipped.round;
    const bar=$('talentHud'), kit=$('kitHud');
    const talents=r.slots.skill, rounds=r.slots.round;
    const key=talents.join(',')+'/'+rounds.join(',');
    if(bar.dataset.pair!==key){
      bar.dataset.pair=key;
      bar.hidden=!skill&&!shot;
      const multi=talents.length>1||rounds.length>1;
      bar.classList.toggle('multi',multi);
      bar.innerHTML=[talents,rounds].filter(ids=>ids.length).map(ids=>ids.slice(-3).map(id=>
        '<span title="'+Rogue.info(id).name+'" data-art="'+id+'"></span>'+(multi?'':'<b>'+Rogue.info(id).name+'</b>')).join('')+
        (ids.length>3?'<b>+'+(ids.length-3)+'</b>':'')).join('<i>×</i>')+'<em id="talentStatus"></em>';
      UIArt.populate(bar);
    }
    bar.classList.toggle('firing',r.flash>0);
    const lit=r.flash>0?r.lit:null;
    if(bar.lit!==lit||bar.litKey!==key){
      bar.lit=lit;bar.litKey=key;
      for(const cell of bar.querySelectorAll('span[data-art]')){
        cell.classList.toggle('proc',!!lit&&lit.indexOf(cell.dataset.art)>=0);
      }
    }
    if(skill){
      const since=s.time-r.lastHit;
      const text=r.breakUntil>s.time?'已打断':r.flash>0?(lit&&lit.length>1?'联动×'+lit.length:'强化!'):
        Rogue.hint(s) || (skill==='triple'?(r.streak%3)+'/3':skill==='refit'?'余 '+(r.loaded===s.player.weapon?r.charges:0):
        skill==='ambush'?(r.quiet>=.4?'就绪':'蓄力'):s.time<r.ready?'冷却':
        skill==='hunt'?(since<=1.2?'换目标':'索敌'):skill==='skate'?(s.player.moving>.22?'就绪':'移动'):'近距');
      const eligible=Sim.weapons[s.player.weapon].mag && s.player.weapon!=='rocket';
      label('talentStatus',eligible?text:'暂停');
    }else if(shot)label('talentStatus','需能力');
    const live=e.towers.length, count=e.queue.length;
    const guard=e.levels.aegis;
    kit.hidden=!live&&!count&&!e.orbiter&&!e.mines.length&&!guard;
    $('rewardToast').classList.toggle('belowTalents',!kit.hidden||!bar.hidden);
    const units=[];
    if(live||count)units.push('塔 '+live+'/'+(live+count)+(count?' · '+Math.ceil(e.buildCd)+'s':''));
    if(e.orbiter)units.push('浮游炮 '+e.orbiter.level);
    if(e.mines.length)units.push('雷 '+e.mines.length);
    if(guard)units.push(e.aegisCd>0?'盾 '+Math.ceil(e.aegisCd)+'s':'盾就绪');
    label('kitHud',units.join('　'));
  }
  function stats(s) {
    const p=s.player;
    $('xpRow').hidden=!s.xp;
    if(s.xp){
      const xp=s.xp;
      label('xpLevel','Lv.'+xp.level);
      label('xpCount',xp.points+'/'+xp.next);
      label('xpGain',xp.pulse>0?'+'+xp.gain+' XP':'');
      $('xpFill').style.transform='scaleX('+Math.min(1,xp.points/xp.next)+')';
    }
    const pinned=s.phase==='fight' && p.team===2 && !p.dead && p.suppression>0;
    const freeze=s.phase==='fight' && s.freeze>0;
    $('status-freeze').hidden=!freeze;
    if(freeze) label('left-freeze',(Math.ceil(s.freeze*10)/10).toFixed(1)+'s');
    const info=s.phase==='fight' && s.pickup;
    $('lootToast').hidden=!info;
    if(info) {
      label('lootToast',info.text);
      if($('lootToast').dataset.tone!==info.tone) $('lootToast').dataset.tone=info.tone;
    }
    $('status-suppressed').hidden=!pinned;
    if(pinned) {
      label('pinTitle',p.breakout>0?'挣脱中':'压制 ×'+p.stacks);
      label('pinPower','减速 '+Math.round((1-Sim.suppressionScale(p))*100)+'%');
    }
    for(const key of ['burn','poison','slow']) {
      const secs=p.debuffs && p.debuffs[key];
      const status=$('status-'+key);
      if (status.hidden===!!secs) status.hidden=!secs;
      if (secs>0) label('left-'+key,(Math.ceil(secs*10)/10).toFixed(1)+'s');
    }
    label('hp',Math.ceil(p.hp));label('armor',p.armor);label('kills',p.team===2?'感染 '+(p.infections||0):'击败 '+p.kills);
    $('hpbar').style.width=(100*p.hp/p.maxHp)+'%';
    $('hpbar').style.backgroundColor=p.hp<p.maxHp*.3?'#ff604f':'#5ce590';
    $('hurt').classList.toggle('visible',p.flash>0);
    const gun=Sim.weapons[p.weapon];
    const stage=Evolution.stage(s,p.weapon);
    label('gun',stage?Evolution.recipe(s,p.weapon).name+(stage<3?['','Ⅰ','Ⅱ'][stage]:''):gun.name);
    label('bullets',gun.mag?p.ammo:'');
    label('stock',p.weapon==='rocket'?' 限定':gun.mag?' / '+p.reserve:p.weapon==='blade'?(p.bladeCharge?'蓄力中':'长按重击'):'近战');
    $('bullets').style.color=p.ammo<=3?'#ffac45':'#fffbe6';
    const canBuy=Sim.canBuy(s);
    $('buy').hidden=s.mode==='bio' && !canBuy;$('buy').disabled=!canBuy;
    $('buy').classList.toggle('available',canBuy);
    $('buy').lastElementChild.hidden=!canBuy;
    label('cash',p.money);
  }
  function hints(s,aim) {
    const p=s.player, hero=s.canHero;
    let hint=s.notice;
    if(s.bosses&&s.bosses.owner!==null && hint===Bosses.defs[s.bosses.last].name+'来袭！')hint='';
    const m=Sim.mutationState(s), button=$('special');
    let primary = hero?'变身英雄':(s.phase==='buy' && !Sim.frozen(s)?'打开商店':s.action?'按住'+s.action:'');
    if(m){
      const phase=m.active?'active':m.wait?'cooling':'ready';
      if(button.dataset.ability!==phase)button.dataset.ability=phase;
      if(button.dataset.power!==m.id)button.dataset.power=m.id;
      primary=m.choose?'选技能':m.active?m.name+' '+(Math.ceil(m.remaining*10)/10).toFixed(1)+'s':
        m.wait?'冷却 '+Math.ceil(m.wait)+'s':m.name;
      const fill=m.active?m.remaining/m.duration:m.wait?1-m.wait/m.cooldown:1;
      button.style.setProperty('--charge',Math.round(fill*100)+'%');
      button.disabled=!!m.wait;
    }else if(button.dataset.ability){
      delete button.dataset.ability;delete button.dataset.power;
      button.style.removeProperty('--charge');button.disabled=false;
    }
    button.hidden=!primary || p.dead;
    label('special',primary+(Controls.isTouch()||m&&m.wait?'':' ['+key(hero||m?'hero':s.action?'use':'shop')+']'));
    if (p.reload) hint='换弹中';
    if(s.pack&&s.pack.hold>0)hint='松开取消丢包　'+Math.max(0,.65-s.pack.hold).toFixed(1)+'s';
    if (s.progress && s.mode==='bomb') {
      const team=s.bomb ? 1-s.attack : s.attack;
      const remaining=(1-s.progress)*(s.bomb?s.defuseSeconds:2.5);
      hint=(s.operator===0?'你':team?'敌方':'我方')+(s.bomb?'正在拆除':'正在安放')+'　'+remaining.toFixed(1)+'s';
    }
    const dropping=s.pack?s.pack.hold/.65:0;
    $('actionBar').hidden=!(p.reload||s.progress||dropping);
    $('progress').style.width=(100*(s.progress||dropping||p.reload||0))+'%';
    label('notice',hint);
    label('keys',s.time<15 && !s.pickup && !Controls.isTouch()?moveKeys()+' 移动   右键拖动   '+
      (m?'左键爪击   '+key('hero')+' 技能':p.weapon==='blade'?'点按挥剑   按住 0.5 秒重击':'左键开火   '+key('aim')+' 开镜   '+key('level')+' 回正'):'');
    weaponSlots(s,p);
    touchBtns.aim.hidden=!Sim.weapons[p.weapon].mag;
    touchBtns.reload.hidden=touchBtns.aim.hidden || p.weapon==='rocket';
    touchBtns.aim.classList.toggle('on',!!aim);
  }
  const touchBtns={};
  $('touch').querySelectorAll('button').forEach(el=>{touchBtns[el.dataset.act]=el;});
  const slotNames={primary:'主武器',secondary:'副武器',melee:'近战武器'};
  const placeholders={primary:'rifle',secondary:'pistol',melee:'knife'};
  const bar=$('weaponSlots');
  function weaponSlots(s,p) {
    const hide=p.dead || p.weapon==='claw';
    if(bar.hidden!==hide) bar.hidden=hide;
    if(hide) return;
    const slots=Sim.slots(p);
    for(const id in slotNames) {
      const el=touchBtns[id], weapon=slots[id], hotkey=key(id);
      const selected=String(weapon===p.weapon);
      if(el.getAttribute('aria-pressed')!==selected) el.setAttribute('aria-pressed',selected);
      const badge=el.firstElementChild;
      const stage=Evolution.stage(s,weapon),evolved=stage>0;
      const skin=evolved?'evo:'+weapon+':'+Evolution.route(s,weapon)+':'+stage:weapon||placeholders[id];
      if(el.dataset.weapon===weapon && badge.textContent===hotkey && el.lastElementChild.dataset.art===skin)continue;
      el.classList.toggle('evolved',evolved);
      badge.textContent=hotkey;
      badge.classList.toggle('long',hotkey.length>1);
      el.dataset.weapon=weapon;
      el.disabled=!weapon;
      el.title=slotNames[id]+' · '+(weapon?(evolved?Evolution.recipe(s,weapon).name+' '+stage+'阶':Sim.weapons[weapon].name)+' ['+hotkey+']':'空位，在商店装备');
      el.setAttribute('aria-label',el.title);
      const art=el.lastElementChild, icon=skin;
      if(art.dataset.art!==icon) {
        art.dataset.art=icon;
        UIArt.populate(el);
      }
    }
  }
  function floorHint(s) {
    const m=s.map,p=s.player,badge=$('floorBadge'),type=Sim.terrainAt(m,p.x,p.y);
    const multi=m.id==='school'||m.id==='tower';
    let caption='';
    if(type===2)caption='攀梯 · 向前走';
    else if(type===1)caption='楼梯间';
    else if(type===3)caption='天桥';
    else if(type===4&&!multi)caption='回廊';
    if(multi){
      const z=Sim.groundAt(m,p.x,p.y),lo=1+Math.floor(z/1.5);
      const level=type===1&&z%1.5?lo+'F↕'+(lo+1)+'F':lo+'F';
      caption=level+'  '+(caption||(m.id==='school'?'教学楼':'星环大楼'));
    }
    badge.hidden=!caption;
    if(caption)label('floorBadge',caption);
  }
  function update(s,aim,force) {
    header(s);killFeed(s);runHud(s);stats(s);hints(s,aim);
    if(force||s.time<mapTick||s.time-mapTick>=.067){View.map(s);floorHint(s);mapTick=s.time;}
  }
  window.Screens = {level,manual,setup:setup, close:close, help:help, pause:pause, end:end, shop:shop,
    ranks:ranks, rankAction:rankAction, rankUpdate:rankUpdate, rankOrigin:()=>board.origin,
    intel:intel, describe:describe, rewards:rewards, earned:earned, awakening:awakening, mutation,
    tickShop:ShopView.tick, build:build, choose:choose, update:update, current:()=>shown, fromPause:()=>guideFromPause};
}());
