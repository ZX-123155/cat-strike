// node --test tests/hero.test.cjs
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = {};
require('../game/maps.js');
require('../game/growth.js');
require('../game/rogue.js');
require('../game/engineer.js');
require('../game/bounty.js');
require('../game/bosses.js');
require('../game/treasures.js');
require('../game/evolution.js');
require('../game/gadgets.js');
require('../game/market.js');
require('../game/sim.js');
const { Sim } = window;
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' ≠ ' + b);

// 自然抽签后布置残局。逐帧复位靶位，保留真实的攻击、伤害、弹药、冷却和结算。
function arena(humans = 3, seed = 17) {
  const s = Sim.create('bio', 'dock', 5, 'attack', seed, 'normal');
  Sim.buy(s, 'rifle');
  Sim.step(s, {}, 10);
  const p = s.player, mother = s.units.find(a => a.kind === 'mother');
  const pins = new Map();
  function place(a, x, y) {
    assert.equal(s.map.grid[Math.floor(y)][Math.floor(x)], 0);
    const point = { x, y };
    Object.assign(a, point);
    pins.set(a, point);
  }
  s.actors.forEach((a, i) => {
    place(a, i + 1.5, 1.5);
    a.cd = 100;
  });
  const friends = s.actors.filter(a => !a.team).slice(0, humans - Number(!p.team));
  const zombies = s.actors.filter(a => !a.team && !friends.includes(a));
  for (const a of zombies) {
    Object.assign(a, { team: 2, kind: 'zombie', hp: 1000, maxHp: 1000, armor:0,
      suppression: 0, stacks: 0, pinned: 0, breakout: 0 });
  }
  function frame(input = {}, n = 1) {
    for (let i = 0; i < n; i++) {
      for (const [a, pos] of pins) Object.assign(a, pos);
      Sim.step(s, i ? {} : input, 1 / 60);
    }
  }
  return { s, p, mother, friends, zombies, place, frame };
}

function hero(id) {
  const f = arena();
  // 等待出生保护结束，沿扩建后仍贯通的第 11 行平地向右发射。
  f.frame({}, 91);
  assert.equal(Sim.awaken(f.s, id), true);
  Object.assign(f.p, { x: 2.5, y: 11.5, a: 0 });
  return f;
}

test('自然抽签的玩家与 AI 母体均为 2000 生命，真实近战感染双方后均为 1000', () => {
  for (const seed of [11,17]) {
    const { p, mother, friends, place, frame } = arena(11, seed);
    assert.equal(mother === p, seed === 11);
    assert.deepEqual([mother.hp, mother.maxHp], [2000,2000]);
    const victim = mother === p ? friends[0] : p;
    victim.armor=0; // 此处隔离转化后的生命，另有带甲挡爪回归。
    frame({}, 40);
    place(mother === p ? victim : mother, 4.15, 10.5);
    // 切换到贴身靶道，清除之前对另一位人类的短时锁定。
    mother.cd = mother.think = 0;
    frame({ fire: mother === p });
    assert.deepEqual([victim.kind, victim.hp, victim.maxHp], ['zombie',1000,1000]);
  }
});

test('剩四人不可觉醒，三人可选，伪造、重复和复活后过期的选择不能生效', () => {
  const { s, p, friends, frame } = arena(4);
  frame();
  assert.equal(s.canHero, false);
  assert.equal(Sim.awaken(s, 'blade'), false);
  friends[0].dead = true;
  frame();
  assert.deepEqual([s.alive[0],s.canHero], [3,true]);
  for (const value of [true, 'mg', 'constructor', null]) assert.equal(Sim.awaken(s, value), false);
  friends[0].dead = false;
  assert.equal(Sim.awaken(s, 'launcher'), false);
  friends[0].dead = true;
  p.hp = 27;
  frame({ fire: true });
  const ammo = p.ammo;
  assert.equal(Sim.awaken(s, 'launcher'), true);
  assert.deepEqual([p.kind,p.heroWeapon,p.hp,p.maxHp,p.weapon,s.canHero],
    ['hero','launcher',200,200,'launcher',false]);
  for (const id of ['launcher','blade']) assert.equal(Sim.awaken(s, id), false);
  frame({ switchTo: 'rifle' });
  assert.deepEqual([p.weapon,p.ammo,p.stock.rifle.ammo], ['launcher',4,ammo]);
  frame({ slot: 'secondary' });
  assert.equal(p.weapon,'pistol');
  frame({ slot: 'primary' });
  assert.deepEqual([p.weapon,p.ammo,p.reserve], ['launcher',4,16]);
  assert.ok(!p.owned.includes('blade'));
});

test('最后一人用输入选择重剑，回合结束清除在途剑气，新一轮恢复默认装备', () => {
  const { s, p, frame } = arena(1);
  frame({ hero: 'blade' });
  assert.deepEqual([p.kind,p.heroWeapon,p.hp], ['hero','blade',200]);
  frame({ fire: true });
  assert.ok(!s.projectiles.length && p.bladeCharge>0);
  frame();
  assert.equal(s.projectiles[0].kind, 'wave');
  s.timer = 1 / 60;
  frame();
  assert.equal(s.phase, 'between');
  assert.equal(Sim.awaken(s,'launcher'), false);
  assert.deepEqual([s.projectiles.length,s.effects.length], [0,0]);
  Sim.step(s, {}, 4);
  assert.deepEqual([s.phase,s.round,p.kind,p.hp,p.maxHp,p.heroWeapon,s.canHero],
    ['buy',2,'human',100,100,'',false]);
  assert.deepEqual(p.owned, ['knife','pistol']);
  assert.equal(Sim.awaken(s,'blade'), false);
});

test('英雄可承受非致命爪击，转化后只剩利爪且清除在途榴弹', () => {
  const { s, p, mother, place, frame } = hero('launcher');
  place(mother, p.x - .65, p.y);
  for (const hp of [120,40]) {
    mother.cd = 0;
    frame();
    assert.deepEqual([p.kind,p.hp], ['hero',hp]);
  }
  frame({ fire: true });
  assert.equal(s.projectiles.length, 1);
  mother.cd = 0;
  frame();
  assert.deepEqual([p.kind,p.hp,p.maxHp,p.heroWeapon,p.weapon,s.canHero,s.projectiles.length],
    ['zombie',1000,1000,'','claw',false,0]);
  assert.deepEqual(p.owned, ['claw']);
  frame({ switchTo: 'launcher' });
  assert.equal(p.weapon, 'claw');
  assert.equal(Sim.awaken(s, 'blade'), false);
});

test('榴弹先上升后下落，触地爆炸，实耗四发后装填仅扣一匣备弹', () => {
  const { s, p, frame } = hero('launcher');
  frame({ fire: true, aim: true });
  const q = s.projectiles[0], z = q.z;
  assert.equal(q.kind, 'grenade');
  frame({}, 9);
  const high = q.z;
  assert.ok(high > z);
  frame({}, 10);
  assert.ok(q.z < high && q.vz < 0 && !s.effects.length);
  frame({}, 20);
  assert.equal(s.projectiles.length, 0);
  const fx = s.effects.find(e => e.kind === 'detonation');
  assert.ok(fx.x > 9 && fx.x < 13);
  near(fx.z, .05);
  for (let i = 0; i < 3; i++) frame({ fire: true }, 40);
  assert.deepEqual([p.ammo,p.reserve], [0,16]);
  frame({ reload: true });
  assert.ok(p.reload > 0);
  frame({}, 111);
  assert.deepEqual([p.ammo,p.reserve,p.reload], [4,12,0]);
});

test('榴弹碰敌提前爆炸、距离衰减、半径外不伤，穿过友军且不炸伤自己', () => {
  const { s, p, friends, zombies: [a,b,c], place, frame } = hero('launcher');
  place(friends[0], 3.7, p.y);
  place(a, 5, p.y);
  place(b, 7, p.y);
  place(c, 8.9, p.y);
  frame({ fire: true });
  assert.deepEqual([a.hp,b.hp,c.hp], [1000,1000,1000]);
  frame({}, 10);
  const fx = s.effects.find(e => e.kind === 'detonation');
  assert.ok(fx.x > 4.6 && fx.x < 5 && fx.z > .05);
  assert.equal(fx.radius, 3.3);
  assert.equal(a.hp, 1000 - Math.round(282 * s.buff));
  assert.ok(a.hp < b.hp && b.hp < c.hp);
  assert.deepEqual([c.hp,friends[0].hp,p.hp,p.lastShot.hits,a.stacks,b.stacks], [1000,100,200,2,1,1]);
});

test('榴弹准星使用真实的弧线接触点，不消耗弹药、随机数或对局时间', () => {
  const { s, p, zombies: [enemy], place } = hero('launcher');
  place(enemy, p.x + 13, p.y);
  const before = JSON.stringify(s);
  const aim = Sim.launchAim(s);
  assert.ok(aim.x > p.x + 8 && aim.x < p.x + 10);
  near(aim.z, .05);
  assert.equal(Sim.target(s), null);
  assert.equal(JSON.stringify(s), before);
  place(enemy, p.x + 5, p.y);
  assert.equal(Sim.target(s), enemy);
  p.pitch = .35;
  assert.equal(Sim.target(s), null);
});

test('榴弹在墙前炸开，墙后目标虽在爆炸半径内仍无伤', () => {
  const { s, p, zombies: [behind,exposed], place, frame } = hero('launcher');
  p.y = 4.5;
  assert.ok(s.map.grid[4][5]);
  place(behind, 6.5, 4.5);
  place(exposed, 4.5, 5.5);
  frame({ fire: true }, 14);
  const fx = s.effects.find(e => e.kind === 'detonation');
  assert.ok(fx.x < 5 && fx.x > 4.9);
  assert.ok(Math.hypot(fx.x - behind.x, fx.y - behind.y) < fx.radius);
  assert.equal(behind.hp, 1000);
  assert.ok(exposed.hp < 1000);
});

test('近斩和剑气对同一敌人只结算一次，剑气穿透到十格，远端命中分别附加压制', () => {
  const { s, p, mother, zombies: [a,b,c], place, frame } = hero('blade');
  place(mother, 4, p.y);
  place(a, 6.5, p.y);
  place(b, 12.4, p.y);
  place(c, 13.1, p.y);
  const slash = Math.round(500 * s.buff), wave = Math.round(200 * s.buff);
  frame({ fire: true },2);
  assert.deepEqual([mother.hp,a.hp,b.hp], [2000 - slash,1000,1000]);
  assert.equal(mother.stacks, 0);
  frame({}, 16);
  assert.deepEqual([a.hp,a.stacks], [1000 - wave,1]);
  frame({}, 24);
  assert.deepEqual([mother.hp,a.hp,b.hp,c.hp], [2000 - slash,1000 - wave,1000 - wave,1000]);
  assert.deepEqual([s.projectiles.length,p.lastShot.hits,p.lastShot.damage], [0,3,slash + 2 * wave]);
  assert.equal(b.stacks, 1);
});

test('墙体同时挡住近斩和剑气，墙后两名敌人无伤', () => {
  const { s, p, zombies: [a,b], place, frame } = hero('blade');
  Object.assign(p, { x: 4.5, y: 4.5 });
  place(a, 6.25, p.y);
  place(b, 7.5, p.y);
  assert.equal(Sim.target(s), null);
  frame({ fire: true }, 8);
  assert.deepEqual([a.hp,b.hp,s.projectiles.length,p.lastShot.hits], [1000,1000,0,0]);
});

test('剑气对准十格内的目标有命中提示，十点六格远的目标不误报', () => {
  const { s, p, zombies: [a], place, frame } = hero('blade');
  place(a, p.x + 9.9, p.y);
  assert.equal(Sim.target(s), a);
  place(a, p.x + 10.6, p.y);
  const target = Sim.target(s);
  frame({ fire: true }, 40);
  assert.equal(a.hp, 1000);
  assert.equal(target?.id ?? null, null);
});

test('真实手枪命中叠加三层压制，AI 母体和普通变异体减速、短暂挣脱、停火恢复', () => {
  for (const [kind, speed, scales] of [
    ['mother',2.65,[1,.75,.57,.4,.78,1]],
    ['zombie',2.35,[1,.65,.43,.26,.66,1]]
  ]) {
    const { s, p, mother, zombies, place, frame } = arena();
    const target = kind === 'mother' ? mother : zombies[0];
    for (const a of s.actors) if (a !== target) a.dead = true;
    place(target, p.x + 8, p.y);
    const checks = [10,16,31,46,71,90];
    for (let i = 0; i <= 90; i++) {
      const fire = [15,30,45,60].includes(i);
      frame({ switchTo: 'pistol', aim: true, fire });
      if (fire) assert.equal(p.lastShot.id, target.id);
      const k = checks.indexOf(i);
      if (k < 0) continue;
      assert.equal(target.stacks, [0,1,2,3,3,0][k]);
      assert.equal(target.suppression > 0, k > 0 && k < 5);
      near(Sim.suppressionScale(target), scales[k]);
      const distance = Math.hypot(target.x - (p.x + 8), target.y - p.y);
      near(distance * 60, speed * .7 * scales[k]);
    }
  }
});

test('人类 AI 命中玩家母体和普通变异体后，前进位移同步减速并恢复', () => {
  for (const [seed, scale] of [[11,.75],[17,.65]]) {
    const { s, p, mother, friends, place, frame } = arena(11, seed);
    const shooter = friends[0];
    if (mother !== p) {
      place(mother, p.x + .65, p.y);
      mother.cd = 0;
      frame();
      mother.dead = true;
      assert.equal(p.kind, 'zombie');
    }
    place(shooter, p.x + 6, p.y);
    shooter.cd = 0;
    for (let i = 0; i < 180 && !p.stacks; i++) frame();
    assert.ok(p.hp < p.maxHp && p.suppression > 0);
    assert.equal(p.stacks, 1);
    shooter.cd = 100;
    const x = p.x;
    frame({ forward: 1 });
    near((p.x - x) * 60, 3.75*.7 * scale);
    frame({}, 22);
    assert.deepEqual([p.stacks,p.suppression,Sim.suppressionScale(p)], [0,0,1]);
    const after = p.x;
    frame({ forward: 1 });
    near((p.x - after) * 60, 3.75*.7);
  }
});

test('普通小刀造成直接伤害且不会施加枪弹压制', () => {
  const { p, zombies: [a], place, frame } = arena();
  place(a, p.x + 1, p.y);
  frame({ switchTo: 'knife', fire: true });
  assert.ok(a.hp < a.maxHp);
  assert.deepEqual([a.stacks,a.suppression,Sim.suppressionScale(a)], [0,0,1]);
});
