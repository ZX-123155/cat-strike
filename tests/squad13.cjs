// 纯模拟对照。只读本地的 1.2.1 提交，正常单元测试无需 Git。
'use strict';
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { compileFunction } = require('node:vm');
const { execFileSync } = require('node:child_process');
const root = resolve(__dirname, '..');
const base = '9a03489d55ea27beaaa6b7ccfcf2df6e0998fc4c';
const frame = 1 / 60;

function load(previous = false) {
  const game = {};
  for (const file of previous ? ['maps','growth','sim'] : ['maps', 'growth','rogue','engineer','bounty', 'bosses', 'treasures', 'evolution', 'gadgets', 'market', 'sim']) {
    const path = 'game/' + file + '.js';
    const code = previous ? execFileSync('git', ['-c', 'safe.directory=' + root.replaceAll('\\', '/'),
      'show', base + ':' + path], { encoding: 'utf8', cwd: root }) : readFileSync(resolve(root, path), 'utf8');
    compileFunction(code, ['window'], { filename: path })(game);
  }
  return game.Sim;
}
function arena(Sim, mode = 'survival', count = 1, level = 'normal', size = 5) {
  const s = Sim.create(mode, mode === 'bomb' ? 'mill' : 'dock', size, 'attack', 11, level);
  const step = (dt = frame, input = {}) => Sim.step(s, input, dt);
  if (s.phase === 'buy') step(10);
  const p = s.player, map = s.map;
  s.map = { ...map,elev:null,terrain:null, sites: map.sites.map(site => ({ ...site })),
    grid: map.grid.map((row, y) => row.map((v, x) => +(x === 0 || y === 0 || x === map.w - 1 || y === map.h - 1))) };
  s.fields.clear();
  s.cells = [];
  for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) {
    s.cells.push({ x: x + .5, y: y + .5 });
  }
  Object.assign(p, { x: mode === 'survival' ? 10.5 : 13.5, y: 10.5, a: 0, hp: 10000, maxHp: 10000 });
  const squad = s.actors.filter(b => b.team !== p.team).slice(0, count);
  for (const b of s.actors) b.dead = !squad.includes(b);
  for (const b of squad) Object.assign(b, { x: 7.5, y: 10.5, site: s.route, cd: 0, think: 0, a: 0 });
  if (mode === 'bomb') Object.assign(s.map.sites[s.route], { x: 7.5, y: 10.5 });
  const block = (x, y) => {
    s.map.grid[y][x] = 1;
    s.fields.clear();
    s.cells = s.cells.filter(b => b.x !== x + .5 || b.y !== y + .5);
  };
  require('./fixture20.cjs').rifleLine(s);
  return { step, block, s, p, a: squad[0], squad };
}

function crossfire(Sim, mode) {
  const { step, squad } = arena(Sim, mode, 2);
  const rows = squad.map((b, i) => {
    b.y += (i ? 1 : -1) * .75;
    return { start: b.y, first: null, shift: 0, shots: 0, covered: 0 };
  });
  for (let k = 1; k <= 210; k++) {
    const y = squad.map(b => b.y), shots = squad.map(b => b.roundsFired || 0);
    step();
    squad.forEach((b, i) => {
      const row = rows[i], shift = Math.abs(b.y - row.start);
      if (Math.abs(b.y - y[i]) > .01 && squad[1 - i].roundsFired > shots[1 - i]) row.covered++;
      if (row.first === null && shift > .05) row.first = k;
      row.shift = Math.max(shift, row.shift);
      row.shots = b.roundsFired;
    });
  }
  return rows;
}

function focus(Sim, mode, count = 4) {
  const env = arena(Sim, mode, count);
  const { s, p, squad } = env;
  p.y = 9.5;
  squad.forEach((b, i) => { b.y = [8.7, 11.3, 11.5, 11.9][i]; });
  const other = s.actors.find(b => b.dead);
  Object.assign(other, { dead: false, x: 13.1, y: 12.5, hp: 1000, maxHp: 1000, team: p.team,
    // 固定集火对照中的替身不能继承开局母体的冲刺，突进另作实测。
    kind: mode === 'bio' ? 'zombie' : 'human', mutation:null, cd: 100 });
  return { ...env, other };
}

function traffic(Sim, corridor = false) {
  const env = arena(Sim, 'survival', 4);
  const { p, squad, step, block } = env;
  p.x = 19.5;
  squad.forEach((b, i) => Object.assign(b, { x: [8.5, 8, 8, 6.5][i], y: [10.5, 10, 11, 10.5][i], cd: 100 }));
  if (corridor) for (const y of [9, 11]) for (let x = 1; x < 24; x++) block(x, y);
  const tail = squad[3];
  let crossing = null;
  for (let k = 0; k < 660; k++) {
    step();
    if (crossing === null && tail.x >= 12) crossing = Math.floor(tail.y);
  }
  return { crossing, progress: tail.x };
}

function trapped(Sim) {
  const { a, p, step, block } = arena(Sim, 'bio');
  Object.assign(a, { x: 7.19, y: 10.81, cd: 10 });
  Object.assign(p, { x: 10.19, y: 10.81 });
  for (let y = 6; y <= 11; y++) block(6, y);
  for (let x = 7; x <= 10; x++) block(x, 11);
  step(.65);
  return Math.hypot(a.x - 7.19, a.y - 10.81);
}

function stress(Sim, mode, seed) {
  const s = Sim.create(mode, mode === 'bomb' ? 'mill' : 'dock', 20, 'attack', seed, 'normal');
  if (mode === 'bomb') Sim.step(s, {}, 10);
  else {
    // 两版都放 57 名同属性普通兵，排除新增兵种和不同波数的影响。
    const cells = s.cells.filter(c => Math.hypot(c.x - s.player.x, c.y - s.player.y) > 5);
    const grunt = s.actors[0];
    s.actors = Array.from({ length: 57 }, (_, i) => ({
      ...grunt, id: i + 1, ...cells[(i * 23) % cells.length], cd: 1 + i * .025
    }));
    s.units = [s.player, ...s.actors];
    s.alive[1] = 57;
  }
  for (const b of s.units) b.hp = b.maxHp = 1e6;
  return s;
}

function rebuilds(Sim, mode) {
  const s = stress(Sim, mode, 17);
  let built = 0;
  s.fields.set = function (key, field) {
    built++;
    return Map.prototype.set.call(this, key, field);
  };
  Sim.step(s, {}, 1);
  built = 0;
  Sim.step(s, {}, 2);
  return { size: s.fields.size, perFrame: built / 120 };
}

function timing(Sim, mode) {
  const samples = [];
  for (const seed of [11, 17, 741]) {
    const s = stress(Sim, mode, seed);
    for (let k = 0; k < 720; k++) {
      const start = performance.now();
      Sim.step(s, {}, frame);
      if (k >= 120) samples.push(performance.now() - start);
      if (s.fields.size > 24 || s.phase !== 'fight') throw Error('模拟中断或缓存超限');
    }
  }
  samples.sort((a, b) => a - b);
  return [0.5, .95, .99].map(p => +samples[Math.floor(samples.length * p)].toFixed(3));
}

const maps = ['dock', 'town', 'pine', 'market', 'reef', 'park'];
function routes(Sim) {
  for (const kind of ['runner', 'bomber']) {
    const times = [];
    for (const map of maps) for (let i = 0; i < 120; i++) {
      const s = Sim.create('survival', map, 5, 'attack', 17, 'normal');
      const a = s.actors[0], p = s.player;
      Object.assign(p, s.cells[(i * 37 + 53) % s.cells.length], { hp: 10000, maxHp: 10000 });
      Object.assign(a, s.cells[(i * 89 + 5) % s.cells.length], { kind, cd: 0 });
      s.actors = [a]; s.units = [p, a]; s.alive[1] = 1;
      while (s.time < 100 && p.hp === 10000 && !a.dead) Sim.step(s, {}, .1);
      if (p.hp === 10000) throw Error([map, kind, i, '未命中静止玩家'].join(' '));
      times.push(s.time);
    }
    times.sort((a, b) => a - b);
    console.log(kind, times.length, '首次命中秒数 P50/P95/最长',
      [.5, .95, 1].map(p => +times[Math.ceil(times.length * p) - 1].toFixed(2)));
  }
}

function fullWave(Sim) {
  const rows = [];
  for (const map of maps) {
    const s = Sim.create('survival', map, 5, 'attack', 17, 'impossible');
    s.wave = 14;
    for (const a of s.actors) a.dead = true;
    Sim.step(s, {}, frame);
    Sim.closeShop(s);
    Sim.step(s, {}, 3);
    if (s.actors.length !== 57 || s.wave !== 15 || s.phase !== 'fight') throw Error('波次异常 ' + map);
    s.player.maxHp = s.player.hp = 1e6;
    const times = [];
    for (let i = 0; i < 600; i++) {
      while (s.xp?.choices?.length) {
        if (!Sim.claim(s,s.xp.choices[0].id)) throw Error('未能领取升级奖励');
      }
      const t = performance.now();
      Sim.step(s, {}, frame);
      times.push(performance.now() - t);
      if (s.fields.size > 24 || s.phase !== 'fight') throw Error('模拟中断或缓存超限 ' + map);
    }
    times.sort((a, b) => a - b);
    rows.push({ map, alive: s.alive[1], P95: +times[569].toFixed(3), P99: +times[593].toFixed(3) });
  }
  console.table(rows);
}

function biologicalRounds(Sim) {
  for (const level of ['easy', 'normal', 'hard', 'impossible']) {
    let rounds = 0, mothers = 0, timeouts = 0;
    for (const map of maps) for (const seed of [11, 17]) {
      const s = Sim.create('bio', map, 5, 'attack', seed, level);
      Sim.step(s, {}, 10);
      const deadline = s.time + s.timer;
      if (s.player.kind === 'mother') mothers++;
      while (s.phase === 'fight' && s.time < deadline + .1) Sim.step(s, {}, .1);
      if (s.phase !== 'between' || ![0, 2].includes(s.winningTeam)) throw Error('未结算 ' + map + ' ' + seed);
      rounds++;
      if (s.time >= deadline - 1e-6) timeouts++;
    }
    console.log('生化', level, '正常结算', rounds, '玩家母体', mothers, '守到时间上限', timeouts);
  }
}

if (require.main === module) {
  for (const previous of process.argv.includes('--compare') ? [true, false] : [false]) {
    const Sim = load(previous);
    console.log(previous ? '1.2.1' : '工作区');
    for (const mode of ['survival', 'bomb', 'bio']) {
      const rows = crossfire(Sim, mode);
      console.log(mode, '位移/格', rows.map(b => +b.shift.toFixed(2)), '起步帧', rows.map(b => b.first),
        '开火', rows.map(b => b.shots), '横移期间队友开火', rows.map(b => b.covered));
      if (mode !== 'survival') {
        const { squad, step, s, p } = focus(Sim, mode);
        step();
        console.log(mode, '首发选择', squad.map(b => s.units[b.target] === p ? '甲' : '乙'));
      }
    }
    console.log('末位越线行', traffic(Sim).crossing, '生化脱身/格', trapped(Sim).toFixed(2));
    for (const mode of ['survival', 'bomb']) console.log(mode, '单帧毫秒 P50/P95/P99', timing(Sim, mode),
      '每帧新建距离场', rebuilds(Sim, mode).perFrame.toFixed(2));
    if (!previous && process.argv.includes('--routes')) routes(Sim);
    if (!previous && process.argv.includes('--wave')) fullWave(Sim);
    if (!previous && process.argv.includes('--bio')) biologicalRounds(Sim);
  }
}

module.exports = { load, frame, arena, crossfire, focus, traffic, trapped, rebuilds };
