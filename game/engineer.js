// 生存工程。蓝图和等级留到本局结束，战地实体只在当前波存在。
(function () {
  'use strict';
  const kits = {
    medicKit: { kind: 'medic', name: '医疗扳手', price: 480, desc: '造医疗塔，每2秒为你回血',
      names: ['急救塔', '医疗塔', '回春塔'], power: [3, 10, 34], range: [5.5, 6, 6.5], interval: 2 },
    flameKit: { kind: 'flame', name: '火焰扳手', price: 520, desc: '造火焰塔，每0.4秒扇形喷火',
      names: ['火苗塔', '火焰塔', '火神塔'], power: [8, 27, 92], range: [3.75, 4.25, 4.75], interval: .4 },
    gunKit: { kind: 'gun', name: '机枪扳手', price: 560, desc: '造机枪塔，每0.32秒射击',
      names: ['轻机枪塔', '重机枪塔', '风暴塔'], power: [6, 20, 68], range: [9, 10, 11], interval: .32 },
    gasKit: { kind: 'gas', name: '毒气扳手', price: 500, desc: '造毒气塔，群伤并减速1.2秒',
      names: ['毒雾塔', '毒气塔', '瘴云塔'], power: [6, 20, 68], range: [6.5, 7, 7.5], interval: .9 }
  };
  const tools = {
    orbiter: { name: '浮游炮', price: 680, desc: '随身炮自动攻击8格内敌人' },
    mine: { name: '感应地雷', price: 450, desc: '每6秒布雷，近敌引爆' },
    pulse: { name: '脉冲环', price: 520, desc: '充能8秒，群体伤害并打断' },
    battery: { name: '护盾电池', price: 480, desc: '每8秒恢复护甲，上限50点' },
    aegis: { name: '折光盾', price: 660, desc: '自动挡下一次直接攻击' },
    serum: { name: '净化针', price: 470, desc: '自动解除异常，回血' },
    repair: { name: '维修蜂', price: 420, desc: '每2秒修复1座受损炮塔' },
    harpoon: { name: '穿云弩', price: 640, desc: '每3秒射箭，直线贯穿敌群' }
  };
  const ids = Object.keys(kits).concat(Object.keys(tools));
  const towerHp = [36, 124, 430], towerRadius = [.31, .34, .37];
  const buildTime = 5, mineTime = 6, mineRadius = 2.3, pulseRadius = 4.5;
  const serumTime = 8, repairTime = 2, repairRange = 8, boltTime = 3, boltRange = 11;
  const eps = 1e-8;

  function init(s) {
    if (s.mode !== 'survival') return;
    const levels = {}, blueprints = {};
    for (const id of ids) {
      levels[id] = 0;
      if (kits[id]) blueprints[kits[id].kind] = [0, 0, 0];
    }
    s.eng = { levels, blueprints, order: [], lead: '', active: false, towers: [], queue: [], buildCd: 0,
      mines: [], mineCd: 0, orbiter: null, pulseCd: 0, batteryCd: 0,
      aegisCd: 0, serumCd: 0, repairCd: 0, harpoonCd: 0 };
  }
  function items(s) {
    if (s.mode !== 'survival' || !s.eng) return [];
    const p = s.player, eng = s.eng;
    return ids.map(id => {
      const kit = kits[id], item = kit || tools[id], level = eng.levels[id];
      const counts = kit ? eng.blueprints[kit.kind].slice() : null;
      const cap = kit ? null : 10, price = item.price + (kit ? 0 : 120 * level);
      const summary = !level ? '未持有' : !kit ? 'Lv.' + level :
        counts.map((n, i) => n && kit.names[i] + '×' + n).filter(Boolean).reverse().join(' · ');
      const disabled = s.phase !== 'buy' || p.dead || !(p.money >= price) || (cap !== null && level >= cap);
      const detail = explain(id,level+1,s);
      return { id, name: item.name, desc: item.desc, detail, explain:detail, icon: id, price, level, cap, disabled,
        kind: item.kind || id, counts, summary };
    });
  }
  function lead(s,id) {
    if(!s.eng||s.phase!=='buy'||s.mode!=='survival'||s.player.dead||
       !Object.prototype.hasOwnProperty.call(kits,id)||!s.eng.levels[id])return '';
    const kind=kits[id].kind;
    s.eng.lead=s.eng.lead===kind?'':kind;
    return s.eng.lead ? kits[id].name+' · 每波优先部署' : '恢复高阶优先部署';
  }
  function buy(s, id) {
    const item = items(s).find(row => row.id === id);
    if (!item || item.disabled) return '当前无法购买';
    const eng = s.eng;
    s.player.money -= item.price;
    const level = ++eng.levels[id];
    if (!kits[id]) return item.name + ' Lv.' + level;
    if (level === 1) eng.order.push(item.kind);
    const counts = eng.blueprints[item.kind];
    let i = 0;
    counts[i]++;
    while (i < 2 && counts[i] === 3) {
      counts[i++] = 0;
      counts[i]++;
    }
    return (i ? '已合成' : '已获得') + kits[id].names[i] + '蓝图';
  }

  const fighting = s => s.mode === 'survival' && s.eng && s.phase === 'fight' && !s.player.dead;
  const hostile = (s, a) => !a.dead && a.team !== s.player.team;
  const angle = (from, to) => Math.atan2(to.y - from.y, to.x - from.x);
  const within = (s, api, from, to, radius) => api.dist(from, to) <= radius && api.visible(s.map, from, to);
  function effect(s, type, from, to, radius, duration) {
    s.effects.push({ kind: 'eng', type, x: from.x, y: from.y, z: from.kind === 'orbiter' ? .72 : .39,
      tx: to.x, ty: to.y, tz: to.kind === 'drone' ? .69 : .39, a: from === to ? from.a || 0 : angle(from, to),
      radius, life: duration, duration, max: duration });
  }
  function target(s, api, from, range) {
    let chosen = null, best = Infinity, marked = false;
    for (const a of s.actors) {
      if (!hostile(s, a)) continue;
      const bell = a.bell > 0;
      if (marked && !bell) continue;
      const d = api.dist(from, a);
      if (d > range || (marked === bell && d >= best) || !api.visible(s.map, from, a)) continue;
      chosen = a;
      marked = bell;
      best = d;
    }
    return chosen;
  }

  // 检查整个底座及到玩家的视线。沿可见威胁方向试放，逐次向两侧找空位。
  function fits(map, pos, r) {
    const left = Math.floor(pos.x - r), right = Math.floor(pos.x + r);
    const top = map.grid[Math.floor(pos.y - r)], bottom = map.grid[Math.floor(pos.y + r)];
    return top && bottom && top[left] === 0 && top[right] === 0 && bottom[left] === 0 && bottom[right] === 0;
  }
  function free(s, api, pos, radius) {
    if (!fits(s.map, pos, radius) || !api.visible(s.map, s.player, pos)) return false;
    const near = a => api.dist(a, pos) < radius + (a.radius || .18) + .09;
    return !s.eng.towers.some(near) && !s.eng.mines.some(near) && !s.actors.some(a => !a.dead && near(a));
  }
  function position(s, api, radius, mine) {
    const p = s.player, enemy = target(s, api, p, Infinity);
    const yaw = enemy ? angle(p, enemy) : p.a;
    const rings = mine ? [2.2, 1.4, .8, 3] : [1.35, 2.15, .8, 3];
    for (const distance of rings) {
      for (let i = 0; i < 24; i++) {
        const a = yaw + (i % 2 ? i + 1 : -i) * Math.PI / 24;
        const pos = { x: p.x + distance * Math.cos(a), y: p.y + distance * Math.sin(a), a, radius };
        if (free(s, api, pos, radius)) return pos;
      }
    }
    // 单格走廊斜望时，角度采样可能擦墙，再检查附近可见格心。
    let best = null, gap = 3.5;
    for (let y = Math.floor(p.y) - 3; y <= Math.floor(p.y) + 3; y++) {
      for (let x = Math.floor(p.x) - 3; x <= Math.floor(p.x) + 3; x++) {
        const pos = { x: x + .5, y: y + .5, radius };
        const d = api.dist(p, pos);
        if (d < radius + p.radius + .09 || d >= gap || !free(s, api, pos, radius)) continue;
        best = pos;
        best.a = angle(p, pos);
        gap = d;
      }
    }
    return best;
  }
  function build(s, api) {
    const e = s.eng, plan = e.queue[0], i = plan.tier - 1, kit = kits[plan.kind + 'Kit'];
    const pos = position(s, api, towerRadius[i], false);
    if (!pos) { e.buildCd = .25; return; }
    const hp = hull(s,i);
    Object.assign(pos, plan, { name: kit.names[i], hp, maxHp: hp, shot: 0, flash: 0, cd: 0, range: kit.range[i] });
    e.towers.push(pos);
    e.queue.shift();
    e.buildCd = e.queue.length ? buildTime : 0;
    effect(s, 'place', pos, pos, pos.radius, .36);
  }
  function hurt(s, tower, damage) {
    const e = s.eng;
    tower.hp = Math.max(0, tower.hp - damage);
    tower.flash = .16;
    effect(s, tower.hp ? 'block' : 'break', tower, tower, tower.radius, tower.hp ? .16 : .35);
    if (tower.hp) return;
    e.towers.splice(e.towers.indexOf(tower), 1);
    if (!e.queue.length) e.buildCd = buildTime;
    e.queue.push({ kind: tower.kind, tier: tower.tier });
  }
  function block(s, attacker, damage, api) {
    if (!fighting(s) || !s.eng.active || !(damage > 0) || !hostile(s, attacker)) return false;
    const shield = s.eng.levels.aegis && s.eng.aegisCd <= eps;
    if (!s.eng.towers.length && !shield) return false;
    const p = s.player, length = api.dist(attacker, p);
    if (length < eps || !api.visible(s.map, attacker, p)) return false;
    const dx = (p.x - attacker.x) / length, dy = (p.y - attacker.y) / length;
    let front = null, nearest = Infinity;
    for (const t of s.eng.towers) {
      const x = t.x - attacker.x, y = t.y - attacker.y, along = x * dx + y * dy;
      if (along <= 0 || along >= length || t.hp <= 0) continue;
      const chord = t.radius * t.radius - (x * dy - y * dx) ** 2;
      if (chord < -eps) continue;
      // 取射线与圆的第一交点。不同大小的塔不能只按中心距离排序。
      const entry = along - Math.sqrt(Math.max(0, chord));
      if (entry >= nearest || !api.visible(s.map, attacker, t) || !api.visible(s.map, t, p)) continue;
      front = t;
      nearest = entry;
    }
    // 正面塔先挡。仅在本会直击玩家时才消耗护盾，超额伤害也不转给玩家。
    if (front) {
      // 本发命中已被炮塔截下。曳光取枪线与底座的首个交点，避免画到塔后的玩家。
      const shot=attacker.tracer;
      if (shot && shot.hit && shot.time===s.aiTime) {
        shot.x=attacker.x+dx*nearest;
        shot.y=attacker.y+dy*nearest;
      }
      hurt(s, front, damage);
      return true;
    }
    if (!shield) return false;
    s.eng.aegisCd = aegisTime(s.eng.levels.aegis);
    effect(s, 'aegis', p, p, .7, .4);
    if (api.toast) api.toast(s, '折光盾 · 已拦截', 'freeze');
    return true;
  }
  function blast(s, attacker, radius, api) {
    if (!fighting(s) || !s.eng.active || !(attacker.damage > 0) || attacker.team === s.player.team) return;
    // 自爆者已被内核标记死亡。逆序遍历，移除被炸毁的塔不会漏掉相邻塔。
    for (let i = s.eng.towers.length - 1; i >= 0; i--) {
      const t = s.eng.towers[i], d = api.dist(attacker, t);
      if (d > radius || !api.visible(s.map, attacker, t)) continue;
      const falloff = Math.max(0, d - .8) / Math.max(eps, radius - .8);
      hurt(s, t, Math.round(attacker.damage * (1 - .7 * falloff)));
    }
  }

  const gear = (s, api) => api.gear ? api.gear(s) : 1;
  // 预览与实际部署、开火共享公式。医疗的小数部分由 heal 在多次治疗间累计。
  const engineering=s=>s.growth && s.growth.levels && s.growth.levels.engineering || 0;
  const hull=(s,i)=>Math.round(towerHp[i]*(1+.1*engineering(s)));
  function reinforce(s) {
    // 波内奖励也会提升工程学。已建炮塔保留损伤量，只补上新增的耐久。
    for (const t of s.eng.towers) {
      if (t.hp <= 0) continue;
      const hp=hull(s,t.tier-1);
      t.hp+=hp-t.maxHp;
      t.maxHp=hp;
    }
  }
  const firepower=(s,api,kit,i)=>kit.power[i]*(1+.15*engineering(s))*gear(s,api);
  const orbitalInterval=lv=>.66/(1+.1*(lv-1));
  const orbitalDamage=(s,api,lv)=>(8+2*(lv-1))*gear(s,api);
  const mineDamage=(s,api,lv)=>Math.round((80+20*(lv-1))*gear(s,api));
  const pulseDamage=(s,api,lv)=>Math.round((18+9*(lv-1))*gear(s,api));
  const pulseDuration=lv=>.55+.05*(lv-1);
  const armorGain=lv=>5+2*(lv-1);
  const aegisTime=lv=>(120-7*(lv-1))/10;
  const serumHeal=lv=>4+2*(lv-1);
  const repairGain=lv=>12+6*(lv-1);
  const boltDamage=(s,api,lv)=>Math.round((24+7*(lv-1))*gear(s,api));
  function preview(s,id,api,requested) {
    if(!s.eng||!ids.includes(id))return null;
    const kit=kits[id];
    if(kit)return kit.names.map((name,i)=>{
      const n=firepower(s,api,kit,i);
      return {name,hp:hull(s,i),range:kit.range[i],interval:kit.interval,
        power:kit.kind==='medic'?Math.round(n*100)/100:Math.round(n)};
    });
    const level=Math.max(1,Math.min(10,requested || s.eng.levels[id]+1));
    if(id==='aegis')return {level,interval:aegisTime(level)};
    if(id==='serum')return {level,power:serumHeal(level),interval:serumTime};
    if(id==='repair')return {level,power:repairGain(level),interval:repairTime};
    if(id==='harpoon')return {level,power:boltDamage(s,api,level),interval:boltTime};
    if(id==='orbiter')return {level,power:Math.round(orbitalDamage(s,api,level)),interval:+orbitalInterval(level).toFixed(2)};
    if(id==='mine')return {level,power:mineDamage(s,api,level),interval:mineTime};
    if(id==='pulse')return {level,power:pulseDamage(s,api,level),seconds:+pulseDuration(level).toFixed(2)};
    return {level,armor:armorGain(level)};
  }
  // 卡片和实战共用威力、冷却公式。图鉴可指定等级，商店显示下一次购入后的实际值。
  function explain(id,level,s) {
    if (!ids.includes(id)) return '';
    const state=s||{eng:{levels:{[id]:0}}};
    const v=preview(state,id,{gear:state=>1+.12*(state.bounty&&state.bounty.levels&&state.bounty.levels.gear||0)},level||1);
    if (kits[id]) {
      const amounts=v.map(t=>t.power).join('/'), ranges=v.map(t=>t.range).join('/');
      const text={
        medicKit:'为范围内的你恢复'+amounts+'点生命。',
        flameKit:'对前方72°内敌人各造成'+amounts+'点伤害。',
        gunKit:'攻击1名可见敌人，造成'+amounts+'点伤害。',
        gasKit:'对落点1.8格内敌人各造成'+amounts+'点伤害，并减速25/30/35%持续1.2秒。'
      };
      return '每波先造1座塔，之后每5秒造1座。塔能挡直击，毁后排队重建。同类同阶3合1，最高3阶。'+
        '各阶范围'+ranges+'格，每'+v[0].interval+'秒'+text[id];
    }
    switch (id) {
      case 'orbiter': return '开波召唤随身炮，每'+v.interval+'秒自动攻击8格内1名可见敌人，造成'+v.power+'点伤害。优先攻击有易伤标记的目标。';
      case 'mine': return '开波布1枚地雷，每6秒补1枚，最多同时3枚。布下0.45秒后，敌人靠近至0.95格内就引爆，对2.3格内敌人各造成'+v.power+'点伤害。';
      case 'pulse': return '充能8秒后，有敌人进入4.5格内就释放脉冲，范围内敌人各受'+v.power+'点伤害并停顿'+v.seconds+'秒。释放后重新充能。';
      case 'battery': return '每8秒恢复'+v.armor+'点护甲，最多50点。满甲时跳过本次。';
      case 'aegis': return '每波开始时就绪，自动挡下1次未被炮塔拦截的直接攻击。冷却'+v.interval+'秒。';
      case 'serum': return '受到燃烧、中毒或缓速时自动清除全部这三种异常，并回复'+v.power+'点生命。冷却'+v.interval+'秒。';
      case 'repair': return '每2秒为8格内耐久比例最低的1座可见炮塔恢复'+v.power+'点耐久。不能修复已毁炮塔。';
      case 'harpoon': return '每3秒向11格内1名可见敌人发射穿透箭，沿途每名敌人各受'+v.power+'点伤害。不能穿墙。';
    }
  }
  function fire(s, api, t, to, amount) {
    if (t.kind === 'medic') {
      api.heal(s.player, amount);
      effect(s, 'medic', t, to, 0, .36);
    } else if (t.kind === 'flame') {
      const limit = Math.cos(Math.PI / 5);
      for (const a of s.actors) {
        if (hostile(s, a) && (a === to || Math.cos(angle(t, a) - t.a) >= limit) &&
            within(s, api, t, a, t.range)) api.hit(s, a, Math.round(amount));
      }
      effect(s, 'flame', t, to, t.range, .23);
    } else if (t.kind === 'gas') {
      for (const a of s.actors) {
        if (!hostile(s, a) || !within(s, api, to, a, 1.8) || !api.visible(s.map, t, a)) continue;
        api.hit(s, a, Math.round(amount));
        if (!a.dead) api.slow(a, [.25, .3, .35][t.tier - 1], 1.2, 'gas');
      }
      effect(s, 'gas', to, to, 1.8, .65);
    } else {
      api.hit(s, to, Math.round(amount));
      effect(s, t.kind, t, to, 0, .12);
    }
  }
  function operate(s, api, t, dt) {
    t.shot = Math.max(0, t.shot - dt);
    if (t.kind !== 'orbiter') t.flash = Math.max(0, t.flash - dt);
    if (t.cd > 0) t.cd -= dt;
    if (t.cd > eps) return;
    const p = s.player;
    const to = t.kind === 'medic' ? (p.hp < p.maxHp && within(s, api, t, p, t.range) ? p : null) :
      target(s, api, t, t.range);
    if (!to) { t.cd = .1; return; }
    t.a = angle(t, to);
    t.shot = .12;
    // 保留不足一帧的冷却余差，升级后的浮游炮射速不受帧率取整影响。
    if (t.kind === 'orbiter') {
      t.cd += orbitalInterval(t.level);
      fire(s, api, t, to, orbitalDamage(s,api,t.level));
    } else {
      const kit = kits[t.kind + 'Kit'];
      t.cd += kit.interval;
      fire(s, api, t, to, firepower(s,api,kit,t.tier-1));
    }
  }
  function orbit(s, api, dt) {
    const p = s.player, o = s.eng.orbiter;
    o.phase = (o.phase + dt * 2.1) % (2 * Math.PI);
    // 贴墙绕行时收短悬臂，炮口本身及到玩家的连线都得留在可见区域。
    for (const r of [.78, .52, .26, 0]) {
      o.x = p.x + r * Math.cos(o.phase);
      o.y = p.y + r * Math.sin(o.phase);
      if (fits(s.map, o, .1) && api.visible(s.map, p, o)) break;
    }
  }
  function plant(s, api) {
    const e = s.eng, pos = position(s, api, .16, true);
    if (!pos) { e.mineCd = .25; return; }
    pos.arm = .45;
    e.mines.push(pos);
    e.mineCd = e.mines.length === 3 ? 0 : mineTime;
    effect(s, 'place', pos, pos, pos.radius, .3);
  }
  function minefield(s, api, dt) {
    const e = s.eng, wasFull = e.mines.length === 3;
    for (let i = e.mines.length - 1; i >= 0; i--) {
      const m = e.mines[i];
      m.arm = Math.max(0, m.arm - dt);
      if (m.arm > eps || !target(s, api, m, .95)) continue;
      e.mines.splice(i, 1);
      const damage = mineDamage(s,api,e.levels.mine);
      for (const a of s.actors) {
        if (hostile(s, a) && within(s, api, m, a, mineRadius)) api.hit(s, a, damage);
      }
      api.boom(s, m, mineRadius);
      api.sound('detonation');
    }
    // 满额后刚引爆的这一帧还没经过补造时间，下一帧才开始扣减。
    if (wasFull) {
      if (e.mines.length < 3) e.mineCd = mineTime;
    } else if ((e.mineCd -= dt) <= eps) plant(s, api);
  }
  const cooldown = (remaining, dt) => remaining > dt + eps ? remaining - dt : 0;
  function serum(s, api, dt) {
    const e = s.eng, p = s.player, d = p.debuffs;
    e.serumCd = cooldown(e.serumCd, dt);
    if (e.serumCd || !d || !(d.burn > 0 || d.poison > 0 || d.slow > 0)) return;
    d.burn = d.poison = d.slow = p.dotRemainder = 0;
    api.heal(p, serumHeal(e.levels.serum));
    e.serumCd = serumTime;
    effect(s, 'serum', p, p, .6, .42);
    if (api.toast) api.toast(s, '净化针 · 异常解除', 'ammo');
  }
  function repair(s, api) {
    const e = s.eng, p = s.player;
    let chosen = null;
    for (const t of e.towers) {
      if (t.hp <= 0 || t.hp >= t.maxHp || !within(s, api, p, t, repairRange)) continue;
      if (!chosen || t.hp / t.maxHp < chosen.hp / chosen.maxHp) chosen = t;
    }
    if (!chosen) { e.repairCd = .1; return; }
    chosen.hp = Math.min(chosen.maxHp, chosen.hp + repairGain(e.levels.repair));
    e.repairCd += repairTime;
    effect(s, 'repair', p, chosen, 0, .36);
  }

  function harpoon(s, api) {
    const e = s.eng, p = s.player;
    const aim = target(s, api, p, boltRange);
    if (!aim) { e.harpoonCd = .1; return; }
    const yaw = angle(p, aim), dx = Math.cos(yaw), dy = Math.sin(yaw);
    const hits = [], damage = boltDamage(s, api, e.levels.harpoon);
    for (const a of s.actors) {
      if (!hostile(s, a)) continue;
      const x = a.x - p.x, y = a.y - p.y, d = x * dx + y * dy;
      if (d < 0 || d > boltRange || Math.abs(x * dy - y * dx) > (a.radius || .18) + .08) continue;
      // 目标和弩箭中心线同时检查，避免擦过墙角后误伤远方敌人。
      if (!within(s, api, p, a, boltRange) ||
          !api.visible(s.map, p, { x: p.x + dx * d, y: p.y + dy * d })) continue;
      hits.push({ a, d });
    }
    hits.sort((a, b) => a.d - b.d);
    let last;
    for (const hit of hits) {
      if (hit.a.dead) continue;
      last = hit.a;
      api.hit(s, last, damage);
    }
    if (!last) { e.harpoonCd = .1; return; }
    e.harpoonCd += boltTime;
    effect(s, 'harpoon', p, last, 0, .24);
  }
  function gadgets(s, api, dt) {
    const e = s.eng, p = s.player, lv = e.levels;
    if (e.orbiter) {
      orbit(s, api, dt);
      operate(s, api, e.orbiter, dt);
    }
    if (lv.mine) minefield(s, api, dt);
    if (lv.aegis) e.aegisCd = cooldown(e.aegisCd, dt);
    if (lv.serum) serum(s, api, dt);
    if (lv.repair && (e.repairCd -= dt) <= eps) repair(s, api);
    if (lv.harpoon && (e.harpoonCd -= dt) <= eps) harpoon(s, api);
    if (lv.pulse && (e.pulseCd -= dt) <= eps) {
      e.pulseCd = 0;
      for (const a of s.actors) {
        if (!hostile(s, a) || !within(s, api, p, a, pulseRadius)) continue;
        api.hit(s, a, pulseDamage(s,api,lv.pulse));
        if (!a.dead) api.interrupt(a, pulseDuration(lv.pulse));
        e.pulseCd = 8;
      }
      if (e.pulseCd) effect(s, 'pulse', p, p, pulseRadius, .42);
    }
    if (lv.battery && (e.batteryCd -= dt) <= eps) {
      e.batteryCd += 8;
      if (p.armor < 50) {
        p.armor = Math.min(50, p.armor + armorGain(lv.battery));
        effect(s, 'battery', p, p, .6, .4);
      }
    }
  }

  function begin(s, api) {
    if (!fighting(s) || s.eng.active) return;
    const e = s.eng, lv = e.levels;
    e.active = true;
    for (let tier = 3; tier >= 1; tier--) {
      for (const kind of e.order) {
        const count = e.blueprints[kind][tier - 1];
        for (let i = 0; i < count; i++) e.queue.push({ kind, tier });
      }
    }
    // 仅提前一座指定类型的最高阶塔，其余图纸保持原队列次序。
    if (e.lead) {
      const first=e.queue.findIndex(plan=>plan.kind===e.lead);
      if(first>0) e.queue.unshift(e.queue.splice(first,1)[0]);
    }
    if (e.queue.length) build(s, api);
    if (lv.mine) plant(s, api);
    if (lv.orbiter) {
      e.orbiter = { kind: 'orbiter', level: lv.orbiter, a: s.player.a, phase: s.player.a + Math.PI / 2,
        shot: 0, cd: 0, range: 8 };
      orbit(s, api, 0);
    }
    if (lv.pulse) e.pulseCd = 8;
    if (lv.battery) e.batteryCd = 8;
    if (lv.repair) e.repairCd = repairTime;
    if (lv.harpoon) e.harpoonCd = boltTime;
  }
  function tick(s, dt, api) {
    if (!fighting(s) || !s.eng.active || !(dt > 0) || !Number.isFinite(dt)) return;
    const e = s.eng;
    // 和 Sim.step 一样按最长 1/60 秒更新。时停只冻结敌人，不冻结玩家的工程设备。
    const steps = Math.ceil(dt * 60), step = dt / steps;
    for (let n = 0; n < steps; n++) {
      if (e.queue.length && (e.buildCd -= step) <= eps) build(s, api);
      for (const t of e.towers) operate(s, api, t, step);
      gadgets(s, api, step);
    }
  }
  function end(s) {
    if (s.mode !== 'survival' || !s.eng) return;
    const e = s.eng;
    e.active = false;
    e.orbiter = null;
    e.towers.length = e.mines.length = e.queue.length = 0;
    e.buildCd = e.mineCd = e.batteryCd = e.pulseCd = 0;
    e.aegisCd = e.serumCd = e.repairCd = e.harpoonCd = 0;
    for (let i = s.effects.length - 1; i >= 0; i--) {
      if (s.effects[i].kind === 'eng') s.effects.splice(i, 1);
    }
  }
  window.Engineer = { init, items, buy, preview, reinforce, explain, lead, begin, end, tick, block, blast, hurt };
}());
