const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Only record opaque coverage. Pixel alignment and transparency matter when
// the ray caster copies whole texels without compositing.
function createElement(tag) {
  assert.equal(tag, 'canvas');
  return {
    getContext(type) {
      assert.equal(type, '2d');
      const { width, height } = this;
      const filled = this.filled = new Uint8Array(width * height);
      return {
        fillRect(x, y, w, h) {
          assert.ok([x, y, w, h].every(Number.isInteger));
          assert.match(this.fillStyle, /^(#[a-f\d]{6}([a-f\d]{2})?|rgb\(\d+,\d+,\d+\))$/i);
          if (this.fillStyle.startsWith('#') && this.fillStyle.length === 9) return;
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
const src = fs.readFileSync(path.join(__dirname, '..', 'game', 'maps.js'), 'utf8');
vm.runInNewContext(src, scope, { filename: 'maps.js' });
const { Maps, Textures } = scope.window;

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

test('四张地图闭合，出生点、全部空地和目标四向连通', () => {
  assert.deepEqual(Object.keys(Maps).sort(), ['dock', 'isle', 'mill', 'town']);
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
  for (const m of [Maps.dock, Maps.town]) {
    assert.equal(m.spawn.a, 0);
    const row = m.grid[Math.floor(m.spawn.y)];
    for (let i = 1; i <= 9; i++) assert.equal(row[Math.floor(m.spawn.x) + i], 0);
  }
  for (const m of [Maps.mill, Maps.isle]) {
    const row = m.grid[Math.floor(m.spawn.y)];
    assert.ok(row.slice(Math.floor(m.spawn.x), Math.floor(m.enemy.x)).some(Boolean));
    assert.deepEqual(Array.from(m.sites, p => p.name), ['A', 'B']);
    const start = cell(m, m.spawn), end = cell(m, m.enemy);
    const targets = [end, ...m.sites.map(p => cell(m, p))];
    // Any single extra obstacle must leave a route between the other objectives.
    for (const blocked of flood(m, start)) {
      if (blocked === start) continue;
      const open = flood(m, start, blocked);
      for (const target of targets) {
        if (blocked !== target) assert.ok(open.has(target), m.name + ' blocked ' + blocked);
      }
    }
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
      assert.ok(h >= 1 && h <= 2);
    }
  }
});
