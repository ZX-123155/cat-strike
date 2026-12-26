// node tests/balance.cjs [survival|bomb|bio]
// 配对模拟直接运行发布脚本，不依赖浏览器。测试结果用于比较机制，不推算真人胜率。
const assert = require('node:assert/strict');
global.window = {};
require('../game/maps.js');
require('../game/sim.js');
const { Sim } = window;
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
    let first;
    while (s.phase !== 'end' && s.time < 120) {
      Sim.step(s, {}, dt);
      if (!first && s.player.hp < 100) first = s.time;
    }
    assert.equal(s.phase, 'end');
    rows.push({ first, end: s.time });
  }
  return { level, games: rows.length, firstDamageSec: rounded(mean(rows.map(r => r.first))),
    survivalSec: rounded(mean(rows.map(r => r.end))) };
}

function bomb(level, size) {
  const rows = [];
  for (const map of ['mill', 'isle']) for (const side of ['attack', 'defend']) {
    for (let i = 0; i < 16; i++) {
      const s = Sim.create('bomb', map, size, side, seed(i), level);
      Sim.ready(s);
      Sim.step(s, {}, 12);
      const net = s.alive[0] - s.alive[1];
      while (s.phase === 'fight' && s.time < 115) Sim.step(s, {}, dt);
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
    Sim.step(s, {}, 5);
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
  const n = Math.ceil(Math.hypot(dx, dy) * 8);
  for (let i = 1; i < n; i++) {
    if (s.map.grid[Math.floor(p.y + i * dy / n)][Math.floor(p.x + i * dx / n)]) return false;
  }
  return true;
}
function aim(s) {
  const p = s.player;
  let nearest = Infinity, turn = .145;
  for (const a of s.actors) {
    if (a.dead || a.team === p.team) continue;
    const diff = Math.atan2(a.y - p.y, a.x - p.x) - p.a;
    const yaw = Math.atan2(Math.sin(diff), Math.cos(diff));
    const d = Math.hypot(a.y - p.y, a.x - p.x);
    if (Math.abs(yaw) > .75 || d >= nearest || !visible(s, a)) continue;
    nearest = d;
    turn = Math.max(-.225, Math.min(.225, yaw));
  }
  return { turn, fire: !!Sim.target(s), hero: s.canHero,
    reload: nearest === Infinity && p.ammo < Sim.weapons[p.weapon].mag * .3 };
}
function bio(level, cases) {
  const humans = [], mothers = [];
  for (const batch of cases) {
    for (const id of batch.humans) {
      const s = Sim.create('bio', batch.map, 5, 'attack', id, level);
      Sim.step(s, {}, 5);
      assert.equal(s.player.kind, 'human');
      const mother = s.actors.find(a => a.kind === 'mother');
      let early = false;
      while (s.phase === 'fight' && !s.player.team && s.time < 96) {
        Sim.step(s, aim(s), dt);
        if (s.time < 10.000001 && mother.dead) early = true;
      }
      humans.push({ held: !s.player.team, early });
    }
    for (const id of batch.mothers) {
      const s = Sim.create('bio', batch.map, 5, 'attack', id, level);
      Sim.step(s, {}, 5);
      assert.equal(s.player.kind, 'mother');
      Sim.step(s, {}, 12);
      mothers.push({ lost: s.player.maxHp - s.player.hp, dead: s.player.dead });
    }
  }
  return { level, humanGames: humans.length, humanHeldPct: pct(humans, r => r.held),
    aiMotherDownIn5SecPct: pct(humans, r => r.early), playerMotherGames: mothers.length,
    playerMotherHpLost12Sec: rounded(mean(mothers.map(r => r.lost))), playerMotherDeadPct: pct(mothers, r => r.dead) };
}

const mode = process.argv[2];
if (!mode || mode === 'survival') console.table(levels.map(survival));
if (!mode || mode === 'bio') {
  const cases = ['dock', 'town'].map(bioSeeds);
  console.table(levels.map(level => bio(level, cases)));
}
if (!mode || mode === 'bomb') {
  console.table([5, 10, 20].flatMap(size => levels.map(level => bomb(level, size))));
}
