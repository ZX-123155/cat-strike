// 八项成就任意顺序完成。每个首次达成的目标只发一枚挂饰，装备选择独立于完成数。
(function(){
  'use strict';
  const key='cat_strike.achievements.v1';
  const goals=[
    {id:'first',name:'初露锋芒',desc:'首次击败敌人',need:1},
    {id:'head',name:'百步穿杨',desc:'累计爆头击败 5 人',need:5},
    {id:'upgrade',name:'改装能手',desc:'累计购买 3 次强化',need:3},
    {id:'elite',name:'精英猎手',desc:'击败一名精英兵',need:1},
    {id:'boss',name:'巨兽克星',desc:'击败一名巨型首领',need:1},
    {id:'survive',name:'十波坚守',desc:'单局守住第 10 波',need:10},
    {id:'bomb',name:'攻守有道',desc:'赢下一个爆破回合',need:1},
    {id:'bio',name:'危城幸存',desc:'赢下一个生化回合',need:1}
  ];
  const progress={};
  goals.forEach(g=>{progress[g.id]=0;});
  const count=()=>goals.filter(g=>progress[g.id]===g.need).length;
  let current=0, state='session', host=null, starting=null, ready=false, revision=0;
  let update=function(){}, queue=Promise.resolve();
  const pending=[];
  function timed(task) {
    let timer;
    const fail=new Promise((resolve,reject)=>{timer=setTimeout(()=>reject(new Error('timeout')),2400);});
    const clear=()=>clearTimeout(timer);
    return Promise.race([task,fail]).then(value=>{clear();return value;},e=>{clear();throw e;});
  }
  function snapshot() {return {progress:Object.assign({},progress),equipped:current};}
  function restore(text) {
    const saved=JSON.parse(text);
    if(!saved || !saved.progress || typeof saved.progress!=='object') return false;
    const values=saved.progress;
    if(!goals.every(g=>Number.isInteger(values[g.id]) && values[g.id]>=0 && values[g.id]<=g.need)) return false;
    const levels=goals.filter(g=>values[g.id]===g.need).length;
    if(!Number.isInteger(saved.equipped) || saved.equipped<(levels?1:0) || saved.equipped>levels) return false;
    goals.forEach(g=>{progress[g.id]=values[g.id];});current=saved.equipped;
    return true;
  }
  async function load() {
    try {
      const version=await window.Ranks.version(), api=window.catStrikeStorage || (window.xhs && window.xhs.miniTool);
      if((window.catStrikeStorage || version>=9460) && api && typeof api.getStorage==='function' && typeof api.setStorage==='function') {
        const res=await timed(api.getStorage({key:key}));
        if(!res || res.errMsg!=='getStorage:ok') throw new Error('read');
        if(res.data!==null && res.data!=='' && !restore(res.data)) throw new Error('invalid');
        host=api;state='device';
      }
    } catch(e){state='readError';}
    ready=true;
    while(pending.length) {
      const item=pending.shift();record(item.id,item.value);
    }
    update();
  }
  function init(fn) {
    if(fn) update=fn;
    if(!starting) starting=load();
    return starting;
  }
  function save() {
    if(!host) return;
    const rev=++revision;
    queue=queue.then(async()=>{
      if(rev!==revision) return;
      try{
        const response=await timed(host.setStorage({key:key,data:JSON.stringify(snapshot())}));
        if(!response || response.errMsg!=='setStorage:ok') throw new Error('write');
        state='device';
      }catch(e){state='writeError';}
      if(rev===revision) update();
    });
  }
  function record(id,value) {
    const goal=goals.find(g=>g.id===id);
    if(!goal || !Number.isSafeInteger(value) || value<=0) return;
    if(!ready) {pending.push({id:id,value:value});return;}
    const prev=progress[id], next=Math.min(goal.need,id==='survive'?Math.max(prev,value):prev+value);
    if(prev===next) return;
    progress[id]=next;
    const earned=next===goal.need;
    if(earned) current=count();
    save();
    update(earned?goal:null);
  }
  function equip(level) {
    if(!ready || !Number.isInteger(level) || level<=0 || level>count() || level===current) return false;
    current=level;save();update();return true;
  }
  window.Achievements={init:init,record:record,equip:equip,count:count,goals:goals,snapshot:snapshot,
    equipped:()=>current,storage:()=>state,ready:()=>ready,settled:()=>queue};
}());
