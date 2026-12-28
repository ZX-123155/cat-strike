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
    const refresh='<button data-good="refresh" class="chip reroll"'+(s.player.money<cost||s.market.offers.every(o=>o.locked)?' disabled':'')+
      '><span data-ui="reload"></span>刷新 '+coin+cost+'</button>';
    return Workshop.navigation(s,shelf,refresh);
  }
  function progress(s) {
    const m=s.market,key=m.tracked;
    const item=key&&Evolution.recipe(s,key);
    const done=m.earnedWave===s.wave&&m.unlocked.length;
    if(done)return '新进化 · '+m.unlocked.map(id=>Evolution.recipe(s,id).name).join('、')+'　去进化页查看';
    const hint=item?(s.player.owned.includes(key)?'':'需购'+Sim.weapons[key].name+' · ')+
      '追踪 '+item.name:'点击商品查看详情';
    const count=m.offers.filter(o=>o.locked).length;
    return hint+(count?'　锁定 '+count+' / 6':'　未锁商品下波换新');
  }
  function armory(s) {
    const list=Sim.items(s), p=s.player;
    const name=id=>Evolution.stage(s,id)?Evolution.recipe(s,id).name:Sim.weapons[id].name;
    function card(item) {
      const w=Sim.weapons[item.id],ascended=Evolution.stage(s,item.id);
      const product=ascended?name(item.id):item.name;
      const state=item.equipped?' fitted':item.owned?' stocked':'';
      const price=item.equipped?'已装备':item.owned?'换装':coin+item.price;
      const damage=w && (w.pellets?w.damage+'×'+w.pellets:w.damage);
      const size=w&&Sim.capacity(p,item.id);
      const reserve=w&&w.reserveMags?(item.owned?p.stock[item.id].reserve:size*w.reserveMags):null;
      const stats=reserve==null?damage+' 伤 · '+size+' 发':damage+'伤 '+size+'发 备'+reserve;
      const sub=ascended?Evolution.recipe(s,item.id).desc:w?stats:item.desc;
      const title=w?product+' · '+item.desc+' · 移速 '+Number((w.speed*Sim.paceScale).toFixed(2))+' 格/秒 · '+sub:item.desc;
      return '<button type="button" class="goods arm'+(ascended?' ascended':'')+state+'" data-good="'+item.id+'" title="'+title+
        '"'+(item.disabled?' disabled':'')+'><span class="product">'+icon(ascended?'evo:'+item.id+':'+Evolution.route(s,item.id)+':'+ascended:item.id)+'<b>'+product+
        '</b></span><small>'+sub+'</small><span class="price">'+price+'</span></button>';
    }
    function row(slot,name) {
      return '<div class="armRow '+slot+'"><span class="rowLabel">'+name+'</span>'+
        list.filter(i=>i.slot===slot).map(card).join('')+'</div>';
    }
    const reserves=p.owned.includes('rocket');
    const primary=reserves?p.previousPrimary:p.slots.primary;
    const loadout=primary?name(primary):'空';
    let heading='主 '+loadout+'　副 '+name(p.slots.secondary);
    let detail=s.mode==='survival'?'持有即可进化 · 可先用主枪过渡':'同类枪仅在商店换装';
    if(reserves){
      heading='火箭筒 · 余 '+p.stock.rocket.ammo+' 发';
      detail='用尽回到'+name(primary||p.slots.secondary);
    } else if(s.mode==='bomb') {
      heading=s.attack?'防守方':'进攻方';
      detail='胜 +3000　负 +'+Math.min(2900,1900+500*s.streak);
    } else if(s.mode==='bio') detail='备战可自由跑位';
    const carrier=s.mode==='bomb'&&!s.attack&&Sim.carrier(s);
    const equip=carrier?'<button class="armInfo carrierPick" data-carry="list"><b>持包 · '+carrier.callsign+
      '</b><small>点击换人</small></button>':'<div class="armInfo"><b>'+heading+'</b><small>'+detail+'</small></div>';
    return '<div id="goods" class="armory">'+row('primary','主')+row('secondary','副')+
      '<div class="armRow"><span class="rowLabel supplyLabel">补</span>'+list.filter(i=>!i.slot).map(card).join('')+
      equip+'</div></div>';
  }
  function packList(s) {
    const team=s.units.filter(a=>a.team===s.attack&&!a.dead);
    return '<div class="packHead">'+icon('bomb')+'选择持包人 <small>阵亡掉包，队友可接手</small>'+
      '<button class="chip" data-carry="cancel">返回采购</button></div><div class="packList">'+
      team.map((a,i)=>{
        const selected=a.id===s.pack.owner;
        return '<button class="chip'+(selected?' chosen':'')+'" data-carry="'+a.id+'" aria-pressed="'+selected+'">'+
          (selected?icon('bomb'):'<small>'+(i+1)+'</small>')+(a===s.player?'我来带':a.callsign)+'</button>';
      }).join('')+'</div>';
  }
  function render(s,shelf,message) {
    const survival=s.mode==='survival', upgrade=shelf==='growth';
    const extra=survival && Workshop.extra(s,shelf);
    const note=extra?extra.note:survival && shelf==='weapons'?'补给满匣 · 备弹无上限':survival?progress(s):
      s.mode==='bomb'?(s.attack?'光幕消失后守点 · 靠近装置长按拆除':'点右下角换持包人 · 持包到 A / B 安放'):'护甲可挡一次感染，每回合重新配装';
    const title=survival?'第 '+s.wave+' 波完成 <span class="frozen"><span data-ui="pause"></span>战场冻结</span><button class="manualLink" data-cmd="manual">手册</button>':
      battlefield[s.mode]+' <span id="shopTimer"></span>';
    const tab=survival?shelves(s,shelf):'';
    const timer=survival?'':'<div class="shopClock"><i id="shopBar"></i></div>';
    const trophy=survival&&s.treasures.last;
    const loot=trophy?trophy.name+(trophy.duplicate?' 补甲 +'+trophy.armor:' Lv.'+trophy.level)+'　':'';
    const unlocked=survival&&s.market.earnedWave===s.wave?s.market.unlocked:[];
    const reward=loot+(unlocked.length?'已进化 '+unlocked.map(id=>Evolution.recipe(s,id).name).join('、'):
      survival&&s.bounty.result?Bounty.view(s).summary:'');
    const clue=survival&&s.bounty.contracts.length?forecast(s)+' · 可在悬赏页接单':
      survival&&s.wave===1&&s.market.tracked&&!s.market.manual?'第 5 波 '+Bosses.defs[Bosses.peek(s)].name+
        ' · 推荐'+Sim.weapons[s.market.tracked].name+' · 进化页看配方':'';
    const summary=s.nuked?'炸弹清除 '+s.nuked+' 名 · 击败奖励已结算':s.recovered?'已回收 '+s.recovered+' 个弹药包':'';
    const info='<div class="shopFoot"><span id="shopInfo" role="status">'+(message||(upgrade&&(reward||clue||summary))||note)+'</span>'+
      '<button class="chip gold" data-cmd="back">'+(survival?'关店 · 下一波':'返回战场')+'</button></div>';
    const list=shelf==='carrier'?packList(s):extra?extra.body:shelf==='build'?inventory(s):upgrade?Workshop.market(s):armory(s);
    const body=timer+tab+list+info;
    return {body:body,title:title,style:(survival?'shop supply runShop':'shop')+(shelf==='weapons'||shelf==='carrier'?' armShop':'')};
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
