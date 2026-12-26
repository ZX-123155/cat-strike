// 游戏规则、射线命中和寻路。不依赖渲染帧率、DOM 或平台 API。
(function () {
  'use strict';
  const BUY_SECONDS = 10, FIGHT_SECONDS = 180, BIO_CREDITS = 5200;
  const pendingMother = new WeakMap();
  // 图鉴、出场顺序和击败奖励共用此表。首领只在自身首波的整数倍出现。
  const enemies = {
    grunt:  { name: '普通兵', wave: 1, reward: 200 },
    shield: { name: '防爆盾兵', wave: 2, reward: 300 },
    drone:  { name: '无人机', wave: 3, reward: 230 },
    medic:  { name: '医疗兵', wave: 3, reward: 320 },
    sniper: { name: '狙击兵', wave: 4, reward: 300 },
    flamer: { name: '燃烧兵', wave: 4, reward: 280, effect: 'burn', duration: 2, windup: .7 },
    elite:  { name: '精英兵', wave: 5, reward: 480 },
    boss:   { name: '巨型首领', wave: 5, reward: 1100 },
    toxic:  { name: '毒雾兵', wave: 6, reward: 280, effect: 'poison', duration: 4, windup: .8 },
    frost:  { name: '冰霜兵', wave: 7, reward: 280, effect: 'slow', duration: 2.5, windup: .9 }
  };
  const weapons = {
    pistol: { name: '手枪', price: 0, mag: 15, damage: 26, interval: .235, load: 1.1, desc: '稳定点射' },
    rifle: { name: '步枪', price: 1200, mag: 30, damage: 32, interval: .113, load: 1.55, desc: '中距连射 · 30 发' },
    mg: { name: '机枪', price: 2400, mag: 75, damage: 24, interval: .077, load: 2.25, desc: '持续压制 · 75 发' },
    sniper: { name: '狙击枪', price: 2800, mag: 6, damage: 175, interval: .92, load: 1.85, desc: '穿盾重击 · 6 发' },
    knife: { name: '小刀', price: 0, mag: 0, damage: 96, interval: .36, desc: '近战加速' },
    claw: { name: '利爪', price: 0, mag: 0, damage: 80, interval: .56, desc: '近战感染' }
  };
  // 速度为格/秒。散布是偏离准星的最大半角（度），动量按每秒恢复。
  Object.assign(weapons.pistol, { speed: 3.05, adsSpeed: 1.75, hip: .32, ads: .09, walk: 1.35, kick: .36, limit: 1.4, recover: 1.36 });
  Object.assign(weapons.rifle, { speed: 2.84, adsSpeed: 1.62, hip: .39, ads: .075, walk: 1.62, kick: .38, limit: 1.75, recover: 1.96 });
  Object.assign(weapons.mg, { speed: 2.34, adsSpeed: 1.3, hip: .72, ads: .2, walk: 2.12, kick: .46, limit: 2.74, recover: 2.5 });
  Object.assign(weapons.sniper, { speed: 2.53, adsSpeed: 1.38, hip: 2.1, ads: .018, walk: 2.7, kick: 1.55, limit: 2.2, recover: 2.7 });
  weapons.knife.speed = 3.55;
  weapons.claw.speed = 3.75;
  const zoneDamage = { head: 2, body: 1, feet: .65, hull: 1, melee: 1 };
  const shop = {
    rifle: weapons.rifle, mg: weapons.mg, sniper: weapons.sniper,
    armor: { name: '护甲', price: 500, desc: '护甲补至 50' },
    ammo: { name: '弹药', price: 150, desc: '补满所有备弹' }
  };
  // 只调对手行为，队友和中档共用原始数值。生化中玩家阵营会在局内变化。
  // push 调整接战和停步距离。observe 表示中远距离目标刚暴露时先观察的秒数。
  const standard = { accuracy: 1, interval: 1, speed: 1, reaction: 1, push: 0, observe: 0 };
  const difficultyScales = {
    survival: {
      easy: { accuracy: .72, interval: 1.29, speed: .82, reaction: 1.32, push: -1, observe: .2 },
      hard: { accuracy: 1.21, interval: .8, speed: 1.17, reaction: .76, push: 1, observe: 0 }
    },
    bomb: {
      easy: { accuracy: .84, interval: 1.14, speed: .96, reaction: 1.3, push: -1, observe: .16 },
      hard: { accuracy: 1.13, interval: .9, speed: 1.04, reaction: .73, push: 1, observe: 0 }
    },
    // 20 人同队时集火会放大单人差距，缩小倍率保留玩家扭转战局的空间。
    bomb20: {
      easy: { accuracy: .91, interval: 1.08, speed: .98, reaction: 1.2, push: -.5, observe: .08 },
      hard: { accuracy: 1.07, interval: .95, speed: 1.02, reaction: .83, push: .5, observe: 0 }
    },
    bio: {
      easy: { accuracy: .72, interval: 1.28, speed: .82, reaction: 1.35, push: -1, observe: .2 },
      hard: { accuracy: 1.25, interval: .78, speed: 1.16, reaction: .7, push: 1, observe: 0 }
    }
  };
  function skill(s, a) {
    if (s.difficulty === 'normal' || a.team === s.player.team) return standard;
    const profile = s.mode === 'bomb' && s.size === 20 ? 'bomb20' : s.mode;
    return difficultyScales[profile][s.difficulty];
  }
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const angle = (p, q) => Math.atan2(q.y - p.y, q.x - p.x);
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const cell = (m, p) => Math.floor(p.y) * m.w + Math.floor(p.x);
  const clear = (m, x, y) => m.grid[Math.floor(y)] && m.grid[Math.floor(y)][Math.floor(x)] === 0;
  function rand(s) {
    s.seed = (s.seed * 1664525 + 1013904223) >>> 0;
    return s.seed / 4294967296;
  }
  function sound(id) {
    if (Sim.onSound) Sim.onSound(id);
  }
  function milestone(id,amount) {
    if (Sim.onMilestone) Sim.onMilestone(id,amount || 1);
  }
  function notice(s, message, duration) {
    s.notice = message;
    s.noticeTime = duration || 1.7;
    return message;
  }

  // 格线穿越，墙角同时相交时封堵夹角，避免斜向穿墙命中。
  function visible(m, p, q) {
    let x = Math.floor(p.x), y = Math.floor(p.y);
    const u = Math.floor(q.x), v = Math.floor(q.y);
    const dx = q.x - p.x, dy = q.y - p.y;
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
    const ix = dx ? Math.abs(1 / dx) : Infinity, iy = dy ? Math.abs(1 / dy) : Infinity;
    let tx = dx ? (dx > 0 ? x + 1 - p.x : p.x - x) * ix : Infinity;
    let ty = dy ? (dy > 0 ? y + 1 - p.y : p.y - y) * iy : Infinity;
    while (x !== u || y !== v) {
      if (Math.abs(tx - ty) < .0000001 && m.grid[y][x + sx] && m.grid[y + sy][x]) return false;
      if ((tx < ty && x !== u) || y === v) { x += sx; tx += ix; }
      else { y += sy; ty += iy; }
      if (!m.grid[y] || m.grid[y][x] !== 0) return false;
    }
    return true;
  }
  function fits(m, x, y, r) {
    return clear(m, x - r, y - r) && clear(m, x + r, y - r) &&
      clear(m, x - r, y + r) && clear(m, x + r, y + r);
  }
  function move(m, p, x, y) {
    if (fits(m, p.x + x, p.y, p.radius)) p.x += x;
    if (fits(m, p.x, p.y + y, p.radius)) p.y += y;
  }
  // 同一目标的所有 AI 复用反向广搜的距离场，缓存仅保留最近 24 个目标格。
  function flow(s, dest) {
    const m = s.map;
    if (s.fields.has(dest)) return s.fields.get(dest);
    if (s.fields.size >= 24) s.fields.delete(s.fields.keys().next().value);
    const field = new Int16Array(m.w * m.h).fill(-1);
    const queue = s.queue;
    let head = 0, tail = 1;
    queue[0] = dest;
    field[dest] = 0;
    while (head < tail) {
      const k = queue[head++];
      for (let i = 0; i < 4; i++) {
        const j = k + s.dirs[i];
        if (field[j] === -1 && m.grid[Math.floor(j / m.w)][j % m.w] === 0) {
          field[j] = field[k] + 1;
          queue[tail++] = j;
        }
      }
    }
    s.fields.set(dest, field);
    return field;
  }
  function walk(s, a, goal, speed) {
    const m = s.map, here = cell(m, a), dest = cell(m, goal);
    let x = goal.x, y = goal.y;
    if (here !== dest) {
      const field = flow(s, dest);
      let next = here;
      for (let i = 0; i < 4; i++) {
        const n = here + s.dirs[(i + a.id) % 4];
        if (field[n] >= 0 && field[n] < field[next]) next = n;
      }
      x = next % m.w + .5;
      y = Math.floor(next / m.w) + .5;
      // 贴着拐角时沿当前格中心线转弯。
      if (Math.floor(a.x) === Math.floor(x) && Math.abs(a.x - x) > .45 - a.radius) y = a.y;
      else if (Math.floor(a.y) === Math.floor(y) && Math.abs(a.y - y) > .45 - a.radius) x = a.x;
    }
    const d = Math.hypot(x - a.x, y - a.y);
    if (d < .025) return;
    const f = Math.min(speed / d, 1);
    a.a = Math.atan2(y - a.y, x - a.x);
    move(m, a, (x - a.x) * f, (y - a.y) * f);
  }
  function actor(s, pos, kind, team, hp) {
    return { id: s.nextId++, x: pos.x, y: pos.y, a: pos.a || 0,
      kind: kind, team: team, hp: hp, maxHp: hp, armor: 0, dead: false,
      radius: kind === 'boss' ? .33 : kind === 'elite' ? .235 : .18, flash: 0, shot: 0, charge: 0,
      healFx: 0, healTarget: null,
      cd: 1.5 + rand(s) * 1.6, think: 0, target: null, shield: kind === 'shield' ? 95 : 0,
      burn: 0, slow: 0, poison: 0, dotRemainder: 0 };
  }
  function freeCells(s) {
    const m = s.map, cells = [], field = flow(s, cell(m, m.spawn));
    for (let y = 1; y < m.h - 1; y++) {
      for (let x = 1; x < m.w - 1; x++) {
        if (field[y * m.w + x] >= 0) cells.push({ x: x + .5, y: y + .5 });
      }
    }
    return cells;
  }
  function equip(p, id) {
    if (p.owned.indexOf(id) === -1 || p.weapon === id) return;
    p.weapon = id;
    p.reload = 0;
    p.shot = 0;
    p.bloom = p.spread = 0;
    p.lastShot = null;
    p.zoom = false;
  }
  function give(p, id) {
    const mag = weapons[id].mag;
    if (p.owned.indexOf(id) < 0) p.owned.push(id);
    p.stock[id] = { ammo: mag, reserve: mag * 4 };
    equip(p, id);
  }
  function loadout(p, ids) {
    p.stock = {};
    p.owned = [];
    p.weapon = '';
    ids.forEach(id => give(p, id));
  }
  function canBuy(s) {
    return s.phase === 'buy' && (s.mode === 'survival' || s.timer > 0) && !s.player.dead;
  }
  function frozen(s) {
    return s.mode === 'survival' && s.phase === 'buy';
  }
  // Only a manual close can start the next survival countdown. A tab change never advances time.
  function closeShop(s) {
    if (!frozen(s) || s.player.dead) return false;
    s.phase = 'countdown';
    s.timer = 3;
    s.objective = '准备下一波';
    s.notice = '';
    s.noticeTime = 0;
    return true;
  }
  function items(s) {
    const p = s.player;
    const closed = !canBuy(s);
    return Object.keys(shop).filter(id => id !== 'ammo' || s.mode === 'survival').map(id => {
      const item = shop[id], owned = p.owned.indexOf(id) >= 0;
      const full = id === 'armor' ? p.armor >= 50 : id === 'ammo' &&
        p.owned.every(k => p.stock[k].reserve >= weapons[k].mag * 4);
      const desc = id === 'armor' && s.mode === 'bio' ? '抵挡一次感染爪击' : item.desc;
      return { id: id, name: item.name, price: item.price,
        desc: owned ? '已拥有' : full ? '已满' : desc,
        disabled: closed || owned || full || p.money < item.price };
    });
  }
  function buy(s, id) {
    if (!canBuy(s) || typeof id !== 'string') return '当前无法购买';
    const p = s.player, item = items(s).find(e => e.id === id);
    if (!item && s.mode === 'survival' && !Object.prototype.hasOwnProperty.call(shop, id)) {
      const before = p.money;
      const message = window.Growth.buy(s, id);
      if (p.money < before) {
        if (Object.prototype.hasOwnProperty.call(s.growth.levels,id)) milestone('upgrade');
        sound('buy');
      }
      return notice(s, message);
    }
    if (!item || item.disabled) return '当前无法购买';
    p.money -= item.price;
    if (id === 'armor') p.armor = 50;
    else if (id === 'ammo') p.owned.forEach(k => { p.stock[k].reserve = weapons[k].mag * 4; });
    else give(p, id);
    sound('buy');
    return notice(s, '已购入' + item.name);
  }
  function reload(p) {
    const w = weapons[p.weapon];
    if (p.reload || !p.reserve || p.ammo >= w.mag) return;
    p.reload = .00001;
    sound('reload');
  }
  function create(mode, mapId, size, side, seed, difficulty) {
    const m = window.Maps[mapId];
    const s = { mode: mode, map: m, size: [5, 10, 20].indexOf(size) < 0 ? 5 : size,
      difficulty: difficulty === 'easy' || difficulty === 'hard' ? difficulty : 'normal',
      side: side === 'defend' ? 'defend' : 'attack', seed: seed == null ? Math.random() * 4294967296 >>> 0 : seed >>> 0,
      fields: new Map(), queue: new Int32Array(m.w * m.h), dirs: [1, m.w, -1, -m.w],
      nextId: 0, actors: [], time: 0, phase: 'fight', timer: 0, countdown: 0,
      wave: 1, round: 1, score: [0, 0], alive: [0, 0], streak: 0, bomb: null,
      effects: [], barriers: null,
      progress: 0, action: '', objective: '', notice: '', noticeTime: 0,
      result: '', won: false, buff: 1, canHero: false };
    const p = s.player = Object.assign(actor(s, m.spawn, 'human', 0, 100), {
      cd: 0, reload: 0, hit: 0, jump: 0, vz: 0, money: mode === 'bomb' ? 800 : 0,
      pitch: 0, speed: 0, moving: 0, bloom: 0, spread: 0, zoom: false, lastShot: null,
      kills: 0, infections: 0, hurtAngle: 0, hurtAt: -10, healed: 0, critFlash: 0,
      debuffs: { burn: 0, poison: 0, slow: 0 }
    });
    Object.defineProperties(p, {
      ammo: { enumerable: true, get() { return this.stock[this.weapon].ammo; },
        set(v) { this.stock[this.weapon].ammo = v; } },
      reserve: { enumerable: true, get() { return this.stock[this.weapon].reserve; },
        set(v) { this.stock[this.weapon].reserve = v; } }
    });
    // 弹道使用独立随机流。瞄准预览、帧率和变更开火次数都不消耗敌方决策的随机数。
    s.shotSeed = (s.seed ^ 0x62a9d9ed) >>> 0;
    loadout(p, ['knife', 'pistol']);
    p.spread = spread(p);
    s.cells = freeCells(s);
    if (mode === 'survival') { window.Growth.init(s); wave(s); }
    else if (mode === 'bomb') round(s);
    else bio(s);
    recount(s);
    return s;
  }

  function recount(s) {
    s.alive[0] = s.alive[1] = 0;
    for (const a of s.units) if (!a.dead) s.alive[a.team ? 1 : 0]++;
  }
  function finish(s, won, result) {
    s.phase = 'end';
    s.action = '';
    s.timer = s.progress = 0;
    s.won = won;
    s.result = result;
    s.canHero = false;
    clearEffects(s);
    sound(won ? 'win' : 'lose');
  }
  function clearEffects(s) {
    s.player.hit = s.player.reload = s.player.jump = s.player.vz = s.player.critFlash = 0;
    s.player.lastShot = null;
    s.player.pitch = s.player.bloom = s.player.moving = s.player.speed = 0;
    s.player.zoom = false;
    s.player.spread = spread(s.player);
    for (const a of s.units) a.flash = a.shot = a.charge = 0;
  }
  function roster(n) {
    const count = Math.min(n + 4, 19);
    const base = ['shield', 'drone', 'sniper', 'grunt', 'grunt', 'grunt', 'grunt']
      .filter(k => n >= enemies[k].wave);
    const types = Array.from({ length: count }, (_, i) => base[i % base.length]);
    if (n % enemies.boss.wave === 0) types[0] = 'boss';
    for (const key of ['medic', 'flamer', 'elite', 'toxic', 'frost']) {
      if (n < enemies[key].wave) continue;
      // 先替换普通兵。第 6、7 波为保留最后一名普通兵，借用一名重复的基础兵。
      const first = types.indexOf('grunt');
      const slot = first < types.lastIndexOf('grunt') ? first : types.findIndex((k, i) => types.indexOf(k) !== i);
      types[slot] = key;
    }
    return types;
  }
  function wave(s) {
    const p = s.player, n = s.wave, types = roster(n), boss = types[0] === 'boss';
    const opening = n === 1 ? [{ x: p.x + 6, y: p.y }, { x: p.x + 8, y: p.y - 1 }, { x: p.x + 5, y: p.y + 1 }] : [];
    const cells = s.cells.filter(c => dist(c, p) >= 6 && dist(c, p) <= 18 &&
      opening.every(a => dist(a, c) > 2));
    s.actors = [];
    for (let i = 0; i < types.length; i++) {
      const kind = types[i];
      const pos = opening[i] || cells.splice(Math.floor(rand(s) * cells.length), 1)[0];
      const stats = window.Growth.enemy(n, kind);
      const a = actor(s, pos, kind, 1, stats.hp);
      a.damage = stats.damage;
      a.a = angle(a, p);
      a.cd += n === 1 ? 2 + i * .5 : .6;
      a.cd *= skill(s, a).reaction;
      s.actors.push(a);
    }
    s.units = [p].concat(s.actors);
    s.phase = 'fight';
    s.timer = 0;
    s.objective = boss ? '击败巨型首领' : '清除敌人';
    if (n > 1) notice(s, boss ? '巨型首领来袭！' : '第 ' + n + ' 波');
  }
  function heal(p, amount) {
    if (p.dead || p.hp >= p.maxHp || amount <= 0) return;
    p.healed += amount;
    const units = Math.floor(p.healed + 1e-8);
    p.hp = Math.min(p.maxHp, p.hp + units);
    p.healed = p.hp === p.maxHp ? 0 : Math.max(0, p.healed - units);
  }
  function survival(s) {
    const p = s.player;
    if (p.dead || !s.alive[1]) {
      p.debuffs.burn = p.debuffs.poison = p.debuffs.slow = p.dotRemainder = 0;
    }
    if (p.dead) { finish(s, false, '坚守至第 ' + s.wave + ' 波'); return; }
    if (s.phase === 'fight' && !s.alive[1]) {
      s.phase = 'buy';
      s.timer = 0;
      p.money += 300;
      s.objective = '补给时间';
      milestone('survive',s.wave);
      window.Growth.roll(s);
      notice(s, '守住了！奖励 300 金币');
    }
  }

  function round(s) {
    const p = s.player, m = s.map;
    s.attack = s.side === 'attack' ? 0 : 1;
    s.defuseSeconds = s.size === 20 ? 6 : s.size === 10 ? 4.5 : 4;
    s.route = Math.floor(rand(s) * 2);
    s.barriers = [8, m.w - 8];
    s.bomb = null;
    s.progress = 0;
    s.operator = -1;
    s.actors = [];
    for (let team = 0; team < 2; team++) {
      const base = team === s.attack ? m.spawn : m.enemy;
      // 出生点前留出中央出发通道，队友沿两侧排布，避免遮挡第一人称视野。
      const points = s.cells.filter(c => {
        const front = (c.x - base.x) * Math.cos(base.a);
        return front <= 0 || (front < 4.5 && Math.abs(c.y - base.y) >= Math.max(1, front * .85));
      }).sort((u, v) => dist(u, base) - dist(v, base));
      for (let i = 0; i < s.size; i++) {
        if (!i && !team) {
          if (p.dead) { loadout(p, ['knife', 'pistol']); p.armor = 0; }
          p.owned.forEach(k => { p.stock[k] = { ammo: weapons[k].mag, reserve: weapons[k].mag * 4 }; });
          Object.assign(p, base, { dead: false, hp: 100, jump: 0, vz: 0, flash: 0, hit: 0,
            shot: 0, cd: 0, reload: 0, hurtAt: -10, hurtAngle: 0, pitch: 0, bloom: 0, lastShot: null });
          continue;
        }
        const a = actor(s, points[i], 'human', team, 100);
        a.a = base.a;
        a.site = team === s.attack ? (i % 4 === 3 ? 1 - s.route : s.route) : i % 2;
        a.armor = s.round === 1 ? 0 : 25;
        s.actors.push(a);
      }
    }
    s.units = [p].concat(s.actors);
    s.phase = 'buy';
    s.timer = BUY_SECONDS;
    s.notice = '';
    s.result = '';
    s.objective = s.attack ? '防守 A / B' : '主攻 ' + m.sites[s.route].name + ' 点';
    recount(s);
  }
  function openBattle(s) {
    if (s.timer !== 0 || s.phase !== (s.mode === 'survival' ? 'countdown' : 'buy')) return;
    s.phase = 'fight';
    s.barriers = null;
    if (s.mode === 'survival') {
      s.wave++;
      wave(s);
      recount(s);
      return;
    }
    s.timer = FIGHT_SECONDS;
    if (s.mode === 'bio') {
      s.countdown = 0;
      infect(s, pendingMother.get(s), true);
      pendingMother.delete(s);
      recount(s);
      s.objective = s.player.team ? '近战感染人类' : '抵御感染';
    } else notice(s, s.attack ? '阻止对方安放' : '任一据点均可安放');
  }
  function settle(s, team, reason) {
    const win = team === 0;
    if (win) milestone('bomb');
    s.score[team]++;
    s.streak = win ? 0 : s.streak + 1;
    const reward = win ? 3000 : Math.min(2900, 1900 + (s.streak - 1) * 500);
    s.player.money = Math.min(9000, s.player.money + reward);
    s.progress = 0;
    s.bomb = null;
    s.operator = -1;
    s.action = '';
    if (s.score[team] >= 3) {
      finish(s, win, (win ? '我方获胜' : '对方获胜') + ' · ' + reason);
      return;
    }
    s.phase = 'between';
    clearEffects(s);
    s.timer = 4;
    s.result = (win ? '回合胜利' : '回合失利') + ' · ' + reason;
    s.objective = s.result;
    notice(s, s.result + '  +' + reward, 4);
    sound(win ? 'win' : 'lose');
  }
  function pointAt(s, a) {
    const inReach = c => dist(c, a) < 1.65 && visible(s.map, a, c);
    if (a.dead) return null;
    if (s.bomb) return a.team !== s.attack && inReach(s.bomb) ? s.bomb : null;
    return a.team === s.attack ? s.map.sites.find(inReach) : null;
  }
  function detonate(s, input, dt) {
    const atk = s.attack, def = 1 - atk;
    if (!s.alive[def]) return settle(s, atk, '防守方全灭');
    if (!s.bomb && !s.alive[atk]) return settle(s, def, '进攻方全灭');
    if (s.timer <= 0) return settle(s, s.bomb ? atk : def, s.bomb ? '装置引爆' : '守点成功');
    const p = s.player, local = pointAt(s, p);
    s.action = local ? (s.bomb ? '拆除' : '安放') : '';
    let op = null;
    if (local && input.use && !input.fire) op = p;
    else if (s.operator > 0) {
      const last = s.actors.find(a => a.id === s.operator);
      if (last && pointAt(s, last)) op = last;
    }
    if (!op) op = s.actors.find(a => (s.bomb || a.site === s.route || FIGHT_SECONDS - s.timer > 20) && pointAt(s, a));
    if (!op || s.operator !== op.id) s.progress = 0;
    s.operator = op ? op.id : -1;
    if (!op) return;
    s.progress = Math.min(1, s.progress + dt / (s.bomb ? s.defuseSeconds : 2.5));
    if (s.progress < 1 - 1e-8) return;
    if (s.bomb) return settle(s, def, '装置已拆除');
    s.bomb = pointAt(s, op);
    s.operator = -1;
    s.timer = 30;
    s.progress = 0;
    s.action = '';
    if (atk === 0) p.money = Math.min(9000, p.money + 300);
    s.objective = (atk ? '拆除 ' : '守住 ') + s.bomb.name + ' 点装置';
    notice(s, s.bomb.name + ' 点已安放');
  }

  function bio(s) {
    const p = s.player;
    Object.assign(p, s.map.spawn, { team: 0, kind: 'human', dead: false, hp: 100, maxHp: 100, armor: 0,
      money: BIO_CREDITS, cd: 0, shot: 0, hit: 0, reload: 0, jump: 0, vz: 0, flash: 0,
      protectedUntil: 0, hurtAt: -10, hurtAngle: 0, pitch: 0, bloom: 0, lastShot: null });
    loadout(p, ['knife', 'pistol']);
    s.actors = [];
    const cells = s.cells.filter(c => dist(c, p) > 3);
    for (let i = 0; i < 11; i++) {
      const pos = cells.splice(Math.floor(rand(s) * cells.length), 1)[0];
      s.actors.push(actor(s, pos, 'human', 0, 100));
    }
    s.units = [p].concat(s.actors);
    // 购买前预抽身份，仅在倒计时结束时向 UI 暴露角色。
    pendingMother.set(s, s.units[Math.floor(rand(s) * s.units.length)]);
    Object.assign(s, { phase: 'buy', countdown: BUY_SECONDS, timer: BUY_SECONDS,
      winningTeam: null, roundWon: null, roundInfections: 0, canHero: false, buff: 1,
      won: false, result: '', notice: '', noticeTime: 0, objective: '等待母体出现' });
    recount(s);
  }
  function infect(s, a, mother) {
    a.team = 2;
    a.kind = mother ? 'mother' : 'zombie';
    a.maxHp = a.hp = mother ? 680 : 210;
    a.protectedUntil = mother ? s.time + 1.5 : 0;
    a.cd = .6 * skill(s, a).reaction;
    a.armor = 0;
    a.think = 0;
    a.target = null;
    a.flash = .23;
    if (a === s.player) {
      loadout(a, ['claw']);
      notice(s, mother ? '你是母体！初始减伤 1.5 秒' : '已感染！用利爪感染至少 1 人', 2.6);
    } else if (mother) notice(s, '母体出现！坚持 180 秒', 2.4);
    sound('infect');
  }
  function settleBio(s) {
    const p = s.player, humansWin = s.alive[0] > 0;
    s.winningTeam = humansWin ? 0 : 2;
    const noCredit = !humansWin && p.kind === 'zombie' && !s.roundInfections;
    s.roundWon = !noCredit && s.winningTeam === p.team;
    if (s.roundWon) milestone('bio');
    s.score[s.roundWon ? 0 : 1]++;
    s.won = s.roundWon;
    s.canHero = false;
    s.result = noCredit ? '感染方获胜 · 你未感染其他人' : humansWin ? '人类守住了阵地' : '全员感染';
    if (s.round >= 3) {
      const won = s.score[0] >= 2;
      return finish(s, won, '三回合 ' + s.score[0] + ' 胜 ' + s.score[1] + ' 负 · ' + s.result);
    }
    s.phase = 'between';
    s.timer = 4;
    s.objective = s.roundWon ? '回合胜利' : '回合失利';
    clearEffects(s);
    notice(s, s.result, 4);
    sound(s.roundWon ? 'win' : 'lose');
  }
  function infection(s, input) {
    const p = s.player;
    s.buff = 1 + Math.max(0, 11 - s.alive[0]) * .14;
    s.canHero = !p.team && !p.dead && s.alive[0] <= 3 && p.kind !== 'hero';
    if (!s.alive[0] || !s.alive[1] || s.timer <= 0) return settleBio(s);
    s.objective = p.team ? '近战感染 · 已感染 ' + s.roundInfections : '抵御感染';
    if (s.canHero && input.hero) {
      p.kind = 'hero';
      p.hp = p.maxHp = 200;
      give(p, 'mg');
      s.canHero = false;
      notice(s, '英雄觉醒！获得机枪与强化生命');
    }
  }

  // 相机、画面与命中共用一套单位。俯仰为竖直高度变化 / 前向距离，抬头为正。
  function eyeHeight(p) { return .275 + (p.jump || 0); }
  function heightOf(a) {
    return a.kind === 'elite' ? .89 * 1.3 : a.kind === 'boss' ? 1.5 : a.kind === 'mother' ? 1.09 : .89;
  }
  function elevation(a, time) {
    return a.kind === 'drone' ? .34 + .06 * Math.sin(time * 4 + a.id) : 0;
  }
  function aimAt(s, a, zone) {
    const fraction = a.kind === 'drone' ? .335 : zone === 'head' ? .595 : zone === 'feet' ? .076 : .293;
    return (elevation(a, s.time) + heightOf(a) * fraction - eyeHeight(s.player)) / Math.max(.09, dist(s.player, a));
  }
  function spread(p) {
    const gun = weapons[p.weapon];
    if (!gun.mag) return 0;
    const ads = p.zoom && !p.reload;
    const degrees = (ads ? gun.ads : gun.hip) + p.moving * gun.walk * (ads ? .55 : 1) +
      p.bloom * (ads ? .64 : 1) + (p.jump > .01 ? 2.4 : 0);
    return Math.tan(degrees * Math.PI / 180);
  }
  function shotNoise(s) {
    s.shotSeed = (Math.imul(s.shotSeed, 1664525) + 1013904223) >>> 0;
    return s.shotSeed / 4294967296;
  }
  // 精灵为面向相机的 40 x 40 像素平面，角色的头盔、背包和鞋占据不同宽度。
  function region(a, time, z, offset) {
    const h = heightOf(a), row = 1 - (z - elevation(a, time)) / h;
    if (a.kind === 'drone') {
      const lift = [2,3,4,3][Math.floor(time * 7 + a.id) % 4] / 40;
      const y = row - lift;
      return y >= .265 && y <= .91 && offset <= h * (y < .52 ? .46 : y < .8 ? .34 : .26) ? 'hull' : '';
    }
    if (row < .065 || row > 1) return '';
    const zone = row < .61 ? 'head' : row < .835 ? 'body' : 'feet';
    const half = zone === 'feet' ? (a.kind === 'boss' ? .39 : .265) :
      zone === 'head' ? (row < .22 ? .295 : .387) : .415;
    return offset <= h * half ? zone : '';
  }
  function trace(s, lateral, rise) {
    const p = s.player, gun = weapons[p.weapon].mag > 0;
    let best = gun ? Infinity : 1.48, hit = null;
    const dx = Math.cos(p.a), dy = Math.sin(p.a);
    for (const a of s.actors) {
      if (a.dead || a.team === p.team) continue;
      const x = a.x - p.x, y = a.y - p.y, ahead = x * dx + y * dy;
      if (ahead < .09 || ahead > best) continue;
      const offset = Math.abs(y * dx - x * dy - ahead * lateral);
      if (!gun) {
        const range = Math.hypot(x, y);
        if (range > best || offset > heightOf(a) * .34 + ahead * .52 || !visible(s.map, p, a)) continue;
        hit = { actor: a, zone: 'melee' }; best = range;
        continue;
      }
      if (offset > .75) continue;
      const z = eyeHeight(p) + (p.pitch + rise) * ahead;
      const zone = region(a, s.time, z, offset);
      if (!zone) continue;
      const impact = { x: p.x + ahead * (dx - dy * lateral), y: p.y + ahead * (dy + dx * lateral) };
      if (!visible(s.map, p, impact)) continue;
      hit = { actor: a, zone: zone }; best = ahead;
    }
    return hit;
  }
  function target(s) {
    const hit = !s.player.dead && trace(s, 0, 0);
    return hit ? hit.actor : null;
  }
  function credit(s, a) {
    const p = s.player;
    p.kills++;
    if (a.dead) {
      milestone('first');
      if (s.mode === 'survival' && (a.kind === 'elite' || a.kind === 'boss')) milestone(a.kind);
    }
    sound('kill');
    if (s.mode === 'survival') {
      const reward = enemies[a.kind].reward;
      p.money += reward;
      notice(s, '+' + reward + ' 金币', .8);
    } else if (s.mode === 'bomb') p.money = Math.min(9000, p.money + 200);
  }
  function strike(s, attacker, a, damage, secondary) {
    if (a.dead || a.team === attacker.team) return;
    const p = s.player;
    if (attacker === p && !secondary) { p.hit = .15; sound('hit'); }
    if (a === p) {
      p.hurtAngle = angle(p, attacker);
      p.hurtAt = s.time;
      sound('hurt');
    }
    if (attacker.team === 2 && a.armor > 0) {
      a.armor = 0;
      a.flash = .12;
      if (a === p) notice(s, '护甲抵挡了本次感染');
      return;
    }
    if (attacker.team === 2 && (a.kind !== 'hero' || damage >= a.hp)) {
      infect(s, a, false);
      if (attacker === p) {
        p.infections++;
        s.roundInfections++;
        credit(s, a);
      }
      return;
    }
    if (a.kind === 'mother' && a.protectedUntil - s.time > 1e-8) damage = Math.round(damage * .35);
    if (!secondary && a.shield && Math.cos(angle(a, attacker) - a.a) > .36 && attacker.weapon !== 'sniper') {
      const blocked = Math.min(a.shield, Math.round(.83 * damage));
      a.shield -= blocked;
      damage -= blocked;
      if (a.shield === 0) notice(s, '盾牌已破', .7);
    }
    const absorbed = Math.min(a.armor, Math.ceil(damage * .7));
    a.flash = .12;
    a.armor -= absorbed;
    if (attacker === p && !secondary && p.lastShot) {
      p.lastShot.damage = damage - absorbed;
      p.lastShot.absorbed = absorbed;
    }
    a.hp = Math.max(0, a.hp - (damage - absorbed));
    if (a.hp) return;
    a.dead = true;
    a.shot = a.charge = 0;
    if (a === p) p.hit = p.reload = p.jump = p.vz = 0;
    if (attacker === p) credit(s, a);
    if (a === p && s.mode === 'bomb') notice(s, '已阵亡 · 8 倍速观战', 8);
  }
  // 溅射与持续伤害只进入扣血和奖励流程，不再次触发暴击、吸血和异常状态。
  function upgradedHit(s, a, base, stats) {
    const p = s.player, before = a.hp;
    const crit = stats.crit > 0 && rand(s) < stats.crit;
    const damage = Math.round(base * stats.damage * (crit ? 2 : 1));
    if (p.lastShot) p.lastShot.crit = crit;
    if (crit) p.critFlash = .25;
    strike(s, p, a, damage);
    heal(p, (before - a.hp) * stats.leech);
    if (!a.dead) {
      if (stats.burn) a.burn = 2;
      if (stats.poison) a.poison = 4;
      if (stats.slow) a.slow = 2;
    }
    if (!stats.blast) return;
    s.effects.push({ x: a.x, y: a.y, kind: 'blast', life: .32 });
    for (const b of s.actors) {
      if (b === a || b.dead || dist(a, b) > 2.6 || !visible(s.map, a, b)) continue;
      strike(s, p, b, Math.round(damage * stats.blast), true);
    }
  }
  function statuses(s, stats, dt) {
    const p = s.player;
    p.critFlash = Math.max(0, p.critFlash - dt);
    for (let i = s.effects.length - 1; i >= 0; i--) {
      const fx = s.effects[i];
      fx.life -= dt;
      if (fx.life <= 1e-8) s.effects.splice(i, 1);
    }
    heal(p, dt * (stats.regen + (s.time - p.hurtAt > 5 ? 9 : 0)));
    for (const a of s.actors) {
      if (a.dead || !(a.burn || a.poison || a.slow)) continue;
      a.dotRemainder += stats.burn * Math.min(a.burn, dt) + stats.poison * Math.min(a.poison, dt);
      a.burn = a.burn > dt + 1e-8 ? a.burn - dt : 0;
      a.poison = a.poison > dt + 1e-8 ? a.poison - dt : 0;
      a.slow = a.slow > dt + 1e-8 ? a.slow - dt : 0;
      const damage = Math.floor(a.dotRemainder + 1e-8);
      if (damage > 0) {
        a.dotRemainder = Math.max(0, a.dotRemainder - damage);
        strike(s, p, a, damage, true);
      }
    }
  }
  function fire(s, stats) {
    const p = s.player, w = weapons[p.weapon];
    if (p.cd > 0 || p.reload) return;
    if (w.mag && p.ammo <= 0) {
      if (p.reserve) reload(p);
      else notice(s, '弹药用尽，切换武器', .8);
      return;
    }
    if (w.mag) p.ammo--;
    p.shot = .105;
    p.cd = stats ? w.interval / stats.haste : w.interval;
    sound(p.weapon);
    const cone = spread(p);
    const radius = cone ? Math.sqrt(shotNoise(s)) * cone : 0;
    const theta = cone ? shotNoise(s) * 2 * Math.PI : 0;
    const x = radius * Math.cos(theta), y = radius * Math.sin(theta);
    const hit = trace(s, x, y);
    p.lastShot = { time: s.time, weapon: p.weapon, spread: cone, x: x, y: y,
      zone: hit ? hit.zone : '', id: hit ? hit.actor.id : null, damage: 0, absorbed: 0, crit: false, killed: false };
    if (w.mag) p.bloom = Math.min(w.limit, p.bloom + w.kick);
    if (!hit) return;
    const a = hit.actor, base = w.damage * zoneDamage[hit.zone];
    if (stats) upgradedHit(s, a, base, stats);
    else strike(s, p, a, Math.round(base * (p.team === 2 ? 1 : s.buff)));
    if (p.lastShot) p.lastShot.killed = a.dead;
    if (a.dead && hit.zone === 'head') milestone('head');
  }
  function control(s, input, dt, stats) {
    const p = s.player;
    if (p.dead) return;
    p.a = wrap(p.a + (input.turn || 0));
    p.pitch = input.level ? 0 : Math.max(-.68, Math.min(.68, p.pitch + (input.tilt || 0)));
    if (input.switchTo) equip(p, input.switchTo);
    const gun = weapons[p.weapon];
    p.zoom = !!(input.aim && gun.mag && !p.reload && !input.reload);
    const speed = p.zoom ? gun.adsSpeed : gun.speed;
    const f = input.forward || 0, r = input.right || 0;
    const slow = p.debuffs.slow > 0 ? .75 : 1;
    const maxSpeed = speed * slow * (stats ? stats.speed : 1);
    const stride = dt * maxSpeed / Math.max(1, Math.hypot(f, r));
    const px = p.x, py = p.y;
    const dx = Math.cos(p.a), dy = Math.sin(p.a);
    move(s.map, p, stride * (dx * f - dy * r), stride * (dy * f + dx * r));
    if (s.barriers) {
      if (p.team === s.attack) p.x = Math.min(p.x, s.barriers[0] - p.radius);
      else p.x = Math.max(p.x, s.barriers[1] + p.radius);
    }
    p.speed = Math.hypot(p.x - px, p.y - py) / dt;
    p.moving = Math.min(1, p.speed / maxSpeed);
    p.bloom = gun.mag ? Math.max(0, p.bloom - gun.recover * dt) : 0;
    if (input.jump && !p.jump) p.vz = 2.6;
    p.vz -= 9 * dt;
    p.jump = Math.max(0, p.jump + p.vz * dt);
    if (!p.jump) p.vz = 0;
    if (input.reload) reload(p);
    if (p.reload) {
      const w = weapons[p.weapon];
      p.reload += dt * (stats ? stats.reload : 1) / w.load;
      if (p.reload >= 1) {
        const amount = Math.min(w.mag - p.ammo, p.reserve);
        p.ammo += amount;
        p.reserve -= amount;
        p.reload = 0;
      }
    }
    if (input.fire && s.phase === 'fight') fire(s, stats);
    if (p.reload) p.zoom = false;
    p.spread = spread(p);
  }

  // 玩家持续伤害独立于敌人身上的强化状态。直接伤害先扣护甲，尾伤扣生命。
  function afflictions(s, dt) {
    const p = s.player, debuffs = p.debuffs;
    if (!(debuffs.burn || debuffs.poison || debuffs.slow)) return;
    // 最后一名敌人本帧倒下时立即清场，不能同帧被尾伤反杀。
    if (!s.actors.some(a => !a.dead)) return;
    p.dotRemainder += 4 * Math.min(dt, debuffs.burn) + 2 * Math.min(dt, debuffs.poison);
    for (const key of ['burn', 'poison', 'slow']) {
      debuffs[key] = debuffs[key] > dt + 1e-8 ? debuffs[key] - dt : 0;
    }
    const damage = Math.floor(p.dotRemainder + 1e-8);
    p.dotRemainder = debuffs.burn || debuffs.poison ? Math.max(0, p.dotRemainder - damage) : 0;
    if (!damage) return;
    p.hurtAt = s.time;
    p.hp = Math.max(0, p.hp - damage);
    if (!p.hp) p.dead = true;
  }
  function treat(s, medic) {
    let patient = null;
    for (const a of s.actors) {
      if (a.dead || a === medic || a.team !== medic.team || a.hp >= a.maxHp) continue;
      if (dist(medic, a) > 5 || !visible(s.map, medic, a)) continue;
      if (!patient || a.hp / a.maxHp < patient.hp / patient.maxHp) patient = a;
    }
    if (!patient) return false;
    const amount = Math.max(12, Math.min(36, Math.round(patient.maxHp * .18)));
    patient.hp = Math.min(patient.maxHp, patient.hp + amount);
    medic.a = angle(medic, patient);
    medic.healTarget = patient.id;
    medic.healFx = patient.healFx = .6;
    medic.cd = 3.2;
    return true;
  }
  // 观察与武器冷却并行。离开射程、丢失视野或换目标都要重新观察，近身可直接反击。
  function engage(s, a, target, ai, d, inSight) {
    if (!ai.observe) return inSight;
    if (!inSight) { a.watchId = null; return false; }
    if (a.watchId !== target.id) {
      a.watchId = target.id;
      a.watchUntil = s.time + ai.observe;
    }
    return d <= 4 || s.time + 1e-8 >= a.watchUntil;
  }
  function soldier(s, a, dt, stats) {
    const p = s.player, d = dist(a, p), ai = skill(s, a);
    if (a.kind === 'medic' && a.cd <= 0 && treat(s, a)) return;
    const spec = enemies[a.kind];
    const boss = a.kind === 'boss', drone = a.kind === 'drone', sniper = a.kind === 'sniper';
    const stop = sniper ? 14 - ai.push : drone ? 4 - ai.push :
      boss || a.kind === 'shield' ? 1.25 - .3 * ai.push : 3.3 - ai.push;
    const pace = a.slow > 0 ? 1 - stats.slow : 1;
    const speed = (drone ? 2.1 : sniper ? .8 : boss ? 1.25 : 1.12) * ai.speed * pace;
    const seen = visible(s.map, a, p), facing = a.a;
    const ready = engage(s, a, p, ai, d, seen && d <= (sniper ? 18 : 9) + 2 * ai.push);
    if (!seen || (d > stop && !a.charge)) walk(s, a, p, speed * dt);
    if (!seen) { a.charge = 0; return; }
    a.a = angle(a, p);
    if (a.shield) {
      // 重盾无法瞬间转身。近身绕后时有短暂窗口，盾兵重新对正后才能射击。
      const delta = wrap(a.a - facing), maxTurn = 1.35 * dt * ai.speed;
      a.a = wrap(facing + Math.max(-maxTurn, Math.min(maxTurn, delta)));
      if (Math.abs(delta) > .48) return;
    }
    if (drone && d < 6) {
      const drift = Math.sin(s.time * 2 + a.id) * 1.75 * dt * pace;
      move(s.map, a, -Math.sin(a.a) * drift, Math.cos(a.a) * drift);
    }
    if (!ready) { a.charge = 0; return; }
    if (a.cd > 0) return;
    if (sniper || spec.windup) {
      if (a.charge <= 0) { a.charge = sniper ? ai.reaction : spec.windup; return; }
      a.charge = a.charge > dt + 1e-8 ? a.charge - dt : 0;
      if (a.charge > 0) return;
    }
    a.shot = .14;
    a.cd = ((boss ? 1.12 : sniper ? 3.3 : 2.4) + rand(s) * .85) * ai.interval;
    const chance = (sniper ? .92 : d < 2 ? .88 : .62) * (p.jump > .18 ? .36 : 1);
    if (rand(s) < Math.min(.97, chance * ai.accuracy)) {
      strike(s, a, p, a.damage);
      if (!p.dead && spec.effect) p.debuffs[spec.effect] = spec.duration;
    }
  }
  // 低频索敌，开火前再核验一次遮挡。目标用数组下标存储，避免循环引用。
  function track(s, a, dt, ai) {
    a.think -= dt;
    const last = a.target === null ? null : s.units[a.target];
    if (a.think > 0 && (!last || (!last.dead && last.team !== a.team))) return last;
    a.target = null;
    a.think = (.14 + rand(s) * .12) * ai.reaction;
    let best = Infinity;
    for (let i = 0; i < s.units.length; i++) {
      const b = s.units[i];
      if (b.dead || b.team === a.team) continue;
      let d = (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
      if (d >= best) continue;
      if (a.team !== 2) {
        if (!visible(s.map, a, b)) continue;
      } else if (ai.push > 0 && !visible(s.map, a, b)) {
        // 困难感染者会舍弃略近但隔墙的人类，优先扑向暴露者。
        d += 9;
        if (d >= best) continue;
      }
      a.target = i;
      best = d;
    }
    return a.target === null ? null : s.units[a.target];
  }
  function tactic(s, a, dt) {
    if (!s.bomb && a.team === s.attack && a.site !== s.route && FIGHT_SECONDS - s.timer > 12) a.site = s.route;
    const goal = s.bomb || s.map.sites[a.site];
    const ai = skill(s, a), target = track(s, a, dt, ai), d = target ? dist(a, target) : Infinity;
    if (s.operator === a.id) return;
    const rush = s.bomb ? s.attack !== a.team : s.attack === a.team;
    const hold = rush ? .73 + a.id % 4 * .31 : 1.3 + a.id % 3 * .7;
    const fromSite = dist(a, goal);
    // 只允许已到位的守点者沿视线小幅前压，安拆者和赶往目标的队员不绕路。
    if (ai.push > 0 && !rush && target && d < 9 && fromSite <= hold + ai.push &&
        visible(s.map, a, goal) && visible(s.map, a, target)) {
      const advance = Math.min(2.1 * ai.speed * dt, hold + ai.push - fromSite, d - 4);
      if (advance > 0) move(s.map, a, (target.x - a.x) / d * advance, (target.y - a.y) / d * advance);
    } else if (fromSite > hold || !visible(s.map, a, goal)) {
      walk(s, a, goal, dt * (rush ? 1.94 : 2.1) * ai.speed);
    } else if (!target && !s.bomb && a.team !== s.attack && FIGHT_SECONDS - s.timer > 5) {
      const other = s.map.sites[1 - a.site];
      if (s.units.some(b => !b.dead && b.team !== a.team && dist(b, other) < 6.5)) a.site = 1 - a.site;
    }
    const inRange = !!target && d <= 18 + 3 * ai.push;
    if (inRange) a.a = angle(a, target);
    if (!ai.observe && a.cd > 0) return;
    const ready = engage(s, a, target, ai, d, inRange && visible(s.map, a, target));
    if (a.cd > 0 || !ready) return;
    a.cd = (.64 + rand(s) * .5 + s.size * .014) * ai.interval;
    a.shot = .11;
    const chance = (d < 4 ? .7 : d < 10 ? .53 : .32) * (target.jump > .18 ? .3 : 1);
    if (rand(s) < chance * ai.accuracy) strike(s, a, target, s.round === 1 ? 17 : 21);
  }
  function contagion(s, a, dt) {
    const ai = skill(s, a), t = track(s, a, dt, ai);
    if (!t) { if (ai.observe) a.watchId = null; return; }
    const d = dist(a, t);
    if (a.team === 2) {
      // 简单感染者跟丢视野时先搜索片刻。延迟只触发一次，持续遮挡仍会走绕行路线。
      const seen = (d <= .81 || ai.push < 0) && visible(s.map, a, t);
      if (ai.push < 0 && !seen) {
        if (!a.searchUntil) a.searchUntil = s.time + .4;
        if (s.time + 1e-8 < a.searchUntil) return;
      } else if (a.searchUntil) a.searchUntil = 0;
      if (d > .81 || !seen) {
        walk(s, a, t, dt * (a.kind === 'mother' ? 2.65 : 2.35) * ai.speed);
      } else if (a.cd <= 0 && !(t.jump > .26)) {
        a.a = angle(a, t);
        a.shot = .22;
        a.cd = .88 * ai.interval;
        strike(s, a, t, 80);
      }
      return;
    }
    a.a = angle(a, t);
    if (d < 5 - ai.push) {
      const heading = a.a + Math.PI + Math.sin(a.id * 19 + s.time) * .8;
      move(s.map, a, Math.cos(heading) * dt * 1.68 * ai.speed, Math.sin(heading) * dt * 1.68 * ai.speed);
    } else if (ai.push > 0 && d > 9 && visible(s.map, a, t)) {
      // 困难人类会主动缩短远距离交火，但不追进近战区。
      walk(s, a, t, dt * 1.68 * ai.speed);
      a.a = angle(a, t);
    }
    if (!ai.observe && a.cd > 0) return;
    const ready = engage(s, a, t, ai, d, d <= 13 + 2 * ai.push && visible(s.map, a, t));
    if (a.cd > 0 || !ready) return;
    a.a = angle(a, t);
    a.shot = .1;
    a.cd = (.58 + .5 * rand(s)) * ai.interval;
    if (rand(s) < .6 * ai.accuracy) strike(s, a, t, Math.round(12 * s.buff));
  }
  // 先执行寻路和攻击，再决定精灵朝向。只用本次自主位移，不把碰撞分离当成转身。
  function act(s, a, dt, stats) {
    const x = a.x, y = a.y, facing = a.a, firing = a.shot, treating = a.healTarget;
    if (s.mode === 'survival') soldier(s, a, dt, stats);
    else if (s.mode === 'bomb') tactic(s, a, dt);
    else contagion(s, a, dt);
    // 格挡方向参与伤害计算，始终沿用重盾的独立转速。出手帧精确对准目标。
    if (a.shield || a.shot > firing || a.healTarget !== treating) return;
    if (a.shot > 0 || a.healTarget !== null) { a.a = facing; return; }
    // 步兵的转身略慢于玩家持刀贴身绕行。短射击间隔的人类 AI 与飞行单位转向更快。
    const rate = s.mode === 'survival' && a.kind !== 'drone' ? 4.6 : 9;
    let desired = a.a;
    if (s.operator === a.id) {
      const goal = s.bomb || pointAt(s, a);
      if (goal && dist(a, goal) > .05) desired = angle(a, goal);
    } else if (a.cd > Math.PI / rate + .03 && !a.charge && (a.x !== x || a.y !== y)) {
      // 行进时朝前，提前留出半圈的转向时间瞄准目标。
      desired = Math.atan2(a.y - y, a.x - x);
    }
    const delta = wrap(desired - facing), limit = dt * rate;
    a.a = Math.abs(delta) <= limit ? desired : wrap(facing + Math.sign(delta) * limit);
  }
  // 轻微分离角色，避免同格集火时精灵完全重叠。玩家不被 AI 推移。
  function separate(s, dt) {
    const list = s.units;
    for (let i = 1; i < list.length; i++) {
      const a = list[i];
      if (a.dead) continue;
      for (let j = 0; j < i; j++) {
        const b = list[j];
        if (b.dead) continue;
        const x = a.x - b.x, y = a.y - b.y, min = a.radius + b.radius + .1;
        if (x * x + y * y >= min * min) continue;
        const d = Math.hypot(x, y);
        // 两名队员在窄角落交错时限制排斥速度，仍能沿距离场前进。
        const scale = Math.min(.5, dt * 3.1) * Math.min(.14, min - d) / (d || 1);
        const sx = (d ? x : 1) * scale, sy = y * scale;
        move(s.map, a, sx, sy);
        if (j) move(s.map, b, -sx, -sy);
      }
    }
  }
  function tick(s, input, dt) {
    s.time += dt;
    s.timer = s.timer - dt < 1e-8 ? 0 : s.timer - dt;
    s.noticeTime -= dt;
    if (s.noticeTime <= 0) s.notice = '';
    if (s.phase === 'between') {
      if (s.timer <= 0) {
        s.round++;
        if (s.mode === 'bomb') round(s);
        else bio(s);
      }
      return;
    }
    for (const a of s.units) {
      a.flash = Math.max(0, a.flash - dt);
      a.shot = Math.max(0, a.shot - dt);
      if (a.healFx > 0) {
        a.healFx = a.healFx > dt + 1e-8 ? a.healFx - dt : 0;
        if (!a.healFx) a.healTarget = null;
      }
      a.cd = Math.max(0, a.cd - dt);
    }
    s.player.hit = Math.max(0, s.player.hit - dt);
    const stats = s.mode === 'survival' ? window.Growth.stats(s) : null;
    if (stats) statuses(s, stats, dt);
    control(s, input, dt, stats);
    if (s.phase === 'buy' || s.phase === 'countdown') {
      if (s.mode === 'bio') s.countdown = s.timer;
      if (s.timer === 0) openBattle(s);
      return;
    }
    if (s.phase === 'fight' && !s.countdown) {
      if (stats) afflictions(s, dt);
      for (const a of s.actors) {
        if (stats && s.player.dead) break;
        if (a.dead) continue;
        act(s, a, dt, stats);
      }
      separate(s, dt);
    }
    recount(s);
    if (s.mode === 'survival') survival(s);
    else if (s.mode === 'bomb') detonate(s, input, dt);
    else infection(s, input);
  }
  function step(s, input, dt) {
    if (s.phase === 'end' || frozen(s) || !(dt > 0) || !Number.isFinite(dt)) return;
    const fast = s.player.dead && s.phase === 'fight';
    const elapsed = dt * (fast ? 8 : 1), steps = Math.ceil(elapsed * 60);
    const first = input || {};
    const held = steps > 1 ? { forward: first.forward, right: first.right, fire: first.fire,
      aim: first.aim, use: first.use } : first;
    for (let i = 0; i < steps && s.phase !== 'end'; i++) {
      tick(s, i ? held : first, elapsed / steps);
      if (frozen(s) || (fast && s.phase !== 'fight')) break;
    }
  }
  const Sim = window.Sim = { create: create, step: step, buy: buy, items: items,
    closeShop: closeShop, frozen: frozen, canBuy: canBuy,
    target: target, aimAt: aimAt, spread: spread, heightOf: heightOf, eyeHeight: eyeHeight,
    elevation: elevation, zoneDamage: zoneDamage,
    weapons: weapons, enemies: enemies, onSound: null, onMilestone: null };
}());
