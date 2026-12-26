// Original battlefields. Coordinates in each block are [tile, x, y, width, height].
(function (global) {
  'use strict';

  function arena(id, name, w, h, sites, blocks) {
    const grid = Array.from({ length: h }, (_, y) =>
      Array.from({ length: w }, (v, x) => x && y && x < w - 1 && y < h - 1 ? 0 : 1));
    blocks.forEach(([tile, x, y, width = 1, height = 1]) => {
      for (let j = y; j < y + height; j++) {
        for (let i = x; i < x + width; i++) grid[j][i] = tile;
      }
    });
    return {
      id, name, w, h, grid,
      spawn: { x: 3.5, y: h / 2, a: 0 },
      enemy: { x: w - 3.5, y: h / 2, a: Math.PI },
      sites: sites.map(([x, y], i) => ({ x: x + 0.5, y: y + 0.5, name: i ? 'B' : 'A' }))
    };
  }

  const Maps = {
    // Loading bays, cross-cut lanes and staggered container stacks.
    dock: arena('dock', '工业区', 25, 21, [[18, 4], [17, 16]], [
      [6, 0, 3, 1, 3], [6, 0, 14, 1, 3], [6, 24, 6, 1, 3], [6, 24, 15, 1, 3],
      [6, 6, 0, 3], [2, 16, 0, 4], [6, 11, 20, 3], [2, 18, 20, 2],
      [3, 3, 3, 3], [4, 5, 4], [2, 9, 2, 2, 3], [4, 13, 3],
      [6, 15, 4, 2, 3], [3, 20, 3, 2, 2], [4, 19, 7],
      [3, 6, 6, 2, 3], [9, 7, 8], [4, 8, 8], [5, 11, 7, 2], [4, 2, 7],
      [2, 14, 9, 2, 2], [4, 13, 10], [3, 18, 10, 2, 3],
      [4, 7, 12], [2, 8, 12, 3, 2], [5, 13, 13], [4, 22, 13],
      [5, 4, 15, 2], [6, 7, 16, 2, 2], [3, 12, 16, 3, 2],
      [4, 17, 14], [5, 18, 17, 2], [2, 21, 16, 2]
    ]),

    // A market square surrounded by residential courtyards.
    town: arena('town', '居民小区', 25, 21, [[18, 4], [18, 16]], [
      [2, 0, 6, 1, 4], [3, 0, 14, 1, 2], [3, 24, 3, 1, 4], [2, 24, 12, 1, 3],
      [3, 6, 0, 4], [2, 14, 0, 2], [2, 11, 20, 4], [3, 19, 20, 3],
      [4, 3, 3, 2, 2], [1, 5, 4, 2], [2, 9, 3, 3, 2], [5, 12, 3],
      [3, 16, 2, 1, 4], [1, 19, 4, 3], [4, 20, 5],
      [2, 6, 7, 3, 2], [6, 7, 8], [5, 10, 7], [1, 13, 7, 2], [3, 18, 8, 3, 2],
      [4, 13, 10, 2, 2], [1, 15, 11], [5, 2, 13], [1, 6, 12, 2], [5, 7, 12],
      [3, 8, 12, 2, 3], [2, 18, 12, 2, 2], [5, 22, 13],
      [2, 3, 16, 3, 2], [1, 9, 17, 2], [5, 12, 15],
      [3, 14, 15, 2, 3], [4, 20, 16, 2], [1, 19, 17, 3]
    ]),

    // Short angles through the workshop; two bypasses lead into each courtyard.
    mill: arena('mill', '雾隐工坊', 31, 23, [[22, 4], [20, 18]], [
      [2, 0, 3, 1, 4], [3, 0, 16, 1, 4], [3, 30, 5, 1, 4], [2, 30, 15, 1, 4],
      [2, 8, 0, 4], [3, 17, 0, 2], [2, 12, 22, 3], [3, 25, 22, 3],
      [4, 3, 3, 2, 2], [1, 5, 3, 3], [3, 10, 3, 2, 5], [5, 9, 7],
      [1, 14, 2, 3], [2, 15, 3, 2, 2], [3, 19, 4, 2, 3], [7, 20, 4],
      [4, 23, 1, 2, 2], [5, 24, 5], [2, 26, 4, 2, 3],
      [2, 6, 6, 2, 4], [4, 4, 7, 2], [5, 8, 9], [5, 14, 7],
      [3, 16, 8, 3, 2], [4, 22, 8, 2, 3], [5, 26, 9],
      [4, 11, 10, 2, 3], [6, 11, 11], [5, 13, 12], [3, 17, 12, 2, 2], [5, 18, 11],
      [3, 6, 13, 4, 2], [2, 7, 13, 2], [1, 6, 15, 1, 2], [2, 12, 15, 3, 2], [5, 15, 16],
      [2, 21, 13, 3, 2], [4, 25, 13, 1, 3], [5, 27, 14],
      [2, 3, 18, 2, 2], [4, 8, 17, 2, 3], [5, 12, 19], [1, 13, 19, 3],
      [3, 17, 17, 2, 2], [8, 18, 18], [5, 22, 17], [4, 23, 19, 2, 2],
      [3, 27, 18, 2, 2]
    ]),

    // Wider sightlines, paired beach huts and a central customs house.
    isle: arena('isle', '晴风群岛', 35, 25, [[24, 5], [22, 19]], [
      [3, 0, 4, 1, 3], [2, 0, 16, 1, 4], [2, 34, 4, 1, 3], [4, 34, 16, 1, 3],
      [4, 6, 0, 2], [3, 17, 0, 3], [3, 9, 24, 3], [2, 25, 24, 2],
      [3, 4, 3, 2, 3], [1, 6, 5, 2], [4, 10, 3, 3], [5, 13, 3],
      [2, 16, 4, 3, 3], [4, 22, 2, 2, 2], [7, 23, 3], [5, 26, 5],
      [3, 29, 4, 2, 3], [2, 7, 8, 2, 3], [3, 7, 10], [5, 10, 9], [3, 13, 9, 2, 2],
      [5, 20, 8], [1, 23, 8, 3], [4, 26, 8, 2, 3], [5, 30, 10],
      [5, 11, 12], [4, 16, 11, 3, 3], [1, 19, 13, 2], [2, 23, 11, 2, 3],
      [4, 6, 14, 2, 2], [3, 7, 14], [1, 8, 14, 2], [2, 12, 15, 2, 3], [5, 14, 16],
      [5, 28, 14], [3, 29, 16, 2, 2], [5, 5, 19],
      [3, 7, 19, 3, 2], [1, 14, 20, 3], [4, 18, 17, 2, 3], [8, 19, 19],
      [3, 22, 16, 2, 2], [5, 24, 20], [2, 26, 18, 2, 3], [4, 31, 20, 2]
    ])
  };
  global.Maps = Maps;

  // Pixel primitives. Build once: no font, image, random or network dependency at runtime.
  const cache = Object.create(null);
  function painted(key, width, height, draw) {
    if (cache[key]) return cache[key];
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    let seed = 93231;
    function dice(n) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return Math.floor((seed / 4294967296) * n);
    }
    function box(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
    }
    function line(x1, y1, x2, y2, color, size = 1) {
      const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
      for (let i = 0; i <= steps; i++) {
        box(Math.round(x1 + (x2 - x1) * i / steps), Math.round(y1 + (y2 - y1) * i / steps), size, size, color);
      }
    }
    function oval(x, y, w, h, color) {
      for (let i = -h; i <= h; i++) {
        const dx = Math.round(w * Math.sqrt(1 - i * i / (h * h)));
        box(x - dx, y + i, dx * 2 + 1, 1, color);
      }
    }
    function stamp(x, y, px, rows, color) {
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          if (row[i] === '#') box(x + i * px, y + j * px, px, px, color);
        }
      });
    }
    draw({ box, line, oval, stamp, dice });
    cache[key] = canvas;
    return canvas;
  }

  const heights = {
    dock: [0, 1.08, 1.28, 1.28, 1, 1, 1.85, 1, 1, 1.28],
    town: [0, 1, 1.92, 1.82, 1.31, 1.06, 1.92],
    mill: [0, 1.02, 1.8, 1.55, 1.2, 1, 1.2, 1.55, 1.55],
    isle: [0, 1, 1.58, 1.7, 1.3, 1, 1, 1.3, 1.3]
  };

  global.Textures = {
    height(id, tile) { return heights[id][tile] || 1; },
    get(id, tile) {
      return painted(id + tile, 64, 64, p => {
        if (tile === 7 || tile === 8) site(p, tile);
        else if (id === 'dock') dock(p, tile);
        else if (id === 'town') town(p, tile);
        else if (id === 'mill') mill(p, tile);
        else isle(p, tile);
        p.box(0, 60, 64, 4, '#102c562d');
        p.box(0, 63, 64, 1, '#152c5280');
      });
    },
    floor(id) { return painted(id + 'floor', 64, 64, p => ground(p, id)); },
    sky(id) { return painted(id + 'sky', 640, 160, p => sky(p, id)); }
  };

  const ink = '#16345b';
  const cream = '#fff7d4';
  const paw = ['.##..##.', '.##..##.', '........', '#..##..#', '#.####.#', '.######.', '.##..##.'];
  const cat = ['##.....##','###...###','#########','#########','#.#####.#','#.#####.#','#########','.#######.'];
  function site({box, stamp}, tile) {
    const a = tile === 7;
    const glyph = a ? ['.###.', '##.##', '#...#', '#####', '#...#', '#...#'] :
      ['####.', '#...#', '####.', '#...#', '#...#', '####.'];
    box(0, 0, 64, 64, ink);
    box(2, 2, 60, 60, a ? '#ff6851' : '#19cfc9');
    box(4, 4, 56, 56, a ? '#d64444' : '#2189b9');
    box(6, 6, 52, 52, a ? '#f6593e' : '#1da9c0');
    stamp(19, 19, 6, glyph, '#19365955');
    stamp(17, 15, 6, glyph, cream);
    for (let i = 10; i < 56; i += 8) box(i, 8, 6, 2, cream);
    for (let i = 10; i < 56; i += 8) box(i, 55, 6, 2, cream);
  }

  function crate({box, line, dice}, blue) {
    const [shadow, plank, side, trim, light] = blue ?
      ['#174466','#388aae','#56b4cf','#70d8df','#b1f9ea'] :
      ['#914339','#e37830','#f49835','#ffbb41','#ffe182'];
    box(0, 0, 64, 64, ink);
    box(1, 1, 62, 62, shadow);
    for (let i = 0; i < 6; i++) {
      const x = 8 + i * 8;
      box(x, 9, 7, 47, plank);
      box(x, 11, 7, 45, side);
      box(x, 11, 1, 45, trim);
      for (let j = 0; j < 6; j++) box(x + dice(6), 10 + dice(39), 1, dice(5) + 2, j % 2 ? trim : plank);
    }
    [false, true].forEach(reverse => {
      const a = reverse ? 49 : 7;
      const b = reverse ? 7 : 49;
      line(7, a + 2, 49, b + 2, shadow, 7);
      line(7, a, 49, b, trim, 7);
      line(8, a, 50, b, light, 2);
    });
    [2, 56].forEach(x => {
      box(x, 2, 6, 60, trim);
      box(x, 2, 1, 60, light);
      box(2, x, 60, 6, trim);
      box(2, x, 60, 1, light);
    });
    [1, 54].forEach(x => [1, 54].forEach(y => {
      box(x, y, 9, 9, ink);
      box(x + 1, y, 7, 8, '#416484');
      box(x + 1, y, 7, 2, '#90baca');
      box(x + 3, y + 3, 3, 3, ink);
      box(x + 3, y + 3, 2, 2, '#d0ede3');
    }));
  }

  function dock(p, tile) {
    const { box, line, stamp, dice } = p;
    if (tile === 4 || tile === 5) return crate(p, tile === 5);
    if (tile === 6) return factory(p);
    if (tile === 1) {
      box(0, 0, 64, 64, '#6585a7');
      for (let x = 0; x < 64; x += 16) {
        box(x, 0, 2, 64, '#456288');
        box(x + 2, 0, 2, 64, '#91acc0');
        box(x + 4, 0, 4, 64, '#7695b2');
        box(x + 5, 6, 2, 2, '#50628d');
        box(x + 5, 55, 2, 2, '#50628d');
      }
      box(0, 0, 64, 4, ink);
      box(0, 0, 64, 2, '#d2effb');
      box(0, 12, 64, 13, ink);
      for (let x = 0; x < 72; x += 16) line(x, 21, x + 7, 14, '#ffbd27', 3);
      box(0, 59, 64, 5, '#38567b');
      return;
    }
    const [deep, dark, main, high] = tile === 2 ?
      ['#973344','#cc3737','#fa573b','#ff9461'] :
      ['#123d77','#145caa','#1e8de0','#59c6fd'];
    box(0, 0, 64, 64, ink);
    box(1, 1, 62, 62, deep);
    box(3, 4, 58, 55, main);
    for (let x = 5; x < 60; x += 8) {
      box(x, 5, 5, 53, dark);
      box(x, 5, 2, 53, deep);
      box(x + 5, 5, 1, 53, high);
      box(x + 2, 56, 3, 2, high);
    }
    [1, 59].forEach(y => {
      box(2, y, 60, 3, main);
      box(2, y, 60, 1, high);
      [1, 58].forEach(x => {
        box(x, y, 5, 4, deep);
        box(x + 1, y + 1, 3, 2, ink);
      });
    });
    for (let i = 0; i < 22; i++) box(3 + dice(56), 50 + dice(9), 2, 2, deep);
    if (tile === 3) {
      box(12, 16, 40, 31, '#185690d9');
      box(13, 17, 38, 1, '#b9eafa');
      box(13, 45, 38, 1, '#b9eafa');
      stamp(19, 19, 3, cat, cream);
      box(31, 36, 3, 2, '#ef7656');
    } else if (tile === 9) {
      for (const x of [11, 47]) {
        box(x, 4, 5, 55, ink);
        box(x + 1, 4, 3, 55, '#869dc6');
        box(x + 1, 4, 1, 55, cream);
        for (const y of [8, 38]) box(x - 1, y, 7, 3, ink);
      }
      box(19, 13, 24, 17, '#225790');
      stamp(21, 15, 2, ['###.###.##','#.#...#..#','#.#.###.##','#.#.#....#','###.###.##'], cream);
      box(25, 37, 11, 5, '#ffd437');
    } else {
      for (let i = 0; i < 3; i++) {
        line(13 + i * 13, 23, 21 + i * 13, 31, cream, 4);
        line(21 + i * 13, 31, 13 + i * 13, 39, cream, 4);
      }
    }
    box(44, 48, 13, 7, cream);
    for (let x = 45; x < 56; x += 2) box(x, 49, 1, dice(3) + 3, ink);
  }

  function factory({box, line}) {
    box(0, 0, 64, 64, '#ffe2b7');
    box(0, 0, 64, 6, '#db4f37');
    box(0, 0, 64, 2, '#ff9b54');
    box(0, 6, 64, 2, '#ac7781');
    box(0, 31, 64, 33, '#639bb6');
    box(0, 28, 64, 3, '#1187b1');
    for (let x = 4; x < 60; x += 14) {
      box(x, 11, 13, 11, ink);
      box(x + 1, 13, 11, 8, '#4296c9');
      line(x + 8, 13, x + 1, 20, '#82d5e3');
      box(x + 1, 16, 11, 1, ink);
    }
    box(8, 26, 48, 38, ink);
    for (let y = 29; y < 64; y += 3) {
      box(11, y, 42, 2, '#587397');
      box(11, y, 42, 1, '#a3bcc6');
    }
    for (let x = 8; x < 56; x += 8) line(x, 29, x + 3, 26, '#ffbc2e', 2);
  }

  function ground({box, stamp, dice}, id) {
    const floorColors = {
      dock: ['#cddde1', '#c3d5db', '#a7bfca', '#f0f4ee'],
      town: ['#f2d4ad', '#f5dcb9', '#ddb999', '#fff2cc'],
      mill: ['#b6ced0', '#bfd4d4', '#9bb6bc', '#dbe1d7'],
      isle: ['#ffe5a6', '#fbdc96', '#eec583', '#fff2bd']
    };
    const [bg, alt, shadow, light] = floorColors[id];
    box(0, 0, 64, 64, bg);
    if (id !== 'isle') {
      const wide = id === 'dock' ? 64 : 32;
      const tall = id === 'dock' ? 64 : 16;
      for (let y = 0; y < 64; y += tall) {
        const offset = y % (2 * tall) ? -16 : 0;
        for (let x = offset; x < 64; x += wide) {
          box(x, y, wide, tall, shadow);
          box(x + 1, y + 1, wide - 1, tall - 1, light);
          box(x + 2, y + 2, wide - 2, tall - 2, (x + y) % 64 ? bg : alt);
        }
      }
    }
    for (let i = 0; i < 58; i++) {
      const x = dice(64);
      const y = dice(64);
      box(x, y, dice(4) + 1, 1, i % 4 ? alt : light);
      if (i % 7 === 0) box(x + 1, y + 1, 2, 1, shadow);
    }
    if (id === 'dock') {
      [5, 58].forEach(x => [5, 58].forEach(y => {
        box(x, y, 2, 3, light);
        box(x, y, 2, 2, shadow);
      }));
      box(26, 2, 12, 2, light);
      box(26, 2, 12, 1, '#9eb3be');
    } else if (id === 'isle') {
      for (let i = 0; i < 10; i++) {
        const x = dice(62);
        const y = dice(62);
        box(x, y, 7, 1, alt);
        box(x + 5, y - 1, 8, 2, alt);
        box(x + 7, y - 2, 4, 1, light);
      }
      stamp(18, 39, 1, ['..#..', '#####', '.###.', '.#.#.'], '#efbd77');
    } else {
      stamp(9, 7, 1, ['.#.#.', '.###.', '..#..'], id === 'town' ? '#e9a286' : '#d09d7e');
    }
  }

  function cloud(p, x, y, scale) {
    const {box, oval} = p;
    const lobes = [[-24, 0, 12, 3], [-15, -2, 9, 5], [-10, -6, 7, 6], [-2, -7, 9, 10],
      [7, -3, 6, 6], [14, -5, 7, 6], [21, 0, 8, 4], [28, 1, 10, 2]];
    for (const cx of [x - 640, x, x + 640]) {
      if (cx < -40 * scale || cx > 640 + 40 * scale) continue;
      for (const [dx, dy, rx, ry] of lobes) {
        oval(cx + dx * scale, y + dy * scale, rx * scale, ry * scale, '#9ee0fb');
        oval(cx + (dx - 1) * scale, y + (dy - 2) * scale, rx * scale, ry * scale, '#fff6d4');
        oval(cx + (dx - 2) * scale, y + (dy - 3) * scale, (rx - 1) * scale, (ry - 1) * scale, '#fffef3');
      }
      box(cx - 17 * scale, y + scale, 37 * scale, 3 * scale, '#c4ecff');
      box(cx - 37 * scale, y + 3 * scale, 24 * scale, scale, '#f7fff9');
      box(cx + 16 * scale, y + 6 * scale, 12 * scale, scale, '#d6f6fe');
    }
  }

  function ridge({box, dice}, y, peak, period, main, shade) {
    for (let x = 0; x < 640; x += 2) {
      const a = x * Math.PI * 2 / 640;
      const wave = Math.cos(period * a + 0.8) * 0.5 + Math.sin((period + 3) * a) * 0.32 +
        Math.cos((period + 11) * a) * 0.16;
      const top = Math.round(y + wave * peak) + dice(3);
      box(x, top, 2, 160 - top, main);
      if (Math.cos((period + 3) * a) < 0) box(x, top, 2, dice(3) + 3, shade);
    }
  }

  function sky(p, id) {
    const {box, oval, line, stamp, dice} = p;
    const coastal = id === 'dock' || id === 'isle';
    const top = id === 'mill' ? [76, 162, 232] : [0, 177, 249];
    const bottom = id === 'mill' ? [255, 235, 207] : [177, 243, 253];
    for (let y = 0; y < 160; y += 4) {
      const rgb = top.map((v, i) => Math.round(v + (bottom[i] - v) * y / 156));
      box(0, y, 640, 4, 'rgb(' + rgb.join(',') + ')');
    }
    const sun = id === 'mill' ? 12 : 62;
    const level = id === 'mill' ? 78 : 54;
    // The panoramic projection samples more vertical than horizontal texels.
    for (const x of [sun, sun + 640]) {
      oval(x, level, 17, 32, '#fff9bc1e');
      oval(x, level, 12, 23, '#fff9bc4a');
      oval(x, level, 9, 17, '#ffe693');
      oval(x, level - 2, 9, 15, '#fffdd9');
    }
    [[612,82,1],[124,95,2],[221,62,1],[324,86,2],[406,51,1],[491,97,2],
      [551,48,1],[51,104,1],[252,100,1],[385,117,1]].forEach(c => cloud(p, c[0], c[1], c[2]));
    ridge(p, 125, id === 'mill' ? 39 : 25, 5, '#64c0e6', '#98def4');
    ridge(p, 137, 16, 7, id === 'mill' ? '#699bc4' : '#36a4d6', '#54b4d3');
    ridge(p, 146, 11, 9, id === 'mill' ? '#477ba0' : '#2987b0', '#50b6ad');
    if (coastal) {
      box(0, 147, 640, 13, '#149dd7');
      box(0, 146, 640, 1, '#e6ffff');
      for (let i = 0; i < 120; i++) box(dice(637), 147 + dice(13), 1 + dice(10), 1, i % 4 ? '#47cedd' : '#effffd');
    }
    if (id === 'dock') {
      [[579, 71], [91, 104], [180, 98], [290, 81], [419, 106]].forEach(pair => crane(p, pair[0], pair[1]));
      [33, 229, 337, 502].forEach(x => {
        box(x, 111, 3, 47, '#38678a');
        box(x - 6, 106, 15, 10, '#295175');
        for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) box(x - 4 + 4 * i, 108 + 4 * j, 3, 2, '#fff7bd');
      });
    } else {
      skyline(p, id);
    }
    for (const [x, y] of [[12,63],[23,60],[4,69],[153,51],[243,80],[259,85],[489,52],[456,42]]) {
      const gull = ['###....##', '..##.##..', '....#....'];
      const yy = x < 40 && !coastal ? y - 25 : y;
      stamp(x, yy + 1, 1, gull, '#1880b5');
      stamp(x, yy, 1, gull, '#ffffff');
    }
  }

  function crane({box, line}, x, y) {
    const dark = '#963956', orange = '#ff7335', gold = '#ffc243';
    [-15, 10].forEach(dx => {
      box(x + dx, y + 19, 7, 160 - y, dark);
      box(x + dx + 1, y + 19, 4, 160 - y, orange);
      box(x + dx + 1, y + 25, 2, 160 - y, gold);
    });
    line(x - 9, y + 24, x + 9, y + 49, dark, 2);
    line(x + 8, y + 24, x - 9, y + 49, dark, 2);
    for (const side of [-1, 1]) {
      line(x, y, x + side * 13, y + 20, dark, 3);
      line(x, y, x + side * 13, y + 20, orange, 2);
      line(x, y + 2, x + side * 36, y + 20, dark);
      line(x, y + 3, x + side * 36, y + 21, orange);
    }
    box(x - 3, y, 8, 4, orange);
    box(x - 2, y, 5, 2, gold);
    box(x - 37, y + 19, 76, 7, dark);
    box(x - 36, y + 19, 74, 5, orange);
    box(x - 36, y + 19, 74, 2, gold);
    for (let i = -32; i <= 34; i += 10) box(x + i, y + 20, 2, 4, '#e14434');
    box(x + 20, y + 24, 13, 4, ink);
    [22, 30].forEach(dx => box(x + dx, y + 28, 1, 12, ink));
    box(x + 16, y + 40, 20, 10, ink);
    for (let i = 0; i < 6; i++) box(x + 17 + i * 3, y + 41, 2, 8, '#3781c9');
  }

  function skyline(p, id) {
    const {box, line, oval, dice} = p;
    if (id === 'isle') {
      for (const x of [599, 212, 398]) {
        box(x - 10, 142, 21, 6, '#599ca0');
        box(x - 7, 108, 15, 36, cream);
        box(x - 7, 119, 15, 9, '#ff6047');
        box(x - 9, 102, 19, 6, ink);
        box(x - 6, 95, 13, 10, '#198cb2');
        box(x - 4, 97, 9, 6, '#fff7af');
        box(x, 95, 1, 10, '#32729c');
        for (let i = 0; i < 8; i++) box(x - i, 88 + i, i * 2 + 1, 1, '#fc5445');
        box(x, 83, 1, 6, '#3474a2');
        box(x + 1, 83, 5, 3, '#fc6944');
      }
      [[31, 85], [150, 113], [286, 71], [343, 115], [473, 103], [535, 72]].forEach(([x,y]) => {
        line(x, y, x + 9, y + 22, '#70435d', 5);
        line(x + 9, y + 22, x + 12, 158, '#70435d', 6);
        line(x, y, x + 8, y + 22, '#b3735a', 3);
        line(x + 9, y + 22, x + 12, 158, '#b3735a', 3);
        for (const [dx, dy] of [[-28, 7], [-9, -21], [-22, 22], [25, -2], [21, 17], [14, -19]]) {
          for (let i = 0; i <= 16; i++) {
            const t = i / 16, wave = Math.sin(Math.PI * t);
            const xx = x + Math.round(t * dx), yy = y + Math.round(t * dy - 9 * wave);
            const n = Math.round(wave * 7);
            box(xx, yy, n + 2, n + (i % 3 ? 4 : 0), '#047c72');
            box(xx, yy, n + 2, n + 1, dy > 9 ? '#25ae76' : '#18b779');
            box(xx, yy, n + 2, 2, '#a8db42');
          }
        }
      });
      return;
    }
    if (id === 'mill') {
      for (const x of [607, 194, 311, 455]) {
        const base = 69 + dice(23);
        box(x, base - 13, 2, 15, '#285876');
        oval(x, base - 6, 3, 4, '#ffbd55');
        for (let i = 0; i < 5; i++) {
          const y = base + i * 15, half = 10 + 3 * i;
          box(x - half, y + 7, 2 * half + 1, 14, '#b15358');
          for (let j = -half + 3; j < half; j += 5) box(x + j, y + 10, 3, 6, '#ffd487');
          for (let j = 0; j <= 8; j++) {
            const w = Math.round((half + 7) * j / 8);
            box(x - w, y + j, 2 * w + 1, 2, '#1f5970');
          }
          for (const dir of [-1, 1]) {
            line(x, y, x + dir * half, y + 6, '#3f99a1', 2);
            line(x + dir * half, y + 6, x + dir * (half + 6), y + 3, '#3f99a1', 2);
          }
        }
      }
      for (const x of [43, 129, 228, 370, 501, 542]) {
        box(x, 115, 6, 45, '#6c4564');
        line(x + 1, 134, x - 13, 113, '#6c4564', 4);
        line(x + 2, 124, x + 15, 112, '#6c4564', 3);
        for (let i = 0; i < 15; i++) {
          const xx = x + dice(34) - 17, yy = 91 + dice(22);
          oval(xx, yy + 4, 11, 8, '#c85777');
          oval(xx, yy, 10, 7, '#ff8892');
          oval(xx - 2, yy - 3, 8, 4, '#ffb4af');
        }
      }
      return;
    }
    for (let x = 0; x < 640; x += 32) {
      const y = 104 + dice(36);
      box(x, y, 33, 160 - y, '#8bcdea');
      box(x - 2, y, 6, 160 - y, '#6bafda');
      box(x + 10, y - 5, 12, 5, '#85c1e6');
      box(x + 12, y - 10, 1, 6, '#70b6de');
      for (let i = 0; i < 4; i++) {
        for (let j = y + 4; j < 160; j += 9) box(x + 6 + i * 6, j, 4, 5, '#65a8d7');
      }
    }
    for (const x of [597, 27, 220, 377, 500]) {
      const y = x === 27 ? 62 : 54 + dice(26);
      oval(x, y, 9, 15, '#f85052');
      oval(x, y, 5, 15, cream);
      oval(x, y, 2, 15, '#ff9c38');
      line(x - 5, y + 11, x - 2, y + 21, '#784850');
      line(x + 5, y + 11, x + 2, y + 21, '#784850');
      box(x - 2, y + 21, 5, 6, '#995248');
      box(x - 2, y + 21, 5, 2, '#ffcf61');
    }
  }

  function roof({box}, teal) {
    const [shade, mid, lit] = teal ? ['#19425c','#206684','#4095a6'] : ['#983b4b','#e65736','#ff9962'];
    box(0, 0, 64, 10, shade);
    for (let x = 0; x < 64; x += 8) {
      box(x + 1, 0, 7, 7, mid);
      box(x + 1, 0, 3, 7, lit);
      box(x, 3, 8, 1, shade);
      box(x + 2, 6, 6, 2, mid);
      box(x + 2, 6, 4, 1, lit);
    }
    box(0, 10, 64, 3, '#63375545');
  }

  function windowPane({box, line}, x, y, w, h) {
    box(x - 1, y - 1, w + 2, h + 3, '#9d6870');
    box(x, y, w, h, ink);
    box(x + 1, y + 1, w - 2, h - 2, '#20669a');
    box(x + 1, y + 4, w - 2, h - 5, '#2a94bf');
    line(x + 6, y + 2, x + 1, y + 7, '#67cce4');
    line(x + 10, y + 2, x + 2, y + 10, '#67cce4', 2);
    box(x + w / 2 - 1, y, 2, h, ink);
    box(x - 2, y + h, w + 4, 2, cream);
  }

  function flowers({box, dice}, x, y, width) {
    box(x, y, width, 6, '#ac4144');
    box(x + 1, y, width - 2, 4, '#f47c40');
    box(x - 1, y, width + 2, 2, '#ffb65e');
    box(x, y - 3, width, 3, '#11756b');
    for (let i = 0; i < width; i += 2) {
      const leaf = y - dice(5) - 4;
      box(x + i, leaf, 2, y - leaf - 1, '#4eb453');
      box(x + i, leaf, 1, 3, '#addb4e');
      if (i % 4 === 0) {
        box(x + i, leaf - 1, 2, 2, i % 8 ? '#ff5b65' : '#fff1b1');
      }
    }
  }

  function shop(p, red) {
    const {box, stamp} = p;
    const [shadow, main, hi] = red ?
      ['#ad3b54','#fb5f51','#ff9173'] : ['#22668e','#0cb8b1','#7fe4c9'];
    box(0, 0, 64, 64, '#ffe8bb');
    box(0, 0, 64, 11, shadow);
    box(0, 1, 64, 8, main);
    box(0, 1, 64, 1, hi);
    stamp(28, 2, 1, paw, cream);
    box(0, 22, 64, 42, '#df9463');
    box(1, 22, 62, 34, '#ffe1a5');
    windowPane(p, 5, 26, 32, 23);
    windowPane(p, 42, 27, 16, 33);
    box(44, 48, 12, 11, shadow);
    box(45, 49, 10, 9, main);
    box(44, 44, 3, 2, '#ffc134');
    flowers(p, 8, 48, 24);
    for (let i = 0; i < 8; i++) {
      const x = i * 8;
      const odd = i % 2;
      box(x, 10, 8, 12, odd ? main : cream);
      box(x, 10, 8, 3, odd ? hi : '#fffde3');
      box(x, 20, 8, 3, odd ? shadow : '#f9ce95');
      box(x + 1, 23, 6, 2, odd ? shadow : '#f9ce95');
    }
    box(0, 59, 64, 5, '#927483');
    box(0, 59, 64, 1, cream);
  }

  function town(p, tile) {
    const {box, stamp, dice} = p;
    if (tile === 4) return shop(p, false);
    if (tile === 5) {
      box(0, 0, 64, 64, '#a03658');
      box(2, 2, 60, 57, '#f05250');
      box(2, 2, 60, 4, '#ff9778');
      box(7, 8, 50, 9, '#9b3550');
      box(9, 10, 46, 5, ink);
      box(9, 15, 46, 1, '#ffbd7b');
      stamp(18, 24, 3, cat, cream);
      box(30, 41, 3, 2, '#f75249');
      box(4, 53, 56, 2, '#ff9264');
      return;
    }
    if (tile === 1) {
      box(0, 0, 64, 64, '#197968');
      for (let i = 0; i < 195; i++) {
        const x = dice(64), y = dice(25);
        box(x, y, 4, 3, y < 9 ? '#8acc41' : '#34ae60');
        box(x + 1, y, 2, 1, y < 9 ? '#d6e552' : '#87ce4c');
      }
      box(0, 30, 64, 34, '#ae5c58');
      for (let j = 0; j < 4; j++) {
        for (let i = 0; i < 5; i++) {
          const x = i * 16 - j % 2 * 8;
          const y = 32 + 8 * j;
          box(x, y, 15, 7, j % 2 ? '#ee8762' : '#ef996f');
          box(x, y, 15, 1, '#ffc38c');
        }
      }
      box(0, 28, 64, 4, cream);
      box(0, 31, 64, 2, '#dc975f');
      return;
    }
    const warm = tile === 2 || tile === 6;
    box(0, 0, 64, 64, warm ? '#ffe9ba' : '#d4f2e6');
    box(0, 0, 3, 64, warm ? '#ef9d71' : '#6abbae');
    box(61, 0, 3, 64, warm ? '#fabc80' : '#9cdbc5');
    roof(p, !warm);
    [9, 39].forEach(x => windowPane(p, x, 14, 16, 11));
    box(0, 29, 64, 3, warm ? '#e58051' : '#369b9c');
    box(0, 29, 64, 1, cream);
    box(0, 32, 64, 2, '#ac768258');
    windowPane(p, warm ? 38 : 8, 38, 18, 15);
    flowers(p, warm ? 37 : 7, 52, 20);
    if (tile === 6) {
      windowPane(p, 8, 38, 18, 15);
      flowers(p, 7, 52, 20);
      box(0, 61, 64, 3, '#ae8591');
      return;
    }
    const doorX = warm ? 7 : 37;
    box(doorX - 2, 36, 23, 28, ink);
    box(doorX, 38, 19, 25, warm ? '#1da4b6' : '#ed5f4c');
    box(doorX + 2, 40, 15, 8, ink);
    box(doorX + 3, 41, 13, 5, '#4b9fc3');
    box(doorX + 9, 40, 1, 8, ink);
    box(doorX + 15, 52, 3, 2, '#ffcc49');
    box(0, 61, 64, 3, '#ae8591');
    box(doorX - 3, 61, 25, 1, cream);
  }

  function mill(p, tile) {
    const {box, stamp, oval} = p;
    if (tile === 5) return crate(p, false);
    const post = '#903348';
    box(0, 0, 64, 64, '#ffe7bb');
    roof(p, true);
    if (tile === 1) {
      box(0, 50, 64, 14, '#536486');
      for (let x = 0; x < 64; x += 16) {
        box(x, 51, 15, 6, '#8594ae');
        box(x - 8, 58, 15, 6, '#9db0be');
      }
      box(56, 58, 8, 6, '#9db0be');
      for (let x = 0; x < 64; x += 16) {
        box(x + 1, 20, 12, 22, ink);
        box(x + 2, 21, 10, 20, '#269690');
        box(x + 3, 22, 8, 18, '#20577b');
        box(x + 6, 21, 2, 20, '#269690');
        box(x + 2, 30, 10, 2, '#269690');
      }
      return;
    }
    box(0, 13, 64, 51, '#633444');
    for (let x = 3; x < 64; x += 8) {
      box(x, 16, 6, 47, tile === 4 || tile === 6 ? '#257f8a' : '#bc493c');
      box(x, 16, 2, 47, tile === 4 || tile === 6 ? '#37ac9b' : '#e46943');
    }
    box(0, 11, 64, 4, post);
    box(0, 11, 64, 1, '#ffad49');
    if (tile === 2) {
      [9, 33].forEach(x => {
        box(x - 2, 19, 24, 42, ink);
        box(x, 20, 20, 36, '#ffcd6c');
        for (let i = 0; i < 4; i++) box(x + i * 6, 20, 2, 36, post);
        for (let i = 0; i < 6; i++) box(x, 21 + i * 6, 20, 2, post);
        box(x, 45, 20, 12, '#cb5544');
        box(x, 43, 20, 2, '#fbaf43');
      });
    } else {
      [18, 53].forEach(y => {
        box(0, y, 64, 6, ink);
        box(0, y, 64, 2, '#46778c');
        for (let i = 0; i < 6; i++) box(i * 12 + 1, y + 2, 2, 2, '#ffcf57');
      });
      if (tile === 3) {
        box(22, 24, 20, 29, post);
        stamp(24, 31, 2, paw, '#ffe89c');
      }
      if (tile === 6) {
        for (let i = 0; i < 15; i++) {
          const half = 15 - i;
          box(32 - half, 38 - i, 2 * half + 1, 1, '#ffda52');
          box(32 - half, 38 + i, 2 * half + 1, 1, '#ffda52');
        }
        stamp(23, 30, 2, cat, post);
      }
    }
    [0, 58].forEach(x => {
      box(x, 10, 6, 54, post);
      box(x + 1, 14, 2, 45, '#ec704b');
      box(x, 58, 6, 6, '#536486');
    });
    if (tile === 3) [11, 53].forEach(x => {
      box(x - 1, 11, 2, 33, '#ffd357');
      box(x - 4, 15, 9, 20, ink);
      oval(x, 25, 7, 8, '#b32d49');
      oval(x, 24, 6, 7, '#ff5140');
      oval(x, 23, 4, 5, '#ff993b');
      box(x - 5, 26, 11, 1, '#ffce4a');
      box(x - 2, 36, 5, 6, '#ffbf3c');
    });
  }

  function isle(p, tile) {
    const {box, line, oval, dice} = p;
    if (tile === 5) return crate(p, false);
    if (tile === 4) return shop(p, true);
    if (tile === 1) {
      box(0, 0, 64, 64, '#61b7cd');
      for (let y = 0; y < 64; y += 8) box(0, y, 64, 7, '#ebf4de');
      box(0, 0, 64, 7, '#2775b1');
      box(0, 0, 64, 2, '#75edeb');
      box(0, 52, 64, 11, '#188eb7');
      for (let x = 0; x < 64; x += 8) line(x, 59, x + 4, 55, '#58c9cb', 2);
      [16, 48].forEach(x => {
        oval(x, 29, 13, 13, '#276e9a');
        oval(x, 28, 12, 12, '#ff6239');
        box(x - 3, 16, 7, 25, cream);
        box(x - 12, 25, 25, 7, cream);
        oval(x, 28, 7, 7, '#d8e2ce');
        oval(x, 29, 6, 6, '#ebf4de');
      });
      return;
    }
    const water = tile === 2;
    const mid = water ? '#1687bc' : '#218280';
    const hi = water ? '#50bee6' : '#33bf99';
    box(0, 0, 64, 64, '#fff4d2');
    for (let i = 0; i < 18; i++) box(dice(62), dice(62), 4, 2, '#f7d49f');
    roof(p, false);
    box(0, 53, 64, 11, mid);
    box(0, 53, 64, 2, hi);
    if (water) {
      oval(31, 31, 17, 15, mid);
      box(14, 31, 35, 33, mid);
      oval(31, 32, 13, 12, ink);
      box(18, 32, 27, 32, ink);
      for (let x = 20; x < 44; x += 6) {
        box(x, 33, 5, 29, hi);
        box(x, 33, 1, 29, '#87e7df');
      }
      box(31, 21, 1, 40, ink);
      box(34, 46, 4, 3, '#ffcb42');
      [-1, 45].forEach(x => flowers(p, x, 56, 18));
    } else {
      windowPane(p, 18, 17, 28, 26);
      [4, 49].forEach(x => {
        box(x, 17, 11, 25, mid);
        for (let i = 0; i < 7; i++) box(x + 2, 19 + i * 3, 7, 2, hi);
      });
      flowers(p, 18, 46, 28);
    }
  }
})(window);
