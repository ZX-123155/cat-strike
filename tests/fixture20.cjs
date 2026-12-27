'use strict';
// 旧靶场研究弹道、配方、商店或某类敌人，需要整队入场且没有位移。真实刷怪测试不使用此夹具。
function deploy(s) {
  if(s.mode==='survival'&&s.phase==='fight'&&s.arrivals&&s.arrivals.length) {
    const waiting=s.arrivals.splice(0);
    for(const a of waiting)a.warning=false;
    s.actors.push(...waiting);
    s.units.push(...waiting);
    s.alive[1]=s.actors.filter(a=>!a.dead).length;
  }
  return s;
}
function flat(s) {
  s.map={...s.map,elev:null,terrain:null};
  s.fields.clear();
  return s;
}
function fullRoster(S) {
  const create=S.create,step=S.step;
  S.create=(...args)=>deploy(create(...args));
  S.step=(s,...args)=>{const r=step(s,...args);deploy(s);return r;};
  return S;
}
// 断网像素靶场专用，在本地测试页面执行同一部署逻辑。自然对局和平台验收不使用。
async function mount(page) {
  await page.evaluate('(()=>{'+deploy.toString()+';('+fullRoster.toString()+')(Sim);})()');
}
// 测普通步枪时保留四名人类。其余队员留在靶场角落的独立房间，不能参与交火或提供视线。
// 不修改正式觉醒条件，不在测试里覆盖射击行为、伤害、索敌和难度。
function rifleLine(s) {
  if(s.mode!=='bio'||s.player.team!==2)return;
  const count=s.actors.filter(a=>!a.dead && !a.team).length;
  if(count>=4)return;
  const m=s.map,x=m.w-6,y=m.h-3;
  for(let j=y-1;j<m.h;j++)for(let i=x-1;i<m.w;i++)
    m.grid[j][i]=+(j!==y||i===x-1||i===m.w-1);
  s.cells=s.cells.filter(c=>!(c.x>=x-1&&c.y>=y-1));
  s.fields.clear();
  const extra=s.actors.filter(a=>a.dead&&!a.team).slice(0,4-count);
  extra.forEach((a,i)=>Object.assign(a,{dead:false,x:x+i+.5,y:y+.5,cd:90,think:90}));
  if(count+extra.length!==4)throw Error('普通枪靶场需要四名人类');
}
module.exports={deploy,flat,fullRoster,mount,rifleLine};
