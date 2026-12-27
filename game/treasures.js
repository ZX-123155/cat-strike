// 专属遗物由击败事件发放。持有等级跟随本局，每波的蓄力、冷却和治疗池独立清空。
(function () {
  'use strict';
  const cap = 3, eps = 1e-8;
  const defs = {
    rhino: ['赤钢撞角', [45,80,115], n => '走4格，追击至少' + n + '点',
      n => '走满4格后，用常规枪打中仍存活的敌人，追加' + n + '点伤害和本枪伤害的25%，合计最多200点。无冷却，触发后重新计步。'],
    bear: ['熔炉核心', [28,48,68], n => '每命中5枪，群伤' + n + '点',
      n => '本波常规枪每命中5枪，落点2.3格内你能看见的敌人各受' + n + '点爆炸伤害。短炮每枪只计一次，无冷却。'],
    owl: ['冰晶羽翎', [1.5,2,2.5], n => '命中吹冰风，减速' + n + '秒',
      n => '常规枪命中后朝目标吹出9格、70°冰风，敌人停顿0.35秒并减速60%，持续' + n + '秒。首领只减速30%。冷却4秒。'],
    wolf: ['雷鸣獠牙', [48,82,116], n => '落地电击，每人' + n + '点',
      n => '跳起超过0.15格再落地，电击身边4格内全部可见敌人，每人受' + n + '点伤害。冷却2.5秒。'],
    frog: ['沼泽宝珠', [3,5,7], n => '枪杀留池，每秒回' + n + '血',
      n => '常规枪直接击败主目标时，在它脚下留下5秒治疗池。站在池心2.2格内、无遮挡时每秒回复' + n + '点生命。冷却7秒。'],
    queen: ['蜂后王冠', [16,28,40], n => '每3秒蜂刺齐射' + n + '×3',
      n => '每3秒向9格内生命值最低的3名可见敌人各射出1枚蜂刺，每枚造成' + n + '点伤害。不足3人时，余下蜂刺集中攻击血量最低者。']
  };
  const ids = Object.keys(defs);
  function init(s) {
    if (s.mode !== 'survival' || s.treasures) return;
    s.treasures = { levels: {}, last: null, awarded: 0, run: null };
  }
  function card(s, id) {
    const d = defs[id], level = s ? s.treasures.levels[id] || 0 : 0, n = d[1][Math.max(0,level-1)];
    return { id, name: d[0], desc: d[2](n), detail: d[3](n), explain: d[3](n), level, max: cap };
  }
  function view(s) {
    return s.mode === 'survival' && s.treasures ? ids.map(id => card(s, id)) : [];
  }
  function begin(s) {
    const t = s.treasures, b = s.bosses;
    if (!t || s.mode !== 'survival' || (t.run && t.run.wave === s.wave)) return;
    // 首领归零时先清掉技能和 owner，再调用 credit，因此在波首锁定编号。
    t.run = { wave: s.wave, boss: b && b.wave === s.wave ? b.owner : null,
      bossId: b && b.wave === s.wave ? b.last : '', shot: null, stride: 0, heat: 0,
      ice: 0, ring: 0, airborne: false, spring: 0, pool: null, swarm: 3 };
    if (t.awarded !== s.wave) t.last = null;
  }
  function end(s) {
    if (s.treasures) s.treasures.run = null;
  }
  function active(s) {
    const r = s.treasures && s.treasures.run;
    return s.mode === 'survival' && r && r.wave === s.wave && s.phase === 'fight' &&
      !s.countdown && !s.player.dead && s.player.hp > 0;
  }
  // 仅由我方击败路径调用。与挑战成败、清图降档和波末悬赏抽取分开。
  function award(s, a, api) {
    if (!a || a.kind !== 'boss' || !a.dead || a.hp > 0 || !active(s)) return null;
    const t = s.treasures, r = t.run, p = s.player, id = a.bossId;
    if (s.wave <= 0 || s.wave % 5 || t.awarded >= s.wave || r.boss == null ||
        r.boss !== a.id || r.bossId !== id || !ids.includes(id) ||
        a.team === p.team || !s.actors.includes(a)) return null;
    const level = t.levels[id] || 0, duplicate = level >= cap;
    t.awarded = s.wave;
    t.levels[id] = Math.min(cap, level + 1);
    const armor = duplicate ? Math.max(0, Math.min(12, 50 - p.armor)) : 0;
    if (armor) p.armor += armor;
    const c = t.last = Object.assign(card(s, id), { duplicate, armor });
    const text = duplicate ? (armor ? '护甲 +' + armor : '已满级') : 'Lv.' + c.level;
    api.toast(s, c.name + ' · ' + text, 'crate');
    return c;
  }
  function power(id, level) { return defs[id][1][level - 1]; }
  function hostile(s, a) { return !a.dead && a.team !== s.player.team; }
  function near(s, api, from, a, radius) {
    return hostile(s, a) && api.dist(from, a) <= radius && api.visible(s.map, from, a);
  }
  function ring(s, pos, type, radius, life) {
    s.effects.push({ kind:'eng', type, x:pos.x, y:pos.y, radius, life, duration:life });
  }
  function eruption(s, a, level, api) {
    api.boom(s, a, 2.3);
    for (const b of s.actors) {
      if (near(s, api, a, b, 2.3) && api.visible(s.map, s.player, b))
        api.hit(s, b, power('bear', level));
    }
  }
  function wind(s, a, level, api) {
    const p = s.player, center = api.angle(p, a), edge = Math.cos(35*Math.PI/180);
    let caught = false;
    for (const b of s.actors) {
      if (!near(s, api, p, b, 9) || Math.cos(api.angle(p,b) - center) < edge) continue;
      caught = true;
      api.arc(s, 'chain', p, b);
      api.slow(b, .6, power('owl', level));
      if (b.kind !== 'boss') api.interrupt(b, .35, 'ice');
    }
    return caught;
  }
  function hit(s, a, damage, api) {
    if (!active(s) || !a || !(damage > 0) || a.team === s.player.team) return;
    const p = s.player, r = s.treasures.run;
    const { rhino, bear, owl, frog } = s.treasures.levels;
    if (!rhino && !bear && !owl && !frog) return;
    if ((p.lastShot && p.lastShot === r.shot) || !api.visible(s.map, p, a)) return;
    r.shot = p.lastShot;
    if (frog && a.dead && !r.spring) {
      r.spring = 7;
      r.pool = { x:a.x, y:a.y, left:5, pulse:0 };
    }
    if (rhino && !a.dead && r.stride >= 4 - eps) {
      r.stride = 0;
      api.arc(s, 'thorns', p, a);
      api.hit(s, a, Math.min(200, power('rhino',rhino) + Math.round(damage*.25)));
    }
    if (bear && ++r.heat === 5) {
      r.heat = 0;
      eruption(s, a, bear, api);
    }
    // 远程狙击或秒杀孤立目标时，保留下一次能命中敌人的冰风。
    if (owl && !r.ice && wind(s, a, owl, api)) r.ice = 4;
  }
  function thunder(s, level, api) {
    const r = s.treasures.run, p = s.player;
    if (p.jump > .15) r.airborne = true;
    if (!r.airborne || p.jump > 0) return;
    r.airborne = false;
    if (r.ring) return;
    r.ring = 2.5;
    ring(s, p, 'pulse', 4, .45);
    api.sound('chain');
    for (const a of s.actors) {
      if (!near(s, api, p, a, 4)) continue;
      api.arc(s, 'chain', p, a);
      api.hit(s, a, power('wolf', level));
    }
  }
  const cool = (time, dt) => time > dt + eps ? time - dt : 0;
  function spring(s, level, dt, api) {
    const r = s.treasures.run, pool = r.pool, p = s.player;
    const inside = api.dist(pool, p) <= 2.2 && api.visible(s.map, pool, p);
    if (inside) api.heal(p, Math.min(dt, pool.left) * power('frog',level));
    pool.pulse = cool(pool.pulse,dt);
    if (!pool.pulse) {
      pool.pulse = .5;
      const life = Math.min(pool.left, pool.pulse);
      ring(s, pool, 'battery', 2.2, life);
      if (inside) s.effects.push({ kind:'eng', type:'medic', a:0, x:pool.x, y:pool.y,
        tx:p.x, ty:p.y, life, duration:life });
    }
    pool.left = cool(pool.left,dt);
    if (!pool.left) r.pool = null;
  }
  function volley(s, level, api) {
    const p = s.player, targets = s.actors.filter(a => near(s, api, p, a, 9));
    if (!targets.length) return .1;
    targets.sort((a,b) => a.hp-b.hp || api.dist(p,a)-api.dist(p,b) || a.id-b.id);
    const count = Math.min(3, targets.length);
    for (let i=0; i<count; i++) {
      const a = targets[i], n = Math.floor((2-i)/count)+1;
      api.arc(s,'bounce',p,a);
      api.hit(s,a,n*power('queen',level));
    }
    return 3;
  }
  function tick(s, dt, api) {
    if (!active(s) || !(dt > 0)) return;
    const p = s.player, r = s.treasures.run, lv = s.treasures.levels;
    // speed 由本帧实际位移计算，贴墙前进不会蓄力。
    if (lv.rhino) r.stride = Math.min(4, r.stride + (p.speed || 0)*dt);
    if (lv.owl) r.ice = cool(r.ice, dt);
    if (lv.wolf) {
      r.ring = cool(r.ring, dt);
      thunder(s, lv.wolf, api);
    }
    if (lv.frog) {
      r.spring = cool(r.spring, dt);
      if (r.pool) spring(s, lv.frog, dt, api);
    }
    if (lv.queen) {
      r.swarm = cool(r.swarm, dt);
      if (!r.swarm) r.swarm = volley(s, lv.queen, api);
    }
  }
  window.Treasures = { init, begin, end, award, hit, tick, view, name:id=>defs[id][0], catalog: () => ids.map(id => card(null, id)) };
})();
