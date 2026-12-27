// 通过真实射线、换枪、护甲、延时伤害和清场验证 1.5 新天赋。
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
for(const id of ['maps','growth','rogue','engineer','bounty','bosses','treasures','evolution','gadgets','market','sim'])require('../game/'+id+'.js');
const {Sim:S,Rogue:R}=window;
require('./fixture20.cjs').fullRoster(S);
const frame=(s,input={},dt=1/60)=>S.step(s,input,dt);
function range(skill='ambush',round='',weapon='pistol',level=1) {
  const s=S.create('survival','dock',5,'attack',16,'easy'),p=s.player;
  if(weapon!=='pistol'){
    for(const a of s.actors){a.hp=0;a.dead=true;}
    frame(s);
    p.money=5000;S.buy(s,weapon);assert(S.closeShop(s));
    frame(s,{},3);assert.equal(p.weapon,weapon);
  }
  const r=s.rogue;
  for(const [key,id] of Object.entries({skill,round}))if(id){r.equipped[key]=id;r.levels[id]=level;}
  const m=s.map;
  s.map={...m,elev:null,terrain:null,grid:m.grid.map((row,y)=>row.map((_,x)=>+(!x||!y||x===m.w-1||y===m.h-1)))};
  s.fields.clear();
  Object.assign(p,{x:3.5,y:6.5,a:0,pitch:0,hurtAt:-10});
  s.actors=s.actors.slice(0,5);
  s.actors.forEach((a,i)=>Object.assign(a,{x:5.5+.25*i,y:6.5+(i?1+i*.3:0),a:Math.PI,kind:'grunt',
    shield:0,cd:30,hp:5000,maxHp:5000}));
  s.units=[p,...s.actors];s.alive=[1,s.actors.length];s.freeze=20;
  return s;
}
function fire(s,input={}){
  while(s.player.cd>1/60+1e-8)frame(s);
  frame(s,{fire:true,...input});
  return s.player.lastShot;
}
test('100 项射击能力与 100 种弹头均能学满、免费重配，不消耗主随机流',()=>{
  assert.equal(Object.keys(R.skill).length,100);assert.equal(Object.keys(R.round).length,100);
  const s={mode:'survival',phase:'buy',player:{money:23},seed:126};
  R.init(s);
  for(const id of [...Object.keys(R.skill),...Object.keys(R.round)]){
    for(let i=1;i<=3;i++){
      assert(R.acquire(s,id));assert.equal(s.rogue.levels[id],i);
    }
    assert(!R.acquire(s,id));
  }
  assert.deepEqual(Object.values(s.rogue.levels),Array(200).fill(3));
  for(const id of Object.keys(R.tips)){
    assert(R.info(id,3).detail);
    assert(!R.select(s,'learn',id));
    const kind=R.info(id).kind;
    if(R.loadout(s,kind).includes(id))R.select(s,'equip',id);
    R.select(s,'equip',id);
    assert.equal(s.rogue.equipped[kind],id);
  }
  assert.equal(s.seed,126);assert.equal(s.player.money,23);
});
test('鹰眼要求头部或无人机机体。短炮先按弹丸汇总，每次扳机最多一次',()=>{
  for(const [weapon,kind,zone] of [['pistol','grunt','head'],['pistol','drone','hull'],['shorty','grunt','head']]){
    const s=range('pinpoint','shatter',weapon),a=s.actors[0];
    a.kind=kind;s.player.pitch=S.aimAt(s,a,'head');
    const hit=fire(s,{aim:true});
    assert.equal(hit.zone,zone);
    assert.equal(hit.talent,'pinpoint');assert.equal(s.rogue.procs,1);
    assert.equal(5000-a.hp,hit.damage+12);
    if(weapon==='pistol')assert(!fire(s,{aim:true}).talent);
  }
  const t=range('pinpoint');assert(!fire(t).talent);
});
test('尾弹先读开火前弹量，再由回收转移备弹。主副武器分别计算',()=>{
  const s=range('tail','recycle','smg'),p=s.player;
  p.ammo=9;
  assert(!fire(s).talent);assert.equal(p.ammo,8);
  const reserve=p.reserve;
  assert.equal(fire(s).talent,'tail');
  assert.equal(p.ammo,8);assert.equal(p.reserve,reserve-1);
  assert(!fire(s).talent);
  frame(s,{slot:'secondary'});assert.equal(p.weapon,'pistol');
  frame(s,{},.6);assert(!fire(s).talent);
  p.ammo=3;p.reserve=0;assert.equal(fire(s).talent,'tail');assert.equal(p.ammo,2);
});
test('追击遇换目标、射空、超时重计，跨枪延续同目标命中对',()=>{
  const s=range('focus','','rifle'),[a,b]=s.actors;
  assert(!fire(s).talent);frame(s,{slot:'secondary'});
  assert.equal(fire(s).talent,'focus');
  assert(!fire(s).talent);a.y=5;b.y=6.5;assert(!fire(s).talent);
  assert(!fire(s,{turn:Math.PI}).talent);assert.equal(s.rogue.focus,0);
  assert(!fire(s,{turn:-Math.PI}).talent);frame(s,{},1.21);
  assert(!fire(s).talent);assert.equal(fire(s).talent,'focus');
});
test('回敬每次受伤限触发一次，射空不浪费，超过 1.6 秒失效',()=>{
  const s=range('reprisal');
  assert(!fire(s).talent);
  s.player.hurtAt=s.time;assert.equal(R.hint(s),'就绪');
  assert(!fire(s,{turn:Math.PI}).talent);
  assert.equal(fire(s,{turn:-Math.PI}).talent,'reprisal');
  assert(!fire(s).talent);s.player.hurtAt=s.time;
  frame(s,{},1.61);assert(!fire(s).talent);
});
test('远瞄同时检查 6 格边界和开镜，腾空落地前只能强化一次',()=>{
  const s=range('scope'),a=s.actors[0];
  assert(!fire(s,{aim:true}).talent);a.x=s.player.x+6;
  assert(!fire(s).talent);assert.equal(fire(s,{aim:true}).talent,'scope');
  assert(!fire(s,{aim:true}).talent);
  const u=range('leap');
  assert(!fire(u,{jump:true}).talent);
  assert.equal(fire(u).talent,'leap');
  assert(!fire(u).talent);frame(u,{},.5);
  assert.equal(u.player.jump,0);frame(u,{jump:true},.12);
  assert.equal(fire(u).talent,'leap');
});
test('穿甲针只沿真实射线额外击中最近一人，墙后、过远和高处无人机不受伤',()=>{
  for(const condition of ['lane','wall','range','drone']){
    const s=range('ambush','pierce'),[a,b,c]=s.actors;
    Object.assign(b,{x:7.5,y:a.y});Object.assign(c,{x:8.5,y:a.y});
    if(condition==='wall')s.map.grid[6][6]=1;
    if(condition==='range'){b.x=12;c.x=13;}
    if(condition==='drone')b.kind=c.kind='drone';
    const hit=fire(s);assert.equal(hit.talent,'ambush');
    assert.equal(5000-b.hp,condition==='lane'?Math.round(hit.damage*.55):0);
    assert.equal(c.hp,5000);assert.equal(s.rogue.procs,1);
  }
});
test('碎盾先走正常盾牌减伤，再拆盾；首领与精英的附伤翻倍',()=>{
  for(const kind of ['grunt','shield','boss','elite']){
    const s=range('ambush','shatter'),a=s.actors[0];
    a.kind=kind;if(kind==='shield')a.shield=95;
    const hit=fire(s);
    assert.equal(5000-a.hp,hit.damage+(['elite','boss'].includes(kind)?24:12));
    if(kind==='shield')assert.equal(a.shield,95-Math.round(.83*35)-36);
  }
});
test('酸蚀每半秒结算，刷新不打断首跳，时停仍推进，结束无残留',()=>{
  const s=range('ambush','acid'),a=s.actors[0];
  fire(s);frame(s,{},.41);fire(s);assert.equal(s.rogue.corroding.length,1);
  const initial=a.hp;
  frame(s,{},.09);assert.equal(a.hp,initial-3);
  frame(s,{},3);assert.equal(a.hp,initial-18);
  assert.equal(s.rogue.corroding.length,0);assert.equal(a.acid,0);
  fire(s);assert.equal(s.rogue.corroding.length,1);
  for(const foe of s.actors)foe.dead=true;
  frame(s);assert.equal(s.phase,'buy');assert.equal(s.rogue.corroding.length,0);
});
test('净化同步减三种异常，清除尾伤。无异常补甲有上限与冷却',()=>{
  const s=range('ambush','cleanse','pistol',2),p=s.player;
  Object.assign(p.debuffs,{poison:.4,burn:.8,slow:1.2});p.dotRemainder=.9;
  fire(s);assert.deepEqual(p.debuffs,{poison:0,burn:0,slow:0});
  assert.equal(p.armor,0);assert.equal(p.dotRemainder,0);
  frame(s,{},.45);fire(s);assert.equal(p.armor,2);
  frame(s,{},.45);fire(s);assert.equal(p.armor,2);
  p.armor=49;frame(s,{},.65);fire(s);assert.equal(p.armor,50);
});
test('维修选择视线可达且耐久比例最低的塔，缺少可修目标才给本人治疗',()=>{
  const s=range('ambush','mend'),p=s.player;
  p.hurtAt=0;p.hp=70;
  const [a,b,c]=s.eng.towers=[{x:3.5,y:5.5,hp:10,maxHp:20},{x:4.5,y:6.5,hp:14,maxHp:100},{x:5.5,y:4.5,hp:1,maxHp:100}];
  s.map.grid[5][4]=1;
  for(const t of s.eng.towers){t.shot=t.flash=0;t.cd=30;}
  fire(s);assert.deepEqual([a.hp,b.hp,c.hp,p.hp],[10,24,1,70]);
  s.eng.towers=[];frame(s,{},.43);fire(s);assert.equal(p.hp,70);
  frame(s,{},.43);fire(s);assert.equal(p.hp,72);
});
test('星屑选择最近三个可见邻敌，不穿墙、不重复命中或额外触发枪械天赋',()=>{
  const s=range('ambush','scatter'),[a,b,c,d,e]=s.actors;
  const hit=fire(s);assert.equal(5000-a.hp,hit.damage);
  assert.deepEqual([b.hp,c.hp,d.hp,e.hp],[4993,4993,4993,5000]);
  assert.equal(s.effects.filter(fx=>fx.kind==='scatter').length,3);
  assert.equal(s.rogue.procs,1);
  s.map.grid[7][5]=s.map.grid[7][6]=1;
  frame(s,{},.41);fire(s);assert.deepEqual([b.hp,c.hp,d.hp,e.hp],[4993,4993,4993,5000]);
});
// 每组都通过实际扣弹、弹道、直接命中、伤害和道具结算。固定靶位置保证弹头有结算对象。
function combo(skill,round,level) {
  const s=range(skill,round,'pistol',level),p=s.player,[a,b,c]=s.actors;
  p.hurtAt=0;p.hp=90;
  if(skill==='triple'){fire(s);fire(s);}
  if(skill==='focus')fire(s);
  if(skill==='hunt'){a.y=5;b.y=6.5;fire(s);a.y=6.5;}
  if(skill==='refit'){p.ammo=10;frame(s,{reload:true},1.4);}
  if(skill==='tail')p.ammo=3;
  if(skill==='scope')a.x=p.x+6.5;
  if(skill==='leap')frame(s,{jump:true},.12);
  if(skill==='pinpoint')p.pitch=S.aimAt(s,a,'head');
  b.y=a.y;b.x=a.x+.8;c.x=a.x;
  if(round==='fish')a.hp=1;
  const hp=a.hp,back=b.hp,reserve=p.reserve,room=S.weapons[p.weapon].mag-p.ammo+1;
  const hit=fire(s,{aim:skill==='scope',forward:skill==='skate'?1:0});
  const desc=skill+'/'+round+' Lv.'+level;
  assert.equal(hit.talent,skill,desc);
  assert.equal(hit.round,round,desc);
  assert.equal(s.rogue.procs,1,desc);
  const check={
    bounce:()=>b.hp<back||c.hp<5000,
    ice:()=>a.chill&&a.chill.strength===[.3,.4,.5][level-1],
    fish:()=>s.drops.some(d=>d.kind==='fish'&&d.heal===[5,8,12][level-1]),
    bell:()=>a.expose===[.12,.2,.28][level-1],
    fuse:()=>s.rogue.bombs.length===1&&s.rogue.bombs[0].power===[22,36,50][level-1],
    recycle:()=>p.reserve===reserve-Math.min(level,room),
    pierce:()=>back-b.hp===Math.round(hit.damage*[55,75,95][level-1]/100),
    shatter:()=>hp-a.hp===hit.damage+[12,19,26][level-1],
    acid:()=>a.acid===3&&a.acidPower===[3,5,7][level-1],
    cleanse:()=>p.armor===level,
    mend:()=>p.hp===91+level,
    scatter:()=>back-b.hp===[7,11,16][level-1]&&5000-c.hp===back-b.hp
  };
  assert(check[round](),desc+' 未产生弹头效果');
}
test('144 套组合各验三级，432 组分别检查弹头反馈和单次触发',()=>{
  let count=0;
  for(const skill of ['ambush','triple','hunt','skate','refit','rescue','pinpoint','tail','focus','reprisal','scope','leap'])for(const round of Object.keys(R.round).filter(id=>!id.startsWith('cap'))){
    for(const level of [1,2,3])combo(skill,round,level);
    count++;
  }
  assert.equal(count,144);
});
