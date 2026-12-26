// node tests/progression.cjs [每图种子数] [目标波数] [--classic|--baseline|--light-elite|--costly-defense] [--jsonl] [--trace]
// 只用真实动作、公开商店与固定时步，绝不改写角色状态、奖励或战斗结算。
'use strict';
const assert = require('node:assert/strict');
const args = process.argv.slice(2);
const controls = ['--classic', '--baseline', '--light-elite', '--costly-defense'].filter(k => args.includes(k));
assert.ok(controls.length <= 1, '一次只比较一项改动');
const classic = controls[0] === '--classic';
const defense = controls[0] === '--baseline' ? 110 : controls[0] === '--costly-defense' ? 250 : 200;
const lightElite = controls[0] === '--light-elite';
global.window = {};
require('../game/maps.js');
if (defense !== 200 || lightElite) {
  // 对照试验只在当前测试进程切换一组常量，无需改动游戏文件。
  const filename = require.resolve('../game/growth.js');
  const source = require('node:fs').readFileSync(filename, 'utf8');
  const variant = lightElite ? source.replace('elite: [125, 12]', 'elite: [110, 10]') :
    source.replace('const defenseSlope = 200;', 'const defenseSlope = ' + defense + ';');
  assert.notEqual(variant, source, '请核对成长定价或精英参数并更新对照实验');
  require('node:vm').runInThisContext(variant, { filename });
} else require('../game/growth.js');
require('../game/sim.js');
const { Sim, Growth } = window;
const policies = {
  supply: [],
  assault: ['damage','haste','crit','blast','reload','burn','poison','leech','health'],
  sustain: ['health','leech','regen','damage','slow','haste','crit','reload','blast']
};
const numbers = args.filter(v => !v.startsWith('--')).map(Number);
const [count = 8, horizon = 12] = numbers;
const trace = args.includes('--trace');
const jsonl = args.includes('--jsonl') || trace;
assert.ok(Number.isInteger(count) && count > 0 && Number.isInteger(horizon) && horizon > 0);
const maps = ['dock','town'], difficulties = ['easy','normal','hard'];
const arrivals = { medic: 3, flamer: 4, elite: 5, toxic: 6, frost: 7 };
// 旧阵型对照只推迟新兵解锁时间。战斗、地形、奖励、倒计时和购物策略共用当版代码。
for (const [id, wave] of Object.entries(arrivals)) {
  assert.equal(Sim.enemies[id].wave, wave);
  if (classic) Sim.enemies[id].wave = Infinity;
}
const seedOf = i => Math.imul(i + 1244, 1597334677) >>> 0;
const fixed = n => Math.round(n * 100) / 100;
const mean = a => a.reduce((sum, n) => sum + n, 0) / a.length;
const quantile = (list, q) => list[Math.floor((list.length - 1) * q)];

// 仅在可视扇区内寻找候选目标；最终命中和遮挡检查仍走 Sim 内核。
function sight(s, a) {
  const p = s.player, dx = a.x - p.x, dy = a.y - p.y;
  const n = Math.ceil(Math.hypot(dx, dy) * 10);
  for (let i = 1; i < n; i++) {
    if (s.map.grid[Math.floor(p.y + dy * i / n)][Math.floor(p.x + dx * i / n)]) return false;
  }
  return true;
}
function control(s, tick) {
  const p = s.player;
  let distance = Infinity, turn = .21;
  for (const a of s.actors) {
    if (a.dead) continue;
    const dx = a.x - p.x, dy = a.y - p.y, d = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx) - p.a;
    const yaw = Math.atan2(Math.sin(angle), Math.cos(angle));
    if (Math.abs(yaw) > .75 || d >= distance || !sight(s, a)) continue;
    distance = d;
    turn = Math.max(-.3, Math.min(.3, yaw));
  }
  const gun = Sim.weapons[p.weapon];
  const input = { turn, fire: !!Sim.target(s), jump: tick % 24 === 0,
    right: distance < 4 ? (tick % 32 < 16 ? .25 : -.25) : 0,
    reload: !Number.isFinite(distance) && p.ammo < gun.mag * .4 };
  if (gun.mag && !p.ammo && !p.reserve) {
    input.switchTo = p.owned.find(id => p.stock[id].ammo || p.stock[id].reserve) || 'knife';
  }
  if (p.weapon === 'knife') input.forward = 1;
  return input;
}
function shop(s, policy, log) {
  const p = s.player, priorities = policies[policy];
  function buy(id) {
    const before = p.money;
    Sim.buy(s, id);
    if (before > p.money) {
      log.spent += before - p.money;
      log.buys.push(id);
    }
    assert.ok(p.money >= 0 && p.money <= before);
  }
  if (!p.owned.includes('rifle')) buy('rifle');
  if (p.stock.rifle && p.stock.rifle.reserve < 100) buy('ammo');
  if (p.armor < 30) buy('armor');
  let upgraded = 0, refreshed = false;
  while (priorities.length && upgraded < 3) {
    const cards = Growth.items(s);
    const pick = priorities.find(id => cards.some(c => c.id === id && !c.disabled));
    if (!refreshed && p.money >= Growth.refreshCost(s) + 650 &&
        (!pick || priorities.indexOf(pick) >= 4)) {
      buy('refresh');
      refreshed = true;
      continue;
    }
    if (!pick) break;
    buy(pick);
    upgraded++;
  }
}

function verifyWave(s) {
  assert.equal(s.actors.length, Math.min(s.wave + 4, 19));
  const count = id => s.actors.filter(a => a.kind === id).length;
  assert.equal(count('boss'), Number(s.wave % 5 === 0));
  for (const [id, wave] of Object.entries(arrivals)) {
    assert.equal(count(id), Number(!classic && s.wave >= wave), id + ' at ' + s.wave);
  }
  for (const a of s.actors) {
    const expected = Growth.enemy(s.wave, a.kind);
    assert.equal(a.hp, expected.hp);
    assert.equal(a.damage, expected.damage);
  }
}

function run(seed, map, difficulty, policy) {
  const s = Sim.create('survival', map, 5, 'attack', seed, difficulty);
  verifyWave(s);
  const balance = (classic ? 'classic' : lightElite ? 'light-elite' : 'special') + '-defense' + defense;
  const log = { balance, policy, seed, map, difficulty,
    horizon, buys: [], spent: 0, countdownHp: 0, countdowns: 0 };
  if (trace) log.history = [];
  let tick = 0, cleared = 0, waveStart = 0;
  while (s.phase !== 'end' && cleared < horizon) {
    if (s.phase === 'buy') {
      cleared = s.wave;
      assert.equal(s.timer, 0);
      assert.equal(Growth.items(s).length, 6);
      if (cleared === 1) assert.equal(s.player.money, 1300);
      if (cleared === horizon) break;
      const event = trace && { wave: cleared, money: s.player.money, offers: Growth.items(s), hp: s.player.hp };
      const offset = log.buys.length;
      shop(s, policy, log);
      const time = s.time, paidHp = s.player.hp, healed = s.player.healed;
      Sim.step(s, {}, 120);
      assert.equal(s.time, time);
      assert.equal(s.player.hp, paidHp);
      assert.equal(s.player.healed, healed);
      assert.equal(Sim.closeShop(s), true);
      assert.equal(s.phase, 'countdown');
      assert.equal(s.timer, 3);
      Sim.step(s, { reload: true, switchTo: 'rifle' }, 3);
      assert.equal(s.phase, 'fight');
      assert.equal(s.wave, cleared + 1);
      verifyWave(s);
      assert.ok(Math.abs(s.time - time - 3) < 1e-8);
      const countdownHp = s.player.hp - paidHp;
      log.countdowns++;
      log.countdownHp += countdownHp;
      if (trace) log.history.push({ ...event, bought: log.buys.slice(offset), left: s.player.money,
        paidHp, countdownHp });
      waveStart = s.time;
    }
    if (s.time - waveStart >= 100) break;
    Sim.step(s, control(s, tick++), .1);
  }
  const stop = cleared === horizon ? 'target' : s.player.dead ? 'dead' : 'timeout';
  return Object.assign(log, { cleared, stop, seconds: fixed(s.time), kills: s.player.kills, coins: s.player.money,
    hp: s.player.hp, upgrades: Object.values(Growth.levels(s)).reduce((sum, lv) => sum + lv, 0),
    levels: Growth.levels(s), rerolls: log.buys.filter(id => id === 'refresh').length });
}
function compare(difficulty, policy) {
  const results = [];
  for (const map of maps) for (let i = 0; i < count; i++) {
    const seed = seedOf(i);
    try {
      const row = run(seed, map, difficulty, policy);
      results.push(row);
      if (jsonl) console.log(JSON.stringify(row));
    } catch (err) {
      console.error({ seed, map, difficulty, policy });
      throw err;
    }
  }
  const waves = results.map(r => r.cleared).sort((a,b) => a - b);
  const pct = wave => fixed(100 * mean(waves.map(n => Number(n >= wave))));
  const countdowns = results.reduce((sum, r) => sum + r.countdowns, 0);
  const recovery = results.reduce((sum, r) => sum + r.countdownHp, 0);
  return { difficulty, policy, n: results.length, mean: fixed(mean(waves)),
    p25: quantile(waves,.25), p50: quantile(waves,.5), p75: quantile(waves,.75),
    pass5: horizon >= 5 ? pct(5) : null, pass7: horizon >= 7 ? pct(7) : null,
    pass10: horizon >= 10 ? pct(10) : null, target: pct(horizon),
    timeout: results.filter(r => r.stop === 'timeout').length,
    countdowns, hpPerCountdown: countdowns ? fixed(recovery / countdowns) : null,
    upgrades: fixed(mean(results.map(r => r.upgrades))), rerolls: fixed(mean(results.map(r => r.rerolls))) };
}
const summary = difficulties.flatMap(difficulty => Object.keys(policies).map(id => compare(difficulty, id)));
if (!jsonl) console.table(summary);
