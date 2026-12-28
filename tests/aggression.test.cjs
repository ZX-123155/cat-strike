// 只经公开 Sim.step 驱动，控制初始站位、冷却和同场角色，隔离 AI 意愿与随机命中。
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = {};
for (const file of ['maps', 'growth','rogue','engineer','bounty', 'bosses', 'treasures', 'evolution', 'gadgets', 'market', 'sim']) require('../game/' + file + '.js');
const { Sim } = window;
require('./fixture20.cjs').fullRoster(Sim);
const view = { window: {}, document: {
  getElementById: () => null, createElement: () => ({ getContext: () => ({}) })
} };
require('node:vm').runInNewContext(require('node:fs').readFileSync(
  require.resolve('../game/render.js'), 'utf8'), view, { filename: 'render.js' });
const direction = view.window.View.direction;
const levels = ['easy', 'normal', 'hard'];
const frame = 1 / 60;
const step = (s, seconds = frame) => Sim.step(s, {}, seconds);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (x, y, tolerance = 1e-6) => assert.ok(Math.abs(x - y) < tolerance, x + ' ≠ ' + y);

function duel(mode, level, gap, size = 5, side = 'attack', seed = 11) {
  const s = Sim.create(mode, mode === 'bomb' ? 'mill' : 'dock', size, side, seed, level);
  if (s.phase === 'buy') step(s, 10);
  assert.equal(s.phase, 'fight');
  const p = s.player;
  const a = s.actors.find(b => b.team !== p.team);
  for (const b of s.actors) b.dead = b !== a;
  // 地图北侧有连续空地。墙体和爆破点仅修改本次测试的副本。
  s.map = { ...s.map,elev:null,terrain:null, grid: s.map.grid.map(row => row.slice()), sites: s.map.sites.slice() };
  Object.assign(a, { x: 1.5, y: 1.5, cd: 0, a: 0 });
  Object.assign(p, { x: 1.5 + gap, y: 1.5 });
  if (mode === 'bomb') {
    a.site = s.route;
    s.map.sites[a.site] = { x: a.x, y: a.y, name: 'A' };
  }
  require('./fixture20.cjs').rifleLine(s);
  return { s, a, p };
}

test('同一条无障碍射线，生存、爆破及生化敌方人类均会按难度扩大接战范围', () => {
  for (const [mode, size, gaps] of [
    ['survival', 5, [6, 8, 10, 12]],
    ['bomb', 5, [14, 16, 19, 21.1]],
    ['bomb', 10, [14, 16, 19, 21.1]],
    ['bomb', 20, [16, 17, 19, 20]],
    ['bio', 5, [10, 12, 14, 16]]
  ]) {
    const counts = levels.map(level => gaps.filter(gap => {
      const { s, a } = duel(mode, level, gap, size);
      step(s, .25);
      return a.cd > 0;
    }).length);
    assert.deepEqual(counts, [1, 2, 3], mode + ' ' + size);
  }
});

test('不允许射击时，生存普通兵主动压近后的停步位置仍有整格差异', () => {
  const stops = levels.map(level => {
    const { s, a, p } = duel('survival', level, 6);
    a.cd = 100;
    step(s, 6);
    const stop = distance(a, p);
    step(s, 2);
    near(distance(a, p), stop);
    return stop;
  });
  [4.3, 3.3, 2.3].forEach((value, i) => near(stops[i], value, .025));
});

test('中距离破视野后重新瞄准，近身直接反击，各档均不会隔墙射击', () => {
  for (const mode of ['survival', 'bomb', 'bio']) for (const level of levels) {
    const { s, a, p } = duel(mode, level, 6);
    a.cd = .5;
    step(s, .25);
    s.map.grid[1][4] = 1;
    a.cd = 0;
    step(s, .1);
    assert.equal(a.cd, 0);
    s.map.grid[1][4] = 0;
    a.think = 0;
    step(s);
    assert.equal(a.cd === 0, mode!=='survival'||level==='easy');
    step(s, .24);
    assert.ok(a.cd > 0);
    if (level !== 'easy') continue;
    s.map.grid[1][4] = 1;
    step(s);
    a.cd = a.think = 0;
    p.x = a.x + 2;
    step(s);
    assert.ok(a.shot > 0);
  }
});

test('全难度保障医疗优先、属性攻击前摇和丢失视野时的打断', () => {
  for (const level of levels) {
    const { s, a } = duel('survival', level, 6);
    a.kind = 'medic';
    const b = s.actors[1];
    Object.assign(b, { x: 3.5, y: 1.5, dead: false, hp: 1, cd: 100 });
    step(s);
    assert.equal(a.healTarget, b.id);
    assert.ok(b.hp > 1 && !a.shot);
    b.dead = true;
    for (const kind of ['flamer', 'toxic', 'frost']) {
      Object.assign(a, { kind, cd: 0, x: 1.5, y: 1.5 });
      step(s, .3);
      assert.ok(a.charge > 0 && a.charge <= Sim.enemies[kind].windup);
      s.map.grid[1][4] = 1;
      step(s);
      assert.equal(a.charge, 0);
      assert.equal(a.shot, 0);
      s.map.grid[1][4] = 0;
    }
  }
});

test('困难守点者会向近处来敌前压，但守点半径有限，中等和简单守住原位', () => {
  for (const size of [5, 10, 20]) for (const level of levels) {
    const { s, a } = duel('bomb', level, 8, size);
    a.cd = 100;
    const goal = s.map.sites[a.site];
    step(s, 2.5);
    const hold = 1.3 + a.id % 3 * .7;
    const limit = level === 'hard' ? hold + (size === 20 ? .5 : 1) : 0;
    near(distance(a, goal), limit, .05);
  }
});

test('爆破安放和拆除期间持续操作，不会因看见敌人放弃目标', () => {
  for (const level of levels) for (const side of ['attack', 'defend']) {
    const { s, a } = duel('bomb', level, 6, 5, side);
    const disarm = side === 'attack';
    if (disarm) { s.bomb = s.map.sites[a.site]; s.timer = 30; }
    else s.pack.owner=a.id;
    a.cd = 1;
    step(s);
    assert.equal(s.operator, a.id);
    step(s, 2);
    assert.equal(a.cd, 0);
    assert.equal(a.shot, 0);
    near(a.x, 1.5);
    assert.ok(s.progress > 0);
    step(s, (disarm ? 4 : 2.5) - 2 - frame);
    if (disarm) assert.match(s.result, /拆除/);
    else assert.equal(s.bomb, s.map.sites[a.site]);
  }
});

test('隔墙听见脚步时简单母体先搜索再绕路，困难母体优先追击稍远但暴露的人类', () => {
  for (const level of levels) {
    const { s, a, p } = duel('bio', level, 2, 5, 'attack', 17);
    assert.equal(a.kind, 'mother');
    Object.assign(a, { x: 6.5, y: 10.5 });
    Object.assign(p, { x: 4.5, y: 10.5 });
    const other = s.actors.find(b => b !== a);
    Object.assign(other, { dead: false, cd: 100, x: 9.5, y: 10.5 });
    s.map.grid[10][5] = 1;
    const start = { x: a.x, y: a.y };
    const footstep = { right: .2 };
    Sim.step(s, footstep, frame);
    assert.ok(p.moving > .1);
    assert.equal(s.units[a.target], level === 'hard' ? other : p);
    if (level === 'hard') assert.ok(a.x > start.x);
    Sim.step(s, footstep, .3);
    assert.equal(distance(a, start) === 0, level === 'easy');
    Sim.step(s, footstep, .2);
    assert.ok(distance(a, start) > 0);
    assert.equal(p.team, 0);
  }
});

test('各档母体都不能隔墙感染，贴脸无遮挡时立即攻击', () => {
  for (const level of levels) {
    const { s, a, p } = duel('bio', level, 2, 5, 'attack', 17);
    Object.assign(a, { x: 4.78, y: 10.78 });
    Object.assign(p, { x: 5.22, y: 11.22 });
    s.map.grid[10][5] = s.map.grid[11][4] = 1;
    step(s);
    assert.equal(p.team, 0);
    s.map.grid[10][5] = s.map.grid[11][4] = 0;
    step(s);
    assert.equal(p.team, 2);
  }
});

test('玩家为母体时，远处的困难人类靠近射击，简单人类在较远处就主动退避', () => {
  const signs = [10, 5.5, 4.5].map(gap => levels.map(level => {
    const { s, a, p } = duel('bio', level, gap);
    assert.equal(p.kind, 'mother');
    a.cd = 100;
    step(s, .1);
    return Math.sign(a.x - 1.5);
  }));
  assert.deepEqual(signs, [[0, 0, 1], [-1, 0, 0], [-1, -1, 0]]);
});

test('普通兵近身失去正面后从背面逐次转过侧面，跨越 ±π 时取最短转角', () => {
  const { s, a, p } = duel('survival', 'normal', 2);
  Object.assign(a, { x: 7.5, y: 10.5, a: 0, cd: 10 });
  Object.assign(p, { x: 5.5, y: 10.5 });
  const poses = new Set([direction(a, p)]);
  for (let i = 0; i < 42; i++) {
    const prev = a.a;
    step(s);
    const delta = Math.atan2(Math.sin(a.a - prev), Math.cos(a.a - prev));
    assert.ok(Math.abs(delta) <= 4.6 * frame + 1e-8);
    poses.add(direction(a, p));
  }
  assert.deepEqual(Array.from(poses), [4, 3, 2, 1, 0]);
  a.a = Math.PI - .03;
  p.y = 10.44;
  step(s);
  near(a.a, Math.atan2(p.y - a.y, p.x - a.x));
});

test('六张生存图真实开局，持刀左右绕行均能看到普通兵从正面、侧面到背面的八个朝向', () => {
  for (const id of ['dock', 'town', 'pine', 'market', 'reef', 'park']) for (const sign of [-1, 1]) {
    const s = Sim.create('survival', id, 5, 'attack', 17);
    const a = s.actors[0], p = s.player;
    const seen = new Set();
    for (let i = 0; i < 490; i++) {
      const advance = distance(a, p) > .42;
      const turn = Math.atan2(a.y - p.y, a.x - p.x) - p.a;
      Sim.step(s, { turn, forward: advance ? 1 : .13, right: advance ? 0 : sign, switchTo: 'knife' }, frame);
      if (Sim.target(s) === a) seen.add(direction(a, p));
    }
    assert.equal(seen.size, 8, id + ' ' + sign);
  }
});

test('实际寻路横移时露侧面，生化人类背离感染者时露背面，开火前会重新转正', () => {
  const { s, a, p } = duel('survival', 'normal', 2);
  Object.assign(a, { x: 6.5, y: 10.5, cd: 100 });
  Object.assign(p, { x: 8.5, y: 10.5 });
  s.map.grid[10][7] = 1;
  Sim.step(s, { forward: .2 }, .34);
  assert.ok(p.moving > .1 && a.trail && a.target === null);
  assert.ok(Math.abs(a.y - 10.5) > .2);
  assert.ok([2, 6].includes(direction(a, p)));
  const bio = duel('bio', 'normal', 3);
  Object.assign(bio.a, { x: 6.5, y: 10.5, cd: 1.2 });
  Object.assign(bio.p, { x: 9.5, y: 10.5 });
  step(bio.s, .48);
  assert.ok(bio.a.x < 6.5);
  assert.ok([3, 4, 5].includes(direction(bio.a, bio.p)));
  step(bio.s, .75);
  assert.ok(bio.a.shot > 0);
  assert.equal(direction(bio.a, bio.p), 0);
});

test('三个模式出手帧朝向目标且不延后开火，重盾仍遵守独立的慢转身规则', () => {
  for (const mode of ['survival', 'bomb', 'bio']) for (const level of levels) {
    const { s, a, p } = duel(mode, level, 3);
    a.a = Math.PI;
    step(s);
    assert.ok(a.shot > 0);
    near(a.a, Math.atan2(p.y - a.y, p.x - a.x));
    assert.equal(direction(a, p), 0);
  }
  const { s, a } = duel('survival', 'normal', 2);
  Object.assign(a, { kind: 'shield', shield: 95, a: Math.PI });
  step(s, .5);
  near(Math.abs(a.a), Math.PI - 1.35 * .5);
  assert.equal(a.shot, 0);
});
