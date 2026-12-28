'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = {};
for (const name of ['maps', 'growth','rogue','engineer','bounty', 'bosses', 'treasures', 'evolution', 'gadgets', 'market', 'sim']) require('../game/' + name + '.js');
const { Sim } = window;
require('./fixture20.cjs').fullRoster(Sim);
const frame = 1 / 60;
const step = (s, dt = frame) => Sim.step(s, {}, dt);
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const levels = ['easy', 'normal', 'hard'];
const metrics = process.argv.includes('--metrics');
function arena(mode, count = 1, difficulty = 'normal', side = 'attack', size = 5) {
  const s = Sim.create(mode, mode === 'bomb' ? 'mill' : 'dock', size, side, 11, difficulty);
  if (s.phase === 'buy') step(s, 10);
  const p = s.player, m = s.map;
  s.map = { ...m,elev:null,terrain:null, grid: m.grid.map((row, y) => row.map((c, x) =>
    x && y && x < m.w - 1 && y < m.h - 1 ? 0 : 1)), sites: m.sites.map(site => ({ ...site })) };
  s.cells = [];
  for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) {
    s.cells.push({ x: x + .5, y: y + .5 });
  }
  s.fields.clear();
  Object.assign(p, { x: 17.5, y: 10.5, a: Math.PI });
  s.map.spawn = { x: p.x, y: p.y, a: p.a };
  const group = s.actors.filter(a => a.team !== p.team).slice(0, count);
  for (const a of s.actors) a.dead = !group.includes(a);
  group.forEach((a, i) => Object.assign(a, { x: 3.5, y: 10.5 + [0, -1, 1, -2, 2][i], a: 0,
    site: s.route, cd: 0, think: 0 }));
  if (mode === 'bomb' && s.attack===1) s.pack.owner=(group.find(a=>!a.lane)||group[0]).id;
  if (mode === 'bomb') Object.assign(s.map.sites[s.route], { x: p.x, y: p.y });
  require('./fixture20.cjs').rifleLine(s);
  return { s, p, a: group[0], group };
}
function block(s, x, y0, y1) {
  for (let y = y0; y <= y1; y++) s.map.grid[y][x] = 1;
  s.cells = s.cells.filter(c => !s.map.grid[Math.floor(c.y)][Math.floor(c.x)]);
  s.fields.clear();
}

function firingLine(mode, level) {
  const line = arena(mode, 1, level);
  const { s, p, a } = line;
  a.x = 11.5;
  p.hp = p.maxHp = 10000;
  if (mode === 'bomb') Object.assign(s.map.sites[s.route], { x: a.x, y: a.y });
  return line;
}

test('三模式近中距交火，连续短点射间仍有反应窗口，三档均可持续射击', () => {
  for (const mode of ['survival', 'bomb', 'bio']) {
    const counts = levels.map(level => {
      const { s, a } = firingLine(mode, level);
      const at = [];
      for (let i = 0; i < 360; i++) {
        const before = a.roundsFired || 0;
        step(s);
        if (a.roundsFired > before) at.push(i);
      }
      const n = mode === 'survival' ? 2 : 3;
      assert.ok(at.length >= n * 2);
      assert.ok(at[1] - at[0] >= 6 && at[1] - at[0] <= 16);
      assert.ok(at[n] - at[n - 1] >= 20);
      if (metrics) {
        const longest = Math.max(...at.slice(1).map((t, j) => t - at[j])) / 60;
        console.log(mode, level, '6 秒发数', at.length, '最长间隔', longest.toFixed(2));
      }
      return at.length;
    });
    assert.ok(counts[0] <= counts[1] && counts[1] < counts[2], mode + ' ' + counts);
  }
});

test('生存、爆破、生化在第一发后失去视线，后续弹不能隔墙命中或积攒补发', () => {
  for (const mode of ['survival', 'bomb', 'bio']) {
    const { s, p, a } = firingLine(mode, 'normal');
    step(s);
    if(mode!=='survival')step(s,.17);
    assert.equal(a.roundsFired, 1);
    assert.ok(a.burst > 0);
    const hp = p.hp;
    block(s, 14, 2, 18);
    step(s, .8);
    assert.equal(a.roundsFired, 1);
    assert.equal(a.burst, 0);
    assert.equal(p.hp, hp);
    for (let y = 2; y <= 18; y++) s.map.grid[y][14] = 0;
    s.fields.clear();
    a.think = 0;
    step(s);
    for(let i=0;i<20&&a.roundsFired===1;i++)step(s);
    assert.equal(a.roundsFired, 2);
  }
});

test('目标相近时保持锁定，出现更近的移动敌人、遮挡、死亡或阵营变化时重新索敌', () => {
  for (const mode of ['bomb', 'bio']) {
    const { s, p, a } = firingLine(mode, 'normal');
    const other = s.actors.find(b => b !== a);
    Object.assign(other, { dead: false, team: p.team, kind: mode === 'bio' ? 'zombie' : 'human',
      x: 11.5, y: 17.5, cd: 100, hp: 1000 });
    step(s);
    assert.equal(s.units[a.target], p);
    // 接近约 3% 不会抢走现有锁定。
    other.y = 16.3;
    a.think = 0;
    step(s);
    assert.equal(s.units[a.target], p);
    for (let i = 0; i < 20; i++) { other.y -= .08; step(s); }
    assert.equal(s.units[a.target], other);
    a.think = 5;
    block(s, 11, 12, 12);
    step(s);
    assert.equal(s.units[a.target], p);
    other.x = 15.5;
    Object.assign(p, { x: 18.5, y: 10.5 });
    block(s, 16, 10, 10);
    a.think = 5;
    step(s);
    assert.equal(s.units[a.target], other);
    other.dead = true;
    a.think = 5;
    step(s);
    assert.equal(a.target, null);
    other.dead = false;
    other.team = a.team;
    a.target = s.units.indexOf(other);
    a.think = 5;
    step(s);
    assert.equal(a.target, null);
  }
});

test('三模式在三处路口分别走正面和两翼，检查实际越线格而非路径标记', () => {
  for (const mode of ['survival', 'bomb', 'bio']) {
    const { s, p, group } = arena(mode, 3, 'normal', 'defend');
    block(s, 10, 8, 9);
    block(s, 10, 11, 12);
    if (mode === 'bio') {
      Object.assign(p, { team: 0, kind: 'human' });
      for (const b of group) Object.assign(b, { team: 2, kind: 'zombie' });
    }
    for (const b of group) b.cd = 100;
    step(s);
    assert.equal(new Set(group.map(b => b.lane)).size, 3);
    assert.equal(new Set(group.filter(b => b.waypoint).map(b => b.waypoint.y)).size, 2);
    const crossings = new Map();
    for (let i = 0; i < 1080 && crossings.size < 3; i++) {
      step(s);
      for (const b of group) {
        assert.equal(s.map.grid[Math.floor(b.y)][Math.floor(b.x)], 0);
        if (b.x >= 10 && !crossings.has(b.lane)) crossings.set(b.lane, Math.floor(b.y));
      }
    }
    assert.deepEqual([-1, 0, 1].map(lane => crossings.get(lane)), [7, 10, 13], mode);
  }
});

test('仅共享目视快照，移动目标消失后队友不再追踪墙后坐标', () => {
  const { s, p, group } = arena('bio', 2);
  block(s, 10, 7, 9);
  const [scout, wing] = group;
  scout.cd = wing.cd = 100;
  step(s);
  assert.equal(scout.target, 0);
  assert.equal(wing.target, null);
  assert.ok(wing.searching);
  const report = { ...s.reports[0] };
  assert.equal(report.x, p.x);
  block(s, 10, 10, 15);
  p.y += 2;
  step(s, .4);
  assert.deepEqual(s.reports[0], report);
  assert.ok(scout.searching && wing.searching);
  assert.notEqual(scout.contact.y, p.y);
  assert.equal(scout.target, null);
  assert.equal(wing.target, null);
});

test('遮挡开局没有现成目标时，人类也会巡查、绕过遮挡并主动恢复交火', () => {
  for (const mode of ['survival', 'bio']) {
    const { s, a } = arena(mode);
    const startTime = s.time;
    block(s, 10, 6, 14);
    const start = { x: a.x, y: a.y };
    step(s, .6);
    assert.ok(a.searching && gap(start, a) > .4);
    assert.equal(a.roundsFired, 0);
    for (let i = 0; i < 1764 && !a.roundsFired; i++) step(s);
    assert.ok(a.roundsFired > 0, mode);
    assert.ok(a.target === 0);
    if (metrics) console.log(mode, '绕墙后首发秒数', (s.time - startTime).toFixed(2));
  }
});

test('暮光街市只剩侧翼毒雾兵时，不会因墙角视线切换一直打断蓄力', () => {
  // 1.2.0 瞄头补给策略种子 3803520906，第 8 波末段。两格之间仅有一条很窄的斜射线。
  const s = Sim.create('survival', 'market', 5, 'attack', 3803520906, 'normal');
  step(s);
  const a = s.actors[2];
  for (const b of s.actors) if (b !== a) b.dead = true;
  s.alive[1] = 1;
  Object.assign(s.player, { x: 1.19, y: 19.8198 });
  Object.assign(a, { id: 63, x: 6.5, y: 16.7203, kind: 'toxic', lane: 1, cd: 0,
    routeKey: null, waypoint: null, trail: null, contact: null });
  step(s, .6);
  assert.equal(a.roundsFired, 0, '仍须完成 0.8 秒蓄力');
  step(s, 2);
  assert.ok(a.roundsFired > 0, '敌人在墙角来回折返，没有出手');
  assert.equal(a.target, 0);
});

test('生存残局的狙击兵会查完远端报点，再检查视线外的拐角', () => {
  const { s, a, p } = arena('survival', 1, 'easy');
  a.kind = 'sniper';
  a.cd = 1;
  step(s);
  const reported = { ...s.reports[1] };
  block(s, 10, 4, 16);
  block(s, 14, 6, 11);
  p.x = 21.5;
  p.y = 2.5;
  block(s, 19, 1, 6);
  step(s, 14);
  assert.equal(a.target, null);
  assert.equal(a.roundsFired, 0);
  assert.deepEqual(a.trail, reported);
  let checked = false;
  for (let i = 0; i < 750 && !a.roundsFired; i++) {
    step(s, .1);
    if (a.scan && a.scan.visited.some(v => v)) checked = true;
  }
  assert.equal(checked, true);
  assert.ok(a.roundsFired > 0);
  assert.equal(a.target, 0);
});

test('接收目视报告后即使绕墙路程超过报点窗口，也会继续前往原坐标', () => {
  const { s, a, p } = arena('bio');
  step(s);
  const report = { ...s.reports[0] };
  block(s, 10, 6, 14);
  p.x += 1;
  step(s, 4.1);
  assert.ok(a.searching);
  assert.deepEqual(a.trail, report);
  assert.equal(a.target, null);
  assert.equal(a.roundsFired, 0);
  for (let i = 0; i < 150 && !a.roundsFired; i++) step(s, .1);
  assert.ok(a.roundsFired > 0);
  assert.equal(a.trail, null);
});

test('感染者的移动实际受到叠层压制，短暂喘息后恢复追击，各档近战规则保留', () => {
  for (const kind of ['mother', 'zombie']) {
    const speeds = [0, 1, 3, 4].map(stage => {
      const { s, a, p } = arena('bio');
      Object.assign(p, { team: 0, kind: 'human', x: 9.5 });
      Object.assign(a, { team: 2, kind, suppression: stage ? .36 : 0, stacks: Math.min(stage, 3),
        breakout: stage === 4 ? .55 : 0, pinned: 0 });
      const start = a.x;
      step(s, .1);
      const displacement = a.x - start;
      assert.ok(displacement > 0);
      assert.equal(p.team, 0);
      step(s, .5);
      assert.equal(Sim.suppressionScale(a), 1);
      return displacement;
    });
    assert.ok(speeds[0] > speeds[1] && speeds[1] > speeds[2] && speeds[3] > speeds[2]);
  }
});

test('20v20 有两名远点侦察员，左右路口不重复预留，买枪和安拆时不会开火', () => {
  for (const id of ['mill', 'isle', 'ruins', 'orbit', 'sugar', 'rail']) {
    for (const side of ['attack', 'defend']) {
      const s = Sim.create('bomb', id, 20, side, 17);
      step(s, 10);
      assert.ok(s.actors.every(b => !b.roundsFired));
      step(s);
      const attack = s.actors.filter(a => a.team === s.attack);
      assert.equal(attack.filter(a => a.site !== s.route).length, 2);
      for (const team of [0, 1]) {
        const active = s.actors.filter(a => a.team === team && a.waypoint);
        assert.ok(active.length >= 2, id);
        const spots = active.map(a => a.waypoint.x + ',' + a.waypoint.y);
        assert.equal(new Set(spots).size, spots.length);
      }
    }
  }
  for (const side of ['attack', 'defend']) {
    const { s, p, group } = arena('bomb', 4, 'normal', side);
    const a = group.find(b => b.id % 4 === 3);
    for (const b of group) b.dead = b !== a;
    a.x = 13.5;
    a.y = 10.5;
    p.y = 13.5;
    p.hp=p.maxHp=10000; // 不让交互结束后的击杀提前结束观测。
    a.cd = 100;
    if (side === 'attack') { s.bomb = s.map.sites[s.route]; s.timer = 30; }
    else s.pack.owner=a.id;
    step(s, 2);
    assert.equal(s.operator, a.id);
    a.cd = 0;
    step(s, .5);
    assert.equal(a.roundsFired, 0);
    step(s, 4);
    if (side === 'attack') assert.equal(s.phase, 'between');
    else assert.ok(s.bomb);
  }
});

// 命令行可选完整抽查。每图每档各运行 n 个种子，攻防角色各一次。
const sample = process.argv.find(arg => arg.startsWith('--rounds='));
if (sample) test('中等难度完整爆破首回合对照', () => {
  const n = Number(sample.split('=')[1]);
  assert.ok(Number.isInteger(n) && n > 0);
  const rows = [];
  for (const id of ['mill', 'isle', 'ruins', 'orbit', 'sugar', 'rail']) for (const size of [5, 10, 20]) {
    const row = { id, size, rounds: n * 2, attackWins: 0, A: 0, B: 0, idleTimeout: 0 };
    for (const side of ['attack', 'defend']) for (let i = 0; i < n; i++) {
      const seed = Math.imul(i + 1244, 1597334677) >>> 0;
      const s = Sim.create('bomb', id, size, side, seed, 'normal');
      step(s, 10);
      let planted = '';
      while (s.phase === 'fight' && s.time < 225) {
        step(s, .1);
        if (s.bomb) planted = s.bomb.name;
      }
      assert.equal(s.phase, 'between');
      row.attackWins += s.score[s.attack];
      if (planted) row[planted]++;
      else if (s.time >= 190 - 1e-6) {
        assert.ok(!s.actors.some(a => a.team === s.attack && !a.dead), [id, side, size, seed].join(' '));
        row.idleTimeout++;
      }
    }
    rows.push(row);
  }
  console.table(rows);
});
