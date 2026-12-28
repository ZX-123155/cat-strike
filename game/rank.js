(function () {
  'use strict';
  const boards={easy:1,normal:2,hard:3,impossible:4,versus:5};
  const key='cat_strike.survival.v1';
  const seen=new WeakSet();
  const lists={easy:[],normal:[],hard:[],impossible:[],bomb:[],bio:[]};
  const onlineCache={},pending={};
  let service=null, storage=null, start=null, available=false, saved='session';
  let last=null, receipt=null, write=Promise.resolve();
  const validLevel=id=>Object.prototype.hasOwnProperty.call(boards,id);
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  function timeout(task,ms) {
    let timer;
    return Promise.race([task,new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(new Error('timeout')),ms);
    })]).then(data=>{clearTimeout(timer);return data;},e=>{clearTimeout(timer);throw e;});
  }
  function readVersion(options) {
    const ver=options && options.miniToolEnv && options.miniToolEnv.buildVersion;
    if (typeof ver!=='string' && typeof ver!=='number') return 0;
    if (!/^[1-9]\d{6,}$/.test(String(ver)) || !Number.isSafeInteger(Number(ver))) return 0;
    return Math.floor(Number(ver)/1000);
  }
  async function version() {
    const x=window.xhs,api=x && x.miniTool;
    let ver=readVersion(x && x.launchOptions);
    if (!ver && api && typeof api.getLaunchOptions==='function') {
      try {ver=readVersion(await timeout(api.getLaunchOptions(),1800));} catch (e) {return 0;}
    }
    return ver;
  }
  function score(wave,kills) {
    return Math.min(1000000,(wave-1)*100+kills*10);
  }
  // 对战满分一万。按回合平均，避免靠拖长比赛或反复击杀复活者刷分。
  const difficultyFactor={easy:.7,normal:.8,hard:.9,impossible:1};
  function rating(r){
    const battle=Math.min(6000,((r.kills-r.infections)*2400+r.infections*3000+
      r.objectives*(r.difficulty==='bomb'?3600:2100))/r.wave);
    return Math.round((battle+4000*r.wins/r.wave)*difficultyFactor[r.level]);
  }
  function matchRow(s){
    if(!['bomb','bio'].includes(s.mode)||!Array.isArray(s.score)||s.score.length!==2||
       !s.score.every(v=>Number.isInteger(v)&&v>=0&&v<=12)||Math.max(...s.score)!==12||
       Math.min(...s.score)>=12||s.round!==s.score[0]+s.score[1])return null;
    const row={difficulty:s.mode,level:s.difficulty,map:s.map.id,wave:s.round,wins:s.roundWins,
      kills:s.player.kills,infections:s.player.infections,objectives:s.objectives};
    row.score=rating(row);
    return row;
  }
  function valid(row) {
    if(row && (row.difficulty==='bomb'||row.difficulty==='bio')){
      const maps=row.difficulty==='bomb'?['mill','isle','ruins','orbit','sugar','rail']:['dock','town','pine','market','reef','park','school','tower'];
      return maps.includes(row.map)&&validLevel(row.level)&&row.level!=='versus'&&
        [row.wave,row.wins,row.kills,row.infections,row.objectives].every(v=>Number.isSafeInteger(v)&&v>=0)&&
        row.wave>=12&&row.wave<=23&&row.wins<=row.wave&&row.infections<=row.kills&&
        row.objectives<=row.wave&&row.score===rating(row);
    }
    return row && Number.isSafeInteger(row.wave) && row.wave>0 &&
      Number.isSafeInteger(row.kills) && row.kills>=0 && validLevel(row.difficulty) && row.difficulty!=='versus' &&
      ['dock','town','pine','market','reef','park','school','tower'].indexOf(row.map)>=0 && row.score===score(row.wave,row.kills);
  }
  function insert(row) {
    const items=lists[row.difficulty];
    const i=items.findIndex(r=>r.score<row.score);
    items.splice(i<0?items.length:i,0,row);
    if(items.length>10) items.pop();
  }
  async function initialize() {
    const v=await version();
    const api=window.catStrikeStorage || (window.xhs && window.xhs.miniTool);
    if(!api) return;
    service=api;
    const has=id=>typeof api[id]==='function';
    available=v>=9510 && ['submitScore','getRankList','getMyRank'].every(has);
    if ((!window.catStrikeStorage && v<9460) || !has('getStorage') || !has('setStorage')) return;
    try {
      const response=await timeout(api.getStorage({key:key}),2200);
      if (!response || response.errMsg!=='getStorage:ok') throw new Error('read failed');
      const content=response.data;
      if (content!==null && content!=='') {
        const data=JSON.parse(content);
        if (!Array.isArray(data) || !data.every(valid)) throw new Error('invalid scores');
        data.forEach(r=>insert(Object.freeze({score:r.score,wave:r.wave,kills:r.kills,map:r.map,difficulty:r.difficulty,
          wins:r.wins,infections:r.infections,objectives:r.objectives,level:r.level})));
      }
      storage=api;saved='device';
    } catch(e) {
      // A failed read is not an empty list. Never overwrite previously saved scores on this path.
      storage=null;saved='readError';
    }
  }
  function init() {
    if (!start) start=initialize();
    return start;
  }
  async function persist() {
    if(!storage) return;
    try {
      const data=JSON.stringify(lists.easy.concat(lists.normal,lists.hard,lists.impossible,lists.bomb,lists.bio));
      const result=await timeout(storage.setStorage({key:key,data:data}),2500);
      saved=result && result.errMsg==='setStorage:ok'?'device':'writeError';
    } catch(e) {saved='writeError';}
  }
  async function record(s) {
    if(!s || s.phase!=='end' || seen.has(s)) return null;
    const row=Object.freeze(s.mode==='survival'?{score:score(s.wave,s.player.kills),wave:s.wave,kills:s.player.kills,
      map:s.map.id,difficulty:s.difficulty}:matchRow(s));
    if(!valid(row)) return null;
    seen.add(s);
    last=row;
    const status=receipt={state:'pending'};
    await init();
    insert(row);
    if(storage) {saved='saving';write=write.then(persist);}
    // 公榜与本机写入独立执行。每局捕获独立的回执，旧请求不能改写新一局的状态。
    await Promise.all([write,submitResult(row,status)]);
    return row;
  }
  const denied=e=>e && (e.errCode===1005 || e.errCode===10003);
  function deny(e) {
    if (denied(e)) available=false;
    throw e;
  }
  async function query(id) {
    const arg={board:boards[id],period:'all'};
    for(let attempt=0;attempt<4;attempt++) {
      try {
        const res=await timeout(service.getRankList(arg),3000);
        if(!res || !Array.isArray(res.data)) throw new Error('invalid board');
        const mine=await timeout(service.getMyRank(arg),3000);
        if (!mine || ['EXACT','OVER_LIMIT','NO_SCORE','NOT_PARTICIPATING'].indexOf(mine.status)<0) throw new Error('invalid user rank');
        if (mine.status==='EXACT' && (!Number.isInteger(mine.rank) || mine.rank<1 || mine.rank>500 ||
          !Number.isFinite(mine.score))) throw new Error('invalid user score');
        if (!res.data.every(r=>r && Number.isInteger(r.rank) && r.rank>0 && Number.isFinite(r.score))) throw new Error('invalid scores');
        const rows=res.data.slice(0,100).map(r=>({rank:r.rank,score:r.score,nickname:typeof r.nickname==='string' && r.nickname.trim()?r.nickname:'匿名玩家'}));
        return {rows:rows,mine:{status:mine.status,rank:mine.rank,score:mine.score}};
      } catch (e) {
        if (e && e.errCode===2002 && attempt<3) await wait(500*Math.pow(2,attempt));
        else return deny(e);
      }
    }
  }
  async function globalList(id) {
    await init();
    if(!available || !validLevel(id)) throw new Error('不可用');
    const cached=onlineCache[id];
    if(cached && Date.now()-cached.time<45000) return cached.value;
    if(!pending[id]) {
      // In-flight reads started before a score receipt must not repopulate the cache.
      const request=query(id).then(value=>{
        if(pending[id]===request) {
          onlineCache[id]={time:Date.now(),value:value};
          delete pending[id];
        }
        return value;
      },e=>{
        if(pending[id]===request) delete pending[id];
        throw e;
      });
      pending[id]=request;
    }
    return pending[id];
  }
  async function submitResult(row,status) {
    if(!available){status.state='local';return;}
    const id=row.level?'versus':row.difficulty;
    try {
      const result=await timeout(service.submitScore({board:boards[id],score:row.score}),4500);
      if(!result || !Number.isFinite(result.score)) throw new Error('缺少成绩回执');
      delete pending[id];delete onlineCache[id];
      status.best=result.score;
      status.state='sent';
    } catch(e) {
      // 超时并不代表平台没有收到成绩，不重试。
      if(denied(e)) available=false;
      status.state=available?'unknown':'denied';
    }
  }
  window.Ranks={init:init,version:version,score:score,matchScore:s=>(matchRow(s)||{}).score||0,record:record,receipt:()=>receipt,globalList:globalList,
    list:id=>Object.prototype.hasOwnProperty.call(lists,id)?lists[id].slice():[],online:()=>available,storage:()=>saved,last:()=>last};
}());
