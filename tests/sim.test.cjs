// 用 Node 内建测试运行器直接执行打包用经典脚本。测试脚本不进发布包。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const context = vm.createContext({ window: {} });
for (const file of ['maps.js', 'sim.js']) {
  const src = fs.readFileSync(path.join(__dirname, '..', 'game', file), 'utf8');
  vm.runInContext(src, context, { filename: file });
}
const { Sim, Maps } = context.window;
const survival = (map = 'dock') => Sim.create('survival', map, 5, '', 741);
const bomb = (side = 'attack', size = 5, map = 'mill') => Sim.create('bomb', map, size, side, 741);
const bio = (seed = 17) => Sim.create('bio', 'dock', 5, '', seed);
const step = (s, duration, input = {}) => Sim.step(s, input, duration);
const point = (p, q) => Math.atan2(q.y - p.y, q.x - p.x);
const live = s => s.actors.filter(a => !a.dead);
const approx = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, x + ' ≠ ' + y);
const levels = ['easy', 'normal', 'hard'];
function clearWave(s) {
  for (const a of s.actors) a.dead = true;
  step(s, .03);
  assert.equal(s.phase, 'between');
  step(s, 7.05);
  assert.equal(s.phase, 'fight');
}

test('缺省和无效难度沿用中档，固定种子逐状态一致', () => {
  for (const [mode, map] of [['survival', 'dock'], ['bomb', 'mill'], ['bio', 'town']]) {
    const runs = [undefined, 'normal', 'unsupported'].map(level => {
      const s = Sim.create(mode, map, 5, 'attack', 179, level);
      assert.equal(s.difficulty, 'normal');
      Sim.ready(s);
      step(s, 6.5);
      return s.units;
    });
    assert.deepEqual(runs[0], runs[1]);
    assert.deepEqual(runs[1], runs[2]);
  }
});

test('生存三档只调整敌人行为，追击、首次反应、射击间隔随难度变化', () => {
  const rows = levels.map(level => {
    const s = Sim.create('survival', 'dock', 5, 'attack', 179, level);
    const a = s.actors[0], cd = a.cd;
    assert.equal(s.difficulty, level);
    assert.equal(s.player.hp, 100);
    assert.equal(a.hp, 50);
    step(s, .25);
    a.cd = 0;
    step(s, 1 / 60);
    return [a.x, cd, a.cd];
  });
  for (let i = 0; i < 3; i++) assert.ok(rows[0][i] > rows[1][i] && rows[1][i] > rows[2][i]);
});

test('爆破难度只影响对手，队友的开局移动和索敌频率不变', () => {
  const rows = levels.map(level => {
    const s = Sim.create('bomb', 'mill', 5, 'attack', 179, level);
    const enemy = s.actors.find(a => a.team === 1);
    const ally = s.actors.find(a => a.team === 0);
    const start = [enemy.x, enemy.y];
    Sim.ready(s);
    step(s, 1 / 60);
    return { ally, distance: Math.hypot(enemy.x - start[0], enemy.y - start[1]), reaction: enemy.think };
  });
  assert.deepEqual(rows[0].ally, rows[1].ally);
  assert.deepEqual(rows[1].ally, rows[2].ally);
  assert.ok(rows[0].distance < rows[1].distance && rows[1].distance < rows[2].distance);
  assert.ok(rows[0].reaction > rows[1].reaction && rows[1].reaction > rows[2].reaction);
});

test('生化转化后难度跟随玩家更换对手，影响母体追击与人类反击', () => {
  const rows = levels.map(level => {
    const s = Sim.create('bio', 'dock', 5, 'attack', 17, level), p = s.player;
    step(s, 5);
    const mother = s.actors.find(a => a.kind === 'mother');
    const human = s.actors.find(a => !a.team);
    for (const a of s.actors) if (a !== mother && a !== human) a.dead = true;
    Object.assign(mother, { x: 5.5, y: 10.5 });
    Object.assign(human, { x: 10.5, y: 10.5, cd: 100 });
    step(s, 1 / 60);
    const speed = 5.5 - mother.x;
    Object.assign(mother, { x: 4.1, y: 10.5, cd: 0 });
    step(s, 1 / 60);
    assert.equal(p.team, 2);
    Object.assign(human, { x: 6.5, y: 10.5, cd: 0, think: 0 });
    step(s, 1 / 60);
    return { speed, retreat: Math.hypot(human.x - 6.5, human.y - 10.5), reload: human.cd };
  });
  for (const key of ['speed', 'retreat']) assert.ok(rows[0][key] < rows[1][key] && rows[1][key] < rows[2][key]);
  assert.ok(rows[0].reload > rows[1].reload && rows[1].reload > rows[2].reload);
});

test('两种生存地图均可在起点击中首敌、获得金币、换弹、购买并切枪', () => {
  for (const map of ['dock', 'town']) {
    const s = survival(map), p = s.player;
    assert.equal(s.alive[1], 5);
    assert.equal(Sim.target(s).id, 1);
    assert.equal(new Set(s.units.map(a => a.x + ',' + a.y)).size, 6);
    step(s, .34, { fire: true });
    assert.equal(p.kills, 1);
    assert.equal(p.money, 200);
    assert.equal(p.ammo, 13);
    assert.ok(p.hit > 0);
    Sim.buy(s, 'rifle');
    assert.equal(p.weapon, 'pistol');
    step(s, .45, { reload: true });
    assert.ok(p.reload > 0 && p.reload < 1);
    step(s, .75);
    assert.equal(p.ammo, 15);
    assert.equal(p.reserve, 58);
    Sim.buy(s, 'ammo');
    assert.equal(p.money, 50);
    assert.equal(p.reserve, 60);
    p.money = 9000;
    for (const id of ['rifle', 'mg', 'sniper']) {
      const old = p.money;
      Sim.buy(s, id);
      Sim.buy(s, id);
      assert.equal(p.money, old - Sim.weapons[id].price);
      assert.equal(p.weapon, id);
      assert.equal(p.ammo, Sim.weapons[id].mag);
    }
    Sim.buy(s, 'armor');
    assert.equal(p.armor, 50);
    step(s, .03, { switchTo: 'knife' });
    assert.equal(p.ammo, 0);
    step(s, .03, { switchTo: 'pistol' });
    assert.equal(p.ammo, 15);
  }
});

test('格墙阻挡命中及移动，贴墙滑移时跳跃可自动落地', () => {
  const s = survival(), p = s.player, a = s.actors[0];
  for (const other of s.actors.slice(1)) other.dead = true;
  Object.assign(a, { x: 7.5, y: 10.5, cd: 10 });
  const old = s.map.grid[10][5];
  s.map.grid[10][5] = 4;
  try {
    assert.equal(Sim.target(s), null);
    step(s, .26, { fire: true, jump: true, forward: 1 });
    assert.ok(p.jump > 0);
    assert.equal(a.hp, 50);
    step(s, .48, { forward: 1, right: .1 });
    assert.ok(p.x < 5 && p.y > 10.5);
    assert.equal(p.jump, 0);
  } finally {
    s.map.grid[10][5] = old;
  }
});

test('无伤 5 秒后自愈，逐波解锁敌人，首领出现，阵亡后状态冻结', () => {
  const s = survival(), p = s.player;
  p.hp = 40;
  p.hurtAt = s.time;
  s.actors.forEach(a => { a.cd = 10; });
  step(s, 4.9);
  assert.equal(p.hp, 40);
  step(s, 1.5);
  assert.ok(p.hp > 40);
  for (const type of ['shield', 'drone', 'sniper', 'boss']) {
    clearWave(s);
    assert.ok(s.actors.some(a => a.kind === type));
    assert.equal(s.actors.length, s.alive[1]);
  }
  assert.equal(s.wave, 5);
  assert.equal(p.hp, 100);
  step(s, 65);
  assert.equal(s.phase, 'end');
  assert.ok(p.dead);
  const time = s.time;
  step(s, 2);
  assert.equal(s.time, time);
});

test('盾牌吸收正面伤害，背身承受完整伤害，狙击枪可直接穿盾', () => {
  const s = survival(), p = s.player;
  clearWave(s);
  const a = s.actors.find(actor => actor.kind === 'shield');
  s.actors.forEach(b => { b.dead = b !== a; });
  Object.assign(a, { x: 6.5, y: 10.5, a: Math.PI });
  const start = a.hp;
  step(s, .04, { fire: true });
  assert.ok(a.hp > start - 26 && a.shield < 95);
  step(s, .26);
  a.a = 0;
  const old = a.hp;
  step(s, .04, { fire: true });
  assert.equal(a.hp, old - 26);
  p.money = 3000;
  Sim.buy(s, 'sniper');
  step(s, .3, { fire: true });
  assert.ok(a.dead);
});

test('盾兵需要转向才能射击，绕后窗口内可命中背部', () => {
  const s = survival(), p = s.player;
  clearWave(s);
  const a = s.actors.find(actor => actor.kind === 'shield');
  s.actors.forEach(b => { b.dead = b !== a; });
  Object.assign(a, { x: 6.5, y: 10.5, a: Math.PI, cd: 0 });
  Object.assign(p, { x: 7.6, y: 10.5, a: Math.PI });
  step(s, .65);
  assert.ok(Math.cos(a.a) < 0);
  assert.equal(a.shot, 0);
  assert.equal(a.cd, 0);
  const hp = a.hp;
  step(s, .05, { fire: true });
  assert.equal(a.hp, hp - 26);
  assert.equal(a.shield, 95);
  step(s, 1.5);
  assert.ok(Math.cos(a.a) > .9);
  assert.ok(a.cd > 0);
});

test('双图双阵营三种人数，AI 分队、地图内生成、购买期冻结和开局推进', () => {
  for (const map of ['mill', 'isle']) for (const size of [5, 10, 20]) {
    for (const side of ['attack', 'defend']) {
      const s = bomb(side, size, map);
      assert.deepEqual(Array.from(s.alive), [size, size]);
      assert.equal(s.actors.length, 2 * size - 1);
      assert.equal(s.phase, 'buy');
      assert.equal(s.player.money, 800);
      assert.equal(s.player.x, (side === 'attack' ? Maps[map].spawn : Maps[map].enemy).x);
      const pos = s.units.map(a => [a.x, a.y]);
      assert.equal(new Set(pos.map(p => p.join(','))).size, s.units.length);
      const p = s.player;
      for (const mate of s.actors.filter(a => a.team === 0)) {
        const front = Math.cos(p.a) * (mate.x - p.x);
        assert.ok(front <= 0 || front > 5 || Math.abs(mate.y - p.y) >= .85 * front);
      }
      step(s, .4, { fire: true, forward: 1 });
      assert.deepEqual(s.units.map(a => [a.x, a.y]), pos);
      assert.equal(s.player.ammo, 15);
      Sim.buy(s, 'armor');
      assert.equal(s.player.money, 300);
      Sim.ready(s);
      assert.equal(s.timer, 80);
      step(s, 3);
      assert.equal(s.phase, 'fight');
      assert.ok(live(s).length >= 2 * size - 2);
      assert.ok(s.units.every(a => !s.map.grid[Math.floor(a.y)][Math.floor(a.x)]));
      assert.ok(s.actors.some((a, i) => Math.abs(a.x - pos[i + 1][0]) > 1));
    }
  }
});

test('安放需持续操作，离开或松开重置，进攻全灭但装置未拆仍可引爆', () => {
  const s = bomb();
  Sim.ready(s);
  Object.assign(s.player, s.map.sites[0]);
  step(s, 1, { use: true });
  assert.equal(s.action, '安放');
  approx(s.progress, .4);
  step(s, .05);
  assert.equal(s.progress, 0);
  step(s, 2.5, { use: true });
  assert.equal(s.bomb.name, 'A');
  approx(s.timer, 30);
  assert.equal(s.player.money, 1100);
  for (const a of s.units) if (a.team === 0) a.dead = true;
  s.timer = .5;
  step(s, .03);
  assert.equal(s.phase, 'fight');
  step(s, .05);
  assert.equal(s.phase, 'between');
  assert.equal(s.score[0], 1);
  assert.equal(s.player.money, 4100);
  step(s, 4.1);
  assert.equal(s.round, 2);
  assert.equal(s.phase, 'buy');
  assert.equal(s.player.dead, false);
  assert.equal(s.bomb, null);
});

test('防守方成功拆除，下一回合存活带甲并可购买，三胜结束', () => {
  const s = bomb('defend');
  Sim.buy(s, 'armor');
  Sim.ready(s);
  s.bomb = s.map.sites[1];
  Object.assign(s.player, s.bomb);
  step(s, 4, { use: true });
  assert.match(s.result, /已拆除/);
  assert.equal(s.score[0], 1);
  step(s, 4.05);
  assert.equal(s.player.armor, 50);
  Sim.buy(s, 'rifle');
  assert.equal(s.player.weapon, 'rifle');
  for (let i = 0; i < 2; i++) {
    Sim.ready(s);
    s.timer = .1;
    step(s, .2);
    if (!i) step(s, 4.05);
  }
  assert.equal(s.phase, 'end');
  assert.equal(s.score[0], 3);
  assert.ok(s.won);
});

test('5/10/20 人拆除时间精确至一帧，结算后清除进度、装置和受击残影', () => {
  for (const [size, seconds] of [[5, 4], [10, 4.5], [20, 6]]) {
    const s = bomb('defend', size), p = s.player;
    Sim.ready(s);
    s.actors.forEach(a => { a.cd = 100; });
    s.bomb = s.map.sites[0];
    Object.assign(p, s.bomb);
    assert.equal(s.defuseSeconds, seconds);
    step(s, seconds - 1 / 60, { use: true });
    assert.equal(s.phase, 'fight');
    approx(s.progress, 1 - 1 / (seconds * 60));
    Object.assign(p, { flash: .1, reload: .2, jump: .1, shot: .1, hit: .1 });
    step(s, 1 / 60, { use: true });
    assert.equal(s.phase, 'between');
    assert.equal(s.bomb, null);
    assert.equal(s.action, '');
    assert.equal(s.progress, 0);
    assert.equal(s.operator, -1);
    assert.equal(p.flash + p.reload + p.jump + p.shot + p.hit, 0);
  }
});

test('战死推进、连败补偿与换局重置', () => {
  const s = bomb();
  Sim.buy(s, 'armor');
  for (const total of [2200, 4600, 7500]) {
    Sim.ready(s);
    s.player.dead = true;
    step(s, .05);
    approx(s.timer, 79.6);
    for (const a of s.units) if (a.team === 0) a.dead = true;
    step(s, .03);
    assert.equal(s.player.money, total);
    if (s.phase !== 'end') {
      step(s, 4.05);
      assert.equal(s.player.armor, 0);
      assert.equal(s.player.hp, 100);
    }
  }
  assert.equal(s.phase, 'end');
  assert.equal(s.won, false);
});

test('换弹时阵亡立即中断动作，观战期间不能再操作武器', () => {
  const s = bomb(), p = s.player;
  Sim.ready(s);
  p.hp = 1;
  p.ammo = 0;
  for (const a of s.actors.filter(a => a.team)) {
    Object.assign(a, { x: p.x + 1, y: p.y, cd: 0, think: 0 });
  }
  step(s, 1 / 60, { reload: true });
  assert.ok(p.dead);
  assert.equal(p.reload, 0);
  assert.equal(p.jump, 0);
  assert.equal(Sim.target(s), null);
  step(s, .02, { reload: true, fire: true, switchTo: 'knife' });
  assert.equal(p.reload, 0);
  assert.equal(p.weapon, 'pistol');
});

test('20v20 全自动对局可以从购买至结算，双图都出现安放事件', () => {
  for (const map of ['mill', 'isle']) {
    const s = bomb('attack', 20, map);
    let planted = false;
    for (let i = 0; i < 700 && s.phase !== 'end'; i++) {
      Sim.ready(s);
      step(s, .5);
      planted = planted || !!s.bomb;
    }
    assert.equal(s.phase, 'end');
    assert.ok(planted);
    assert.equal(Math.max(...s.score), 3);
  }
});

test('生化抽签可选玩家与 AI；母体远距离无法感染，近战成功转化', () => {
  let mother, human;
  for (let i = 0; i < 50 && !(mother && human); i++) {
    const s = bio(i);
    step(s, 4.9);
    assert.equal(s.alive[1], 0);
    step(s, .1);
    assert.equal(s.alive[1], 1);
    if (s.player.kind === 'mother') mother = s;
    else human = s;
  }
  assert.ok(mother && human);
  assert.equal(mother.player.weapon, 'claw');
  const victim = mother.actors[0], p = mother.player;
  Object.assign(victim, { x: 8.5, y: 10.5 });
  p.a = point(p, victim);
  step(mother, .8, { fire: true });
  assert.equal(victim.team, 0);
  step(mother, .6);
  Object.assign(victim, { x: 4.5, y: 10.5 });
  step(mother, .05, { fire: true });
  assert.equal(victim.team, 2);
  assert.equal(victim.kind, 'zombie');
  assert.equal(p.infections, 1);
  assert.ok(mother.buff > 1);
});

test('母体前 1.5 秒减伤 65%，到达边界的子弹恢复原伤害', () => {
  for (const [frame, damage] of [[1, 11], [89, 11], [90, 32], [91, 32]]) {
    const s = bio();
    step(s, 5);
    const mother = s.actors.find(a => a.kind === 'mother');
    s.actors.forEach(a => { a.cd = 100; });
    step(s, (frame - 1) / 60);
    Object.assign(mother, { x: 11.5, y: 10.5 });
    assert.equal(Sim.target(s), mother);
    step(s, 1 / 60, { fire: true });
    assert.equal(mother.maxHp - mother.hp, damage);
  }
});

test('玩家变为感染者后可用爪，少数人类可变身英雄，双方结局都能达成', () => {
  const s = bio();
  step(s, 5);
  const mother = s.actors.find(a => a.kind === 'mother');
  assert.ok(mother);
  s.player.kills = 3;
  Object.assign(mother, { x: 4.1, y: 10.5, cd: 0 });
  step(s, .05);
  assert.equal(s.player.kind, 'zombie');
  assert.equal(s.player.weapon, 'claw');
  for (const a of s.actors) a.team = 2;
  step(s, .05);
  assert.equal(s.winningTeam, 2);
  assert.equal(s.player.infections, 0);
  assert.equal(s.won, false);
  assert.match(s.result, /未感染其他人/);
  const h = bio();
  step(h, 5);
  for (const a of h.actors.slice(0, 9)) a.team = 2;
  step(h, .05);
  assert.ok(h.canHero);
  assert.ok(h.buff > 2);
  step(h, .05, { hero: true });
  assert.equal(h.player.kind, 'hero');
  assert.equal(h.player.weapon, 'mg');
  assert.equal(h.player.hp, 200);
  assert.equal(h.canHero, false);
  h.timer = .01;
  step(h, .05);
  assert.ok(h.won);
  assert.equal(h.winningTeam, 0);
});

test('中途感染玩家必须亲自感染他人才获个人胜利，击败数不抵扣', () => {
  const s = bio(), p = s.player;
  step(s, 5);
  p.kills = 3;
  const mother = s.actors.find(a => a.kind === 'mother');
  Object.assign(mother, { x: 4.1, y: 10.5, cd: 0 });
  step(s, .03);
  assert.equal(p.infections, 0);
  const human = s.actors.find(a => !a.team);
  for (const a of s.actors) {
    if (a !== human) a.team = 2;
    a.cd = 100;
  }
  step(s, .65);
  Object.assign(human, { x: 4.5, y: 10.5 });
  step(s, .05, { fire: true });
  assert.equal(p.infections, 1);
  assert.equal(p.kills, 4);
  assert.equal(s.winningTeam, 2);
  assert.ok(s.won);
});
