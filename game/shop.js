// Only the live buy phase owns this screen. An offer is rolled by the simulation, never by drawing a tab.
(function () {
  'use strict';
  const icon=id=>'<span data-art="'+id+'"></span>';
  const coin=icon('coin');
  const battlefield={bomb:'战术采购',bio:'生化补给'};
  function forecast(s) {
    const wave=s.wave+1;
    if(wave%5===0 && s.bosses)return Bosses.defs[Bosses.peek(s)].name+'来袭';
    const fresh=Object.keys(Sim.enemies).map(k=>Sim.enemies[k]).filter(a=>a.wave===wave);
    if(fresh.length) return fresh.map(a=>a.name).join('、')+'登场';
    return wave%5===0?'巨型首领来袭':'';
  }
  const byId=id=>document.getElementById(id);
  function shelves(s,shelf) {
    const cost=Growth.refreshCost(s);
    const refresh='<button data-good="refresh" class="chip reroll"'+(s.player.money<cost?' disabled':'')+
      '><span data-ui="reload"></span>刷新 '+coin+cost+'</button>';
    return Workshop.navigation(s,shelf,refresh);
  }
  function offer(item) {
    const badge=item.icon===item.id?'<em>Lv.'+(item.level+(item.sold?0:1))+'</em>':'';
    return '<button class="goods'+(item.sold?' sold':'')+'" data-good="'+item.id+'"'+(item.disabled?' disabled':'')+'>'+
      '<span class="product">'+icon(item.icon)+'<b>'+item.name+'</b>'+badge+'</span>'+
      '<small>'+item.desc+'</small><span class="price">'+(item.sold?'已购入':coin+item.price)+'</span></button>';
  }
  function armory(s) {
    const list=Sim.items(s), p=s.player;
    function card(item) {
      const w=Sim.weapons[item.id];
      const state=item.equipped?' fitted':item.owned?' stocked':'';
      const price=item.equipped?'已装备':item.owned?'免费换装':coin+item.price;
      const damage=w && (w.pellets?w.damage+'×'+w.pellets:w.damage);
      const sub=w?damage+' 伤 · '+w.mag+' 发':item.desc;
      const title=w?item.name+' · '+item.desc+' · 移速 '+w.speed+' 格/秒 · '+sub:item.desc;
      return '<button type="button" class="goods arm'+state+'" data-good="'+item.id+'" title="'+title+
        '"'+(item.disabled?' disabled':'')+'><span class="product">'+icon(item.id)+'<b>'+item.name+
        '</b></span><small>'+sub+'</small><span class="price">'+price+'</span></button>';
    }
    function row(slot,name) {
      return '<div class="armRow '+slot+'"><span class="rowLabel">'+name+'</span>'+
        list.filter(i=>i.slot===slot).map(card).join('')+'</div>';
    }
    const reserves=p.owned.includes('rocket');
    const primary=reserves?p.previousPrimary:p.slots.primary;
    const loadout=primary?Sim.weapons[primary].name:'空';
    let heading='主 '+loadout+'　副 '+Sim.weapons[p.slots.secondary].name;
    let detail='同类枪仅在商店换装';
    if(reserves){
      heading='火箭筒 · 余 '+p.stock.rocket.ammo+' 发';
      detail='用尽回到'+Sim.weapons[primary||p.slots.secondary].name;
    } else if(s.mode==='bomb') {
      heading=s.attack?'防守方':'进攻方';
      detail='胜 +3000　负 +'+Math.min(2900,1900+500*s.streak);
    } else if(s.mode==='bio') detail='备战可自由跑位';
    const equip='<div class="armInfo"><b>'+heading+'</b><small>'+detail+'</small></div>';
    return '<div id="goods" class="armory">'+row('primary','主')+row('secondary','副')+
      '<div class="armRow"><span class="rowLabel supplyLabel">补</span>'+list.filter(i=>!i.slot).map(card).join('')+
      equip+'</div></div>';
  }
  function render(s,shelf,message) {
    const survival=s.mode==='survival', upgrade=shelf==='growth';
    const goods=upgrade?Growth.items(s).map(offer):[];
    const extra=survival && Workshop.extra(s,shelf);
    const note=extra?extra.note:survival && shelf==='weapons'?'补给满匣 · 备弹无上限':survival?((forecast(s)||'每项最高 Lv.10')+' · 关店后倒计时 3 秒'):
      s.mode==='bomb'?'光幕解除后商店关闭，存活保留装备':'护甲可挡一次感染，每回合重新配装';
    const title=survival?'第 '+s.wave+' 波完成 <span class="frozen"><span data-ui="pause"></span>战场冻结</span>':
      battlefield[s.mode]+' <span id="shopTimer"></span>';
    const tab=survival?shelves(s,shelf):'';
    const timer=survival?'':'<div class="shopClock"><i id="shopBar"></i></div>';
    const trophy=survival&&s.treasures.last;
    const loot=trophy?trophy.name+(trophy.duplicate?' 补甲 +'+trophy.armor:' Lv.'+trophy.level)+'　':'';
    const reward=loot+(survival&&s.bounty.result?Bounty.view(s).summary:'');
    const clue=survival&&s.bounty.contracts.length?forecast(s)+' · 可在悬赏页接单':
      survival&&s.wave===1?'天赋免费选能力和弹头 · 特殊道具买扳手':'';
    const summary=s.nuked?'炸弹清除 '+s.nuked+' 名 · 击败奖励已结算':s.recovered?'已回收 '+s.recovered+' 个弹药包':'';
    const info='<div class="shopFoot"><span id="shopInfo" role="status">'+(message||(upgrade&&(reward||clue||summary))||note)+'</span>'+
      '<button class="chip gold" data-cmd="back">'+(survival?'关店 · 下一波':'返回战场')+'</button></div>';
    const list=extra?extra.body:shelf==='build'?inventory(s):upgrade?'<div id="goods">'+goods.join('')+'</div>':armory(s);
    const body=timer+tab+list+info;
    return {body:body,title:title,style:(survival?'shop supply runShop':'shop')+(shelf==='weapons'?' armShop':'')};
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
