// 只加载正式悬赏模块。模拟器边界只需提供原有四档金币换算，测试按战斗顺序投递事件。
'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const rates = { easy: 100, normal: 85, hard: 70, impossible: 50 };
global.window = { Sim: { gold: (key, amount) => Math.round(rates[key] * amount / 100) } };
require('../game/bounty.js');
const { Bounty: B } = window;
const ids = cards => cards.map(c => c.id);
const tasks = s => ids(B.view(s).contracts);
const choices = s => ids(B.view(s).offers);
const randoms = s => [s.seed, s.shotSeed, s.critSeed, s.dropSeed, s.growth.seed];
function game(seed = 5, difficulty = 'normal', mode = 'survival') {
  const s = { mode, difficulty, seed, shotSeed: 919, critSeed: 505, dropSeed: 616, growth: { seed: 828 },
    phase: 'fight', wave: 1, actors: [], clearGold: 0, freeze: 0,
    player: { hp: 100, maxHp: 100, healed: 0, money: 0, armor: 0, x: 3, y: 3, dead: false } };
  B.init(s);
  return s;
}
function clear(s) {
  for (const enemy of s.actors) enemy.dead = true;
  s.phase = 'buy';
  s.clearGold = window.Sim.gold(s.difficulty, 300);
  s.player.money += s.clearGold;
  B.open(s);
}
function shop(seed, difficulty) {
  const s = game(seed, difficulty);
  s.wave = 4;
  clear(s);
  return s;
}
function fight(s, id) {
  if (id && id !== 'base') assert.ok(B.select(s, id));
  s.phase = 'fight';
  s.wave++;
  s.actors = [{ kind: 'boss', id: 10 * s.wave, x: 7, y: 3, hp: 905, dead: false },
    { kind: 'grunt', id: 10 * s.wave + 1, hp: 100, dead: false }];
  B.begin(s);
}
function kill(s, credited = true) {
  const boss = s.actors[0];
  boss.dead = true;
  boss.hp = 0;
  B.down(s, boss, credited);
}
function win(s) {
  fight(s);
  kill(s);
  clear(s);
}

test('第 4、9 波各有一张默认单和两张不同挑战单，换单免费，倒数、战斗、阵亡和跨模式均不可交易', () => {
  const s = game();
  for (let wave = 1; wave <= 9; wave++) {
    s.phase = 'fight';
    s.wave = wave;
    B.begin(s);
    assert.equal(B.hud(s), '');
    clear(s);
    if (wave % 5 !== 4) {
      assert.deepEqual(tasks(s), []);
      assert.equal(B.select(s, 'base'), '');
      continue;
    }
    const v = B.view(s), cash = s.player.money;
    assert.equal(v.nextWave, wave + 1);
    assert.equal(v.selected, 'base');
    assert.equal(new Set(tasks(s)).size, 3);
    assert.deepEqual(v.contracts.map(c => c.selected), [true, false, false]);
    const [, a, b] = tasks(s);
    assert.ok(B.select(s, a));
    assert.equal(B.select(s, a), '');
    assert.ok(B.select(s, b));
    assert.ok(B.select(s, 'base'));
    for (const id of ['__proto__', 'constructor', 'toString', 'shell', null, [a],
      ...['last', 'duel', 'guard', 'rush'].filter(id => !tasks(s).includes(id))]) {
      assert.equal(B.select(s, id), '');
    }
    for (const state of [{ phase: 'countdown' }, { phase: 'end' }, { phase: 'fight' },
      { mode: 'bomb' }, { mode: 'bio' }, { player: { hp: 0 } }, { player: { hp: 1, dead: true } }]) {
      assert.equal(B.select(Object.assign({}, s, state), a), '');
    }
    assert.deepEqual(B.view(s), v);
    assert.equal(s.player.money, cash);
  }
  for (const mode of ['bomb', 'bio']) {
    const t = game(2, 'hard', mode);
    B.begin(t); B.tick(t, 1); B.hurt(t, 20); B.down(t, {}, true);
    t.phase = 'buy'; B.open(t);
    assert.equal(t.bounty, undefined);
    assert.equal(B.level(t, 'shell'), 0);
    assert.deepEqual(B.view(t).relics, []);
  }
});

test('按四档逐笔取整，击倒时尚未发奖，清场时只发一档，不会因重复通知二次领赏', () => {
  for (const [difficulty, base, bonus] of [['easy', 350, 750], ['normal', 298, 638],
    ['hard', 245, 525], ['impossible', 175, 375]]) {
    for (const [id, expected] of [['base', base], ['rush', bonus]]) {
      const s = shop(5, difficulty);
      assert.equal(B.view(s).contracts.find(c => c.id === id).gold, expected);
      const before = s.player.money;
      fight(s, id);
      assert.match(B.hud(s), id === 'base' ? /905/ : /20 秒/);
      const boss = s.actors[0];
      B.down(s, boss, true);
      B.down(s, Object.assign({}, boss, { dead: true }), true);
      assert.doesNotMatch(B.hud(s), /领赏/);
      kill(s);
      assert.match(B.hud(s), /清场领赏/);
      B.hurt(s, 100); B.tick(s, 120); B.down(s, boss, false);
      assert.equal(s.player.money, before);
      assert.equal(B.view(s).free, 0);
      s.phase = 'buy';
      B.open(s);
      assert.equal(s.player.money, before, '仍有杂兵，提前开店不能领奖');
      clear(s);
      assert.equal(s.clearGold, before + expected);
      assert.equal(s.player.money, before * 2 + expected);
      assert.deepEqual(B.view(s).result, { wave: 5, id, tier: id, reason: 'success', gold: expected, free: 1 });
      const once = JSON.stringify(s);
      B.open(s); B.open(s);
      assert.equal(JSON.stringify(s), once);
    }
  }
});

test('时停中照常计时，累计 1200 个 60 Hz 步正好达标，多一步失约，末击后清杂兵耗时不算', () => {
  for (const steps of [1200, 1201]) {
    const s = shop();
    fight(s, 'rush');
    s.phase = 'countdown'; B.tick(s, 20);
    s.phase = 'fight'; s.freeze = 5;
    for (const dt of [-5, NaN, Infinity, 0]) B.tick(s, dt);
    for (let i = 0; i < steps; i++) {
      if (i === 300) {
        assert.match(B.hud(s), /15 秒/);
        s.freeze = 0;
      }
      B.tick(s, 1 / 60);
    }
    if (steps > 1200) assert.match(B.hud(s), /超时/);
    kill(s);
    B.tick(s, 20);
    clear(s);
    const v = B.view(s);
    assert.equal(v.result.tier, steps === 1200 ? 'rush' : '');
    assert.equal(v.free, steps === 1200 ? 1 : 0);
    assert.equal(s.clearGold, 255 + (steps === 1200 ? 638 : 0));
  }
});

test('累计失血不被回血抵消，扣至 25 仍合格，致伤触发反伤时先记本次伤害', () => {
  for (const last of [5, 6]) {
    const s = shop();
    fight(s, 'guard');
    s.player.hp -= 20;
    B.hurt(s, 20);
    s.player.hp = 100;
    for (const amount of [0, -20, NaN, Infinity]) B.hurt(s, amount);
    assert.match(B.hud(s), /20\/25/);
    B.hurt(s, last);
    kill(s);
    B.hurt(s, 50);
    clear(s);
    assert.equal(B.view(s).result.gold, last === 5 ? 808 : 0);
    assert.equal(B.view(s).free, last === 5 ? 1 : 0);
  }
});

test('炮塔击败按玩家站位判定 4 格边界，压轴单以首领实际死亡顺序判定', () => {
  for (const id of ['duel', 'last']) for (const pass of [true, false]) {
    const s = shop(0);
    fight(s, id);
    if (id === 'duel') {
      s.player.x = pass ? 3 : 2.99;
      assert.match(B.hud(s), pass ? /4\/4 格/ : /4\.1\/4 格/);
    } else {
      s.actors[1].dead = pass;
      assert.match(B.hud(s), pass ? /杂兵 0/ : /杂兵 1/);
    }
    kill(s, true);
    s.player.x = pass ? 2 : 7;
    s.actors[1].dead = true;
    clear(s);
    const r = B.view(s).result;
    assert.equal(r.tier, pass ? id : '');
    assert.equal(r.gold, pass ? (id === 'duel' ? 723 : 765) : 0);
  }
});

test('清图直接击倒首领按常规发奖，锁定成功或失败后再清图不改判，误杀不给悬赏', () => {
  for (const [time, clearing, credited, reason, tier] of [
    [1, true, true, 'nuke', 'base'], [21, true, true, 'nuke', 'base'],
    [1, false, true, 'success', 'rush'], [21, false, true, 'failed', ''],
    [1, false, false, 'friendly', '']
  ]) {
    const s = shop();
    fight(s, 'rush'); B.tick(s, time);
    s.clearing = clearing;
    kill(s, credited);
    s.clearing = true; kill(s, true);
    s.clearing = false;
    clear(s);
    const v = B.view(s);
    assert.equal(v.result.tier, tier);
    assert.equal(v.result.reason, reason);
    assert.equal(v.free, tier ? 1 : 0);
    assert.equal(s.clearGold, 255 + (tier === 'rush' ? 638 : tier ? 298 : 0));
  }
});

test('先倒下、同帧反伤同归于尽、首领倒下后再阵亡，均不能兑现悬赏', () => {
  for (const order of ['before', 'same', 'after']) {
    const s = shop(), before = s.player.money;
    fight(s);
    if (order === 'after') kill(s);
    s.player.hp = 0;
    s.player.dead = order !== 'same';
    if (order !== 'after') kill(s);
    s.actors[1].dead = true;
    s.phase = 'buy'; B.open(s);
    s.phase = 'end'; B.open(s);
    assert.equal(s.player.money, before);
    assert.equal(B.view(s).free, 0);
    assert.equal(B.hud(s), '');
  }
});

test('遗物未领不重抽，积攒后逐次领取，已满三级退出卡池，选择有上限且不扣钱', () => {
  const s = shop();
  win(s);
  const first = choices(s);
  assert.equal(new Set(first).size, 3);
  for (let wave = 9; wave <= 99; wave += 5) {
    s.wave = wave; clear(s);
    assert.equal(B.view(s).result, null);
    win(s);
    assert.deepEqual(choices(s), first);
    assert.equal(B.view(s).result.free, s.wave <= 90 ? 1 : 0);
  }
  assert.equal(B.view(s).free, 18);
  const cash = s.player.money;
  const missing = B.view(s).relics.find(c => !first.includes(c.id)).id;
  for (const id of [missing, 'constructor', '__proto__', 'toString']) {
    assert.equal(B.select(s, id), '');
    assert.equal(B.level(s, id), 0);
  }
  for (const phase of ['fight', 'countdown', 'end']) {
    assert.equal(B.select(Object.assign({}, s, { phase }), first[0]), '');
  }
  for (let n = 18; n > 0; n--) {
    const v = B.view(s), valid = v.relics.filter(item => item.level < 3);
    assert.equal(v.free, n);
    assert.equal(v.offers.length, Math.min(3, valid.length));
    assert.equal(new Set(choices(s)).size, v.offers.length);
    assert.ok(v.offers.every(c => c.level < c.cap && c.cap === 3));
    const c = v.offers[0];
    assert.ok(B.select(s, c.id));
    assert.equal(B.level(s, c.id), c.level + 1);
    if (c.level === 2) assert.equal(B.select(s, c.id), '');
  }
  assert.equal(s.player.money, cash);
  assert.deepEqual(choices(s), []);
  assert.ok(B.view(s).relics.every(c => c.level === 3));
  s.wave = 104; clear(s); win(s);
  assert.equal(B.view(s).free, 0);
  assert.equal(B.view(s).result.gold, 298);
  const fresh = game();
  assert.ok(B.view(fresh).relics.every(c => c.level === 0));
});

test('开波补甲与回血按层数且每波仅一次，满血清掉小数余量，不会复活玩家', () => {
  const s = shop(), p = s.player;
  win(s);
  s.bounty.levels = { shell: 2, soup: 2 };
  Object.assign(p, { armor: 2, hp: 10, maxHp: 115, healed: .75 });
  s.wave++; s.phase = 'countdown'; B.begin(s);
  assert.deepEqual([p.armor, p.hp], [2, 10]);
  s.phase = 'fight'; B.begin(s); B.begin(s);
  assert.deepEqual([p.armor, p.hp, p.healed], [26, 46, .75]);
  s.wave++; p.hp = 100; B.begin(s);
  assert.deepEqual([p.armor, p.hp, p.healed], [50, 115, 0]);
  s.wave++; p.dead = true; p.hp = p.armor = 0; B.begin(s);
  assert.deepEqual([p.armor, p.hp], [0, 0]);
});

test('只读视图与独立抽取不消耗战斗随机数，4096 个相邻种子覆盖全部挑战组合及六件遗物', () => {
  const pairs = new Set(), counts = {};
  for (let seed = 0; seed < 4096; seed++) {
    const s = shop(seed), original = randoms(s);
    const pair = tasks(s).slice(1).sort();
    assert.notEqual(pair[0], pair[1]);
    pairs.add(pair.join('+'));
    win(s);
    for (const id of pair.concat(choices(s))) counts[id] = (counts[id] || 0) + 1;
    assert.deepEqual(randoms(s), original);
  }
  assert.equal(pairs.size, 6);
  assert.equal(Object.keys(counts).length, 10);
  for (const count of Object.values(counts)) assert.ok(Math.abs(count / 4096 - .5) < .04);
  const s = shop(), t = shop();
  B.view(s).contracts[0].gold = 0;
  assert.deepEqual(B.view(s), B.view(t));
  win(s); win(t);
  const snapshot = JSON.stringify(s);
  B.view(s).result.gold = 0;
  B.view(s).offers[0].id = 'invalid';
  B.view(s).relics[0].level = 9;
  B.hud(s); B.open(s);
  assert.equal(JSON.stringify(s), snapshot);
  B.select(s, choices(s)[0]);
  for (const u of [s, t]) { u.wave = 9; clear(u); }
  assert.deepEqual(tasks(s), tasks(t));
});
