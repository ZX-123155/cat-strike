(function () {
  'use strict';
  const $ = id=>document.getElementById(id);
  const names = {survival:'生存模式', bomb:'爆破模式', bio:'生化模式'};
  const levels = {easy:'简单',normal:'中等',hard:'困难'};
  const intro = {
    survival: '击败敌人赚金币，点右上角购买武器、护甲和弹药。脱战 5 秒后回血，每 5 波迎战巨型首领。',
    bomb: 'AI 补齐双方阵容，先赢 3 回合。到 A 或 B 点长按安放或拆除。',
    bio: '12 人中随机选出一名母体。近战感染人类，人类越少火力越强，最后 3 人可变身英雄。'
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
    box.innerHTML = header + '<div class="content">'+body+'</div>';
    UIArt.populate(box); veil.hidden=false; box.scrollTop=0;
  }
  function choices(title,key,values,selected) {
    const chips = Object.keys(values).map(id=>'<button aria-pressed="'+(String(selected)===id)+'" class="chip'+(String(selected)===id?' chosen':'')+
      '" data-choice="'+key+'" data-value="'+id+'">'+values[id]+'</button>');
    return '<div class="choices"><label>'+title+'</label>'+chips.join('')+'</div>';
  }
  function setup(config) {
    const mode=config.mode;
    const maps = mode==='bomb'?['mill','isle']:['dock','town'];
    const cards = maps.map(id=>'<button class="map'+(config.map===id?' chosen':'')+
      '" data-choice="map" data-value="'+id+'"><canvas id="prev-'+id+'"></canvas>'+Maps[id].name+'</button>');
    let html='<p>'+intro[mode]+'</p>'+row(cards.join(''));
    if (mode==='bomb') {
      html+=choices('对战人数','size',{'5':'5v5','10':'10v10','20':'20v20'},config.size)+
        choices('我的阵营','side',{attack:'进攻方',defend:'防守方'},config.side);
    }
    html+=choices('人机难度','difficulty',levels,config.difficulty);
    html+=row((mode==='survival'?rankBtn():'')+btn('start','开始战斗','gold'));
    show('setup',names[mode],html,mode==='bomb'?'setup tactical':'setup',mode);
    maps.forEach(id=>View.preview($('prev-'+id),id,mode));
  }
  function choose(el,config) {
    const key=el.dataset.choice;
    config[key]=key==='size'?Number(el.dataset.value):el.dataset.value;
    for (const b of box.querySelectorAll('[data-choice="'+key+'"]')) {
      b.classList.toggle('chosen',b===el);
      b.setAttribute('aria-pressed',b===el?'true':'false');
    }
  }
  function help(fromPause) {
    guideFromPause=fromPause;
    const entries = [
      ['移动与转向','左侧摇杆移动，右侧滑动转向。拖着开火键也能转向。'],
      ['瞄准与开火','准星变黄表示能命中。按住开火键连射，点准镜放大，再点退出。'],
      ['弹药与补给','右侧环形箭头换弹，双箭头切枪。右上角金币打开商店。'],
      ['战场标记','小地图浅黄箭头是你，青色是队友，红色是敌人，绿色是感染者。'],
      ['键鼠操作','WASD 移动，拖鼠标右键或方向键转向，左键或 J 开火。']
    ];
    const list=entries.map(pair=>'<div><b>'+pair[0]+'</b><span>'+pair[1]+'</span></div>');
    show('help','玩法说明','<div class="controls">'+list.join('')+'</div>'+
      '<p class="desktopHelp">空格跳跃　F 瞄准　R 换弹　Q 换枪　B 商店<br>长按 E 安拆　H 变身　Esc 暂停　数字 1–5 选武器</p>'+row(btn('back','知道了','gold')));
  }
  function shop(s,message) {
    const bomb=s.mode==='bomb';
    const cards=Sim.items(s).map(item=>{
      const disabled=item.disabled?' disabled':'';
      const cost = s.player.owned.indexOf(item.id)>=0?'已拥有':item.price+' 金币';
      return '<button class="goods" data-good="'+item.id+'"'+disabled+'>'+icon(item.id)+'<b>'+item.name+
        '</b><small>'+item.desc+'</small><span class="price">'+cost+'</span></button>';
    });
    const p=s.player;
    const economy='<div class="loadout economy"><small>回合 '+s.round+'　/　'+(s.attack?'防守方':'进攻方')+'</small><b>获胜 +3000　击败 +200</b><small>本回合失利 +'+Math.min(2900,1900+500*s.streak)+'　·　上限 9000</small></div>';
    const held='<div class="loadout"><small>当前装备</small>'+icon(p.weapon)+'<b>'+Sim.weapons[p.weapon].name+'</b><small>护甲 '+p.armor+' / 50</small></div>';
    const note = bomb?'开战后商店关闭，存活可保留装备。':'武器购入后自动装备，整局可用。';
    const actions = bomb?btn('back','返回战场')+btn('ready','立即开战','gold'):btn('back','继续战斗','gold');
    show('shop',bomb?'购买阶段 <span id="shopTimer"></span>':'补给商店',
      '<div id="goods">'+cards.join('')+(bomb?economy:held)+'</div><div id="shopInfo">'+(message||note)+'</div>'+row(actions),'shop');
    label('bank',s.player.money+' 金币');
    if(bomb) tickShop(s);
  }
  function tickShop(s) { if($('shopTimer')) label('shopTimer','　'+Math.ceil(s.timer)+'s'); }
  function pause(s,sound) {
    show('pause','战斗暂停','<p>'+names[s.mode]+'　/　'+s.map.name+'　/　'+levels[s.difficulty]+'</p>'+
      '<div id="soundLine">游戏音效<button class="chip" data-cmd="sound">'+(sound?'已开启':'已关闭')+'</button></div>'+
      row(btn('back','继续战斗','gold'))+row(btn('help','操作说明')+btn('home','返回大厅')),'narrow');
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
    const tabs=Object.keys(levels).map(id=>rankButton(id,levels[id],level===id)).join('');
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
    if(s.mode==='survival') str='第 <b>'+s.wave+'</b> 波　'+(s.phase==='between'?'下波 '+clock(s.timer):'剩余 '+s.alive[1]);
    if(s.mode==='bomb') str='<b>'+s.score[0]+' : '+s.score[1]+'</b>　'+clock(s.timer)+'　'+s.alive.join(' v ');
    if(s.mode==='bio') str=clock(s.timer)+'　人类 '+s.alive[0]+'　感染 '+s.alive[1];
    if(phaseText!==str){$('stats').innerHTML=str;phaseText=str;}
    let goal=s.objective;
    if (s.mode==='bomb' && s.phase!=='between') goal='第 '+s.round+' 回合 · '+goal;
    if(s.mode==='survival' && s.phase==='between' && s.wave===1 && !s.player.owned.includes('rifle')) {
      goal=s.player.money>=1200?'金币够了，去商店买步枪':'在商店补充护甲和弹药';
    }
    if(s.mode==='survival' && s.phase==='fight' && s.wave%5===0){
      const boss=s.actors.find(a=>a.kind==='boss'&&!a.dead);
      goal=boss?'巨型首领　'+boss.hp+' / '+boss.maxHp:'清除敌人';
    }
    if (s.mode==='bio' && s.countdown) goal='母体出现倒计时 '+Math.ceil(s.countdown);
    else if (s.mode==='bio' && !s.player.team) goal=(s.player.kind==='hero'?'英雄 · ':'')+'火力 ×'+s.buff.toFixed(2);
    if (s.player.dead && s.phase==='fight') goal='观战中 · 8 倍速';
    label('objective',goal);
  }
  function stats(s) {
    const p=s.player;
    label('hp',Math.ceil(p.hp));label('armor',p.armor);label('kills',p.team===2?'感染 '+(p.infections||0):'击败 '+p.kills);
    $('hpbar').style.width=(100*p.hp/p.maxHp)+'%';
    $('hpbar').style.backgroundColor=p.hp<p.maxHp*.3?'#ff604f':'#5ce590';
    $('hurt').classList.toggle('visible',p.flash>0);
    const gun=Sim.weapons[p.weapon];
    label('gun',gun.name);
    label('bullets',gun.mag?p.ammo:'');
    label('stock',gun.mag?' / '+p.reserve:'近战');
    $('bullets').style.color=p.ammo<=3?'#ffac45':'#fffbe6';
    const canBuy=(s.mode==='survival'||s.phase==='buy')&&!p.dead;
    $('buy').hidden=s.mode==='bio';$('buy').disabled=!canBuy;
    $('buy').lastElementChild.hidden=!canBuy;
    label('cash',p.money);
  }
  function hints(s,aim) {
    const p=s.player, hero=s.canHero;
    let hint=s.notice;
    const primary = hero?'变身英雄':(s.phase==='buy'?'立即开战':s.action?'按住'+s.action:'');
    $('special').hidden=!primary || p.dead;
    label('special',primary+(Controls.isTouch()?'':hero?' [H]':s.action?' [E]':' [Enter]'));
    if (p.reload) hint='换弹中';
    if (s.progress && s.mode==='bomb') {
      const team=s.bomb ? 1-s.attack : s.attack;
      const remaining=(1-s.progress)*(s.bomb?s.defuseSeconds:2.5);
      hint=(s.operator===0?'你':team?'敌方':'我方')+(s.bomb?'正在拆除':'正在安放')+'　'+remaining.toFixed(1)+'s';
    }
    $('actionBar').hidden=!(p.reload||s.progress);
    $('progress').style.width=(100*(s.progress||p.reload||0))+'%';
    label('notice',hint);
    label('keys',s.time<12?'WASD 移动   右键拖动转向   左键开火   F 瞄准   B 商店':'');
    const claw=p.weapon==='claw';
    for(const id of ['cycle','aim','reload']) {
      const el=touchBtns[id];
      el.hidden=claw||(p.weapon==='knife'&&id!=='cycle');
    }
    touchBtns.aim.classList.toggle('on',!!aim);
  }
  const touchBtns={};
  $('touch').querySelectorAll('button').forEach(el=>{touchBtns[el.dataset.act]=el;});
  function update(s,aim,force) {
    header(s);stats(s);hints(s,aim);
    if(force||s.time<mapTick||s.time-mapTick>=.067){View.map(s);mapTick=s.time;}
  }
  window.Screens = {setup:setup, close:close, help:help, pause:pause, end:end, shop:shop,
    ranks:ranks, rankAction:rankAction, rankUpdate:rankUpdate, rankOrigin:()=>board.origin,
    tickShop:tickShop, choose:choose, update:update, current:()=>shown, fromPause:()=>guideFromPause};
}());
