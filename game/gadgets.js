// 生存特殊道具。商店购买留到开波登记，升级奖励在当前波加入相同的事件索引。
(function () {
  'use strict';
  const defs = Object.create(null), rules = Object.create(null), eps = 1e-8;
  function family(label) {
    return (key, name, price, desc, detail, event, cd, act, gate, effect, limit) => {
      const id = 'gd' + key, once = cd === Infinity || event === 'start';
      const tail = once ? '每波1次。' : (cd ? '冷却' + cd + '秒' : '无冷却') +
        (limit ? '，每波最多' + limit + '次' : '') + '。';
      const check = event==='scan' ? '每0.2秒检查。' : '';
      const explain = detail + '。' + tail + check;
      const row = {id, name, price, desc, detail:explain, explain, family:label, category:'special',
        cap:1, icon:id, kind:id, summary:'本局唯一',cooldown:once ? 0 : cd,limit:once ? 1 : limit || 0};
      if (gate) Object.assign(row,{trigger:gate.key,effect});
      defs[id] = Object.freeze(row);
      rules[id] = {event,cd,act,gate,limit};
    };
  }
  function init(s) {
    if (s.mode !== 'survival') return;
    const levels = {};
    for (const id of ids) levels[id] = 0;
    s.gadgets = {levels, procs:{}, seed:(s.seed ^ 0xa6913def) >>> 0, run:null};
  }
  function catalog() { return ids.map(id => defs[id]); }
  function explain(id) { return typeof id==='string' && defs[id] ? defs[id].explain : ''; }
  function available(s, row) {
    return s.mode === 'survival' && s.gadgets && s.phase === 'buy' && !s.player.dead && s.player.hp > 0 &&
      s.gadgets.levels[row.id] === 0 && s.player.money >= row.price;
  }
  function items(s) {
    if (s.mode !== 'survival' || !s.gadgets) return [];
    return ids.map(id => {
      const d = defs[id], level = s.gadgets.levels[id], n = s.gadgets.procs[id] || 0;
      const run=s.gadgets.run;
      const late=run&&!level&&(rules[id].event==='start'||d.trigger==='First'&&run.kills||
        id==='gdRadio'&&run.kills>=5);
      return Object.assign({},d,{level, disabled:!available(s,d),explain:(late?'从下一波生效。':'')+d.explain,
        summary:level ? '已持有 · 触发' + n + '次' : d.summary});
    });
  }
  function buy(s, id) {
    if (typeof id !== 'string' || !defs[id] || !available(s, defs[id])) return '当前无法购买';
    s.player.money -= defs[id].price;
    s.gadgets.levels[id] = 1;
    return '已获得' + defs[id].name;
  }
  // 随机道具只推进自己的状态，绝不借用敌人、掉落、弹道或商店的序列。
  function roll(c, size) {
    const g = c.s.gadgets;
    g.seed = (Math.imul(g.seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(g.seed * size / 4294967296);
  }
  const fighting = s => s.mode === 'survival' && s.gadgets && s.phase === 'fight' &&
    !s.countdown && !s.player.dead && s.player.hp > 0;
  function current(s) {
    const r = s.gadgets && s.gadgets.run;
    return r && r.on && !r.busy && r.wave === s.wave && fighting(s) ? r : null;
  }
  function dispatch(s, r, api, event, a, amount) {
    const list = r.events[event];
    if (!list && !(event === 'hurt' && r.ward > r.t + eps)) return amount;
    const c = {s, r, api, p:s.player, a, amount, reduction:0};
    // api.hit 会同步进入击败结算，仍可收金币和遗物，但不再派发本模块的连锁事件。
    r.busy = true;
    try {
      // 同一帧先看条件再执行效果。先触发的减速、击败、治疗不会改写后续道具的判定。
      const gates = r.checks[event];
      if (gates) for (const key of gates) r.matches[key] = !!conditions[key](c);
      if (event === 'hurt' && r.ward > r.t + eps) {
        r.ward = 0;
        cushion(c,.4);
      }
      if (!list) return c.amount;
      for (const id of list) {
        const rule = rules[id];
        if (r.ready[id] > r.t + eps || r.done[id] || rule.gate && !r.matches[rule.gate.key]) continue;
        if (!rule.act(c)) continue;
        if (rule.cd === Infinity || rule.limit && (r.count[id] = (r.count[id] || 0) + 1) >= rule.limit)
          r.done[id] = true;
        else r.ready[id] = r.t + rule.cd;
        const n = s.gadgets.procs;
        n[id] = (n[id] || 0) + 1;
      }
    } finally { r.busy = false; }
    return c.amount;
  }
  function register(r,id) {
    const {event,gate} = rules[id];
    if (gate) {
      const gates = r.checks[event] || (r.checks[event] = []);
      if (!gates.includes(gate.key)) gates.push(gate.key);
    }
    const list = r.events[event] || (r.events[event]=[]);
    // 排序和开波登记一致，先领后买不会改变同一枪的连锁结算顺序。
    let i=list.length;
    while (i>0 && rules[list[i-1]].order>rules[id].order) i--;
    list.splice(i,0,id);
  }
  function grant(s,id) {
    const r=current(s);
    if (!r || typeof id!=='string' || !defs[id] || s.gadgets.levels[id]!==0) return false;
    s.gadgets.levels[id]=1;
    register(r,id);
    return true;
  }
  function begin(s, api) {
    if (!fighting(s) || s.gadgets.run) return;
    const p = s.player, g = s.gadgets, r = g.run = {
      wave:s.wave, events:{}, ready:{}, done:{}, buffs:{}, on:true, busy:false, t:0, nextScan:.2,
      weapon:p.weapon, reloading:!!p.reload, priorLoad:p.loads,  airborne:false, still:0, stride:0, bladeStride:0, shots:0, kills:0,
      lastHit:-10, lastDamage:-10, lastFire:-10, lastKill:-10, marked:null, seen:new Set(),
      checks:{}, matches:{}, count:{}, jobs:[], ward:0, zooming:0, running:0, dry:!!p.reload && !p.ammo
    };
    for (const id of ids) if (g.levels[id]) register(r,id);
    dispatch(s,r,api,'start');
  }
  function end(s) {
    if (!s.gadgets || s.mode !== 'survival') return;
    s.gadgets.run = null;
    if (s.drops) for (let i = s.drops.length - 1; i >= 0; i--) {
      if (s.drops[i].gadget) s.drops.splice(i,1);
    }
    for (let i = s.effects.length - 1; i >= 0; i--) {
      if (s.effects[i].gadget) s.effects.splice(i,1);
    }
  }
  // 移动取内核碰撞后得到的速度。只在起落、切枪、换弹的边沿派发，侦测类统一 5 Hz。
  function advance(s, r, dt, api) {
    const p = s.player;
    r.t += dt;
    if (r.jobs.length) pulses(s,r,api);
    // 塔受击闪光仅持续 0.16 秒，不能等到下一次 0.2 秒侦测。
    if (r.events.alarm && !(r.ready.gdAlarm > r.t + eps) && s.eng && s.eng.towers.length)
      dispatch(s,r,api,'alarm');
    if (p.weapon !== r.weapon) {
      r.previous = r.weapon;
      r.weapon = p.weapon;
      r.reloading = false;
      r.zooming = 0;
      dispatch(s,r,api,'swap');
    }
    if (!!p.reload !== r.reloading) {
      r.reloading = !!p.reload;
      if (r.reloading) {
        r.dry=!p.ammo;
        r.priorLoad=p.loads;
        dispatch(s,r,api,'load');
      } else if(p.loads!==r.priorLoad)dispatch(s,r,api,'loaded');
    }
    if (p.jump > .12 && !r.airborne) {
      r.airborne = true;
      dispatch(s,r,api,'jump');
    } else if (r.airborne && !p.jump) {
      r.airborne = false;
      dispatch(s,r,api,'land');
    }
    r.still = p.speed > .05 ? 0 : r.still + dt;
    if (r.events.brake) {
      if (p.speed > .05) r.running += dt;
      else {
        if (r.running >= .8 - eps) dispatch(s,r,api,'brake');
        r.running = 0;
      }
    }
    if (r.events.focus) {
      const before = r.zooming;
      r.zooming = p.zoom && mag(p.weapon,p) ? before + dt : 0;
      if (before < .6 - eps && r.zooming >= .6 - eps) dispatch(s,r,api,'focus');
    }
    const distance = (p.speed || 0) * dt;
    r.stride += distance;
    if (r.stride + eps >= 4) {
      r.stride -= 4;
      dispatch(s,r,api,'walk');
    }
    if (r.events.bladeWalk && p.weapon === p.slots.melee) {
      r.bladeStride += distance;
      if (r.bladeStride + eps >= 4) {
        r.bladeStride -= 4;
        dispatch(s,r,api,'bladeWalk');
      }
    }
    if (r.t + eps >= r.nextScan) {
      r.nextScan += .2;
      dispatch(s,r,api,'scan');
    }
  }
  function tick(s, dt, api) {
    const r = current(s);
    if (!r || !(dt > 0) || !Number.isFinite(dt)) return;
    const steps = Math.ceil(dt * 60);
    for (let i = 0; i < steps; i++) advance(s,r,dt / steps,api);
  }
  function fire(s, api) {
    const r = current(s), p = s.player;
    if (!r || !mag(p.weapon,p) || (p.lastShot && p.lastShot === r.fired)) return;
    r.fired = p.lastShot;
    r.shots++;
    dispatch(s,r,api,'fire');
    r.lastFire = r.t;
  }
  // 命中可以带致死目标，自爆兵伤害也可在它死亡后才传入。两者都必须来自本波敌群。
  const enemy = (s,a) => a && a.team !== s.player.team && s.actors.includes(a);
  function hit(s, a, damage, api) {
    const r = current(s), p = s.player;
    if (!r || !enemy(s,a) || !(damage > 0) || !mag(p.weapon,p) ||
        (p.lastShot && p.lastShot === r.shot) || !api.visible(s.map,p,a)) return;
    r.shot = p.lastShot;
    dispatch(s,r,api,'hit',a,damage);
    r.lastHit = r.t;
    r.marked = a;
  }
  function kill(s, a, api) {
    const r = current(s);
    if (!r || s.clearing || !enemy(s,a) || !a.dead || a.hp > 0 || r.seen.has(a)) return;
    r.seen.add(a);
    r.kills++;
    dispatch(s,r,api,'kill',a);
    r.lastKill = r.t;
  }
  function hurt(s, amount, attacker, api) {
    const r = current(s);
    if (!r || !(amount > 0) || !enemy(s,attacker)) return amount;
    const damage = dispatch(s,r,api,'hurt',attacker,amount);
    r.lastDamage = r.t;
    return damage;
  }
  // 同种短时加成取较高值，时长独立。每帧从新生成的基础面板计算，读取本身无副作用。
  const boosts = ['speed','haste','reload','magnet'];
  function boost(c, key, value, seconds) {
    const list = c.r.buffs[key] || (c.r.buffs[key] = {});
    list[value] = Math.max(list[value] || 0,c.r.t + seconds);
    return true;
  }
  function stats(s, values) {
    const r = current(s);
    if (!r) return values;
    for (const key of boosts) {
      const list = r.buffs[key];
      if (!list) continue;
      let add = 0;
      for (const x in list) if (list[x] > r.t + eps) add = Math.max(add, +x);
      if (add) values[key] += add;
    }
    return values;
  }

  // 所有区域攻击都从实际发射点验距和查墙。优先级相同时选近者。
  const hostile = (c,a) => a && !a.dead && a.hp > 0 && a.team !== c.p.team;
  const near = (c,from,to,d) => c.api.dist(from,to) <= d && c.api.visible(c.s.map,from,to);
  function closest(c, from, reach, match, score) {
    let best = null, value = Infinity, gap = Infinity;
    for (const a of c.s.actors) {
      if (!hostile(c,a) || (match && !match(a))) continue;
      const d = c.api.dist(from,a), n = score ? score(a,d) : d;
      if (d > reach || n > value || n === value && d >= gap || !c.api.visible(c.s.map,from,a)) continue;
      best = a; value = n; gap = d;
    }
    return best;
  }
  function area(c, pos, radius, cap, act) {
    let n = 0;
    for (const a of c.s.actors) {
      if (!hostile(c,a) || !near(c,pos,a,radius) || !act(a)) continue;
      if (++n === cap) break;
    }
    return n;
  }
  function ring(c, pos, radius, type='pulse') {
    c.s.effects.push({gadget:true, kind:'eng', type, x:pos.x, y:pos.y, z:.35, radius, duration:.32, life:.32});
    return true;
  }
  function beam(c, pos, target, type) {
    const before = c.s.effects.length;
    c.api.arc(c.s,type,pos,target);
    if (c.s.effects.length > before) c.s.effects[before].gadget = true;
    return true;
  }
  function zap(c, from, a, power, type='chain') {
    if (!hostile(c,a) || !c.api.visible(c.s.map,from,a)) return false;
    beam(c,from,a,type);
    c.api.hit(c.s,a,power);
    return true;
  }
  function chill(c,a,amount,time) {
    if (!hostile(c,a)) return false;
    c.api.slow(a,amount,time,'ice');
    return true;
  }
  function stun(c,a,time) {
    if (!hostile(c,a) || a.kind === 'boss') return false;
    c.api.interrupt(a,time,'pulse');
    return true;
  }
  function heal(c,n) {
    if (c.p.hp >= c.p.maxHp) return false;
    c.api.heal(c.p,n);
    return ring(c,c.p,.5,'regen');
  }
  function armor(c,n) {
    if (c.p.armor >= 50) return false;
    c.p.armor = Math.min(50,c.p.armor+n);
    return ring(c,c.p,.5,'battery');
  }
  function cushion(c,ratio) {
    const extra = Math.min(.6-c.reduction,ratio);
    if (extra <= eps || c.amount <= 1) return false;
    if (!c.original) c.original = c.amount;
    c.reduction += extra;
    c.amount = Math.max(1,Math.round(c.original*(1-c.reduction)));
    return ring(c,c.p,.5,'aegis');
  }
  // 箱装火箭只有五发，任何备弹、退弹、补匣行为都不能改写它的库存。
  function mag(id,p) {
    const w = id !== 'rocket' && window.Sim && window.Sim.weapons[id];
    if (!w || !w.mag) return 0;
    return window.Sim.capacity ? window.Sim.capacity(p,id) : w.mag;
  }
  function reserve(c,id,n) {
    if (!mag(id,c.p) || !c.p.stock[id]) return false;
    c.p.stock[id].reserve += n;
    return true;
  }
  function chamber(c,id,n) {
    const pile = c.p.stock[id], cap = mag(id,c.p);
    if (!cap || !pile) return false;
    const rounds = Math.min(n,pile.reserve,cap-pile.ammo);
    if (rounds <= 0) return false;
    pile.ammo += rounds;
    pile.reserve -= rounds;
    return true;
  }
  function cleanse(c, key) {
    const d = c.p.debuffs;
    if (!(d[key] > 0)) return false;
    d[key] = 0;
    if (!d.poison && !d.burn) c.p.dotRemainder = 0;
    return ring(c,c.p,.6,'cleanse');
  }
  const faces = (c,a) => Math.cos(c.api.angle(c.p,a)-c.p.a);
  const cooled = a => a.chill || a.slow > 0;
  const aiming = a => a.charge > 0 || a.burst > 0;
  const emptied = p => p.lastShot && typeof p.lastShot.empty === 'boolean' ? p.lastShot.empty : !p.ammo;
  const tough = a => a.kind === 'boss' || a.kind === 'elite';
  const tower = (c, where, match) => c.s.eng && c.s.eng.towers.find(t =>
    t.hp > 0 && (!match || match(t)) && near(c,where,t,6));
  function fix(c,t,n) {
    if (!t || t.hp >= t.maxHp) return false;
    t.hp = Math.min(t.maxHp,t.hp+n);
    return beam(c,c.p,t,'mend');
  }

  const motion = family('跑酷');
  motion('Boot','风火靴',410,'开波移速+35%，持续5秒','每波开战后，你的移动速度提高35%，持续5秒','start',0,
    c => boost(c,'speed',.35,5));
  motion('Kite','燕尾风筝',360,'起跳时拾取半径+2格','跳起超过0.12格时，自动拾取半径增加2格，持续1.2秒','jump',1.8,
    c => boost(c,'magnet',2,1.2));
  motion('Hammer','布丁锤',530,'落地打断3人0.65秒','跳起超过0.12格再落地，打断身边3格内最多3名非首领，使其停顿0.65秒','land',3,
    c => area(c,c.p,3,3,a=>stun(c,a,.65)) && ring(c,c.p,3));
  motion('Beads','计步珠',470,'每走4格装入2发','每移动4格，从当前常规枪的备弹向弹匣装入最多2发','walk',0,
    c => chamber(c,c.p.weapon,2));
  motion('Skates','燕麦轮滑',450,'跑动换弹，移速+40%','移动速度超过当前上限25%时开始换弹，移动速度提高40%，持续2秒','load',3.2,
    c => c.p.moving > .25 && boost(c,'speed',.4,2));
  motion('Scarf','追风围巾',540,'跑射使3人减速35%','速度超过当前上限85%时用枪命中，落点2格内最多3名敌人减速35%，持续1.5秒，首领减速减半','hit',2.8,
    c => c.p.moving > .85 && area(c,c.a,2,3,a=>chill(c,a,.35,1.5)) && ring(c,c.a,2));
  motion('Rotor','竹蜻蜓',620,'起跳追击18点，优先无人机','跳起超过0.12格时，攻击9格内最近的敌人，造成18点伤害。优先攻击无人机，击中无人机额外打断1秒','jump',3,
    c => {
      const b = closest(c,c.p,9,null,a=>a.kind === 'drone' ? 0 : 1);
      if (!zap(c,c.p,b,18,'pierce')) return false;
      if (b.kind === 'drone') stun(c,b,1);
      return true;
    });
  motion('Pillow','猫爪软垫',470,'落地解缓速或补3甲','跳起超过0.12格再落地，解除自身缓速。未被减速时改为恢复3点护甲','land',4.5,
    c => cleanse(c,'slow') || armor(c,3));
  motion('Ribbon','冲线绶带',510,'每走4格射速+18%','每移动4格，攻击速度提高18%，持续1.6秒','walk',3,
    c => boost(c,'haste',.18,1.6));
  motion('Tail','警觉尾巴',430,'背后受击，移速+25%','受到背后180°内的直接攻击时，自己加速25%，看得见的攻击者减速60%，均持续2秒。首领减速减半','hurt',4,
    c => {
      if (faces(c,c.a) >= 0) return false;
      if (c.api.visible(c.s.map,c.p,c.a)) chill(c,c.a,.6,2);
      return boost(c,'speed',.25,2);
    });

  const ammo = family('枪械');
  ammo('Case','双层枪袋',500,'收枪时补入半匣弹药','切换武器时，从收起的常规枪备弹中装入最多半匣子弹，向上取整','swap',2.5,
    c => chamber(c,c.r.previous,Math.ceil(mag(c.r.previous,c.p)/2)));
  ammo('Clutch','棘轮离合',520,'空匣换弹，装填速度+60%','弹匣打空后开始换弹，装填速度提高60%，持续3秒','load',3.5,
    c => !c.p.ammo && boost(c,'reload',.6,3));
  ammo('Pouch','松果弹袋',480,'缺弹时补1匣备弹','手中的常规枪没有备弹且弹匣剩余不超过2发时，获得1匣备弹','scan',Infinity,
    c => !c.p.reserve && c.p.ammo <= 2 && reserve(c,c.p.weapon,mag(c.p.weapon,c.p)));
  ammo('Fan','排气扇',540,'换弹完成，打断前方2人','换弹完成时，打断前方120°、5格内最多2名非首领，使其停顿0.7秒','loaded',2.4,
    c => area(c,c.p,5,2,a=>faces(c,a)>=.5 && stun(c,a,.7)) && ring(c,c.p,5));
  ammo('Gyro','不倒陀螺',455,'每开4枪清空连射扩散','本波用常规枪累计每开4枪，清空连射造成的额外散布，从下一枪生效','fire',0,
    c => {
      if (c.r.shots % 4) return false;
      c.p.bloom = 0;
      return true;
    });
  ammo('Satchel','快拔扣',510,'切换副枪，射速+32%','切换到副枪后，攻击速度提高32%，持续1.6秒','swap',4,
    c => c.p.weapon === c.p.slots.secondary && boost(c,'haste',.32,1.6));
  ammo('Shell','响壳花炮',620,'打空弹匣，群伤22点','射出弹匣最后1发时，身边2.5格内最多3名敌人各受22点伤害','fire',3,
    c => emptied(c.p) && area(c,c.p,2.5,3,a=>zap(c,c.p,a,22,'scatter')) && ring(c,c.p,2.5,'break'));
  ammo('Clamp','磁铁弹夹',530,'换弹完成，拾取半径+2.8格','换弹完成后，自动拾取半径增加2.8格，持续2秒','loaded',3,
    c => boost(c,'magnet',2.8,2));
  ammo('Spool','飞线绕组',590,'停火再开枪，电击28点','每波首枪或停火至少1.5秒后开枪，电击身边4格内最近1名敌人，造成28点伤害','fire',2.5,
    c => c.r.t-c.r.lastFire >= 1.5 && zap(c,c.p,closest(c,c.p,4),28));
  ammo('Clip','弹底保险',510,'末发命中，装入1发','弹匣最后1发命中时，从当前枪备弹装入1发','hit',2.2,
    c => emptied(c.p) && chamber(c,c.p.weapon,1));

  const watch = family('侦察');
  watch('Radar','兔耳雷达',650,'打断10格内蓄力者0.8秒','10格内有非首领敌人蓄力或连射时，打断其中最近1名，使其停顿0.8秒','scan',5,
    c => {
      const b = closest(c,c.p,10,a=>a.kind !== 'boss' && aiming(a));
      return stun(c,b,.8) && beam(c,c.p,b,'chain');
    });
  watch('Net','追兵网',480,'疾行兵、自爆兵减速65%','4格内出现疾行兵或自爆兵时，最近1名这类敌人减速65%，持续2.2秒','scan',3.6,
    c => {
      const b = closest(c,c.p,4,a=>a.kind === 'runner' || a.kind === 'bomber');
      return chill(c,b,.65,2.2) && ring(c,b,.7);
    });
  watch('Saw','拆盾飞锯',540,'削盾30点，自己补5甲','9格内有持盾敌人时，削减其中最近1名最多30点盾值，自己恢复5点护甲','scan',4.4,
    c => {
      const b = closest(c,c.p,9,a=>a.shield > 0);
      if (!b) return false;
      b.shield = Math.max(0,b.shield-30);
      armor(c,5);
      return beam(c,c.p,b,'scatter') && ring(c,b,.45,'shatter');
    });
  watch('Owl','巡夜小鸮',600,'背后追击16点并减速','背后180°、6格内有敌人时，最近1名敌人受16点伤害并减速40%持续1.5秒。首领减速减半','scan',3.6,
    c => {
      const b = closest(c,c.p,6,a=>faces(c,a)<0);
      if (!zap(c,c.p,b,16,'pierce')) return false;
      chill(c,b,.4,1.5);
      return true;
    });
  watch('Lamp','天台探灯',590,'站定1秒，狙击远敌25点','站定至少1秒后，7至16格内最远1名敌人受25点伤害。若非首领，再打断0.4秒','scan',4.8,
    c => {
      if (c.r.still < 1-eps) return false;
      const b = closest(c,c.p,16,a=>c.api.dist(c.p,a)>=7,(_,d)=>-d);
      if (!zap(c,c.p,b,25,'pierce')) return false;
      stun(c,b,.4);
      return true;
    });
  watch('Trap','夹心捕手',610,'对残血敌人追击32点','7格内有生命不超过上限25%的敌人时，攻击其中血量最低的1名，造成32点伤害','scan',3.4,
    c => zap(c,c.p,closest(c,c.p,7,a=>a.hp*4<=a.maxHp,a=>a.hp),32,'thorns'));
  watch('Hush','静音铃',550,'延缓敌方救治，回血6点','9格内有医疗兵时，使最近1名医疗兵开火及治疗的冷却增加1.8秒，自己回复6点生命','scan',6,
    c => {
      const b = closest(c,c.p,9,a=>a.kind === 'medic');
      if (!b) return false;
      b.cd = (b.cd || 0)+1.8;
      heal(c,6);
      return beam(c,c.p,b,'mend');
    });
  watch('Flare','解围烟弹',670,'身旁3敌，群伤15并减速','4格内至少有3名敌人时，其中最多5名敌人各受15点伤害并减速30%持续2秒。首领减速减半','scan',6,
    c => {
      if (area(c,c.p,4,3,()=>true) < 3) return false;
      area(c,c.p,4,5,a=>chill(c,a,.3,2) && zap(c,c.p,a,15,'scatter'));
      return ring(c,c.p,4,'gas');
    });
  watch('Sand','沙漏哨兵',640,'首领蓄力，移速+45%补4甲','看到12格内首领蓄力时，自己恢复4点护甲，移动速度提高45%，持续1.5秒','scan',5,
    c => {
      if (!closest(c,c.p,12,a=>a.kind === 'boss' && a.charge > 0)) return false;
      armor(c,4);
      return boost(c,'speed',.45,1.5);
    });
  watch('Prism','分光镜',630,'相邻两敌各受17点伤害','当8格内最近的敌人3格内还有你们双方都能看见的敌人时，前者与其最近的邻敌各受17点伤害','scan',4,
    c => {
      const a = closest(c,c.p,8);
      const b = a && closest(c,a,3,x=>x !== a && c.api.visible(c.s.map,c.p,x));
      return b && zap(c,c.p,a,17,'pierce') && zap(c,a,b,17,'pierce');
    });

  const guard = family('护卫');
  guard('Visor','防风面罩',495,'开镜正面受击，减伤35%','开镜时受到前方120°内的直接攻击，本次伤害降低35%','hurt',2,
    c => c.p.zoom && faces(c,c.a) >= .5 && cushion(c,.35));
  guard('Vest','排爆背心',540,'自爆减伤55%并打断近敌','被自爆兵炸到时，本次伤害降低55%，打断身边3格内最多3名非首领0.5秒','hurt',4,
    c => {
      if (c.a.kind !== 'bomber' || !cushion(c,.55)) return false;
      area(c,c.p,3,3,a=>stun(c,a,.5));
      return ring(c,c.p,3);
    });
  guard('Fist','弹簧拳套',570,'近身受击，反击24点','被2格内可见敌人直接命中时，反击该敌人24点伤害。若非首领，再打断0.55秒','hurt',3.2,
    c => {
      if (!near(c,c.p,c.a,2) || !zap(c,c.p,c.a,24,'thorns')) return false;
      stun(c,c.a,.55);
      return true;
    });
  guard('Mirror','折返小镜',605,'远处受击，反弹最多45点','被至少6格外的可见敌人直接命中时，反弹本次扣甲前伤害的2倍，最多45点','hurt',3.6,
    c => c.api.dist(c.p,c.a) >= 6 && zap(c,c.p,c.a,Math.min(45,c.amount*2),'bounce'));
  guard('Shellback','小龟壳',510,'站定连续受击，减伤40%','站定满1秒且距上次被直接命中不超过0.6秒时，本次直接伤害降低40%','hurt',1.2,
    c => c.r.still >= 1-eps && c.r.t-c.r.lastDamage <= .6+eps && cushion(c,.4));
  guard('Whistle','空袭哨',510,'空中受击，敌群减速45%','离地至少0.12格时受到直接攻击，若看得见攻击者，使其2格内最多4名敌人减速45%持续2秒。首领减速减半','hurt',3.6,
    c => c.p.jump >= .12 && c.api.visible(c.s.map,c.p,c.a) &&
      area(c,c.a,2,4,a=>chill(c,a,.45,2)) && ring(c,c.a,2));
  guard('Tin','罐头盔',480,'换弹受击，减伤25%并快装','换弹时被直接命中，本次伤害降低25%，装填速度提高75%持续2秒','hurt',4,
    c => c.p.reload && cushion(c,.25) && boost(c,'reload',.75,2));
  guard('Spikes','刺猬护腕',595,'无甲受击，反击4人各13点','没有护甲时受到直接攻击，反击周围4格内最多4名敌人，各造成13点伤害','hurt',4.6,
    c => !c.p.armor && area(c,c.p,4,4,a=>zap(c,c.p,a,13,'thorns')) && ring(c,c.p,4,'break'));
  guard('Crab','铁钳护符',525,'受重击，敌人出手延后1.5秒','受到扣甲前至少12点直接伤害时，使可见的非首领攻击者剩余攻击冷却增加1.5秒','hurt',5,
    c => {
      const a = c.a;
      if (c.amount < 12 || !hostile(c,a) || a.kind === 'boss' || !c.api.visible(c.s.map,c.p,a)) return false;
      a.cd = (a.cd || 0) + 1.5;
      return beam(c,c.p,a,'thorns');
    });
  guard('Float','九命浮圈',860,'每波抵消1次致命直击','当本次直接伤害扣除护甲后足以致命时，完全抵消这次攻击。不能阻止后续燃烧或中毒','hurt',Infinity,
    c => {
      if (c.amount-Math.min(c.p.armor,Math.ceil(c.amount*.7)) < c.p.hp) return false;
      c.amount = 0;
      return ring(c,c.p,.7,'aegis');
    });

  const aid = family('救护');
  aid('Soda','灭火汽水',440,'灭火后射速+25%','自己燃烧时自动灭火，攻击速度提高25%，持续2秒','scan',5,
    c => cleanse(c,'burn') && boost(c,'haste',.25,2));
  aid('Filter','薄荷滤芯',470,'解毒后身边3人减速50%','自己中毒时自动解毒，并使身边3格内最多3名敌人减速50%持续2秒。首领减速减半','scan',5,
    c => {
      if (!cleanse(c,'poison')) return false;
      area(c,c.p,3,3,a=>chill(c,a,.5,2));
      return ring(c,c.p,3,'gas');
    });
  aid('Mug','热可可',410,'解缓速，回复8点生命','自己被减速时自动解除缓速，并回复8点生命','scan',6,
    c => {
      if (!cleanse(c,'slow')) return false;
      heal(c,8);
      return true;
    });
  aid('Donut','急救甜圈',680,'生命≤30%时回血24点','生命不超过上限30%时，立即回复24点生命','scan',Infinity,
    c => c.p.hp <= c.p.maxHp*.3 && heal(c,24));
  aid('Tent','野餐小帐',520,'站定停火，回6血和2甲','站定和停火都满2秒时，回复6点生命和2点护甲','scan',5,
    c => {
      if (c.r.still < 2-eps || c.r.t-c.r.lastFire < 2-eps) return false;
      const h = heal(c,6);
      return armor(c,2) || h;
    });
  aid('Dagger','采药小刀',520,'持刀每走4格回血7点','持刀每移动4格回复7点生命。切换到其他武器时暂停累计','bladeWalk',3.6,
    c => heal(c,7));
  aid('Heart','金属心脏',500,'低血时消耗5甲回14血','生命低于上限50%且护甲至少10点时，消耗5点护甲，回复14点生命','scan',7,
    c => {
      if (c.p.hp*2 >= c.p.maxHp || c.p.armor < 10) return false;
      c.p.armor -= 5;
      return heal(c,14);
    });
  aid('Box','便当盒',470,'每击败3人掉鱼，回血10点','本波每击败3名敌人，在第3名敌人的位置留下小鱼干。7秒内拾取回复10点生命','kill',0,
    c => {
      if (c.r.kills % 3) return false;
      c.s.drops.push({kind:'fish',x:c.a.x,y:c.a.y,life:7,heal:10,gadget:true});
      return true;
    });
  aid('Straw','反击吸管',560,'受击后命中，最多回10血','受直接攻击后1.5秒内用枪命中，按首个目标所受本枪直接伤害的20%回血，四舍五入，最少1点、最多10点','hit',3,
    c => c.r.t-c.r.lastDamage <= 1.5+eps && heal(c,Math.min(10,Math.max(1,Math.round(c.amount*.2)))));
  aid('Seal','无伤印章',560,'满血换好弹，补7甲','换弹完成时若自己满血，恢复7点护甲','loaded',5,
    c => c.p.hp === c.p.maxHp && armor(c,7));

  const tech = family('工事');
  tech('Drill','发条钻头',490,'每次开火造塔快0.25秒','有地面塔等待建造时，用常规枪开火使下一座塔的建造时间缩短0.25秒','fire',.4,
    c => {
      const e = c.s.eng;
      if (!e || !e.queue.length || !(e.buildCd > 0)) return false;
      e.buildCd = Math.max(0,e.buildCd-.25);
      return true;
    });
  tech('Tape','强力胶卷',465,'换弹修塔20点或补3甲','换弹完成时，为6格内1座可见受损炮塔恢复20点耐久。没有可修的塔时恢复3点护甲','loaded',3,
    c => fix(c,tower(c,c.p,t=>t.hp<t.maxHp),20) || armor(c,3));
  tech('Relay','双猫电台',600,'命中后炮塔补射20点','枪弹命中后敌人仍存活时，若它6格内有看得见它的炮塔，其中1座补射20点伤害','hit',1.8,
    c => {
      const t = tower(c,c.a);
      return t && zap(c,t,c.a,20,'pierce');
    });
  tech('Battery','并联电容',490,'击败后护盾快2秒或补2甲','击败敌人使折光盾冷却缩短2秒。没有折光盾或已就绪时，改为恢复2点护甲','kill',1.4,
    c => {
      const e = c.s.eng;
      if (!e || !e.aegisCd) return armor(c,2);
      e.aegisCd = Math.max(0,e.aegisCd-2);
      return ring(c,c.p,.7,'battery');
    });
  tech('Caltrop','冰钉地垫',520,'地雷旁3人减速55%','已就绪的地雷2.5格内有敌人时，使其中最多3人减速55%持续2秒。首领减速减半，不消耗地雷','scan',4,
    c => c.s.eng && c.s.eng.mines.some(m=>!m.arm && area(c,m,2.5,3,a=>chill(c,a,.55,2)) && ring(c,m,2.5)));
  tech('Horn','守塔喇叭',530,'炮塔3格内射速+16%','3格内有可见炮塔时，攻击速度提高16%，持续1秒。留在范围内可刷新，离开后最多保留1秒','scan',.8,
    c => tower(c,c.p,t=>c.api.dist(c.p,t)<=3) && boost(c,'haste',.16,1));
  tech('Beacon','急救信标',580,'生命低于60%时催促治疗','生命低于上限60%时，让6格内能治疗你的1座医疗塔立即结束冷却。没有合适的塔时，回复4点生命','scan',5,
    c => {
      if (c.p.hp >= c.p.maxHp*.6) return false;
      const t = tower(c,c.p,a=>a.kind === 'medic' && a.cd > 0 && a.range >= c.api.dist(c.p,a));
      if (!t) return heal(c,4);
      t.cd = 0;
      return beam(c,c.p,t,'mend');
    });
  tech('Plug','浮炮插头',540,'换弹时浮游炮补射28点','开始换弹时，浮游炮攻击它8格内最近1名敌人，造成28点伤害。没有浮游炮时，自己攻击4格内最近1名敌人，造成14点伤害','load',2.6,
    c => {
      const o = c.s.eng && c.s.eng.orbiter;
      return o ? zap(c,o,closest(c,o,8),28,'bounce') : zap(c,c.p,closest(c,c.p,4),14,'bounce');
    });
  tech('Alarm','反拆警报',525,'塔受击，打断周围3人1秒','炮塔受击闪光时，打断该塔3格内最多3名非首领，使其停顿1秒','alarm',4,
    c => c.s.eng && c.s.eng.towers.some(t=>t.hp > 0 && t.flash > 0 &&
      area(c,t,3,3,a=>stun(c,a,1)) && ring(c,t,3)));
  tech('Gauge','压力仪',570,'受击时脉冲快2秒或减速','受到直接攻击时，脉冲环冷却缩短2秒。若无脉冲环或已就绪，则3格内最近1名敌人减速45%持续1.8秒，首领减速减半','hurt',3,
    c => {
      const e = c.s.eng;
      if (!e || !e.pulseCd) return chill(c,closest(c,c.p,3),.45,1.8);
      e.pulseCd = Math.max(0,e.pulseCd-2);
      return ring(c,c.p,.8);
    });

  const hunt = family('捕猎');
  hunt('Hook','回旋钩',545,'换目标，追击旧敌20点','1.4秒内先后用枪打中不同敌人时，若上一名敌人仍在10格内且可见，追击它20点伤害','hit',1.8,
    c => {
      const a = c.r.marked;
      return c.r.t-c.r.lastHit <= 1.4+eps && a && a !== c.a && near(c,c.p,a,10) && zap(c,c.p,a,20,'bounce');
    });
  hunt('Dart','追尾飞镖',610,'连中同敌，最多追加22点','1秒内连续两次枪弹命中同一敌人，追加这枪直接伤害的15%，四舍五入，最少5点、最多22点','hit',.9,
    c => c.r.marked === c.a && c.r.t-c.r.lastHit <= 1+eps &&
      zap(c,c.p,c.a,Math.max(5,Math.min(22,Math.round(c.amount*.15))),'pierce'));
  hunt('Fang','乳牙项链',570,'近身击败，回9血或补5甲','击败2格内可见敌人时回复9点生命。满血时改为恢复5点护甲','kill',2.8,
    c => near(c,c.p,c.a,2) && (heal(c,9) || armor(c,5)));
  hunt('Drum','连捷小鼓',580,'2秒双杀，移速射速+22%','2秒内击败2名敌人时，移动速度和攻击速度都提高22%，持续2.4秒','kill',4,
    c => c.r.t-c.r.lastKill <= 2+eps && boost(c,'speed',.22,2.4) && boost(c,'haste',.22,2.4));
  hunt('Dice','六面骰',515,'命中掷骰，追加4至30点','枪弹命中后敌人仍存活时掷骰。1至5点追加点数×4的伤害，6点追加30点伤害并打断非首领0.5秒','hit',2,
    c => {
      if (!hostile(c,c.a)) return false;
      const n = roll(c,6)+1;
      if (n === 6) stun(c,c.a,.5);
      return zap(c,c.p,c.a,n === 6 ? 30 : n*4,'scatter');
    });
  hunt('Anvil','破阵铁砧',680,'打二阶段首领追加85点','枪弹命中第二阶段首领时追加85点伤害，命中生命不超过上限50%的精英时追加40点伤害','hit',5,
    c => (c.a.stage === 2 || c.a.kind === 'elite' && c.a.hp*2 <= c.a.maxHp) &&
      zap(c,c.p,c.a,c.a.kind === 'boss' ? 85 : 40,'thorns'));
  hunt('Pin','猎手胸针',550,'击败强敌，装弹并快装','击败精英或首领时，从备弹尽量装满手中常规枪的弹匣，装填速度提高40%，持续3秒','kill',3,
    c => {
      if (!tough(c.a)) return false;
      chamber(c,c.p.weapon,mag(c.p.weapon,c.p));
      return boost(c,'reload',.4,3);
    });
  hunt('Mask','狐狸面具',545,'爆头或击中无人机，打断邻敌','枪弹命中头部或无人机机体时，打断目标3格内最近的另1名非首领，使其停顿0.9秒','hit',2.4,
    c => {
      if (!c.p.lastShot || !['head','hull'].includes(c.p.lastShot.zone)) return false;
      const b = closest(c,c.a,3,a=>a !== c.a && a.kind !== 'boss');
      return stun(c,b,.9) && beam(c,c.a,b,'bounce');
    });
  hunt('Bola','绊脚锁',480,'打脚减速65%，可打断蓄力','枪弹命中脚部时，敌人减速65%持续2秒，首领减速减半。若非首领正在蓄力或连射，再打断0.4秒','hit',2.2,
    c => {
      if (!c.p.lastShot || c.p.lastShot.zone !== 'feet' || !chill(c,c.a,.65,2)) return false;
      if (aiming(c.a)) stun(c,c.a,.4);
      return ring(c,c.a,.65);
    });
  hunt('Dynamite','礼花桶',660,'击败后溅射3人，各伤20点','击败敌人时，它2.4格内最多3名敌人各受20点伤害。此伤害不会再次触发道具','kill',2.6,
    c => area(c,c.a,2.4,3,a=>zap(c,c.a,a,20,'scatter')) && ring(c,c.a,2.4,'break'));

  const supply = family('补给');
  supply('Pig','小猪钱罐',400,'首次击败额外获45金币','持有后，每波首次击败额外获得45金币。清图炸弹和道具连锁击败不计','kill',Infinity,
    c => {
      c.p.money += 45;
      return ring(c,c.a,.5,'shatter');
    });
  supply('Wallet','零钱袋',480,'开波缺钱，获70金币和4甲','每波开战时若金币不足150，立即获得70金币和4点护甲','start',0,
    c => {
      if (c.p.money >= 150) return false;
      c.p.money += 70;
      armor(c,4);
      return true;
    });
  supply('Train','补给列车',530,'开波主副枪各补半匣备弹','每波开战时，已装备的常规主枪和副枪各获得半匣备弹，向上取整','start',0,
    c => {
      const {primary,secondary} = c.p.slots;
      const any = reserve(c,primary,Math.ceil(mag(primary,c.p)/2));
      return reserve(c,secondary,Math.ceil(mag(secondary,c.p)/2)) || any;
    });
  supply('Parcel','接力邮包',435,'命中后替另一把枪装3发','用主枪命中就为副枪装弹，副枪命中则为主枪装弹。从对应备弹装入最多3发','hit',1.5,
    c => chamber(c,c.p.weapon === c.p.slots.primary ? c.p.slots.secondary : c.p.slots.primary,3));
  supply('Tag','悬赏猫牌',520,'远距击败，额外获25金币','击败距离至少8格的敌人时，额外获得25金币','kill',0,
    c => {
      if (c.api.dist(c.p,c.a) < 8) return false;
      c.p.money += 25;
      return ring(c,c.a,.6,'shatter');
    },null,null,3);
  supply('Lottery','扭蛋机',590,'开波随机领钱、护甲或备弹','开战时等概率获得50金币、8点护甲或副枪1匣备弹。抽到无法使用的奖励时改领50金币','start',0,
    c => {
      const prize = roll(c,3), id = c.p.slots.secondary;
      if ((prize === 1 && armor(c,8)) || (prize === 2 && reserve(c,id,mag(id,c.p)))) return true;
      c.p.money += 50;
      return true;
    });
  supply('Clock','倒拨时钟',580,'时停延长1.5秒','本波首次检测到时停时，冻结敌人的时间延长1.5秒','scan',Infinity,
    c => {
      if (!(c.s.freeze > 0)) return false;
      c.s.freeze += 1.5;
      return ring(c,c.p,.8);
    });
  supply('Icebox','保鲜冰柜',360,'弹药包和小鱼干多留8秒','地图上的弹药包和小鱼干保留时间增加8秒，每件掉落只延长1次','scan',0,
    c => {
      let saved = false;
      for (const d of c.s.drops) {
        if (d.chilled || d.life <= 0 || (d.kind !== 'ammo' && d.kind !== 'fish')) continue;
        d.life += 8;
        d.chilled = saved = true;
      }
      return saved;
    });
  supply('Rod','磁力钓竿',550,'6格内拉回1份补给','将距离超过1.08格、不超过6格的1包可见弹药或缺血时的1条小鱼干拉到脚下，按正常规则拾取','scan',4,
    c => {
      const d = c.s.drops.find(x=>x.life > 0 && (x.kind === 'ammo' || x.kind === 'fish' && c.p.hp < c.p.maxHp)
        && c.api.dist(c.p,x) > 1.08 && near(c,c.p,x,6));
      if (!d) return false;
      beam(c,c.p,d,'mend');
      d.x = c.p.x; d.y = c.p.y;
      return true;
    });
  supply('Radio','空投电台',680,'本波第5次击败空投弹药','本波第5次击败敌人时，脚下掉落1包普通弹药，保留18秒','kill',Infinity,
    c => {
      if (c.r.kills !== 5) return false;
      c.s.drops.push({kind:'ammo',x:c.p.x,y:c.p.y,life:18});
      return ring(c,c.p,1,'battery');
    });

  const combo = family('共鸣');
  combo('Coal','余烬小炉',550,'击败燃烧敌人，群伤12点','击败燃烧的敌人时，它2.5格内最多3名敌人各受12点伤害并燃烧2秒。持续伤害取决于燃烧强化等级','kill',3,
    c => c.a.burn > 0 && area(c,c.a,2.5,3,a=>{
      a.burn = Math.max(a.burn || 0,2);
      return zap(c,c.a,a,12,'scatter');
    }) && ring(c,c.a,2.5,'break'));
  combo('Vial','化学雪瓶',490,'命中毒敌，减速55%回4血','枪弹命中中毒或受酸蚀的存活敌人时，使其减速55%持续2秒，首领减速减半，自己回复4点生命','hit',3.6,
    c => {
      if (!(c.a.poison > 0 || c.a.acid > 0) || !chill(c,c.a,.55,2)) return false;
      heal(c,4);
      return ring(c,c.a,.55);
    });
  combo('Pick','碎冰镐',600,'打减速敌人，溅射14点','枪弹命中减速敌人时，追加14点伤害。它3格内最近的另一名敌人也受14点伤害','hit',2.2,
    c => {
      if (!cooled(c.a)) return false;
      const b = closest(c,c.a,3,a=>a !== c.a);
      const struck = zap(c,c.p,c.a,14,'pierce');
      return zap(c,c.a,b,14,'scatter') || struck;
    });
  combo('Snowman','冰雕雪人',590,'时停期间命中，群伤25点','时停期间用枪命中，落点3格内最多4名敌人各受25点伤害','hit',1.8,
    c => c.s.freeze > 0 && area(c,c.a,3,4,a=>zap(c,c.a,a,25)) && ring(c,c.a,3));
  combo('Key','干扰钥匙',495,'打停顿敌人，补2发并装弹','枪弹命中被打断的敌人时，当前常规枪获得2发备弹，并从备弹立即装入最多2发','hit',2,
    c => {
      if (!(c.a.jammed > 0) || !reserve(c,c.p.weapon,2)) return false;
      chamber(c,c.p.weapon,2);
      return true;
    });
  combo('Bell','回音风铃',500,'易伤延长1.5秒，补4甲','枪弹命中带有易伤标记的存活敌人时，其每个标记延长1.5秒，剩余最多4秒，自己恢复4点护甲','hit',3,
    c => {
      if (!(c.a.bell > 0) || !hostile(c,c.a)) return false;
      window.Rogue.extendMark(c.a);
      armor(c,4);
      return ring(c,c.a,.65);
    });
  combo('Crown','星星发卡',570,'天赋触发时装填速度+45%','用枪命中并触发至少1项射击天赋时，装填速度提高45%，持续3秒','hit',2,
    c => c.p.lastShot && c.p.lastShot.talent && boost(c,'reload',.45,3));
  combo('Comet','暴击彗星',610,'暴击追击邻敌28点','枪弹暴击时，从落点追击5格内另1名敌人，造成28点伤害，优先追击精英和首领','hit',2.6,
    c => c.p.lastShot && c.p.lastShot.crit &&
      zap(c,c.a,closest(c,c.a,5,a=>a!==c.a,a=>tough(a) ? 0 : 1),28,'bounce'));
  combo('Cheese','夹心奶酪',500,'持刀击败，主副枪各补1/3匣','手持近战武器时击败敌人，已装备的常规主枪和副枪各从备弹装入最多1/3匣，向上取整','kill',2.6,
    c => {
      if (c.p.weapon !== c.p.slots.melee) return false;
      const {primary,secondary} = c.p.slots;
      const any = chamber(c,primary,Math.ceil(mag(primary,c.p)/3));
      return chamber(c,secondary,Math.ceil(mag(secondary,c.p)/3)) || any;
    });
  combo('Baton','星光魔棒',630,'追击异常强敌，伤36或54点','攻击7格内最近的减速、易伤或被酸蚀的精英或首领，造成36点伤害。它6格内有可见炮塔时改为54点','scan',4,
    c => {
      const a = closest(c,c.p,7,b=>tough(b) && (cooled(b) || b.bell > 0 || b.acid > 0));
      if (!a) return false;
      const t = tower(c,a);
      return zap(c,t || c.p,a,t ? 54 : 36,'pierce');
    });

  // 1.7 组合道具。延迟队列只存短寿命数据，不保存回调或计时器，停表、重开由战斗时钟统一管理。
  const conditions = Object.create(null), effects = Object.create(null);
  function effect(key, name, price, desc, detail, cd, act, limit) {
    effects[key] = {name,price,desc,detail,cd,act,limit};
  }
  function series(familyName,key,name,event,brief,when,price,test,selection) {
    const add = family(familyName), gate = {key};
    conditions[key] = test;
    for (const part of selection.split(' ')) {
      const f = effects[part];
      add(key+part,name+f.name,price+f.price,brief+'，'+f.desc,when+'时，'+f.detail,
        event,key==='Start' || key==='First' ? Infinity : f.cd,f.act,gate,part,f.limit);
    }
  }
  // 点位装置从落点查墙。随身效果每次取当前玩家位置。追踪攻击每次都重新验距和验活。
  function schedule(c,key,gap,left,anchor) {
    c.r.jobs.push({key,gap,left,anchor,next:c.r.t+gap});
    return true;
  }
  const pulseActs = {
    Swarm(c) {
      zap(c,c.p,closest(c,c.p,8),28,'pierce');
    },
    Spikes(c,point) {
      area(c,point,3,3,a=>zap(c,point,a,26,'thorns'));
      ring(c,point,3,'break');
    },
    Orbit(c) {
      area(c,c.p,2.8,3,a=>zap(c,c.p,a,20,'scatter'));
      ring(c,c.p,2.8);
    },
    Storm(c,point) {
      area(c,point,2.5,4,a=>zap(c,point,a,55));
      ring(c,point,2.5,'break');
    },
    Return(c,a) {
      if (hostile(c,a) && c.api.dist(c.p,a) <= 8) zap(c,c.p,a,50,'bounce');
    },
    Vial(c) { heal(c,4); }
  };
  function pulses(s,r,api) {
    r.busy = true;
    try {
      const c = {s,r,api,p:s.player};
      for (let i=0;i<r.jobs.length;) {
        const job = r.jobs[i];
        if (job.next > r.t + eps) { i++; continue; }
        pulseActs[job.key](c,job.anchor);
        if (--job.left) { job.next += job.gap; i++; }
        else r.jobs.splice(i,1);
      }
    } finally { r.busy = false; }
  }

  effect('Chain','电链',690,'电击3人，首跳48点','从8格内最近敌人开始，向4格内最近的新敌人再跳2次，依次造成48、32、20点伤害',4.6,
    c => {
      let from = c.p;
      const struck = [];
      for (const n of [48,32,20]) {
        const a = closest(c,from,struck.length ? 4 : 8,b=>!struck.includes(b));
        if (!zap(c,from,a,n)) break;
        struck.push(a);
        from = a;
      }
      return !!struck.length;
    });
  effect('Darts','双镖',560,'远近两敌各伤38点','攻击9格内最近和最远的敌人，各造成38点伤害。只有1人时只攻击1次',3.2,
    c => {
      const a = closest(c,c.p,9);
      if (!a) return false;
      const b = closest(c,c.p,9,v=>v!==a,(_,d)=>-d);
      zap(c,c.p,a,38,'pierce');
      zap(c,c.p,b,38,'pierce');
      return true;
    });
  effect('Saw','飞锯',620,'前方群伤32并打断','前方120°、5格内最多3名敌人各受32点伤害，并打断非首领0.4秒',4,
    c => area(c,c.p,5,3,a=>{
      if (faces(c,a) < .5 || !zap(c,c.p,a,32,'scatter')) return false;
      stun(c,a,.4);
      return true;
    }));
  effect('Wheel','飞轮',550,'追击44点并减速','攻击8格内最近敌人，优先背后。造成44点伤害并减速55%持续2秒，首领减速减半',3.5,
    c => {
      const a = closest(c,c.p,8,null,b=>faces(c,b)<0 ? 0 : 1);
      return chill(c,a,.55,2) && zap(c,c.p,a,44,'bounce');
    });
  effect('Maul','战锤',710,'重击高血敌至多100点','攻击9格内当前生命值最高的敌人，造成32点伤害和其生命上限的4%伤害，合计最多100点',4.2,
    c => {
      const a = closest(c,c.p,9,null,b=>-b.hp);
      return a && zap(c,c.p,a,Math.min(100,32+Math.round(a.maxHp*.04)),'thorns');
    });
  effect('Falcon','猎隼',640,'追击60点，击败回5血','追击9格内生命值最低的敌人，造成60点伤害。此击击败它就回复5点生命',3.8,
    c => {
      const a = closest(c,c.p,9,null,b=>b.hp);
      if (!zap(c,c.p,a,60,'pierce')) return false;
      if (a.dead) heal(c,5);
      return true;
    });
  effect('File','钢锉',520,'削盾45点或伤44点','攻击8格内最近的持盾敌人，削盾45点，造成30点伤害。无盾则攻击最近敌人44点',3.2,
    c => {
      const a = closest(c,c.p,8,null,b=>b.shield>0 ? 0 : 1);
      if (!a) return false;
      const shield = a.shield > 0;
      if (shield) a.shield = Math.max(0,a.shield-45);
      return zap(c,c.p,a,shield ? 30 : 44,'scatter');
    });
  effect('Lance','光矛',650,'狙击远敌50点','14格内最远敌人受50点伤害。距离至少7格且不是首领时，再打断0.6秒',3.8,
    c => {
      const a = closest(c,c.p,14,null,(_,d)=>-d);
      if (!zap(c,c.p,a,50,'pierce')) return false;
      if (c.api.dist(c.p,a) >= 7) stun(c,a,.6);
      return true;
    });
  effect('Snow','冰花',580,'群体减速50%并碎冰','5格内最多4名敌人减速50%持续2秒，首领减速减半。原本已减速者各受32点伤害',4,
    c => area(c,c.p,5,4,a=>{
      if (cooled(a)) zap(c,c.p,a,32,'scatter');
      chill(c,a,.5,2);
      return true;
    }) && ring(c,c.p,5));
  effect('Chime','铜钟',570,'打断2人1秒','打断7格内最近2名非首领，使其停顿1秒。优先选择正在蓄力或连射的目标',4.8,
    c => {
      let first;
      for (let i=0;i<2;i++) {
        const a = closest(c,c.p,7,b=>b!==first && b.kind!=='boss',b=>aiming(b) ? 0 : 1);
        if (!stun(c,a,1)) break;
        beam(c,c.p,a,'chain');
        first = a;
      }
      return !!first;
    });
  effect('Swarm','飞蜂',650,'追击3次，每次28点','立即、0.4秒后和0.8秒后分别攻击8格内最近的敌人，每次造成28点伤害，每次重新选敌',4.4,
    c => {
      pulseActs.Swarm(c);
      return schedule(c,'Swarm',.4,2);
    });
  effect('Spikes','地刺',580,'地刺3次，每次26点','在脚下设地刺，1、2、3秒后分别刺击原处3格内最多3名敌人，每人每次受26点伤害',5.5,
    c => {
      ring(c,c.p,3,'break');
      return schedule(c,'Spikes',1,3,{x:c.p.x,y:c.p.y});
    });
  effect('Orbit','火环',660,'火环4轮，每轮20点','立即释放跟随自己的火环，每0.6秒对身边2.8格内最多3名敌人各造成20点伤害，共4轮',5,
    c => {
      pulseActs.Orbit(c);
      return schedule(c,'Orbit',.6,3);
    });
  effect('Storm','雷云',620,'定点落雷，各伤55点','锁定10格内最近敌人脚下，0.8秒后对原地2.5格内最多4名敌人各造成55点伤害',4.6,
    c => {
      const a = closest(c,c.p,10);
      if (!a) return false;
      ring(c,a,2.5);
      return schedule(c,'Storm',.8,1,{x:a.x,y:a.y});
    });
  effect('Return','回刃',590,'先伤30点，1秒后再伤50点','对8格内最近的敌人造成30点伤害。1秒后若它仍在8格内且可见，再造成50点伤害',3.8,
    c => {
      const a = closest(c,c.p,8);
      if (!zap(c,c.p,a,30,'bounce')) return false;
      return a.dead || schedule(c,'Return',1,1,a);
    });

  effect('Ward','月盾',650,'下次直击减伤40%','4秒内下一次直接伤害降低40%。月盾最多保留1层，道具合计减伤上限60%',5.4,
    c => {
      c.r.ward = c.r.t+4;
      return ring(c,c.p,.7,'aegis');
    });
  effect('Drum','战鼓',570,'清空后坐，射速+20%','立即清空连射造成的额外散布，攻击速度提高20%持续2.5秒',4.5,
    c => {
      c.p.bloom = 0;
      return boost(c,'haste',.2,2.5);
    });
  effect('Wing','羽翼',540,'移速+30%，装填+25%','移动速度提高30%，装填速度提高25%，均持续2.5秒',4.5,
    c => boost(c,'speed',.3,2.5) && boost(c,'reload',.25,2.5));
  effect('Tonic','药水',580,'解异常回7血或回血补甲','按燃烧、中毒、缓速的顺序解除首种异常并回复7点生命。没有异常则回复4点生命和2点护甲',5,
    c => {
      if (cleanse(c,'burn') || cleanse(c,'poison') || cleanse(c,'slow')) {
        heal(c,7);
        return true;
      }
      const h = heal(c,4);
      return armor(c,2) || h;
    });
  effect('Vial','注剂',620,'分3次，共回血12点','立即、1秒后和2秒后各回复4点生命，共最多12点。满血时跳过该次治疗',6,
    c => {
      pulseActs.Vial(c);
      return schedule(c,'Vial',1,2);
    });
  effect('Plate','护板',570,'补6甲，溢出转为生命','恢复6点护甲，护甲上限50点，超出上限的部分等量回复生命',5,
    c => {
      const extra = Math.max(0,c.p.armor-44), gained = armor(c,6);
      return extra && heal(c,extra) || gained;
    });
  effect('Magnet','磁石',480,'拾取半径+3格并拉补给','拾取半径增加3格持续3秒，并拉回7格内可见的1包弹药或缺血时的1条小鱼干',4,
    c => {
      const d = c.s.drops.find(x=>x.life > 0 && (x.kind==='ammo' || x.kind==='fish' && c.p.hp<c.p.maxHp)
        && near(c,c.p,x,7));
      if (d) {
        beam(c,c.p,d,'mend');
        d.x = c.p.x;
        d.y = c.p.y;
      }
      return boost(c,'magnet',3,3);
    });
  effect('Clip','弹夹',530,'主副枪各装1/4匣','已装备的常规主枪和副枪各从备弹装入最多1/4匣，向上取整',3.6,
    c => {
      const {primary,secondary} = c.p.slots;
      const done = chamber(c,primary,Math.ceil(mag(primary,c.p)/4));
      return chamber(c,secondary,Math.ceil(mag(secondary,c.p)/4)) || done;
    });
  effect('Pack','弹包',500,'主副枪补5和3发备弹','已装备的常规主枪获得5发备弹，副枪获得3发备弹，再各从备弹装入最多1发',4.2,
    c => {
      const {primary,secondary} = c.p.slots;
      const first = reserve(c,primary,5), second = reserve(c,secondary,3);
      if (first) chamber(c,primary,1);
      if (second) chamber(c,secondary,1);
      return first || second;
    });
  effect('Coin','钱袋',480,'获得25金币','立即获得25金币',6,
    c => {
      c.p.money += 25;
      return ring(c,c.p,.65,'shatter');
    },3);
  effect('Fish','鱼篓',530,'掉落小鱼干，回血12点','自己脚下掉落1条小鱼干。12秒内拾取回复12点生命，满血不捡',6,
    c => {
      c.s.drops.push({kind:'fish',x:c.p.x,y:c.p.y,life:12,heal:12,gadget:true});
      return true;
    },3);
  effect('Tool','钳子',570,'修塔24点或补4甲','为6格内1座可见受损塔恢复24点耐久并清空攻击冷却。没有可修的塔则恢复4点护甲',4.4,
    c => {
      const t = tower(c,c.p,x=>x.hp<x.maxHp);
      if (!fix(c,t,24)) return armor(c,4);
      t.cd = 0;
      return true;
    });
  const devices = ['aegisCd','pulseCd','serumCd','mineCd','batteryCd','harpoonCd','repairCd','buildCd'];
  effect('Cell','电池',560,'装置快2秒或移速+25%','工程装置或建塔中最长的剩余冷却缩短2秒，不含炮塔射击与浮游炮。全就绪时移速提高25%持续2秒',4,
    c => {
      const e = c.s.eng;
      let chosen = '', high = 0;
      if (e) for (const key of devices) {
        if (e[key] > high) { chosen = key; high = e[key]; }
      }
      if (!chosen) return boost(c,'speed',.25,2);
      e[chosen] = Math.max(0,high-2);
      return ring(c,c.p,.6,'battery');
    });
  effect('Scout','风筝',610,'攻击远程兵40点','攻击12格内最近1名敌人，造成40点伤害。优先攻击无人机和狙击兵，击中这两类再打断1秒',3.8,
    c => {
      const priority = a=>a.kind==='drone' || a.kind==='sniper';
      const a = closest(c,c.p,12,null,b=>priority(b) ? 0 : 1);
      if (!zap(c,c.p,a,40,'pierce')) return false;
      if (priority(a)) stun(c,a,1);
      return true;
    });
  effect('Burst','爆竹',640,'引爆近敌，群伤35点','在8格内最近的敌人处引爆，对落点2.2格内最多3名敌人各造成35点伤害',4.4,
    c => {
      const a = closest(c,c.p,8);
      return a && area(c,a,2.2,3,b=>zap(c,a,b,35,'scatter')) && ring(c,a,2.2,'break');
    });
  effect('Fang','獠牙',640,'追击46点，最多回7血','攻击4格内最近的敌人，造成46点伤害。敌人每实际损失6点生命，自己回复1点，最多回复7点',4.5,
    c => {
      const a = closest(c,c.p,4);
      if (!a) return false;
      const hp = a.hp;
      if (!zap(c,c.p,a,46,'thorns')) return false;
      const n = Math.min(7,Math.floor((hp-a.hp)/6));
      if (n > 0) heal(c,n);
      return true;
    });
  effect('Needle','穿针',630,'直线贯穿，每人受36点','瞄准8格内最近敌人，沿直线穿刺12格。距中线0.6格内最多3名敌人各受36点伤害',4,
    c => {
      const a = closest(c,c.p,8);
      if (!a) return false;
      const angle = c.api.angle(c.p,a), dx = Math.cos(angle), dy = Math.sin(angle);
      zap(c,c.p,a,36,'pierce');
      area(c,c.p,12,2,b=>{
        const x = b.x-c.p.x, y = b.y-c.p.y;
        return b !== a && x*dx+y*dy>0 && Math.abs(y*dx-x*dy)<=.6 && zap(c,c.p,b,36,'pierce');
      });
      return true;
    });

  // 同族内名称前两字描述启动方式，后两字描述物件。按玩法挑选适用组合，避免空匣配单纯扩容等无收益搭配。
  const every = () => true;
  series('跑酷','Vault','跃步','jump','跑跳','移速达到当前上限50%且跳起超过0.12格',-10,
    c=>c.p.moving>=.5,'Chain Wheel Lance Swarm Spikes Ward Wing Plate Tool Needle');
  series('跑酷','Air','空袭','hit','空中命中','离地至少0.12格并用枪命中',-60,
    c=>c.p.jump>=.12,'Darts Maul Falcon Storm Return Drum Tonic Clip Coin Burst');
  series('跑酷','Sprint','疾跑','walk','快跑4格','每累计移动4格且此刻速度达到当前上限70%',30,
    c=>c.p.moving>=.7,'Saw Wheel Snow Spikes Orbit Ward Vial Magnet Cell Fang');
  series('跑酷','Blade','刀客','bladeWalk','持刀走4格','持刀每累计移动4格',-50,
    every,'Maul Falcon Chime Spikes Orbit Wing Plate Clip Pack Fang');
  series('跑酷','Brake','急停','brake','跑后急停','连续移动至少0.8秒后停步',10,
    every,'Chain File Lance Snow Swarm Storm Drum Tonic Magnet Scout');

  series('枪械','Draw','快拔','swap','切换到枪','切换到任一常规枪',10,
    c=>mag(c.p.weapon,c.p)>0,'Saw Wheel Chime Return Ward Drum Clip Cell Burst Needle');
  series('枪械','Focus','开镜','focus','开镜0.6秒','每次使用常规枪连续开镜首次满0.6秒',20,
    every,'Darts Maul File Lance Swarm Storm Ward Plate Scout Needle');
  series('枪械','Spare','留弹','load','留弹换匣','弹匣还剩子弹就开始换弹',-20,
    c=>c.p.ammo>0,'Chain Wheel Chime Spikes Return Wing Tonic Fish Tool Cell');
  series('枪械','Refill','空仓','loaded','空匣换好','从空弹匣开始装填并完成换弹',-40,
    c=>c.r.dry,'Saw Snow Swarm Orbit Drum Vial Magnet Pack Coin Burst');
  series('枪械','Burst','五响','fire','每开5枪','本波常规枪累计每开5枪',50,
    c=>c.r.shots%5===0,'Darts File Falcon Return Drum Vial Clip Pack Cell Needle');

  series('侦察','Flank','后卫','scan','背后有敌','背后180°、7格内有可见敌人',-10,
    c=>closest(c,c.p,7,a=>faces(c,a)<0),'Wheel Snow Chime Spikes Orbit Ward Wing Magnet Scout Fang');
  series('侦察','Siege','解围','scan','身边3敌','4.5格内同时看见至少3名敌人',-40,
    c=>area(c,c.p,4.5,3,every)===3,'Chain Saw Snow Chime Storm Ward Tonic Clip Burst Needle');
  series('侦察','Sight','远望','scan','站定见远敌','站定满1秒且8至14格内有可见敌人',-20,
    c=>c.r.still>=1-eps && closest(c,c.p,14,a=>c.api.dist(c.p,a)>=8),
    'Lance Storm Ward Drum Vial Plate Pack Coin Tool Scout');
  series('侦察','Alert','警戒','scan','敌人蓄力','10格内看见敌人蓄力或连射',0,
    c=>closest(c,c.p,10,aiming),'Chain Maul Chime Swarm Return Wing Tonic Pack Cell Scout');

  series('护卫','Close','近防','hurt','近身受击','被3格内的敌人直接命中',-20,
    c=>c.api.dist(c.p,c.a)<=3,'Saw Snow Orbit Ward Wing Vial Plate Clip Burst Fang');
  series('护卫','Rear','背防','hurt','背后受击','被背后180°内敌人直接命中',-40,
    c=>faces(c,c.a)<0,'Darts Wheel Chime Spikes Storm Return Tonic Magnet Tool Scout');
  series('护卫','Heavy','抗压','hurt','受重击','减伤及扣甲前受到至少14点直接伤害',-30,
    c=>c.amount>=14,'Maul Falcon File Lance Swarm Ward Vial Plate Cell Fang');
  series('护卫','Dodge','游击','hurt','跑动受击','速度达到当前上限60%且被直接命中',0,
    c=>c.p.moving>=.6,'Chain Wheel Snow Spikes Orbit Drum Wing Pack Fish Needle');

  series('救护','Crisis','急救','scan','生命≤35%','自己的生命不超过上限35%',-20,
    c=>c.p.hp<=c.p.maxHp*.35,'Falcon Chime Storm Ward Wing Tonic Vial Plate Fish Fang');
  series('救护','Recovery','喘息','scan','受击后停火','被直接命中后2至5秒且停火满1秒',-20,
    c=>c.r.t-c.r.lastDamage>=2-eps && c.r.t-c.r.lastDamage<=5+eps && c.r.t-c.r.lastFire>=1-eps,
    'File Lance Spikes Swarm Return Tonic Vial Magnet Clip Tool');
  series('救护','Fever','应激','scan','自己有异常','自己正在燃烧、中毒或被减速',-80,
    c=>{ const d = c.p.debuffs; return d.burn>0 || d.poison>0 || d.slow>0; },
    'Darts Snow Ward Drum Wing Tonic Vial Plate Cell Scout');
  series('救护','Bare','无甲','hurt','无甲受击','自己没有护甲且被直接命中',10,
    c=>!c.p.armor,'Saw Maul Falcon Orbit Return Ward Plate Pack Fish Fang');

  series('工事','Nest','驻塔','scan','炮塔在旁','4格内有可见且存活的地面炮塔',-30,
    c=>tower(c,c.p,t=>c.api.dist(c.p,t)<=4),'File Lance Snow Spikes Ward Vial Magnet Tool Cell Needle');
  series('工事','Escort','协防','hit','炮塔旁命中','枪弹命中点6格内有能看见该位置的地面炮塔',-50,
    c=>tower(c,c.a),'Chain Maul Chime Swarm Storm Drum Clip Tool Scout Burst');
  series('工事','Build','施工','fire','建塔中开火','有地面塔等待建造且用常规枪开火',-70,
    c=>c.s.eng && c.s.eng.queue.length>0,'Darts File Orbit Return Wing Plate Pack Coin Tool Cell');
  series('工事','Drone','伴飞','fire','带炮每开5枪','本波常规枪累计每开5枪且此刻有浮游炮',-60,
    c=>c.s.eng && c.s.eng.orbiter && c.r.shots%5===0,'Saw Wheel Falcon Lance Swarm Storm Drum Magnet Cell Needle');

  series('捕猎','Far','远猎','kill','远距击败','击败距离至少7格的敌人',-10,
    c=>c.api.dist(c.p,c.a)>=7,'Darts File Lance Storm Drum Wing Vial Magnet Pack Scout');
  series('捕猎','Hunt','近猎','kill','近距击败','击败3格内的敌人',0,
    c=>c.api.dist(c.p,c.a)<=3,'Chain Saw Snow Spikes Orbit Tonic Clip Coin Fish Fang');
  series('捕猎','Giant','讨伐','hit','命中强敌','用枪命中精英或首领',-40,
    c=>tough(c.a),'Maul File Swarm Return Ward Drum Plate Clip Tool Needle');
  series('捕猎','Head','精准','hit','爆头或击机','用枪命中敌人头部或无人机机体',20,
    c=>c.p.lastShot && (c.p.lastShot.zone==='head' || c.p.lastShot.zone==='hull'),
    'Darts Falcon Chime Storm Return Drum Magnet Pack Coin Scout');
  series('捕猎','Twin','双杀','kill','2秒双杀','击败敌人且距离上次击败不超过2秒',-10,
    c=>c.r.t-c.r.lastKill<=2+eps,'Chain Wheel Maul Lance Orbit Vial Clip Fish Burst Fang');

  // 近距离接敌才动用储备，避免远距离出生时的短时效果在找到敌人前耗尽。
  series('补给','Start','接敌','scan','近敌出现','7格内出现可见敌人且效果可用',-90,
    c=>closest(c,c.p,7),'Swarm Maul Ward Drum Wing Plate Magnet Pack Fish');
  series('补给','Dry','末发','fire','打空弹匣','常规枪打出弹匣最后1发',-10,
    c=>emptied(c.p),'Saw File Chime Orbit Return Wing Tonic Coin Cell Needle');
  series('补给','Loot','寻宝','scan','看见补给','6格内看见未过期的弹药包或小鱼干',-40,
    c=>c.s.drops.some(d=>d.life>0 && (d.kind==='ammo' || d.kind==='fish') && near(c,c.p,d,6)),
    'Chain Wheel Falcon Snow Vial Magnet Pack Coin Tool Burst');
  series('补给','First','首杀','kill','本波首杀','本波首次击败敌人',-80,
    c=>c.r.kills===1,'Swarm Orbit Ward Wing Tonic Vial Clip Fish Cell');

  series('共鸣','Crit','暴击','hit','枪弹暴击','常规枪每枪命中的第1个目标受到暴击',-30,
    c=>c.p.lastShot && c.p.lastShot.crit,'Maul Falcon File Lance Storm Return Ward Plate Coin Burst');
  series('共鸣','Talent','天赋','hit','天赋触发','常规枪命中并触发至少1项射击天赋',0,
    c=>c.p.lastShot && c.p.lastShot.talent,'Darts Saw Chime Swarm Drum Clip Pack Tool Cell Needle');
  series('共鸣','Frost','破冰','hit','打减速敌人','用枪命中已被减速的敌人',-20,
    c=>cooled(c.a),'Chain Wheel Maul Snow Spikes Orbit Tonic Fish Scout Fang');
  series('共鸣','Ember','火毒','hit','打火毒敌人','用枪命中正在燃烧、中毒或受酸蚀的敌人',-40,
    c=>c.a.burn>0 || c.a.poison>0 || c.a.acid>0,
    'Darts File Falcon Chime Storm Return Wing Vial Magnet Burst');
  series('共鸣','Relay','转火','hit','切换目标','1.5秒内先后用枪命中不同敌人',-10,
    c=>c.r.marked && c.r.marked!==c.a && c.r.t-c.r.lastHit<=1.5+eps,
    'Chain Saw Wheel Lance Swarm Drum Plate Coin Scout Needle');

  const ids = Object.freeze(Object.keys(defs));
  ids.forEach((id,order)=>{rules[id].order=order;});
  window.Gadgets = {ids, defs:Object.freeze(defs), catalog, init, items, buy, grant, explain, begin, tick, end, hit, kill, hurt, fire, stats};
}());
