// 用 Node 内建测试运行器直接执行打包用经典脚本。测试脚本不进发布包。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const context = { window: {} };
for (const file of ['maps.js', 'growth.js','rogue.js','engineer.js','bounty.js', 'bosses.js', 'treasures.js', 'evolution.js', 'gadgets.js', 'market.js', 'sim.js']) {
  const src = fs.readFileSync(path.join(__dirname, '..', 'game', file), 'utf8');
  vm.compileFunction(src, ['window'], { filename: file })(context.window);
}
const { Sim, Maps, Growth } = context.window;
require('./fixture20.cjs').fullRoster(Sim);
const survival = (map = 'dock') => Sim.create('survival', map, 5, '', 741);
const bomb = (side = 'attack', size = 5, map = 'mill') => Sim.create('bomb', map, size, side, 741);
const bio = (seed = 17) => Sim.create('bio', 'dock', 5, '', seed);
const step = (s, duration, input = {}) => Sim.step(s, input, duration);
const point = (p, q) => Math.atan2(q.y - p.y, q.x - p.x);
const live = s => s.actors.filter(a => !a.dead);
const approx = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, x + ' ≠ ' + y);
const levels = ['easy', 'normal', 'hard'];
function waitShop(s) {
  assert.equal(s.phase, 'buy');
  if (s.mode === 'survival') {
    assert.ok(Sim.frozen(s));
    assert.equal(s.timer, 0);
    assert.equal(Sim.closeShop(s), true);
    assert.equal(s.phase, 'countdown');
    assert.equal(s.timer, 3);
    step(s, 3);
  } else {
    assert.equal(Sim.frozen(s), false);
    assert.equal(Sim.closeShop(s), false);
    step(s, s.timer);
  }
  assert.equal(s.phase, 'fight');
  assert.equal(s.timer, s.mode === 'survival' ? 0 : 180);
}
function clearWave(s, buy) {
  for (const a of s.actors) a.dead = true;
  step(s, 1 / 60);
  assert.equal(s.phase, 'buy');
  assert.equal(s.timer, 0);
  if (buy) buy();
  waitShop(s);
}

test('缺省和无效难度沿用中档，固定种子逐状态一致', () => {
  for (const [mode, map] of [['survival', 'dock'], ['bomb', 'mill'], ['bio', 'town']]) {
    const runs = [undefined, 'normal', 'unsupported'].map(level => {
      const s = Sim.create(mode, map, 5, 'attack', 179, level);
      assert.equal(s.difficulty, 'normal');
      if (s.phase === 'buy') waitShop(s);
      step(s, 6.5);
      return s.units;
    });
    assert.deepEqual(runs[0], runs[1]);
    assert.deepEqual(runs[1], runs[2]);
  }
});

test('生存三档下，追击、首次反应、射击间隔随难度变化', () => {
  const rows = levels.map(level => {
    const s = Sim.create('survival', 'dock', 5, 'attack', 179, level);
    const a = s.actors[0], cd = a.cd;
    assert.equal(s.difficulty, level);
    assert.equal(s.player.hp, 100);
    assert.equal(a.hp, 150);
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
    waitShop(s);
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
    waitShop(s);
    const mother = s.actors.find(a => a.kind === 'mother');
    const human = s.actors.find(a => !a.team);
    for (const a of s.actors) if (a !== mother && a !== human) a.dead = true;
    // 感染玩家后保留四人，比较的仍是三档普通步枪反击。
    for(const a of s.actors.filter(a=>a.dead&&!a.team).slice(0,3)){
      Object.assign(a,{dead:false,cd:90,think:90});
    }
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
    assert.equal(s.alive[1], 7);
    assert.equal(Sim.target(s).id, 1);
    assert.equal(new Set(s.units.map(a => a.x + ',' + a.y)).size, 8);
    p.pitch=Sim.aimAt(s,s.actors[0],'head');
    step(s, .24, { fire: true,aim:true });
    assert.equal(p.lastShot.headGold,85);
    assert.equal(p.kills, 1);
    assert.equal(p.money, 255);
    assert.equal(p.ammo, 10);
    assert.ok(p.hit > 0);
    Sim.buy(s, 'rifle');
    assert.equal(p.weapon, 'pistol');
    step(s, .45, { reload: true });
    assert.ok(p.reload > 0 && p.reload < 1);
    step(s, .85);
    assert.equal(p.ammo, 12);
    assert.equal(p.reserve, 58);
    Sim.buy(s, 'ammo');
    assert.equal(p.money, 255);
    assert.equal(p.reserve, 58);
    for (const a of s.actors) a.dead = true;
    step(s, 1 / 60);
    assert.equal(s.phase, 'buy');
    Sim.buy(s, 'ammo');
    assert.equal(p.money, 360);
    assert.equal(p.reserve, 106);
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
    assert.equal(Sim.closeShop(s), true);
    step(s, .03, { switchTo: 'knife' });
    assert.equal(p.ammo, 0);
    step(s, .03, { switchTo: 'pistol' });
    assert.equal(p.ammo, 12);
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
    assert.equal(a.hp, 150);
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
  p.money = 3000;
  clearWave(s, () => Sim.buy(s, 'sniper'));
  step(s, 1 / 60, { switchTo: 'pistol' });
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
  const shield=a.shield, left=a.hp;
  step(s, .3, { switchTo: 'sniper', fire: true });
  assert.equal(a.shield,shield);
  assert.equal(a.hp,left-Sim.weapons.sniper.damage);
  step(s, 1, { fire:true, aim:true });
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

test('双图双阵营三种人数，AI 分队、光幕后生成、购买期可移动禁火和开局推进', () => {
  for (const map of ['mill', 'isle']) for (const size of [5, 10, 20]) {
    for (const side of ['attack', 'defend']) {
      const s = bomb(side, size, map);
      assert.deepEqual(Array.from(s.alive), [size, size]);
      assert.equal(s.actors.length, 2 * size - 1);
      assert.equal(s.phase, 'buy');
      assert.equal(s.timer, 10);
      assert.deepEqual(Array.from(s.barriers), [8, s.map.w - 8]);
      assert.ok(s.units.every(a => a.team === s.attack ? a.x <= 8 - a.radius : a.x >= s.map.w - 8 + a.radius));
      assert.equal(s.player.money, 800);
      assert.equal(s.player.x, (side === 'attack' ? Maps[map].spawn : Maps[map].enemy).x);
      const pos = s.units.map(a => [a.x, a.y]);
      assert.equal(new Set(pos.map(p => p.join(','))).size, s.units.length);
      const p = s.player;
      for (const mate of s.actors.filter(a => a.team === 0)) {
        const front = Math.cos(p.a) * (mate.x - p.x);
        assert.ok(front <= 0 || front > 5 || Math.abs(mate.y - p.y) >= .85 * front);
      }
      step(s, .4, { fire: true, forward: 1, jump: true });
      assert.notEqual(p.x, pos[0][0]);
      assert.ok(p.jump > 0);
      assert.deepEqual(s.actors.map(a => [a.x, a.y]), pos.slice(1));
      assert.equal(s.player.ammo, 12);
      Sim.buy(s, 'armor');
      assert.equal(s.player.money, 300);
      waitShop(s);
      assert.equal(s.barriers, null);
      assert.equal(s.timer, 180);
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
  waitShop(s);
  Object.assign(s.player, s.map.sites[0]);
  for(const a of s.actors)a.cd=15; // 单独观察交互计时，排除点位交火。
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

test('防守方成功拆除，下一回合存活带甲并可购买，先到十二分结束', () => {
  const s = bomb('defend');
  Sim.buy(s, 'armor');
  waitShop(s);
  s.bomb = s.map.sites[1];
  Object.assign(s.player, s.bomb);
  step(s, 4, { use: true });
  assert.match(s.result, /已拆除/);
  assert.equal(s.score[0], 1);
  step(s, 4.05);
  assert.equal(s.player.armor, 50);
  Sim.buy(s, 'rifle');
  assert.equal(s.player.weapon, 'rifle');
  for (let i = 0; i < 11; i++) {
    waitShop(s);
    s.timer = .1;
    step(s, .2);
    if (i<10) {assert.equal(s.phase,'between');step(s, 4.05);}
  }
  assert.equal(s.phase, 'end');
  assert.equal(s.score[0], 12);
  assert.ok(s.won);
});

test('5/10/20 人拆除时间精确至一帧，结算后清除进度、装置和受击残影', () => {
  for (const [size, seconds] of [[5, 4], [10, 4.5], [20, 6]]) {
    const s = bomb('defend', size), p = s.player;
    waitShop(s);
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
  for (const total of [2200, 4600, 7500,...Array(9).fill(9000)]) {
    waitShop(s);
    s.player.dead = true;
    step(s, .05);
    approx(s.timer, 179.6);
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
  waitShop(s);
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
    for (let i = 0; i < 10500 && s.phase !== 'end'; i++) {
      step(s, .5);
      planted = planted || !!s.bomb;
    }
    assert.equal(s.phase, 'end');
    assert.ok(planted);
    assert.equal(Math.max(...s.score), 12);
  }
});

test('生化抽签可选玩家与 AI；母体远距离无法感染，近战成功转化', () => {
  let mother, human;
  for (let i = 0; i < 50 && !(mother && human); i++) {
    const s = bio(i);
    step(s, 9.9);
    assert.equal(s.alive[1], 0);
    step(s, .1);
    assert.equal(s.alive[1], 2);
    if (s.player.kind === 'mother') mother = s;
    else human = s;
  }
  assert.ok(mother && human);
  assert.equal(mother.player.weapon, 'claw');
  const victim = mother.actors.find(a=>!a.team), p = mother.player;
  Object.assign(victim, { x: 8.5, y: 10.5 });
  p.a = point(p, victim);
  step(mother, .8, { fire: true });
  assert.equal(victim.team, 0);
  step(mother, .6);
  Object.assign(victim, { x: 4.5, y: 10.5 });
  assert.equal(victim.armor,50);
  step(mother, .05, { fire: true });
  assert.equal(victim.armor,0);
  assert.equal(victim.team,0);
  step(mother,.56);
  Object.assign(victim,{x:4.5,y:10.5});
  step(mother, .05, { fire: true });
  assert.equal(victim.team, 2);
  assert.equal(victim.kind, 'zombie');
  assert.equal(p.infections, 1);
  assert.ok(mother.buff > 1);
});

test('母体前 1.5 秒减伤 65%，到达边界的子弹恢复原伤害', () => {
  for (const [frame, damage] of [[1, 11], [89, 11], [90, 32], [91, 32]]) {
    const s = bio();
    Sim.buy(s, 'rifle');
    waitShop(s);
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
  waitShop(s);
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
  assert.equal(s.won, true);
  assert.equal(s.score[1],1);
  const h = bio();
  waitShop(h);
  for (const a of h.actors.slice(0, 9)) a.team = 2;
  step(h, .05);
  assert.ok(h.canHero);
  assert.ok(h.buff > 2);
  assert.equal(Sim.awaken(h,'launcher'),true);
  assert.equal(h.player.kind, 'hero');
  assert.equal(h.player.weapon, 'launcher');
  assert.equal(h.player.hp, 200);
  assert.equal(h.canHero, false);
  h.timer = .01;
  step(h, .05);
  assert.ok(h.won);
  assert.equal(h.winningTeam, 0);
});

test('中途感染玩家按感染方胜负计分，保留个人感染和击败统计', () => {
  const s = bio(), p = s.player;
  waitShop(s);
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
  step(s,1/60);
  assert.equal(human.kind,'hero');
  step(s,p.cd+1/60); // 刚被感染的玩家仍有短暂出爪冷却。
  // 最后一位幸存者已觉醒。前两爪消耗 200 生命，最后一爪才计为感染。
  for(const hp of [120,40,1000]){
    Object.assign(human,{x:p.x+.65,y:p.y,armor:0});
    p.a=0;
    step(s,1/60,{fire:true});
    assert.equal(human.hp,hp);
    if(hp!==1000){
      assert.equal(p.infections,0);
      step(s,Sim.weapons.claw.interval);
    }
  }
  assert.equal(p.infections, 1);
  assert.equal(p.kills, 4);
  assert.equal(s.winningTeam, 2);
  assert.ok(s.won);
});

test('爆破和生化保留 10 秒购买窗口，不能手动提前开战，最后一帧禁火', () => {
  assert.equal(Sim.ready, undefined);
  for (const s of [bomb(), bio()]) {
    const p = s.player;
    assert.equal(s.phase, 'buy');
    assert.equal(s.timer, 10);
    assert.ok(Sim.canBuy(s));
    assert.equal(Sim.frozen(s), false);
    assert.equal(Sim.closeShop(s), false);
    const x = p.x;
    step(s, .25, { fire: true, switchTo: 'knife', forward: 1, jump: true, use: true });
    assert.notEqual(p.x, x);
    assert.ok(p.jump > 0);
    assert.equal(p.weapon, 'knife');
    assert.equal(p.shot, 0);
    step(s, 9.75 - 1 / 60, { fire: true, switchTo: 'pistol', use: true });
    assert.equal(s.phase, 'buy');
    assert.equal(p.ammo, 12);
    assert.equal(Sim.closeShop(s), false);
    approx(s.timer, 1 / 60);
    if (s.mode === 'bio') assert.ok(s.units.every(a => a.kind === 'human'));
    step(s, 1 / 60, { fire: true });
    assert.equal(s.phase, 'fight');
    assert.equal(p.ammo, 12);
    assert.equal(s.timer, 180);
    assert.equal(Sim.closeShop(s), false);
    assert.equal(Sim.canBuy(s), false);
    p.money = 10000;
    for (const id of ['rifle', 'armor', 'ammo', 'refresh', 'leech', 'kit', 'constructor']) {
      assert.equal(Sim.buy(s, id), '当前无法购买');
    }
    assert.equal(p.money, 10000);
    assert.ok(Sim.items(s).every(item => item.disabled));
  }
});

test('生存最后一击立即冻结，长时间停留、输入和剩余子步不会改变战场或商店状态', () => {
  for (const map of ['dock', 'town']) {
    const s = survival(map), p = s.player;
    assert.equal(Sim.closeShop(s), false);
    assert.equal(Sim.canBuy(s), false);
    for (const a of s.actors.slice(1)) a.dead = true;
    s.actors[0].hp = 1;
    p.hp = 45;
    p.money = 8000;
    s.growth.levels.blast = 1;
    step(s, 20, { fire: true });
    approx(s.time, 1 / 60);
    assert.equal(s.phase, 'buy');
    assert.equal(s.timer, 0);
    assert.equal(s.wave, 1);
    assert.equal(s.alive[1], 0);
    assert.equal(p.kills, 1);
    assert.equal(p.ammo, 11);
    assert.equal(p.money, 8425);
    assert.equal(s.effects.length, 1);
    assert.ok(p.hit > 0 && p.shot > 0);
    assert.ok(Sim.frozen(s) && Sim.canBuy(s));
    const before = JSON.stringify(s);
    const held = { forward: 1, right: 1, turn: 1, reload: true, jump: true, aim: true,
      fire: true, use: true, hero: true, switchTo: 'knife' };
    for (const time of [1 / 60, 10, 3600, 86400]) step(s, time, held);
    assert.equal(JSON.stringify(s), before);
    const item = Growth.items(s).find(x => !x.disabled);
    assert.ok(item);
    Sim.buy(s, item.id);
    assert.equal(Growth.levels(s)[item.id], item.level + 1);
    Sim.buy(s, 'refresh');
    assert.equal(s.growth.refreshes, 1);
    Sim.buy(s, 'rifle');
    assert.equal(p.weapon, 'rifle');
    assert.equal(p.money, 8425 - item.price - 100 - Sim.weapons.rifle.price);
    const purchased = JSON.stringify(s);
    step(s, 3600, held);
    assert.equal(JSON.stringify(s), purchased);
  }
});

test('生存关店只触发一次 3 秒倒计时，移动回血、换枪装填继续，买卖和开火均关闭', () => {
  const s = survival(), p = s.player;
  p.money = 10000;
  p.hp = 45;
  for (const a of s.actors) a.dead = true;
  step(s, 1 / 60);
  Sim.buy(s, 'rifle');
  const card = Growth.items(s).find(x => !x.disabled);
  const time = s.time, x = p.x, cash = p.money;
  assert.equal(Sim.closeShop(s), true);
  assert.equal(Sim.closeShop(s), false);
  assert.equal(s.phase, 'countdown');
  assert.equal(s.timer, 3);
  assert.equal(Sim.frozen(s), false);
  assert.equal(Sim.canBuy(s), false);
  assert.ok(Sim.items(s).every(item => item.disabled));
  assert.ok(Growth.items(s).every(item => item.disabled));
  for (const id of ['armor', 'ammo', 'sniper', 'refresh', card.id]) {
    assert.equal(Sim.buy(s, id), '当前无法购买');
  }
  assert.equal(p.money, cash);
  assert.equal(s.growth.refreshes, 0);
  p.ammo = 18;
  step(s, .25, { switchTo: 'knife', jump: true, forward: 1, fire: true });
  assert.equal(p.weapon, 'knife');
  assert.ok(p.jump > 0 && p.x > x);
  assert.equal(p.shot, 0);
  assert.equal(Sim.closeShop(s), false);
  approx(s.timer, 2.75);
  step(s, 2.75 - 1 / 60, { switchTo: 'rifle', reload: true, fire: true });
  assert.equal(p.weapon, 'rifle');
  assert.equal(p.ammo, 30);
  assert.equal(p.reserve, 108);
  assert.equal(p.reload, 0);
  assert.equal(s.wave, 1);
  assert.equal(s.phase, 'countdown');
  assert.equal(s.alive[1], 0);
  approx(s.timer, 1 / 60);
  step(s, 1 / 60, { fire: true });
  approx(s.time, time + 3);
  assert.equal(s.phase, 'fight');
  assert.equal(s.wave, 2);
  assert.equal(s.alive[1], 8);
  assert.equal(p.ammo, 30);
  assert.equal(p.hp, 72);
  assert.equal(Sim.closeShop(s), false);
  assert.equal(Sim.buy(s, 'armor'), '当前无法购买');
  step(s, 1 / 60, { fire: true });
  assert.equal(p.ammo, 29);
});

test('生存停留时间不计入脱战 5 秒，倒计时结束后保留剩余冷却', () => {
  const s = survival(), p = s.player;
  p.hp = 40;
  p.hurtAt = s.time;
  for (const a of s.actors) a.dead = true;
  step(s, 1 / 60);
  step(s, 600);
  assert.equal(p.hp, 40);
  waitShop(s);
  assert.equal(p.hp, 40);
  for (const a of s.actors) a.cd = 10;
  step(s, 1.9);
  assert.equal(p.hp, 40);
  step(s, .3);
  assert.ok(p.hp > 40);
  p.dead = true;
  step(s, 1 / 60);
  assert.equal(s.phase, 'end');
  assert.equal(Sim.closeShop(s), false);
});

test('透明光幕在两侧阻挡斜走和跳跃；开战时消失，生化购买期无光幕', () => {
  for (const map of ['isle', 'mill']) for (const side of ['attack', 'defend']) {
    const s = bomb(side, 20, map), p = s.player, sign = side === 'attack' ? 1 : -1;
    const stop = sign > 0 ? 8 - p.radius : s.map.w - 8 + p.radius;
    step(s, 2.1, { forward: 1 });
    approx(p.x, stop);
    step(s, .25, { forward: 1, right: .5, jump: true });
    approx(p.x, stop);
    assert.ok(p.jump > 0);
    assert.ok(s.units.every(a => a.team === s.attack ? a.x <= 8 - a.radius : a.x >= s.map.w - 8 + a.radius));
    waitShop(s);
    assert.equal(s.barriers, null);
    step(s, .18, { forward: 1 });
    assert.ok((p.x - stop) * sign > .3);
  }
  const s = bio();
  assert.equal(s.barriers, null);
  step(s, 3, { forward: 1 });
  assert.ok(s.player.x > 8);
  assert.equal(s.alive[1], 0);
});

test('生化每回合重置装备和预算，护甲抵一次感染，人类和感染分开计分', () => {
  const s = bio(), p = s.player;
  for (let i = 0; i < 3; i++) {
    assert.equal(s.round, i + 1);
    assert.equal(s.phase, 'buy');
    assert.equal(s.timer, 10);
    assert.equal(s.roundInfections, 0);
    assert.equal(p.money, 5200);
    assert.deepEqual(Array.from(p.owned), ['knife', 'pistol']);
    assert.equal(p.armor, 0);
    assert.equal(p.maxHp, 100);
    assert.equal(p.hp, 100);
    assert.ok(s.units.every(a => a.kind === 'human' && !a.dead));
    if (i === 0) {
      Sim.buy(s, 'armor');
      Sim.buy(s, 'mg');
      assert.equal(p.money, 2600);
    } else {
      Sim.buy(s, 'mg');
      Sim.buy(s, 'sniper');
      assert.equal(p.money, 300);
    }
    waitShop(s);
    assert.equal(s.units.filter(a => a.kind === 'mother').length, 2);
    if (i === 0) {
      const mother = s.actors.find(a => a.kind === 'mother');
      Object.assign(mother, { x: 4.1, y: 10.5, cd: 0 });
      step(s, 1 / 60);
      assert.equal(p.team, 0);
      assert.equal(p.armor, 0);
      assert.equal(p.hp, 100);
      assert.match(s.notice, /护甲/);
      mother.cd = 0;
      step(s, 1 / 60);
      assert.equal(p.team, 2);
      assert.equal(p.weapon, 'claw');
      const victim = s.actors.find(a => !a.team);
      for (const a of s.actors) a.cd = 100;
      step(s, .65);
      Object.assign(victim, { x: 4.5, y: 10.5, armor:0 });
      step(s, 1 / 60, { fire: true });
      assert.equal(s.roundInfections, 1);
    }
    const infectedWin = i === 0;
    if (infectedWin) {
      for (const a of s.units) a.team = 2;
      assert.equal(p.team,2);
    } else {
      for (const a of s.units) if (a.team === 2) a.dead = true;
    }
    step(s, 1 / 60);
    assert.equal(s.roundWon,(p.team===2)===infectedWin);
    assert.equal(p.infections, 1);
    if (i < 2) {
      assert.equal(s.phase, 'between');
      assert.equal(s.timer, 4);
      assert.equal(Sim.buy(s, 'armor'), '当前无法购买');
      step(s, 4);
    }
  }
  assert.equal(s.phase, 'between');
  assert.deepEqual(Array.from(s.score), [2, 1]);
});

test('生化自然推进至任一阵营先得十二分，开局与局间无法提前结束', () => {
  for (const id of [59, 168]) {
    const s = bio(id);
    let rounds = 0;
    while (s.phase !== 'end' && s.time < 23 * (10 + 180 + 4)) {
      if (s.phase === 'buy') {
        waitShop(s);
        rounds++;
        assert.equal(s.alive[1], 2);
      } else step(s, .25);
    }
    assert(rounds>=12&&rounds<=23);
    assert.equal(s.phase, 'end');
    assert.equal(s.score[0] + s.score[1], rounds);
    assert.equal(Math.max(...s.score),12);
    assert.equal(s.won, s.winningTeam===s.player.team);
  }
});

function range() {
  const s = survival(), a = s.actors[0], p = s.player;
  for (const b of s.actors) { b.dead = b !== a; b.cd = 100; }
  a.hp = a.maxHp = 1000;
  p.hurtAt = s.time;
  p.hp = 50;
  return { s, a, p, levels: s.growth.levels };
}
test('直击、暴击、溅射、吸血与击败奖励，遮挡和特效均不连锁', () => {
  const { s, a, p, levels } = range();
  Object.assign(levels, { damage: 10, crit: 10, leech: 10, blast: 10, poison: 1 });
  s.critSeed = 0;
  const b = s.actors[1], c = s.actors[2], blocked = s.actors[3];
  Object.assign(a, { x: 8.5, y: 10.5, hp: 30 });
  Object.assign(b, { x: 10.5, y: 10.5, dead: false, hp: 50 });
  Object.assign(c, { x: 12.5, y: 10.5, dead: false, hp: 50 });
  Object.assign(blocked, { x: 8.5, y: 12.5, dead: false, hp: 50 });
  const original = s.map.grid[11][8];
  s.map.grid[11][8] = 1;
  try {
    step(s, 1 / 60, { fire: true });
    assert.ok(a.dead && b.dead);
    assert.equal(c.hp, 50);
    assert.equal(blocked.hp, 50);
    assert.equal(s.effects.length, 1);
    assert.equal(s.effects[0].kind, 'blast');
    approx(s.effects[0].life, .32);
    approx(p.critFlash, .25);
    assert.equal(p.kills, 2);
    assert.equal(p.money, 340);
    assert.equal(p.hp, 51);
    approx(p.healed, .5);
    step(s, .33);
    assert.equal(s.effects.length, 0);
    assert.equal(p.critFlash, 0);
    assert.equal(p.kills, 2);
  } finally { s.map.grid[11][8] = original; }
});

test('燃烧、中毒和缓速仅刷新，按时到期，持续伤害不吸血且仅奖励一次', () => {
  const { s, a, p, levels } = range();
  Object.assign(levels, { burn: 1, poison: 1, slow: 10, leech: 10 });
  const start = a.x;
  step(s, 1 / 60, { fire: true });
  assert.equal(a.burn, 2);
  assert.equal(a.poison, 4);
  assert.equal(a.slow, 2);
  step(s, 1 - 1 / 60);
  approx(start - a.x, .56*.7);
  step(s, 1 / 60, { fire: true });
  assert.equal(a.hp, 1000 - 52 - 8);
  assert.equal(a.burn, 2);
  assert.equal(a.poison, 4);
  step(s, 2);
  assert.equal(a.burn, 0);
  assert.equal(a.slow, 0);
  approx(a.poison, 2);
  p.hurtAt = s.time;
  step(s, 2);
  assert.equal(a.poison, 0);
  assert.equal(a.hp, 1000 - 52 - 8 - 10 - 12);
  assert.equal(p.hp, 52);
  a.hp = 30;
  step(s, 1 / 60, { fire: true });
  step(s, 1);
  assert.ok(a.dead);
  assert.equal(p.money, 425);
  assert.equal(p.kills, 1);
  assert.equal(s.phase, 'buy');
  step(s, 4);
  assert.equal(p.money, 425);
});

test('再生、疾步、速射、快装在实际战斗生效，敌人属性取自当前波次', () => {
  const { s, p, levels } = range();
  Object.assign(levels, { regen: 10, speed: 10, haste: 10, reload: 10 });
  const start = p.x;
  step(s, .2, { fire: true, forward: 1 });
  approx(p.x - start, 3.05*.7 * 1.4 * .2);
  assert.equal(p.ammo, 10);
  step(s, .7, { reload: true });
  assert.equal(p.reload, 0);
  assert.equal(p.ammo, 12);
  step(s, .1);
  assert.equal(p.hp, 56);
  for (let i = 0; i < 4; i++) clearWave(s);
  for (const a of s.actors) {
    const spec = Growth.enemy(s.wave, a.kind);
    assert.equal(a.hp, spec.hp);
    assert.equal(a.damage, spec.damage);
  }
});

// 通过真实清波和关店生成新兵种，再隔离单个目标以测量命中和状态时间。
function duel(kind, wave = Sim.enemies[kind].wave) {
  const s = survival();
  while (s.wave < wave) clearWave(s);
  const a = s.actors.find(b => b.kind === kind);
  assert.ok(a, kind);
  for (const other of s.actors) {
    other.dead = other !== a;
    other.cd = 100;
  }
  Object.assign(a, { x: 6.5, y: 10.5, cd: 0 });
  s.seed = 0;
  return { s, a, p: s.player };
}

test('十二类兵种图鉴与前 20 波两图编队一致，首领和新兵不挤掉原有兵种', () => {
  const expected = {
    grunt: [1, 200], shield: [2, 300], runner: [2, 220], drone: [3, 230], medic: [3, 320],
    sniper: [4, 300], flamer: [4, 280], bomber: [4, 260], elite: [5, 480], boss: [5, 1100],
    toxic: [6, 280], frost: [7, 280]
  };
  assert.deepEqual(Object.keys(Sim.enemies), Object.keys(expected));
  for (const map of ['dock', 'town']) {
    const s = survival(map);
    for (let n = 1; n <= 20; n++) {
      if (n > 1) clearWave(s);
      assert.equal(s.actors.length, Math.round(7 * Growth.wavePercent(n) / 100));
      for (const [kind, [wave, reward]] of Object.entries(expected)) {
        const spec = Sim.enemies[kind];
        assert.equal(spec.wave, wave);
        assert.equal(spec.reward, reward);
        assert.ok(spec.name);
        const count = s.actors.filter(a => a.kind === kind).length;
        const present = kind === 'boss' ? n % 5 === 0 : n >= wave;
        assert.equal(count > 0, present, map + ' wave ' + n + ': ' + kind);
        if (['medic', 'flamer', 'elite', 'boss', 'toxic', 'frost'].includes(kind)) assert.ok(count <= 1);
      }
    }
  }
  for (const [kind, [, reward]] of Object.entries(expected)) {
    const { s, a, p } = duel(kind);
    a.hp = 1;
    const old = p.money;
    step(s, 1 / 60, { fire: true, tilt: Sim.aimAt(s,a,'body') - p.pitch });
    assert.ok(a.dead);
    const contract=kind==='boss' ? Math.round(350*.85) : 0;
    assert.equal(s.clearGold,255+contract);
    assert.equal(p.money, old + Math.round(reward * .85) + 255 + contract);
  }
});

test('精英兵的生命、碰撞半径和命中宽度均比同波普通兵大', () => {
  const { s, a } = duel('elite');
  const grunt = s.actors.find(b => b.kind === 'grunt');
  assert.ok(a.hp > grunt.hp && a.radius > grunt.radius);
  approx(a.radius, .235);
  a.y += .47;
  assert.equal(Sim.target(s), a);
  a.dead = true;
  Object.assign(grunt, { x: a.x, y: a.y, dead: false });
  assert.equal(Sim.target(s), null);
});

const debuffCases = [
  ['flamer', 'burn', .7, 2],
  ['toxic', 'poison', .8, 4],
  ['frost', 'slow', .9, 2.5]
];
test('燃烧、毒雾、冰霜兵蓄力被墙打断，重新蓄力且射失不会施加负面状态', () => {
  for (const [kind, key, windup] of debuffCases) {
    const { s, a, p } = duel(kind);
    step(s, 1 / 60);
    approx(a.charge, windup);
    step(s, windup / 2);
    approx(a.charge, windup / 2);
    const wall = s.map.grid[10][5];
    s.map.grid[10][5] = 1;
    try {
      step(s, 1 / 60);
      assert.equal(a.charge, 0);
      assert.equal(p.debuffs[key], 0);
    } finally { s.map.grid[10][5] = wall; }
    step(s, 1 / 60);
    approx(a.charge, windup);
    s.seed = 7;
    step(s, windup);
    assert.ok(a.shot > 0);
    assert.equal(p.hp, 100);
    assert.equal(p.debuffs[key], 0);
  }
});

test('负面效果命中才生效，重复命中只刷新，缓速影响真实移速，尾伤延迟回血', () => {
  for (const [kind, key, windup, duration] of debuffCases) {
    const { s, a, p } = duel(kind);
    step(s, 1 / 60);
    step(s, windup);
    assert.equal(p.hp, 100 - a.damage);
    approx(p.debuffs[key], duration);
    step(s, 1 - 1 / 60);
    a.cd = 0;
    a.charge = 1 / 60;
    s.seed = 0;
    step(s, 1 / 60);
    approx(p.debuffs[key], duration);
    assert.equal(p.hp, 100 - 2 * a.damage - (key === 'burn' ? 4 : key === 'poison' ? 2 : 0));
    const hp = p.hp, start = p.x;
    a.cd = 100;
    p.armor = 50;
    step(s, .5, { forward: 1 });
    approx(p.x - start, 3.05*.7 * .5 * (key === 'slow' ? .75 : 1));
    step(s, duration - .5);
    assert.equal(p.debuffs[key], 0);
    assert.equal(p.armor, 50);
    if (key === 'slow') {
      assert.equal(p.hp, hp);
      const x = p.x;
      step(s, .25, { forward: 1 });
      approx(p.x - x, 3.05*.7 * .25);
    } else {
      assert.equal(p.hp, hp - 8);
      approx(p.hurtAt, s.time);
      step(s, 4.9);
      assert.equal(p.hp, hp - 8);
      step(s, .3);
      assert.ok(p.hp > hp - 8);
    }
  }
});

test('燃烧中毒可同时生效，致命尾伤或最后一击清场后均无跨波残留', () => {
  for (const fire of [false, true]) {
    const { s, p, a } = duel('toxic');
    p.hurtAt = s.time;
    Object.assign(p.debuffs, { burn: 2, poison: 4, slow: 2.5 });
    a.cd = 100;
    step(s, 1);
    assert.equal(p.hp, 94);
    p.hp = a.hp = 1;
    p.dotRemainder = .99;
    step(s, 1 / 60, { fire });
    assert.equal(s.phase, fire ? 'buy' : 'end');
    assert.equal(p.dead, !fire);
    assert.deepEqual(Object.values(p.debuffs), [0, 0, 0]);
    assert.equal(p.dotRemainder, 0);
    if (fire) {
      step(s, 500);
      waitShop(s);
      assert.equal(p.hp, 1);
      assert.equal(s.wave, 7);
    }
  }
});

test('医疗兵优先治疗最危急的可见队友，有冷却和治疗上限，特效按时清除', () => {
  const { s, a: medic, p } = duel('medic', 5);
  const boss = s.actors.find(a => a.kind === 'boss');
  const grunt = s.actors.find(a => a.kind === 'grunt');
  Object.assign(boss, { x: 8.5, y: 10.5, dead: false, hp: 1 });
  Object.assign(grunt, { x: 7.5, y: 10.5, dead: false, hp: 25 });
  medic.hp = 2;
  step(s, 1 / 60);
  assert.equal(boss.hp, 37);
  assert.equal(grunt.hp, 25);
  assert.equal(medic.hp, 2);
  assert.equal(medic.healTarget, boss.id);
  assert.equal(medic.healFx, .6);
  assert.equal(boss.healFx, .6);
  assert.equal(medic.shot, 0);
  assert.equal(p.hp, 100);
  step(s, .6);
  assert.equal(medic.healFx, 0);
  assert.equal(boss.healFx, 0);
  assert.equal(medic.healTarget, null);
  step(s, 2.5);
  assert.equal(boss.hp, 37);
  boss.hp = boss.maxHp;
  grunt.hp = grunt.maxHp - 1;
  step(s, .15);
  assert.equal(grunt.hp, grunt.maxHp);
  assert.equal(medic.healTarget, grunt.id);
});

test('医疗兵不自疗、不复活、不隔墙或超距治疗，无合格目标时改为弱攻击', () => {
  const { s, a: medic, p } = duel('medic');
  const [hidden, distant, dead] = s.actors.filter(b => b !== medic);
  medic.hp = 4;
  Object.assign(hidden, { x: 8.5, y: 10.5, dead: false, hp: 1 });
  Object.assign(distant, { x: 6.5, y: 16.5, dead: false, hp: 1 });
  Object.assign(dead, { x: 5.5, y: 10.5, dead: true, hp: 0 });
  const wall = s.map.grid[10][7];
  s.map.grid[10][7] = 1;
  try {
    step(s, 1 / 60);
    assert.equal(medic.healTarget, null);
    assert.equal(medic.hp, 4);
    assert.equal(hidden.hp + distant.hp, 2);
    assert.ok(dead.dead && dead.hp === 0);
    assert.ok(medic.shot > 0);
    assert.equal(p.hp, 100 - medic.damage);
  } finally { s.map.grid[10][7] = wall; }
});
