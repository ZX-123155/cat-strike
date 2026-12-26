(function () {
  'use strict';
  const $ = id=>document.getElementById(id);
  const names = {survival:'生存模式', bomb:'爆破模式', bio:'生化模式'};
  const levels = {easy:'简单',normal:'中等',hard:'困难',impossible:'不可能'};
  const key=id=>Keymap.key(id);
  const moveKeys=()=>['forward','left','back','right'].map(key).join('');
  const intro = {
    survival: '爆头击杀多拿 50% 金币。天赋和弹头各装 3 个，每 5 波击败首领取遗物。',
    bomb: '10 秒备战，光幕消失后到 A 或 B 长按安拆。困难档多用掩体，步枪爆头可破满甲。先赢 3 回合。',
    bio: '10 秒备战，12 人随机选母体。连射可减速，近战可感染。最后 3 名人类可觉醒，选榴弹枪或重剑。'
  };
  const label = (id,text)=>{
    const el = $(id);
    if (el.textContent !== String(text)) el.textContent = String(text);
  };
  const icon = id=>'<span data-art="'+id+'"></span>';
  const btn = (id,text,css)=>'<button class="big '+(css||'')+'" data-cmd="'+id+'">'+text+'</button>';
  const row = text=>'<div class="row">'+text+'</div>';
  const trophy='<span data-ui="trophy" aria-hidden="true"></span>';
  const rankBtn=()=>btn('ranks',trophy+'生存榜','rankBtn');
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
      (id==='shop'?'<span id="bank"></span>':'')+(id==='end'?'':x)+'</header>';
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
    const maps = mode==='bomb'?['mill','isle','ruins','orbit','sugar','rail']:['dock','town','pine','market','reef','park'];
    const cards = maps.map(id=>'<button class="map'+(config.map===id?' chosen':'')+
      '" data-choice="map" data-value="'+id+'" aria-pressed="'+(config.map===id)+'"><canvas id="prev-'+id+'"></canvas>'+Maps[id].name+'</button>');
    const difficulty=mode==='survival'?'<span id="intensity">'+intensity(config.difficulty)+'</span>':'';
    let html='<p>'+intro[mode]+difficulty+'</p><div class="row mapSet">'+cards.join('')+'</div>';
    if (mode==='bomb') {
      html+=choices('对战人数','size',{'5':'5v5','10':'10v10','20':'20v20'},config.size)+
        choices('我的阵营','side',{attack:'进攻方',defend:'防守方'},config.side);
    }
    html+=choices('人机难度','difficulty',levels,config.difficulty);
    html+=row((mode==='survival'?bookBtn()+rankBtn():'')+btn('start','开始战斗','gold'));
    show('setup',names[mode],html,mode==='bomb'?'setup tactical':'setup',mode);
    maps.forEach(id=>View.preview($('prev-'+id),id,mode));
  }
  function choose(el,config) {
    const key=el.dataset.choice;
    config[key]=key==='size'?Number(el.dataset.value):el.dataset.value;
    if(key==='difficulty' && $('intensity')) label('intensity',intensity(config.difficulty));
    for (const b of box.querySelectorAll('[data-choice="'+key+'"]')) {
      b.classList.toggle('chosen',b===el);
      b.setAttribute('aria-pressed',b===el?'true':'false');
    }
  }
  function awakening() {
    const card=(id,n,style,tip,detail)=>'<button class="heroPick '+style+'" data-awaken="'+id+'">'+
      '<span class="heroArt">'+icon(id)+'</span><b>'+Sim.weapons[id].name+'</b>'+
      '<span class="heroDetail">'+tip+'<br>'+detail+'</span><strong>'+
      (Controls.isTouch()?'':'['+n+'] ')+'选择装备</strong></button>';
    show('awakening','英雄觉醒','<p>选择本回合的专属武器，生命回满至 200</p><div class="heroPair">'+
      card('launcher',1,'sun','每匣 4 发 · 触碰爆炸','爆炸半径 3.3 格')+
      card('blade',2,'ice','近身重斩 · 剑气穿敌','射程 10 格 · 无限次')+
      '</div><small>战斗已暂停，关闭后仍可觉醒</small>','awakening','bio');
  }
  function help(fromPause) {
    guideFromPause=fromPause;
    const entries = [
      ['移动与转向','摇杆移动，另一侧上下左右滑动瞄准。拖开火键也能瞄准。拿刀最快，机枪最慢。'],
      ['瞄准与开火','停步开镜更准，移动、跳跃和连射增大散布。冲锋枪和副武器有距离衰减。'],
      ['随身武器','主副武器各带一把。点图标拿枪或拔刀，进商店更换同类枪。'],
      ['弹药与补给','环形箭头换弹。生存清波自动开店，买弹补满弹匣并增加 4 匣备弹。'],
      ['战场标记','右上角播报从左往右为击杀者、武器、目标。金框代表与你有关。'],
      ['生化觉醒','剩 3 人可觉醒。榴弹开镜看橙色菱形预估落点，重剑能发出穿敌剑气。'],
      ['键鼠操作',moveKeys()+' 移动，右键拖动瞄准，左键或 '+key('fire')+' 开火。'+key('lookUp')+' / '+key('lookDown')+' 调高低，'+key('level')+' 回正。']
    ];
    const list=entries.map(pair=>'<div><b>'+pair[0]+'</b><span>'+pair[1]+'</span></div>');
    show('help','玩法说明','<div class="controls">'+list.join('')+'</div>'+
      '<p class="desktopHelp">'+key('primary')+' 主武器　'+key('secondary')+' 副武器　'+key('melee')+' 近战　'+key('shop')+' 商店　'+key('reload')+' 换弹<br>'+
      key('jump')+' 跳跃　'+key('aim')+' 瞄准　长按 '+key('use')+' 安拆　'+key('hero')+' 变身　Esc 暂停</p>'+row(btn('back','知道了','gold')),'guide');
  }
  let currentShelf='growth';
  function shop(s,message,shelf) {
    if(!Sim.canBuy(s)) return;
    if(shelf) currentShelf=shelf;
    const ui=ShopView.render(s,s.mode==='survival'?currentShelf:'weapons',message);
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
    nuke:'消灭本波所有敌人，包括首领。照常结算金币，不再掉落道具。'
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
    label('intelSummary',unit.name+'　·　第 '+unit.wave+' 波登场　·　击败 +'+Sim.gold(intelLevel,unit.reward)+' 金币');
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
      (s.mode==='survival'?row(btn('build','本局成长')+bookBtn()):'')+
      row(btn('help','操作说明')+btn('home','返回大厅')),'narrow');
  }
  function end(s) {
    const text = s.mode==='survival'?'本次防守结束':s.won?'行动胜利':'行动结束';
    const record = s.mode==='bomb'?'比分 '+s.score.join(' : '):'用时 '+clock(s.time);
    const n=s.player.infections||0;
    const detail='击败 '+(s.player.kills-n)+(s.mode==='bio'?'　感染 '+n:'');
    const survival=s.mode==='survival';
    const score=survival?'<div class="scoreStrip">'+trophy+'本局得分 <b>'+Ranks.score(s.wave,s.player.kills)+'</b></div>':'';
    show('end',text,score+'<p>'+names[s.mode]+'　/　'+s.map.name+'　/　'+levels[s.difficulty]+'</p><p>'+s.result+'</p><p>'+detail+'　'+record+'</p>'+
      row(btn('home','返回大厅')+(survival?rankBtn():'')+btn('start','再来一局','gold')),survival?'result':'narrow',s.mode);
  }
  let board=null, sent=null;
  const storageNote={
    session:'仅本次打开保留前十名',device:'本机保存每档前十名',saving:'正在保存本局成绩…',
    readError:'本机记录读取失败，仅显示本次成绩',writeError:'未能保存，成绩仅本次可见'
  };
  function rankButton(id,text,selected,disabled) {
    return '<button data-rank="'+id+'" class="chip'+(selected?' chosen':'')+'"'+
      (disabled?' disabled':'')+(selected===null?'':' aria-pressed="'+selected+'"')+'>'+text+'</button>';
  }
  function rankTable(rows,online) {
    if(!rows.length) {
      return '<div class="noScores">'+icon('survival')+(online?'还没有玩家上榜':'完成一局'+levels[board.level]+'生存战，就能留下成绩')+'</div>';
    }
    const offset=board.page*5;
    const cells=items=>items.map(value=>'<span>'+value+'</span>').join('');
    const titles=online?['名次','玩家','积分']:['名次','地图','波次','击败','积分'];
    const lines=rows.slice(offset,offset+5).map((r,i)=>{
      const rank=online?r.rank:offset+i+1;
      const values=online?[rank,'',r.score]:[rank,Maps[r.map].name,r.wave,r.kills,r.score];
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
    const tabs=Object.keys(levels).map(id=>rankButton(id,levels[id]+'榜',level===id)).join('');
    let html='<div class="rankTabs">'+modes+'<div class="tabGroup">'+tabs+'</div></div>';
    const rows=online?data && data.rows:Ranks.list(level);
    const pages=rows?Math.ceil(rows.length/5):0;
    const foot=notice || (online?myRank(data && data.mine):storageNote[Ranks.storage()]);
    html+='<div class="rankInfo">'+(online?'全服前 100 名 · 每人保留最高分':'每守完一波 +100 分，每击败一名敌人 +10 分')+'</div>';
    html+=rows?rankTable(rows,online):'<div class="noScores">'+(notice?'暂时无法读取公开榜':'正在读取公开榜…')+'</div>';
    html+='<div class="rankFoot"><span role="status">'+foot+'</span>';
    if(pages>1) html+='<div class="pager">'+rankButton('prev','上页',null,model.page===0)+
      '<b>'+(model.page+1)+' / '+pages+'</b>'+rankButton('next','下页',null,model.page>=pages-1)+'</div>';
    if(online && notice) html+=rankButton('retry','重试',null);
    html+='</div>';
    const last=Ranks.last();
    if(online && data && model.origin==='end' && last && last.difficulty===level) {
      const done=sent && sent.row===last;
      html+='<div class="submitLine">'+(done?sent.msg:'提交后将公开昵称和分数'+rankButton('submit','提交本局 '+last.score+' 分',null))+'</div>';
    }
    show('ranks',trophy+'生存排行榜',html,'ranking');
    // Platform nicknames are untrusted plain text and never become HTML.
    if(online && rows) box.querySelectorAll('.global .rankLine:not(.titles)').forEach((line,i)=>{
      line.children[1].textContent=rows[model.page*5+i].nickname;
    });
  }
  function refreshRank(model,notice) {
    board=model;
    paintRank(model,null,notice);
    if(!model.online) return;
    Ranks.globalList(model.level).then(data=>{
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
  function rankUpdate() {
    if(shown==='ranks' && !board.online) paintRank(board,null);
  }
  function rankAction(id) {
    if(shown!=='ranks') return;
    if(id==='prev' || id==='next') {
      board.page+=id==='next'?1:-1;
      paintRank(board,board.data);
    } else if(id==='submit') {
      const last=Ranks.last();
      if(!board.online || board.origin!=='end' || !last || last.difficulty!==board.level || (sent && sent.row===last)) return;
      const receipt={row:last,msg:'正在提交本局成绩…'};
      sent=receipt;
      paintRank(board,board.data);
      const finish=message=>{
        receipt.msg=message;
        if(shown!=='ranks' || !board.online || board.level!==last.difficulty || sent!==receipt) return;
        refreshRank({level:board.level,origin:board.origin,online:Ranks.online(),page:0},
          Ranks.online()?'':'公开榜未授权，已切换到个人榜');
      };
      Ranks.submit(last).then(best=>finish('提交成功　·　个人最佳 '+best+' 分'),()=>finish('未确认提交结果，请稍后查看排名'));
    } else {
      const level=levels[id]?id:board.level;
      const online=id==='local'?false:id==='online'?true:board.online;
      refreshRank({level:level,origin:board.origin,online:online,page:0});
    }
  }
  function header(s) {
    let str='';
    if(s.mode==='survival') str='第 <b>'+s.wave+'</b> 波　剩余 '+s.alive[1];
    if(s.mode==='bomb') str='<b>'+s.score[0]+' : '+s.score[1]+'</b>　'+clock(s.timer)+'　'+s.alive.join(' v ');
    if(s.mode==='bio') str='<b>'+s.round+'/3</b>　'+clock(s.timer)+'　人类 '+s.alive[0]+'　感染 '+s.alive[1];
    if(s.phase==='buy') str=Sim.frozen(s)?'第 <b>'+s.wave+'</b> 波已守住':'回合 '+s.round+'　准备 <b>'+clock(s.timer)+'</b>';
    const next=s.phase==='countdown';
    $('waveLaunch').hidden=!next;
    if(next) {
      str='已守住 <b>'+s.wave+'</b> 波';
      label('waveTarget','第 '+(s.wave+1)+' 波');
      label('waveSeconds',Math.ceil(s.timer));
    }
    if(s.phase==='between') str='<b>'+s.score.join(' : ')+'</b>　下回合 '+clock(s.timer);
    let goal=s.objective;
    if(next) goal=ShopView.forecast(s) || '可走位、换弹';
    if (s.mode==='bomb' && s.phase!=='between') goal='第 '+s.round+' 回合 · '+goal;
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
        const tip=flash&&!warning?'二阶段 · '+def.second:
          def.skill+(warning?' '+(Math.ceil(boss.charge*10)/10).toFixed(1)+'s':'')+' · '+def.tip;
        label('bossAlert',tip);
      }
    }else if(bossWave)goal='清除敌人';
    if (s.phase==='buy') {
      goal=s.mode==='survival'?'补给中 · 战场暂停':s.mode==='bomb'?(s.attack?'防守方':'进攻方')+' · 等待光幕解除':'自由跑位 · 等待母体揭晓';
    } else if (s.mode==='bio' && !s.player.team && s.phase==='fight') goal=(s.player.kind==='hero'?'英雄 · ':'')+'火力 ×'+s.buff.toFixed(2);
    if (s.mode==='bio' && s.player.team===2 && s.phase==='fight')
      goal=(s.player.kind==='mother'?'母体':'变异体')+' · 近战感染';
    if (s.player.dead && s.phase==='fight') goal='观战中 · 8 倍速';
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
      bar.innerHTML=[talents,rounds].filter(ids=>ids.length).map(ids=>ids.map(id=>
        '<span title="'+Rogue.info(id).name+'" data-art="'+id+'"></span>'+(multi?'':'<b>'+Rogue.info(id).name+'</b>')).join('')).join('<i>×</i>')+
        '<em id="talentStatus"></em>';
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
    label('stock',p.weapon==='rocket'?' 限定':gun.mag?' / '+p.reserve:p.weapon==='blade'?'剑气':'近战');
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
    const primary = hero?'变身英雄':(s.phase==='buy' && !Sim.frozen(s)?'打开商店':s.action?'按住'+s.action:'');
    $('special').hidden=!primary || p.dead;
    label('special',primary+(Controls.isTouch()?'':' ['+key(hero?'hero':s.action?'use':'shop')+']'));
    if (p.reload) hint='换弹中';
    if (s.progress && s.mode==='bomb') {
      const team=s.bomb ? 1-s.attack : s.attack;
      const remaining=(1-s.progress)*(s.bomb?s.defuseSeconds:2.5);
      hint=(s.operator===0?'你':team?'敌方':'我方')+(s.bomb?'正在拆除':'正在安放')+'　'+remaining.toFixed(1)+'s';
    }
    $('actionBar').hidden=!(p.reload||s.progress);
    $('progress').style.width=(100*(s.progress||p.reload||0))+'%';
    label('notice',hint);
    label('keys',s.time<15 && !s.pickup && !Controls.isTouch()?moveKeys()+' 移动   右键拖动   左键开火   '+key('aim')+' 开镜   '+key('level')+' 回正':'');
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
  function update(s,aim,force) {
    header(s);killFeed(s);runHud(s);stats(s);hints(s,aim);
    if(force||s.time<mapTick||s.time-mapTick>=.067){View.map(s);mapTick=s.time;}
  }
  window.Screens = {setup:setup, close:close, help:help, pause:pause, end:end, shop:shop,
    ranks:ranks, rankAction:rankAction, rankUpdate:rankUpdate, rankOrigin:()=>board.origin,
    intel:intel, describe:describe, rewards:rewards, earned:earned, awakening:awakening,
    tickShop:ShopView.tick, build:build, choose:choose, update:update, current:()=>shown, fromPause:()=>guideFromPause};
}());
