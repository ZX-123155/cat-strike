// 生存局内成长。商品抽样与战斗随机数分开，UI 读取不消耗随机数。
(function () {
  'use strict';
  const cap = 10;
  const defenseSlope = 200;
  // 数值以面板单位表示，百分比标为 4 即 4%，乘区在 stats 统一换算。
  const cards = {
    speed:  { name: '疾步', price: 300, add: 4, text: '移速 +#%' },
    crit:   { name: '暴击', price: 460, add: 4, text: '暴击率 +#%' },
    regen:  { name: '再生', price: 430, add: .6, text: '每秒回血 +#' },
    health: { name: '强健', price: 360, add: 15, text: '生命上限 +#' },
    damage: { name: '强击', price: 600, add: 10, text: '直伤 +#%' },
    blast:  { name: '爆炸', price: 490, add: 6, text: '溅射 +#%' },
    burn:   { name: '燃烧', price: 400, add: 5, text: '+#/秒 · 2秒' },
    slow:   { name: '缓速', price: 320, add: 5, text: '减速 +#% · 2秒' },
    poison: { name: '中毒', price: 370, add: 3, text: '+#/秒 · 4秒' },
    haste:  { name: '速射', price: 480, add: 5, text: '射速 +#%' },
    leech:  { name: '吸血', price: 560, add: .5, text: '吸血 +#%' },
    chain:  { name: '闪电链', price: 590, add: 8, text: '跳电伤害 #%' },
    thorns: { name: '反伤', price: 410, add: 25, text: '反弹 #%' },
    magnet: { name: '磁吸', price: 220, add: .4, text: '拾取 +# 格' },
    capacity: { name: '扩容', price: 390, add: 12, text: '弹匣 +#%' },
    reload: { name: '快装', price: 330, add: 8, text: '装填速度 +#%' },
    engineering: { name: '工程学', price: 460, add: 1, text: '塔效+#% 耐+@%' }
  };
  const ids = Object.keys(cards);
  const supplies = {
    kit:    { name: '急救包', price: 250, icon: 'health', add: 60, desc: '回复60生命' },
    patch:  { name: '绷带', price: 130, icon: 'health', add: 30, desc: '回复30生命' },
    vest:   { name: '防护衣', price: 500, icon: 'armor', add: 50, desc: '护甲补至50' },
    plate:  { name: '护板', price: 210, icon: 'armor', add: 20, desc: '护甲 +20' },
    rounds: { name: '弹匣', price: 60, icon: 'ammo', add: 1, desc: '满匣 · 备弹 +1 匣' },
    supply: { name: '弹药箱', price: 150, icon: 'ammo', add: 4, desc: '满匣 · 备弹 +4 匣' }
  };
  const monsters = {
    grunt: [50, 8], drone: [36, 6], shield: [72, 8], sniper: [56, 23], boss: [650, 16],
    runner: [42, 14], bomber: [62, 52],
    medic: [58, 5], flamer: [54, 5], elite: [125, 12], toxic: [50, 5], frost: [52, 6]
  };

  function enemy(wave, kind) {
    const n = Math.max(0, wave - 1), base = monsters[kind];
    return {
      // 先结算 1.6 的整数生命（首领已有三倍），所有兵种再统一乘三。
      hp: Math.round(base[0] * (1 + .08 * n + .0045 * n * n)) * (kind === 'boss' ? 9 : 3),
      damage: Math.round(base[1] * (1 + .045 * n + .001 * n * n))
    };
  }
  function zeroLevels() {
    const result = {};
    ids.forEach(id => { result[id] = 0; });
    return result;
  }
  const blank = zeroLevels();
  function init(s) {
    s.growth = { levels: zeroLevels(), offers: [], refreshes: 0, wave: 0, seed: s.seed >>> 0, rng: 0 };
  }
  function levels(s) {
    return Object.assign({}, s.growth ? s.growth.levels : blank);
  }
  function amount(id, level) {
    return Math.round(cards[id].add * level * 10) / 10;
  }
  function description(id, level) {
    if (id === 'engineering') return cards[id].text.replace('#', 15 * level).replace('@', 10 * level);
    return cards[id].text.replace('#', amount(id, level));
  }
  function details(s) {
    const lv = levels(s);
    return ids.map(id => ({ id, name: cards[id].name, level: lv[id], desc: description(id, lv[id]) }));
  }
  function stats(s) {
    const lv = s.growth ? s.growth.levels : blank;
    return {
      speed: 1 + amount('speed', lv.speed) / 100, crit: amount('crit', lv.crit) / 100,
      regen: amount('regen', lv.regen), health: s.player.maxHp,
      damage: 1 + amount('damage', lv.damage) / 100, blast: amount('blast', lv.blast) / 100,
      burn: amount('burn', lv.burn), slow: amount('slow', lv.slow) / 100,
      poison: amount('poison', lv.poison), haste: 1 + amount('haste', lv.haste) / 100,
      chain: amount('chain', lv.chain) / 100, thorns: amount('thorns', lv.thorns) / 100,
      magnet: amount('magnet', lv.magnet), engineering: lv.engineering || 0,
      leech: amount('leech', lv.leech) / 100, reload: 1 + amount('reload', lv.reload) / 100
    };
  }

  function shuffle(g, pool) {
    for (let i = pool.length - 1; i > 0; i--) {
      let x = g.rng;
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      g.rng = x >>> 0;
      const j = Math.floor(g.rng / 4294967296 * (i + 1));
      const old = pool[i];
      pool[i] = pool[j];
      pool[j] = old;
    }
    return pool;
  }
  function stock(g) {
    const pool = shuffle(g, ids.filter(id => g.levels[id] < cap));
    // 统一六格中有两格强化，其余天赋与特殊道具由 Market 抽取。
    const picks = pool.slice(0, 2);
    const same = id => g.offers.some(o => o.id === id);
    if (pool.length > 2 && picks.every(same)) picks[0] = pool.find(id => !same(id));
    if (picks.length < 2) picks.push(...shuffle(g, Object.keys(supplies)).slice(0, 2 - picks.length));
    g.offers = picks.map(id => ({ id, sold: false }));
  }
  function roll(s) {
    const g = s.growth;
    if (!g || g.wave === s.wave) return;
    g.wave = s.wave;
    g.refreshes = 0;
    // 分散相邻的局种子，避免首轮洗牌只覆盖少数高位。
    g.rng = (Math.imul(g.seed, 0x85ebca6b) ^ Math.imul(s.wave, 0x9e3779b1)) >>> 0 || 0x6d2b79f5;
    g.offers = [];
    stock(g);
  }
  function refreshCost(s) {
    return 100 * (1 + (s.growth ? s.growth.refreshes : 0));
  }
  function open(s) {
    return s.mode === 'survival' && s.phase === 'buy' && !s.player.dead &&
      s.growth && s.growth.wave === s.wave;
  }
  function useSupply(p, supply, apply) {
    if (supply.icon === 'ammo') {
      const usable = p.owned.some(id => id !== 'rocket' && window.Sim.weapons[id].mag > 0);
      if (usable && apply) window.Sim.resupply(p, supply.add, true);
      return usable;
    }
    const health = supply.icon === 'health';
    const key = health ? 'hp' : 'armor', max = health ? p.maxHp : 50;
    if (p[key] >= max) return false;
    if (apply) p[key] = Math.min(p[key] + supply.add, max);
    return true;
  }
  function items(s) {
    if (!s.growth) return [];
    const g = s.growth, p = s.player;
    return g.offers.map(({id, sold}) => {
      const card = cards[id], supply = supplies[id];
      const level = card ? g.levels[id] : 0;
      // 首级易得，反复叠加生存能力则要放弃更多火力预算。
      const slope = id === 'health' || id === 'regen' || id === 'leech' ? defenseSlope : 110;
      const price = card ? card.price + slope * level + 35 * Math.min(18, g.wave - 1) : supply.price;
      const disabled = !open(s) || sold || p.money < price || level >= cap ||
        (!card && !useSupply(p, supply, false));
      return { id, level, price, disabled, sold, name: (card || supply).name,
        icon: card ? id : supply.icon, desc: card ? description(id, 1) : supply.desc };
    });
  }
  function buy(s, id) {
    if (!open(s)) return '当前无法购买';
    const p = s.player, g = s.growth;
    if (id === 'refresh') {
      const cost = refreshCost(s);
      if (p.money < cost) return '金币不足';
      p.money -= cost;
      g.refreshes++;
      stock(g);
      return '商品已刷新';
    }
    const offer = items(s).find(item => item.id === id);
    if (!offer || offer.disabled) return '当前无法购买';
    p.money -= offer.price;
    g.offers.find(item => item.id === id).sold = true;
    if (supplies[id]) {
      useSupply(p, supplies[id], true);
      return '已使用' + offer.name;
    }
    g.levels[id]++;
    if (id === 'capacity') {
      // 扩容只补新增的格子，已消耗的部分仍需装弹。
      const before=p.magBoost||0;
      p.magBoost=cards.capacity.add*g.levels.capacity;
      for(const key of p.owned) {
        const size=window.Sim.capacity(p,key);
        p.stock[key].ammo+=size-window.Sim.capacity(p,key,before);
      }
    }
    if (id === 'health') {
      p.maxHp += cards.health.add;
      p.hp += cards.health.add;
    }
    return offer.name + ' Lv.' + g.levels[id];
  }
  window.Growth = { init, roll, items, refreshCost, buy, stats, levels, details, enemy };
})();
