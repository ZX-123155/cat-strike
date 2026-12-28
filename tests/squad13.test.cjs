'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load, frame, arena, crossfire, focus, traffic, trapped, rebuilds } = require('./squad13.cjs');
const Sim = load();
require('./fixture20.cjs').fullRoster(Sim);
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function dockCorner(x) {
  const s = Sim.create('survival', 'dock', 5, 'attack', 17, 'normal');
  const p = s.player, a = s.actors[0];
  for (const b of s.actors) b.dead = b !== a;
  s.alive[1] = 1;
  Object.assign(a, { x: 13.5, y: 2.5, cd: 0 });
  Object.assign(p, { x, y: 4.5 });
  assert.ok(s.map.grid[3][13]);
  return { s, a, p };
}

test('工业区近墙两侧静止且无声时均不暴露位置，仍可自行搜索恢复交火', () => {
  const starts = [12.9, 14.1].map(x => {
    const { s, a } = dockCorner(x);
    Sim.step(s, {}, frame);
    assert.equal(a.target, null);
    assert.equal(a.trail, null);
    assert.equal(a.contact, null);
    assert.ok(!s.reports && a.searching && !a.roundsFired);
    const first = [a.x, a.y];
    for (let i = 0; i < 1000 && !a.roundsFired; i++) Sim.step(s, {}, .1);
    assert.ok(a.roundsFired && a.target === 0);
    return first;
  });
  assert.deepEqual(starts[0], starts[1]);
});

test('脚步只留下格心快照，安静后不更新。超过脚步范围只能靠枪声提供线索', () => {
  const { s, a, p } = dockCorner(12.9);
  Sim.step(s, { right: 1 }, frame);
  assert.equal(a.trail.x, 12.5);
  assert.equal(a.trail.y, 4.5);
  const clue = { ...a.trail };
  p.x = 14.1;
  Sim.step(s, {}, frame);
  assert.deepEqual(a.trail, clue);
  const far = arena(Sim);
  far.p.x = 13.5;
  far.block(10, 10);
  far.step(frame, { right: 1 });
  assert.equal(far.a.trail, null);
  far.step(frame, { fire: true });
  assert.equal(far.a.trail.x, 13.5);
  assert.equal(far.a.target, null);
  assert.equal(far.a.roundsFired, 0);
});

test('爆破枪手和生化感染者也无法通过薄墙发现未移动且未开火的玩家', () => {
  for (const mode of ['bomb', 'bio']) {
    const { a, p, block, step } = arena(Sim, mode);
    p.x = 9.5;
    if (mode === 'bio') {
      Object.assign(a, { kind: 'mother', team: 2 });
      Object.assign(p, { kind: 'human', team: 0 });
    }
    block(8, 10);
    step();
    assert.equal(a.target, null);
    assert.equal(a.heard, null);
    assert.equal(a.contact, null);
  }
});

test('三种模式的枪手点射后分时侧移，能继续下一轮', () => {
  for (const mode of ['survival', 'bomb', 'bio']) {
    const rows = crossfire(Sim, mode);
    assert.ok(rows.every(row => row.shift > .35 && row.shots >= 4), mode + ' ' + JSON.stringify(rows));
    assert.ok(Math.abs(rows[0].first - rows[1].first) >= 7, mode);
    assert.ok(rows.some(r => r.covered > 0), mode + ' 没有队友在横移时提供火力');
  }
});

test('时停结束后继续剩余观察和换位时间，与相同有效战斗帧数的对照局一致', () => {
  for (const level of ['easy', 'normal']) {
    const runs = [false, true].map(frozen => {
      const { s, a, p, step } = arena(Sim, 'survival', 1, level);
      if (level === 'easy') p.x = a.x + 6;
      step(level === 'easy' ? .1 : .3);
      if (frozen) { s.freeze = 1; step(1); }
      step(level === 'easy' ? .05 : .35);
      return [a.x, a.y, a.roundsFired, a.burst, a.cd];
    });
    if (level === 'easy') assert.equal(runs[0][2], 0);
    else assert.ok(Math.abs(runs[0][1] - 10.5) > .2 && runs[0][2] === 2);
    assert.deepEqual(runs[1], runs[0], level);
  }
});

test('单格窄道没有侧移空间时稳住射线，丢失视线立即停火', () => {
  for (const mode of ['survival', 'bomb', 'bio']) {
    const { a, p, step, block } = arena(Sim, mode);
    for (let x = 1; x <= 16; x++) for (const y of [9, 11]) block(x, y);
    step(1.1);
    assert.equal(a.y, 10.5);
    assert.ok(a.roundsFired >= 2);
    const shots = a.roundsFired, hp = p.hp;
    block(9, 10);
    step(.7);
    assert.equal(a.roundsFired, shots);
    assert.equal(p.hp, hp);
  }
});

test('爆破和生化支援准备开火的近处队友，多人已压制时分散目标', () => {
  for (const mode of ['bomb', 'bio']) {
    const { s, p, squad, other, step } = focus(Sim, mode);
    step();
    assert.deepEqual(squad.map(b => s.units[b.target] === p), [true, true, true, false], mode);
    assert.equal(s.units[squad[3].target], other);
    assert.ok(squad.every(b=>b.roundsFired===0));
    step(.17);
    assert.equal(squad[0].roundsFired,1);
    // 反应时间内对手可能已横移，允许首轮重新选择更近的目标。
    step(.23);
    assert.ok(squad.every(b=>b.roundsFired>=1));
    const idle = focus(Sim, mode, 2);
    idle.a.cd = 5;
    idle.step();
    assert.equal(idle.s.units[idle.squad[1].target], idle.other);
  }
});

test('变异体主动起跑后，枪手从原目标转火突进者',()=>{
  const {s,p,squad,other,step}=focus(Sim,'bio');
  other.mutation={id:'sprint',until:0,readyAt:0};
  step();
  assert.equal(s.units[squad[0].target],p);
  step(.17);
  assert(Sim.mutationState(s,other).active);
  assert.equal(s.units[squad[0].target],other);
  assert(squad.some(a=>a.roundsFired>0));
});

test('集火时自己看不见队友的目标就射击另一人，近身威胁优先', () => {
  for (const mode of ['bomb', 'bio']) for (const hidden of [false, true]) {
    const { step, block, squad, s, p, other } = focus(Sim, mode, 2);
    if (hidden) block(10, 10);
    else Object.assign(other, { x: 8.9, y: 11.8 });
    step();
    if (hidden) assert.equal(s.units[squad[0].target], p);
    assert.equal(s.units[squad[1].target], other);
    for(let i=0;i<16&&!squad[1].roundsFired;i++)step();
    assert.equal(squad[1].roundsFired, 1);
  }
});

test('守方打断可见的安放者，遮挡后转火最近的其他攻击者', () => {
  const { s, p, a, other, step, block } = focus(Sim, 'bomb', 1);
  a.y = 11.3;
  Object.assign(s.map.sites[s.route], { x: p.x, y: p.y });
  s.operator = p.id;
  step(.2, { use: true });
  assert.equal(s.units[a.target], p);
  assert.equal(a.roundsFired, 1);
  block(10, 10);
  step(frame, { use: true });
  assert.equal(s.units[a.target], other);
});

function lateRound(y, guards = 3) {
  const env = arena(Sim, 'bomb', guards);
  const { s, squad, p, block } = env;
  Object.assign(p, { x: 2.5, y });
  s.map.spawn = { x: 2.5, y: 10.5, a: 0 };
  Object.assign(s.map.sites[s.route], { x: 23.5, y: 10.5 });
  squad.forEach((b, i) => Object.assign(b, { x: 23.5, y: [10.5, 9.5, 11.5][i] }));
  for (let j = 4; j <= 16; j++) block(12, j);
  s.timer = 154;
  return env;
}

test('残局仅派一人侦察，留下至少两人守点，人手不足就不离点', () => {
  for (const count of [2, 3]) {
    const { step, squad } = lateRound(10.5, count);
    step(3.8);
    assert.ok(squad.every(b => b.x > 19 && !b.roundsFired));
    step(5);
    assert.equal(squad.filter(b => b.x < 19).length, count === 3 ? 1 : 0);
    if (count === 3) {
      step(16);
      assert.equal(squad.filter(b => b.roundsFired).length, 1);
    }
  }
});

test('侦察路线不随墙后的玩家坐标改变，安放后立即回防', () => {
  const rows = [7.5, 13.5].map(y => {
    const { s, step, squad } = lateRound(y);
    step(9);
    const scout = squad.find(b => b.x < 19);
    assert.ok(scout && !scout.roundsFired);
    const before = { x: scout.x, y: scout.y };
    s.bomb = s.map.sites[s.route];
    s.timer = 30;
    step(1);
    assert.ok(gap(scout, s.bomb) < gap(before, s.bomb));
    assert.ok(s.progress > 0);
    return before;
  });
  assert.deepEqual(rows[0], rows[1]);
});

test('队列前方拥挤就从两翼分流，狭道只有一条路仍向前压', () => {
  const open = traffic(Sim), narrow = traffic(Sim, true);
  assert.ok(open.crossing !== null && open.crossing !== 10, JSON.stringify(open));
  assert.equal(narrow.crossing, 10);
  assert.ok(open.progress > 14*.7 && narrow.progress > 14*.7);
});

test('同一个可见目标换到另一侧后，侧翼会放弃已经背离目标的旧路', () => {
  const { squad, p, step } = arena(Sim, 'survival', 3);
  squad.forEach((b, i) => { b.cd = 100; b.y = [10.5, 9.5, 11.5][i]; });
  const wing = squad[1];
  p.x = 20.5;
  step(.1);
  assert.ok(wing.y < 9.5);
  Object.assign(p, { x: 2.5, y: 16.5 });
  const before = gap(wing, p);
  step(3.3);
  assert.ok(wing.y > 11 && gap(wing, p) < before - 1);
});

test('生化人类退到死角后能沿侧边脱身', () => {
  assert.ok(trapped(Sim) > .7);
});

test('57 人推进与 20v20 遭遇时，分路不能导致 24 项距离场缓存逐帧失效', () => {
  for (const mode of ['survival', 'bomb']) {
    const { size, perFrame } = rebuilds(Sim, mode);
    assert.ok(size <= 24);
    assert.ok(perFrame < 1, mode + ' 每帧新建 ' + perFrame.toFixed(2) + ' 张距离场');
  }
});

test('不可能档三模式及大型爆破更早接战，四档友军起步和反应保持一致', () => {
  for (const [mode, size, d] of [['survival', 5, 11.8], ['bomb', 5, 22], ['bomb', 20, 20.3], ['bio', 5, 16]]) {
    const rows = ['hard', 'impossible'].map(level => {
      const { s, a, p, step } = arena(Sim, mode, 1, level, size);
      assert.equal(s.difficulty, level);
      p.x = a.x + d;
      if (mode === 'bio') { a.x = 5.5; p.x = a.x + d; }
      step();
      const think=a.think;
      if(mode!=='survival')step(.083);
      return { shots: a.roundsFired, think };
    });
    assert.deepEqual(rows.map(r => r.shots), [0, 1], mode + size);
    if (mode !== 'survival') assert.ok(rows[0].think > rows[1].think);
  }
  const first = ['easy', 'normal', 'hard', 'impossible'].map(level => {
    const s = Sim.create('bomb', 'mill', 20, 'attack', 17, level);
    Sim.step(s, {}, 10);
    const buddy = s.actors.find(b => b.team === s.player.team);
    Sim.step(s, {}, frame);
    return [buddy.x, buddy.y, buddy.think];
  });
  for (const row of first) assert.deepEqual(row, first[1]);
});

test('近战兵在远处只冲锋，贴身才挥击，跳起和夹角能躲过', () => {
  const { s, a, p, step, block } = arena(Sim);
  a.kind = 'runner';
  p.x = 14.5;
  step(1.08);
  assert.ok(a.x - 7.5 > 2);
  assert.equal(a.roundsFired, 0);
  assert.equal(p.hp, p.maxHp);
  Object.assign(a, { x: 8.78, y: 10.78 });
  Object.assign(p, { x: 9.22, y: 11.22 });
  block(9, 10);
  block(8, 11);
  step();
  assert.equal(p.hp, p.maxHp);
  s.map.grid[10][9] = s.map.grid[11][8] = 0;
  p.jump = .34;
  step();
  assert.equal(p.hp, p.maxHp);
  p.jump = 0;
  step();
  assert.ok(p.hp < p.maxHp && a.shot > 0 && a.cd > 0);
  assert.equal(a.roundsFired, 0);
});

test('自爆兵须先看见近处玩家，引信累积 0.9 秒并锚定爆心，玩家能跑开', () => {
  const { a, p, step, block, s } = arena(Sim);
  Object.assign(a, { x: 8.78, y: 10.78, kind: 'bomber' });
  Object.assign(p, { x: 9.22, y: 11.22 });
  block(9, 10);
  block(8, 11);
  step();
  assert.equal(a.charge, 0);
  s.map.grid[10][9] = s.map.grid[11][8] = 0;
  Object.assign(a, { x: 7.5, y: 10.5 });
  Object.assign(p, { x: 8.9, y: 10.5 });
  const origin = { x: a.x, y: a.y };
  step(.5, { forward: 1 });
  assert.ok(Math.abs(a.charge - .5) < 1e-6);
  assert.equal(gap(a, origin), 0);
  step(23 * frame, { forward: 1 });
  assert.ok(!a.dead && gap(a, p) > 3.25);
  step();
  assert.ok(a.dead);
  assert.equal(p.hp, p.maxHp);
  assert.equal(a.roundsFired, 0);
});

test('自爆兵接触前玩家已跑出点火范围时继续追，不会凭上一帧距离误点火', () => {
  const { a, p, step } = arena(Sim);
  a.kind = 'bomber';
  p.x = a.x + 1.55;
  step(.86, { forward: 1 });
  assert.ok(a.x > 8.5 && gap(a, p) > 1.55);
  assert.equal(a.charge, 0);
});

test('引信已点燃后时停保留进度，恢复后可用墙挡住伤害，暴露的同阵营单位照常受伤', () => {
  const { a, p, step, block, s, squad } = arena(Sim, 'survival', 3);
  const [, near, behind] = squad;
  Object.assign(a, { kind: 'bomber', damage: 60, cd: 100 });
  Object.assign(p, { x: 8.9 });
  Object.assign(near, { x: a.x, y: a.y, hp: 15, cd: 100 });
  Object.assign(behind, { x: 9.8, y: 10.5, cd: 100 });
  const hp = behind.hp, origin = { x: a.x, y: a.y };
  step(.6);
  assert.ok(Math.abs(a.charge - .6) < 1e-6);
  assert.equal(gap(a, origin), 0);
  s.freeze = 1;
  step(1, { forward: .3 });
  assert.ok(Math.abs(a.charge - .6) < 1e-6);
  assert.ok(p.x > 9.2);
  block(8, 10);
  step(.3);
  assert.ok(a.dead && near.dead);
  assert.equal(behind.hp, hp);
  assert.equal(p.hp, p.maxHp);
  assert.equal(p.kills, 0);
  assert.equal(p.money, 0);
});
