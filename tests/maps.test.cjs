const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Record opaque coverage and palette. Pixel alignment and transparency matter when
// the ray caster copies whole texels without compositing.
function createElement(tag) {
  assert.equal(tag, 'canvas');
  return {
    getContext(type) {
      assert.equal(type, '2d');
      const { width, height } = this;
      const filled = this.filled = new Uint8Array(width * height);
      const palette = this.palette = new Set();
      return {
        fillRect(x, y, w, h) {
          assert.ok([x, y, w, h].every(Number.isInteger));
          assert.match(this.fillStyle, /^(#[a-f\d]{6}([a-f\d]{2})?|rgb\(\d+,\d+,\d+\))$/i);
          if (this.fillStyle.startsWith('#') && this.fillStyle.length === 9) return;
          palette.add(this.fillStyle);
          if (w < 1 || x >= width || x + w < 1) return;
          for (let j = Math.max(0, y); j < Math.min(height, y + h); j++) {
            filled.fill(1, j * width + Math.max(0, x), j * width + Math.min(width, x + w));
          }
        }
      };
    }
  };
}
const scope = { window: {}, document: { createElement } };
for (const filename of ['maps.js', 'growth.js','rogue.js','engineer.js','bounty.js', 'bosses.js', 'treasures.js', 'evolution.js', 'gadgets.js', 'market.js', 'sim.js']) {
  const src = fs.readFileSync(path.join(__dirname, '..', 'game', filename), 'utf8');
  vm.runInNewContext(src, scope, { filename });
}
const { Maps, Textures, Sim } = scope.window;

const cell = (m, p) => Math.floor(p.y) * m.w + Math.floor(p.x);
function flood(m, start, blocked) {
  const queue = [start], found = new Set(queue);
  for (let i = 0; i < queue.length; i++) {
    for (const dir of [-1, 1, -m.w, m.w]) {
      const n = queue[i] + dir;
      if (n === blocked || found.has(n) || m.grid[Math.floor(n / m.w)][n % m.w]) continue;
      found.add(n);
      queue.push(n);
    }
  }
  return found;
}

const survival = [Maps.dock, Maps.town, Maps.pine, Maps.market, Maps.reef, Maps.park, Maps.school, Maps.tower];
const demolition = [Maps.mill, Maps.isle, Maps.ruins, Maps.orbit, Maps.sugar, Maps.rail];

test('十四张地图闭合，出生点、全部空地和目标四向连通', () => {
  assert.deepEqual(Object.keys(Maps).sort(), ['dock', 'isle', 'market', 'mill', 'orbit', 'park', 'pine', 'rail', 'reef', 'ruins', 'school', 'sugar', 'tower', 'town']);
  for (const m of Object.values(Maps)) {
    let count = 0;
    assert.equal(m.grid.length, m.h);
    m.grid.forEach((row, y) => {
      assert.equal(row.length, m.w);
      row.forEach((k, x) => {
        assert.ok(Number.isInteger(k) && k >= 0);
        if (!x || !y || x === m.w - 1 || y === m.h - 1) assert.ok(k > 0, m.name);
        if (!k) count++;
      });
    });
    const found = flood(m, cell(m, m.spawn));
    assert.equal(found.size, count, m.name);
    for (const p of [m.spawn, m.enemy, ...m.sites]) {
      assert.equal(m.grid[Math.floor(p.y)][Math.floor(p.x)], 0, m.name);
      assert.ok(found.has(cell(m, p)), m.name);
    }
  }
});

test('生存起点保留首波射界，爆破出生点之间有遮挡且双点各有多路选择', () => {
  for (const m of survival) {
    assert.equal(m.spawn.a, 0);
    const row = m.grid[Math.floor(m.spawn.y)];
    for (let i = 1; i <= 9; i++) assert.equal(row[Math.floor(m.spawn.x) + i], 0);
  }
  for (const m of demolition) {
    const row = m.grid[Math.floor(m.spawn.y)];
    assert.ok(row.slice(Math.floor(m.spawn.x), Math.floor(m.enemy.x)).some(Boolean));
    assert.deepEqual(Array.from(m.sites, p => p.name), ['A', 'B']);
    const start = cell(m, m.spawn), end = cell(m, m.enemy);
    const targets = [end, ...m.sites.map(p => cell(m, p))];
    // Any single extra obstacle must leave a route between the other objectives.
    for (const blocked of flood(m, start)) {
      const open = flood(m, blocked === start ? end : start, blocked);
      for (const target of targets) {
        if (blocked !== target) assert.ok(open.has(target), m.name + ' blocked ' + blocked);
      }
    }
  }
});

function checkSpawns(s) {
  const m = s.map, occupied = new Set();
  for (const a of s.units) {
    const key = cell(m, a);
    assert.equal(m.grid[Math.floor(a.y)][Math.floor(a.x)], 0, m.name);
    assert.ok(!occupied.has(key), m.name + ' 重复出生格 ' + key);
    occupied.add(key);
  }
}

test('八张生存地图中等首批两名小兵可逐一瞄准，随机增援和生化开局无重叠', () => {
  for (const m of survival) {
    for (let seed = 0; seed < 16; seed++) {
      const s = Sim.create('survival', m.id, 5, 'attack', seed);
      const p = s.player;
      assert.equal(s.actors.length,0);
      assert.equal(s.arrivals.filter(a=>a.warning).length,2);
      Sim.step(s,{},1.2);
      assert.equal(s.actors.length,2);
      checkSpawns(s);
      for (const a of s.actors.slice(0, 2)) {
        p.a = Math.atan2(a.y - p.y, a.x - p.x);
        p.pitch = Sim.aimAt(s, a, 'body');
        assert.equal(Sim.target(s), a, m.name);
      }
      const h = Sim.create('bio', m.id, 12, 'attack', seed);
      assert.equal(h.units.length, 12);
      checkSpawns(h);
      Sim.step(h, {}, 10);
      assert.equal(h.units.filter(a => a.kind === 'mother').length, 2);
    }
    const s = Sim.create('survival', m.id, 5, 'attack', 71);
    // 每一格都能供第 40 波不可能首批 52 名敌人刷新，避免玩家贴边时随机抽空。
    for (const pos of s.cells) {
      const capacity = s.cells.filter(q => {
        const d = Math.hypot(q.x - pos.x, q.y - pos.y);
        return d >= 6 && d <= 18;
      }).length;
      assert.ok(capacity >= 52, m.name);
    }
    for (let wave = 2; wave <= 20; wave++) {
      require('./fixture20.cjs').deploy(s);
      for (const a of s.actors) a.dead = true;
      Sim.step(s, {}, 1 / 60);
      assert.ok(Sim.closeShop(s));
      Object.assign(s.player, s.cells[wave * 47 % s.cells.length]);
      Sim.step(s, {}, 3);
      assert.equal(s.wave, wave);
      require('./fixture20.cjs').deploy(s);
      assert.equal(s.actors.length, Sim.roster(wave,s.difficulty).length);
      checkSpawns(s);
    }
  }
});

test('六张爆破图攻防双方 20v20 购买期有出发通道、出生光幕和独立站位', () => {
  for (const m of demolition) for (const side of ['attack', 'defend']) {
    const s = Sim.create('bomb', m.id, 20, side, 71);
    assert.equal(s.units.length, 40);
    checkSpawns(s);
    for (const a of s.units) {
      const attack = a.team === s.attack, base = attack ? m.spawn : m.enemy;
      const front = (a.x - base.x) * (attack ? 1 : -1);
      assert.ok(front + a.radius < 4.5, m.name);
      if (front > 0) assert.ok(Math.abs(a.y - base.y) >= Math.max(1, front * .85), m.name);
    }
    assert.deepEqual(Array.from(s.barriers), [8, m.w - 8]);
    Sim.step(s, { forward: 1, jump: true }, 9);
    const gate = side === 'attack' ? 8 - s.player.radius : m.w - 8 + s.player.radius;
    assert.ok(Math.abs(s.player.x - gate) < 1e-6, m.name);
    Sim.step(s, {}, 1);
    assert.equal(s.phase, 'fight');
    assert.equal(s.barriers, null);
    Sim.step(s, { forward: 1 }, .2);
    assert.ok((s.player.x - gate) * (side === 'attack' ? 1 : -1) > .35);
  }
});

test('新场景拥有独立的天空、地面、墙面配色及四向通行格局', () => {
  const palette = cv => Array.from(cv.palette).sort().join(',');
  const maps = Object.values(Maps);
  for (const signature of [
    m => palette(Textures.sky(m.id)),
    m => palette(Textures.floor(m.id)),
    m => palette(Textures.get(m.id, 1)),
    m => m.grid.flat().map(Number).map(k => k ? '#' : '.').join('')
  ]) assert.equal(new Set(maps.map(signature)).size, maps.length);
  for (const m of [Maps.ruins, Maps.orbit, Maps.rail, Maps.sugar]) {
    m.sites.forEach((point, i) => {
      const x = Math.floor(point.x), y = Math.floor(point.y);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        assert.equal(m.grid[y + dy][x + dx], 0, m.name + ' 安拆范围被挡');
      }
      assert.equal(m.grid[y][x - 3], 7 + i);
    });
  }
});

test('每种墙面、地板、远景按规格绘制、无透明缺口并复用缓存', () => {
  function check(fn, w, h) {
    const canvas = fn();
    assert.equal(fn(), canvas);
    assert.equal(canvas.width, w);
    assert.equal(canvas.height, h);
    assert.equal(canvas.filled.indexOf(0), -1);
  }
  for (const m of Object.values(Maps)) {
    check(() => Textures.sky(m.id), 640, 160);
    check(() => Textures.floor(m.id), 64, 64);
    for (const k of new Set(m.grid.flat())) {
      if (!k) continue;
      check(() => Textures.get(m.id, k), 64, 64);
      const h = Textures.height(m.id, k);
      assert.ok(h >= .4 && h <= 2);
    }
  }
});
