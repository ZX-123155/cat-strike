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
    damage: { name: '强击', price: 600, add: 10, text: '直接伤害 +#%' },
    blast:  { name: '爆炸', price: 490, add: 6, text: '命中溅射 +#%' },
    burn:   { name: '燃烧', price: 400, add: 5, text: '命中灼烧2秒，+#伤/秒' },
    slow:   { name: '缓速', price: 320, add: 5, text: '命中减速 +#% · 2秒' },
    poison: { name: '中毒', price: 370, add: 3, text: '命中施毒4秒，+#伤/秒' },
    haste:  { name: '速射', price: 480, add: 5, text: '射速 +#%' },
    leech:  { name: '吸血', price: 560, add: .5, text: '吸血 +#%' },
    chain:  { name: '闪电链', price: 590, add: 8, text: '命中连锁，首跳 +#%' },
    thorns: { name: '反伤', price: 410, add: 25, text: '受击反伤 +#%' },
    magnet: { name: '磁吸', price: 220, add: .4, text: '拾取半径 +# 格' },
    capacity: { name: '扩容', price: 390, add: 12, text: '弹匣 +#%' },
    reload: { name: '快装', price: 330, add: 8, text: '装填速度 +#%' },
    engineering: { name: '工程学', price: 460, add: 1, text: '塔威力+#% 耐久+@%' }
  };
  const ids = Object.keys(cards);
  const supplies = {
    kit:    { name: '急救包', price: 250, icon: 'health', add: 60, desc: '回复60生命' },
    patch:  { name: '绷带', price: 130, icon: 'health', add: 30, desc: '回复30生命' },
    vest:   { name: '防护衣', price: 500, icon: 'armor', add: 50, desc: '护甲补至50' },
    plate:  { name: '护板', price: 210, icon: 'armor', add: 20, desc: '护甲 +20' },
    rounds: { name: '弹匣', price: 60, icon: 'ammo', add: 1, desc: '常规枪满匣，备弹+1匣' },
    ammoPouch: { name: '双匣包', price: 90, icon: 'ammo', add: 2, desc: '常规枪满匣，备弹+2匣' },
    supply: { name: '弹药箱', price: 150, icon: 'ammo', add: 4, desc: '常规枪满匣，备弹+4匣' },
    ammoCrate: { name: '重装弹箱', price: 210, icon: 'ammo', add: 6, desc: '常规枪满匣，备弹+6匣' }
  };
  const monsters = {
    grunt: [50, 8], drone: [36, 6], shield: [72, 8], sniper: [56, 23], boss: [650, 16],
    runner: [42, 14], bomber: [62, 52],
    medic: [58, 5], flamer: [54, 5], elite: [125, 12], toxic: [50, 5], frost: [52, 6]
  };

  // 以第一波为固定基数，以整数百分比计算。第 21、41 波换斜率，不对已舍入的值再加成。
  function wavePercent(wave) {
    const n = Math.max(0, Math.floor(wave) - 1);
    return 100 + 10 * Math.min(n,19) + 20 * Math.min(20,Math.max(0,n-19)) + 30 * Math.max(0,n-39);
  }
  function enemy(wave, kind) {
    const rate=wavePercent(wave),base=monsters[kind];
    return {
      hp: Math.round(base[0] * (kind === 'boss' ? 9 : 3) * rate / 100),
      damage: Math.round(base[1] * rate / 100)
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
  const rules = {
    speed: n => '移动速度提高' + n + '%，持枪、持刀和开镜都有效。',
    crit: n => '直接命中有' + n + '%概率造成双倍伤害，爆头也能暴击。',
    regen: n => '每秒恢复' + n + '点生命，受击不会中断，可与脱战回血叠加。',
    health: n => '生命上限累计提高' + n + '点，每次升级立即再加15点生命。',
    damage: n => '武器直接伤害提高' + n + '%，可与暴击、爆头和射击天赋叠加。',
    blast: n => '直接命中时，目标2.6格内其他可见敌人各受本次伤害的' + n + '%。',
    burn: n => '直接命中后点燃敌人2秒，每秒造成' + n + '点伤害。再次命中刷新时长，可与中毒并存。',
    slow: n => '直接命中后，敌人移动速度降低' + n + '%，持续2秒。再次命中刷新时长。',
    poison: n => '直接命中后使敌人中毒4秒，每秒造成' + n + '点伤害。再次命中刷新时长，可与燃烧并存。',
    haste: n => '攻击速度提高' + n + '%，每次攻击间隔缩短，换弹速度不变。',
    leech: n => '直接命中时，按敌人实际损失生命的' + n + '%回血，不计过量伤害。',
    chain: n => '直接命中后，闪电跳向4.5格内最近的新敌人。首跳造成本次伤害的' + n + '%，此后每跳衰减25%，基础最多3跳。',
    thorns: n => '受到直接攻击时，按护甲抵消后伤害的' + n + '%反击仍存活的攻击者。',
    magnet: n => '自动拾取半径增加' + n + '格。掉落物与玩家之间有墙时无法拾取。',
    capacity: n => '常规枪弹匣容量比原来多' + n + '%，向上取整。升级只补新增弹位，火箭筒不扩容。',
    reload: n => '换弹速度提高' + n + '%，仍从本枪备弹装入弹匣。',
    engineering: n => '地面炮塔伤害和治疗量提高' + 15*n + '%，耐久上限提高' + 10*n + '%。不影响浮游炮。'
  };
  function explain(id, level) {
    if (!ids.includes(id)) {
      const item = Object.prototype.hasOwnProperty.call(supplies,id) && supplies[id];
      return item ? '立即' + item.desc + (item.icon === 'ammo' ? '，不含火箭筒。' : '，不超过上限。') : '';
    }
    const lv = Math.max(1,Math.min(cap,Math.floor(level) || 1));
    return rules[id](amount(id,lv)) + '常驻，无冷却。';
  }
  function preview(s,id) {
    if (!s.growth || s.mode !== 'survival' || !ids.includes(id)) return null;
    const level = s.growth.levels[id], detail = explain(id,level + 1);
    return { id, level, name:cards[id].name, desc:description(id,1), detail, explain:detail, icon:id, cap };
  }
  function details(s) {
    const lv = levels(s);
    return ids.map(id => ({ id, name: cards[id].name, level: lv[id], desc: description(id, lv[id]),
      explain:explain(id,lv[id]) }));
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
  function stock(s) {
    const g = s.growth, held = [];
    // 换波和手动刷新共用锁定清单。保留原价与商品，不重掷已锁的格子。
    for (const o of s.market && s.market.offers || []) {
      if (!o.locked || o.sold || o.kind !== 'growth' || held.some(h => h.id === o.id)) continue;
      if (!(ids.includes(o.id) && g.levels[o.id] < cap) && !Object.prototype.hasOwnProperty.call(supplies,o.id)) continue;
      held.push({id:o.id, sold:false, price:o.price});
    }
    const previous = new Set(g.offers.map(o => o.id));
    const fresh = id => !previous.has(id) && !held.some(h => h.id === id);
    // 洗牌后再排除上批编号，同一波的随机序列不受前一波剩余货物数量影响。
    const pool = shuffle(g, ids.filter(id => g.levels[id] < cap)).filter(fresh);
    const pins = s.market ? s.market.offers.filter(o => o.locked && !o.sold).length : 0;
    const slots = Math.min(6 - pins, Math.max(0, 2 - held.length)), picks = pool.slice(0, slots);
    if (picks.length < slots) picks.push(...shuffle(g, Object.keys(supplies).filter(fresh)).slice(0, slots - picks.length));
    g.offers = held.concat(picks.map(id => ({ id, sold: false })));
  }
  // 超长局里普通商品也可能售罄。补位只取相邻两批都未占用的消耗品。
  function backfill(s, count) {
    const g = s.growth, taken = new Set(s.market.offers.concat(g.offers).map(o => o.id));
    const next = shuffle(g, Object.keys(supplies).filter(id => !taken.has(id))).slice(0, count);
    const start = g.offers.length;
    for (const id of next) g.offers.push({id, sold:false});
    return items(s).slice(start);
  }
  function roll(s) {
    const g = s.growth;
    if (!g || g.wave === s.wave) return;
    g.wave = s.wave;
    g.refreshes = 0;
    // 分散相邻的局种子，避免首轮洗牌只覆盖少数高位。
    g.rng = (Math.imul(g.seed, 0x85ebca6b) ^ Math.imul(s.wave, 0x9e3779b1)) >>> 0 || 0x6d2b79f5;
    stock(s);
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
    return g.offers.map(({id, sold, price:heldPrice}) => {
      const card = cards[id], supply = supplies[id];
      const level = card ? g.levels[id] : 0;
      // 首级易得，反复叠加生存能力则要放弃更多火力预算。
      const slope = id === 'health' || id === 'regen' || id === 'leech' ? defenseSlope : 110;
      const price = heldPrice || (card ? card.price + slope * level + 35 * Math.min(18, g.wave - 1) : supply.price);
      const disabled = !open(s) || sold || p.money < price || level >= cap ||
        (!card && !useSupply(p, supply, false));
      const detail = explain(id,level + 1);
      return { id, level, price, disabled, sold, name: (card || supply).name, detail, explain:detail,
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
      stock(s);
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
    increase(s,id);
    return offer.name + ' Lv.' + g.levels[id];
  }
  function increase(s,id) {
    const g = s.growth, p = s.player;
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
    if (id === 'engineering' && s.eng && s.eng.active) window.Engineer.reinforce(s);
  }
  function grant(s,id) {
    if (s.mode !== 'survival' || s.phase !== 'fight' || s.countdown || !s.growth ||
      s.player.dead || !(s.player.hp > 0) || !ids.includes(id) || !(s.growth.levels[id] < cap)) return false;
    increase(s,id);
    return true;
  }
  window.Growth = { init, roll, items, backfill, refreshCost, buy, grant, preview, explain, stats, levels, details, enemy, wavePercent };
})();
