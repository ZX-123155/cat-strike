// 工程模拟的独立验收。保留真实地图，战斗回调只记录实际命中、减速和打断。
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const acorn = require('acorn');
global.window = {};
require('../game/maps.js');
require('../game/engineer.js');
const { Engineer: E, Maps } = window;
const ids = ['medicKit', 'flameKit', 'gunKit', 'gasKit', 'orbiter', 'mine', 'pulse', 'battery', 'aegis', 'serum', 'repair', 'harpoon'];
const frame = 1 / 60;

function field() {
  const grid = Array.from({ length: 18 }, (_, y) =>
    Array.from({ length: 24 }, (_, x) => Number(!y || !x || y === 17 || x === 23)));
  return { w: 24, h: 18, grid };
}
function shop() {
  const s = { mode: 'survival', phase: 'buy', actors: [], effects: [], map: field(),
    player: { x: 6.5, y: 8.5, a: 0, team: 0, radius: .18, money: 1000000,
      dead: false, hp: 100, maxHp: 100, armor: 0, lastShot: { hits: 7 } },
    seed: 5, shotSeed: 6, dropSeed: 7, critSeed: 8, growth: { rng: 9 } };
  E.init(s);
  return s;
}
function buy(s, id, n = 1) {
  let message;
  for (let i = 0; i < n; i++) {
    const before = s.player.money, item = E.items(s).find(row => row.id === id);
    assert(!item.disabled, id);
    message = E.buy(s, id);
    assert.equal(s.player.money, before - item.price);
  }
  return message;
}
test('工程脚本使用经典 ES2017，非生存模式不建状态，不出售任何商品', () => {
  acorn.parse(fs.readFileSync(require.resolve('../game/engineer.js'), 'utf8'), { ecmaVersion: 2017 });
  for (const mode of ['bio', 'bomb']) {
    const s = { mode, phase: 'buy', player: { money: 1000 } };
    E.init(s);
    assert.deepEqual(E.items(s), []);
    E.buy(s, 'medicKit');
    assert.deepEqual(s, { mode, phase: 'buy', player: { money: 1000 } });
  }
});
test('存活且在生存商店才能购买，商品快照不可改写蓝图，查询不推进随机流', () => {
  const s = shop(), before = structuredClone(s);
  const offers = E.items(s);
  assert.deepEqual(offers.map(row => row.id), ids);
  assert.deepEqual(offers.map(row => row.price), [480, 520, 560, 500, 680, 450, 520, 480, 660, 470, 420, 640]);
  assert(offers.every(row => row.icon === row.id && row.name && row.desc && !row.disabled));
  offers[0].counts[0] = 8;
  for (const id of ['__proto__', 'constructor', 'kit', {}, null, NaN]) E.buy(s, id);
  assert.deepEqual(s, before);
  for (const changes of [{ phase: 'fight' }, { phase: 'countdown' }, { phase: 'end' },
    { mode: 'bio' }, { mode: 'bomb' }, { player: { money: 479 } }, { player: { dead: true, money: 5000 } }]) {
    const denied = Object.assign(shop(), changes), snapshot = structuredClone(denied);
    assert.equal(E.items(denied).find(row => row.id === 'medicKit')?.disabled ?? true, true);
    E.buy(denied, 'medicKit');
    assert.deepEqual(denied, snapshot);
  }
  s.player.money = 480;
  buy(s, 'medicKit');
  assert.equal(s.player.money, 0);
});
test('三把同类扳手连锁进位，三阶可并存，异类互不影响，新局清零', () => {
  const s = shop();
  buy(s, 'gunKit', 2);
  buy(s, 'flameKit', 2);
  assert.match(buy(s, 'flameKit'), /合成火焰塔/);
  assert.deepEqual(s.eng.blueprints.flame, [0, 1, 0]);
  buy(s, 'flameKit', 5);
  assert.deepEqual(s.eng.blueprints.flame, [2, 2, 0]);
  assert.match(buy(s, 'flameKit'), /合成火神塔/);
  assert.deepEqual(s.eng.blueprints.flame, [0, 0, 1]);
  buy(s, 'flameKit', 18);
  assert.deepEqual(s.eng.blueprints.flame, [0, 0, 3]);
  assert.equal(E.items(s)[1].summary, '火神塔×3');
  assert.deepEqual(s.eng.blueprints.gun, [2, 0, 0]);
  for (const id of ids.slice(0, 4)) {
    for (let n = 0; n < 50; n++) {
      buy(s, id);
      const { counts, level } = E.items(s).find(row => row.id === id);
      assert.deepEqual(counts, [level % 3, Math.floor(level / 3) % 3, Math.floor(level / 9)]);
    }
  }
  E.init(s);
  assert.deepEqual(s.eng, shop().eng);
});
test('每级加价120，八种特殊道具满10级后禁止继续扣款', () => {
  for (const id of ids.slice(4)) {
    const s = shop(), offer = () => E.items(s).find(row => row.id === id);
    const base = offer().price;
    for (let n = 0; n < 10; n++) {
      assert.equal(offer().price, base + 120 * n);
      buy(s, id);
    }
    assert.equal(offer().level, 10);
    assert.equal(offer().disabled, true);
    const snapshot = structuredClone(s);
    E.buy(s, id);
    assert.deepEqual(s, snapshot);
  }
});

const api = {
  dist: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  visible(map, a, b) {
    // 测试替身按每格 64 点采样，独立检查穿墙。接入测试另走 Sim 自有可见性判定。
    const count = Math.max(1, Math.ceil(this.dist(a, b) * 64));
    for (let i = 0; i <= count; i++) {
      const x = Math.floor(a.x + i / count * (b.x - a.x));
      const y = Math.floor(a.y + i / count * (b.y - a.y));
      if (map.grid[y]?.[x] !== 0) return false;
    }
    return true;
  },
  hit(_s, a, amount) {
    assert(!a.dead);
    a.hits = (a.hits || 0) + 1;
    a.hp = Math.max(0, a.hp - amount);
    if (!a.hp) a.dead = true;
  },
  heal(p, amount) { p.hp = Math.min(p.hp + amount, p.maxHp); },
  slow(a, strength, seconds) { a.chill = { strength, left: seconds }; },
  interrupt(a, seconds) { a.jam = seconds; a.charge = 0; },
  boom(s, pos, radius) { s.blast = { radius, x: pos.x, y: pos.y }; },
  sound(id) { assert.equal(id, 'detonation'); }
};
function enemy(s, x, y, changes = {}) {
  const a = { x, y, a: 0, team: 1, hp: 10000, radius: .18, dead: false, kind: 'grunt', ...changes };
  s.actors.push(a);
  return a;
}
function start(s, support = api) {
  s.phase = 'fight';
  E.begin(s, support);
  return s.eng;
}
function advance(s, seconds = frame, support = api) { E.tick(s, seconds, support); }
function ready(id, level = 1) {
  const s = shop();
  buy(s, id, level);
  start(s);
  return s;
}
const randomState = s => [s.seed, s.shotSeed, s.critSeed, s.dropSeed, s.growth.rng];
test('高阶优先，同阶保留首次购买顺序。开波放首座，之后每5秒一座，满编损毁后再等5秒', () => {
  const s = shop();
  buy(s, 'gunKit'); buy(s, 'medicKit'); buy(s, 'flameKit', 3);
  const e = start(s);
  const report = () => e.towers.map(t => t.name);
  assert.deepEqual(report(), ['火焰塔']);
  assert.equal(e.buildCd, 5);
  E.begin(s, api);
  advance(s, 5 - frame);
  assert.deepEqual(report(), ['火焰塔']);
  advance(s);
  assert.deepEqual(report(), ['火焰塔', '轻机枪塔']);
  advance(s, 5);
  assert.deepEqual(report(), ['火焰塔', '轻机枪塔', '急救塔']);
  assert.equal(e.buildCd, 0);
  advance(s, 2);
  const bomber = enemy(s, 6.5, 8.5, { damage: 500, dead: true });
  E.blast(s, bomber, 3.25, api);
  assert.equal(e.towers.length, 0);
  assert.equal(e.queue.length, 3);
  advance(s, 5 - frame);
  assert.equal(e.towers.length, 0);
  advance(s);
  assert.equal(e.towers.length, 1);
  advance(s, 10);
  assert.deepEqual(report().sort(), ['火焰塔', '轻机枪塔', '急救塔'].sort());
  assert(e.towers.every(t => t.hp === t.maxHp));
});
test('六张生存地图每个空格均可放下最大底座的首塔，底座四角不入墙', t => {
  const s = shop();
  buy(s, 'medicKit', 9);
  let count = 0;
  for (const id of ['dock', 'town', 'pine', 'market', 'reef', 'park']) {
    const m = s.map = Maps[id];
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      if (m.grid[y][x]) continue;
      count++;
      Object.assign(s.player, { x: x + .5, y: y + .5, a: count * 1.157 });
      const e = start(s);
      assert.equal(e.towers.length, 1, id + ' (' + x + ',' + y + ')');
      const tower = e.towers[0];
      assert(api.visible(m, s.player, tower));
      assert.equal(tower.tier, 3);
      for (const dx of [-tower.radius, tower.radius]) for (const dy of [-tower.radius, tower.radius])
        assert.equal(m.grid[Math.floor(tower.y + dy)][Math.floor(tower.x + dx)], 0);
      E.end(s);
    }
  }
  t.diagnostic('六图检查 ' + count + ' 个空格');
});
test('没有落点保留蓝图，离开死角后补放，补造计时不挤掉队列中的其他蓝图', () => {
  const s = shop();
  buy(s, 'gunKit'); buy(s, 'medicKit');
  const grid = s.map.grid;
  for (const row of grid) row.fill(1);
  grid[8][6] = 0;
  const e = start(s);
  advance(s, .5);
  assert.equal(e.towers.length, 0);
  assert.equal(e.queue.length, 2);
  grid[8][7] = grid[8][8] = grid[8][9] = grid[8][10] = 0;
  advance(s, .25);
  assert.equal(e.towers[0].kind, 'gun');
  advance(s, 4);
  assert(E.block(s, enemy(s, 10.5, 8.5), 1000, api));
  advance(s, 1);
  assert.equal(e.towers[0].kind, 'medic');
  advance(s, 5);
  assert.equal(e.towers[1].kind, 'gun');
});
test('侧翼、塔后、隔墙、同队和已经死亡的攻击者不触发拦截，边缘擦中也只扣前塔', () => {
  const s = ready('gunKit', 2);
  advance(s, 5);
  const e = s.eng, [back, front] = e.towers, a = enemy(s, 12.5, 8.5);
  Object.assign(back, { x: 8.5, y: 8.5 });
  Object.assign(front, { x: 10.5, y: 8.5 + front.radius });
  for (const change of [{ y: 13 }, { x: 7 }, { x: 6.5 }, { x: 4 }, { dead: true }, { team: 0 }])
    assert(!E.block(s, { ...a, ...change }, 15, api));
  s.map.grid[8][11] = 1;
  assert(!E.block(s, a, 1, api));
  s.map.grid[8][11] = 0;
  s.aiTime=9;
  a.tracer={x:s.player.x,y:s.player.y,time:s.aiTime,hit:true};
  assert(E.block(s, a, 8, api));
  assert(Math.abs(a.tracer.x-10.5)<1e-6);
  assert.equal(a.tracer.y,8.5);
  assert.deepEqual([back.hp, front.hp, s.player.hp], [36, 28, 100]);
  assert(front.flash > 0);
  assert(E.block(s, a, 80, api));
  assert.equal(e.towers.length, 1);
  assert.equal(back.hp, 36);
  s.aiTime++;
  const prior={...a.tracer};
  assert(E.block(s, a, 40, api));
  assert.deepEqual(a.tracer,prior);
  assert(!E.block(s, a, 5, api));
  assert.equal(s.player.hp, 100);
});
test('自爆范围逐塔衰减，隔墙免伤，爆炸者已死仍可引爆', () => {
  const s = ready('medicKit', 5);
  advance(s, 10);
  const [near, rim, covered] = s.eng.towers;
  Object.assign(near, { x: 9, y: 8.5 });
  Object.assign(rim, { x: 11.75, y: 8.5 });
  Object.assign(covered, { x: 8.5, y: 10.5 });
  s.map.grid[9][8] = 1;
  const a = enemy(s, 8.5, 8.5, { dead: true, damage: 40 });
  E.blast(s, a, 3.25, api);
  assert.deepEqual([near.hp, rim.hp, covered.hp], [124 - 40, 36 - 12, 36]);
  assert.equal(s.player.hp, 100);
});

test('四类塔全部11档工程学与4档齿轮下，三合一单次效能、耐久均超过三座前阶塔之和', () => {
  let checked = 0;
  for (const id of ids.slice(0, 4)) for (let lv = 0; lv <= 10; lv++) for (let g = 0; g <= 3; g++) {
    const power = [], hp = [], range = [], factor = 1 + .12 * g;
    for (const n of [1, 3, 9]) {
      const s = shop();
      buy(s, id, n);
      s.growth = { levels: { engineering:lv } };
      const a = enemy(s, 9.5, 8.5);
      s.player.maxHp = 1000;
      const t = start(s).towers[0];
      advance(s, frame, { ...api, gear: () => factor });
      const base = { medic: [3, 10, 34], gun: [6, 20, 68], gas: [6, 20, 68], flame: [8, 27, 92] };
      const raw = base[t.kind][t.tier - 1] * (1 + .15 * lv) * factor;
      const actual = t.kind === 'medic' ? s.player.hp - 100 : 10000 - a.hp;
      assert(Math.abs(actual - (t.kind === 'medic' ? raw : Math.round(raw))) < 1e-7);
      assert.equal(t.hp, Math.round([36, 124, 430][t.tier - 1] * (1 + .1 * lv)));
      power.push(actual); hp.push(t.hp); range.push(t.range);
      checked++;
    }
    for (const stat of [power, hp]) assert(stat[1] > 3 * stat[0] && stat[2] > 3 * stat[1]);
    assert(range[2] > range[1] && range[1] > range[0]);
  }
  assert.equal(checked, 528);
});
test('医疗塔只治疗射程内可见的存活玩家，不能溢出或穿墙', () => {
  const s = ready('medicKit');
  s.player.hp = 96;
  advance(s);
  assert.equal(s.player.hp, 99);
  advance(s, 2 - frame);
  assert.equal(s.player.hp, 99);
  advance(s);
  assert.equal(s.player.hp, 100);
  s.player.x = 4.5;
  s.player.hp = 20;
  s.map.grid[8][5] = 1;
  advance(s, 2.1);
  assert.equal(s.player.hp, 20);
  s.map.grid[8][5] = 0;
  s.player.x = 1.5;
  advance(s, .2);
  assert.equal(s.player.hp, 20);
  s.player.dead = true;
  s.player.x = 6.5;
  advance(s, .3);
  assert.equal(s.player.hp, 20);
});
test('机枪、毒气、火焰和浮游炮优先攻击可见的最近猫铃，墙后、已死和越界的标记均无效', () => {
  for (const id of ['gunKit', 'gasKit', 'flameKit', 'orbiter']) {
    const s = ready(id);
    const source = s.eng.orbiter || s.eng.towers[0], x = source.x, y = source.y;
    const plain = enemy(s, x - 1, y);
    const side = id === 'orbiter' ? 1 : -1;
    const farther = enemy(s, x, y - side * 3, { bell: .4 });
    const marked = enemy(s, x + 2.3, y, { bell: .1 });
    const behind = enemy(s, x, y + side * 2, { bell: 3 });
    const dead = enemy(s, x, y + .5, { bell: 2, dead: true });
    const distant = enemy(s, x + 11, y, { bell: 2 });
    const friendly = enemy(s, x - .7, y, { bell: 2, team: 0 });
    s.map.grid[Math.floor(y) + side].fill(1, 4, 12);
    assert(api.visible(s.map, s.player, source));
    advance(s);
    assert.equal(marked.hits, 1, id);
    for (const a of [plain, farther, behind, dead, distant, friendly]) assert(!a.hits, id);
    marked.bell = farther.bell = 0;
    advance(s, .95);
    assert(plain.hits, id);
    for (const a of [behind, dead, distant, friendly]) assert(!a.hits, id);
  }
});
test('火焰按72度扇区与射程群伤，毒雾逐个判断雾心遮挡和减速', () => {
  const s = ready('flameKit');
  const t = s.eng.towers[0];
  const base = enemy(s, t.x + 1, t.y, { bell: 1 });
  const inside = enemy(s, t.x + 2, t.y + 1.4);
  const outside = enemy(s, t.x + 2, t.y + 1.5);
  const distant = enemy(s, t.x + 3.8, t.y);
  const covered = enemy(s, t.x + 3, t.y - 1.6);
  s.map.grid[7][9] = 1;
  advance(s);
  assert.deepEqual([base.hp, inside.hp, outside.hp, distant.hp, covered.hp], [9992, 9992, 10000, 10000, 10000]);
  for (const [n, amount, slow] of [[1, 6, .25], [3, 20, .3], [9, 68, .35]]) {
    const g = ready('gasKit', n);
    const center = enemy(g, 9.9, 8.7, { bell: 1 }), side = enemy(g, 9.5, 7.5);
    const blocked = enemy(g, 11.1, 8.5), away = enemy(g, 9, 6.7);
    g.map.grid[8][10] = 1;
    advance(g);
    for (const a of [center, side]) {
      assert.equal(a.hp, 10000 - amount);
      assert.deepEqual(a.chill, { strength: slow, left: 1.2 });
    }
    assert(!blocked.hits && !away.hits);
  }
});
test('浮游炮跟随且贴墙收臂，购买叠加射速和伤害，齿轮乘伤，时停仍工作', () => {
  for (const lv of [1, 4, 10]) {
    const s = ready('orbiter', lv), p = s.player, o = s.eng.orbiter;
    const a = enemy(s, 9.5, 8.5);
    s.freeze = 20;
    advance(s, 6.6, { ...api, gear: () => 1.36 });
    assert.equal(a.hits, 10 + lv - 1);
    assert.equal(a.hp, 10000 - a.hits * Math.round((8 + 2 * (lv - 1)) * 1.36));
    p.x = 1.19; p.y = 1.19;
    for (let i = 0; i < 240; i++) {
      advance(s);
      assert(api.visible(s.map, p, o));
      assert(api.dist(p, o) <= .781);
      assert(o.x >= 1.1 && o.y >= 1.1);
    }
    assert.equal(s.freeze, 20);
  }
});
test('地雷首放、布防延迟、6秒补雷、3枚上限，隔墙不能触发或误伤', () => {
  const s = ready('mine', 3), e = s.eng, m = e.mines[0];
  const a = enemy(s, m.x, m.y);
  const b = enemy(s, m.x + 2.2, m.y);
  const c = enemy(s, m.x, m.y - 2);
  s.map.grid[7][8] = 1;
  advance(s, .45 - frame);
  assert.equal(a.hp, 10000);
  advance(s, frame, { ...api, gear: () => 1.12 });
  assert.equal(e.mines.length, 0);
  assert.deepEqual([a.hp, b.hp, c.hp], [9866, 9866, 10000]);
  assert.deepEqual(s.blast, { radius: 2.3, x: m.x, y: m.y });
  s.actors.length = 0;
  advance(s, 6 - .45 - frame);
  assert.equal(e.mines.length, 0);
  advance(s);
  assert.equal(e.mines.length, 1);
  advance(s, 30);
  assert.equal(e.mines.length, 3);
  const covered = enemy(s, 10.15, 9.5);
  e.mines[0].x = 9.65; e.mines[0].y = 8.9;
  s.map.grid[9][9] = 1;
  assert(api.dist(e.mines[0], covered) < .95 && !api.visible(s.map, e.mines[0], covered));
  advance(s);
  assert.equal(covered.hp, 10000);
});
test('脉冲蓄足后等到有可见敌人再释放，打断不穿墙，护甲每8秒恢复且不超50', () => {
  const s = shop();
  buy(s, 'pulse', 4); buy(s, 'battery', 3);
  const e = start(s);
  const blocked = enemy(s, 9.5, 8.5, { charge: 1 });
  s.map.grid[8][7] = 1;
  advance(s, 8 - frame);
  assert.equal(s.player.armor, 0);
  advance(s);
  assert.equal(e.pulseCd, 0);
  assert.equal(s.player.armor, 9);
  const a = enemy(s, 4.5, 8.5, { charge: 1 }), b = enemy(s, 6.5, 4.5);
  const away = enemy(s, 6.5, 14.5);
  advance(s, frame, { ...api, gear: () => 1.24 });
  assert.equal(e.pulseCd, 8);
  assert.equal(a.charge, 0);
  assert(Math.abs(a.jam - .7) < 1e-7);
  assert.equal(blocked.charge, 1);
  assert.deepEqual([a.hp, b.hp, blocked.hp, away.hp], [9944, 9944, 10000, 10000]);
  s.player.armor = 48;
  advance(s, 8 - frame);
  assert.equal(s.player.armor, 50);
  assert.equal(a.hits, 1);
  advance(s);
  assert.equal(a.hits, 2);
});
test('商店和倒计时不推进工程，结束移除实体与特效，保留蓝图，不改开火记录及随机流', () => {
  const s = shop(), seeds = randomState(s);
  for (const id of ids) buy(s, id);
  const e = start(s);
  enemy(s, 12.5, 8.5);
  advance(s, 17);
  assert(e.towers.length === 4 && e.orbiter && e.mines.length);
  assert.doesNotThrow(() => JSON.stringify(e));
  for (const fx of s.effects) {
    for (const key of ['x','y','z','tx','ty','tz','a','radius','life','duration','max'])
      assert(Number.isFinite(fx[key]), key);
  }
  assert.deepEqual(randomState(s), seeds);
  assert.deepEqual(s.player.lastShot, { hits: 7 });
  s.effects.push({ kind: 'chain' });
  E.end(s);
  assert.deepEqual(s.effects, [{ kind: 'chain' }]);
  assert.deepEqual([e.towers, e.mines, e.orbiter, e.queue], [[], [], null, []]);
  for (const phase of ['buy', 'countdown', 'end']) {
    s.phase = phase;
    const before = structuredClone(s);
    E.begin(s, api); advance(s, 20);
    assert.deepEqual(s, before);
  }
  start(s);
  assert.equal(e.towers.length, 1);
  assert.equal(e.queue.length, 3);
  assert.equal(e.mines.length, 1);
  assert.equal(e.orbiter.level, 1);
});

// 再走真实商店、倒数、战斗、清场路径。站位和敌人属性由测试固定，扣血与奖励用 Sim 自身逻辑。
for (const name of ['growth', 'rogue', 'bounty', 'bosses', 'treasures', 'evolution', 'gadgets', 'market', 'sim']) require('../game/' + name + '.js');
const { Sim } = window;
require('./fixture20.cjs').fullRoster(Sim);
function match(...orders) {
  const s = Sim.create('survival', 'dock', 5, 'attack', 731, 'normal');
  for (const a of s.actors) a.dead = true;
  Sim.step(s, {}, frame);
  assert.equal(s.phase, 'buy');
  s.player.money = 20000;
  for (const id of orders) {
    const before = s.player.money, price = E.items(s).find(row => row.id === id).price;
    require('./market-fixture.cjs')(s,id);
    assert.equal(s.player.money, before - price);
  }
  assert(Sim.closeShop(s));
  Sim.step(s, {}, 3 - frame);
  assert.equal(s.phase, 'countdown');
  assert.equal(s.eng.towers.length, 0);
  Sim.step(s, {}, frame);
  assert.equal(s.phase, 'fight');
  assert.equal(s.eng.towers.length, 1);
  for (const a of s.actors) a.dead = true;
  const p = s.player;
  Object.assign(s.eng.towers[0], { x: p.x + 1.35, y: p.y });
  Object.assign(s.actors[0], { x: p.x + 3, y: p.y, a: Math.PI, kind: 'grunt',
    hp: 1000, maxHp: 1000, damage: 10, dead: false, cd: 0, shield: 0 });
  return s;
}
test('真实内核：时停时塔可击败猫铃标记者，按齿轮与易伤乘算，只结算一次击败、过波、掉落', () => {
  const s = match('gunKit'), p = s.player, a = s.actors[0], before = p.money;
  s.bounty.levels.gear = 3;
  s.dropSeed = 1972;  // 下一次抽取落在清图炸弹区间。
  s.freeze = 2;
  Object.assign(a, { hp: 10, bell: 1, expose: .25 });
  p.lastShot = { damage: 17, hits: 1 };
  const seeds = [s.seed, s.shotSeed, s.critSeed];
  Sim.step(s, {}, frame);
  assert.equal(s.phase, 'buy');
  assert.equal(p.money, before + 170 + 255);
  assert.equal(p.kills, 1);
  assert.deepEqual(p.lastShot, { damage: 17, hits: 1 });
  assert.deepEqual([s.seed, s.shotSeed, s.critSeed], seeds);
  assert.equal(s.dropSeed, 1380227);
  assert.deepEqual(s.drops.map(d => d.kind), ['nuke']);
  assert.equal(s.eng.towers.length, 0);
  assert.deepEqual(s.eng.blueprints.gun, [1, 0, 0]);
  Sim.step(s, { fire: true }, 20);
  assert.equal(p.money, before + 425);
  assert(Sim.closeShop(s));
  Sim.step(s, {}, 3);
  assert.equal(s.eng.towers.length, 1);
  assert.equal(s.eng.towers[0].hp, 36);
});
test('真实内核：拦截属性攻击不挂负面状态、不反伤，侧翼命中照常结算', () => {
  for (const [kind, status] of [['flamer', 'burn'], ['toxic', 'poison'], ['frost', 'slow']]) {
    for (const protectedByTower of [true, false]) {
      const s = match('medicKit'), t = s.eng.towers[0], a = s.actors[0], p = s.player;
      if (!protectedByTower) t.y++;
      Object.assign(a, { kind, charge: .01 });
      s.growth.levels.thorns = 4;
      s.seed = 1;
      Sim.step(s, {}, frame);
      assert.equal(t.hp, protectedByTower ? 26 : 36);
      assert.equal(a.hp, protectedByTower ? 1000 : 990);
      assert.equal(p.hp, protectedByTower ? 100 : 90);
      assert.equal(p.debuffs[status] > 0, !protectedByTower);
    }
  }
});
test('真实内核：自爆同时伤塔和玩家，阵亡时完全清空塔、浮游炮及地雷', () => {
  const s = match('medicKit', 'mine', 'orbiter'), p = s.player, a = s.actors[0];
  const t = s.eng.towers[0], guard = s.actors[1];
  Object.assign(guard, { dead: false, kind: 'grunt', x: p.x + 6, y: p.y, cd: 100 });
  Object.assign(a, { kind: 'bomber', x: p.x + 1.5, damage: 52, charge: .89 });
  Sim.step(s, {}, frame);
  assert(a.dead && !p.dead);
  assert.equal(p.hp, 100 - Math.round(52 * (1 - .7 * .7 / 2.45)));
  assert.equal(t.hp, 0);
  assert.equal(s.eng.towers.length, 0);
  assert.equal(s.eng.queue.length, 1);
  assert(s.eng.orbiter && s.eng.mines.length === 1);
  Object.assign(guard, { kind: 'runner', hp: 1000, x: p.x + .75, y: p.y, damage: 200, cd: 0 });
  Sim.step(s, {}, frame);
  assert.equal(s.phase, 'end');
  assert.deepEqual([s.eng.towers, s.eng.queue, s.eng.mines, s.eng.orbiter], [[], [], [], null]);
});
test('真实内核：生化和爆破无工程商品、状态或额外消费', () => {
  for (const [mode, map] of [['bio', 'dock'], ['bomb', 'rail']]) {
    const s = Sim.create(mode, map, 5, 'attack', 712), before = s.player.money;
    assert(!s.eng);
    assert.deepEqual(E.items(s), []);
    for (const id of ids) Sim.buy(s, id);
    assert.equal(s.player.money, before);
    Sim.step(s, {}, 11);
    assert(!s.eng);
  }
});

test('满额地雷耗掉一枚，补造时钟从引爆帧开始完整计6秒', () => {
  const s = ready('mine'), e = s.eng;
  advance(s, 13);
  assert.equal(e.mines.length, 3);
  const first = e.mines[0];
  enemy(s, first.x, first.y, { hp: 1 });
  advance(s);
  assert.equal(e.mines.length, 2);
  assert.equal(e.mineCd, 6);
  advance(s, 6 - frame);
  assert.equal(e.mines.length, 2);
  advance(s);
  assert.equal(e.mines.length, 3);
  assert.equal(e.mineCd, 0);
});
test('六图每格四角贴墙时，最大首塔和地雷均在合法空位且不相互挤占', t => {
  const s = shop();
  buy(s, 'gunKit', 9); buy(s, 'mine');
  let tested = 0;
  for (const id of ['dock', 'town', 'pine', 'market', 'reef', 'park']) {
    const m = s.map = Maps[id];
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      if (m.grid[y][x]) continue;
      for (const dx of [.181, .819]) for (const dy of [.181, .819]) {
        Object.assign(s.player, { x: x + dx, y: y + dy, a: ++tested * .91 });
        const e = start(s);
        assert.equal(e.towers.length, 1, id + ' (' + (x + dx) + ',' + (y + dy) + ')');
        assert.equal(e.mines.length, 1, id + ' (' + (x + dx) + ',' + (y + dy) + ')');
        const actors = [s.player, e.towers[0], e.mines[0]];
        for (let i = 1; i < actors.length; i++) {
          const a = actors[i];
          for (const offsetX of [-a.radius, a.radius]) for (const offsetY of [-a.radius, a.radius])
            assert.equal(m.grid[Math.floor(a.y + offsetY)][Math.floor(a.x + offsetX)], 0);
          for (let j = 0; j < i; j++)
            assert(api.dist(a, actors[j]) >= a.radius + actors[j].radius);
        }
        E.end(s);
      }
    }
  }
  t.diagnostic('六图角落检查 ' + tested + ' 处');
});
