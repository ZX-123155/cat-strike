// Run the same layout solver used by the settings screen and battle HUD.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const win={};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../game/layout.js'),'utf8'),{window:win});
const pad=win.PadLayout;
function viewport(w,h,left=0,top=0) {
  return {w,h,left,top,u:Math.min(w/1430,h/900)};
}
const screens=[viewport(1430,900),viewport(654,312,64,48),viewport(508,285,38,15),
  viewport(890,788,24,54),viewport(1140,346,32,44),viewport(256,240,30,62)];
function check(t,v) {
  const saved=JSON.stringify(t), boxes=pad.arrange(t,v);
  assert.equal(JSON.stringify(t),saved,'旋转和重新计算不可改变存档');
  assert.deepEqual(pad.arrange(t,v),boxes);
  for(const [i,k] of pad.ids.entries()) {
    const a=boxes[k];
    assert(a.x-a.w/2>=v.left && a.x+a.w/2<=v.left+v.w,k+' 横向超界');
    assert(a.y-a.h/2>=v.top && a.y+a.h/2<=v.top+v.h,k+' 纵向超界');
    for(const j of pad.ids.slice(0,i)) {
      const b=boxes[j];
      assert(!pad.overlap(a,b),k+' 与 '+j+' 重叠');
      assert(Math.abs(a.x-b.x)>=b.w/2 || Math.abs(a.y-b.y)>=b.h/2,k+' 中心被 '+j+' 遮住');
    }
  }
  return boxes;
}
test('9 个预设键位适配六种安全区，镜像保留商店和暂停位置，双翻转恢复坐标',()=>{
  for(const v of screens) {
    const t=pad.defaults();
    const first=check(t,v);
    assert.equal(pad.ids.length,9);
    assert(!pad.ids.includes('cycle'));
    const bar=first.weaponSlots;
    assert(bar.y-bar.h/2>v.top+v.h*.8);
    assert(bar.x-bar.w/2>v.left+390*v.u && bar.x+bar.w/2<v.left+v.w-400*v.u);
    pad.flip(t);
    const mirror=check(t,v);
    for(const k of ['buy','pause']) assert.deepEqual(first[k],mirror[k]);
    assert(first.stick.x<v.left+v.w/2 && mirror.stick.x>v.left+v.w/2);
    pad.flip(t);assert.deepEqual(check(t,v),first);
  }
});
test('旧轮换键位置和缩放迁入武器栏，保持其余控件，错误档拒绝',()=>{
  const old=pad.defaults();
  old.flip=true;
  old.pos.cycle={x:.65,y:.85,size:130};
  old.pos.fire={x:.35,y:.32,size:120};
  delete old.pos.weaponSlots;
  assert(!pad.valid(old));
  const upgraded=pad.migrate(old);
  assert(pad.valid(upgraded));
  assert.equal(upgraded.flip,true);
  assert.deepEqual(upgraded.pos.weaponSlots,old.pos.cycle);
  assert.deepEqual(upgraded.pos.fire,old.pos.fire);
  assert(!('cycle' in upgraded.pos));
  assert(!('weaponSlots' in old.pos));
  assert.deepEqual(pad.migrate(upgraded),upgraded);
  for(const v of screens) check(upgraded,v);
  assert.equal(pad.migrate({flip:false,pos:{}}),null);
  assert.equal(pad.migrate({...old,pos:{...old.pos,cycle:{x:2,y:1,size:130}}}),null);
});
test('武器栏拖到准星、左下血量、右下弹量时自动避开',()=>{
  for(const v of screens) for(const size of [70,100,160]) for(const [x,y] of [[.5,.5],[0,1],[1,1]]) {
    const t=pad.defaults();
    t.pos.weaponSlots={x,y,size};
    const a=check(t,v).weaponSlots;
    const cx=v.left+v.w/2,cy=v.top+v.h/2;
    assert(Math.abs(a.x-cx)>=a.w/2+110*v.u || Math.abs(a.y-cy)>=a.h/2+100*v.u);
    if(a.y+a.h/2>v.top+v.h-134*v.u) {
      assert(a.x-a.w/2>v.left+390*v.u);
      assert(a.x+a.w/2<v.left+v.w-400*v.u);
    }
  }
});
test('大尺寸按键拖到同一角落时，仍保留独立的触摸区域',()=>{
  for(const v of screens) for(const x of [0,.5,1]) for(const y of [0,1,.5]) {
    const t=pad.defaults();
    for(const k of pad.ids) Object.assign(t.pos[k],{size:160,x,y});
    check(t,v);
  }
});
test('按键归一化坐标按安全区换算，存档排除越界、非整档尺寸或残缺数据',()=>{
  const v=screens[1], t=pad.defaults();
  pad.move(t,'stick',v, v.left+v.w/2, v.top+v.h/2);
  assert.equal(t.pos.stick.x,.5);assert.equal(t.pos.stick.y,.5);
  assert(pad.valid(t));
  for(const item of [{x:NaN},{y:-1},{x:1.1},{size:60},{size:71},{size:170},{x:null}]) {
    const bad=JSON.parse(JSON.stringify(t));Object.assign(bad.pos.stick,item);assert(!pad.valid(bad));
  }
  for(const bad of [null,{}, {flip:1,pos:t.pos},{flip:false,pos:{}}]) assert(!pad.valid(bad));
});
