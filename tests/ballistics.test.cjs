// 固定靶位和朝向，通过公开 Sim 接口购买、换枪、移动、瞄准和开火。
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = {};
for (const file of ['maps', 'growth','rogue','engineer','bounty', 'bosses', 'treasures', 'evolution', 'gadgets', 'market', 'sim']) require('../game/' + file + '.js');
const { Sim } = window;
require('./fixture20.cjs').fullRoster(Sim);
const frame = 1 / 60;
const step = (s, input = {}, dt = frame) => Sim.step(s, input, dt);
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-8, x + ' ≠ ' + y);
const speeds = { smg: [3, 1.86], pistol: [3.05, 1.75], rifle: [2.84, 1.62], mg: [2.48, 1.38], hmg: [2.06, 1.04],
  sheriff: [2.88, 1.6], shorty: [2.88, 1.61], frenzy: [3.05, 1.68], sniper: [2.53, 1.38] };

function range(weapon = 'pistol', kind = 'grunt', seed = 321) {
  const s = Sim.create('survival', 'dock', 5, 'attack', seed);
  const p = s.player;
  if (!p.owned.includes(weapon)) {
    for (const unit of s.actors) unit.dead = true;
    step(s);
    p.money = 7000;
    Sim.buy(s, weapon);
    assert.ok(Sim.closeShop(s));
    step(s, { switchTo: weapon }, 3);
    assert.equal(s.phase, 'fight');
  } else if (weapon !== p.weapon) step(s, { switchTo: weapon });
  assert.equal(p.weapon, weapon);
  // 仅修改当前地图副本，避免墙体污染其余场景。
  s.map = { ...s.map,elev:null,terrain:null, grid: s.map.grid.map(row => row.slice()) };
  Object.assign(p, { x: 2.5, y: 1.5, a: 0 });
  const a = s.actors.find(b => b.kind === 'grunt');
  Object.assign(a, { x: 5.5, y: 1.5, a: Math.PI, cd: 90, hp: 2000, maxHp: 2000,
    kind, shield: kind === 'shield' ? 95 : 0 });
  s.actors = [a];
  s.units = [p, a];
  return { s, a, p };
}

function shoot(s, input = {}) {
  const p = s.player, prev = p.lastShot;
  step(s, { ...input, fire: true });
  const hit = p.lastShot;
  assert.notEqual(hit, prev);
  assert.ok(Math.hypot(hit.x, hit.y) <= hit.spread + 1e-12);
  return hit;
}

test('标配近距命中头、身、脚分别扣 78、26、22，头顶与脚下不误伤', () => {
  // 直接指定世界高度，独立于 Sim.aimAt 的推荐瞄点。
  for (const [height, zone, damage] of [[.55, 'head', 78], [.24, 'body', 26],
    [.07, 'feet', 22], [.97, '', 0], [-.12, '', 0]]) {
    const { s, p, a } = range();
    step(s, { tilt: (height - .275) / 3 });
    assert.equal(Sim.target(s), zone ? a : null);
    const hit = shoot(s);
    assert.equal(hit.zone, zone);
    assert.equal(hit.id, zone ? a.id : null);
    assert.equal(hit.damage, damage);
    assert.equal(a.maxHp - a.hp, damage);
    assert.equal(p.ammo, 11);
  }
});

test('体型不同的普通兵、精英、首领可按各自高度瞄准，跳跃改变相机高度', () => {
  for (const kind of ['grunt', 'elite', 'boss']) for (const zone of ['head', 'body', 'feet']) {
    const { s, a } = range('pistol', kind);
    const hit = shoot(s, { aim: true, tilt: Sim.aimAt(s, a, zone) });
    assert.equal(hit.zone, zone, kind);
  }
  const { s, p, a } = range();
  const grounded = Sim.aimAt(s, a, 'head');
  step(s, { jump: true }, .25);
  assert.ok(Sim.eyeHeight(p) > .55);
  assert.ok(Sim.aimAt(s, a, 'head') < grounded);
  step(s, {}, .6);
  near(Sim.eyeHeight(p), .275);
});

test('无人机在不同悬浮相位只有机体伤害，平射从下方穿过', () => {
  for (const time of [0, .25, .5, 1, 1.25]) {
    const { s, a } = range('pistol', 'drone');
    step(s, {}, time);
    assert.equal(Sim.target(s), null);
    const turn = Math.atan2(a.y - s.player.y, a.x - s.player.x);
    const hit = shoot(s, { turn, tilt: Sim.aimAt(s, a, 'head') });
    assert.equal(hit.zone, 'hull');
    assert.equal(hit.damage, 26);
  }
  assert.equal(shoot(range('pistol', 'drone').s).damage, 0);
});

test('射线优先击中最近敌人，掠过队友、阵亡单位和背后的目标', () => {
  for (const state of ['enemy', 'ally', 'dead', 'behind']) {
    const { s, a, p } = range();
    const front = { ...a, id: 99, x: state === 'behind' ? 1.5 : 4,
      team: state === 'ally' ? p.team : a.team, dead: state === 'dead' };
    s.actors.push(front);
    s.units.push(front);
    const first = state === 'enemy' ? front : a;
    assert.equal(Sim.target(s), first);
    assert.equal(shoot(s).id, first.id);
    assert.equal(first.hp, 1974);
    assert.equal(first === front ? a.hp : front.hp, 2000);
  }
});

test('墙体阻挡普通枪和穿盾狙击枪，半掩体按照弹着点可见性判定', () => {
  for (const weapon of ['pistol', 'sniper']) {
    const { s, a } = range(weapon);
    s.map.grid[1][4] = 1;
    assert.equal(Sim.target(s), null);
    assert.equal(shoot(s, { aim: true }).id, null);
    assert.equal(a.hp, a.maxHp);
  }
  for (const visible of [true, false]) {
    const { s, a, p } = range();
    s.map.grid[2][4] = 1;
    // 一组目标中心在墙后、露出肩膀，另一组中心可见但弹道经过墙体。
    p.y = visible ? 1.96 : 2.04;
    a.y = visible ? 2.28 : 1.72;
    assert.equal(Sim.target(s), visible ? a : null);
    assert.equal(shoot(s).damage, visible ? 26 : 0);
  }
});

test('盾牌先于护甲吸收正面命中，绕后与狙击穿盾保留盾值，破盾余伤扣血', () => {
  for (const [weapon, front, shield, armor, blocked, absorbed, damage] of [
    ['pistol', true, 95, 0, 22, 0, 4],
    ['pistol', true, 95, 50, 22, 3, 1],
    ['pistol', true, 8, 0, 8, 0, 18],
    ['pistol', false, 95, 0, 0, 0, 26],
    ['sniper', true, 95, 50, 0, 50, 125]
  ]) {
    const { s, a } = range(weapon, 'shield');
    Object.assign(a, { shield, armor, a: front ? Math.PI : 0 });
    const hit = shoot(s, { aim: true });
    assert.equal(hit.zone, 'body');
    assert.equal(a.shield, shield - blocked);
    assert.equal(a.armor, armor - absorbed);
    assert.equal(hit.absorbed, absorbed);
    assert.equal(hit.damage, damage);
    assert.equal(a.maxHp - a.hp, damage);
  }
});

test('刀只在近身正面命中，无爆头、开镜和随机散布，无法穿墙', () => {
  for (const [distance, wall, damage] of [[1.47, false, 96], [1.49, false, 0],
    [-1, false, 0], [1.45, true, 0]]) {
    const { s, a, p } = range('knife');
    p.x = 2.78;
    a.x = p.x + distance;
    if (wall) s.map.grid[1][3] = 1;
    const seed = s.shotSeed;
    assert.equal(Sim.target(s), damage ? a : null);
    const hit = shoot(s, { aim: true, tilt: .6 });
    assert.equal(hit.zone, damage ? 'melee' : '');
    assert.equal(hit.damage, damage);
    assert.equal(p.zoom, false);
    assert.equal(hit.spread, 0);
    assert.equal(s.shotSeed, seed);
  }
});

test('九种枪都按站定、移动、开镜和跳跃改变弹着半径，移动开镜比移动腰射准', () => {
  for (const id of Object.keys(speeds)) {
    function sample(input) {
      const { s, p } = range(id);
      const hit = shoot(s, input);
      near(p.spread, Sim.spread(p));
      assert.ok(p.spread > hit.spread, '开火后的准星应提示下一发的散布');
      return hit;
    }
    const hip = sample({}), ads = sample({ aim: true });
    const walk = sample({ forward: 1 }), slow = sample({ forward: .5 });
    const walkAds = sample({ forward: 1, aim: true }), air = sample({ jump: true });
    assert.ok(ads.spread < hip.spread && hip.spread < slow.spread && slow.spread < walk.spread);
    assert.ok(ads.spread < walkAds.spread && walkAds.spread < walk.spread);
    assert.ok(air.spread > hip.spread);
    // 同一随机样本，实际落点坐标随半径等比例变化。
    assert.ok(Math.hypot(hip.x, hip.y) > 0);
    for (const hit of [ads, walk, slow, walkAds, air]) {
      near(hit.x / hit.spread, hip.x / hip.spread);
      near(hit.y / hit.spread, hip.y / hip.spread);
    }
  }
});

test('机枪持续连发散布达到上限，停火逐步恢复，切枪不继承动量', () => {
  const { s, p } = range('mg');
  const idle = p.spread, first = shoot(s);
  near(first.spread, idle);
  const kick = p.bloom;
  assert.ok(kick > 0);
  let peak = kick;
  for (let i = 0; i < 90; i++) {
    step(s, { fire: true });
    peak = Math.max(peak, p.bloom);
  }
  assert.ok(p.lastShot.spread > first.spread && p.bloom > kick);
  near(peak, Sim.weapons.mg.limit);
  const sustained = p.spread;
  step(s, {}, .4);
  assert.ok(p.spread < sustained && p.spread > idle);
  step(s, {}, 1);
  near(p.spread, idle);
  near(shoot(s).spread, first.spread);
  step(s, { slot: 'secondary' });
  assert.equal(p.weapon, 'pistol');
  assert.equal(p.lastShot, null);
  assert.equal(p.bloom, 0);
  near(p.spread, Sim.spread(p));
});

test('连续查询 Sim.target 不改变任何对局状态，死亡后不会返回目标', () => {
  const { s, p, a } = range();
  shoot(s);
  for (const tilt of [0, .6, -.6]) {
    step(s, { tilt });
    const before = structuredClone(s);
    for (let i = 0; i < 50; i++) assert.equal(Sim.target(s), p.pitch ? null : a);
    // 克隆会规范化无原型计时器表，对比两次完整快照。
    assert.deepEqual(structuredClone(s), before);
  }
  p.dead = true;
  assert.equal(Sim.target(s), null);
});

test('同种子在每秒 30 和 60 次调用、额外瞄准预览下弹道一致，不消耗敌方决策随机数', () => {
  function burst(seed, fps, inspect) {
    const { s, p } = range('mg', 'grunt', seed);
    const history = [], aiSeed = s.seed;
    for (let i = 0; i < fps * 2; i++) {
      if (inspect) {
        Sim.target(s);
        Sim.spread(p);
        Sim.items(s);
      }
      step(s, { fire: true }, 1 / fps);
      if (history[history.length - 1] !== p.lastShot) history.push(p.lastShot);
    }
    assert.equal(s.seed, aiSeed);
    assert.ok(history.length > 20);
    assert.equal(history.length, Sim.weapons.mg.mag - p.ammo);
    return history;
  }
  const reference = burst(5, 60, false);
  assert.deepEqual(burst(5, 30, true), reference);
  assert.notEqual(burst(6, 60, false)[0].x, reference[0].x);
});

test('换枪后实际位移与武器移速一致，斜向不加速，撞墙不扩大散布', () => {
  for (const [id, speedsByAim] of Object.entries({ ...speeds, knife: [3.55, 3.55] })) {
    const { s, p } = range(id);
    for (const [aim, speed] of speedsByAim.entries()) {
      const { x, y } = p;
      step(s, { switchTo: id, aim, forward: 1, right: 1 });
      assert.equal(p.weapon, id);
      near(p.speed, speed*.7);
      near(Math.hypot(p.x - x, p.y - y), frame * speed*.7);
    }
  }
  const {s, p} = range('rifle');
  step(s, { slot: 'secondary' });
  const idle = p.spread;
  p.x = 1 + p.radius;
  step(s, { forward: -1 });
  near(p.speed, 0);
  near(p.spread, idle);
});

test('开镜空弹自动装填首帧退出开镜，同步准星，且不消耗弹道随机数', () => {
  const { s, p } = range();
  const idle = p.spread, seed = s.shotSeed;
  p.ammo = 0;
  step(s, { aim: true, fire: true });
  assert.ok(p.reload > 0);
  assert.equal(p.zoom, false);
  near(p.spread, idle);
  near(p.spread, Sim.spread(p));
  assert.equal(p.lastShot, null);
  assert.equal(s.shotSeed, seed);
});
