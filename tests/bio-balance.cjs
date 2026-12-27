// node tests/bio-balance.cjs [每图种子数] [--baseline|--game=目录] [--active] [--hero=launcher|blade]
// [--maps] [--new-maps] [--trial-speed=.88] [--jsonl] [--suppression]
// 配对首回合，全程使用真实 Sim。只有 --suppression 的走廊小实验布置固定站位。
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { track } = require('./balance.cjs');
const args = process.argv.slice(2);
const option = flag => (args.find(v => v.startsWith('--' + flag + '=')) || '').slice(flag.length + 3);
const count = Number(args.find(v => !v.startsWith('--')) || 24);
assert.ok(Number.isInteger(count) && count > 0);
const hero = option('hero'), active = args.includes('--active') || !!hero;
const corridor = args.includes('--suppression');
const jsonl = args.includes('--jsonl'), baseline = args.includes('--baseline');
const trial = Number(option('trial-speed'));
const folder = option('game') ? path.resolve(option('game')) :
  path.resolve(__dirname, baseline ? '../artifacts/baseline110' : '../game');
global.window = {};
for (const file of ['maps.js', 'growth.js']) require(path.join(folder, file));
for (const file of ['rogue.js', 'engineer.js', 'bounty.js', 'bosses.js', 'treasures.js', 'evolution.js', 'gadgets.js', 'market.js']) {
  if (require('node:fs').existsSync(path.join(folder, file))) require(path.join(folder, file));
}
const filename = path.join(folder, 'sim.js');
if (trial) {
  // 在本次独立 Node 进程内对照简单难度，保留玩家转化后的敌对人类数值。
  assert.ok([.82,.88,.91].includes(trial) && !baseline && !corridor);
  const source = require('node:fs').readFileSync(filename, 'utf8');
  const marker = 'const gentleMutant = Object.assign({}, difficultyScales.bio.easy, { speed: .88 });';
  const testSource = source.replace(marker, marker.replace('.88', String(trial)));
  assert.notEqual(testSource, source, '核查新版 skill 参数入口');
  require('node:vm').runInThisContext(testSource, { filename });
} else require(filename);
const { Sim } = window;
if (hero) assert.ok(['launcher','blade'].includes(hero) && Sim.awaken, '英雄武器需用 1.2 脚本');
const maps = args.includes('--new-maps') ? ['reef','park'] : ['dock','town','pine','market'];
const difficulties = trial ? ['easy'] : ['easy','normal','hard'];
const seedOf = i => Math.imul(1244 + i, 1597334677) >>> 0;
const round = n => Math.round(n * 100) / 100;
const mean = a => round(a.reduce((s, x) => s + x, 0) / a.length);
const variant = Sim.bioRooms ? '2.0' : Sim.awaken ? '1.2' : '1.1';
const motherCount=Sim.bioRooms ? Sim.bioRooms[12] : 1, initial=12-motherCount;
const profile = (hero || (active ? 'rifle' : 'idle')) + (trial ? '@' + trial : '');
const sample = .1;

function begin(map, difficulty, seed) {
  const s = Sim.create('bio', map, 12, 'attack', seed, difficulty);
  assert.equal(s.map.id, map);
  if (active && !corridor) Sim.buy(s, 'rifle');
  Sim.step(s, {}, 10);
  assert.equal(s.phase, 'fight');
  assert.equal(s.alive[0], initial);
  assert.equal(s.alive[1], motherCount);
  return s;
}

function control(s, tick) {
  const p = s.player;
  if (!active || p.dead) return {};
  if (hero && s.canHero) {
    Sim.awaken(s, hero);
    assert.equal(p.weapon, hero);
  }
  const { nearest, turn, tilt, fire } = track(Sim, s);
  const found = Number.isFinite(nearest), targetAhead = found && Math.abs(turn) < .15;
  if (p.team === 2) return { turn, tilt, fire, forward: targetAhead && nearest > .6 ? 1 : 0 };
  const gun = Sim.weapons[p.weapon];
  const input = { turn, tilt, fire, aim: !!gun.mag && targetAhead && nearest > 4,
    forward: targetAhead && nearest < 3 ? -.6 : 0,
    right: found ? (tick % 28 < 14 ? .4 : -.4) : 0,
    reload: !found && p.ammo < .4 * gun.mag };
  if (gun.mag && !p.ammo && !p.reserve) {
    input.switchTo = p.owned.find(k => p.stock[k].ammo || p.stock[k].reserve) || 'knife';
  }
  return input;
}

// 单局复盘每两秒输出一组 JSON。速度取相邻采样两点的净位移，图块从左上角逐行读取。
function observer(s, start) {
  const prev = s.units.map(a => ({ x: a.x, y: a.y }));
  const pos = a => a ? [round(a.x), round(a.y)] : null;
  function around(a) {
    const x = Math.floor(a.x), y = Math.floor(a.y);
    return [-1,0,1].map(dy => [-1,0,1].map(dx => s.map.grid[y + dy][x + dx] ? '#' : '.').join(''));
  }
  let last = 0;
  return (t, gap) => {
    const actors = [];
    s.units.forEach((a, i) => {
      if (a.dead) return;
      const net = Math.hypot(prev[i].x - a.x, prev[i].y - a.y) / (t - last);
      prev[i] = { x: a.x, y: a.y };
      actors.push({ id: a.id, kind: a.kind, hp: a.hp, pos: pos(a), netSpeed: round(net),
        target: s.units[a.target]?.id ?? null, waypoint: pos(a.waypoint), patrol: pos(a.patrol),
        searching: !!a.searching, heard: pos(a.heard), trail: pos(a.trail), nearby: around(a) });
    });
    const report = s.reports && s.reports[2];
    console.log(JSON.stringify({ t: round(t), silent: round(gap), actors, lastSeen: pos(report),
      lastSeenAt: report ? round(report.time - start) : null }));
    last = t;
  };
}

function run(s, seed) {
  const mother = s.actors.find(a => a.kind === 'mother');
  const start = s.time, p = s.player;
  const observe = args.includes('--trace') && option('case') ? observer(s, start) : null;
  let first = null, down = null, opportunity = null, becameHero = false;
  let lastShot = 0, lastChange = 0, silence = 0, noDamage = 0;
  let suppressions = 0, exposures = 0, time = 0;
  const lastHp = s.units.map(a => a.hp);
  for (let tick = 0; s.phase === 'fight'; tick++) {
    assert.ok(tick < 1810, '首回合未能正常结束');
    const input = control(s, tick);
    if (p.kind === 'hero') becameHero = true;
    Sim.step(s, input, p.dead&&!p.reviveAt ? sample / 8 : sample);
    time = s.time - start;
    if (first === null && s.alive[0] < initial) first = round(time);
    if (down === null && mother.dead) down = round(time);
    if (opportunity === null && s.canHero) opportunity = round(time);
    let firing = false, changed = false;
    for (let i = 0; i < s.units.length; i++) {
      const a = s.units[i];
      if (a.shot > 0) firing = true;
      if (a.hp !== lastHp[i]) { changed = true; lastHp[i] = a.hp; }
      if (a.team === 2 && !a.dead) {
        exposures++;
        if (a.suppression > 0) suppressions++;
      }
    }
    silence = Math.max(silence, time - lastShot);
    noDamage = Math.max(noDamage, time - lastChange);
    if (firing || changed) lastShot = time;
    if (changed) lastChange = time;
    if (observe && ((tick + 1) % 20 === 0 || s.phase !== 'fight')) observe(time, time - lastShot);
  }
  assert.equal(s.phase, 'between');
  assert.ok(time <= 180.11);
  return { version: variant, profile, map: s.map.id, difficulty: s.difficulty, seed, mother: mother.id,
    first, down, opportunity, becameHero, humanWin: s.winningTeam === 0,
    playerHeld: !p.dead && !p.team, survivors: s.alive[0], seconds: round(time),
    silence: round(silence), noDamage: round(noDamage), suppressions, exposures };
}

function summary(rows, difficulty, map) {
  const pct = fn => round(100 * rows.filter(fn).length / rows.length);
  const sum = k => rows.reduce((s,r) => s + r[k], 0);
  const first = rows.map(r => r.first).filter(t => t !== null);
  return { difficulty, map, n: rows.length, first5: pct(r => r.first !== null && r.first <= 5),
    firstAny: pct(r => r.first !== null), firstSec: first.length ? mean(first) : null,
    dead5: pct(r => r.down !== null && r.down <= 5),
    humanWin: pct(r => r.humanWin), alivePct: round(100 * sum('survivors') / (initial * rows.length)),
    held: pct(r => r.playerHeld), canHero: pct(r => r.opportunity !== null),
    hero: pct(r => r.becameHero), seconds: mean(rows.map(r => r.seconds)),
    silent20: rows.filter(r => r.silence >= 20).length, dry20: rows.filter(r => r.noDamage >= 20).length,
    limit: rows.filter(r => r.seconds >= 180).length,
    suppressedPct: round(100 * sum('suppressions') / Math.max(1, sum('exposures'))) };
}

function matches() {
  const rows = [], opening = createHash('sha256');
  // 只取玩家为人类、母体为 AI 的自然抽签，避免静止母体造成假性僵局。
  for (const map of maps) {
    let n = 0;
    for (let i = 0; n < count; i++) {
      assert.ok(i < 8 * count + 16, '未能获得足够自然抽签');
      const seed = seedOf(i);
      const primary = difficulties[0];
      const start = begin(map, primary, seed);
      if (start.player.team) continue;
      n++;
      const identity = s => s.units.map(a => [a.kind, a.x, a.y]);
      const roster = identity(start);
      opening.update(JSON.stringify([map,seed,roster]));
      for (const difficulty of difficulties) {
        const s = difficulty === primary ? start : begin(map, difficulty, seed);
        assert.deepEqual(identity(s), roster);
        const row = run(s, seed);
        rows.push(row);
        if (jsonl) console.log(JSON.stringify(row));
      }
    }
  }
  if (jsonl) return;
  console.log(variant, profile, '开局指纹', opening.digest('hex').slice(0,16));
  const scopes = args.includes('--maps') ? ['all', ...maps] : ['all'];
  console.table(scopes.flatMap(map => difficulties.map(level =>
    summary(rows.filter(r => r.difficulty === level && (map === 'all' || map === r.map)), level, map))));
}

// 固定站位只用于测量真实位移，不参与全局胜率统计。保留一名 AI 追击一名持手枪的人类。
function speedTrial(kind) {
  const s = begin('dock', 'normal', seedOf(0)), p = s.player;
  const target = s.actors.find(a => a.kind === 'mother');
  assert.ok(target && p.weapon === 'pistol');
  for (const other of s.actors) if (other !== target) other.dead = true;
  const hp = kind === 'mother' ? target.maxHp : (Sim.suppressionScale ? 1000 : 210);
  Object.assign(target, { kind, hp, maxHp: hp, protectedUntil: 0, mutation:null, x: p.x + 8, y: p.y, a: Math.PI });
  const rows = [];
  for (let frame = 0; frame <= 90; frame++) {
    const { x, y } = target;
    const turn = Math.atan2(y - p.y, x - p.x) - p.a;
    const tilt = Sim.aimAt(s, target, 'body') - p.pitch;
    const fire = frame === 15 || (!!Sim.suppressionScale && [30,45,60].includes(frame));
    Sim.step(s, { turn, tilt, aim: true, fire }, 1 / 60);
    if (fire) assert.equal(p.lastShot.id, target.id);
    assert.ok(!target.dead && !p.team);
    if (![10,16,31,46,71,90].includes(frame)) continue;
    const scale = Sim.suppressionScale ? Sim.suppressionScale(target) : 1;
    const speed = Math.hypot(target.x - x, target.y - y) * 60;
    const ratio = rows.length ? speed / rows[0].speed : 1;
    assert.ok(speed > 0 && Math.abs(ratio - scale) < .02, '压制倍率与实际位移不一致');
    rows.push({ version: variant, kind, frame, stacks: target.stacks || 0,
      suppressed: (target.suppression || 0) > 0, scale, speed: round(speed), ratio: round(ratio) });
  }
  assert.equal(rows[rows.length - 1].stacks, 0);
  return rows;
}
if (option('case')) {
  const [map, difficulty, rawSeed] = option('case').split(',');
  const seed = Number(rawSeed);
  assert.ok(Number.isSafeInteger(seed) && difficulties.includes(difficulty));
  const s = begin(map, difficulty, seed);
  assert.ok(!s.player.team, '该局玩家为母体，请选择人类开局种子');
  console.log(JSON.stringify(run(s, seed)));
} else if (corridor) {
  const measurements = ['mother','zombie'].flatMap(speedTrial);
  if (jsonl) measurements.forEach(row => console.log(JSON.stringify(row)));
  else console.table(measurements);
} else matches();
