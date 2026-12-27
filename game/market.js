// 生存商店。六格是唯一可交易的局内成长库存，图鉴、换装和切页均不触发抽货。
(function(){
  'use strict';
  const {Growth,Rogue,Engineer,Gadgets,Evolution,Bosses}=window;
  const owns=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
  const trainingPrice=level=>260+140*level;
  const available=s=>s.mode==='survival'&&s.market&&s.phase==='buy'&&s.market.wave===s.wave&&
    !s.player.dead&&s.player.hp>0;
  function init(s){
    if(s.mode!=='survival')return;
    s.market={seed:s.seed>>>0,wave:0,rng:0,offers:[],
      tracked:'',manual:false,priority:false,unlocked:[],earnedWave:0};
  }
  function random(m){
    let x=m.rng;
    x^=x<<13;x^=x>>>17;x^=x<<5;
    m.rng=x>>>0;
    return m.rng/4294967296;
  }
  function choose(m,pool){
    return pool.length?pool[Math.floor(random(m)*pool.length)]:null;
  }
  function plan(s){
    // 优先补齐已有遗物的武器，再看下一位首领。初见时优先推荐已持有或价格较低的武器。
    const next=Bosses.peek(s),held=s.player.owned,book=Evolution.recipes;
    let best='',score=-Infinity;
    for(const id of Object.keys(book)){
      if(id==='rocket'||Evolution.has(s,id))continue;
      const r=Evolution.recipe(s,id),ready=s.treasures.levels[r.relic],have=held.includes(id),lv=s.rogue.levels;
      if(!ready&&r.relic!==next)continue;
      const value=(ready?8:0)+(have?4:0)+Number(!!lv[r.skill])+Number(!!lv[r.round])-
        (have?0:window.Sim.weapons[id].price/4000);
      if(value>score){score=value;best=id;}
    }
    return best;
  }
  function track(s,id){
    if(!available(s)||!(id==='auto'||id==='off'||owns(Evolution.recipes,id)))return '';
    const m=s.market;
    if(Evolution.has(s,id))return '这把武器已进化';
    m.manual=id!=='auto';
    m.tracked=m.manual?(id==='off'?'':id):plan(s);
    m.priority=!!m.tracked;
    if(!m.tracked)return m.manual?'已暂停追踪 · 下批随机抽取':'已恢复自动推荐';
    const r=Evolution.recipe(s,m.tracked);
    return '追踪 '+r.name+' · '+(!s.rogue.levels[r.skill]||!s.rogue.levels[r.round]?'轮换时优先补缺，同款请锁定':'天赋和弹头已齐');
  }
  function talent(s,kind,previous,focus){
    const m=s.market,lv=s.rogue.levels;
    if(m.offers.some(o=>o.locked&&!o.sold&&o.kind===kind))return null;
    // 进化追踪只调高新货的优先级，不代替玩家锁定上一批。
    const pool=Object.keys(Rogue[kind]).filter(id=>!previous.has(id)&&!(lv[id]>=3));
    if(!pool.length)return null;
    const preferred=focus&&focus[kind];
    const active=Rogue.loadout(s,kind).filter(id=>pool.includes(id));
    const current=active.length>1?choose(m,active):active[0];
    // 没有待学材料时给当前搭配留升级机会，避免大池淹没常用天赋。
    const id=preferred&&!lv[preferred]&&pool.includes(preferred)?preferred:
      current&&random(m)<.19?current:choose(m,pool);
    const level=lv[id]||0,info=Rogue.info(id,level+1);
    return {id,kind,icon:id,name:info.name,level,cap:3,desc:info.desc,detail:info.detail,explain:info.explain,
      price:trainingPrice(level),focus:id===preferred&&!level};
  }
  function stock(s){
    const m=s.market,refreshes=s.growth.refreshes;
    const batch=m.offers, previous=new Set(batch.map(o=>o.id));
    const pinned=o=>!!(o&&o.locked&&!o.sold);
    const pins=batch.filter(pinned),space=6-pins.length;
    if(!m.manual||Evolution.has(s,m.tracked)){m.manual=false;m.tracked=plan(s);}
    const focus=(m.priority||refreshes%3===0)&&Evolution.recipe(s,m.tracked);
    m.priority=false;
    // 先扣除所有锁格的容量，避免某个接近耗尽的品类重新入池时挤出第七格。
    const offers=Growth.items(s).filter(o=>!previous.has(o.id)).map(i=>Object.assign(i,{kind:'growth',cap:10}));
    for(const k of ['skill','round']){
      if(offers.length>=space)break;
      const item=talent(s,k,previous,focus);
      if(item)offers.push(item);
    }
    // 优先留一个工程格，避免追踪、扳手合成或购买后等逻辑无意中把旧货放回。
    const tools=Engineer.items(s).filter(i=>!i.cap||i.level<i.cap);
    const gadgets=Gadgets.items(s).filter(i=>i.level<i.cap);
    const selected=new Set(previous);
    function pick(pool){
      return choose(m,pool.filter(i=>!selected.has(i.id)));
    }
    function add(item){
      selected.add(item.id);
      offers.push(Object.assign({},item,{kind:'special',icon:item.id}));
    }
    const kits=tools.filter(i=>i.counts);
    const building=kits.filter(i=>i.level&&i.level%3);
    if(offers.length<space && !pins.some(o=>owns(s.eng.levels,o.id))){
      const kit=building.length&&random(m)<.36?pick(building):
        ((!refreshes&&s.wave===1)||random(m)<.32)?pick(kits):null;
      const tool=kit||pick(tools);
      if(tool)add(tool);
    }
    while(offers.length<space){
      const item=pick(gadgets)||pick(tools);
      if(!item)break;
      add(item);
    }
    // 有限商品耗尽时，用未出过的补给补齐空位。与四种可重复工程扳手共 12 种。
    if(offers.length<space){
      const supplies=Growth.backfill(s,space-offers.length);
      for(const item of supplies)offers.push(Object.assign(item,{kind:'growth',cap:10}));
    }
    // 锁定商品固定在原位置。其余依照本批顺序填空，不重算锁定价格。
    let cursor=0;
    m.offers=Array.from({length:6},(_,i)=>pinned(batch[i])?batch[i]:offers[cursor++]);
    // 只记录报价与售出状态。余额等动态条件在读取时重算。
    m.offers=m.offers.map(o=>({locked:!!o.locked,id:o.id,icon:o.icon,name:o.name,kind:o.kind,desc:o.desc,explain:o.explain||'',detail:o.detail||'',
      level:o.level,cap:o.cap,price:o.price,focus:!!o.focus,sold:false}));
  }
  function open(s){
    const m=s.market;
    if(!m||s.mode!=='survival'||s.phase!=='buy'||s.player.dead||s.player.hp<=0||
       m.wave>=s.wave||s.actors.some(a=>!a.dead))return;
    m.wave=s.wave;
    m.rng=(Math.imul(m.seed,0x846ca68b)^Math.imul(m.wave,0x9e3779b1)^0x5d588b65)>>>0||1;
    // 保留原批次供 stock 排除。只有未售出的锁定格能原样跨波。
    Growth.roll(s);
    stock(s);
  }
  function items(s){
    if(!s.market)return [];
    const growth=Growth.items(s),closed=!available(s);
    return s.market.offers.map(o=>{
      const now=o.kind==='growth'&&growth.find(g=>g.id===o.id);
      const disabled=!!(closed||o.sold||!Number.isSafeInteger(o.price)||o.price<=0||s.player.money<o.price||(now&&now.disabled));
      return Object.assign({},o,{disabled});
    });
  }
  function buy(s,id){
    const fail='当前无法购买';
    if(!available(s))return fail;
    const m=s.market,p=s.player;
    if(id==='refresh'){
      if(m.offers.every(o=>o.locked))return '全部已锁定 · 先解锁一格';
      const before=s.growth.refreshes;
      const message=Growth.buy(s,id);
      if(s.growth.refreshes===before+1)stock(s);
      return message;
    }
    const item=items(s).find(o=>o.id===id);
    if(!item||item.disabled)return fail;
    let result;
    if(item.kind==='skill'||item.kind==='round'){
      const old=Rogue.loadout(s,item.kind);
      if(item.price!==trainingPrice(s.rogue.levels[id]||0)||!Rogue.acquire(s,id))return fail;
      p.money-=item.price;
      const replaced=item.kind==='skill'&&old.length===Rogue.limit&&!old.includes(id)?Rogue.info(old[0]).name:'';
      result='已装备 '+item.name+' Lv.'+(1+item.level)+(replaced?' · 换下 '+replaced:'');
    }else{
      const before=p.money;
      const source=item.kind==='growth'?Growth:owns(s.eng.levels,id)?Engineer:Gadgets;
      result=source.buy(s,id);
      if(before===p.money)return result||fail;
    }
    Object.assign(m.offers.find(o=>o.id===id),{sold:true,locked:false});
    return result;
  }
  function lock(s,id){
    if(!available(s))return '';
    const offer=s.market.offers.find(o=>o.id===id&&!o.sold);
    if(!offer)return '';
    offer.locked=!offer.locked;
    return offer.locked?'已锁定 '+offer.name+' · 刷新和跨波保留原价':'已解锁 '+offer.name;
  }
  // 等级奖励和商店完全独立。锁定物品不参与抽取，避免同一件唯一道具既中奖又占用货位。
  function draft(s){
    const xp=s.xp;
    if(!xp||xp.points<xp.next||xp.choices.length||s.phase!=='fight'||s.player.dead)return;
    xp.points-=xp.next;
    xp.level++;
    xp.next=36+16*(xp.level-1)+Math.floor(.6*(xp.level-1)*(xp.level-1));
    const reserved=new Set(s.market.offers.filter(o=>o.locked&&!o.sold).map(o=>o.id));
    const pick=pool=>choose(xp,pool.filter(id=>!reserved.has(id)));
    const base=pick(Object.keys(s.growth.levels).filter(id=>s.growth.levels[id]<10));
    const gadget=pick(Gadgets.ids.filter(id=>!s.gadgets.levels[id]));
    const learned=Object.keys(Rogue.skill).filter(id=>!(s.rogue.levels[id]>=3));
    const active=Rogue.loadout(s,'skill').filter(id=>learned.includes(id));
    const skill=(active.length&&random(xp)<.35&&pick(active))||pick(learned);
    const cards=[];
    if(base)cards.push(Object.assign({},Growth.preview(s,base),{kind:'growth'}));
    if(gadget)cards.push(Object.assign({},Gadgets.items(s).find(o=>o.id===gadget),{kind:'special'}));
    if(skill){
      const level=s.rogue.levels[skill]||0;
      cards.push(Object.assign({},Rogue.info(skill,level+1),{icon:skill,level,kind:'skill'}));
    }
    // 极长局耗尽某一类型时仍有三选一，补给不覆盖已有物品。
    const extras=[
      {id:'xpCash',icon:'coin',name:'战地津贴',explain:'立即获得 500 金币，留到下一次开店使用。'},
      {id:'xpAmmo',icon:'ammo',name:'快速补给',explain:'所有常规枪立即装满，并增加 4 匣备弹。'},
      {id:'xpVital',icon:'health',name:'活力果实',explain:'本局生命上限提高 5 点，立即回复 5 点生命。'}
    ];
    while(cards.length<3)cards.push(Object.assign({kind:'bonus',level:0},extras.shift()));
    xp.choices=cards.map(o=>({id:o.id,name:o.name,kind:o.kind,icon:o.icon||o.id,
      level:o.level+1,explain:o.explain||o.detail||o.desc}));
  }
  window.Market={init,open,items,buy,track,plan,lock,draft};
}());
