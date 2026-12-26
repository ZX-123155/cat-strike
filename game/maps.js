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
    // 水族馆四个展厅各有内外出口，中央玻璃缸把主路分为环形通道。
    reef: arena('reef','泡泡水族馆',27,23,[[20,5],[20,17]],[
      [3,0,9,1,5],[3,26,9,1,5],[2,10,0,7],[2,10,22,7],
      [2,3,3,6],[2,3,4,1,2],[2,3,7,1,2],[4,4,8,2],[3,8,7,1,2],[3,8,4,1,1],
      [2,18,3,6],[3,18,4],[4,18,7,1,2],[2,21,8,3],[2,23,4,1,2],[2,23,7],
      [2,3,14,3],[2,3,15,1,2],[3,3,18,1,2],[2,4,19,5],[4,8,18],[3,8,14,1,2],
      [3,18,14,1,2],[2,18,18,1,2],[2,19,19,5],[2,23,17,1,2],[2,23,14],[4,21,14],
      [5,11,2,1,2],[5,15,2,1,2],[3,12,6,3],[5,10,8],[5,16,8],
      [3,13,9,2],[2,13,10,3,3],[3,13,13,2],[4,17,11],[4,6,9],[4,10,13],
      [5,2,12],[5,24,10],[2,11,16,3],[5,15,15],[3,12,18,1,2],[4,16,19,1,2]
    ]),
    // 看台包围的双环跑道。两条弧形边路连接中路，内侧用计分牌和器材箱切断长射线。
    park: arena('park','橘子球场',29,23,[[21,4],[21,18]],[
      [2,0,8,1,7],[2,28,8,1,7],[3,10,0,9],[3,10,22,9],
      [1,4,4,3],[1,4,5,1,2],[3,9,3,3],[3,17,3,3],[1,22,4,3],[1,24,5,1,2],
      [1,4,16,1,3],[1,5,18,2],[3,9,19,3],[3,17,19,3],[1,22,18,3],[1,24,16,1,2],
      [4,6,8,2],[5,8,7,2],[4,11,6,2],[4,15,6,2],[5,19,7,2],[4,21,8,2],
      [4,6,14,2],[5,8,15,2],[4,11,16,2],[4,15,16,2],[5,19,15,2],[4,21,14,2],
      [5,2,8],[5,2,14],[5,26,8],[5,26,14],[5,10,9],[5,18,13],
      [4,14,9],[2,13,10,3,3],[4,14,13],[4,19,10],[3,23,11],[3,5,13]
    ]),
    // 工厂三条主路。北侧装卸区、中间搅糖厅、南侧饼干生产线以不对称门洞连通。
    sugar: arena('sugar','熔糖工厂',35,25,[[23,5],[23,19]],[
      [2,0,6,1,4],[3,0,16,1,4],[3,34,6,1,4],[2,34,16,1,4],
      [3,6,0,6],[2,19,0,6],[3,8,24,5],[2,21,24,6],
      [2,4,3,3,2],[4,9,4,2],[3,12,2,1,3],[5,15,5,3],[2,20,3,1,3],[7,20,5],
      [5,25,2,3],[4,26,5],[3,29,5,2,2],[5,5,6,2],
      [2,4,8,6],[3,13,8,6],[5,18,7],[2,22,8,4],[2,29,8,2],
      [5,6,10],[4,10,11,2,3],[3,15,10,2,3],[2,17,12,2,3],[5,22,11,2,2],
      [4,25,14,2],[5,29,10],[4,4,14,2],[5,9,15],
      [3,3,16,4],[2,10,16,6],[3,19,16,3],[2,25,16,6],
      [4,5,19,2],[3,10,20,2],[5,13,19,2],[4,17,21,2],[2,20,18,1,3],[8,20,19],
      [5,25,21,2],[3,27,18,1,2],[4,30,20,2]
    ]),
    // 车站依次穿过候车厅、检票口与双站台。南北检票口错位，中线可以换向。
    rail: arena('rail','云端车站',33,25,[[22,5],[21,19]],[
      [2,0,6,1,4],[2,0,15,1,4],[3,32,8,1,9],[2,11,0,5],[2,17,24,6],
      [3,4,3,3,2],[4,5,7],[5,2,9,3],[3,6,15,2],[5,3,18,3],[4,6,20],
      [2,9,2,1,3],[3,9,7,1,4],[5,8,10],[3,9,14,1,2],[2,9,19,1,4],
      [4,12,4,2],[5,15,7,1,3],[4,13,11,2,3],[2,11,16,3],[5,15,21],
      [2,19,3,1,4],[7,19,5],[3,18,9,2,2],[2,18,14,1,2],[2,18,19,1,3],[8,18,19],
      [5,22,8,2],[4,22,11,2,3],[4,20,13],[5,21,16,3],[4,24,19,1,2],
      [3,25,3,2],[2,28,5,2,2],[5,28,9,2],[3,26,15,4],[2,27,18,2],[4,29,21]
    ]),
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
    ]),

    // 开阔雪地，参差的木屋和原木堆限定外围绕行路线。
    pine: arena('pine', '雪松营地', 25, 21, [[18, 5], [16, 15]], [
      [3, 0, 4, 1, 4], [3, 0, 14, 1, 5], [3, 24, 8, 1, 5], [3, 6, 0, 6],
      [2, 16, 0, 3], [3, 13, 20, 8], [3, 4, 20, 2],
      [3, 3, 3, 2, 2], [5, 5, 4, 2], [2, 9, 2, 4, 3], [4, 8, 3],
      [3, 16, 3, 1, 3], [2, 20, 3, 2, 3], [4, 19, 5],
      [5, 3, 7, 2], [2, 7, 6, 2, 2], [4, 9, 7], [3, 13, 6],
      [5, 16, 8, 3], [3, 18, 7], [3, 21, 8, 2],
      [3, 13, 10], [4, 14, 10], [2, 17, 11, 3, 2], [5, 20, 12],
      [3, 6, 13, 2], [5, 8, 13, 3], [4, 12, 14],
      [2, 2, 15, 3, 2], [4, 5, 16], [3, 8, 16, 2, 3],
      [2, 12, 17, 3, 2], [5, 15, 17], [3, 18, 15, 2], [3, 21, 16, 2, 2]
    ]),

    // 东西主街，南北小巷在交错摊位间穿行。
    market: arena('market', '暮光街市', 25, 21, [[18, 4], [18, 16]], [
      [3, 0, 3, 1, 5], [2, 0, 14, 1, 3], [3, 24, 5, 1, 4], [2, 24, 12, 1, 4],
      [2, 5, 0, 4], [3, 17, 0, 3], [2, 8, 20, 5],
      [3, 2, 3, 4], [5, 5, 4], [2, 8, 2, 2, 4], [5, 8, 6],
      [4, 12, 3, 4], [3, 14, 4, 2], [2, 19, 3, 3], [5, 19, 4],
      [2, 3, 7, 3, 2], [4, 6, 8], [3, 11, 7, 3], [4, 14, 7],
      [2, 17, 6, 2, 4], [5, 17, 10], [4, 21, 7, 2], [3, 22, 9, 1, 3],
      [3, 13, 9, 1, 4], [5, 12, 12], [2, 16, 12, 3], [4, 19, 12],
      [5, 2, 12], [3, 3, 12, 3, 2], [2, 8, 13, 2, 4], [4, 8, 17],
      [4, 3, 16, 3], [5, 11, 15], [3, 12, 15, 3], [2, 15, 16, 1, 3],
      [4, 18, 14, 4], [3, 20, 16, 2, 3], [5, 19, 18]
    ]),

    // 阶梯神庙分隔南北两座庭院，柱廊提供短程掩护。
    ruins: arena('ruins', '赤沙遗迹', 31, 23, [[21, 5], [21, 17]], [
      [3, 0, 8, 1, 7], [3, 30, 7, 1, 9], [2, 9, 0, 3], [2, 9, 22, 3],
      [2, 3, 4, 2, 2], [4, 7, 3], [4, 7, 6], [4, 7, 8], [1, 10, 4, 3, 2],
      [2, 14, 3, 2], [5, 15, 4], [1, 18, 3, 1, 4], [7, 18, 5],
      [4, 21, 2], [3, 23, 3, 2], [1, 25, 6, 3], [5, 25, 7],
      [1, 3, 8, 2], [5, 9, 9], [4, 12, 8], [4, 12, 14],
      [3, 11, 11, 3], [1, 14, 9, 2, 5], [2, 16, 8, 2, 7], [3, 18, 11],
      [4, 20, 8], [4, 23, 8], [4, 20, 14], [4, 23, 14],
      [2, 20, 10, 2, 3], [5, 22, 12], [1, 27, 14, 2],
      [3, 3, 15, 2, 3], [4, 7, 14], [4, 7, 16], [4, 7, 19],
      [5, 10, 17], [1, 11, 17, 3, 2], [2, 15, 19], [1, 18, 16, 1, 4], [8, 18, 17],
      [4, 21, 20], [1, 23, 19, 2], [3, 25, 16, 2, 2], [5, 27, 18]
    ]),

    // 反应堆两边是平行狭廊，A 点藏于机库，B 点前方为货运广场。
    orbit: arena('orbit', '星港基地', 35, 25, [[25, 5], [21, 19]], [
      [2, 0, 8, 1, 9], [2, 34, 8, 1, 9], [2, 13, 0, 9], [2, 13, 24, 9],
      [1, 3, 3, 4, 2], [3, 6, 5], [2, 9, 2, 2, 3], [3, 12, 5, 2],
      [1, 15, 3, 6], [4, 15, 4, 1, 3], [3, 19, 6], [4, 22, 3, 1, 2], [7, 22, 5],
      [1, 25, 2, 4], [3, 28, 3, 1, 3], [3, 30, 7, 2],
      [4, 4, 8, 4], [1, 10, 7, 2, 3], [2, 12, 8, 4], [1, 18, 9, 4],
      [1, 24, 8, 4], [5, 27, 9], [2, 29, 10, 3],
      [3, 10, 12, 3], [5, 15, 11, 5, 3], [4, 22, 12, 2],
      [2, 3, 15, 3], [1, 8, 15, 4], [5, 11, 16], [1, 14, 16, 3],
      [4, 19, 15, 4], [2, 25, 14, 3, 2], [1, 29, 16, 2], [3, 32, 15],
      [3, 4, 19, 2], [2, 8, 18, 2, 4], [4, 12, 20, 4],
      [3, 17, 18, 2, 2], [8, 18, 19], [1, 20, 22, 4],
      [2, 24, 18, 2, 2], [3, 27, 21, 2], [1, 29, 18, 3]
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
    reef: [0,1.26,1.63,1.34,1.06,1.18],
    park: [0,1.52,1.68,1.24,1.04,1.08],
    sugar: [0,1.13,1.65,1.5,1.24,1.03,1,1.51,1.51],
    rail: [0,1.1,1.67,1.42,1.1,1.2,1,1.45,1.45],
    dock: [0, 1.08, 1.28, 1.28, 1, 1, 1.85, 1, 1, 1.28],
    town: [0, 1, 1.92, 1.82, 1.31, 1.06, 1.92],
    mill: [0, 1.02, 1.8, 1.55, 1.2, 1, 1.2, 1.55, 1.55],
    isle: [0, 1, 1.58, 1.7, 1.3, 1, 1, 1.3, 1.3],
    pine: [0, 1.07, 1.78, 1.94, 1, 1.1],
    market: [0, 1.46, 1.31, 1.67, 1.02, 1.4],
    ruins: [0, 1.1, 1.86, 1.5, 1.75, 1, 1, 1.5, 1.5],
    orbit: [0, 1.15, 1.58, 1, 1.41, 1.93, 1, 1.4, 1.4]
  };

  global.Textures = {
    height(id, tile) { return heights[id][tile] || 1; },
    get(id, tile) {
      return painted(id + tile, 64, 64, p => {
        if (tile === 7 || tile === 8) site(p, tile);
        else if (id === 'reef') aquarium(p, tile);
        else if (id === 'park') ballpark(p, tile);
        else if (id === 'sugar') candy(p, tile);
        else if (id === 'rail') station(p, tile);
        else if (id === 'dock') dock(p, tile);
        else if (id === 'town') town(p, tile);
        else if (id === 'mill') mill(p, tile);
        else if (id === 'pine') pine(p, tile);
        else if (id === 'market') market(p, tile);
        else if (id === 'ruins') ruins(p, tile);
        else if (id === 'orbit') orbit(p, tile);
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

  function fir({box}, x, y, size, snow) {
    box(x - size, y - 6 * size, 2 * size, 6 * size, '#32526c');
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 5 + j; i++) {
        const w = i * size;
        const top = y - (15 - j * 3 - i) * size;
        box(x - w, top, 2 * w + size, size, snow && i < 3 ? '#c8eeff' : '#207689');
        box(x, top, w + size, size, snow && i < 3 ? '#eefeff' : '#144964');
      }
    }
  }

  function pine(p, tile) {
    const { box, line, oval, stamp, dice } = p;
    const frost = '#efffff', ice = '#a9d8ec', bark = '#7a4855';
    box(0, 0, 64, 64, '#405a70');
    if (tile === 3) {
      for (let x = 0; x < 64; x += 8) {
        box(x, 0, 6, 64, '#31657a');
        box(x, 0, 2, 64, '#52889a');
      }
      for (const x of [2, 31, 58]) fir(p, x, 47, 3, true);
      for (const x of [11, 43]) fir(p, x, 64, 3, true);
      for (let i = 0; i < 30; i++) box(dice(64), dice(54), 1, 1, frost);
    } else if (tile === 5) {
      for (let y = 9; y < 64; y += 14) for (let x = y % 4 === 1 ? 0 : 8; x < 72; x += 16) {
        oval(x, y, 8, 8, bark);
        oval(x, y, 6, 6, '#fac386');
        oval(x, y, 4, 4, '#bd7562');
        oval(x + 1, y - 1, 3, 3, '#f4aa70');
        box(x, y - 1, 2, 2, bark);
      }
      for (const x of [12, 48]) {
        box(x, 0, 6, 64, ink);
        box(x + 1, 0, 3, 64, '#5d8ca7');
        box(x - 1, 29, 8, 7, '#87a4b8');
      }
    } else if (tile === 4) {
      box(2, 2, 60, 60, '#c23d47');
      box(4, 7, 56, 48, '#ef5844');
      for (const x of [6, 51]) {
        box(x, 0, 7, 64, ink);
        box(x + 1, 0, 4, 64, '#4281a2');
        box(x - 1, 18, 9, 8, ice);
      }
      box(0, 17, 64, 2, ink);
      stamp(17, 22, 3, ['....##....','.#..##..#.','..######..','#..####..#','##########',
        '#..####..#','..######..','.#..##..#.','....##....'], frost);
    } else {
      for (let y = 0; y < 64; y += 8) {
        box(0, y, 64, 7, tile === 2 ? '#ac5d44' : '#37798d');
        box(0, y, 64, 2, tile === 2 ? '#e28b56' : '#60a5af');
        for (let j = 0; j < 4; j++) box(dice(54), y + 3 + dice(3), 9, 1, '#1e3c5b35');
      }
      if (tile === 2) {
        box(0, 7, 64, 6, bark);
        for (const x of [7, 36]) {
          box(x - 2, 17, 24, 30, bark);
          box(x, 19, 20, 26, '#ffad47');
          box(x, 24, 20, 19, '#ffe084');
          line(x + 14, 21, x, 35, '#fff9ae', 3);
          box(x + 9, 19, 2, 26, bark);
          box(x, 29, 20, 3, bark);
          box(x - 3, 45, 26, 4, ice);
          box(x - 3, 45, 26, 2, frost);
        }
      } else {
        for (const x of [0, 56]) {
          box(x, 0, 8, 64, '#23556c');
          box(x, 0, 2, 64, '#79b7c3');
        }
        box(14, 15, 36, 34, ink);
        box(16, 17, 32, 30, '#e5523b');
        stamp(19, 20, 3, cat, cream);
      }
    }
    box(0, 0, 64, 6, ice);
    box(0, 0, 64, 4, frost);
    for (let x = 0; x < 64; x += 8) {
      box(x, 3, 5, dice(5) + 1, frost);
      box(x, 58 - dice(3), 8, 8, ice);
      box(x, 58 + dice(2), 8, 3, frost);
    }
  }

  function lantern({box, oval}, x, y) {
    box(x - 1, y - 11, 2, 23, '#97355d');
    box(x - 3, y - 9, 7, 19, '#ffaf52');
    oval(x, y, 6, 7, '#da3554');
    oval(x, y - 1, 4, 6, '#ff6e4b');
    box(x - 2, y - 5, 2, 9, '#ffde78');
    box(x - 1, y + 10, 3, 4, '#ff7351');
  }

  function market(p, tile) {
    const {box, oval, line, stamp} = p;
    const dark = '#3a2549', gold = '#ffda77', red = '#f14a57', teal = '#4ce4cd';
    box(0, 0, 64, 64, dark);
    for (let x = 0; x < 64; x += 8) {
      box(x, 0, 6, 64, '#713954');
      box(x, 0, 1, 64, '#97425b');
    }
    if (tile === 4) {
      for (let i = 0; i < 3; i++) {
        const y = 8 + i * 19;
        for (let x = 5; x < 64; x += 11) {
          oval(x, y, 5, 6, ['#f7a233', '#67bf63', '#ff5265'][i]);
          box(x - 3, y - 3, 3, 2, '#fff4a1');
          box(x + 1, y - 6, 4, 2, '#35764f');
        }
        box(0, y + 4, 64, 7, '#bc6852');
        box(0, y + 4, 64, 2, '#f29d64');
      }
      return;
    }
    box(2, 9, 60, 39, dark);
    if (tile === 1) {
      for (const x of [4, 36]) {
        box(x, 8, 24, 34, '#ff8657');
        box(x + 2, 16, 20, 23, '#ffcd6b');
        for (let y = 10; y < 42; y += 8) box(x, y, 24, 2, '#973350');
        for (let u = x; u <= x + 24; u += 8) box(u, 8, 2, 34, '#973350');
      }
      lantern(p, 32, 24);
    } else {
      const accent = tile === 2 ? teal : tile === 3 ? '#ff7393' : gold;
      const logo = tile === 2 ?
        ['...####....','..######..#','.##.#######','###########','.#######..#','...####....'] :
        tile === 3 ? cat : ['.#..#..#.','..#..#..#','.........','########.','#######.#','########.','.#####...','#########'];
      box(9, 13, 46, 35, '#222049');
      box(10, 14, 44, 2, accent);
      box(10, 44, 44, 2, accent);
      stamp(33 - Math.floor(logo[0].length * 1.5), 21, 3, logo, '#772563');
      stamp(32 - Math.floor(logo[0].length * 1.5), 19, 3, logo, accent);
      for (let i = 0; i < 8; i++) {
        box(i * 8, 4, 7, 10, i % 2 ? '#a6385e' : red);
        box(i * 8, 12, 7, 2, gold);
      }
      lantern(p, 6, 25);
      lantern(p, 57, 25);
    }
    box(0, 0, 64, 4, dark);
    box(0, 2, 64, 1, gold);
    box(0, 48, 64, 4, '#d47157');
    box(0, 48, 64, 1, gold);
    for (let x = 0; x < 64; x += 16) line(x, 58, x + 8, 54, '#bc585f', 2);
  }

  function ruins(p, tile) {
    const {box, oval, line, stamp, dice} = p;
    const shade = '#9f4744', stone = '#e58a55', edge = '#ffcb7a', jade = '#218784';
    box(0, 0, 64, 64, shade);
    for (let y = 0; y < 64; y += 16) for (let x = y % 32 ? -16 : 0; x < 64; x += 32) {
      box(x, y, 31, 15, dice(2) ? stone : '#df7954');
      box(x, y, 31, 2, edge);
      box(x, y + 2, 2, 12, '#ffac6b');
      box(x + 5 + dice(16), y + 6 + dice(6), 3, 2, '#c96248');
    }
    if (tile === 1) {
      box(0, 3, 64, 10, '#b95445');
      for (let x = 0; x < 64; x += 16) {
        line(x, 4, x + 8, 10, edge, 2);
        line(x + 8, 10, x + 16, 4, edge, 2);
      }
      return;
    }
    if (tile === 4) {
      for (let x = 2; x < 64; x += 10) {
        box(x, 7, 9, 48, '#b95a43');
        box(x, 8, 7, 47, stone);
        box(x, 8, 2, 47, edge);
      }
    } else if (tile === 5) {
      box(3, 3, 58, 58, '#336577');
      box(5, 6, 54, 51, jade);
      for (let x = 8; x < 64; x += 14) box(x, 8, 3, 45, '#30b09e');
      for (const y of [16, 32, 45]) box(4, y, 56, 4, '#235564');
      box(19, 18, 26, 28, edge);
      stamp(24, 25, 2, paw, shade);
    } else {
      const stoneCat = tile === 2;
      const ring = stoneCat ? '#b9583f' : jade;
      if (stoneCat) {
        oval(31, 29, 21, 19, shade);
        box(10, 29, 43, 29, shade);
        oval(31, 29, 18, 17, '#71344b');
        box(13, 29, 37, 27, '#71344b');
        stamp(18, 20, 3, cat, edge);
        box(25, 44, 13, 4, '#26b1a5');
      } else {
        box(8, 8, 48, 49, '#225d6c');
        for (let i = 0; i < 8; i++) {
          const t = i * Math.PI / 4;
          line(31 + Math.cos(t) * 11, 31 + Math.sin(t) * 11,
            31 + Math.cos(t) * 18, 31 + Math.sin(t) * 18, edge, 3);
        }
        oval(32, 32, 10, 10, edge);
        oval(32, 32, 6, 6, '#f37248');
      }
      for (const x of [3, 57]) box(x, 6, 4, 50, ring);
    }
    for (const y of [0, 54]) {
      box(0, y, 64, 10, shade);
      box(0, y, 64, 7, edge);
      box(0, y + 1, 64, 5, jade);
      for (let x = 2; x < 64; x += 8) box(x, y + 2, 3, 3, '#f8cd77');
    }
  }

  function orbit(p, tile) {
    const {box, line, stamp, oval, dice} = p;
    const deep = '#192246', mid = '#3e5379', alloy = '#8eabca', white = '#d5ecf8', ion = '#52f7ff';
    box(0, 0, 64, 64, deep);
    box(1, 2, 62, 60, mid);
    if (tile === 2) {
      box(5, 9, 54, 41, deep);
      for (let i = 0; i < 36; i++) box(6 + dice(48), 10 + dice(38), 1, 1, white);
      oval(35, 29, 10, 10, '#a974dd');
      oval(31, 26, 7, 8, '#ee9fd7');
      line(15, 36, 51, 22, '#ffcf9b', 2);
      for (const x of [5, 18, 54]) box(x, 8, 4, 45, '#546891');
      box(4, 50, 56, 3, ion);
    } else if (tile === 3) {
      box(3, 5, 58, 53, '#c43951');
      for (let x = 6; x < 60; x += 9) {
        box(x, 5, 7, 52, '#fc6344');
        box(x, 5, 2, 52, '#ff9860');
      }
      for (const x of [7, 52]) box(x, 5, 5, 50, mid);
      box(15, 16, 34, 28, deep);
      stamp(19, 18, 3, cat, cream);
    } else if (tile === 4) {
      for (const x of [4, 34]) for (let y = 8; y < 58; y += 12) {
        box(x, y, 26, 10, '#202e70');
        box(x, y, 26, 2, '#4168cc');
        for (let i = 0; i < 4; i++) box(x + i * 7, y, 1, 10, '#769bee');
      }
      line(7, 45, 29, 16, '#78bef541', 5);
      line(36, 50, 57, 21, '#78bef541', 3);
    } else if (tile === 5) {
      for (const x of [10, 24, 38]) {
        box(x, 4, 13, 56, deep);
        box(x + 2, 4, 9, 56, '#1eabcb');
        box(x + 4, 4, 5, 56, ion);
      }
      oval(31, 32, 18, 18, deep);
      oval(31, 32, 15, 15, '#777fe1');
      oval(31, 32, 13, 13, '#294584');
      oval(31, 32, 9, 9, ion);
      oval(31, 32, 6, 6, white);
      for (const x of [3, 57]) box(x, 4, 4, 56, alloy);
    } else {
      box(4, 8, 56, 47, alloy);
      box(5, 9, 54, 27, white);
      for (const x of [2, 58]) box(x, 5, 4, 50, '#576d95');
      box(9, 13, 46, 11, mid);
      for (let x = 11; x < 55; x += 8) box(x, 15, 5, 7, deep);
      for (let x = 7; x < 55; x += 10) line(x, 49, x + 4, 43, '#ffe36c', 4);
    }
    for (const y of [0, 56]) {
      box(0, y, 64, 8, deep);
      box(4, y + 1, 56, 4, alloy);
      box(5, y + 1, 54, 1, white);
      box(25, y + 3, 14, 2, ion);
    }
  }

// 新场景统一用像素矩形、椭圆和有限色板，墙体独立于角色的调色。
  function fish(p, x, y, n, color) {
    const {box, oval} = p;
    oval(x,y,5*n,3*n,ink);
    oval(x,y,4*n,2*n,color);
    for (let k=0;k<3;k++) box(x+(4+k)*n,y-k*n,n,(k*2+1)*n,color);
    box(x-n,y-2*n,n,5*n,cream);
    box(x-3*n,y-n,n,n,ink);
    box(x+n,y-n,n,n,'#ffc557');
  }
  function aquarium(p, tile) {
    const {box, oval, line, stamp, dice}=p;
    const rim='#192e67', edge='#3179a5', ice='#9aeef5';
    box(0,0,64,64,rim);
    if (tile === 4 || tile === 5) {
      const bright=tile===4?'#ffb235':'#54f3d9', deep=tile===4?'#df5f31':'#128fa5';
      box(2,2,60,58,deep);box(4,4,56,47,bright);box(4,4,56,3,cream);
      for (let y=14;y<=48;y+=8) box(5,y,54,1,deep);
      oval(32,29,20,19,rim);oval(32,29,17,16,edge);oval(32,29,15,14,'#10375c');
      if (tile===4) fish(p,32,30,2,'#ff8c35');
      else stamp(23,21,2,cat,ice);
      for(const x of [3,54]){
        box(x,0,7,62,rim);box(x+2,2,3,56,edge);
        for(const y of [6,52])box(x+2,y,3,3,ice);
      }
      return;
    }
    box(1,2,62,58,edge);box(2,5,60,50,rim);box(3,7,58,46,'#093466');
    box(5,9,54,42,'#0777ad');box(5,9,54,23,'#079cc9');box(5,9,54,9,'#33c6da');
    for(let i=0;i<17;i++)box(5+dice(49),10+dice(38),dice(3)+1,1,'#a6fbf4');
    for(let x=6;x<59;x+=4){
      const n=2+dice(8);
      box(x,51-n,2,n,x%3?'#13d2b1':'#eb6b87');box(x+1,51-n,2,2,'#ffe38c');
    }
    if(tile===1) {fish(p,21,24,2,'#ff9a44');fish(p,44,36,1,'#ffed5d');}
    if(tile===2){
      oval(34,26,16,10,'#285986');oval(34,24,16,9,'#e695e7');oval(34,23,13,7,'#ffceec');
      for(const x of [20,27,35,42,48]){
        line(x,30,x-3,37,'#f4a9fe',2);line(x-3,37,x+1,40+dice(5),'#f4a9fe',2);
      }
      box(24,24,3,4,rim);box(35,24,3,4,rim);box(27,18,8,2,'#fff5fa');
    }
    if(tile===3) {fish(p,38,29,3,'#ffb933');box(24,43,13,1,ice);}
    for(const x of [10,17,42])line(x,10,x-4,18,'#affffe',2);
    box(4,2,56,2,'#79f8f2');box(2,55,60,2,ice);
    for(let x=7;x<59;x+=12)box(x,59,7,1,'#31c9d6');
  }

  function ballpark(p,tile) {
    const {box,line,oval,stamp,dice}=p;
    const leaf='#227766', lemon='#ffce36', deep='#172b52', orange='#ff8833';
    box(0,0,64,64,deep);
    if(tile===1) {
      for(let row=0;row<4;row++){
        const y=row*12+1;
        box(0,y+7,64,4,'#4a7eac');
        for(let x=1;x<64;x+=8) {
          box(x,y,6,9,row%2?'#dc5142':'#2562a4');
          box(x,y,6,2,row%2?'#ff9673':'#78dcfb');
          if(!dice(3)){
            const fill=['#fff0c9','#ffc160','#fcd1ac'][dice(3)];
            box(x,y+2,6,5,fill);box(x,y,2,3,fill);box(x+4,y,2,3,fill);
            box(x+1,y+4,1,1,ink);box(x+4,y+4,1,1,ink);
          }
        }
      }
      box(0,47,64,3,cream);box(0,51,64,9,leaf);
      for(let x=2;x<64;x+=12)stamp(x,52,1,paw,'#86e6b5');
      return;
    }
    if(tile===2) {
      box(2,2,60,58,leaf);box(4,4,56,53,'#1f4156');
      box(7,8,50,2,lemon);stamp(8,15,2,cat,orange);stamp(38,15,2,cat,'#95e8fc');
      for(const x of [10,40]){
        box(x,34,14,17,cream);box(x+4,37,6,11,'#1f4156');
      }
      for(const y of [36,45])box(30,y,4,4,lemon);
      return;
    }
    const green=tile===5,c=green?'#269873':tile===4?'#2e79c3':'#ed6025';
    box(2,1,60,60,c);box(3,4,58,5,green?'#69e4af':lemon);
    box(2,50,60,6,cream);box(2,10,60,2,deep);
    for(let x=9;x<60;x+=15) box(x,13,1,37,'#10244555');
    if(tile===3){
      oval(32,31,17,16,deep);oval(32,31,15,14,cream);
      for(const side of [-1,1])for(let y=-9;y<=9;y+=3){
        const x=31+side*(6+Math.round(y*y/19));line(x-1,30+y,x+2,31+y,'#de513b',2);
      }
    } else {
      stamp(20,19,3,paw,cream);box(6,42,52,2,green?'#51d688':'#81cef2');
    }
  }
  function candy(p,tile) {
    const {box,line,oval,stamp,dice}=p, brown='#5c2b48', pink='#ff85ad', milk='#fff1d0';
    box(0,0,64,64,brown);
    if(tile===1 || tile===4) {
      const cake=tile===4;
      for(let y=0;y<64;y+=16)for(let x=0;x<64;x+=16) {
        box(x+1,y+1,14,14,cake?'#f39872':'#843f50');box(x+2,y+2,12,11,cake?'#ffcb86':'#b4605d');
        box(x+2,y+2,11,2,cake?'#ffe5a7':'#da8270');box(x+4,y+5,8,7,cake?'#f4aa64':'#99504b');
      }
      if(!cake) return;
      box(1,23,62,17,'#f15071');box(24,1,15,62,'#f15071');
      oval(32,31,15,14,brown);oval(32,31,13,12,pink);stamp(24,24,2,paw,milk);
      return;
    }
    const mint=tile===3;
    box(2,1,60,59,mint?'#3e929d':'#df507a');
    box(3,4,58,49,mint?'#72ddc3':pink);
    for(const x of [6,54]){
      box(x,3,5,55,milk);
      for(let y=4;y<53;y+=8)line(x,y+3,x+3,y,'#f14967',2);
    }
    if(tile===5) {
      box(13,13,38,33,brown);box(15,15,34,28,'#ffbc57');
      stamp(18,18,3,cat,milk);
    } else {
      oval(32,30,20,19,brown);oval(32,29,18,17,milk);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        for(let r=4;r<=16;r++){
          const t=a+r/19;
          box(31+Math.round(Math.cos(t)*r),28+Math.round(Math.sin(t)*r),2+(r>>3),2+(r>>3),mint?'#17bca3':'#eb456b');
        }
      }
      oval(32,29,4,4,'#ffba34');
    }
    for(let x=4;x<62;x+=7)oval(x,5,4,dice(5)+2,milk);
    box(1,1,62,5,milk);box(2,55,60,2,milk);
    for(let x=7;x<61;x+=12)box(x,2,4,2,x%4===3?'#ea5a77':'#48cac5');
  }
  function station(p,tile) {
    const {box,line,oval,stamp}=p;
    const navy='#1b3150', brass='#f69a26', gold='#ffdd54', glass='#375b91', white='#fff1d2';
    box(0,0,64,64,navy);
    if(tile===1 || tile===3){
      box(0,1,64,57,white);box(0,3,64,6,brass);box(0,10,64,3,navy);
      for(const x of [5,35]){
        box(x,15,24,24,navy);box(x+2,17,20,18,glass);
        line(x+3,26,x+12,17,'#87d6e6',2);line(x+15,19,x+20,19,'#8fc6e6');
        if(tile===3)stamp(x+3,20,2,cat,x<10?gold:cream);
      }
      box(0,41,64,15,'#135981');box(0,42,64,3,'#37a8b8');box(0,49,64,3,gold);
      for(const x of [6,45]){oval(x+6,59,6,5,navy);oval(x+6,59,3,3,'#68879a');}
    } else if(tile===2) {
      box(2,2,60,59,'#326288');box(4,5,56,50,'#267885');
      for(let x=6;x<61;x+=8)box(x,6,1,46,'#1f5566');
      oval(32,29,23,23,navy);oval(32,29,21,21,brass);oval(32,29,18,18,white);
      for(let i=0;i<12;i++){
        const r=Math.PI*i/6;box(31+Math.cos(r)*15,28+Math.sin(r)*15,2,2,navy);
      }
      line(31,28,32,18,navy,2);line(31,28,39,33,navy,2);oval(32,29,2,2,brass);
      box(2,55,60,3,brass);
    } else {
      const c=tile===4?'#259297':'#b04e41';
      box(2,2,60,58,c);box(3,3,58,4,white);
      for(const x of [9,49]) {box(x,1,6,60,'#693e36');box(x+1,1,3,60,brass);}
      box(2,26,60,8,navy);box(26,22,12,15,gold);box(30,26,4,6,navy);
      stamp(24,40,2,paw,white);
    }
  }
// 天空贴图首尾拼接。出生时面向 0 度，屏幕中间正好落在拼接处。
  function themeSky(p,id) {
    const {box,line,oval,dice,stamp}=p;
    const palette={
      reef:[[103,246,235],[25,165,203],[10,58,117]],
      park:[[39,144,236],[98,204,250],[177,249,244]],
      sugar:[[169,97,214],[244,148,181],[255,222,153]],
      rail:[[54,77,149],[23,164,226],[255,247,200]]
    }[id];
    for(let y=0;y<160;y+=4){
      const j=y<80?0:1;
      const shade=palette[j].map((c,i)=>Math.round(c+(palette[j+1][i]-c)*(y%80)/80));
      box(0,y,640,4,'rgb('+shade.join(',')+')');
    }
    if(id==='reef'){
      for(let x=-76;x<720;x+=80){
        for(let y=0;y<130;y+=2){
          box(x+y*.28,y,5+y*.1,2,'#e0fffd23');box(x+13+y*.28,y,4+y*.16,2,'#d4ffff16');
        }
      }
      for(let i=0;i<165;i++)box(dice(640),dice(88),6+dice(16),dice(2)+1,'#97fff9');
      for(let i=0;i<75;i++){
        const x=dice(640),y=dice(130),r=1+dice(4);
        oval(x,y,r,r,'#e5fffa75');oval(x,y,r-1,Math.max(r-1,1),'#0876ae70');box(x-1,y-r,2,1,'#eeffff');
      }
      for(const x of [38,255,453]){
        const y=x===38?69:88;
        const fin='#18437c', main='#3977a6';
        // 长尾鲸鱼和斑点背鳍。
        oval(x,y,32,11,fin);oval(x-3,y-2,29,10,main);oval(x-9,y+4,19,5,'#a6ece5');
        for(let k=0;k<16;k++)box(x+23+k,y-3-k*.3,3,6,fin);
        line(x+33,y-5,x+29,y-15,fin,4);line(x+34,y-6,x+45,y-12,fin,4);
        line(x-7,y+3,x+7,y+14,fin,4);
        box(x-22,y-2,3,3,'#111f49');box(x-22,y-2,1,1,cream);
        for(let i=0;i<8;i++)box(x-15+dice(29),y-8+dice(4),2,1,'#82c7db');
      }
      for(let i=0;i<18;i++){
        const x=80+dice(550),y=49+dice(54);
        oval(x,y,5,2,'#146495');line(x+4,y,x+8,y-2,'#146495',2);
      }
      ridge(p,146,25,9,'#136493','#1774a2');
      for(let x=2;x<640;x+=6) {
        const h=10+dice(28);
        box(x,160-h,4,h,'#0b4d7a');box(x+2,160-h-3,2,8,'#0b4d7a');
      }
      return;
    }
    const sunX=id==='park'?592:id==='sugar'?49:565;
    oval(sunX,62,22,22,'#ffefa849');oval(sunX,62,16,16,'#fff4ac');oval(sunX,61,13,13,'#fffde4');
    for(const x of [21,117,189,278,386,492,550,627])cloud(p,x,45+dice(64),1);
    if(id==='park'){
      ridge(p,148,34,6,'#4fc396','#65c5ad');
      for(const cx of [65,137,267,373,502,584]){
        const y=67+dice(24);
        box(cx-2,y,5,150-y,ink);box(cx,y,2,150-y,'#a1bdce');
        line(cx-8,y,cx,104,ink,2);line(cx+8,y,cx,104,ink,2);
        box(cx-12,y-6,25,14,ink);
        for(let i=-10;i<=9;i+=4)for(let j=-4;j<=4;j+=4)box(cx+i,y+j,3,3,'#fff2a9');
      }
      for(let x=-80;x<640;x+=160){
        for(let k=0;k<160;k++){
          const y=58+Math.floor(24*Math.sin(k*Math.PI/160));
          box(x+k,y,1,2,ink);
          if(k%16===3)for(let t=0;t<8;t++)box(x+k+t/2,y+1+t,9-t,1,['#ff6548','#ffdc42','#2b939b'][Math.floor(k/16)%3]);
        }
      }
    }else if(id==='sugar'){
      for(let i=0;i<20;i++){
        const x=i*34,y=85+dice(37),color=i%2?'#cf7798':'#be76a4';
        oval(x,151,32,152-y,color);oval(x,y+13,18,11,'#ffebce');oval(x-8,y+16,14,10,'#ffebce');
        oval(x,y,6,6,'#d8566a');box(x-3,y-3,3,2,cream);
      }
      for(const x of [68,156,331,376,557,612]){
        const y=55+dice(36);
        box(x-6,y,12,140-y,'#823d69');box(x-5,y,10,140-y,'#ffefd3');
        for(let k=0;k<64;k+=13)line(x-5,y+7+k,x+2,y+k,'#eb5483',4);
        box(x-8,y-2,16,6,'#863b59');box(x-7,y,14,2,'#ffb053');
        for(let j=1;j<5;j++)oval(x+j*4,y-j*7,3+j,3+j,'#fff7ebbe');
      }
    }else{
      ridge(p,145,46,7,'#569eda','#a2dbeb');
      for(const x of [45,207,350,549]){
        const y=x===45?64:49+dice(45);
        line(x-6,y+10,x-3,y+23,ink);line(x+6,y+10,x+3,y+23,ink);
        box(x-4,y+21,9,6,'#7d493e');box(x-3,y+22,7,2,'#ffb343');
        oval(x,y,16,17,ink);oval(x,y,15,15,'#ff7d43');oval(x,y,10,15,'#ffde7f');oval(x,y,4,15,'#ed4d4d');
        stamp(x-4,y-3,1,cat,cream);
      }
      for(let x=0;x<640;x+=36){
        box(x,117,3,43,'#536b92');line(x,117,x+16,145,'#536b92',2);line(x+36,117,x+16,145,'#536b92',2);
      }
      box(0,114,640,5,'#1f577e');box(0,114,640,2,'#ffe2a6');
    }
  }
  function themeFloor({box,line,dice},id){
    if(id==='park') {
      box(0,0,64,64,'#67bd6e');box(0,0,32,64,'#70c679');
      for(let k=0;k<145;k++)box(dice(64),dice(64),2,2,k%2?'#58b068':'#83d079');
      return;
    }
    const [base,light,edge,shade]={
      reef:['#7bd0cd','#abeddd','#4189aa','#65b5bb'],
      sugar:['#f1ae8c','#ffe4ae','#bf7a65','#e59a81'],
      rail:['#9dbad1','#e3eef0','#72819d','#8eaecb']
    }[id];
    box(0,0,64,64,edge);
    for(let y=0;y<64;y+=32)for(let x=0;x<64;x+=32){
      box(x+1,y+1,31,31,base);box(x+1,y+1,31,2,light);box(x+1,y+1,1,30,light);
      box(x+1,y+30,31,2,shade);box(x+30,y+1,2,31,shade);
      if(id==='reef'){
        line(x+5,y+23,x+23,y+5,'#98ded8',3);line(x+18,y+10,x+22,y+6,light,1);
      } else if(id==='sugar'){
        for(let j=0;j<4;j++)box(x+5+dice(21),y+7+dice(15),3,2,shade);
      } else {
        box(x+4,y+5,2,2,edge);box(x+26,y+26,2,2,edge);
      }
    }
  }
  function ground(p, id) {
    if (['reef','park','sugar','rail'].includes(id)) return themeFloor(p,id);
    const {box, stamp, dice} = p;
    const floorColors = {
      dock: ['#cddde1', '#c3d5db', '#a7bfca', '#f0f4ee'],
      town: ['#f2d4ad', '#f5dcb9', '#ddb999', '#fff2cc'],
      mill: ['#b6ced0', '#bfd4d4', '#9bb6bc', '#dbe1d7'],
      isle: ['#ffe5a6', '#fbdc96', '#eec583', '#fff2bd'],
      pine: ['#d9eff8', '#c6e5f5', '#a6c8df', '#f3feff'],
      market: ['#bda1b0', '#c9abba', '#957f9d', '#f3c4af'],
      ruins: ['#efb578', '#e3a664', '#c78059', '#ffd294'],
      orbit: ['#7085a7', '#738eb0', '#3a496e', '#a7cbdf']
    };
    const [bg, alt, shadow, light] = floorColors[id];
    box(0, 0, 64, 64, bg);
    if (!['isle', 'pine', 'ruins'].includes(id)) {
      const wide = id === 'dock' || id === 'orbit' ? 64 : 32;
      const tall = id === 'dock' || id === 'orbit' ? 64 : id === 'market' ? 32 : 16;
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
    if (id === 'pine') {
      for (let i = 0; i < 9; i++) {
        const x = dice(52), y = dice(60);
        box(x, y, 10, 2, alt);
        box(x + 4, y + 2, 12, 1, light);
      }
      stamp(13, 32, 1, paw, shadow);
      stamp(32, 18, 1, paw, shadow);
    } else if (id === 'ruins') {
      for (let i = 0; i < 10; i++) {
        const x = dice(43), y = dice(61);
        box(x, y, 12, 2, alt);
        box(x + 9, y + 2, 11, 1, alt);
        box(x + 12, y + 3, 10, 1, light);
      }
      stamp(36, 41, 1, ['..##.', '.####', '#...#', '.###.'], shadow);
    } else if (id === 'market') {
      for (const x of [8, 40]) for (const y of [8, 40]) {
        stamp(x, y, 2, ['...#...', '..#.#..', '.#...#.', '#..#..#', '.#...#.', '..#.#..', '...#...'], alt);
      }
      stamp(9, 43, 1, ['.#.#.', '.###.', '..#..'], '#ec987b');
    } else if (id === 'orbit') {
      for (const x of [5, 55]) for (const y of [5, 55]) {
        box(x, y, 4, 4, shadow);
        box(x, y, 3, 2, light);
      }
      for (let x = 18; x < 47; x += 6) box(x, 4, 4, 2, '#a2f5fd');
      box(19, 59, 26, 2, shadow);
    } else if (id === 'dock') {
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

  // 全景图横向循环，正前方位于贴图首尾交界处，远景按投影比例拉高。
  function wideSky(p, id) {
    const {box, oval, line, dice} = p;
    const colors = {
      pine: [[44, 102, 172], [105, 213, 226], [255, 238, 223]],
      market: [[51, 44, 121], [173, 88, 162], [255, 159, 104]],
      ruins: [[48, 134, 188], [255, 174, 117], [255, 225, 146]],
      orbit: [[12, 20, 60], [60, 54, 128], [212, 126, 208]]
    }[id];
    for (let y = 0; y < 160; y += 4) {
      const i = y < 80 ? 0 : 1, t = y % 80 / 80;
      const rgb = colors[i].map((v, j) => Math.round(v + t * (colors[i + 1][j] - v)));
      box(0, y, 640, 4, 'rgb(' + rgb.join(',') + ')');
    }
    if (id === 'orbit' || id === 'market') {
      for (let i = 0; i < (id === 'orbit' ? 360 : 94); i++) {
        const x = dice(640), y = dice(112);
        box(x, y, 1, 2, '#fffad7');
        if (i % 15 === 0) {
          box(x - 2, y, 5, 1, '#95defd');
          box(x, y - 4, 1, 9, '#e7faff');
        }
      }
    }
    if (id === 'pine') {
      oval(48, 59, 16, 31, '#ffdfce5c');
      oval(48, 59, 11, 22, '#fff8db');
      for (const x of [-28, 123, 208, 304, 453, 534, 612]) {
        const top = 38 + Math.abs(x) % 5 * 8;
        for (let j = 0; j < 60; j++) {
          const y = top + j * 2, edge = j * .78;
          box(x - edge, y, edge * 2 + 2, 2, '#6589bf');
          box(x - edge, y, edge + 2, 2, '#a8d5ec');
          if (j < 11) box(x - edge, y, edge * 2 + 2, 2, '#f4fffd');
          if (j >= 11 && j < 19) box(x - edge + 4, y, 6, 2, '#e4f7ff');
        }
      }
      ridge(p, 122, 24, 5, '#44869b', '#8ed8e3');
      for (let x = 10; x < 640; x += 16) fir(p, x, 149 + dice(11), 2 + dice(3), true);
      for (let i = 0; i < 104; i++) box(dice(640), dice(122), 1 + dice(2), 2, '#e7faff');
    } else if (id === 'market') {
      oval(605, 54, 14, 28, '#fffba12a');
      oval(605, 54, 10, 20, '#ffefab');
      ridge(p, 123, 24, 6, '#845788', '#c77c9a');
      for (let x = 0; x < 640; x += 16) {
        const y = 91 + dice(47);
        box(x, y, 16, 160 - y, '#493565');
        for (let j = y + 6; j < 155; j += 10) for (let k = x + 2; k < x + 15; k += 5) {
          box(k, j, 2, 5, dice(4) ? '#755290' : '#f7b267');
        }
      }
      for (const x of [65, 257, 427, 528]) {
        box(x, 23, 2, 39, '#602f63');
        for (let i = 0; i < 4; i++) {
          const y = 51 + 21 * i, width = 9 + i * 3;
          box(x - width, y, 2 * width, 24, '#92395a');
          for (let j = 2 - width; j < width; j += 4) box(x + j, y + 4, 2, 9, '#ffbf70');
          for (let j = 0; j < 8; j++) box(x - j * 2 - i * 3, y - 14 + j * 2, j * 4 + i * 6 + 2, 3, '#332955');
          box(x - width - 6, y + 1, width * 2 + 12, 2, '#fc795f');
        }
      }
      for (let x = -80; x < 640; x += 160) {
        for (let i = 0; i < 160; i += 2) {
          const y = Math.round(28 + 46 * Math.sin(i * Math.PI / 160));
          box(x + i, y, 2, 3, '#362851');
          if (i % 32 === 0) lantern(p, x + i, y + 11);
        }
      }
    } else if (id === 'ruins') {
      oval(44, 74, 29, 53, '#ffd69c3f');
      oval(44, 74, 21, 40, '#fff4ae');
      for (let i = 0; i < 55; i++) {
        const x = dice(620), y = 45 + dice(68);
        box(x, y, 12 + dice(29), 1 + dice(4), '#fff4be6e');
      }
      ridge(p, 119, 24, 7, '#d78667', '#f9a471');
      for (const x of [90, 192, 375, 488, 595]) {
        for (let i = 0; i < 44; i++) {
          const y = 61 + i * 2;
          box(x - i, y, i + 1, 2, '#ffc16b');
          box(x, y, i + 1, 2, '#bd5c55');
          if (i < 6) box(x - i, y, i * 2 + 1, 2, '#ffe98a');
        }
      }
      ridge(p, 136, 17, 5, '#ac5756', '#f6845c');
      for (const x of [13, 129, 285, 302, 410, 535, 570]) {
        const y = 77 + x % 43;
        box(x - 4, y, 9, 88, '#864254');
        box(x - 3, y, 3, 88, '#f68c5d');
        box(x - 7, y, 15, 10, '#864254');
        box(x - 7, y, 15, 3, '#ffb269');
      }
    } else {
      for (const x of [49, 365]) {
        line(x - 40, 95, x + 39, 40, '#8765ca', 6);
        oval(x, 64, 24, 46, '#f7a2bc');
        oval(x - 4, 68, 21, 41, '#b978db');
        oval(x - 7, 71, 17, 35, '#765bce');
        line(x - 37, 99, x + 41, 44, '#ffd9a6', 4);
        line(x - 34, 104, x + 39, 53, '#cd94cf', 2);
      }
      for (const x of [595, 178, 285, 476]) {
        line(x, 20, x, 142, '#2b3968', 3);
        box(x, 19, 3, 5, '#ff8276');
        box(x - 9, 85, 20, 74, '#172e55');
        box(x - 7, 86, 4, 69, '#48578c');
        for (const y of [60, 78]) {
          oval(x, y, 17, 7, '#172952');
          box(x - 15, y, 31, 2, '#7be1ff');
          box(x - 4, y, 9, 10, '#30396a');
        }
      }
      for (let x = 0; x < 640; x += 20) {
        const h = 20 + dice(22);
        box(x, 160 - h, 20, h, '#263663');
        box(x, 160 - h, 19, 2, '#79dfeb');
        for (let y = 166 - h; y < 160; y += 7) box(x + 3, y, 11, 3, '#41668c');
      }
    }
  }

  function sky(p, id) {
    if (['reef','park','sugar','rail'].includes(id)) return themeSky(p,id);
    if (id === 'pine' || id === 'market' || id === 'ruins' || id === 'orbit') return wideSky(p, id);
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
