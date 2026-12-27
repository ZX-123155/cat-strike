// 独立运行真实的强化和工程脚本。用固定开阔地、墙体与伤害记录校验装置时钟。
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = {};
require('../game/growth.js');
require('../game/engineer.js');
const { Engineer: E, Growth: G } = window;
const frame = 1 / 60;
const point = (x, y = 8.5) => ({x, y, team: 1, hp: 999, radius: .18});
const api = {
  dist: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  visible(map, a, b) {
    const steps = Math.max(1, Math.ceil(this.dist(a, b) * 80));
    for (let i = 0; i <= steps; i++) {
      const x = Math.floor(a.x + (b.x - a.x) * i / steps);
      const y = Math.floor(a.y + (b.y - a.y) * i / steps);
      if (map.grid[y][x]) return false;
    }
    return true;
  },
  hit(s, a, damage) {
    assert(!a.dead && a.team !== s.player.team);
    a.hp -= damage;
    if (a.hp <= 0) a.dead = true;
    s.hits.push([a.x, damage]);
  },
  heal(p, n) { p.hp = Math.min(p.maxHp, p.hp + n); },
  gear: s => 1 + .12 * s.gear,
  toast(s, text) { s.toast = text; }
};
function shop() {
  const grid = Array.from({length: 17}, () => Array(24).fill(0));
  const s = { mode: 'survival', wave: 1, phase: 'buy', seed: 5, effects: [], actors: [], hits: [],
    map: { grid }, gear: 0,
    player: { ...point(5.5), team: 0, a: 0, hp: 50, maxHp: 100, money: 5000000, debuffs: {} } };
  G.init(s); G.roll(s); E.init(s);
  return s;
}
function equip(s, id, level = 1) {
  for (let i = 0; i < level; i++) assert.doesNotMatch(E.buy(s, id), /无法/);
}
function start(s) { s.phase = 'fight'; E.begin(s, api); }
const advance = (s, dt = frame) => E.tick(s, dt, api);
test('工程学随强化货架抽取，十级退出抽池。没有工程学属性的旧场景按零处理', () => {
  const s = shop(), p = s.player;
  assert.equal(E.items(s).length, 12);
  assert.equal(G.details(s).length, 17);
  assert(!E.items(s).some(row => row.id === 'engineering'));
  assert.equal(E.preview(s, 'engineering', api), null);
  assert.match(E.buy(s, 'engineering'), /无法/);
  for (let n = 0; n < 10; n++) {
    for (let i = 0; !G.items(s).some(o => o.id === 'engineering' && !o.sold); i++) {
      assert(i < 100);
      G.buy(s, 'refresh');
    }
    const before = p.money;
    G.buy(s,'engineering');
    assert.equal(before - p.money, 460 + 110 * n);
    assert.equal(G.stats(s).engineering, n + 1);
    G.buy(s,'engineering');
    assert.equal(G.stats(s).engineering, n + 1);
  }
  for (let i = 0; i < 64; i++) {
    G.buy(s,'refresh');
    assert(!G.items(s).some(o => o.id === 'engineering'));
  }
  assert.equal(E.preview(s,'gunKit',api)[0].power, 15);
  assert.equal(E.preview(s,'medicKit',api)[0].power, 7.5);
  equip(s,'gunKit');s.actors.push(point(11));start(s);advance(s);
  assert.equal(s.eng.towers[0].hp, 72);
  assert.deepEqual(s.hits, [[11,15]]);
  delete s.growth;
  assert.equal(E.preview(s,'gunKit',api)[0].power, 6);
  assert.equal(E.preview(s,'gunKit',api)[0].hp, 36);
});
test('四件新道具定价、逐级预览、满级限制与非生存隔离', () => {
  const s = shop();
  const prices = {aegis:660, serum:470, repair:420, harpoon:640};
  for (const id of Object.keys(prices)) {
    for (let lv = 1; lv <= 10; lv++) {
      const before = s.player.money, v = E.preview(s, id, api);
      assert.equal(v.level,lv);
      equip(s,id);
      assert.equal(before-s.player.money,prices[id] + (lv-1)*120);
    }
    assert.equal(E.preview(s, id, api).level,10);
    assert.match(E.buy(s,id),/无法/);
  }
  for (const mode of ['bomb','bio']) {
    const other = { mode, phase:'buy', player:{ money:1000 } };
    E.init(other);assert.equal(other.eng,undefined);
    for (const id of Object.keys(prices)) assert.match(E.buy(other,id),/无法/);
    assert.equal(other.player.money,1000);
    assert.equal(G.stats(other).engineering,0);
  }
});
test('折光盾每波就绪、塔先拦截、冷却准确，自爆与墙后攻击不消耗', () => {
  for (const lv of [1, 5, 10]) {
    const s = shop(), e = s.eng, foe = point(10.5);
    const cd = (120 - 7 * (lv-1)) / 10;
    equip(s,'aegis',lv);equip(s,'gunKit');
    s.actors.push(foe);start(s);
    E.blast(s,{...foe,damage:25},3.25,api);
    assert(E.block(s,foe,55,api));assert.equal(e.aegisCd,0);
    assert.equal(e.towers.length,0);
    s.map.grid[8][8] = 1;
    assert(!E.block(s,foe,55,api));assert.equal(e.aegisCd,0);
    s.map.grid[8][8] = 0;
    assert(E.block(s,foe,55,api));assert.equal(e.aegisCd,cd);
    assert(!E.block(s,foe,55,api));
    const flank = point(5.5,13);
    advance(s,cd-frame);assert(!E.block(s,flank,55,api));
    advance(s);assert(E.block(s,flank,55,api));
    E.end(s);assert.equal(e.aegisCd,0);assert.equal(s.effects.length,0);
    start(s);assert(E.block(s,flank,55,api));
  }
});
test('净化针清三种状态与余伤，未受影响时不触发，冷却中不会重复治疗', () => {
  const s = shop(), p = s.player, d = p.debuffs;
  equip(s,'serum',10);start(s);advance(s,4);
  assert.equal(p.hp,50);
  Object.assign(d,{burn:2,poison:4,slow:3});p.dotRemainder=.9;
  advance(s);
  assert.equal(p.hp,72);assert.equal(p.dotRemainder,0);
  assert.deepEqual(d,{burn:0,poison:0,slow:0});
  d.poison=2;advance(s,8-frame);
  assert.equal(d.poison,2);assert.equal(p.hp,72);
  advance(s);assert.equal(p.hp,94);assert.equal(d.poison,0);
  E.end(s);start(s);d.slow=2;advance(s);
  assert.equal(p.hp,100);assert.equal(d.slow,0);
});
test('维修蜂按受损比例挑选一座塔，不修复满血、墙后、远处和已毁目标', () => {
  const s = shop(), e = s.eng;
  equip(s,'repair',2);start(s);
  function tower(x,y,hp,maxHp=100) {
    return {x,y,hp,maxHp,kind:'gun',tier:1,shot:0,flash:0,cd:100};
  }
  const towers = [tower(6,8,.5,1),tower(6,7,25),tower(4,7,0),tower(14,8,1),tower(10,8,1),tower(6,9,100)];
  e.towers.push(...towers);s.map.grid[8][8] = 1;
  advance(s,2-frame);assert.equal(towers[1].hp,25);
  advance(s);assert.deepEqual(towers.map(t=>t.hp),[.5,43,0,1,1,100]);
  advance(s,2);assert.equal(towers[1].hp,61);
  advance(s,2);assert.equal(towers[0].hp,1);
  s.map.grid[8][8] = 0;
  advance(s,2);assert.equal(towers[4].hp,19);
  E.end(s);assert(!e.repairCd && !e.towers.length);
});
test('穿云弩先近后远命中，穿透同线敌人，并排、墙后和超出射程的目标不受伤', () => {
  const s=shop();
  s.gear=2;
  const near=point(6.5),far=point(9.5);
  s.actors.push(point(18),far,point(12),point(10,9),near,{...point(8),team:0});
  s.map.grid[8][11] = 1;
  equip(s,'harpoon',9);
  const preview=E.preview(s,'harpoon',api);
  equip(s,'harpoon');start(s);advance(s,3-frame);
  assert.equal(s.hits.length,0);
  advance(s);assert.equal(preview.power,108);
  assert.deepEqual(s.hits,[[6.5,108],[9.5,108]]);
  assert.equal(s.effects[0].type,'harpoon');
  assert.equal(s.effects[0].tx,9.5);
  s.map.grid[8][11] = 0;
  advance(s,3);assert.deepEqual(s.hits.slice(2),[[6.5,108],[9.5,108],[12,108]]);
  const same=point(5.5,12);same.bell=2;s.actors.push(same);
  advance(s,3);assert.deepEqual(s.hits.slice(5),[[5.5,108]]);
  E.end(s);assert.equal(s.eng.harpoonCd,0);
});
test('特殊道具计时仅在生存战斗进行，下一波重新计时，新局清空', () => {
  const s=shop();
  for(const id of ['aegis','serum','repair','harpoon'])equip(s,id,3);
  start(s);
  assert(E.block(s, point(10), 5, api));
  s.player.debuffs.burn=1;
  advance(s);
  for (const phase of ['buy','countdown','end']) {
    s.phase=phase;
    const snap=structuredClone(s);advance(s,30);assert.deepEqual(s,snap);
  }
  E.end(s);start(s);
  assert.deepEqual([s.eng.aegisCd,s.eng.serumCd,s.eng.repairCd,s.eng.harpoonCd],[0,0,2,3]);
  E.init(s);assert.deepEqual(s.eng,shop().eng);
});

// 正式内核通过真实购买接口与三秒倒数，固定敌人的位置和攻击时机。
test('正式战斗同波触发折光、净化、修塔与穿透清场，下一波只保留等级和蓝图', () => {
  for (const id of ['maps','rogue','bounty','bosses','treasures','evolution','gadgets','market','sim']) require('../game/'+id+'.js');
  const S=require('./fixture20.cjs').fullRoster(window.Sim), s=S.create('survival','dock',5,'attack',5,'easy'), p=s.player;
  for(const a of s.actors)a.dead=true;
  S.step(s,{},frame);
  assert.equal(s.phase,'buy');
  p.money=50000;
  for(const id of ['aegis','serum','harpoon','repair','gunKit'])require('./market-fixture.cjs')(s,id);
  S.closeShop(s);S.step(s,{},3);
  assert.equal(s.phase,'fight');
  const t=s.eng.towers[0], [a,b]=s.actors;
  Object.assign(t,{x:p.x,y:p.y+1,cd:60,hp:10});
  for(const actor of s.actors)actor.dead=true;
  Object.assign(a,{kind:'runner',team:1,dead:false,x:p.x+.7,y:p.y,hp:24,damage:40,cd:0});
  Object.assign(b,{kind:'grunt',team:1,dead:false,x:p.x+3,y:p.y,hp:24,cd:30});
  p.hp=70;p.hurtAt=s.time;
  Object.assign(p.debuffs,{burn:2,slow:2,poison:2});
  S.step(s,{},frame);
  assert.equal(p.hp,74);
  assert.equal(s.eng.aegisCd,12);
  assert.equal(s.eng.serumCd,8);
  s.freeze=6;
  S.step(s,{},2);
  assert.equal(t.hp,22);
  const before=p.money;
  S.step(s,{},1.1);
  assert.equal(s.phase,'buy');
  assert.equal(p.kills,2);
  assert.equal(p.money-before,S.enemies.runner.reward+S.enemies.grunt.reward+300);
  assert(!s.eng.active && !s.eng.towers.length && !s.eng.harpoonCd);
  S.closeShop(s);S.step(s,{},3);
  assert.equal(s.eng.towers.length,1);assert.equal(s.eng.harpoonCd,3);
  assert.equal(s.eng.serumCd,0);assert.equal(s.eng.aegisCd,0);
});
