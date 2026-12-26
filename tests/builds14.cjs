// node tests/builds14.cjs [每图种子数] [清波上限] [--level=normal] [--map=dock] [--all-maps] [--seed=1709149494]
// [--head] [--weapon=smg] [--contract=base] [--matrix|--towers|--priority] [--early] [--cover] [--trace] [--jsonl] [--preview]
// 游戏完成所有战斗、抽选和结算。测试只从公开输入、商店和手动关店进入下一波。
'use strict';
const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const { join } = require('node:path');
const { parseArgs } = require('node:util');
const { track } = require('./balance.cjs');
const { values: opts, positionals } = parseArgs({ allowPositionals: true, options: {
  seed: { type: 'string' }, level: { type: 'string', default: 'normal' }, map: { type: 'string' }, 'all-maps': { type: 'boolean' },
  head: { type: 'boolean' }, weapon: { type: 'string', default: 'smg' }, contract: { type: 'string', default: 'base' },
  matrix: { type: 'boolean' }, priority: { type: 'boolean' }, towers: { type: 'boolean' }, early: { type: 'boolean' },
  cover: { type: 'boolean' }, trace: { type: 'boolean' }, jsonl: { type: 'boolean' }, preview: { type: 'boolean' }
}});
const [count = 2, horizon = 10] = positionals.map(Number);
assert.ok(positionals.length <= 2 && [count, horizon].every(n => Number.isSafeInteger(n) && n > 0));
const fields = ['dock', 'town', 'pine', 'market', 'reef', 'park'];
const maps = opts['all-maps'] ? fields : opts.map ? [opts.map] : ['dock', 'town'];
assert.ok(maps.every(m => fields.includes(m)) && !(opts.map && opts['all-maps']), '请选择生存地图');
global.window = {};
for (const name of ['maps', 'growth', 'rogue', 'engineer', 'bounty', 'bosses', 'treasures', 'evolution', 'gadgets', 'market', 'sim']) {
  const file = join(__dirname, '..', 'game', name + '.js');
  if (['rogue', 'engineer', 'bounty'].includes(name) && !existsSync(file)) continue;
  require(file);
}
const { Sim, Market, Rogue, Engineer, Bounty } = window;
const { level, weapon, contract } = opts;
assert.ok(Object.hasOwn(Sim.rules, level), '难度不存在');
assert.ok(Object.hasOwn(Sim.weapons, weapon) && Sim.weapons[weapon].mag && 'price' in Sim.weapons[weapon]);
assert.ok(['base', 'rush', 'guard', 'duel', 'last', 'challenge'].includes(contract), '未知悬赏');
const preview = !!opts.preview;
assert.ok([opts.matrix, opts.towers, opts.priority, preview].filter(Boolean).length <= 1, '各专项请分开运行');
assert.ok(!preview || contract === 'base', '基础预演不可指定挑战契约');
if (preview) console.error('基础预演，不计为 1.4 功能验收。');
else assert.ok(Rogue && Engineer && Bounty, '模块尚未齐全。可用 --preview 单独检查旧版基线。');

const priorities = {
  skill: ['triple', 'ambush', 'hunt', 'refit', 'rescue', 'skate'],
  round: ['fuse', 'bell', 'bounce', 'ice', 'recycle', 'fish']
};
if (!preview) for (const kind of ['skill', 'round']) {
  for (const id of Object.keys(Rogue[kind])) if (!priorities[kind].includes(id)) priorities[kind].push(id);
}
const towers = ['gun', 'flame', 'gas', 'medic'];
const builds = preview ? ['base'] : opts.priority ? ['engineer', 'lead-flame', 'lead-gas', 'lead-medic'] : opts.towers
  ? ['gunner', ...towers, 'engineer', 'passive'] : opts.matrix
  ? priorities.skill.flatMap(a => priorities.round.map(b => a + '/' + b))
  : ['base', 'gunner', 'engineer'];
const rounded = value => Math.round(value * 100) / 100;
const mean = values => values.length ? rounded(values.reduce((n, v) => n + v, 0) / values.length) : null;
const sum = values => values.reduce((n, v) => n + v, 0);
if (opts.seed !== undefined) {
  const value = Number(opts.seed);
  assert.ok(count === 1 && /^\d+$/.test(opts.seed) && value <= 0xffffffff, '指定单局种子时每图种子数设为 1');
}
const seedOf = i => opts.seed === undefined ? Math.imul(i + 1244, 1597334677) >>> 0 : Number(opts.seed);
const stopAfter = 1000; // 每次 100 ms 决策，单波满 100 秒单列超时。

function control(s, frame, searching) {
  const p = s.player, gun = Sim.weapons[p.weapon];
  const zone = opts.head && gun.mag ? 'head' : 'body';
  const { nearest, turn, tilt, fire } = track(Sim, s, zone, .21, .3);
  const input = { turn, tilt, fire, jump: frame % 24 === 0,
    aim: !!gun.mag && Number.isFinite(nearest) && nearest >= 4 && Math.abs(turn) < .12,
    right: nearest < 4 ? (frame % 32 < 16 ? .25 : -.25) : 0,
    reload: !Number.isFinite(nearest) && p.ammo < gun.mag * .4 };
  if (gun.mag && !p.ammo && !p.reserve) {
    input.switchTo = Object.values(Sim.slots(p)).find(id => id && (p.stock[id].ammo || p.stock[id].reserve)) || 'knife';
  }
  if (p.weapon === 'knife' && Number.isFinite(nearest) && nearest > 1 && Math.abs(turn) < .18) input.forward = 1;
  if (!fire && searching > 30 && searching % 30 < 9) input.right = 1;
  return input;
}

function checkOffers(s) {
  const r = s.rogue, offers = Market.items(s);
  assert.equal(s.market.wave, s.wave);
  assert.equal(offers.length, 6);
  assert.equal(new Set(offers.map(o => o.id)).size, 6);
  for (const [kind, pool] of Object.entries(priorities)) {
    const levels = pool.map(id => r.levels[id] || 0);
    assert.ok(levels.every(l => Number.isInteger(l) && l >= 0 && l <= 3));
    assert.equal(sum(levels) + s.market.free[kind], Math.min(pool.length * 3, s.wave), '本对照只用免费额度');
    const cards = offers.filter(o => o.kind === kind);
    assert.ok(cards.length <= 1);
    if (s.market.free[kind]) assert.ok(cards.some(o => !o.sold && o.price === 0));
    assert.ok(cards.every(o => pool.includes(o.id) && o.level < 3 && (!o.sold || o.disabled)));
  }
}

function learn(s, build) {
  const r = s.rogue, before = s.player.money;
  const [skill, round] = build.includes('/') ? build.split('/') : ['triple', 'fuse'];
  for (const [kind, preferred] of Object.entries({ skill, round })) {
    const order = [preferred, ...priorities[kind].filter(id => id !== preferred)];
    if (s.market.free[kind]) {
      const card = Market.items(s).find(o => o.kind === kind && !o.disabled && !o.price);
      assert.ok(card, '缺少免费名额对应的在架商品');
      const { id, level: prev } = card;
      Sim.buy(s, id);
      assert.equal(r.levels[id], prev + 1);
      assert.equal(r.equipped[kind], id);
    }
    const best = order.find(x => r.levels[x]);
    if (r.equipped[kind] !== best) Sim.buy(s, 'equip:' + best);
    assert.equal(r.equipped[kind], best);
  }
  assert.equal(before, s.player.money, '免费学习换装不能扣费');
  checkOffers(s);
}

const growthOrder = ['damage', 'haste', 'health', 'leech', 'regen', 'crit', 'chain', 'blast', 'reload', 'slow', 'burn', 'poison'];
const engineerOrder = ['gunKit', 'orbiter', 'aegis', 'medicKit', 'battery', 'pulse', 'mine', 'flameKit', 'gasKit', 'harpoon', 'serum', 'repair'];
function shopping(s, row) {
  const p = s.player, bought = [];
  function buy(item) {
    if (!item || item.disabled) return false;
    const before = p.money;
    Sim.buy(s, item.id);
    assert.equal(before - p.money, item.price, '核对实际扣费 ' + item.id);
    assert.ok(p.money >= 0);
    row.spent += item.price;
    bought.push(item.id);
    return true;
  }
  const supply = id => buy(Sim.items(s).find(item => item.id === id));
  if (!p.owned.includes(weapon)) supply(weapon);
  if (!p.owned.includes(weapon)) return bought;
  if (p.stock[weapon].reserve < Sim.weapons[weapon].mag * 10 / 3) supply('ammo');
  const single = towers.includes(row.build);
  const workshop = single || row.build === 'engineer' || row.build === 'passive' || row.build.startsWith('lead-');
  function purchaseTool() {
    const n = row.kits.length;
    if (single && n >= 3) return false;
    // 单塔组只等指定扳手。组合组按原优先级挑在售工程件，允许先买后面的配件。
    const order = single ? [row.build + 'Kit'] : engineerOrder;
    const items = Market.items(s).filter(o => o.kind === 'special' && !o.disabled);
    const id = order.find(key => items.some(o => o.id === key));
    const item = items.find(o => o.id === id);
    if (!buy(item)) return false;
    row.engineeringSpent += item.price;
    row.kits.push(id);
    return true;
  }
  let picks = 0;
  if (workshop && opts.early && !row.kits.length && purchaseTool()) picks++;
  if (p.armor < 30) supply('armor');
  if (workshop) while (picks < 2 && purchaseTool()) picks++;
  for (; picks < 3; picks++) {
    const items = Market.items(s).filter(o => o.kind === 'growth');
    const order = workshop ? ['engineering', ...growthOrder] : growthOrder;
    const id = order.find(key => items.some(e => e.id === key && !e.disabled));
    if (!id || !buy(items.find(e => e.id === id))) break;
  }
  return bought;
}

function bounty(s, row) {
  const money = s.player.money;
  let view = Bounty.view(s);
  if (s.wave % 5 === 0) {
    assert.ok(view.result, '应结算本波悬赏');
    const event = { ...view.result };
    assert.equal(event.wave, s.wave);
    assert.equal(event.id, row.pending.id);
    assert.equal(event.gold, event.tier ? row.pending.prices[event.tier] : 0, '悬赏实发须符合接单标价');
    assert.equal(s.clearGold, Sim.gold(level, 300) + event.gold, '清场基础奖励不变');
    assert.equal(view.free, event.free);
    assert.ok(!event.tier || event.free || view.relics.every(x => x.level === x.cap));
    if (view.free && view.offers.length) {
      const id = ['shell', 'soup', 'luck', 'core', 'arc', 'gear'].find(key => view.offers.some(o => o.id === key));
      assert.ok(id, '未知遗物');
      Sim.buy(s, 'bounty:' + id);
      const after = Bounty.view(s);
      assert.equal(after.free, view.free - 1, '每次选择只消耗一个名额');
      const prev = view.relics.find(x => x.id === id).level;
      assert.equal(after.relics.find(x => x.id === id).level, prev + 1);
      event.claimed = id;
      view = after;
    }
    row.results.push(event);
    row.pending = null;
  }
  if ((s.wave + 1) % 5 === 0 && s.wave < horizon) {
    const prices = Object.fromEntries(view.contracts.map(c => [c.id, c.gold]));
    assert.equal(Object.keys(prices).length, 3);
    assert.ok(prices.base > 0);
    const id = contract === 'challenge' ? view.contracts.find(c => c.id !== 'base').id :
      Object.hasOwn(prices, contract) ? contract : 'base';
    if (id !== view.selected) Sim.buy(s, 'bounty:' + id);
    assert.equal(Bounty.view(s).selected, id, '首领前一波选约');
    row.pending = { id, prices };
    row.accepted++;
  }
  assert.equal(s.player.money, money, '接约和领取遗物均免费');
}

function freeze(s) {
  const snap = () => JSON.stringify([s.time, s.aiTime, s.seed, s.shotSeed, s.critSeed, s.dropSeed,
    s.player, s.drops, s.growth, s.rogue, s.eng, s.bounty, s.market, s.gadgets, s.evolution]);
  const before = snap();
  Sim.step(s, {}, 120);
  assert.equal(snap(), before, '开店冻结战场、成长与随机数');
}

// 仅在倒数内寻找背靠掩体、暴露方向少的格子。只查公开地图，不读取待生成敌人。
function cover(s, switchTo) {
  const p = s.player, grid = s.map.grid, speed = Sim.weapons[switchTo].speed;
  const queue = [{ x: Math.floor(p.x), y: Math.floor(p.y), path: [] }], seen = new Set();
  let best;
  for (const cell of queue) {
    const { x, y, path } = cell, index = y * s.map.w + x;
    if (grid[y][x] || seen.has(index)) continue;
    seen.add(index);
    const rays = Array.from({ length: 24 }, (_, k) => {
      const a = k * Math.PI / 12, dx = Math.cos(a), dy = Math.sin(a);
      let d = .25;
      while (d < 12 && !grid[Math.floor(y + .5 + dy * d)][Math.floor(x + .5 + dx * d)]) d += .25;
      return d;
    });
    const score = sum(rays.map(d => Math.min(8, d))) + .1 * path.length;
    if (!best || score < best.score) {
      best = { path, score, yaw: rays.indexOf(Math.max(...rays)) * Math.PI / 12 };
    }
    if (path.length < Math.floor(2.5 * speed)) {
      for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const step = { x: x + dx, y: y + dy };
        queue.push({ ...step, path: path.concat(step) });
      }
    }
  }
  const route = [queue[0], ...best.path];
  for (let n = 0; n < 29; n++) {
    const input = n ? {} : { reload: true, switchTo };
    const angle = best.yaw - p.a;
    input.turn = Math.max(-.3, Math.min(.3, Math.atan2(Math.sin(angle), Math.cos(angle))));
    input.level = true;
    if (route.length) {
      const dx = route[0].x + .5 - p.x, dy = route[0].y + .5 - p.y, distance = Math.hypot(dx, dy);
      const stride = Math.max(.1 * speed, distance), a = p.a + input.turn;
      input.forward = (dx * Math.cos(a) + dy * Math.sin(a)) / stride;
      input.right = (dy * Math.cos(a) - dx * Math.sin(a)) / stride;
      if (distance <= .1 * speed + 1e-6) route.shift();
    }
    Sim.step(s, input, .1);
  }
}

function nextWave(s, row) {
  const wave = s.wave, now = s.time, p = s.player;
  if (!preview && row.build !== 'base') learn(s, row.build);
  const bought = shopping(s, row);
  if (row.build.startsWith('lead-')) {
    const kind = row.build.slice(5), id = kind + 'Kit', before = p.money;
    if (s.eng.levels[id] && s.eng.lead !== kind) {
      Sim.buy(s, 'lead:' + id);
      assert.equal(p.money, before);
      assert.equal(s.eng.lead, kind);
      row.leadAt = wave + 1;
    }
  }
  const switchTo = p.slots.primary === 'rocket' ? 'rocket' : p.owned.includes(weapon) ? weapon : 'pistol';
  if (p.owned.includes(weapon) && !row.equippedAt) row.equippedAt = wave + 1;
  if (opts.trace) row.history.at(-1).shop = { bought, left: p.money, weapon: switchTo, learned: { ...s.rogue?.levels } };
  freeze(s);
  assert.equal(Sim.closeShop(s), true);
  assert.equal(s.phase, 'countdown');
  assert.equal(s.timer, 3);
  if (opts.cover) cover(s, switchTo);
  else Sim.step(s, { reload: true, switchTo }, 2.9);
  assert.equal(s.phase, 'countdown');
  if (!preview) assert.equal(s.eng.towers.length, 0, '倒数期间不能提前放塔');
  Sim.step(s, {}, .1);
  assert.ok(Math.abs(s.time - now - 3) < 1e-8);
  assert.equal(s.phase, 'fight');
  assert.equal(s.wave, wave + 1);
  assert.equal(p.weapon, switchTo);
  if (!preview && s.eng.order.length) {
    assert.equal(s.eng.towers.length, 1, '开局部署一座');
    if (row.leadAt) assert.equal(s.eng.towers[0].kind, row.build.slice(5), '首发设置每波持续生效');
  }
}

// 只读观察炮塔实际动作。最短动作间隔 0.32 秒，出手信号维持 0.12 秒，
// 100 毫秒内不会重复出手。保留上一步的实体引用，清场或摧毁也能读到最后一枪。
function deployment(row, s) {
  const seen = new Map();
  let lastBuild = -Infinity, initial = 0;
  if (s.eng) initial = s.eng.towers.length + s.eng.queue.length;
  function collect() {
    if (!s.eng) return;
    const live = s.eng.towers.concat(s.eng.orbiter || []);
    row.peak = Math.max(row.peak, s.eng.towers.length);
    for (const t of live) {
      if (seen.has(t)) continue;
      const stat = row.devices[t.kind] ||= { built: 0, active: 0, pulses: 0 };
      stat.built++;
      seen.set(t, { stat, previous: 0, fired: false });
      if (t.kind !== 'orbiter') {
        assert.ok(s.time - lastBuild > 4.89, '两次部署过近');
        lastBuild = s.time;
        if (--initial < 0) row.rebuilds++;
      }
    }
    for (const [t, card] of seen) {
      if (t.shot > card.previous) {
        card.stat.pulses++;
        if (!card.fired) card.stat.active++;
        card.fired = true;
      }
      card.previous = t.shot;
    }
  }
  collect();
  return collect;
}

// 只认已看见的弹头反馈。迅速拾取或清场时被移除的效果可能漏记。
function observed(s, id, stock, prev, proc) {
  if (['bounce','pierce','scatter'].includes(id)) return s.effects.some(fx => fx.kind === id);
  if (id === 'acid') return s.actors.some(a => a.acid > 0);
  if (id === 'mend') return s.effects.some(fx => fx.kind === 'mend' || fx.type === 'regen');
  if (id === 'shatter' || id === 'cleanse') return s.effects.some(fx => fx.type === id);
  if (id === 'fish') return s.drops.some(d => d.kind === 'fish');
  if (id === 'ice') return s.actors.some(a => a.chill);
  if (id === 'bell') return s.actors.some(a => a.bell > 0);
  if (id === 'fuse') return s.rogue.bombs.length > 0;
  return id === 'recycle' && proc && stock.reserve < prev && !s.player.reload;
}

function fight(s, row) {
  const start = s.time, wave = s.wave, r = s.rogue, procs = r?.procs || 0;
  const pack = r?.equipped.skill ? r.equipped.skill + '/' + r.equipped.round : '';
  assert.equal(s.actors.length, Sim.roster(wave, level).length);
  const bosses = s.actors.filter(a => a.kind === 'boss');
  assert.equal(bosses.length, Number(wave % 5 === 0));
  if (bosses.length) {
    row.bosses++;
    if (!preview) assert.equal(s.bounty.active.id, row.pending.id);
  }
  const watch = deployment(row, s), shots = row.shots;
  const assisted = !!s.eng?.towers.length;
  if (wave === 5) row.beforeBoss = [s.time, s.seed, s.player.hp, s.player.money, s.player.kills, shots];
  let searching = 0, frames = 0, seen = false;
  while (s.phase === 'fight' && frames < stopAfter) {
    const input = control(s, frames++, searching);
    searching = input.fire ? 0 : searching + 1;
    // 只在分项实验的被动分支，从首领波起松开扳机。寻敌、换弹和走位策略不变。
    if (row.build === 'passive' && wave >= 5) input.fire = false;
    const stock = s.player.stock[s.player.weapon], triggers = r?.procs || 0;
    // 换匣也会扣备弹。跨换匣的窗口不能作为弹匣回收的观测证据。
    const prev = s.player.reload || input.reload || input.switchTo ? -1 : stock.reserve;
    const before = row.shots;
    Sim.step(s, input, .1);
    watch();
    if (assisted) {
      row.towerFrames++;
      if (row.shots > before) row.fireFrames++;
    }
    if (!seen && pack === row.build) {
      seen = observed(s, r.equipped.round, stock, prev, r.procs > triggers);
    }
  }
  if (assisted) {
    row.towerWaves++;
    if (row.shots > shots) row.fireWaves++;
    row.assistedShots += row.shots - shots;
  }
  if (wave === 5) row.bossShots = row.shots - shots;
  if (wave >= 5 && row.build === 'passive') assert.equal(row.shots, shots, '停火对照不得开枪');
  const triggered = (r?.procs || 0) - procs;
  assert.ok(triggered >= 0);
  row.procs += triggered;
  if (pack === row.build) {
    row.pairWaves++;
    row.pairProcs += triggered;
    if (seen) row.effectWaves++;
  }
  if (opts.trace) row.history.push({ wave, pack, triggered, shots: row.shots - shots, seconds: rounded(s.time - start),
    end: s.phase, hp: s.player.hp, money: s.player.money, kills: s.player.kills });
  if (!preview && s.phase !== 'fight') {
    assert.equal(s.eng.towers.length, 0);
    assert.equal(s.eng.mines.length, 0);
    assert.equal(s.eng.orbiter, null);
  }
  if (wave === 1) {
    if (s.phase === 'buy') assert.equal(s.player.money, Sim.gold(level, 300) + s.actors.length * Sim.gold(level, 200));
    const offers = Market.items(s);
    row.opening = { seconds: s.time, hp: s.player.hp, end: s.phase, seed: s.seed, coins: s.player.money,
      cards: offers.map(c => c.id), skill: offers.filter(o => o.kind === 'skill').map(o => o.id),
      round: offers.filter(o => o.kind === 'round').map(o => o.id) };
  }
  if (s.phase === 'buy') {
    row.cleared = wave;
    if (wave === 5) row.fifthSeconds = rounded(s.time - start);
    if (wave === 10) row.tenthSeconds = rounded(s.time - start);
    assert.equal(Market.items(s).length, 6);
    if (!preview) {
      checkOffers(s);
      bounty(s, row);
    }
  }
}

function run(map, seed, build) {
  const s = Sim.create('survival', map, 5, 'attack', seed, level);
  const p = s.player;
  assert.equal(p.weapon, 'pistol');
  assert.equal(s.phase, 'fight');
  assert.equal(s.wave, 1);
  if (!preview) assert.ok(s.rogue && s.eng && s.bounty && s.bosses && s.treasures, '模拟器尚未接入 1.5');
  const row = { map, seed, build, level, weapon, aim: opts.head ? 'head' : 'body', horizon, contract,
    cleared: 0, procs: 0, pairWaves: 0, pairProcs: 0, effectWaves: 0, equippedAt: null, kits: [], peak: 0,
    cover: !!opts.cover, early: !!opts.early, devices: {}, rebuilds: 0, shots: 0, towerFrames: 0, fireFrames: 0,
    towerWaves: 0, fireWaves: 0, assistedShots: 0,
    engineeringSpent: 0, spent: 0, accepted: 0, bosses: 0, results: [] };
  if (opts.trace) row.history = [];
  Sim.onSound = id => {
    if (Object.hasOwn(Sim.weapons, id) && Sim.weapons[id].mag) row.shots++;
  };
  try {
    do {
      fight(s, row);
      if (s.phase !== 'buy' || row.cleared === horizon) break;
      nextWave(s, row);
    } while (s.phase === 'fight');
  } finally { Sim.onSound = null; }
  assert.ok([p.hp, p.money, s.time].every(Number.isFinite) && p.money >= 0);
  if (!preview) {
    assert.equal(row.accepted, row.bosses);
    assert.equal(row.results.length, Math.floor(row.cleared / 5));
    if (build === 'base') assert.equal(row.procs, 0);
    for (const kind of towers) {
      const [one, two, three] = s.eng.blueprints[kind];
      assert.ok(one < 3 && two < 3);
      assert.equal(one + 3 * two + 9 * three, s.eng.levels[kind + 'Kit']);
    }
  }
  row.stop = row.cleared === horizon ? 'target' : p.dead ? 'dead' : 'timeout';
  row.seconds = rounded(s.time);
  row.kills = p.kills;
  row.coins = p.money;
  row.hp = p.hp;
  return row;
}

function compare(build, rows, base) {
  const diff = rows.map((r, i) => r.cleared - base[i].cleared);
  const total = key => sum(rows.map(r => r[key]));
  const pass = wave => horizon >= wave ? rows.filter(r => r.cleared >= wave).length : null;
  return { build, n: rows.length, mean: mean(rows.map(r => r.cleared)), w1: pass(1), w5: pass(5), w10: pass(10),
    w5sec: mean(rows.map(r => r.fifthSeconds).filter(Number.isFinite)), target: pass(horizon),
    timeout: rows.filter(r => r.stop === 'timeout').length, bosses: total('bosses'),
    relics: sum(rows.map(r => r.results.filter(x => x.claimed).length)), procs: total('procs'),
    ...(contract === 'base' ? {} : { challenges: sum(rows.map(r => r.results.filter(x => x.id !== 'base').length)),
      successes: sum(rows.map(r => r.results.filter(x => x.tier && x.tier !== 'base').length)) }),
    ...(opts.matrix ? { pairRuns: rows.filter(r => r.pairWaves).length, pairWaves: total('pairWaves'), pairProcs: total('pairProcs'), effects: total('effectWaves') }
      : { better: diff.filter(d => d > 0).length, worse: diff.filter(d => d < 0).length,
        towerPeak: Math.max(...rows.map(r => r.peak)), towerWaves: total('towerWaves'),
        fireWaves: total('fireWaves'), firePct: total('towerFrames') ? rounded(100 * total('fireFrames') / total('towerFrames')) : null }) };
}

const groups = new Map(builds.map(k => [k, []]));
for (const map of maps) for (let i = 0; i < count; i++) {
  const seed = seedOf(i);
  let opening;
  for (const build of builds) {
    try {
      const row = run(map, seed, build);
      if (opening) assert.deepEqual(row.opening, opening, '同图同种子须完全复现共同首波');
      else opening = row.opening;
      if (build === 'passive') {
        const twin = groups.get('engineer').at(-1);
        assert.deepEqual(row.beforeBoss, twin.beforeBoss, '首领前双组必须一致');
        assert.equal(row.cleared >= 4, twin.cleared >= 4);
      }
      groups.get(build).push(row);
      if (opts.jsonl || opts.trace) console.log(JSON.stringify(row));
    } catch (error) {
      console.error({ map, seed, build, level, weapon, contract });
      throw error;
    }
  }
}
if (!opts.jsonl && !opts.trace) {
  const summary = builds.map(b => compare(b, groups.get(b), groups.get(builds[0])));
  console.log({ maps, level, count, horizon, seed: opts.seed, weapon, contract, cover: !!opts.cover, early: !!opts.early, aim: opts.head ? 'head' : 'body', preview });
  console.table(summary);
  if (opts.matrix) console.log('已实际搭配并触发', summary.filter(r => r.pairProcs).length, '/ ' + builds.length + '，观察到弹头反馈', summary.filter(r => r.effects).length);
  if (opts.towers || opts.priority) console.table(builds.flatMap(build => {
    const rows = groups.get(build);
    return [...towers, 'orbiter'].flatMap(kind => {
      const counters = rows.map(r => r.devices[kind]).filter(Boolean);
      const counts = key => sum(counters.map(v => v[key]));
      return counters.length ? [{ build, kind, built: counts('built'), active: counts('active'), pulses: counts('pulses') }] : [];
    });
  }));
}
