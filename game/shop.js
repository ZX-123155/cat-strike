// Only the live buy phase owns this screen. An offer is rolled by the simulation, never by drawing a tab.
(function () {
  'use strict';
  const icon=id=>'<span data-art="'+id+'"></span>';
  const coin=icon('coin');
  const battlefield={bomb:'战术采购',bio:'生化补给'};
  function forecast(s) {
    const wave=s.wave+1;
    const fresh=Object.keys(Sim.enemies).map(k=>Sim.enemies[k]).filter(a=>a.wave===wave);
    if(fresh.length) return fresh.map(a=>a.name).join('、')+'登场';
    return wave%5===0?'巨型首领来袭':'';
  }
  const byId=id=>document.getElementById(id);
  function shelves(s,shelf) {
    const tab=(id,text,selected)=>'<button data-shelf="'+id+'" class="chip'+(selected?' chosen':'')+
      '" aria-pressed="'+selected+'">'+text+'</button>';
    const cost=Growth.refreshCost(s);
    const refresh='<button data-good="refresh" class="chip reroll"'+(s.player.money<cost?' disabled':'')+
      '><span data-ui="reload"></span>刷新 '+coin+cost+'</button>';
    return '<div class="shelves">'+tab('growth','随机强化',shelf==='growth')+tab('weapons','武器补给',shelf==='weapons')+
      tab('build','本局成长',shelf==='build')+
      (shelf==='growth'?refresh:'<span>生命 '+Math.ceil(s.player.hp)+' / '+s.player.maxHp+'</span>')+'</div>';
  }
  function offer(item,owned,upgrade) {
    const card=upgrade && item.icon===item.id;
    const badge=card?'<em>Lv.'+(item.level+(item.sold?0:1))+'</em>':'';
    const paid=owned || item.sold;
    const price=paid?(owned?'已拥有':'已购入'):coin+item.price;
    const desc=owned?Sim.weapons[item.id].desc:item.desc;
    return '<button class="goods'+(paid?' sold':'')+'" data-good="'+item.id+'"'+(item.disabled?' disabled':'')+'>'+
      '<span class="product">'+icon(item.icon||item.id)+'<b>'+item.name+'</b>'+badge+'</span>'+
      '<small>'+desc+'</small><span class="price">'+price+'</span></button>';
  }
  function loadout(s) {
    const p=s.player;
    if(s.mode==='survival') return '<div class="loadout"><small>手持武器</small>'+icon(p.weapon)+
      '<b>'+Sim.weapons[p.weapon].name+'</b><small>护甲 '+p.armor+' / 50</small></div>';
    const bomb=s.mode==='bomb';
    const detail=bomb?(s.attack?'防守方':'进攻方'):'共 3 回合';
    const mid=bomb?'获胜 +3000　击败 +200':'准备期可自由跑位';
    const last=bomb?'本次失利 +'+Math.min(2900,1900+500*s.streak)+'　·　上限 9000':'开战时揭晓母体身份';
    return '<div class="loadout economy"><small>第 '+s.round+' 回合　/　'+detail+'</small><b>'+
      mid+'</b><small>'+last+'</small></div>';
  }
  function render(s,shelf,message) {
    const survival=s.mode==='survival', upgrade=shelf==='growth', p=s.player;
    const goods=(upgrade?Growth.items(s):Sim.items(s)).map(i=>offer(i,p.owned.indexOf(i.id)>=0,upgrade));
    const note=survival?((forecast(s)||'每项最高 Lv.10')+' · 关店后倒计时 3 秒'):
      s.mode==='bomb'?'光幕解除后商店关闭，存活保留装备':'护甲可挡一次感染，每回合重新配装';
    const title=survival?'第 '+s.wave+' 波完成 <span class="frozen"><span data-ui="pause"></span>战场冻结</span>':
      battlefield[s.mode]+' <span id="shopTimer"></span>';
    const tab=survival?shelves(s,shelf):'';
    const timer=survival?'':'<div class="shopClock"><i id="shopBar"></i></div>';
    const info='<div class="shopFoot"><span id="shopInfo" role="status">'+(message||note)+'</span>'+
      '<button class="chip gold" data-cmd="back">'+(survival?'关店 · 下一波':'返回战场')+'</button></div>';
    const list=shelf==='build'?inventory(s):'<div id="goods">'+goods.join('')+(upgrade?'':loadout(s))+'</div>';
    const body=timer+tab+list+info;
    return {body:body,title:title,style:survival?'shop supply':'shop'};
  }
  function tick(s) {
    const label=byId('shopTimer');
    if(!label) return;
    const sec=Math.ceil(s.timer)+'s';
    if(label.textContent!==sec) {
      label.textContent=sec;
      byId('panel').classList.toggle('ending',s.timer<=3);
    }
    byId('shopBar').style.transform='scaleX('+Math.min(1,Math.max(0,s.timer/10))+')';
  }
  function inventory(s) {
    const items=Growth.details(s).map(i=>'<div class="perk'+(i.level?' active':'')+'">'+
      icon(i.id)+'<span>'+i.name+' <b>Lv.'+i.level+'</b><small>'+i.desc+'</small></span></div>');
    return '<div class="perks">'+items.join('')+'</div>';
  }
  window.ShopView={render:render,tick:tick,inventory:inventory,forecast:forecast};
}());
