// node tests/balance.cjs [survival|shop|enemies|bomb|bio|sides]
// 配对模拟直接运行发布脚本，不依赖浏览器。测试结果用于比较机制，不推算真人胜率。
'use strict';
const assert = require('node:assert/strict');
let Sim;
const levels = ['easy', 'normal', 'hard'];
const seed = i => ((i + 1244) * 1597334677) >>> 0;
const mean = list => list.reduce((sum, x) => sum + x, 0) / list.length;
const rounded = n => Math.round(n * 100) / 100;
const pct = (list, pred) => rounded(100 * mean(list.map(row => Number(pred(row)))));
const dt = .1;

function survival(level) {
  const rows = [];
  for (const map of ['dock', 'town']) for (let i = 0; i < 64; i++) {
    const s = Sim.create('survival', map, 5, 'attack', seed(i), level);
    let first, firstShot, hpAtSix;
    const attackers = new Set();
    while (s.phase !== 'end' && s.time < 120) {
      assert.equal(s.phase, 'fight');
      Sim.step(s, {}, dt);
      for (const a of s.actors) {
        if (!(a.shot > 0)) continue;
        if (!firstShot) firstShot = s.time;
        if (s.time <= 6 + 1e-7) attackers.add(a.id);
      }
      if (s.time >= 6 - 1e-7 && hpAtSix === undefined) hpAtSix = s.player.hp;
      if (!first && s.player.hp < 100) first = s.time;
    }
    assert.equal(s.phase, 'end');
    assert.ok(firstShot && first && firstShot <= first + 1e-7);
    rows.push({ first, firstShot, firing: attackers.size, hpAtSix: hpAtSix || 0, end: s.time });
  }
  return { level, games: rows.length, firstShotSec: rounded(mean(rows.map(r => r.firstShot))),
    firstDamageSec: rounded(mean(rows.map(r => r.first))),
    shooters6s: rounded(mean(rows.map(r => r.firing))), hp6s: rounded(mean(rows.map(r => r.hpAtSix))),
    survivalSec: rounded(mean(rows.map(r => r.end))) };
}

function bomb(level, size) {
  const rows = [];
  for (const map of ['mill', 'isle']) for (const side of ['attack', 'defend']) {
    for (let i = 0; i < 16; i++) {
      const s = Sim.create('bomb', map, size, side, seed(i), level);
      Sim.step(s, {}, 10);
      assert.equal(s.timer, 180);
      Sim.step(s, {}, 12);
      const net = s.alive[0] - s.alive[1];
      while (s.phase === 'fight' && s.time < 225) Sim.step(s, {}, dt);
      assert.equal(s.phase, 'between');
      rows.push({ won: s.score[0] === 1, net });
    }
  }
  return { level, size, rounds: rows.length, avgLeadAt12Sec: rounded(mean(rows.map(r => r.net))),
    playerTeamWinPct: pct(rows, r => r.won) };
}

// 12 人开局随机抽签。按抽签结果保留相同种子，避免跨档比较时身份不同。
function bioSeeds(map) {
  const humans = [], mothers = [];
  for (let i = 0; (humans.length < 64 || mothers.length < 24) && i < 2000; i++) {
    const s = Sim.create('bio', map, 5, 'attack', seed(i), 'normal');
    Sim.step(s, {}, 10);
    if (s.player.kind === 'mother') {
      if (mothers.length < 24) mothers.push(seed(i));
    } else if (humans.length < 64) humans.push(seed(i));
  }
  assert.equal(humans.length, 64);
  assert.equal(mothers.length, 24);
  return { map, humans, mothers };
}
function visible(s, a) {
  const p = s.player, dx = a.x - p.x, dy = a.y - p.y;
  // 穿过墙角的短线段容易被等距采样跳过。逐格确认，擦过实心墙角时先不锁定。
  const sx = Math.sign(dx), sy = Math.sign(dy);
  let x = Math.floor(p.x), y = Math.floor(p.y);
  const grid = s.map.grid, ix = dx ? Math.abs(1 / dx) : Infinity, iy = dy ? Math.abs(1 / dy) : Infinity;
  let tx = dx ? Math.abs(x + Number(dx > 0) - p.x) * ix : Infinity;
  let ty = dy ? Math.abs(y + Number(dy > 0) - p.y) * iy : Infinity;
  while (Math.min(tx, ty) < 1) {
    if (Math.abs(tx - ty) < 1e-7 && (grid[y][x + sx] || grid[y + sy][x])) return false;
    if (tx < ty) { x += sx; tx += ix; }
    else { y += sy; ty += iy; }
    if (grid[y][x]) return false;
  }
  return true;
}
// 与成长模拟共用。看见目标后每 100 ms 更新转向，坡度增量先换算成角度再限速。
function track(engine, s, zone = 'body', scan = .145, yawStep = .225) {
  const p = s.player;
  const limit = (n, max) => Math.max(-max, Math.min(max, n));
  const pitch = Math.atan(p.pitch);
  let nearest = Infinity, turn = scan, elevation = 0;
  for (const a of s.actors) {
    if (a.dead || a.team === p.team) continue;
    const diff = Math.atan2(a.y - p.y, a.x - p.x) - p.a;
    const yaw = Math.atan2(Math.sin(diff), Math.cos(diff));
    const d = Math.hypot(a.y - p.y, a.x - p.x);
    if (Math.abs(yaw) > .75 || d >= nearest || !visible(s, a)) continue;
    const desired = Math.atan(engine.aimAt(s, a, a.kind === 'drone' ? 'body' : zone));
    assert.ok(Number.isFinite(desired), '无效目标俯仰角 ' + a.kind);
    if (Math.abs(desired - pitch) > .36 + Math.atan(.3 / d)) continue;
    nearest = d;
    elevation = desired;
    turn = limit(yaw, yawStep);
  }
  const tilt = Math.tan(pitch + limit(elevation - pitch, .14)) - p.pitch;
  assert.ok(Number.isFinite(tilt));
  return { nearest, turn, tilt, fire: !!engine.target(s) };
}
function aim(s) {
  const { nearest, turn, tilt, fire } = track(Sim, s);
  return { turn, tilt, fire, hero: s.canHero ? 'launcher' : false,
    aim: Number.isFinite(nearest) && nearest >= 4 && Math.abs(turn) < .12,
    reload: nearest === Infinity && s.player.ammo < Sim.weapons[s.player.weapon].mag * .3 };
}
// 同一局分别立即离店、停留一小时再离店。两组使用相同瞄准策略与开销。
function wavePair(map, level, id, delay) {
  const s = Sim.create('survival', map, 5, 'attack', id, level);
  let stores = 0;
  for (let i = 0; i < 900 && s.phase !== 'end' && s.wave < 3; i++) {
    if (s.phase === 'buy') {
      stores++;
      const time = s.time, hp = s.player.hp, wave = s.wave;
      assert.ok(Sim.frozen(s) && Sim.canBuy(s));
      Sim.step(s, { forward: 1, jump: true, fire: true, switchTo: 'knife' }, delay);
      assert.equal(s.time, time);
      assert.equal(s.player.hp, hp);
      Sim.buy(s, wave === 1 ? 'rifle' : 'armor');
      assert.equal(Sim.closeShop(s), true);
      assert.equal(s.timer, 3);
      Sim.step(s, { reload: true, switchTo: 'rifle' }, 3);
      assert.equal(s.wave, wave + 1);
      assert.equal(s.phase, 'fight');
      assert.ok(Math.abs(s.time - time - 3) < 1e-7);
    } else Sim.step(s, aim(s), dt);
  }
  assert.ok(s.phase === 'end' || s.wave === 3);
  return { stores, time: s.time, seed: s.seed, units: s.units, wave: s.wave, phase: s.phase, offers: s.growth.offers };
}
function shop(level) {
  let reachedThird = 0, stores = 0;
  for (const map of ['dock', 'town']) for (let i = 0; i < 16; i++) {
    const immediate = wavePair(map, level, seed(i), 0);
    const later = wavePair(map, level, seed(i), 3600);
    assert.deepEqual(later, immediate);
    if (immediate.wave === 3) reachedThird++;
    stores += immediate.stores;
  }
  assert.ok(stores > 0);
  return { level, pairs: 32, reachedThird, stores };
}
// 真实射击与清场推进，统计前七波中观察到特效的对局数，避免只验证编队表。
function enemies(level) {
  const counts = { level, games: 32, wave7: 0, medic: 0, burn: 0, poison: 0, slow: 0 };
  for (const map of ['dock', 'town']) for (let i = 0; i < 16; i++) {
    const s = Sim.create('survival', map, 5, 'attack', seed(i), level);
    const events = new Set();
    for (let t = 0; t < 2400 && s.phase !== 'end' && s.wave <= 7; t++) {
      if (s.wave === 7) events.add('wave7');
      if (s.phase === 'buy') {
        assert.ok(Object.values(s.player.debuffs).every(n => n === 0));
        if (s.wave === 7) break;
        if (!s.player.owned.includes('rifle')) Sim.buy(s, 'rifle');
        Sim.buy(s, 'armor');
        Sim.buy(s, 'ammo');
        assert.equal(Sim.closeShop(s), true);
        Sim.step(s, { reload: true, switchTo: 'rifle' }, 3);
      } else Sim.step(s, aim(s), dt);
      if (s.actors.some(a => a.kind === 'medic' && a.healFx > 0 && a.healTarget)) events.add('medic');
      for (const [key, seconds] of Object.entries(s.player.debuffs)) {
        assert.ok(seconds >= 0 && seconds <= 4);
        if (seconds) events.add(key);
      }
    }
    assert.ok(s.phase === 'end' || (s.phase === 'buy' && s.wave === 7));
    assert.ok(Object.values(s.player.debuffs).every(n => n === 0));
    for (const key of events) counts[key]++;
  }
  return counts;
}
function bio(level, cases) {
  const humans = [], mothers = [];
  for (const batch of cases) {
    for (const id of batch.humans) {
      const s = Sim.create('bio', batch.map, 5, 'attack', id, level);
      Sim.buy(s, 'rifle');
      Sim.step(s, {}, 10);
      assert.equal(s.player.kind, 'human');
      assert.equal(s.player.weapon, 'rifle');
      const mother = s.actors.find(a => a.kind === 'mother');
      let early = false;
      while (s.phase === 'fight' && !s.player.team && s.time < 191) {
        Sim.step(s, aim(s), dt);
        if (s.time < 15.000001 && mother.dead) early = true;
      }
      humans.push({ held: !s.player.team, early });
    }
    for (const id of batch.mothers) {
      const s = Sim.create('bio', batch.map, 5, 'attack', id, level);
      Sim.buy(s, 'rifle');
      Sim.step(s, {}, 10);
      assert.equal(s.player.kind, 'mother');
      Sim.step(s, {}, 12);
      mothers.push({ lost: s.player.maxHp - s.player.hp, dead: s.player.dead });
    }
  }
  return { level, humanGames: humans.length, humanHeldPct: pct(humans, r => r.held),
    aiMotherDownIn5SecPct: pct(humans, r => r.early), playerMotherGames: mothers.length,
    playerMotherHpLost12Sec: rounded(mean(mothers.map(r => r.lost))), playerMotherDeadPct: pct(mothers, r => r.dead) };
}

module.exports = { track, visible };
if (require.main === module) {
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
  Sim = window.Sim;
  main(process.argv[2]);
}
function main(mode) {
  if (!mode || mode === 'survival') console.table(levels.map(survival));
  if (mode === 'shop') console.table(levels.map(shop));
  if (mode === 'enemies') console.table(levels.map(enemies));
  if (!mode || mode === 'bio') {
    const cases = ['dock', 'town'].map(bioSeeds);
    console.table(levels.map(level => bio(level, cases)));
  }
  if (!mode || mode === 'bomb') {
    console.table([5, 10, 20].flatMap(size => levels.map(level => bomb(level, size))));
  }
  if (mode === 'sides') {
    const rows = [];
    for (const map of ['mill', 'isle']) for (const size of [5, 10, 20]) {
      let wins = 0;
      for (const side of ['attack', 'defend']) for (let i = 0; i < 32; i++) {
        const s = Sim.create('bomb', map, size, side, seed(i), 'normal');
        Sim.step(s, {}, 10);
        while (s.phase === 'fight' && s.time < 225) Sim.step(s, {}, dt);
        assert.equal(s.phase, 'between');
        wins += s.score[s.attack];
      }
      rows.push({ map, size, rounds: 64, attackWins: wins });
    }
    console.table(rows);
  }
}
