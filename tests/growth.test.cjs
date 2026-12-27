// 运行实际出包脚本，固定种子覆盖价格、抽取、等级上限与购买边界。
'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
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
const { Growth: G, Sim } = window;
require('./fixture20.cjs').fullRoster(Sim);
const ids = ['speed','crit','regen','health','damage','blast','burn','slow','poison','haste','leech','chain','thorns','magnet','capacity','reload','engineering'];
const inventory = s => G.items(s).map(o => o.id);
function store(seed = 109) {
  const s = Sim.create('survival', 'dock', 5, 'attack', seed);
  for (const a of s.actors) a.dead = true;
  Sim.step(s, {}, 1 / 60);
  assert.equal(s.phase, 'buy');
  s.player.money = 1300;
  return s;
}

test('首波不开商店，清场后六项互异，开战、倒计时、非生存及重复购买均不扣款', () => {
  const s = Sim.create('survival', 'dock', 5, 'attack', 109);
  assert.equal(s.phase, 'fight');
  assert.deepEqual(G.items(s), []);
  assert.ok(Sim.items(s).every(o => o.disabled));
  const t = store(), p = t.player;
  assert.equal(t.timer, 0);
  assert.equal(new Set(window.Market.items(t).map(o=>o.id)).size,6);
  const offers = G.items(t), choice = offers[0];
  assert.equal(offers.length, 2);
  assert.equal(new Set(inventory(t)).size, 2);
  assert.ok(offers.every(o => o.icon === o.id && o.level === 0 && !o.disabled && !o.sold));
  const missing = ids.find(id => !inventory(t).includes(id));
  for (const id of [missing, 'constructor', 'kit', 'notAnItem']) Sim.buy(t, id);
  assert.equal(p.money, 1300);
  Sim.buy(t, choice.id);
  assert.equal(p.money, 1300 - choice.price);
  assert.equal(G.levels(t)[choice.id], 1);
  assert.ok(G.items(t)[0].sold && G.items(t)[0].disabled);
  Sim.buy(t, choice.id);
  const balance = p.money;
  for (const invalid of [{ phase: 'countdown', timer: 3 }, { phase: 'fight' }, { phase: 'end' },
    { mode: 'bomb' }, { mode: 'bio' }, { player: Object.assign({}, p, { dead: true }) }]) {
    const session = Object.assign({}, t, invalid);
    G.buy(session, offers[1].id);
    G.buy(session, 'refresh');
    assert.equal(session.player.money, balance);
    assert.deepEqual(inventory(session), offers.map(o => o.id));
  }
  assert.equal(balance, 1300 - choice.price);
  assert.equal(p.money, balance);
  assert.equal(Sim.closeShop(t), true);
  assert.equal(t.phase, 'countdown');
  assert.equal(t.timer, 3);
  Sim.step(t, {}, 3);
  assert.equal(t.phase, 'fight');
  assert.equal(t.wave, 2);
  assert.ok(G.items(t).every(o => o.disabled));
});

test('店内停留不推进计时、装填和回血，手动关店才开始唯一一次 3 秒倒计时', () => {
  const s = store(), p = s.player;
  p.hurtAt = s.time - 6;
  p.hp = 20;
  p.ammo = 1;
  const snapshot = () => JSON.stringify([s.phase, s.timer, s.time, s.seed, s.wave, p, s.growth]);
  const frozen = snapshot();
  Sim.step(s, { reload: true, fire: true, forward: 1, jump: true }, 120);
  assert.equal(snapshot(), frozen);
  Sim.buy(s, 'refresh');
  assert.equal(p.money, 1200);
  Sim.buy(s, 'rifle');
  assert.equal(p.money, 0);
  assert.ok(p.owned.includes('rifle'));
  assert.equal(Sim.closeShop(s), true);
  assert.ok(G.items(s).every(o => o.disabled));
  Sim.step(s, {}, 2);
  assert.equal(Sim.closeShop(s), false);
  assert.ok(Math.abs(s.timer - 1) < 1e-8);
  assert.equal(s.wave, 1);
  assert.equal(s.phase, 'countdown');
  Sim.step(s, {}, 1);
  assert.equal(s.phase, 'fight');
  assert.equal(s.wave, 2);
  assert.equal(p.hp, 20 + 3 * 9);
});

test('清场刚受伤时，即使在商店逗留也不满足脱战回血的 5 秒条件', () => {
  const short = store(), long = store();
  for (const s of [short, long]) {
    s.player.hp = 20;
    s.player.hurtAt = s.time;
    if (s === long) Sim.step(s, {}, 3600);
    assert.equal(Sim.closeShop(s), true);
    Sim.step(s, {}, 3);
    assert.equal(s.player.hp, 20);
    assert.equal(s.phase, 'fight');
  }
  assert.equal(long.time, short.time);
  assert.equal(long.seed, short.seed);
  assert.deepEqual(long.actors, short.actors);
});

test('同种子可复现，刷新不改变战斗随机序列或次波货架，余额不足不刷新', () => {
  const a = store(), b = store();
  const seed = a.seed;
  assert.deepEqual(inventory(a), inventory(b));
  Sim.buy(a, 'refresh');
  assert.equal(a.player.money, 1200);
  assert.equal(G.refreshCost(a), 200);
  assert.notDeepEqual(inventory(a).sort(), inventory(b).sort());
  assert.equal(a.seed, seed);
  const second = inventory(a);
  a.player.money = 199;
  Sim.buy(a, 'refresh');
  G.roll(a);
  assert.deepEqual(inventory(a), second);
  assert.equal(a.player.money, 199);
  for (const t of [a,b]) {
    assert.equal(Sim.closeShop(t), true);
    Sim.step(t, {}, 3);
    for (const actor of t.actors) actor.dead = true;
    Sim.step(t, {}, 1 / 60);
    assert.equal(G.refreshCost(t), 100);
  }
  assert.deepEqual(inventory(a), inventory(b));
  assert.equal(a.seed, b.seed);
});

test('连续 4096 个局种子中每项入选约 12.5%，无单组重复', () => {
  const counts = Object.fromEntries(ids.map(id => [id, 0]));
  for (let seed = 0; seed < 4096; seed++) {
    const s = { seed, wave: 1, player: { money: 1300 } };
    G.init(s); G.roll(s);
    const picks = inventory(s);
    assert.equal(new Set(picks).size, 2);
    for (const id of picks) counts[id]++;
  }
  for (const id of ids) assert.ok(Math.abs(counts[id] / 4096 - 2 / ids.length) < .04, id + ' ' + counts[id]);
});

test('首级、续购、下一波价格来自同一结算规则，差一个金币也不能成交', () => {
  const s = store(9), p = s.player;
  for (const [id, base, increment] of [['health',360,200], ['damage',600,110]]) {
    const locate = () => G.items(s).find(o => o.id === id && !o.sold);
    const findCard = () => {
      p.money = 1000000;
      for (let i = 0; !locate() && i < 50; i++) Sim.buy(s, 'refresh');
      return locate();
    };
    const first = findCard();
    assert.equal(first.price, base);
    p.money = base - 1;
    Sim.buy(s, id);
    assert.equal(p.money, base - 1);
    assert.equal(G.levels(s)[id], 0);
    p.money = base;
    Sim.buy(s, id);
    assert.equal(p.money, 0);
    assert.equal(findCard().price, base + increment);
  }
  for (const wave of [2, 19, 20, 100]) {
    s.wave = wave;
    window.Market.open(s);
    p.money = 1000000;
    const find = () => G.items(s).find(o => o.id === 'damage');
    for (let i = 0; !find() && i < 50; i++) Sim.buy(s, 'refresh');
    assert.equal(find().price, 710 + (wave === 2 ? 35 : 630));
  }
});

test('实际购买全部170级，核对累计倍率、即时生命、满级移出抽池及补位消耗品', () => {
  const s = store(700), p = s.player;
  p.money = 10000000;
  p.hp = 40;
  assert.deepEqual(G.stats(s), { speed: 1, crit: 0, regen: 0, health: 100, damage: 1, blast: 0,
    burn: 0, slow: 0, poison: 0, haste: 1, chain: 0, thorns: 0, magnet: 0, leech: 0, reload: 1, engineering: 0 });
  let total = 0;
  for (let round = 0; round < 100 && total < 170; round++) {
    const cards = G.items(s);
    assert.equal(new Set(inventory(s)).size, 2);
    for (const card of cards.filter(o => ids.includes(o.id))) {
      assert.ok(card.level < 10 && !card.disabled && card.name.length <= 4);
      const before = p.money;
      Sim.buy(s, card.id);
      assert.equal(before - p.money, card.price);
      assert.equal(G.levels(s)[card.id], card.level + 1);
      total++;
    }
    Sim.buy(s, 'refresh');
  }
  assert.equal(total, 170);
  assert.equal(Sim.capacity(p),27);
  assert.equal(p.hp, 190);
  assert.deepEqual(G.stats(s), { speed: 1.4, crit: .4, regen: 6, health: 250, damage: 2, blast: .6,
    burn: 50, slow: .5, poison: 30, haste: 1.5, chain: .8, thorns: 2.5, magnet: 4, leech: .05, reload: 1.8, engineering: 10 });
  const details = G.details(s);
  assert.equal(details.length, ids.length);
  assert.ok(details.every(o => o.level === 10 && o.desc && o.name));
  assert.ok(G.items(s).every(o => !ids.includes(o.id)));
  assert.equal(new Set(inventory(s)).size, 2);
  p.reserve = 0;
  for (const id of ['patch','kit','plate','vest','rounds','supply']) require('./market-fixture.cjs')(s,id);
  assert.equal(p.hp, p.maxHp);
  assert.equal(p.armor, 50);
  assert.equal(p.reserve, Sim.capacity(p)*5);
  assert.ok(G.items(s).find(o=>o.id==='supply').sold);
  assert.ok(G.items(s).find(o=>o.id==='supply').disabled);
  assert.ok(Object.values(G.levels(store())).every(n => n === 0));
});

test('十二类敌人首波基数、第五波首领和百波增长曲线符合约定', () => {
  const base = { grunt: [50,8], drone: [36,6], shield: [72,8], sniper: [56,23], boss: [1950,16],
    runner: [42,14], bomber: [62,52], medic: [58,5], flamer: [54,5], elite: [125,12], toxic: [50,5], frost: [52,6] };
  for (const [kind, [hp,damage]] of Object.entries(base)) {
    let prev = G.enemy(1, kind);
    assert.deepEqual(prev, { hp:hp*3, damage });
    for (let i = 2; i <= 100; i++) {
      const next = G.enemy(i, kind);
      assert.ok(next.hp > prev.hp && next.damage >= prev.damage);
      assert.ok(Number.isSafeInteger(next.hp) && Number.isSafeInteger(next.damage));
      prev = next;
    }
    assert.ok(G.enemy(5, kind).damage > damage);
  }
  assert.deepEqual(G.enemy(5, 'boss'), { hp: 8190, damage: 22 });
});

test('特殊兵首次出场按实际波数成长，精英与首领分开结算', () => {
  for (const [kind,wave,hp,damage,reward] of [
    ['medic',3,209,6,320], ['flamer',4,211,7,280], ['elite',5,525,17,480],
    ['toxic',6,225,8,280], ['frost',7,250,10,280]
  ]) {
    assert.equal(Sim.enemies[kind].wave, wave);
    assert.equal(Sim.enemies[kind].reward, reward);
    assert.deepEqual(G.enemy(wave, kind), { hp, damage });
  }
  assert.equal(Sim.enemies.boss.wave, 5);
  assert.equal(Sim.enemies.boss.reward, 1100);
});
