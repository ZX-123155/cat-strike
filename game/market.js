// 生存商店。六格是唯一可交易的局内成长库存，图鉴、换装和切页均不触发抽货。
(function(){
  'use strict';
  const {Growth,Rogue,Engineer,Gadgets,Evolution,Bosses}=window;
  const owns=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
  const available=s=>s.mode==='survival'&&s.market&&s.phase==='buy'&&s.market.wave===s.wave&&
    !s.player.dead&&s.player.hp>0;
  function init(s){
    if(s.mode!=='survival')return;
    s.market={seed:s.seed>>>0,wave:0,rng:0,offers:[],free:{skill:0,round:0},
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
    return '追踪 '+r.name+' · '+(!s.rogue.levels[r.skill]||!s.rogue.levels[r.round]?'下批优先出现缺少的材料':'天赋和弹头已齐');
  }
  function talent(s,kind,previous,focus){
    const m=s.market,lv=s.rogue.levels;
    const ids=Object.keys(Rogue[kind]).filter(id=>!(lv[id]>=3));
    if(!ids.length)return null;
    const pool=ids.filter(id=>!previous.has(id));
    const preferred=focus&&focus[kind];
    const active=Rogue.loadout(s,kind).filter(id=>pool.includes(id));
    const current=active.length>1?choose(m,active):active[0];
    // 没有待学材料时给当前搭配留升级机会，避免大池淹没常用天赋。
    const id=preferred&&!lv[preferred]?preferred:
      pool.includes(current)&&random(m)<.19?current:choose(m,pool.length?pool:ids);
    const level=lv[id]||0,info=Rogue.info(id,level+1);
    return {id,kind,icon:id,name:info.name,level,cap:3,desc:info.desc,detail:info.detail,
      price:m.free[kind]?0:260+level*140,focus:id===preferred&&!level};
  }
  function stock(s){
    const m=s.market,refreshes=s.growth.refreshes;
    const previous=new Set(m.offers.map(o=>o.id));
    if(!m.manual||Evolution.has(s,m.tracked)){m.manual=false;m.tracked=plan(s);}
    const focus=(m.priority||refreshes%3===0)&&Evolution.recipe(s,m.tracked);
    m.priority=false;
    const offers=Growth.items(s).map(i=>Object.assign(i,{kind:'growth',cap:10}));
    for(const k of ['skill','round']){
      const item=talent(s,k,previous,focus);
      if(item)offers.push(item);
    }
    // 一格常驻工程池，一格优先新奇物。四种扳手可反复合成，所有有限道具满级后仍能补满六格。
    const tools=Engineer.items(s).filter(i=>!i.cap||i.level<i.cap);
    const gadgets=Gadgets.items(s).filter(i=>i.level<i.cap);
    const selected=new Set();
    function pick(pool){
      const usable=pool.filter(i=>!selected.has(i.id));
      const fresh=usable.filter(i=>!previous.has(i.id));
      return choose(m,fresh.length?fresh:usable);
    }
    function add(item){
      selected.add(item.id);
      offers.push(Object.assign({},item,{kind:'special',icon:item.id}));
    }
    const kits=tools.filter(i=>i.counts);
    const building=kits.filter(i=>i.level&&i.level%3);
    if(building.length&&random(m)<.36)add(pick(building));
    else if((!refreshes&&s.wave===1)||random(m)<.32)add(pick(kits));
    else add(pick(tools));
    while(offers.length<6)add(pick(gadgets)||pick(tools));
    // 只记录报价与售出状态。余额等动态条件在读取时重算。
    m.offers=offers.map(o=>({id:o.id,icon:o.icon,name:o.name,kind:o.kind,desc:o.desc,detail:o.detail||'',
      level:o.level,cap:o.cap,price:o.price,focus:!!o.focus,sold:false}));
  }
  function open(s){
    const m=s.market;
    if(!m||s.mode!=='survival'||s.phase!=='buy'||s.player.dead||s.player.hp<=0||
       m.wave>=s.wave||s.actors.some(a=>!a.dead))return;
    m.wave=s.wave;
    m.rng=(Math.imul(m.seed,0x846ca68b)^Math.imul(m.wave,0x9e3779b1)^0x5d588b65)>>>0||1;
    m.offers=[];
    for(const k of ['skill','round']){
      const room=Object.keys(Rogue[k]).reduce((n,id)=>n+3-(s.rogue.levels[id]||0),0);
      m.free[k]=Math.min(room,m.free[k]+1);
    }
    Growth.roll(s);
    stock(s);
  }
  function items(s){
    if(!s.market)return [];
    const growth=Growth.items(s),closed=!available(s);
    return s.market.offers.map(o=>{
      const now=o.kind==='growth'&&growth.find(g=>g.id===o.id);
      const disabled=!!(closed||o.sold||s.player.money<o.price||(now&&now.disabled));
      return Object.assign({},o,{disabled});
    });
  }
  function buy(s,id){
    const fail='当前无法购买';
    if(!available(s))return fail;
    const m=s.market,p=s.player;
    if(id==='refresh'){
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
      if((item.price===0&&!m.free[item.kind])||!Rogue.acquire(s,id))return fail;
      if(item.price===0)m.free[item.kind]--;
      p.money-=item.price;
      const replaced=old.length===Rogue.limit&&!old.includes(id)?Rogue.info(old[0]).name:'';
      result='已装备 '+item.name+' Lv.'+(1+item.level)+(replaced?' · 换下 '+replaced:'');
    }else{
      const before=p.money;
      const source=item.kind==='growth'?Growth:owns(s.eng.levels,id)?Engineer:Gadgets;
      result=source.buy(s,id);
      if(before===p.money)return result||fail;
    }
    m.offers.find(o=>o.id===id).sold=true;
    return result;
  }
  window.Market={init,open,items,buy,track,plan};
}());
