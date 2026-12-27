// 首领悬赏只在阵亡时锁定判定，玩家活到清场才发奖。抽单、抽遗物各用独立序列。
(function () {
  'use strict';
  const period = 5, cap = 3, seconds = 20, budget = 25, reach = 4;
  const contracts = {
    base:  { name: '首领通缉', desc: '我方击败首领', gold: 350 },
    rush:  { name: '闪电追缉', desc: seconds + ' 秒内击败首领', gold: 750 },
    guard: { name: '铁壁守卫', desc: '累计失血 ≤ ' + budget, gold: 950 },
    duel:  { name: '贴身决斗', desc: '距首领 ≤ ' + reach + ' 格时击败', gold: 850 },
    last:  { name: '压轴对决', desc: '最后击败首领', gold: 900 }
  };
  const relics = {
    shell: { name: '猫爪护板', desc: '每波开始补12甲' },
    soup:  { name: '鲜鱼浓汤', desc: '每波开始回18血' },
    core:  { name: '猫眼瞄具', desc: '触发天赋的枪伤+15%' },
    arc:   { name: '鱼骨线圈', desc: '闪电链多跳 1 次' },
    gear:  { name: '发条齿轮', desc: '工程伤害与治疗 +12%' },
    luck:  { name: '招财铃铛', desc: '箱、时停、炸弹掉率+20%' }
  };
  const challenges = Object.keys(contracts).filter(id => id !== 'base');
  const ids = Object.keys(relics);
  function init(s) {
    if (s.mode !== 'survival') return;
    s.bounty = { seed: s.seed >>> 0, started: 0, opened: 0, active: null, result: null,
      contracts: [], selected: '', levels: {}, free: 0, offers: [], draws: 0 };
  }
  function level(s, id) {
    return s.mode === 'survival' && s.bounty && ids.includes(id) ? s.bounty.levels[id] || 0 : 0;
  }
  function live(s, phase) {
    return s.mode === 'survival' && s.bounty && s.phase === phase && !s.player.dead && s.player.hp > 0;
  }
  function sample(pool, count, seed, index) {
    let x = (Math.imul(seed, 0x85ebca6b) ^ Math.imul(index, 0x9e3779b1)) || 0x6d2b79f5;
    const picked = [];
    while (pool.length && picked.length < count) {
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      picked.push(pool.splice(Math.floor((x >>> 0) * pool.length / 4294967296), 1)[0]);
    }
    return picked;
  }
  function draw(b) {
    const pool = ids.filter(id => !(b.levels[id] >= cap));
    b.offers = b.free ? sample(pool, 3, b.seed ^ 0x3d4f517b, ++b.draws) : [];
  }
  function pay(s, outcome) {
    const b = s.bounty;
    if (!outcome.tier) return;
    outcome.gold = window.Sim.gold(s.difficulty, contracts[outcome.tier].gold);
    s.player.money += outcome.gold;
    s.clearGold += outcome.gold;
    const room = ids.reduce((total, id) => total + cap - level(s, id), 0);
    if (b.free >= room) return;
    outcome.free = 1;
    b.free++;
    if (!b.offers.length) draw(b);
  }
  function open(s) {
    const b = s.bounty;
    if (!live(s, 'buy') || b.opened >= s.wave || b.started > s.wave || s.actors.some(a => !a.dead)) return;
    b.opened = s.wave;
    b.result = b.active && b.active.wave === s.wave ? b.active.outcome : null;
    if (b.result) pay(s, b.result);
    b.active = null;
    b.contracts = (s.wave + 1) % period ? [] :
      ['base'].concat(sample(challenges.slice(), 2, b.seed ^ 0xa6036e1d, s.wave + 1));
    b.selected = b.contracts.length ? 'base' : '';
  }
  function select(s, id) {
    const b = s.bounty;
    if (!live(s, 'buy') || b.opened !== s.wave) return '';
    if (b.contracts.includes(id) && id !== b.selected) {
      b.selected = id;
      return '已接单 · ' + contracts[id].name;
    }
    if (!b.free || !b.offers.includes(id) || level(s, id) >= cap) return '';
    b.levels[id] = level(s, id) + 1;
    b.free--;
    draw(b);
    return relics[id].name + ' Lv.' + b.levels[id];
  }

  function begin(s) {
    const b = s.bounty, p = s.player;
    if (!live(s, 'fight') || b.started >= s.wave || b.opened >= s.wave) return;
    b.started = s.wave;
    const shell = level(s, 'shell'), soup = level(s, 'soup');
    if (shell && p.armor < 50) p.armor = Math.min(50, p.armor + 12 * shell);
    if (soup && p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + 18 * soup);
      if (p.hp === p.maxHp) p.healed = 0;
    }
    const id = b.opened === s.wave - 1 && b.selected || 'base';
    b.result = b.active = null;
    b.contracts = [];
    b.selected = '';
    if (s.wave % period) return;
    const boss = s.actors.find(a => a.kind === 'boss' && !a.dead);
    if (boss) b.active = { wave: s.wave, id, boss: boss.id, elapsed: 0, loss: 0, outcome: null };
  }
  function current(s) {
    const a = live(s, 'fight') && s.bounty.active;
    return a && a.wave === s.wave ? a : null;
  }
  function tick(s, dt) {
    const a = current(s);
    if (a && !a.outcome && !(s.arrivals&&s.arrivals.some(b=>b.id===a.boss)) && dt > 0 && Number.isFinite(dt)) a.elapsed += dt;
  }
  function hurt(s, amount) {
    const a = current(s);
    if (a && !a.outcome && amount > 0 && Number.isFinite(amount)) a.loss += amount;
  }
  const distance = (s, boss) => Math.hypot(s.player.x - boss.x, s.player.y - boss.y);
  function met(s, a, boss) {
    if (a.id === 'rush') return a.elapsed <= seconds + 1e-8;
    if (a.id === 'guard') return a.loss <= budget;
    if (a.id === 'duel') return distance(s, boss) <= reach;
    if (a.id === 'last') return !(s.arrivals&&s.arrivals.length)&&!s.actors.some(enemy => !enemy.dead);
    return a.id === 'base';
  }
  function down(s, enemy, credited) {
    const a = current(s);
    if (!a || a.outcome || !enemy.dead || enemy.kind !== 'boss' || enemy.id !== a.boss ||
        !s.actors.includes(enemy)) return;
    // 首领倒下后不读清图标记或剩余敌人数，防止后续伤害追溯改变判定。
    const tier = !credited ? '' : s.clearing ? 'base' : met(s, a, enemy) ? a.id : '';
    const reason = !credited ? 'friendly' : s.clearing ? 'nuke' : tier ? 'success' : 'failed';
    a.outcome = { wave: s.wave, id: a.id, tier, reason, gold: 0, free: 0 };
  }

  function summary(r) {
    if (!r) return '';
    if (r.reason === 'friendly') return '敌军误杀首领 · 无悬赏';
    if (!r.tier) return contracts[r.id].name + '未达成 · 无悬赏';
    const name = r.reason === 'nuke' ? '清图按常规' : contracts[r.tier].name;
    return name + ' +' + r.gold + ' 金币' + (r.free ? ' · 遗物 +1' : '');
  }
  function view(s) {
    const b = s.mode === 'survival' && s.bounty;
    if (!b) return { nextWave: 0, contracts: [], selected: '', free: 0, offers: [],
      relics: [], result: null, summary: '' };
    const card = id => {
      const n=Math.max(1,level(s,id));
      const detail={
        shell:'每波开始恢复'+12*n+'点护甲，上限50。每波1次。',
        soup:'每波开始恢复'+18*n+'点生命，不超过生命上限。每波1次。',
        core:'这一枪命中并触发任一天赋时，本枪伤害再乘以'+(1+n*.15).toFixed(2)+'。无额外冷却。',
        arc:'学会闪电链后，每次触发额外跳跃'+n+'次，最多跳'+(3+n)+'次。无额外冷却。',
        gear:'工程装置的伤害和治疗量提高'+12*n+'%。常驻，无冷却。',
        luck:'武器箱、时停、清图炸弹的掉率分别比基础提高'+20*n+'%，不影响弹药包和经验球。常驻，无冷却。'
      };
      return Object.assign({ id, level: level(s,id), cap, detail:detail[id] },relics[id]);
    };
    const jobs = b.contracts.map(id => {
      const item = contracts[id];
      return { id, name: item.name, desc: item.desc, selected: b.selected === id,
        gold: window.Sim.gold(s.difficulty, item.gold) };
    });
    return { nextWave: s.wave + period - s.wave % period, contracts: jobs, selected: b.selected,
      free: b.free, offers: b.offers.map(card), relics: ids.map(card),
      result: b.result && Object.assign({}, b.result), summary: summary(b.result) };
  }
  function hud(s) {
    const a = current(s);
    if (!a) return '';
    const title = contracts[a.id].name + ' · ';
    if (a.outcome) {
      if (a.outcome.reason === 'friendly') return '敌军误杀 · 无悬赏';
      if (a.outcome.reason === 'nuke') return '清图 · 常规悬赏';
      return title + (a.outcome.tier ? '清场领赏' : '未达成');
    }
    const boss = s.actors.find(enemy => enemy.id === a.boss);
    if (!boss || boss.dead) return '';
    if (a.id === 'rush') return title + (met(s, a, boss) ? Math.ceil(Math.max(0, seconds - a.elapsed - 1e-8)) + ' 秒' : '超时');
    if (a.id === 'guard') return title + (met(s, a, boss) ? '失血 ' + a.loss + '/' + budget : '失血超限');
    if (a.id === 'duel') return title + Math.ceil(distance(s, boss) * 10) / 10 + '/' + reach + ' 格';
    if (a.id === 'last') return title + '杂兵 ' + (s.actors.filter(e => !e.dead && e !== boss).length+(s.arrivals||[]).length);
    return title + '首领 ' + Math.ceil(boss.hp) + ' 血';
  }
  window.Bounty = { init, open, begin, tick, hurt, down, select, view, hud, level };
}());
