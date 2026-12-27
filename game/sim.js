// 游戏规则、射线命中和寻路。不依赖渲染帧率、DOM 或平台 API。
(function () {
  'use strict';
  const BUY_SECONDS = 10, FIGHT_SECONDS = 180, BIO_SECONDS = 90, WIN_SCORE = 12, BIO_CREDITS = 5200;
  const pendingMother = new WeakMap();
  const Rogue=window.Rogue, Engineer=window.Engineer, Bounty=window.Bounty, Bosses=window.Bosses, Treasures=window.Treasures;
  const {Evolution,Gadgets,Market}=window;
  // 缺失依赖时留给 main.js 的加载重试界面处理，避免半初始化的战斗内核。
  if(!Rogue||!Engineer||!Bounty||!Bosses||!Treasures||!Evolution||!Gadgets||!Market)return;
  // 图鉴、出场顺序和击败奖励共用此表。首领只在自身首波的整数倍出现。
  const enemies = {
    grunt:  { name: '普通兵', wave: 1, reward: 200 },
    shield: { name: '防爆盾兵', wave: 2, reward: 300 },
    runner: { name: '疾行兵', wave: 2, reward: 220 },
    drone:  { name: '无人机', wave: 3, reward: 230 },
    medic:  { name: '医疗兵', wave: 3, reward: 320 },
    sniper: { name: '狙击兵', wave: 4, reward: 300 },
    flamer: { name: '燃烧兵', wave: 4, reward: 280, effect: 'burn', duration: 2, windup: .7 },
    bomber: { name: '自爆兵', wave: 4, reward: 260, windup: .9 },
    elite:  { name: '精英兵', wave: 5, reward: 480 },
    boss:   { name: '巨型首领', wave: 5, reward: 1100 },
    toxic:  { name: '毒雾兵', wave: 6, reward: 280, effect: 'poison', duration: 4, windup: .8 },
    frost:  { name: '冰霜兵', wave: 7, reward: 280, effect: 'slow', duration: 2.5, windup: .9 }
  };
  const weapons = {
    rocket: { name: '火箭筒', slot: 'primary', mag: 5, damage: 480, interval: .72, speed: 2.26,
      adsSpeed: 1.29, hip: .2, ads: .04, walk: .7, kick: .55, limit: .9, recover: 1.8, radius: 4.3 },
    launcher: { name: '榴弹枪', mag: 4, damage: 282, interval: .65, load: 1.85, speed: 2.46,
      adsSpeed: 1.46, hip: .32, ads: .08, walk: 1.04, kick: .52, limit: 1.25, recover: 1.72 },
    blade: { name: '星辉重剑', mag: 0, damage: 520, waveDamage: 225, interval: .54, speed: 3.45,
      reach: 1.95, arcCos: .54, waveSpeed: 16, range: 10, halfWidth: .8, depth: .15 },
    pistol: { name: '标配', slot: 'secondary', price: 0, mag: 12, damage: 26, interval: .155, load: 1.25,
      speed: 3.05, adsSpeed: 1.75, hip: .32, ads: .09, walk: 1.35, kick: .36, limit: 1.4, recover: 1.65,
      ranges: [[12,78,26,22],[Infinity,66,22,18]], desc: '稳定点射' },
    sheriff: { name: '正义', slot: 'secondary', price: 800, mag: 6, damage: 55, interval: .25, load: 2.25,
      speed: 2.88, adsSpeed: 1.6, hip: .25, ads: .06, walk: 2.24, kick: .91, limit: 2.9, recover: 2.58,
      ranges: [[12,159,55,46],[Infinity,145,50,42]], desc: '重型转轮' },
    shorty: { name: '短炮', slot: 'secondary', price: 300, mag: 2, damage: 11, pellets: 15, interval: .335, load: 1.75,
      speed: 2.88, adsSpeed: 1.61, hip: 4, ads: 3.55, walk: 1.22, kick: .82, limit: 1.2, recover: 2.1,
      ranges: [[2.8,22,11,9],[6,12,6,5],[Infinity,6,3,2]], desc: '双管霰弹' },
    frenzy: { name: '狂怒', slot: 'secondary', price: 450, mag: 15, damage: 26, interval: .1, load: 1.5,
      speed: 3.05, adsSpeed: 1.68, hip: .45, ads: .14, walk: 1.65, kick: .54, limit: 2.7, recover: 2.06,
      ranges: [[8,78,26,22],[Infinity,63,21,17]], desc: '全自动' },
    smg: { name: '冲锋枪', slot: 'primary', price: 950, mag: 30, damage: 24, interval: .066, load: 1.35,
      speed: 3, adsSpeed: 1.86, hip: .42, ads: .14, walk: .98, kick: .36, limit: 2.46, recover: 2.48,
      ranges: [[6,48,24,16],[12,38,19,12],[Infinity,30,15,10]], desc: '贴身扫射' },
    rifle: { name: '步枪', slot: 'primary', price: 1200, mag: 30, damage: 32, interval: .113, load: 1.55,
      speed: 2.84, adsSpeed: 1.62, hip: .39, ads: .075, walk: 1.62, kick: .38, limit: 1.75, recover: 1.96, desc: '中距连射' },
    mg: { name: '轻机枪', slot: 'primary', price: 2100, mag: 60, damage: 26, interval: .077, load: 2.25,
      speed: 2.48, adsSpeed: 1.38, hip: .65, ads: .18, walk: 2, kick: .43, limit: 2.66, recover: 2.5, desc: '机动压制' },
    hmg: { name: '重机枪', slot: 'primary', price: 3400, mag: 100, damage: 36, interval: .084, load: 3.2,
      speed: 2.06, adsSpeed: 1.04, hip: .86, ads: .21, walk: 2.77, kick: .52, limit: 3.04, recover: 2.2, desc: '重火力' },
    sniper: { name: '狙击枪', slot: 'primary', price: 2800, mag: 6, damage: 175, interval: .92, load: 1.85,
      speed: 2.53, adsSpeed: 1.38, hip: 2.1, ads: .018, walk: 2.7, kick: 1.55, limit: 2.2, recover: 2.7, desc: '穿盾重击' },
    knife: { name: '小刀', slot: 'melee', price: 0, mag: 0, damage: 96, interval: .36, speed: 3.55, desc: '近战加速' },
    claw: { name: '利爪', price: 0, mag: 0, damage: 80, interval: .56, speed: 3.75, desc: '近战感染' }
  };
  weapons.launcher.slot = 'primary';
  weapons.blade.slot = 'melee';
  const zoneDamage = { head: 2, body: 1, feet: .65, hull: 1, melee: 1 };
  function impactPower(w, zone, distance) {
    if (!w.ranges) return w.damage * zoneDamage[zone];
    // 轻量战场 1 格折算 2.5 米，副武器和冲锋枪按距离、身体分区和每颗弹丸分别取值。
    const row = w.ranges.find(range => distance <= range[0]);
    return row[zone === 'head' ? 1 : zone === 'feet' ? 3 : 2];
  }
  const shop = {
    smg: weapons.smg, rifle: weapons.rifle, mg: weapons.mg, hmg: weapons.hmg, sniper: weapons.sniper,
    pistol: weapons.pistol, sheriff: weapons.sheriff, shorty: weapons.shorty, frenzy: weapons.frenzy,
    armor: { name: '护甲', price: 500, desc: '护甲补至 50' },
    ammo: { name: '弹药', price: 150, desc: '满匣 +4 匣' }
  };
  // 比例只调整生存局。团队模式继续遵守各自的人数和回合经济。
  const rules = {
    easy:       { count: 1,   gold: 100, damage: 1 },
    normal:     { count: 1.4, gold: 85,  damage: 1 },
    hard:       { count: 2,   gold: 70,  damage: 1 },
    impossible: { count: 3,   gold: 50,  damage: 1.32 }
  };
  function gold(level, amount) { return Math.round(amount * rules[level].gold / 100); }
  // 只调对手行为，队友和中档共用原始数值。生化中玩家阵营会在局内变化。
  // push 调整接战和停步距离。observe 表示中远距离目标刚暴露时先观察的秒数。
  const standard = { accuracy: 1, interval: 1, speed: 1, reaction: 1, push: 0, observe: 0 };
  const difficultyScales = {
    survival: {
      easy: { accuracy: .72, interval: 1.29, speed: .82, reaction: 1.32, push: -1, observe: .2 },
      hard: { accuracy: 1.21, interval: .8, speed: 1.17, reaction: .76, push: 1, observe: 0 },
      impossible: { accuracy: 1.21, interval: .78, speed: 1.2, reaction: .58, push: 1.6, observe: 0 }
    },
    bomb: {
      easy: { accuracy: .84, interval: 1.14, speed: .96, reaction: 1.3, push: -1, observe: .16 },
      hard: { accuracy: 1.13, interval: .9, speed: 1.04, reaction: .73, push: 1, observe: 0 },
      impossible: { accuracy: 1.13, interval: .86, speed: 1.07, reaction: .55, push: 1.6, observe: 0 }
    },
    // 20 人同队时集火会放大单人差距，缩小倍率保留玩家扭转战局的空间。
    bomb20: {
      easy: { accuracy: .91, interval: 1.08, speed: .98, reaction: 1.2, push: -.5, observe: .08 },
      hard: { accuracy: 1.07, interval: .95, speed: 1.02, reaction: .83, push: .5, observe: 0 },
      impossible: { accuracy: 1.07, interval: .92, speed: 1.04, reaction: .66, push: 1, observe: 0 }
    },
    bio: {
      easy: { accuracy: .72, interval: 1.28, speed: .82, reaction: 1.35, push: -1, observe: .2 },
      hard: { accuracy: 1.25, interval: .78, speed: 1.16, reaction: .7, push: 1, observe: 0 },
      impossible: { accuracy: 1.25, interval: .74, speed: 1.19, reaction: .52, push: 1.6, observe: 0 }
    }
  };
  const gentleMutant = Object.assign({}, difficultyScales.bio.easy, { speed: .88 });
  function skill(s, a) {
    if (s.difficulty === 'normal' || a.team === s.player.team) return standard;
    if (s.mode === 'bio' && s.difficulty === 'easy' && a.team === 2) return gentleMutant;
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
  // 相同路程的岔路优先走人少的一侧。每格只选一次，同伴临时穿过不会引起原地变向。
  function turn(s,a,here,dest,field) {
    const old=a.turn;
    if(old&&old.here===here&&old.dest===dest&&field[old.next]===field[here]-1)return old.next;
    const m=s.map,need=field[here]-1;
    let next=here,best=Infinity;
    for(let i=0;i<4;i++){
      const dir=s.dirs[(i+a.id)%4],k=here+dir;
      if(field[k]!==need)continue;
      const x=k%m.w+.5,y=Math.floor(k/m.w)+.5;
      let busy=0;
      for(const b of s.actors){
        if(b===a||b.dead||b.team!==a.team)continue;
        const dx=b.x-x,dy=b.y-y;
        const r=dx*dx+dy*dy;
        if(r<3)busy+=(3-r);
        if(b.turn&&b.turn.next===k&&b.turn.here===cell(m,b))busy+=1.5;
      }
      if(busy<best){best=busy;next=k;}
      if(!busy)break;
    }
    a.turn={here,dest,next};
    return next;
  }
  function walk(s, a, goal, speed) {
    const m = s.map, here = cell(m, a), dest = cell(m, goal);
    let x = goal.x, y = goal.y;
    if (here !== dest) {
      const field = flow(s, dest);
      let next=here;
      if(s.alive[a.team?1:0]>=5)next=turn(s,a,here,dest,field);
      else for (let i = 0; i < 4; i++) {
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
  function slots(p) { return Object.assign({}, p.slots); }
  function equip(p, id) {
    if (!id || !p.owned.includes(id) || p.weapon === id || p.slots[weapons[id].slot] !== id) return;
    p.weapon = id;
    p.reload = p.shot = p.bloom = p.spread = 0;
    p.lastShot = null;
    p.zoom = false;
  }
  // 购买记录独立于战场槽。已买枪只调换槽位，不重新发放弹药。
  function capacity(p,id=p.weapon,boost=p.magBoost||0) {
    const w=weapons[id];
    if(!w||!w.mag)return 0;
    return Number.isFinite(w.price)?Math.ceil(w.mag*(100+boost)/100):w.mag;
  }
  function give(p, id) {
    const w = weapons[id];
    if (!p.owned.includes(id)) {
      p.owned.push(id);
      const size=capacity(p,id);
      p.stock[id] = { ammo:size, reserve:size*4 };
    }
    if (id === 'claw') { p.weapon = id; return; }
    p.slots[w.slot] = id;
    equip(p, id);
  }
  function loadout(p, ids) {
    p.stock = {};
    p.owned = [];
    p.slots = { primary: '', secondary: '', melee: '' };
    p.weapon = '';
    p.reload = p.shot = p.spread = p.bloom = 0;
    p.zoom = false;
    p.lastShot = null;
    ids.forEach(id => give(p, id));
  }
  function resupply(p, magazines, fill) {
    // 补给按武器独立记账。弹药包只给携带的枪加备弹，付费补给也覆盖仓库。
    for (const id of p.owned) {
      const w = weapons[id], stock = p.stock[id];
      if (id === 'rocket' || !w.mag || (!fill && p.slots[w.slot] !== id)) continue;
      const size=capacity(p,id);
      if (fill) stock.ammo = size;
      stock.reserve += size * magazines;
    }
    if (fill) p.reload = 0;
  }
  function canBuy(s) {
    return s.phase === 'buy' && (s.mode === 'survival' || s.timer > 0) && !s.player.dead;
  }
  function frozen(s) {
    return s.mode === 'survival' && (s.phase === 'buy' || s.xp.choices.length>0);
  }
  // Only a manual close can start the next survival countdown. A tab change never advances time.
  function closeShop(s) {
    if (!frozen(s) || s.phase!=='buy' || s.player.dead) return false;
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
    return Object.keys(shop).map(id => {
      const item = shop[id], owned = p.owned.includes(id);
      const equipped = owned && (item.slot === 'primary' && p.owned.includes('rocket') ?
        p.previousPrimary === id : p.slots[item.slot] === id);
      const full = id === 'armor' && p.armor >= 50;
      const desc = id === 'armor' && s.mode === 'bio' ? '抵挡一次感染爪击' : item.desc;
      return { id, name: item.name, price: owned ? 0 : item.price, slot: item.slot, owned, equipped,
        desc: full ? '护甲已满' : desc,
        disabled: closed || equipped || full || (!owned && p.money < item.price) };
    });
  }
  // 获得任一材料时都能完成，不要求某一固定购买顺序。只在本波商店展示本波的新武器。
  function evolve(s) {
    if(!s.evolution)return '';
    const added=Evolution.sync(s,supportApi);
    if(!added.length)return '';
    if(s.market.earnedWave!==s.wave)s.market.unlocked=[];
    s.market.earnedWave=s.wave;
    s.market.unlocked.push(...added.filter(id=>!s.market.unlocked.includes(id)));
    return '进化成功 · '+added.map(id=>Evolution.recipe(s,id).name).join('、');
  }
  function buy(s, id) {
    if (!canBuy(s) || typeof id !== 'string') return '当前无法购买';
    if (s.rogue && id.includes(':')) {
      const i=id.indexOf(':'), action=id.slice(0,i), key=id.slice(i+1);
      if(action==='path'){
        const cmd=/^([a-z]+):([012])$/.exec(key);
        if(!cmd||!Evolution.choose(s,cmd[1],Number(cmd[2])))return '当前无法选择';
        const base=cmd[1],row=Evolution.recipe(s,base),stage=Evolution.stage(s,base);
        const earned=evolve(s);
        // 转路只影响此后的追踪材料，不重抽当前六格，也不丢失已经学到的材料。
        if(stage<3)Market.track(s,base);
        else if(s.market.tracked===base)Market.track(s,'auto');
        s.market.unlocked=s.market.unlocked.filter(id=>Evolution.has(s,id));
        sound('buy');
        return notice(s,earned||'已选 '+row.name+' · '+(stage===3?'终阶已恢复':stage+' 阶 · 下批追踪材料'));
      }
      const result=action==='bounty' ? Bounty.select(s,key) :
        action==='lock' ? Market.lock(s,key) : action==='lead' ? Engineer.lead(s,key) : action==='track' ? Market.track(s,key) :
        action==='equip' ? Rogue.select(s,action,key) : '';
      if (!result) return '当前无法选择';
      sound('buy');
      return notice(s,result);
    }
    const p = s.player, item = items(s).find(e => e.id === id);
    if (!item && s.market) {
      const before = p.money;
      const offer=s.market.offers.find(o=>o.id===id&&!o.sold);
      const message=Market.buy(s,id);
      if (p.money<before || offer && offer.sold) {
        if (Object.prototype.hasOwnProperty.call(s.growth.levels,id)) milestone('upgrade');
        sound('buy');
        return notice(s,evolve(s)||message);
      }
      return notice(s,message);
    }
    if (!item || item.disabled) return '当前无法购买';
    p.money -= item.price;
    if (id === 'armor') p.armor = 50;
    else if (id === 'ammo') resupply(p, 4, true);
    else if (item.slot === 'primary' && p.owned.includes('rocket')) {
      // 箱子武器优先，换装只影响用尽后取出的主武器。
      const held = p.weapon;
      give(p, id);
      p.previousPrimary = id;
      p.slots.primary = 'rocket';
      equip(p, held);
      sound('buy');
      return notice(s, evolve(s) || '火箭用尽后换回' + item.name);
    } else give(p, id);
    sound('buy');
    return notice(s, evolve(s) || (item.owned ? '已换装 · ' + item.name : id === 'ammo' ? '弹匣已满 · 每把枪备弹 +4 匣' : '已购入' + item.name));
  }
  function reload(p) {
    const w = weapons[p.weapon];
    if (p.reload || !p.reserve || p.ammo >= capacity(p)) return;
    p.reload = .00001;
    sound('reload');
  }
  function create(mode, mapId, size, side, seed, difficulty) {
    const m = window.Maps[mapId];
    const s = { mode: mode, map: m, size: [5, 10, 20].indexOf(size) < 0 ? 5 : size,
      difficulty: typeof difficulty === 'string' && Object.prototype.hasOwnProperty.call(rules, difficulty) ? difficulty : 'normal',
      side: side === 'defend' ? 'defend' : 'attack', seed: seed == null ? Math.random() * 4294967296 >>> 0 : seed >>> 0,
      fields: new Map(), queue: new Int32Array(m.w * m.h), dirs: [1, m.w, -1, -m.w],
      nextId: 0, actors: [], time: 0, aiTime: 0, phase: 'fight', timer: 0, countdown: 0,
      wave: 1, round: 1, score: [0, 0], alive: [0, 0], streak: 0, bomb: null,
      effects: [], projectiles: [], barriers: null, drops: [], freeze: 0, clearGold: 0,
      progress: 0, action: '', objective: '', notice: '', noticeTime: 0,
      result: '', won: false, buff: 1, canHero: false };
    const p = s.player = Object.assign(actor(s, m.spawn, 'human', 0, 100), {
      cd: 0, reload: 0, loads:0, hit: 0, jump: 0, vz: 0, money: mode === 'bomb' ? 800 : 0,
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
    s.critSeed = (s.seed ^ 0x80f34117) >>> 0;
    s.dropSeed = (Math.imul(s.seed, 0x9e3779b1) ^ 0xc1a5b431) >>> 0;
    loadout(p, ['knife', 'pistol']);
    p.spread = spread(p);
    s.cells = freeCells(s);
    if (mode === 'survival') {
      window.Growth.init(s);
      // 第一波只有标配。敌人三倍耐久后仍给每人留出六次身体命中和少量失误的弹量。
      p.reserve=Math.max(p.reserve,Math.ceil(roster(1,s.difficulty).length*7/12)*12);
      s.headGold=0;
      Rogue.init(s);
      Engineer.init(s);
      Bounty.init(s);
      Bosses.init(s);
      Treasures.init(s);
      Gadgets.init(s);
      Evolution.init(s);
      Market.init(s);
      s.xp={level:1,points:0,next:36,choices:[],rng:(s.seed^0xe1352a1b)>>>0||1,pulse:0};
      s.xpOrbs=[];
      wave(s);
    }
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
    for (const a of s.units) {
      a.flash = a.shot = a.charge = 0;
      if (s.mode === 'bio') clearSuppression(a);
    }
    s.projectiles.length = s.effects.length = 0;
  }
  function roster(n, level) {
    // 先保证每种已开放的兵种都在场，再填普通编队。首领和医疗兵不随人数倍增。
    const types = Object.keys(enemies).filter(k => n >= enemies[k].wave && k !== 'boss');
    if (n % enemies.boss.wave === 0) types.unshift('boss');
    const count = Math.round(Math.max(types.length, Math.min(19, n + 4)) * rules[level].count);
    const patrol = ['grunt','runner','grunt','shield','drone','grunt','bomber','grunt','sniper','runner']
      .filter(k => n >= enemies[k].wave);
    for (let i = 0; types.length < count; i++) types.push(patrol[i % patrol.length]);
    return types;
  }
  function wave(s) {
    const p = s.player, n = s.wave, types = roster(n, s.difficulty), boss = types[0] === 'boss';
    s.nuked = 0; s.pickup = null; s.effects.length = 0;
    const opening = n === 1 ? [{ x: p.x + 6, y: p.y }, { x: p.x + 8, y: p.y - 1 }, { x: p.x + 5, y: p.y + 1 }] : [];
    const cells = s.cells.filter(c => dist(c, p) >= 6 && dist(c, p) <= 18 &&
      opening.every(a => dist(a, c) > 2));
    // 边角清波后，优先从远处补足可达空格，避免高难度重叠和贴脸出生。
    if (cells.length + opening.length < types.length) {
      cells.push(...s.cells.filter(c => dist(c, p) > 18));
    }
    // 常规编队先接战。增加的部队从外围向内进攻，保留沿路包抄和主动接战。
    const front = Math.round(types.length / rules[s.difficulty].count);
    s.actors = [];
    for (let i = 0; i < types.length; i++) {
      if (n > 1 && i === front) {
        const reserve = cells.filter(c => dist(c, p) >= 14);
        if (reserve.length >= types.length - i) cells.splice(0, cells.length, ...reserve);
        else cells.sort((a, b) => dist(b, p) - dist(a, p)).splice(types.length - i);
      }
      const kind = types[i];
      const pos = opening[i] || cells.splice(Math.floor(rand(s) * cells.length), 1)[0];
      const stats = window.Growth.enemy(n, kind);
      const a = actor(s, pos, kind, 1, stats.hp);
      a.damage = Math.round(stats.damage * rules[s.difficulty].damage);
      if(kind==='boss')Bosses.spawn(s,a);
      a.a = angle(a, p);
      a.cd += n === 1 ? 2 + Math.min(i, 6) * .5 : .6;
      a.cd *= skill(s, a).reaction;
      s.actors.push(a);
    }
    s.units = [p].concat(s.actors);
    s.phase = 'fight';
    s.timer = 0;
    Rogue.begin(s);
    Bounty.begin(s);
    Treasures.begin(s);
    Engineer.begin(s,supportApi);
    Evolution.begin(s);
    Gadgets.begin(s,supportApi);
    s.objective = boss ? '击败巨型首领' : '清除敌人';
    if (n > 1) notice(s, boss ? Bosses.defs[s.actors[0].bossId].name+'来袭！' : '第 ' + n + ' 波');
  }
  function heal(p, amount) {
    if (p.dead || p.hp >= p.maxHp || amount <= 0) return;
    p.healed += amount;
    const units = Math.floor(p.healed + 1e-8);
    p.hp = Math.min(p.maxHp, p.hp + units);
    p.healed = p.hp === p.maxHp ? 0 : Math.max(0, p.healed - units);
  }
  function endWave(s) {
    Rogue.end(s);
    Engineer.end(s);
    Bosses.end(s);
    Treasures.end(s);
    Gadgets.end(s);
    Evolution.end(s);
  }
  function survival(s) {
    const p = s.player;
    if (p.dead || !s.alive[1]) {
      p.debuffs.burn = p.debuffs.poison = p.debuffs.slow = p.dotRemainder = 0;
    }
    if (p.dead) { endWave(s); finish(s, false, '坚守至第 ' + s.wave + ' 波'); return; }
    if (s.phase === 'fight' && !s.alive[1]) {
      s.phase = 'buy';
      s.timer = 0;
      s.clearGold = gold(s.difficulty, 300);
      p.money += s.clearGold;
      endWave(s);
      finishDrops(s);
      s.objective = '补给时间';
      milestone('survive',s.wave);
      Bounty.open(s);
      Market.open(s);
      notice(s, '守住了！奖励 ' + s.clearGold + ' 金币');
    }
  }

  const nicknames = ('橘子 花卷 咖啡 豆包 糖糕 芋圆 小雪 灰灰 奶茶 汤圆 杏仁 腰果 焦糖 布丁 锅巴 奶盖 小麦 柚子 年糕 薄荷 '+
    '黑糖 白桃 糯米 红豆 栗子 圆仔 可可 芝麻 山竹 桃酥 雪梨 软糖 花椒 麦芽 海盐 桂圆 豆沙 芥末 南瓜 抹茶').split(' ');
  function radioCheck(s) {
    s.feed=[];
    s.radioTime=0;
    s.units.forEach((a,i)=>{
      a.callsign=i?nicknames[(i-1+(s.round-1)*7)%nicknames.length]:'你';
      a.focusSince=-10;
      a.lockId=null;
      a.loud=0;
      if (i) a.weapon=s.mode==='bomb'&&s.round===1?'pistol':'rifle';
    });
  }
  // 在感染改变阵营前记录击杀瞬间的身份，队伍颜色和武器不会随换装、变异而改变。
  function broadcast(s,attacker,victim,zone,weapon){
    if(!s.feed)return;
    const infected=attacker.team===2, head=zone==='head'&&!infected;
    s.feed.unshift({time:s.time, radioAt:s.radioTime, from:attacker.callsign, to:victim.callsign,
      fromTeam:attacker.team, toTeam:victim.team, ally:attacker.team===s.player.team,
      personal:attacker===s.player||victim===s.player,
      weapon:infected?'claw':weapon||attacker.weapon||'rifle', head, infected});
    if(s.feed.length>3)s.feed.pop();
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
          for (const k of p.owned) {
            p.stock[k].ammo = weapons[k].mag;
            p.stock[k].reserve = Math.max(p.stock[k].reserve, weapons[k].mag * 4);
          }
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
    radioCheck(s);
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
    s.headBurst=s.headMedal=null;
    s.barriers = null;
    if (s.mode === 'survival') {
      s.wave++;
      wave(s);
      recount(s);
      return;
    }
    s.timer = s.mode === 'bio' ? BIO_SECONDS : FIGHT_SECONDS;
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
    if (s.score[team] >= WIN_SCORE) {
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
    clearSuppression(p);
    s.projectiles.length = s.effects.length = 0;
    Object.assign(p, s.map.spawn, { team: 0, kind: 'human', dead: false, hp: 100, maxHp: 100, armor: 0,
      money: BIO_CREDITS, cd: 0, shot: 0, hit: 0, reload: 0, jump: 0, vz: 0, flash: 0,
      reviveAt: 0, protectedUntil: 0, hurtAt: -10, hurtAngle: 0, pitch: 0, bloom: 0, lastShot: null, heroWeapon: '' });
    loadout(p, ['knife', 'pistol']);
    s.actors = [];
    const cells = s.cells.filter(c => dist(c, p) > 3);
    for (let i = 0; i < 11; i++) {
      const pos = cells.splice(Math.floor(rand(s) * cells.length), 1)[0];
      s.actors.push(actor(s, pos, 'human', 0, 100));
    }
    s.units = [p].concat(s.actors);
    radioCheck(s);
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
    if(a!==s.player)a.weapon='claw';
    a.maxHp = a.hp = mother ? 2000 : 1000;
    clearSuppression(a);
    a.burst = 0;
    a.loud=0;
    a.lockId=null;
    a.protectedUntil = mother ? s.time + 1.5 : 0;
    a.cd = .6 * skill(s, a).reaction;
    a.armor = 0;
    a.think = 0;
    a.target = null;
    a.flash = .23;
    if (a === s.player) {
      a.heroWeapon = '';
      s.canHero = false;
      s.projectiles.length = 0;
      loadout(a, ['claw']);
      notice(s, mother ? '你是母体！初始减伤 1.5 秒' : '已感染！用利爪追击人类', 2.6);
    } else if (mother) notice(s, '母体出现！坚持 90 秒', 2.4);
    sound('infect');
  }
  function settleBio(s) {
    const p = s.player, humansWin = s.alive[0] > 0;
    s.winningTeam = humansWin ? 0 : 2;
    s.roundWon = s.winningTeam === p.team;
    if (s.roundWon) milestone('bio');
    const winner = humansWin ? 0 : 1;
    s.score[winner]++;
    s.won = s.roundWon;
    s.canHero = false;
    for(const a of s.units) a.reviveAt=0;
    s.result = humansWin ? '人类守住了阵地' : '全员感染';
    if (s.score[winner] >= WIN_SCORE) {
      return finish(s, s.roundWon, humansWin ? '人类率先拿下 12 分' : '感染方率先拿下 12 分');
    }
    s.phase = 'between';
    s.timer = 4;
    s.objective = s.roundWon ? '回合胜利' : '回合失利';
    clearEffects(s);
    notice(s, s.result, 4);
    sound(s.roundWon ? 'win' : 'lose');
  }
  function waitingInfected(s) {
    return s.units.some(a=>a.dead && a.team===2 && a.reviveAt>0);
  }
  // 复活点限定为连通地格，优先选离人类 6～11 格、没有直接射线的位置。
  function revive(s) {
    for(const a of s.units) {
      if (!a.dead || !a.reviveAt || a.reviveAt>s.time+1e-8 || !s.timer) continue;
      const humans=s.units.filter(u=>!u.dead && !u.team);
      if(!humans.length)return;
      let best=-Infinity,pos=null,target=null;
      const first=Math.floor(rand(s)*s.cells.length);
      for(let i=0;i<s.cells.length;i++) {
        const c=s.cells[(i+first)%s.cells.length];
        if(s.units.some(u=>!u.dead && dist(c,u)<1))continue;
        let d=Infinity,near;
        for(const h of humans) {
          const gap=dist(c,h);
          if(gap<d){near=h;d=gap;}
        }
        const score=Math.min(8,d)-Math.max(0,d-10)*.35-
          (humans.some(h=>dist(c,h)<12 && visible(s.map,h,c))?2:0);
        if(score>best){best=score;pos=c;target=near;}
        if(best===8)break;
      }
      if(!pos)continue;
      Object.assign(a,{x:pos.x,y:pos.y,a:angle(pos,target),dead:false,hp:a.maxHp,reviveAt:0,
        flash:.18,shot:0,cd:.55,think:0,roleTeam:null,tracer:null,lockId:null,target:null,scan:null,burst:0,
        pitch:0,hurtAt:-10,protectedUntil:0,lastShot:null,stuck:0});
      clearSuppression(a);
      if(a===s.player)notice(s,'已复活 · 追击人类',1.2);
    }
  }
  function infection(s, input) {
    const p = s.player;
    s.buff = 1 + Math.max(0, 11 - s.alive[0]) * .14;
    s.canHero = !p.team && !p.dead && s.alive[0] <= 3 && p.kind !== 'hero';
    if (!s.alive[0] || (!s.alive[1] && !waitingInfected(s)) || s.timer <= 0) return settleBio(s);
    s.objective = p.team ? '近战感染 · 已感染 ' + s.roundInfections : '抵御感染';
    if (input.hero) awaken(s, input.hero);
  }

  function awaken(s, id) {
    const p = s.player;
    if (s.mode !== 'bio' || s.phase !== 'fight' || !s.canHero || p.dead ||
        p.team !== 0 || p.kind !== 'human' || (id !== 'blade' && id !== 'launcher')) return false;
    recount(s);
    if (s.alive[0] > 3 || (!s.alive[1] && !waitingInfected(s))) return false;
    p.kind = 'hero';
    p.heroWeapon = id;
    p.hp = p.maxHp = 200;
    give(p, id);
    p.cd = 0;
    p.spread = spread(p);
    s.canHero = false;
    notice(s, '英雄觉醒 · ' + weapons[id].name, 1.45);
    sound('awaken');
    return true;
  }

  // 连续命中叠加压制，保留爪击与转身。持续受击后短暂恢复一部分速度，避免永远被定在原地。
  function clearSuppression(a) {
    a.suppression = a.stacks = a.pinned = a.breakout = 0;
  }
  function suppress(a) {
    if (a.stacks == null) clearSuppression(a);
    a.stacks = Math.min(3, a.stacks + 1);
    a.suppression = .36;
  }
  function recoverSuppression(a, dt) {
    if (a.breakout > 0) a.breakout = Math.max(0, a.breakout - dt);
    if (!a.suppression) return;
    a.suppression = Math.max(0, a.suppression - dt);
    if (a.suppression < 1e-8) {
      a.stacks = a.pinned = a.suppression = 0;
    } else if (!a.breakout) {
      a.pinned += dt;
      if (a.pinned >= .9 - 1e-8) { a.breakout = .55; a.pinned = 0; }
    }
  }
  const motherPace = [1, .75, .57, .4], mutantPace = [1, .65, .43, .26];
  function suppressionScale(a) {
    if (!a.suppression) return 1;
    const mother = a.kind === 'mother';
    const pace = (mother ? motherPace : mutantPace)[a.stacks];
    return a.breakout > 0 ? Math.max(mother ? .78 : .66, pace) : pace;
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
    return (elevation(a, s.aiTime) + heightOf(a) * fraction - eyeHeight(s.player)) / Math.max(.09, dist(s.player, a));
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
      const zone = region(a, s.aiTime, z, offset);
      if (!zone) continue;
      const impact = { x: p.x + ahead * (dx - dy * lateral), y: p.y + ahead * (dy + dx * lateral) };
      if (!visible(s.map, p, impact)) continue;
      hit = { actor: a, zone: zone, ahead }; best = ahead;
      // 碎光定位使用实际命中点快照，转身或目标死亡后不再跟随敌人。
      if(zone==='head'){impact.z=z;hit.point=impact;}
    }
    return hit;
  }
  function target(s) {
    const p = s.player;
    if (!p.dead && p.weapon === 'launcher') return launchAim(s).actor;
    if (!p.dead && p.weapon === 'blade') {
      const u = Math.cos(p.a), v = Math.sin(p.a);
      const blade = weapons.blade;
      let closest = null, best = Infinity;
      for (const a of s.actors) {
        if (a.dead || a.team === p.team) continue;
        const x = a.x - p.x, y = a.y - p.y, along = x * u + y * v, d = dist(a,p);
        if (d >= best || along <= 0) continue;
        const melee = d <= blade.reach && along >= blade.arcCos * d;
        const wave = along <= blade.range + blade.depth && Math.abs(y * u - x * v) <= blade.halfWidth;
        if ((melee || wave) && visible(s.map, p, a)) {
          best = d; closest = a;
        }
      }
      return closest;
    }
    const hit = !s.player.dead && trace(s, 0, 0);
    return hit ? hit.actor : null;
  }
  // 每名由玩家击败的生存敌人只有一次独立掉落判定。爆破、生化和清图不会消耗该随机流。
  const lootTable = [
    { kind: 'nuke',   odds: 25,  name: '清图炸弹' },
    { kind: 'freeze', odds: 60,  name: '时停' },
    { kind: 'crate',  odds: 150, name: '特殊武器箱' },
    { kind: 'ammo',   odds: 900, name: '弹药包' }
  ];
  function lootOdds(s,item) {
    const luck=s ? Bounty.level(s,'luck') : 0;
    return item.kind==='ammo'?item.odds:Math.round(item.odds*(1+.2*luck));
  }
  function drop(s, a) {
    s.dropSeed = (Math.imul(s.dropSeed, 1664525) + 1013904223) >>> 0;
    let ticket = Math.floor(10000 * (s.dropSeed / 4294967296));
    for (const item of lootTable) {
      const odds=lootOdds(s,item);
      if (ticket < odds) {
        s.drops.push({ kind: item.kind, x: a.x, y: a.y, life: item.kind === 'ammo' ? 18 : 36 });
        if (item.kind !== 'ammo') pickupText(s, item.name + '掉落 · 靠近拾取', 'rare');
        return;
      }
      ticket -= odds;
    }
  }
  function pickupText(s, text, tone) {
    s.pickup = { text, tone, life: 2 };
  }
  function takeRocket(s) {
    const p = s.player;
    if (p.owned.includes('rocket')) return false;
    p.previousPrimary = p.slots.primary;
    give(p, 'rocket');
    p.reserve = 0;
    p.cd = 0;
    const earned=evolve(s);
    pickupText(s,earned||'火箭筒 ×5 · 用尽自动换回','crate');
    sound('crate');
    return true;
  }
  function returnPrimary(s) {
    const p = s.player;
    p.owned.splice(p.owned.indexOf('rocket'), 1);
    delete p.stock.rocket;
    p.slots.primary = p.previousPrimary;
    const next = p.previousPrimary || p.slots.secondary || p.slots.melee;
    delete p.previousPrimary;
    equip(p, next);
    evolve(s);
    s.market.unlocked=s.market.unlocked.filter(key=>key!=='rocket');
    pickupText(s, '火箭已用尽 · 换回' + weapons[next].name, 'crate');
  }
  function takeDrop(s, kind) {
    const p = s.player;
    if (kind === 'crate') return takeRocket(s);
    if (kind === 'ammo') {
      resupply(p, 1, false);
      pickupText(s, '弹药包 · 备弹各 +1 匣', 'ammo');
      sound('pickup');
    } else if (kind === 'freeze') {
      if (!s.freeze) s.freezeAt = s.aiTime;
      s.freeze += 5;
      pickupText(s, '时停 · 敌军冻结 5 秒', 'freeze');
      sound('freeze');
    } else if (kind === 'nuke') {
      // 清图炸弹为全图特效，按击败计分结算，但不会连锁产出新掉落。
      s.clearing = true;
      let kills = 0;
      for (const a of s.actors) {
        if (a.dead) continue;
        strike(s, p, a, a.hp + a.armor, true);
        if (kills++ < 12) explosion(s, a, 1.7);
      }
      s.clearing = false;
      s.nuked = kills;
      pickupText(s, '清图炸弹 · 清除 ' + kills + ' 名敌人', 'nuke');
      sound('detonation');
    }
    return true;
  }
  function collect(s, stats, dt) {
    const p = s.player;
    if (p.dead || !s.drops.length || !s.actors.some(a => !a.dead)) return;
    // 先处理同帧可拾取的清图炸弹，避免把重叠的时停耗在已经清空的战场。
    const reachable = item => dist(p, item) <= 1.08 + stats.magnet && visible(s.map, p, item);
    const nuke = s.drops.findIndex(item => item.kind === 'nuke' && item.life > dt && reachable(item));
    if (nuke >= 0) {
      s.drops.splice(nuke, 1);
      takeDrop(s, 'nuke');
      return;
    }
    for (let i = s.drops.length - 1; i >= 0; i--) {
      const item = s.drops[i];
      item.life -= dt;
      if (item.life <= 0) { s.drops.splice(i, 1); continue; }
      if (!reachable(item)) continue;
      if (item.kind==='fish') {
        if (p.hp>=p.maxHp) continue;
        const amount=Math.min(item.heal,p.maxHp-p.hp);
        heal(p,amount);
        pickupText(s,'小鱼干 · 生命 +'+amount,'ammo');
        sound('pickup');
      } else if (!takeDrop(s, item.kind)) continue;
      s.drops.splice(i, 1);
    }
  }
  function finishDrops(s) {
    s.freeze = 0;
    s.projectiles.length = 0;
    s.recovered = 0;
    s.drops = s.drops.filter(item => {
      if (item.kind !== 'ammo') return true;
      s.recovered++;
      return false;
    });
    if (s.recovered) resupply(s.player, s.recovered, false);
  }
  function explosion(s, a, radius) {
    s.effects.push({ kind: 'detonation', x: a.x, y: a.y, z: a.z || .32,
      a: a.a, radius, life: .4, duration: .4 });
  }
  // 二次伤害共用击败/金币结算，不能再次触发玩家射击、暴击、连锁或吸血。
  const supportApi={
    dist,angle,visible,region,heal,arc,sound,slow:Rogue.slow,interrupt:Rogue.interrupt,
    boom:explosion,toast:pickupText,
    gear(s) { return 1+.12*Bounty.level(s,'gear'); },
    hit(s,a,n) { if(!a.dead && n>0)strike(s,s.player,a,Math.round(n),true); }
  };
  const bossApi={
    visible,move,advance,report,strike,
    hurtTower(s,t,n){
      if(s.eng && s.eng.towers.includes(t) && t.hp>0 && n>0)Engineer.hurt(s,t,Math.round(n));
    },
    block(s,a,damage){return Engineer.block(s,a,damage,supportApi);}
  };
  function detonateBomber(s, a) {
    if (a.dead) return;
    a.dead = true;
    a.hp = a.charge = a.shot = 0;
    const radius = 3.25;
    Engineer.blast(s,a,radius,supportApi);
    explosion(s, a, radius);
    sound('detonation');
    for (const b of s.units) {
      if (b.dead) continue;
      const d = dist(a, b);
      if (d > radius || !visible(s.map, a, b)) continue;
      const damage = Math.round(a.damage * (1 - .7 * Math.max(0, d - .8) / (radius - .8)));
      if (b === s.player) strike(s, a, b, damage, true);
      else {
        // 同阵营的爆伤不走玩家击败、升级、掉落链。未爆先被击败的自爆兵直接熄火。
        b.flash = .14;
        b.hp = Math.max(0, b.hp - (b.bossId?Bosses.mitigate(s,b,damage):damage));
        if(b.bossId)Bosses.phase(s,b);
        if (!b.hp) {
          b.dead = true; b.charge = b.shot = 0;
          if (b.kind==='boss') Bounty.down(s,b,false);
        }
      }
    }
  }
  function arc(s, kind, from, to, form, lane) {
    const fx = { kind, x: from.x, y: from.y, z: .35, tx: to.x, ty: to.y, tz: .35,
      fromPlayer: from === s.player, life: .22, max: .22 };
    if (form) { fx.form=form; fx.route=Evolution.route(s,form); fx.lane=lane||0; }
    if (from.kind === 'drone') fx.z += .34;
    if (to.kind === 'drone') fx.tz += .34;
    s.effects.push(fx);
  }
  function chainHit(s, source, power, ratio) {
    const seen = new Set([source]);
    let from = source;
    const limit = 3 + Bounty.level(s,'arc');
    for (let i = 0; i < limit; i++) {
      let next = null, nearest = 4.5;
      for (const b of s.actors) {
        if (b.dead || seen.has(b)) continue;
        const gap = dist(from, b);
        if (gap > nearest || !visible(s.map, from, b)) continue;
        nearest = gap; next = b;
      }
      if (!next) return;
      arc(s, 'chain', from, next);
      if (i === 0) sound('chain');
      strike(s, s.player, next, Math.max(1, Math.round(power * ratio)), true);
      seen.add(next);
      from = next;
      power *= .75;
    }
  }
  const xpValues={grunt:10,runner:11,shield:16,drone:12,medic:19,sniper:18,flamer:15,
    bomber:14,elite:32,boss:120,toxic:17,frost:20};
  // 保留未拾取的球。优先在同一小块地面合并；超长局在同一可通行格内堆叠。
  function dropXP(s,a){
    const amount=xpValues[a.kind],list=s.xpOrbs;
    if(!amount)return;
    const nearby=list.find(o=>cell(s.map,o)===cell(s.map,a)&&(list.length>=96||dist(o,a)<.48));
    if(nearby)nearby.amount+=amount;
    else list.push({x:a.x,y:a.y,age:0,amount});
  }
  function collectXP(s,stats,dt){
    const p=s.player,xp=s.xp;
    xp.pulse=Math.max(0,xp.pulse-dt);
    if(p.dead||!s.xpOrbs.length)return;
    let gain=0;
    for(let i=s.xpOrbs.length-1;i>=0;i--){
      const o=s.xpOrbs[i],d=dist(o,p);
      o.age+=dt;
      if(o.age<.18||d>2.35+stats.magnet||!visible(s.map,o,p))continue;
      if(d<=.38){
        gain+=o.amount;
        s.xpOrbs.splice(i,1);
      }else{
        const f=Math.min(1,(5+Math.max(0,2.35+stats.magnet-d)*2)*dt/d);
        o.x+=(p.x-o.x)*f;o.y+=(p.y-o.y)*f;
      }
    }
    if(!gain)return;
    xp.points+=gain;xp.pulse=.62;xp.gain=gain;
    sound('pickup');
    Market.draft(s);
    if(xp.choices.length)sound('awaken');
  }
  function claim(s,id){
    if(!s.xp||s.phase!=='fight'||s.player.dead)return false;
    const card=s.xp.choices.find(o=>o.id===id);
    if(!card)return false;
    const source={growth:window.Growth,skill:Rogue,special:Gadgets}[card.kind];
    if(source){
      if(!source.grant(s,id))return false;
      if(card.kind==='growth')milestone('upgrade');
    }else if(id==='xpCash')s.player.money+=500;
    else if(id==='xpAmmo')resupply(s.player,4,true);
    else if(id==='xpVital'){s.player.maxHp+=5;s.player.hp+=5;}
    else return false;
    s.xp.choices=[];
    sound('buy');
    notice(s,evolve(s)||'获得 '+card.name+(card.kind==='growth'||card.kind==='skill'?' Lv.'+card.level:''),1.6);
    Market.draft(s);
    return true;
  }
  function credit(s, a, head, bullet) {
    const p = s.player;
    p.kills++;
    if (a.dead) {
      milestone('first');
      if (s.mode === 'survival' && (a.kind === 'elite' || a.kind === 'boss')) milestone(a.kind);
    }
    if(bullet){
      // 直接击杀和溅射分开记。短炮同一扳机内的击杀反馈在所有弹丸结算后合并。
      p.lastShot.directKill=true;
      if(head)p.lastShot.headKills=(p.lastShot.headKills||0)+1;
    }else sound('kill');
    if (s.mode === 'survival') {
      dropXP(s,a);
      if(a.bossId && Treasures.award(s,a,supportApi)){
        const message=evolve(s);
        if(message)pickupText(s,message,'evolved');
      }
      if(!s.clearing&&!s.gadgetChain) {
        s.gadgetChain=true;
        try { Gadgets.kill(s,a,supportApi); }
        finally { s.gadgetChain=false; }
      }
      const base=gold(s.difficulty,enemies[a.kind].reward);
      const bonus=head?Math.round(base*.5):0,reward=base+bonus;
      if(bonus){s.headGold+=bonus;p.lastShot.headGold=(p.lastShot.headGold||0)+bonus;}
      if (!s.clearing) drop(s, a);
      p.money += reward;
      notice(s, (bonus?'爆头 +'+reward+' 金币（额外 +'+bonus+'）':'+'+reward+' 金币'), bonus?1.25:.8);
    } else if (s.mode === 'bomb') p.money = Math.min(9000, p.money + 200);
  }
  // 受击道具会在吸收护甲之前同步造成反击。守护悬赏须计入这一次实际失血。
  const guarding=new WeakMap();
  // 短炮射线已同时命中多名敌人。先结算各自的直接伤害，避免附伤夺走尚未结算的爆头。
  const salvos=new WeakMap();
  function strike(s, attacker, a, damage, secondary, zone, weapon) {
    if (a.dead || a.team === attacker.team) return;
    const p = s.player;
    if(secondary&&attacker===p){
      const shot=salvos.get(s);
      if(shot&&shot.pending.has(a)){
        shot.queue.push({a,damage,chain:s.gadgetChain});
        return;
      }
    }
    if (s.mode !== 'survival' && attacker.team !== p.team && s.difficulty === 'impossible')
      damage = Math.round(damage * rules.impossible.damage);
    const bullet=attacker===p&&!secondary&&p.lastShot&&weapons[p.weapon].mag>0;
    if (attacker === p && !secondary) { p.hit = .15; if(!bullet)sound('hit'); }
    if (attacker === p && a.bell > 0) damage = Math.round(damage * (1 + a.expose));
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
      broadcast(s,attacker,a,zone,weapon);
      infect(s, a, false);
      if (attacker === p) {
        p.infections++;
        s.roundInfections++;
        credit(s, a);
      }
      return;
    }
    if (a.bossId) damage = Bosses.mitigate(s,a,damage);
    let counter=null;
    if(a===p&&s.gadgets){
      const job=s.bounty.active;
      if(job&&job.id==='guard'&&!job.outcome){
        counter={};
        guarding.set(s,counter);
        try{damage=Gadgets.hurt(s,damage,attacker,supportApi);}
        finally{guarding.delete(s);}
      }else damage=Gadgets.hurt(s,damage,attacker,supportApi);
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
    if (a===p && s.bounty) Bounty.hurt(s,Math.min(a.hp,damage-absorbed));
    if(counter&&counter.boss)Bounty.down(s,counter.boss,true);
    a.hp = Math.max(0, a.hp - (damage - absorbed));
    if(a.bossId)Bosses.phase(s,a);
    if (a === p && s.growth && !secondary && !attacker.dead && s.growth.levels.thorns && damage > absorbed) {
      arc(s, 'thorns', p, attacker);
      const reflected = Math.max(1, Math.round((damage - absorbed) * window.Growth.stats(s).thorns));
      strike(s, p, attacker, reflected, true);
    }
    if (a.hp && s.mode === 'bio' && a.team === 2 && attacker.team === 0 && !secondary &&
        (attacker !== p || weapons[attacker.weapon].mag) && damage > absorbed) suppress(a);
    if (a.hp) return;
    if (a.team === 2) {
      clearSuppression(a);
      const killer=weapons[weapon||attacker.weapon];
      const out=attacker.kind==='hero'||zone==='melee'||(killer&&killer.slot==='melee');
      a.reviveAt=out?0:s.time+4;
      if(a===p)notice(s,out?'被终结 · 本回合无法复活':'倒地 · 4 秒后复活',2);
      else if(attacker===p)notice(s,out?'终结 · 本回合不再复活':'击倒 · 4 秒后复活',1);
    }
    broadcast(s,attacker,a,zone,weapon);
    a.dead = true;
    a.shot = a.charge = 0;
    if (a === p) p.hit = p.reload = p.jump = p.vz = 0;
    if(a.kind==='boss'&&s.bounty){
      if(attacker===p&&guarding.has(s))guarding.get(s).boss=a;
      else Bounty.down(s,a,attacker===p);
    }
    if (attacker === p) credit(s,a,bullet&&zone==='head',bullet);
    if (a === p && s.mode === 'bomb') notice(s, '已阵亡 · 8 倍速观战', 8);
  }
  // 溅射与持续伤害只进入扣血和奖励流程，不再次触发暴击、吸血和异常状态。
  function upgradedHit(s, a, base, stats, boost, group, zone) {
    const p = s.player, before = a.hp;
    if (stats.crit) s.critSeed = (Math.imul(s.critSeed, 1664525) + 1013904223) >>> 0;
    const crit = stats.crit > 0 && s.critSeed / 4294967296 < stats.crit;
    const damage = Math.round(base * stats.damage * (crit ? 2 : 1) * (boost || 1));
    if (p.lastShot) p.lastShot.crit = crit;
    if (crit) p.critFlash = .25;
    strike(s, p, a, damage,false,zone);
    heal(p, (before - a.hp) * stats.leech);
    // 实弹命中才触发遗物，短炮按整枪首个命中目标结算一次。
    if(weapons[p.weapon].mag && (!group || p.lastShot.hits===1)) {
      Treasures.hit(s,a,p.lastShot.damage,supportApi);
      Evolution.hit(s,a,p.lastShot.damage,supportApi);
      Gadgets.hit(s,a,p.lastShot.damage,supportApi);
    }
    if (!a.dead) {
      if (stats.burn) a.burn = 2;
      if (stats.poison) a.poison = 4;
      if (stats.slow) a.slow = 2;
    }
    if (boost>1) Rogue.apply(s,a,damage,supportApi,group);
    if (stats.chain) chainHit(s, a, damage, stats.chain);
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
  // 英雄攻击以发射时的人类火力为准。近斩与同一刀的剑气共享命中名单。
  function heroHit(s, q, a, zone, base) {
    if (a.dead || a.team !== 2 || q.hit.indexOf(a.id) >= 0) return;
    q.hit.push(a.id);
    const p = s.player, before = a.hp, report = q.report;
    strike(s, p, a, Math.round(base * q.buff), true,zone,report.weapon);
    if (!a.dead && zone === 'blast') suppress(a);
    if (!report.hits) sound('hit');
    p.hit = .15;
    report.time = s.time;
    report.zone = report.zone === 'slash' ? 'slash' : zone;
    report.id = a.id;
    report.hits++;
    report.damage += before - a.hp;
    if (a.dead) report.killed = true;
  }
  function detonation(s, q) {
    const radius = 3.3;
    s.effects.push({ kind: 'detonation', x: q.x, y: q.y, z: q.z, a: q.a,
      radius: radius, life: .4, duration: .4 });
    sound('detonation');
    for (const a of s.actors) {
      if (a.dead || a.team !== 2) continue;
      const d = Math.hypot(q.x - a.x, q.y - a.y, q.z - heightOf(a) * .42);
      if (d > radius || !visible(s.map, q, a)) continue;
      const power = 1 - .65 * Math.max(0, d - .6) / (radius - .6);
      heroHit(s, q, a, 'blast', weapons.launcher.damage * power);
    }
  }
  function heroProjectile(s, x, y) {
    const p = s.player, blade = p.weapon === 'blade';
    const a = p.a + Math.atan(x), speed = blade ? weapons.blade.waveSpeed : 18;
    return { kind: blade ? 'wave' : 'grenade', x: p.x, y: p.y, z: blade ? .43 : eyeHeight(p),
      a: a, age: 0, life: blade ? weapons.blade.range / speed : 1.25, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      vz: blade ? 0 : 1.2 + speed * (p.pitch + y), hit: [], buff: s.buff, report: p.lastShot };
  }
  // 用准星中线预测榴弹触点。只推进临时弹体，不结算爆炸，不读取散布随机流。
  function launchAim(s) {
    if (s.player.dead || s.player.weapon !== 'launcher') return null;
    const q = heroProjectile(s, 0, 0);
    while (advanceProjectile(s, q, 1 / 60)) { /* 与战斗相同的固定步长 */ }
    return { x: q.x, y: q.y, z: q.z, actor: q.contact || null };
  }
  function startHeroAttack(s, x, y) {
    const p = s.player, q = heroProjectile(s, x, y), a = q.a;
    q.report.hits = 0;
    s.projectiles.push(q);
    if (q.kind !== 'wave') return;
    p.shot = .36;
    s.effects.push({ kind: 'slash', x: p.x, y: p.y, z: .43, a: a, radius: weapons.blade.reach, life: .23, duration: .23 });
    for (const b of s.actors) {
      if (b.dead || b.team !== 2 || dist(p, b) > weapons.blade.reach) continue;
      if (Math.cos(angle(p, b) - a) >= weapons.blade.arcCos && visible(s.map, p, b)) heroHit(s, q, b, 'slash', weapons.blade.damage);
    }
  }
  // 每次只推进不足 0.1 格。墙前最后一个可达点是爆心，遮挡判定从这里开始。
  function advanceProjectile(s, q, dt) {
    const wave = q.kind === 'wave', rocket = q.kind === 'rocket';
    const count = Math.ceil(Math.min(dt, q.life) * (rocket ? 280 : 200));
    const step = Math.min(dt, q.life) / count;
    for (let i = 0; i < count; i++) {
      q.age += step; q.life -= step;
      const next = { x: q.x + q.vx * step, y: q.y + q.vy * step };
      if (!clear(s.map, next.x, next.y) || !visible(s.map, q, next)) return false;
      q.x = next.x; q.y = next.y;
      if (!wave) {
        q.z += q.vz * step - (rocket ? 0 : 3.4 * step * step);
        if (!rocket) q.vz -= 6.8 * step;
        if (q.z <= .05) { q.z = .05; return false; }
      }
      for (const a of s.actors) {
        if (a.dead || (rocket ? a.team === s.player.team : a.team !== 2) || q.hit.indexOf(a.id) >= 0) continue;
        const x = a.x - q.x, y = a.y - q.y;
        if (wave) {
          const blade = weapons.blade, forward = (x * q.vx + y * q.vy) / blade.waveSpeed;
          if (Math.abs(forward) > blade.depth || Math.abs(y * q.vx - x * q.vy) > blade.halfWidth * blade.waveSpeed) continue;
          if (visible(s.map, q, a)) heroHit(s, q, a, 'wave', weapons.blade.waveDamage);
        } else if (x * x + y * y <= .36 * .36 && visible(s.map, q, a)) {
          const base = rocket ? elevation(a, s.aiTime) : 0;
          if (q.z > base + heightOf(a) || q.z + .1 < base) continue;
          q.contact = a;
          return false;
        }
      }
    }
    return q.life > 1e-8;
  }
  function updateHeroEffects(s, dt) {
    for (let i = s.effects.length - 1; i >= 0; i--) {
      const fx = s.effects[i];
      fx.life -= dt;
      if (fx.life < 1e-8) s.effects.splice(i, 1);
    }
    updateProjectiles(s, dt);
  }
  function launchRocket(s, x, y, stats) {
    const p = s.player, a = p.a + Math.atan(x), speed = 22;
    const report = p.lastShot;
    report.hits = 0;
    s.projectiles.push({ kind: 'rocket', x: p.x, y: p.y, z: eyeHeight(p), a, age: 0, life: 1.8,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, vz: (p.pitch + y) * speed,
      hit: [], report, power: weapons.rocket.damage * stats.damage,
      evoStage:Evolution.stage(s,'rocket'),evoRoute:Evolution.route(s,'rocket') });
    // 弹体保留发射参数，即使第 5 发在空中、先前的主武器已经恢复也能正确结算。
    if (!p.ammo) {
      returnPrimary(s);
      p.lastShot = report;
    }
  }
  function rocketBlast(s, q) {
    const radius = weapons.rocket.radius, report = q.report;
    explosion(s, q, radius);
    sound('detonation');
    for (const a of s.actors) {
      if (a.dead) continue;
      const h = heightOf(a) * .42 + elevation(a, s.aiTime);
      const d = Math.hypot(q.x - a.x, q.y - a.y, q.z - h);
      if (d > radius || !visible(s.map, q, a)) continue;
      const before = a.hp;
      const power = q.power * (1 - .7 * Math.max(0, d - .75) / (radius - .75));
      strike(s, s.player, a, Math.round(power), true);
      if (!report.hits) { report.id = a.id; s.player.hit = .16; sound('hit'); }
      report.hits++;
      report.damage += before - a.hp;
      report.killed = report.killed || a.dead;
      report.zone = 'blast';
      report.time = s.time;
    }
    Evolution.rocket(s,q,supportApi);
  }
  function updateProjectiles(s, dt) {
    for (let i = s.projectiles.length - 1; i >= 0; i--) {
      const q = s.projectiles[i];
      if (advanceProjectile(s, q, dt)) continue;
      if (q.kind === 'grenade') detonation(s, q);
      if (q.kind === 'rocket') rocketBlast(s, q);
      s.projectiles.splice(i, 1);
    }
  }
  function resolveHit(s, stats, a, zone, base, boost, group, point) {
    const p = s.player, report=p.lastShot, prior=report.headKills||0;
    if (stats) upgradedHit(s, a, base, stats, boost, group,zone);
    else {
      // 爆破步枪爆头可一击击穿满甲。机枪与其他模式保留各自分区倍率。
      const direct=s.mode==='bomb'&&p.weapon==='rifle'&&zone==='head'?156:base;
      strike(s, p, a, Math.round(direct * (p.team === 2 ? 1 : s.buff)),false,zone);
    }
    if (p.lastShot) p.lastShot.killed = a.dead;
    if(zone==='head'&&point) {
      const lethal=report.headKills>prior;
      if(!report.headPoint||lethal)report.headPoint=point;
      if(lethal)milestone('head');
    }
  }
  function bulletFeedback(s,shot){
    if(!shot.zone)return;
    const at=shot.headPoint, kills=shot.headKills||0;
    if(at){
      s.headBurst={time:s.time,x:at.x,y:at.y,z:at.z,kills};
      if(kills)s.headMedal={time:s.time,kills};
      sound(kills?'headKill':'headHit');
    }else sound('hit');
    if(shot.directKill&&!kills)sound('kill');
  }
  function pellets(s, w, stats, cone, firstHit) {
    // 每颗弹丸独立与墙和身体相交。同一枪打在同一敌人身上只触发一轮强化。
    const p = s.player, hits = new Map();
    p.lastShot.pellets=[];
    for (let i = 0; i < w.pellets; i++) {
      let hit = firstHit,x=p.lastShot.x,y=p.lastShot.y;
      if (i) {
        const r = Math.sqrt(shotNoise(s)) * cone, t = shotNoise(s) * Math.PI * 2;
        x=r*Math.cos(t);y=r*Math.sin(t);
        hit = trace(s,x,y);
      }
      p.lastShot.pellets.push({x,y,distance:hit&&hit.ahead});
      if (!hit) continue;
      const target = hit.actor;
      const group = hits.get(target) || { power: 0, zone: hit.zone, parts: {} };
      if(hit.point&&!group.point)group.point=hit.point;
      group.power += impactPower(w, hit.zone, dist(p, target));
      group.parts[hit.zone] = (group.parts[hit.zone] || 0) + 1;
      if (group.parts[hit.zone] > group.parts[group.zone]) group.zone = hit.zone;
      hits.set(target, group);
    }
    const report = p.lastShot;
    let dealt = 0, absorbed = 0, killed = false, crit = false;
    report.hits = 0;
    const primary=hits.keys().next().value;
    const boost=stats ? Rogue.shot(s,primary,primary&&hits.get(primary).zone) : 1;
    const shot=stats&&hits.size>1?{pending:new Set(hits.keys()),queue:[]}:null;
    if(shot)salvos.set(s,shot);
    try{
      for (const [a, group] of hits) {
        if(shot)shot.pending.delete(a);
        if (a.dead) continue;
        if (!report.hits++) { report.zone = group.zone; report.id = a.id; }
        resolveHit(s, stats, a, group.zone, group.power, report.hits===1 ? boost : 1, hits, group.point);
        dealt += report.damage;
        absorbed += report.absorbed;
        killed = killed || report.killed;
        crit = crit || report.crit;
      }
    }finally{if(shot)salvos.delete(s);}
    if(shot&&shot.queue.length){
      const chain=s.gadgetChain;
      try{
        for(const item of shot.queue){
          if(item.a.dead)continue;
          s.gadgetChain=item.chain;
          strike(s,p,item.a,item.damage,true);
        }
      }finally{s.gadgetChain=chain;}
    }
    Object.assign(report, { damage: dealt, absorbed, killed, crit });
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
    if(w.mag)p.loud=Math.min(1.5,(p.loud||0)+.32);
    p.shot = .105;
    p.cd = (stats ? w.interval / stats.haste : w.interval) - p.triggerDelta;
    sound(p.weapon);
    const cone = spread(p);
    const radius = cone ? Math.sqrt(shotNoise(s)) * cone : 0;
    const theta = cone ? shotNoise(s) * 2 * Math.PI : 0;
    const x = radius * Math.cos(theta), y = radius * Math.sin(theta);
    const special = p.weapon === 'launcher' || p.weapon === 'blade' || p.weapon === 'rocket';
    const hit = special ? null : trace(s, x, y);
    p.lastShot = { time: s.time, weapon: p.weapon, shotX:p.x, shotY:p.y, shotEye:eyeHeight(p), shotAngle:p.a, shotPitch:p.pitch, distance:hit&&hit.ahead, spread: cone, x: x, y: y,
      zone: hit ? hit.zone : '', id: hit ? hit.actor.id : null, damage: 0, absorbed: 0, crit: false, killed: false };
    if (w.mag) p.bloom = Math.min(w.limit, p.bloom + w.kick);
    if (stats && p.weapon === 'rocket') s.rogue.quiet=0;
    if (p.weapon === 'rocket') return launchRocket(s, x, y, stats);
    if (special) return startHeroAttack(s, x, y);
    if (stats && w.mag) p.lastShot.empty=p.ammo===0;
    if (w.pellets) pellets(s, w, stats, cone, hit);
    else {
      const boost=stats && w.mag ? Rogue.shot(s,hit && hit.actor,hit && hit.zone) : 1;
      if (hit) resolveHit(s, stats, hit.actor, hit.zone, impactPower(w, hit.zone, dist(p, hit.actor)), boost, null, hit.point);
    }
    if(w.mag)bulletFeedback(s,p.lastShot);
    if (stats) Evolution.fire(s,w.pellets?p.lastShot.hits>0:!!hit,supportApi);
    if (stats && w.mag) Gadgets.fire(s,supportApi);
  }
  function control(s, input, dt, stats) {
    const p = s.player;
    if (p.dead) return;
    p.a = wrap(p.a + (input.turn || 0));
    p.pitch = input.level ? 0 : Math.max(-.68, Math.min(.68, p.pitch + (input.tilt || 0)));
    if (input.slot) equip(p, p.slots[input.slot]);
    else if (input.switchTo) equip(p, input.switchTo);
    const gun = weapons[p.weapon];
    p.zoom = !!(input.aim && gun.mag && !p.reload && !input.reload);
    const speed = p.zoom ? gun.adsSpeed : gun.speed;
    const f = input.forward || 0, r = input.right || 0;
    const slow = p.team === 2 ? suppressionScale(p) : p.debuffs.slow > 0 ? .75 : 1;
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
    if (stats && s.phase==='fight') Rogue.motion(s);
    // 弹头或道具已填满当前枪、或已移走最后一发备弹时，立即取消空操作。
    if(p.reload&&(!p.reserve||p.ammo>=capacity(p)))p.reload=0;
    if (input.reload) reload(p);
    if (p.reload) {
      const w = weapons[p.weapon];
      p.reload += dt * (stats ? stats.reload : 1) / w.load;
      if (p.reload >= 1) {
        const amount = Math.min(capacity(p) - p.ammo, p.reserve);
        p.ammo += amount;
        p.reserve -= amount;
        if(amount){
          p.loads=(p.loads||0)+1;
          if(s.rogue)Rogue.reloaded(s);
        }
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
    Bounty.hurt(s,Math.min(p.hp,damage));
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
  // 治疗还在冷却或四周没有敌人时，向求救队友靠拢。只移动到能包扎的位置，治疗本身仍经 treat 校验。
  function rescue(s,a,stride) {
    if (!(a.triageAt>s.aiTime)) {
      a.triageAt=s.aiTime+.48;
      a.triage=null;
      let best=Infinity;
      for (const b of s.actors) {
        if (b===a || b.dead || b.team!==a.team || b.hp>.7*b.maxHp) continue;
        const gap=dist(a,b);
        if (gap>10) continue;
        const priority=gap*.045+b.hp/b.maxHp;
        if (priority<best) {best=priority;a.triage=b;}
      }
    }
    const patient=a.triage;
    if (!patient || patient.dead || patient.hp===patient.maxHp) return false;
    a.waypoint=a.routeKey=null;
    if (dist(a,patient)>4 || !visible(s.map,a,patient)) walk(s,a,patient,stride);
    else a.a=angle(a,patient);
    return true;
  }
  // 观察与武器冷却并行。离开射程、丢失视野或换目标都要重新观察，近身可直接反击。
  function engage(s, a, target, ai, d, inSight) {
    if (!inSight) a.burst = a.sideUntil = 0;
    if (!ai.observe) return inSight;
    if (!inSight) { a.watchId = null; return false; }
    if (a.watchId !== target.id) {
      a.watchId = target.id;
      a.watchUntil = s.aiTime + ai.observe;
    }
    return d <= 4 || s.aiTime + 1e-8 >= a.watchUntil;
  }
  // 先分配队形，再按地形挑选中继格。变异后清掉原阵营的目标、接敌记录和剩余点射。
  function formation(s, a) {
    if (a.roleTeam === a.team) return;
    if (s.mode !== 'survival' && s.intelRound !== s.round) {
      s.intelRound = s.round;
      s.reports = [];
      s.sightings = [new Map(), new Map()];
    }
    let count = 0;
    for (const b of s.actors) if (!b.dead && b.roleTeam === a.team && b.team === a.team) count++;
    a.roleTeam = a.team;
    a.stepPlan = a.turn = null;
    a.lane = [0, -1, 1, 0][count % 4];
    a.slot = count;
    a.fireIndex = null;
    a.tracer = a.peek = a.dive = a.triage = a.screen = null;
    a.crossing = a.escapeUntil = 0;
    a.sideUntil = a.sideDir = 0;
    // 20 人进攻时每八人留一名远点侦察员，其余队员按正面和两翼同时压向主点。
    if (s.mode === 'bomb' && s.size === 20 && a.team === s.attack) {
      const slot = count + (a.team === s.player.team ? 1 : 0);
      if (slot % 8 !== 7) a.site = s.route;
    }
    a.burst = 0;
    a.roundsFired = a.roundsFired || 0;
    a.waypoint = a.routeKey = a.contact = a.patrol = a.heard = a.trail = null;
    a.searching = false;
    a.nextSearch = a.consulted = 0;
  }
  // 换目标、前路拥堵或旧侧翼已落在后方时才规划，距离场限制绕行代价。
  function flank(s, a, goal, gap, lane = a.lane) {
    // 距离场共 24 项。爆破双方各留 10 个中继格，其余场景给终点、巡逻及报点留 6 项。
    const reserved = [], budget = s.mode === 'bomb' ? 10 : 18;
    for (const b of s.actors) {
      if (b === a || b.dead || b.team !== a.team || !b.waypoint) continue;
      reserved.push(b.waypoint);
      if (reserved.length >= budget) return null;
    }
    const m = s.map, from = flow(s, cell(m, a)), to = flow(s, cell(m, goal));
    const direct = to[cell(m, a)], extra = s.mode === 'bomb' ? 5 : 4;
    const offset = Math.min(4.6, gap * .32);
    const dx = (goal.x - a.x) / gap, dy = (goal.y - a.y) / gap;
    // 只绕开 1.5 秒内目击的扫射方向。射手进了墙后，队友只知道旧枪线。
    const last = s.mode!=='bio' && contact(s,a);
    const danger = last && last.gun && s.aiTime-last.time<1.5 ? last : null;
    let best = Infinity, choice = null;
    for (const c of s.cells) {
      const k = cell(m, c), path = from[k] + to[k];
      if (from[k] < 2 || to[k] < 2 || path > direct + extra || to[k] >= direct || from[k] >= direct) continue;
      const x = c.x - a.x, y = c.y - a.y;
      const side = (y * dx - x * dy) * lane;
      if (side < 1.25) continue;
      const forward = x * dx + y * dy;
      let cost = Math.abs(forward - gap * .5) * .7 + Math.abs(side - offset) + (path - direct) * .2;
      if (cost >= best) continue;
      if (danger) {
        const u=c.x-danger.x, v=c.y-danger.y;
        const ahead=u*danger.gun.x+v*danger.gun.y;
        if (ahead>0 && Math.abs(v*danger.gun.x-u*danger.gun.y)<.72+ahead*.31 &&
            visible(m,danger,c)) cost+=3.5;
      }
      for (const b of reserved) {
        if (b.x === c.x && b.y === c.y) { cost = Infinity; break; }
        if (Math.abs(b.x - c.x) + Math.abs(b.y - c.y) < 2) cost += .9;
      }
      if (cost < best) { choice = c; best = cost; }
    }
    return choice;
  }
  // 只统计前方同一通道的队友。留出领队直行，后排每个目标至多主动分流一次。
  function crowded(s, a, goal, gap) {
    const dx = (goal.x - a.x) / gap, dy = (goal.y - a.y) / gap;
    let ahead = 0;
    for (const b of s.actors) {
      if (b === a || b.dead || b.team !== a.team) continue;
      const x = b.x - a.x, y = b.y - a.y, forward = x * dx + y * dy;
      if (forward <= .1 || forward > 2.8 || Math.abs(y * dx - x * dy) > 1.1) continue;
      if (++ahead >= 2) return true;
    }
    return false;
  }
  function checkRoute(s, a, goal, gap) {
    a.checkAt = s.aiTime + 1.1 + (a.slot % 4) * .08;
    if (a.waypoint) {
      if ((a.routeX - goal.x) ** 2 + (a.routeY - goal.y) ** 2 < 12.25) return;
      const to = flow(s, cell(s.map, goal));
      if (to[cell(s.map, a.waypoint)] < to[cell(s.map, a)]) return;
      a.routeX = goal.x; a.routeY = goal.y;
      a.waypoint = flank(s, a, goal, gap, a.lane || a.split);
    } else if (!a.split && crowded(s, a, goal, gap)) {
      a.split = a.slot % 8 < 4 ? -1 : 1;
      a.waypoint = flank(s, a, goal, gap, a.split);
      if (!a.waypoint) {
        a.split *= -1;
        a.waypoint = flank(s, a, goal, gap, a.split);
      }
    }
  }
  // 小队在同一条枪线上时，后排绕到空侧。只观察附近看得见的同伴和他们短时预留的落点。
  const approachDirs=[0,.54,-.54,1,-1,1.34,-1.34].map(yaw=>({forward:Math.cos(yaw),side:Math.sin(yaw)}));
  function laneCost(x,y,goal,mates,closing,fire,crowded) {
    const ux=goal.x-x,uy=goal.y-y,r=Math.max(.25,Math.hypot(ux,uy));
    const dx=ux/r,dy=uy/r,width=Math.min(1.7,.82+.10*r);
    let cost=0;
    // 只避开刚亲眼见过的扫射。枪线沿用目击快照，躲进墙后不会继续读取枪口方向。
    if(fire&&!closing){
      const u=x-fire.x,v=y-fire.y,front=u*fire.gun.x+v*fire.gun.y;
      if(front>0)cost+=2.2*Math.max(0,.58+.17*front-Math.abs(u*fire.gun.y-v*fire.gun.x));
    }
    for(const b of mates){
      const bx=b.x-x,by=b.y-y,near=bx*bx+by*by;
      if(closing){
        if(near<.42)cost+=3.5*(.42-near);
        continue;
      }
      if(near<1.44)cost+=2.6*(1.44-near);
      const front=bx*dx+by*dy;
      if(front<(crowded?-3:-.25)||front>r||front>4.2)continue;
      const side=Math.abs(bx*dy-by*dx);
      if(side<width)cost+=(width-side)*(1.6-.17*(crowded?Math.abs(front):front));
      if(crowded&&side<.58)cost+=1.5*(.58-side);
    }
    return cost;
  }
  function planStep(s,a,goal,d,hold) {
    const closing=d<2.5&&isChaser(a);
    const plan={x:goal.x,y:goal.y,until:s.aiTime+(closing?.14:.24+(a.id%5)*.025),dx:0,dy:0};
    if(!visible(s.map,a,goal))return plan;
    const mates=[];
    for(const b of s.actors) {
      if(b===a||b.dead||b.team!==a.team||(a.x-b.x)**2+(a.y-b.y)**2>21||!visible(s.map,a,b))continue;
      const next=b.stepPlan;
      mates.push(next&&next.until>s.aiTime&&next.place?next.place:b);
    }
    if(!mates.length)return plan;
    const dx=(goal.x-a.x)/d,dy=(goal.y-a.y)/d;
    const prefer=a.lane||(a.slot%4===0?1:-1),span=closing?d-.74:Math.min(1.23,d*.67);
    // 同一出口拥挤时，前排也让出后排的射界。到位的枪手沿切线补空位，避免越挤越靠近目标。
    const large=s.mode==='survival'&&s.alive[1]>15,crowded=large&&mates.length>4;
    const fire=a.contact&&a.contact.gun&&s.aiTime-a.contact.time<.45?a.contact:null;
    const stay=hold?laneCost(a.x,a.y,goal,mates,closing,fire,crowded):Infinity;
    let best=stay-.12;
    if(best<=0)return plan;
    for(const step of approachDirs){
      if((hold&&step.forward>.3)||(closing&&step.forward<.5))continue;
      const side=(hold&&large?Math.sign(step.side):step.side)*prefer;
      const forward=hold&&large?0:step.forward;
      const x=dx*forward-dy*side,y=dy*forward+dx*side;
      const end={x:a.x+x*span,y:a.y+y*span};
      if(!shortPath(s.map,a,end,a.radius)||(mates.length<=(large?2:5)&&!visible(s.map,end,goal)))continue;
      const cost=laneCost(end.x,end.y,goal,mates,closing,fire,crowded)+(hold?0:1.35*(1-step.forward));
      if(cost<best){
        best=cost;
        plan.dx=x;plan.dy=y;
        plan.place={x:a.x+x*span*.58,y:a.y+y*span*.58};
        if(!best)break;
      }
    }
    return plan;
  }
  // 不为每个短落脚点新建距离场。前方封闭、拐角没有空间或接近终点时交回原寻路。
  function spreadStep(s,a,goal,stride,hold=false) {
    // 生化人类按原有结伴、交叉掩护和撤退逻辑行动，感染者才沿两侧切入。
    if((s.mode==='bio'&&a.team===0)||s.alive[a.team?1:0]<3||a.kind==='boss')return false;
    const d=dist(a,goal);
    if(d<1.02)return false;
    let plan=a.stepPlan;
    if(!plan||plan.until<=s.aiTime||plan.hold!==hold||
        (plan.x-goal.x)**2+(plan.y-goal.y)**2>.9){
      a.stepPlan=plan=planStep(s,a,goal,d,hold);
      plan.hold=hold;
    }
    if(!plan.place)return false;
    const x=plan.dx*stride,y=plan.dy*stride;
    if(!fits(s.map,a.x+x,a.y+y,a.radius)){a.stepPlan=null;return false;}
    move(s.map,a,x,y);
    a.a=Math.atan2(y,x);
    return true;
  }
  function isChaser(a) {
    return a.kind==='runner'||a.kind==='bomber'||a.team===2;
  }
  function advance(s, a, goal, speed, key) {
    const gap = dist(a, goal);
    if (a.routeKey !== key) {
      a.routeKey = key;
      a.waypoint = a.lane && gap >= 5.5 && key !== null ? flank(s, a, goal, gap) : null;
      a.routeUntil = s.aiTime + Math.min(9, gap / 2 + 1.5);
      a.routeX = goal.x; a.routeY = goal.y;
      a.split = a.lane;
      a.checkAt = s.aiTime + .3 + (a.slot % 4) * .04;
    } else if (key !== null && gap >= 5.5 && s.aiTime >= a.checkAt && s.aiTime < a.routeUntil) {
      checkRoute(s, a, goal, gap);
    }
    // 真正踏进预留通道后才切回终点，避免在拐角前一格掉头挤回中路。
    if (a.waypoint && (gap < 3.5 || cell(s.map, a) === cell(s.map, a.waypoint) ||
        s.aiTime > a.routeUntil)) a.waypoint = null;
    const dest=a.waypoint||goal;
    if(!spreadStep(s,a,dest,speed))walk(s,a,dest,speed);
  }
  // 报点是短时有效的位置快照。看不见目标时不能继续读取其当前位置。
  function report(s, a, b) {
    a.trail = null;
    a.lostAt = 0;
    if (a.contact && a.contact.id === b.id && s.aiTime - a.contact.time < .12) return;
    // 只用相邻两次目击计算横穿速度。重新探头或换目标时不沿用墙前速度。
    const last = a.contact, age = last && s.aiTime - last.time;
    a.crossing = 0;
    if (last && last.id === b.id && age > 0 && age < .25) {
      const cross = (b.x - last.x) * (b.y - a.y) - (b.y - last.y) * (b.x - a.x);
      a.crossing = Math.min(1, Math.abs(cross) / (age * Math.max(1, dist(a, b)) * 2.4));
    }
    a.contact = { x: b.x, y: b.y, id: b.id, time: s.aiTime, wave: s.wave };
    if (s.mode!=='bio' && b.loud>.4) a.contact.gun={x:Math.cos(b.a),y:Math.sin(b.a)};
    if (s.mode === 'bomb') s.sightings[a.team].set(b.id,a.contact);
    if (!s.reports) s.reports = [];
    s.reports[a.team] = a.contact;
  }
  function contact(s, a) {
    const shared = s.reports && s.reports[a.team];
    const own = a.contact;
    const last = own && (!shared || own.time >= shared.time - .6) ? own : shared;
    if (!last || last.wave!==s.wave || last.time<=a.consulted || s.aiTime-last.time>=3.5) return null;
    if (s.mode !== 'survival' && !s.units.some(b=>b.id===last.id && !b.dead && b.team!==a.team)) return null;
    return last;
  }
  // 未开火、未移动就没有声源。脚步与枪声只给格心，不能触发射击或目击报点。
  function noise(s, a, b) {
    const range = b.shot > 0 ? 8 : b.moving > .1 ? 4.5 : 0;
    if (!range) return null;
    if (Math.abs(a.x - b.x) > range || Math.abs(a.y - b.y) > range || dist(a, b) > range) return null;
    return { x: Math.floor(b.x) + .5, y: Math.floor(b.y) + .5, id: b.id, heard: true };
  }
  // 生存收尾只剩一两名慢兵时，按可见范围逐区清查。决策仅用上次目击、搜索过的格子和自身位置。
  function sweepArea(s, a, speed, checked) {
    const m = s.map;
    if (!a.scan) {
      const last = s.reports && s.reports[a.team];
      const origin = checked || (last && last.wave === s.wave ? last : m.spawn);
      const steps = flow(s, cell(m, origin))[cell(m, a)];
      a.scan = { origin: origin, goal: origin, visited: new Uint8Array(m.w * m.h), until: s.aiTime + 4 + 2 * steps };
      a.waypoint = a.routeKey = null;
    }
    const scan = a.scan;
    if (dist(a, scan.goal) < .72 || s.aiTime > scan.until) {
      const self = flow(s, cell(m, a)), center = flow(s, cell(m, scan.origin));
      const other = s.actors.find(b => b !== a && !b.dead && b.scan);
      let best = Infinity, goal = null;
      for (const c of s.cells) {
        const k = cell(m, c);
        if (scan.visited[k] || self[k] < 1) continue;
        if (visible(m, a, c)) { scan.visited[k] = 1; continue; }
        const nearMate = other && dist(other.scan.goal, c) < 3;
        const cost = self[k] + .4 * center[k] + (nearMate ? 6 : 0);
        if (cost < best) { best = cost; goal = c; }
      }
      if (!goal) scan.visited.fill(0);
      scan.goal = goal || m.spawn;
      scan.until = s.aiTime + 4 + 2 * self[cell(m, scan.goal)];
    }
    walk(s, a, scan.goal, speed);
  }
  function patrol(s, a, speed) {
    a.searching = true;
    const cleanup = s.mode === 'survival' && s.alive[1] <= 2;
    const last = contact(s, a);
    // 新线索只接收 3.5 秒。已接令的队员仍要查到那个位置，不能在绕墙途中突然掉头。
    if (last && (!a.trail || last.time > a.trail.time)) {
      a.trail = last;
      a.trailUntil = s.aiTime + Math.min(12, 3.5 + dist(a, last) * .8);
      a.patrol = null;
    }
    const clue = a.trail;
    if (a.trail) {
      if (dist(a, a.trail) > .7 && (cleanup || s.aiTime < a.trailUntil)) {
        advance(s, a, a.trail, speed, cleanup ? null : a.trail.id);
        return;
      }
      a.consulted = a.trail.time;
      a.trail = null;
    }
    if (cleanup) { sweepArea(s, a, speed, clue); return; }
    // 分区搜索。首轮检查已知出生区，此后各自轮巡空地，不以隐藏的敌人坐标导航。
    if (!a.patrol || dist(a, a.patrol) < .75 || a.nextSearch <= s.aiTime) {
      const size = s.cells.length;
      const count = a.patrolCount || 0;
      a.patrolCount = count + 1;
      a.patrol = !count && s.mode === 'survival' && dist(a, s.map.spawn) > 2 ? s.map.spawn :
        s.cells[(a.id * 73 + count * 137 + 31) % size];
      a.nextSearch = s.aiTime + 7;
    }
    advance(s, a, a.patrol, speed, 'patrol' + a.patrolCount);
  }
  // 逐发扣冷却和命中判定。离开射界中止本轮，不允许重新看见后一次补发多颗。
  function volley(s, a, ai, count, cadence, pause, flash) {
    const index = a.burst ? count - a.burst : 0;
    a.burst = count - index - 1;
    a.shot = flash;
    a.roundsFired++;
    a.cd = (a.burst ? cadence : pause) * ai.interval;
    a.firedAt = s.aiTime;
    a.loud=Math.min(1.5,(a.loud||0)+.24);
    a.fireIndex = a.target;
    // 有同伴向同一目标点射时，间隔站位的枪手先移动。其他人打完整轮再换位。
    if (a.kind === 'human' || a.kind === 'grunt' || a.kind === 'elite') {
      if (index === 0) a.covered = !!(a.slot % 2 && s.actors.some(b =>
        b !== a && !b.dead && b.team === a.team && b.burst && b.fireIndex === a.target &&
        s.aiTime - b.firedAt < .23 && (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= 49));
      if (a.covered ? index === 0 : !a.burst) {
        a.sideAt = s.aiTime + (a.covered ? .03 : .19);
        a.sideUntil = s.aiTime + (a.covered ? .46 : Math.min(.61, a.cd - .01));
        a.sideDir = -a.sideDir || (a.slot % 2 ? 1 : -1);
        a.slide = null;
      }
    }
    return index === 0 ? 1 : index === 1 ? .8 : .66;
  }
  // 射击和曳光共用一次判定。弹道终点是开枪瞬间的快照，射失向枪线左右偏出。
  // 视觉偏移复用本次抽样，避免额外消耗决策随机数。遇到墙时截到墙面之前。
  function aimedShot(s, a, t, chance) {
    const roll = rand(s), hit = roll < chance;
    let x = t.x, y = t.y;
    if (!hit) {
      const side = ((a.roundsFired + a.id) % 2 ? 1 : -1) * (.6 + .5 * roll) / Math.max(.1, dist(a,t));
      x -= (t.y - a.y) * side;
      y += (t.x - a.x) * side;
      if (!visible(s.map,a,{x,y})) {
        let near = 0, far = 1;
        for (let i=0; i<7; i++) {
          const k = (near + far) / 2;
          if (visible(s.map,a,{x:a.x+(x-a.x)*k, y:a.y+(y-a.y)*k})) near = k;
          else far = k;
        }
        x = a.x + (x-a.x)*near;
        y = a.y + (y-a.y)*near;
      }
    }
    a.tracer = { x, y, id: t.id, hit, time: s.aiTime };
    return hit;
  }
  // 枪手追横移比追正面接近更难，刚受击时也不能立刻压稳。近身仍保留反击能力。
  function steadiness(a, d, ai) {
    const strafe = (a.crossing || 0) * (ai.push > 0 ? .17 : .24) * Math.min(1, d / 4);
    return (1-strafe) * (a.flash > 0 ? .92 : 1) * (a.moving ? .94 : 1);
  }
  // 预检整个侧移落脚点。窄道两边都无法容身就保持原位，不逐帧换向撞墙。
  function sidestep(s, a, t, d, speed, dt, site, limit) {
    if (s.aiTime >= a.sideUntil || s.aiTime < a.sideAt || d < 1.65 || a.waypoint) return false;
    if (!a.slide) {
      const span = Math.max(.55, speed * (a.sideUntil - s.aiTime));
      for (let i = 0; i < 2; i++) {
        const dx = (a.y - t.y) * a.sideDir / d, dy = (t.x - a.x) * a.sideDir / d;
        const end = { x: a.x + dx * span, y: a.y + dy * span };
        if ((!site || dist(end, site) <= limit) && fits(s.map, end.x, end.y, a.radius) &&
            fits(s.map, a.x + dx * span / 2, a.y + dy * span / 2, a.radius) &&
            visible(s.map, a, end) && visible(s.map, end, t)) {
          a.slide = { dx: dx, dy: dy };
          break;
        }
        a.sideDir *= -1;
      }
      if (!a.slide) { a.sideUntil = 0; return false; }
    }
    const dx = a.slide.dx * speed * dt, dy = a.slide.dy * speed * dt;
    if (!fits(s.map, a.x + dx, a.y + dy, a.radius)) { a.sideUntil = 0; return false; }
    move(s.map, a, dx, dy);
    return true;
  }
  // 近处连续移动的身体要能完整通过，不能只验证墙角两端的中心射线。
  function shortPath(m, a, end, radius) {
    const steps = Math.ceil(dist(a,end) / .18);
    for (let i = 1; i <= steps; i++) {
      const f = i / steps;
      if (!fits(m,a.x+(end.x-a.x)*f,a.y+(end.y-a.y)*f,radius)) return false;
    }
    return true;
  }
  // 受压时在枪线两侧试算小段进退，选花费最低、能完全挡枪的点。只在决定躲避时规划一次。
  function findCover(s, a, t, side, goal, leash) {
    const d = dist(a,t), dx = (t.x-a.x)/d, dy = (t.y-a.y)/d;
    let best = Infinity, end = null;
    for (const sign of [side,-side]) for (const span of [.72,1.25,1.8]) for (const push of [0,.55,-.55]) {
      const cost = span + Math.abs(push)*.6 + (push<0?.18:0) + (sign===side?0:.2);
      if (cost >= best) continue;
      const c = {x:a.x-dy*span*sign+dx*push, y:a.y+dx*span*sign+dy*push};
      if ((goal && dist(c,goal)>leash) || !fits(s.map,c.x,c.y,a.radius) ||
          visible(s.map,c,t) || !shortPath(s.map,a,c,a.radius)) continue;
      if (s.actors.some(b=>b!==a && !b.dead && b.team===a.team &&
          (dist(b,c)<.55 || (b.peek && dist(b.peek.end,c)<.65)))) continue;
      best=cost;
      end=c;
    }
    if (!end) return null;
    // 重新露身时略改射角。未重新目击前只参考当时的敌人位置。
    let exit = {x:a.x,y:a.y};
    for (const step of [.58,-.58]) {
      const point = {x:a.x+dx*step,y:a.y+dy*step};
      if ((!goal || dist(point,goal)<=leash) && visible(s.map,point,t) &&
          shortPath(s.map,end,point,a.radius)) { exit=point; break; }
    }
    return {end,exit,until:s.aiTime+2.7,backAt:0};
  }
  function useCover(s, a, speed, dt) {
    const peek = a.peek;
    if (!peek) return false;
    const now=s.aiTime;
    if (now>peek.until || (peek.backAt && now>=peek.backAt && dist(a,peek.exit)<.07)) {
      a.peek=null;
      return false;
    }
    if (now<peek.backAt) return true;
    const dest = peek.backAt ? peek.exit : peek.end, d=dist(a,dest);
    if (!peek.backAt && d<.06) {
      peek.backAt = now + Math.min(.5,Math.max(.12,a.cd-.22));
    } else if (d>0) {
      const k = Math.min(1,speed*dt/d);
      move(s.map,a,(dest.x-a.x)*k,(dest.y-a.y)*k);
    }
    return true;
  }
  // 引信按已过秒数计。点火后钉住爆心，躲开、退到墙后或清除自爆兵均有时间窗口。
  function fuse(s, a, dt) {
    if (!a.warned) {
      a.warned=true;
      // 同伴只在点火时收到一次警告。贴得太近的来不及撤出，不豁免友伤。
      for (const b of s.actors) {
        if (b.dead || (b.kind!=='grunt' && b.kind!=='elite') || b.team!==a.team) continue;
        const d=dist(a,b);
        if (d>=1.65 && d<3.5 && visible(s.map,a,b)) b.alarm=a;
      }
    }
    a.charge += dt;
    if (a.charge + 1e-8 >= enemies.bomber.windup) detonateBomber(s, a);
  }
  function avoidFuse(s,a,stride) {
    const source=a.alarm;
    if (!source || source.dead || !source.charge) {a.alarm=null;return false;}
    const d=dist(a,source);
    if (d>3.35 || !visible(s.map,a,source)) return true;
    const side=a.lane||1, heading=angle(source,a);
    for (const bias of [0,.78,-.78,1.45,-1.45]) {
      const dir=heading+bias*side,dx=Math.cos(dir),dy=Math.sin(dir);
      if (!fits(s.map,a.x+dx*.1,a.y+dy*.1,a.radius)) continue;
      move(s.map,a,dx*stride,dy*stride);
      a.a=dir;
      a.burst=a.sideUntil=0;
      a.peek=null;
      return true;
    }
    return false;
  }
  function rushPlayer(s, a, d, speed, dt, ai) {
    const p = s.player, bomber = a.kind === 'bomber';
    a.waypoint = a.routeKey = null;
    a.a = angle(a, p);
    if (d > (bomber ? 1.55 : .86)) {
      // 自爆兵保持直扑，疾行兵从两侧补位，避免两种近战单位都绕向同一侧。
      if(!bomber&&spreadStep(s,a,p,speed*dt))return;
      // 直线冲刺只走能容纳整个碰撞体的路。墙角中心射线可见、身体过不去时沿距离场绕行。
      const dx = (p.x - a.x) * speed * dt / d, dy = (p.y - a.y) * speed * dt / d;
      if (fits(s.map, a.x + dx, a.y + dy, a.radius)) move(s.map, a, dx, dy);
      else walk(s, a, p, speed * dt);
      return;
    }
    if (bomber) { fuse(s, a, dt); return; }
    if (a.cd > 0 || p.jump > .26) return;
    a.shot = .16;
    a.cd = 1.05 * ai.interval;
    if (!Engineer.block(s,a,a.damage,supportApi)) strike(s, a, p, a.damage);
  }
  // 前排先压近，后排错开交火距离。残局随人数减少收紧，射手最远仍要走进开火范围。
  function standOff(s,a,ai){
    if(a.kind==='sniper')return 14-ai.push;
    if(a.kind==='boss')return 1.25-.3*ai.push;
    const count=s.alive[1],large=Math.min(1,Math.max(0,(count-15)/20));
    const depth=Math.min(1,Math.max(0,(count-4)/14))*(a.slot*5%7)*(.82+.25*large);
    if(a.kind==='shield')return 1.25-.3*ai.push+large*depth*.35;
    if(a.kind==='drone')return 4-ai.push+depth*large*.75;
    return Math.min(8.5+2*ai.push,3.3-ai.push+depth+large);
  }
  function soldier(s, a, dt, stats) {
    if (a.jammed>0 && !a.bossId) return;
    if (a.kind === 'bomber' && a.charge > 0) { fuse(s, a, dt); return; }
    const p = s.player, d = dist(a, p), ai = skill(s, a);
    if (a.kind === 'medic' && a.cd <= 0 && treat(s, a)) { a.burst = 0; return; }
    const spec = enemies[a.kind];
    const boss = a.kind === 'boss', drone = a.kind === 'drone', sniper = a.kind === 'sniper';
    const stop=standOff(s,a,ai);
    const pace = Math.max(.3,(a.slow>0 ? 1-stats.slow : 1)*(a.chill ? 1-a.chill.strength : 1));
    const rush = a.kind === 'runner' || a.kind === 'bomber';
    const speed = (rush ? (a.kind === 'runner' ? 3.25 : 2.18) :
      drone ? 2.1 : sniper ? .8 : boss ? 1.25 : 1.12) * ai.speed * pace;
    if (a.alarm && ai.push>=0 && avoidFuse(s,a,speed*dt*1.32)) return;
    let seen = visible(s.map, a, p);
    const facing = a.a;
    // 普通兵和精英兵受压时轮流退到拐角，另一名枪手仍守住正面。不能绕开减速。
    if ((a.kind==='grunt' || a.kind==='elite') && ai.push>=0) {
      if (seen && d>2.6 && d<10 && !a.peek && !a.burst && !(a.nextCover>s.aiTime) &&
          (a.flash>0 || (p.loud>.7 && Math.abs(wrap(angle(p,a)-p.a))<.24)) &&
          (a.lane || a.hp/a.maxHp<.55)) {
        a.nextCover=s.aiTime+3+(a.slot%3)*.29;
        a.peek=findCover(s,a,p,a.lane||1);
      }
      if (useCover(s,a,speed*1.65,dt)) {
        a.waypoint=a.routeKey=null;
        seen=visible(s.map,a,p);
      }
    }
    const ready = engage(s, a, p, ai, d, seen && d <= (sniper ? 18 : 9) + 2 * ai.push);
    a.target = seen ? 0 : null;
    if (a.kind==='medic' && (!ready || (a.cd>0 && d>3)) && rescue(s,a,speed*dt)) {
      if (seen) report(s,a,p);
      return;
    }
    if (a.bossId && Bosses.step(s,a,dt,bossApi,{ai,seen,ready,speed}))return;
    if (!seen) {
      a.charge = 0;
      if (a.peek) return;
      if (!a.lostAt) a.lostAt = s.aiTime;
      // 只剩两人且脱离视野后收枪转移，不改变接战移速、出手前摇或减速效果。
      const relocating = s.alive[1] <= 2 && s.aiTime - a.lostAt > 2;
      const stride = dt * (relocating ? Math.max(speed, (sniper ? 1.68 : 1.85) * ai.speed * pace) : speed);
      const heard = noise(s, a, p);
      if (heard) {
        a.searching = true;
        a.scan = null;
        a.trail = { x: heard.x, y: heard.y, time: s.aiTime, id: p.id };
        a.trailUntil = s.aiTime + 5;
        advance(s, a, heard, stride, s.alive[1] <= 2 ? null : p.id);
      }
      else patrol(s, a, stride);
      return;
    }
    a.scan = null;
    report(s, a, p);
    if (rush) { rushPlayer(s, a, d, speed, dt, ai); return; }
    // 收尾搜索使用直达路线。刚恢复视线时沿用它，避免在同一个墙角逐帧切到相反的侧翼路线。
    const direct = s.alive[1] === 1 || (s.alive[1] === 2 && !a.waypoint);
    const strafe=ready&&p.loud>.68&&ai.push>=0&&!a.shield&&!a.charge&&a.lane&&d>1.8;
    if(strafe&&!(a.evadeAt>s.aiTime)&&!a.burst&&!a.waypoint){
      a.evadeAt=s.aiTime+1.65;
      a.sideAt=s.aiTime;
      a.sideUntil=s.aiTime+.48;
      a.sideDir=-a.sideDir||a.lane;
      a.slide=null;
    }
    const shifting = a.peek || (ready && (d <= stop + 1.5||strafe) && sidestep(s, a, p, d, speed * (strafe?1.68:1.22), dt));
    if (d > stop && !a.charge && !shifting) advance(s, a, p, speed * dt, direct ? null : p.id);
    else {
      a.waypoint=null;
      if(!shifting&&!a.charge&&!drone)spreadStep(s,a,p,speed*dt,true);
    }
    a.a = angle(a, p);
    if (a.shield) {
      // 重盾无法瞬间转身。近身绕后时有短暂窗口，盾兵重新对正后才能射击。
      const delta = wrap(a.a - facing), maxTurn = 1.35 * dt * ai.speed;
      a.a = wrap(facing + Math.max(-maxTurn, Math.min(maxTurn, delta)));
      if (Math.abs(delta) > .48) return;
    }
    if (drone && d < 6) {
      const drift = Math.sin(s.aiTime * 2 + a.id) * 1.75 * dt * pace;
      move(s.map, a, -Math.sin(a.a) * drift, Math.cos(a.a) * drift);
    }
    if (!ready || !visible(s.map, a, p)) { a.charge = a.burst = 0; return; }
    if (a.cd > 0) return;
    if (sniper || spec.windup) {
      if (a.charge <= 0) { a.charge = sniper ? ai.reaction : spec.windup; return; }
      a.charge = a.charge > dt + 1e-8 ? a.charge - dt : 0;
      if (a.charge > 0) return;
    }
    if (!a.shield) a.a = angle(a, p);
    const single = sniper || spec.windup || a.kind === 'medic';
    const count = single ? 1 : boss || a.kind === 'elite' ? 3 : 2;
    const pause = single ? (sniper ? 3.3 : 2.4) + rand(s) * .85 :
      (boss ? .78 : 1.48) + rand(s) * .6;
    const accuracy = volley(s, a, ai, count, .19, pause, single ? .14 : .095);
    const punish=ai.push>0&&p.loud>.72&&p.moving<.24;
    const chance = (sniper ? .77 : d < 2 ? .76 : punish ? .64 : d>7 ? .45 : .51) *
      (p.jump > .18 ? .34 : 1) * steadiness(a,d,ai);
    if (aimedShot(s,a,p,Math.min(.85,chance*ai.accuracy*accuracy))) {
      const power=single ? a.damage : Math.max(1, Math.round(a.damage * (count === 3 ? .43 : .49)));
      if (Engineer.block(s,a,power,supportApi)) return;
      strike(s, a, p, power);
      if (!p.dead && spec.effect) p.debuffs[spec.effect] = spec.duration;
    }
  }
  // 仅统计附近同伴实际射击过的对象。计数表只在重新索敌时使用，复用同一块空间。
  function support(s, a) {
    if (!s.focusCounts || s.focusCounts.length !== s.units.length) s.focusCounts = new Uint8Array(s.units.length);
    const counts = s.focusCounts.fill(0);
    for (const b of s.actors) {
      if (b===a||b.dead||b.team!==a.team||(a.x-b.x)**2+(a.y-b.y)**2>49)continue;
      // 已准备开火、正在瞄准的同伴也预留一个压制名额，避免整队第一轮都瞄同一人。
      if(b.target!=null&&b.lockId===s.units[b.target].id&&b.cd<=0)counts[b.target]++;
      else if(b.fireIndex!=null&&s.aiTime-b.firedAt<=.45)counts[b.fireIndex]++;
    }
    return counts;
  }
  // 感染者优先追脱队、正在装填的目标，人类优先为即将被扑到的同伴解围。
  // 只评估当前能看清的局部站位，不从地图另一侧读取队形。
  function bioPriority(s,a,b,d) {
    if (d<3.24 || d>144) return 1;
    if (a.team===2) {
      const defended=s.units.some(c=>!c.dead && c!==b && c.team===b.team &&
        (c.x-b.x)**2+(c.y-b.y)**2<10 && visible(s.map,a,c) && visible(s.map,b,c));
      return (defended?1:.75)*(b.kind==='hero'?1.25:1)*(b.reload>0?.65:1);
    }
    const urgent=s.units.some(c=>!c.dead && c!==a && c.team===a.team &&
      (c.x-b.x)**2+(c.y-b.y)**2<2.25 && visible(s.map,a,c) && visible(s.map,b,c));
    return urgent?.58:1;
  }
  // 低频索敌，开火前再核验一次遮挡。目标用数组下标存储，避免循环引用。
  function track(s, a, dt, ai) {
    a.think -= dt;
    const last = a.target === null ? null : s.units[a.target];
    if (a.think > 0) {
      if (!last) {
        // 转过墙角后近身可见才允许立刻爪击。没有目标时不能靠静止单位的位置预锁。
        if (a.team !== 2 || a.cd > 0) return null;
        const close = s.units.findIndex(b => !b.dead && b.team !== a.team &&
          (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= .81 * .81 && visible(s.map, a, b));
        if (close < 0) return null;
        a.target = close;
        a.heard = null;
        report(s, a, s.units[close]);
        return s.units[close];
      }
      if (!last.dead && last.team !== a.team) {
        if (visible(s.map, a, last)) { report(s, a, last); a.heard = null; return last; }
        if (a.heard && a.heard.id === last.id) return a.heard;
      }
    }
    a.target = null;
    a.heard = null;
    a.think = (.14 + rand(s) * .12) * ai.reaction;
    let best = Infinity, nearestNoise = Infinity;
    const focus = a.team === 2 ? null : support(s, a);
    const range = s.mode === 'bomb' ? 18 + 3 * ai.push : 13 + 2 * ai.push;
    for (let i = 0; i < s.units.length; i++) {
      const b = s.units[i];
      if (b.dead || b.team === a.team) continue;
      let d = (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
      // 紧贴自己的威胁优先，安拆者次之。已有三人压制时不给集火加权。
      if (focus && d <= range * range) {
        if (d <= 4) d *= .4;
        else if (s.operator === b.id) d *= .46;
        else if (focus[i] && focus[i] < 3) d *= .68;
      }
      // 已有目标享有小幅优先权，避免两名敌人交错时每帧反复换枪口。
      if (b === last) d *= .85;
      if (focus && d*.36 >= best) continue;
      if (!visible(s.map, a, b)) {
        const signal = noise(s, a, b);
        if (!signal) continue;
        // 遮挡后只用声音所在格的中心比较距离，放弃精确位置和集火权重。
        d = (a.x - signal.x) ** 2 + (a.y - signal.y) ** 2;
        if (a.team !== 2) {
          if (d < nearestNoise) { nearestNoise = d; a.heard = signal; }
          continue;
        }
        if (ai.push > 0) d += 9;
        if (d >= best) continue;
        a.heard = signal;
      }
      else if(ai.push>=0){
        // 只在目视范围内权衡残血、装填空档与高威胁枪手，保留贴身目标优先级。
        if(b.hp+b.armor<b.maxHp*.38)d*=.72;
        if(s.mode==='bio')d*=bioPriority(s,a,b,d);
        if(a.team!==2&&b.loud>.68&&!(focus&&focus[i]>=3))d*=ai.push>0?.53:.71;
      }
      if (d >= best) continue;
      a.target = i;
      best = d;
    }
    if (a.target === null) return null;
    const chosen = s.units[a.target];
    if (chosen !== last) a.burst = a.sideUntil = 0;
    if (a.heard && a.heard.id === chosen.id) return a.heard;
    a.heard = null;
    report(s, a, chosen);
    return chosen;
  }
  // 只统计短时间内各自目击的不同敌人。同一个人的多次报点不能假装一支小队。
  function pressureAt(s, team, site) {
    let count = 0;
    for (const clue of s.sightings[team].values()) {
      if (s.aiTime-clue.time<2.8 && dist(clue,site)<6.5 &&
          s.units.some(b=>b.id===clue.id&&!b.dead)) count++;
    }
    return count;
  }
  // 远点侦察员抵达、主点有至少两名守卫、自己确认另一路通畅，才能发起本轮唯一一次转点。
  function redirect(s,a,target) {
    if (a.team!==s.attack || a.site===s.route || s.bomb || s.operator!==-1 || target ||
        s.redirected===s.round || s.timer<18 || FIGHT_SECONDS-s.timer<5 || s.aiTime<a.recheck) return;
    a.recheck=s.aiTime+.25;
    const site=s.map.sites[a.site];
    if (dist(a,site)>4.5 || !visible(s.map,a,site) || pressureAt(s,a.team,site) ||
        pressureAt(s,a.team,s.map.sites[s.route])<2) return;
    s.redirected=s.round;
    s.route=a.site;
    for (const b of s.actors) if (!b.dead && b.team===a.team) {
      b.site=s.route;
      b.waypoint=b.routeKey=null;
    }
    if (s.player.team===a.team) s.objective='转攻 '+site.name+' 点';
  }
  function guard(s, a, goal, hold, ai, dt) {
    a.searching = true;
    const last = a.heard || contact(s, a);
    if (!s.bomb && a.team !== s.attack && FIGHT_SECONDS - s.timer > 5 && last && !(a.rotateAt>s.aiTime)) {
      const other = s.map.sites[1 - a.site];
      if (dist(last, other) < 6.5) {
        a.rotateAt=s.aiTime+.6;
        // 不为单个脚步放弃整座据点。确认敌人来袭后仍留一名锚点守卫，装置落定才全队回防。
        const occupied=s.actors.some(b=>b!==a&&!b.dead&&b.team===a.team&&b.site===a.site);
        const threat=pressureAt(s,a.team,other), own=pressureAt(s,a.team,goal);
        if (threat>own && (occupied||s.alive[a.team]===1||s.operator!==-1)) {
          a.site=1-a.site;
          a.rotateAt=s.aiTime+3;
          a.sweep=a.waypoint=a.routeKey=null;
          return;
        }
      }
    }
    // 前排守住点位。两翼在小范围内轮换观察角度，既不追出据点，也不在掩体后停摆。
    if (!a.lane && !last) return;
    if (!a.sweep || a.sweepAt <= s.aiTime || a.sweepSite !== goal.name) {
      a.sweepAt = s.aiTime + 2.4 + (a.id % 4) * .13;
      a.sweepSite = goal.name;
      const base = a.team === s.attack ? s.map.enemy : s.map.spawn;
      const yaw = angle(goal, last || base) + (a.lane || 1) * (a.scanLeft ? .35 : 1.45);
      a.scanLeft = !a.scanLeft;
      const range = hold + .7;
      const point = { x: goal.x + Math.cos(yaw) * range, y: goal.y + Math.sin(yaw) * range };
      a.sweep = fits(s.map, point.x, point.y, a.radius) && visible(s.map, goal, point) ? point : goal;
    }
    if (dist(a, a.sweep) > .2) walk(s, a, a.sweep, dt * 1.45 * ai.speed);
  }
  // 安拆时让两翼选出能看见交互点、又不和同伴重叠的岗哨。中路仍能在操作员阵亡时接力。
  function escort(s,a,goal,ai,dt,rush,fromSite) {
    if (!rush || s.operator===-1 || !a.lane || fromSite>5 || s.timer<8) {
      a.screen=null;
      return false;
    }
    if (!a.screen || a.screen.operator!==s.operator) {
      const op=s.units.find(b=>b.id===s.operator);
      if (!op || op.dead || op.team!==a.team || dist(op,goal)>1.65) return false;
      const backup=s.actors.some(b=> !b.dead && b.team===a.team && b!==op && b!==a &&
        !b.lane && dist(b,goal)<4);
      if (!backup) return false;
      const base=a.team===s.attack?s.map.enemy:s.map.spawn;
      const heading=angle(goal,contact(s,a)||base);
      let best=Infinity, point=null;
      for (const yaw of [.6,1.4,2.1]) for (const r of [2.2,3.15]) {
        const dir=heading+a.lane*yaw;
        const end={x:goal.x+Math.cos(dir)*r,y:goal.y+Math.sin(dir)*r,operator:op.id};
        if (!fits(s.map,end.x,end.y,a.radius) || !visible(s.map,end,goal) ||
            s.actors.some(b=>b!==a&&!b.dead&&b.team===a.team&&b.screen&&!b.screen.skip&&dist(b.screen,end)<1)) continue;
        const cost=dist(a,end)+yaw*.5;
        if (cost<best) { point=end; best=cost; }
      }
      if (!point) { a.screen={operator:op.id,skip:true}; return false; }
      a.screen=point;
      a.waypoint=a.routeKey=null;
    }
    if (a.screen.skip) return false;
    if (dist(a,a.screen)>.18) walk(s,a,a.screen,dt*2.15*ai.speed);
    else a.a=angle(goal,a);
    return true;
  }
  // 攻方只剩一人、守方仍有人手时，由一名队员离点侦察。只用人数、目击、声音和地图出生点。
  function scout(s, a, target, d, ai, dt) {
    if (s.bomb || a.team === s.attack || s.timer > FIGHT_SECONDS - 30 ||
        s.alive[s.attack] !== 1 || s.alive[a.team] < 3) return false;
    if (s.scoutRound !== s.round || !s.units[s.scoutIndex] || s.units[s.scoutIndex].dead) {
      s.scoutRound = s.round;
      s.scoutIndex = s.units.findIndex((b, i) => i && !b.dead && b.team === a.team && b.lane);
      if (s.scoutIndex < 0) s.scoutIndex = s.units.indexOf(a);
    }
    if (s.units[s.scoutIndex] !== a) return false;
    const stride = dt * 2.1 * ai.speed;
    a.waypoint = a.routeKey = null;
    if (target) {
      a.scan = null;
      if (d > 7 - ai.push) walk(s, a, target, stride);
      else sidestep(s, a, target, d, 1.68 * ai.speed, dt);
      return true;
    }
    a.searching = true;
    const last = contact(s, a);
    if (last) a.trail = last;
    const clue = a.heard || a.trail;
    if (clue && dist(a, clue) > .7) walk(s, a, clue, stride);
    else {
      if (a.trail) { a.consulted = a.trail.time; a.trail = null; }
      sweepArea(s, a, stride, s.map.spawn);
    }
    return true;
  }
  // 每个射手只积累自己连续看见同一个目标的时间。躲回掩体、切换目标都会重新瞄准。
  function acquire(s,a,t,d,ai,inSight){
    if(!inSight){
      a.lockId=null;
      a.burst=a.sideUntil=0;
      return false;
    }
    if(a.lockId!==t.id){
      a.lockId=t.id;
      a.followThrough=null;
      a.focusSince=s.aiTime;
      const turn=Math.abs(wrap(angle(a,t)-a.a));
      const settle=(ai.push>0?.105:.16)+Math.max(0,turn-1)*.055;
      a.readyAt=s.aiTime+(d<=3.25?0:Math.max(ai.observe,settle*ai.reaction));
      a.burst=0;
    }
    return d<=3.25||s.aiTime+1e-8>=a.readyAt;
  }
  // 近身、持续架枪、对手站桩扫射时压低散布。跑跳和短促探身仍有安全窗口。
  function exchange(s,a,t,d,ai,bio){
    const difficult=ai.push>0, easy=ai.push<0;
    const delay=bio?.46+rand(s)*.15:.45+rand(s)*.14+s.size*.01;
    const control=volley(s,a,ai,3,bio?.15:.123,delay,.08);
    // 肩射三发后若对方还在原地倾泻弹药，补两发压制。离开射线或转身就不续射。
    if(!bio&&!easy&&!a.burst&&a.followThrough==null&&t.loud>(difficult?.18:.36)&&t.moving<.25&&
        Math.abs(wrap(angle(t,a)-t.a))<.19&&d<12){
      a.burst=2;
      a.cd=.123*ai.interval;
      a.followThrough=t.id;
    }else if(!a.burst)a.followThrough=null;
    const lock=Math.min(1,(s.aiTime-a.focusSince)/(ai.push>1?.395:difficult?.46:.82));
    const planted=t.moving<.24, exposed=planted&&t.loud>.45;
    const jump=t.jump>.18, mobile=jump?(difficult?.57:.37):planted?1:difficult?.89:.78;
    const teamSize=bio?1:s.size===20?.82:s.size===10?.92:1;
    const rapid=!bio&&exposed&&weapons[t.weapon]&&weapons[t.weapon].interval<.11;
    const aim=(bio?.48:d<4?.66:d<10?.49:.30)+lock*(difficult?.185:.11)+(rapid?.185:exposed?.115:0);
    const chance=aim*mobile*teamSize*ai.accuracy*(difficult?.58+.42*control:.33+.67*control)*
      steadiness(a,d,ai);
    if(!aimedShot(s,a,t,Math.min(difficult?(rapid?.895:.855):.78,chance)))return;
    // 第一枪给对手反应机会，第二、三发通过修正瞄准追击，优先惩罚连续暴露。
    // 只有固定位置持续扫射的速射枪才追加修正，三发步枪点射和侧移不吃这段惩罚。
    const headOdds=easy?.015:difficult?(lock<.4?.032:.12+.18*lock+(rapid?.09:0)):.05+.135*lock+(rapid?.06:0);
    const head=rand(s)<headOdds*mobile*(rapid?1.31:exposed?1.23:1)*(d>11?.52:1);
    const direct=bio?(difficult?22:15):a.weapon==='pistol'?(easy?12:difficult?24:18):(easy?16:difficult?34:30);
    const power=direct*(head?(bio?1.65:difficult?3.45:3.2):1)*(bio?s.buff:1);
    strike(s,a,t,Math.round(power),false,head?'head':'body');
  }
  // 射手被连续扫射时，优先选能遮住身体、可完整走回的短路径。出掩体后必须重新看见敌人。
  function duck(s,a,t,d,ai,dt,goal,rush,fromSite) {
    if(ai.push<0||s.timer<12||s.operator===a.id||(rush&&fromSite<2.5)){
      a.peek=null;
      return false;
    }
    const now=s.aiTime;
    // 射线已经扫向自己时，不等打完三连再动。身体侧移有方向和惯性，不能横穿障碍。
    if(t&&t.shot>0&&d>2.2&&d<15&&(!rush||a.lane)&&!a.waypoint&&!a.peek&&
        !(now<a.diveUntil)&&Math.abs(wrap(angle(t,a)-t.a))<.22){
      a.diveUntil=now+(ai.push>0?.94:1.36);
      a.dive={id:t.id};
      a.diveAt=now+(ai.push>0?.02:.05);
      a.diveEnd=a.diveAt+(ai.push>0?.52:.42);
      a.diveDir=-(a.diveDir||a.lane||1);
    }
    if(a.dive&&now>=a.diveAt&&now<a.diveEnd&&t&&a.dive.id===t.id&&d>1.6){
      const stride=(ai.push>0?3.05:2.56)*dt*ai.speed;
      const dx=(a.y-t.y)/d,dy=(t.x-a.x)/d;
      for(const sign of [a.diveDir,-a.diveDir]){
        const x=a.x+dx*stride*sign,y=a.y+dy*stride*sign;
        if(fits(s.map,x,y,a.radius)&&dist({x,y},goal)<=Math.max(3.2,fromSite+.3)){
          move(s.map,a,x-a.x,y-a.y);
          a.diveDir=sign;
          return true;
        }
      }
      a.dive=null;
    }
    if(!a.peek && t && d>2.5 && d<15 && !a.waypoint && t.loud>.55 && !(now<a.trySide) &&
        !(a.burst>0) && (ai.push>0||a.lane||a.flash>.05)){
      a.trySide=now+1.4+(a.slot%3)*.19;
      const side=a.lane||(a.slot%2?1:-1);
      // 抢点途中，只有两翼枪手能绕开火线，中路继续推进。
      if(rush&&!a.lane)return false;
      a.peek=findCover(s,a,t,side,goal,Math.max(3.3,fromSite+.6));
      if(!a.peek){
        // 空旷处找不到掩体时，向另一侧拉开交叉火力。
        a.sideAt=now;
        a.sideDir=side;
        a.sideUntil=now+(ai.push>0?.53:.4);
        a.slide=null;
      }
    }
    if(useCover(s,a,2.56*ai.speed,dt))return true;
    return !!(t&&t.loud>.5&&(!rush||a.lane)&&sidestep(s,a,t,d,2.42*ai.speed,dt,goal,Math.max(3.2,fromSite+.6)));
  }
  // 变异体对可见且持续开火的目标交替斜切，保留受击减速。听声追击仍按格心寻路。
  function weave(s,a,t,d,ai,pace){
    // 出口贴身时沿实见目标收尾。继续对齐格心会让斜角扑击在相邻格之间反复切换。
    if(d<1.35&&pace&&s.alive[1]>=3){
      const x=(t.x-a.x)*pace/d,y=(t.y-a.y)*pace/d;
      if(fits(s.map,a.x+x,a.y+y,a.radius)){
        a.waypoint=null;
        move(s.map,a,x,y);
        a.a=angle(a,t);
        return true;
      }
    }
    if(!a.waypoint&&d<=8&&spreadStep(s,a,t,pace))return true;
    if(ai.push<0||a.waypoint||d<1.6||d>8||t.reload>0||!pace)return false;
    // 同伴已从正面扑向同一人时，后排沿侧面封住退路；单人遇到扫射才蛇行。
    const split=a.lane && d>2.3 && s.actors.some(b=>b!==a&&!b.dead&&b.team===a.team&&
      b.target===a.target && !b.heard && dist(b,t)<d-.3 && dist(a,b)<4.8 && visible(s.map,a,b));
    if(!split && t.loud<.4)return false;
    const side=(a.lane||1)*(Math.floor(s.aiTime*1.62+a.slot*.54)%2?1:-1);
    const bias=split?a.lane*.47:side*(ai.push>0?.66:.39);
    const heading=angle(a,t)+bias, dx=Math.cos(heading),dy=Math.sin(heading);
    if(!fits(s.map,a.x+dx*.28,a.y+dy*.28,a.radius))return false;
    move(s.map,a,dx*pace,dy*pace);
    a.a=angle(a,t);
    return true;
  }
  function tactic(s, a, dt) {
    if (!s.bomb && a.team === s.attack && a.site !== s.route && FIGHT_SECONDS - s.timer > 12) a.site = s.route;
    const ai = skill(s, a), target = track(s, a, dt, ai), d = target ? dist(a, target) : Infinity;
    redirect(s,a,target);
    const goal = s.bomb || s.map.sites[a.site];
    if (s.operator === a.id) { a.burst = a.sideUntil = 0; a.waypoint = a.peek = a.lockId = null; return; }
    const rush = s.bomb ? s.attack !== a.team : s.attack === a.team;
    // 安拆交互半径 1.65 格，即使只剩一名后排成员也要走进交互圈。
    const hold = rush ? Math.min(1.5, .73 + a.id % 4 * .31) : 1.3 + a.id % 3 * .7;
    const fromSite = dist(a, goal);
    // 困难局队友照常搜索与跑位，接敌后同样会架枪、躲避和修正准星。
    // 双方使用相同枪法基础，敌方依靠更快的巡逻与索敌抢占先机。
    const trained=a.team===s.player.team&&(s.difficulty==='hard'||s.difficulty==='impossible');
    const combat=trained?difficultyScales[s.size===20?'bomb20':'bomb'].hard:ai;
    const shifting = escort(s,a,goal,ai,dt,rush,fromSite) ||
      duck(s,a,target,d,combat,dt,goal,rush,fromSite) || scout(s, a, target, d, ai, dt) ||
      (!rush && target && fromSite <= hold + Math.max(0, ai.push) &&
        sidestep(s, a, target, d, 1.68 * ai.speed, dt, goal, hold + Math.max(0, ai.push)));
    // 只允许已到位的守点者沿视线小幅前压，安拆者和赶往目标的队员不绕路。
    if (!shifting && ai.push > 0 && !rush && target && d < 9 && fromSite <= hold + ai.push &&
        visible(s.map, a, goal) && visible(s.map, a, target)) {
      const advance = Math.min(2.1 * ai.speed * dt, hold + ai.push - fromSite, d - 4);
      if (advance > 0) move(s.map, a, (target.x - a.x) / d * advance, (target.y - a.y) / d * advance);
    } else if (!shifting && (fromSite > hold + (!target && !rush && a.sweep ? 1.25 : 0) || !visible(s.map, a, goal))) {
      const key = s.bomb || s.timer < 15 ? null : goal.name;
      if (!target) a.searching = true;
      advance(s, a, goal, dt * (rush ? 1.94 : 2.1) * ai.speed, key);
    } else if (!shifting && !target && !rush) {
      a.waypoint = null;
      guard(s, a, goal, hold, ai, dt);
    }
    const inRange = !!target && d <= 18 + 3 * ai.push;
    const seen=inRange&&visible(s.map,a,target);
    const ready=acquire(s,a,target,d,combat,seen);
    if(seen)a.a=angle(a,target);
    if(a.cd<=0&&ready)exchange(s,a,target,d,combat,false);
  }
  // 每隔约三分之一秒预看退路，兼顾视野内的其他感染者、死角和队友枪线。
  function retreat(s, a, stride) {
    if (a.escapeUntil<=s.aiTime || a.fleeFrom!==a.target ||
        !fits(s.map,a.x+a.escapeX*stride,a.y+a.escapeY*stride,a.radius)) {
      const threats=[], allies=[], side=a.lane||(a.id%2?1:-1);
      for (const b of s.units) {
        if (b===a || b.dead || dist(a,b)>8 || !visible(s.map,a,b)) continue;
        (a.team===b.team?allies:threats).push(b);
      }
      let best=-Infinity;
      a.escapeX=a.escapeY=0;
      for (const yaw of [0,.57,-.57,1.05,-1.05,1.57,-1.57,2.15,-2.15]) {
        const heading=a.a+Math.PI+side*yaw, dx=Math.cos(heading), dy=Math.sin(heading);
        let room=0;
        for (let i=1; i<=9; i++) {
          if (!fits(s.map,a.x+dx*i*.18,a.y+dy*i*.18,a.radius)) break;
          room=i*.18;
        }
        if (!room) continue;
        const end={x:a.x+dx*room,y:a.y+dy*room};
        let separation=9, buddy=10;
        for (const b of threats) separation=Math.min(separation,dist(end,b));
        for (const b of allies) buddy=Math.min(buddy,dist(end,b));
        const support=buddy<1?-1:buddy<4?.46:0;
        const score=separation + room*.45 + support - Math.abs(yaw)*.12;
        if (score>best) { best=score; a.escapeX=dx; a.escapeY=dy; }
      }
      a.fleeFrom=a.target;
      a.escapeUntil=s.aiTime+.32;
    }
    move(s.map,a,a.escapeX*stride,a.escapeY*stride);
  }
  // 分散时向最近的友军靠拢，保持交叉射击间距。不靠墙后精确敌坐标结队。
  function rally(s,a,stride) {
    if (s.alive[0]<2 || a.lane===0 || a.trail) return false;
    if (!(a.regroupAt>s.aiTime)) {
      a.regroupAt=s.aiTime+.58;
      let best=Infinity;
      a.escortId=null;
      for (const b of s.units) {
        if (b===a || b.dead || b.team!==a.team) continue;
        const d=dist(a,b);
        if (d<3.2 && visible(s.map,a,b)) return false;
        const score=d+(b.shot>0?-2:0)+(b.kind==='hero'?-3:0);
        if (score<best) { best=score; a.escortId=b.id; }
      }
    }
    if (a.escortId===null) return false;
    const buddy=s.units.find(b=>b.id===a.escortId&&!b.dead&&b.team===a.team);
    if (!buddy || (dist(a,buddy)<2.8 && visible(s.map,a,buddy))) return false;
    a.waypoint=a.routeKey=null;
    walk(s,a,buddy,stride);
    return true;
  }
  function contagion(s, a, dt) {
    const ai = skill(s, a), t = track(s, a, dt, ai);
    const d = t ? dist(a, t) : Infinity;
    if (a.team === 2) {
      // 简单感染者跟丢视野时先搜索片刻。延迟只触发一次，持续遮挡仍会走绕行路线。
      const seen = t && t.heard !== true && visible(s.map, a, t);
      a.searching = !seen;
      if (ai.push < 0 && !seen) {
        if (!a.searchUntil) a.searchUntil = s.aiTime + .4;
        if (s.aiTime + 1e-8 < a.searchUntil) return;
      } else if (a.searchUntil) a.searchUntil = 0;
      const pace = dt * (a.kind === 'mother' ? 2.65 : 2.35) * ai.speed * suppressionScale(a);
      if (!t) {
        patrol(s, a, pace);
      } else if (d > .81 || !seen) {
        if(!seen||!weave(s,a,t,d,ai,pace))advance(s, a, t, pace, t.id);
      } else if (a.cd <= 0 && !(t.jump > .26)) {
        a.a = angle(a, t);
        a.shot = .22;
        a.cd = .88 * ai.interval;
        strike(s, a, t, 80);
      }
      return;
    }
    if (!t) {
      a.watchId = a.lockId = null;
      a.burst = 0;
      a.searching = true;
      const stride=dt*1.5*ai.speed;
      if (a.heard) advance(s,a,a.heard,stride,a.heard.id);
      else if (!rally(s,a,stride)) patrol(s,a,stride);
      return;
    }
    const range = 13 + 2 * ai.push;
    const ready=acquire(s,a,t,d,ai,d<=range);
    a.a = angle(a, t);
    if (d < 5 - ai.push) {
      a.waypoint = null;
      retreat(s, a, dt * 1.68 * ai.speed);
    } else if (d > range || (ai.push > 0 && d > 9)) {
      advance(s, a, t, dt * 1.68 * ai.speed, t.id);
      a.a = angle(a, t);
    } else {
      a.waypoint = null;
      sidestep(s, a, t, d, 1.68 * ai.speed, dt);
    }
    if(!visible(s.map,a,t)){a.burst=0;a.lockId=null;return;}
    if(a.cd>0||!ready)return;
    a.a=angle(a,t);
    exchange(s,a,t,d,ai,true);
  }
  // 先执行寻路和攻击，再决定精灵朝向。只用本次自主位移，不把碰撞分离当成转身。
  function act(s, a, dt, stats) {
    formation(s, a);
    a.searching = false;
    const x = a.x, y = a.y, facing = a.a, firing = a.shot, treating = a.healTarget;
    if (s.mode === 'survival') soldier(s, a, dt, stats);
    else if (s.mode === 'bomb') tactic(s, a, dt);
    else contagion(s, a, dt);
    // 只算自主位移，不把碰撞分离和原地转身当成脚步。
    a.moving = a.x !== x || a.y !== y ? 1 : 0;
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
        const x=a.x-b.x,y=a.y-b.y,wide=a.radius+b.radius+.39;
        if(x*x+y*y>=wide*wide)continue;
        const allied=j&&a.team===b.team&&(s.mode!=='bio'||a.team===2);
        const min=allied?wide-(isChaser(a)&&isChaser(b)?.24:0):wide-.29;
        if(x*x+y*y>=min*min)continue;
        const d = Math.hypot(x, y);
        // 两名队员在窄角落交错时限制排斥速度，仍能沿距离场前进。
        const scale = Math.min(.5, dt * (allied?5.5:3.1)) * Math.min(allied?.19:.14,min-d) / (d || 1);
        const sx = (d ? x : 1) * scale, sy = y * scale;
        if (s.operator!==a.id&&(a.kind!=='bomber'||!a.charge)) move(s.map,a,sx,sy);
        if (j&&s.operator!==b.id&&(b.kind!=='bomber'||!b.charge)) move(s.map,b,-sx,-sy);
      }
    }
  }
  function tick(s, input, dt) {
    s.time += dt;
    if(s.headBurst&&s.time-s.headBurst.time>.30)s.headBurst=null;
    if(s.headMedal&&s.time-s.headMedal.time>.76)s.headMedal=null;
    s.timer = s.timer - dt < 1e-8 ? 0 : s.timer - dt;
    s.noticeTime -= dt;
    while(s.feed&&s.feed.length&&s.radioTime-s.feed[s.feed.length-1].radioAt>=4.5-1e-8)s.feed.pop();
    if (s.pickup && (s.pickup.life -= dt) <= 0) s.pickup = null;
    if (s.noticeTime <= 0) s.notice = '';
    if (s.phase === 'between') {
      if (s.timer <= 0) {
        s.round++;
        if (s.mode === 'bomb') round(s);
        else bio(s);
      }
      return;
    }
    const stats = s.mode === 'survival' ? window.Growth.stats(s) : null;
    if (stats && s.phase === 'fight') {
      Gadgets.stats(s,stats);
      Bounty.tick(s,dt);
      collectXP(s,stats,dt);
      if(s.xp.choices.length)return;
      collect(s, stats, dt);
      if (s.nuked) { recount(s); survival(s); return; }
    }
    if (s.mode==='bio' && s.phase==='fight' && waitingInfected(s)) revive(s);
    const stopped = s.freeze > 0;
    // 敌方观察、报点、换位和瞄准共用战场时钟。时停不消耗这些动作的等待时间。
    if (!stopped) s.aiTime += dt;
    for (const a of s.units) {
      a.flash = Math.max(0, a.flash - dt);
      if (stopped && a !== s.player) continue;
      if (stats && a!==s.player) Rogue.timers(a,dt);
      if (a.team === 2) recoverSuppression(a, dt);
      a.shot = Math.max(0, a.shot - dt);
      if(a.loud>0)a.loud=Math.max(0,a.loud-dt);
      if (a.healFx > 0) {
        a.healFx = a.healFx > dt + 1e-8 ? a.healFx - dt : 0;
        if (!a.healFx) a.healTarget = null;
      }
      // 连射保留不到一帧的余差。停火、换枪、换弹不会累积可抢发的时间。
      if (a === s.player) {
        const held = !!(s.phase === 'fight' && input.fire && !input.reload && !input.slot &&
          !input.switchTo && !a.reload && !a.dead);
        a.triggerDelta = held && a.triggerHeld && a.cd > 0 ? Math.max(0, dt - a.cd) : 0;
        a.triggerHeld = held;
        a.cd = a.cd > dt + 1e-8 ? a.cd - dt : 0;
      } else a.cd = Math.max(0, a.cd - dt);
    }
    s.player.hit = Math.max(0, s.player.hit - dt);
    if (stats) {
      statuses(s, stats, dt);
      if(s.phase==='fight') {
        Rogue.tick(s,dt,supportApi);
        Evolution.tick(s,dt,supportApi);
      }
      // 持续伤害清掉末敌后立即冻结，不让同帧按住的开火再扣弹。
      if (s.phase === 'fight' && !s.actors.some(a => !a.dead)) { recount(s); survival(s); return; }
    }
    control(s, input, dt, stats);
    if (s.phase === 'buy' || s.phase === 'countdown') {
      if (s.mode === 'bio') s.countdown = s.timer;
      if (s.timer === 0) openBattle(s);
      return;
    }
    if (s.phase === 'fight' && !s.countdown) {
      if (stats && s.projectiles.length) updateProjectiles(s, dt);
      if (stats) {
        Treasures.tick(s,dt,supportApi);
        Engineer.tick(s,dt,supportApi);
        Gadgets.tick(s,dt,supportApi);
        afflictions(s, dt);
      }
      if (s.mode === 'bio' && (s.projectiles.length || s.effects.length)) updateHeroEffects(s, dt);
      if (!stopped) for (const a of s.actors) {
        if (stats && s.player.dead) break;
        if (a.dead) continue;
        act(s, a, dt, stats);
      }
      if (!stopped) separate(s, dt);
      else s.freeze = s.freeze > dt + 1e-8 ? s.freeze - dt : 0;
    }
    recount(s);
    if (s.mode === 'survival') survival(s);
    else if (s.mode === 'bomb') detonate(s, input, dt);
    else infection(s, input);
  }
  function step(s, input, dt) {
    if (s.phase === 'end' || frozen(s) || !(dt > 0) || !Number.isFinite(dt)) return;
    const fast = s.player.dead && !s.player.reviveAt && s.phase === 'fight';
    const elapsed = dt * (fast ? 8 : 1), steps = Math.ceil(elapsed * 60);
    const first = input || {};
    const held = steps > 1 ? { forward: first.forward, right: first.right, fire: first.fire,
      aim: first.aim, use: first.use } : first;
    for (let i = 0; i < steps && s.phase !== 'end'; i++) {
      // 阵亡后比赛加速八倍，播报仍按实际观看时间停留。
      if(s.feed)s.radioTime+=dt/steps;
      tick(s, i ? held : first, elapsed / steps);
      if (frozen(s) || (fast && s.phase !== 'fight')) break;
    }
  }
  const Sim = window.Sim = { create: create, step: step, buy: buy, items: items,
    claim, xpValues, closeShop: closeShop, frozen: frozen, canBuy: canBuy,
    target: target, aimAt: aimAt, spread: spread, heightOf: heightOf, eyeHeight: eyeHeight,
    elevation: elevation, zoneDamage: zoneDamage,
    awaken: awaken, suppressionScale: suppressionScale, launchAim: launchAim,
    slots, resupply, capacity, visible, impactPower, rules, gold, roster, lootTable, lootOdds,
    deviceStats(s,id){return Engineer.preview(s,id,supportApi);},
    weapons: weapons, enemies: enemies, onSound: null, onMilestone: null };
}());
