// 生存特殊道具。购买只记所有权，开波按已持有的触发条件建索引。
(function () {
  'use strict';
  const defs = Object.create(null), rules = Object.create(null), eps = 1e-8;
  function family(label) {
    return (key, name, price, desc, detail, event, cd, act) => {
      const id = 'gd' + key, tail = cd === Infinity ? '，每波一次' : cd ? '，冷却' + cd + '秒' : '';
      defs[id] = Object.freeze({id, name, price, desc, detail:detail + tail, family:label, category:'special',
        cap:1, icon:id, kind:id, summary:'本局唯一'});
      rules[id] = { event, cd, act };
    };
  }
  function init(s) {
    if (s.mode !== 'survival') return;
    const levels = {};
    for (const id of ids) levels[id] = 0;
    s.gadgets = {levels, procs:{}, seed:(s.seed ^ 0xa6913def) >>> 0, run:null};
  }
  function catalog() { return ids.map(id => defs[id]); }
  function available(s, row) {
    return s.mode === 'survival' && s.gadgets && s.phase === 'buy' && !s.player.dead && s.player.hp > 0 &&
      s.gadgets.levels[row.id] === 0 && s.player.money >= row.price;
  }
  function items(s) {
    if (s.mode !== 'survival' || !s.gadgets) return [];
    return ids.map(id => {
      const d = defs[id], level = s.gadgets.levels[id], n = s.gadgets.procs[id] || 0;
      return Object.assign({},d,{level, disabled:!available(s,d), summary:level ? '已持有 · 触发' + n + '次' : d.summary});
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
    if (!list) return amount;
    const c = {s, r, api, p:s.player, a, amount, reduction:0};
    // api.hit 会同步进入击败结算，仍可收金币和遗物，但不再派发本模块的连锁事件。
    r.busy = true;
    try {
      for (const id of list) {
        const rule = rules[id];
        if (r.ready[id] > r.t + eps || r.done[id]) continue;
        if (!rule.act(c)) continue;
        if (rule.cd === Infinity) r.done[id] = true;
        else r.ready[id] = r.t + rule.cd;
        const n = s.gadgets.procs;
        n[id] = (n[id] || 0) + 1;
      }
    } finally { r.busy = false; }
    return c.amount;
  }
  function begin(s, api) {
    if (!fighting(s) || s.gadgets.run) return;
    const p = s.player, g = s.gadgets, r = g.run = {
      wave:s.wave, events:{}, ready:{}, done:{}, buffs:{}, on:false, busy:false, t:0, nextScan:.2,
      weapon:p.weapon, reloading:!!p.reload, airborne:false, still:0, stride:0, bladeStride:0, shots:0, kills:0,
      lastHit:-10, lastDamage:-10, lastFire:-10, lastKill:-10, marked:null, seen:new Set()
    };
    for (const id of ids) {
      if (!g.levels[id]) continue;
      const {event} = rules[id];
      if (!r.events[event]) r.events[event] = [];
      r.events[event].push(id);
      r.on = true;
    }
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
    // 塔受击闪光仅持续 0.16 秒，不能等到下一次 0.2 秒侦测。
    if (r.events.alarm && !(r.ready.gdAlarm > r.t + eps) && s.eng && s.eng.towers.length)
      dispatch(s,r,api,'alarm');
    if (p.weapon !== r.weapon) {
      r.previous = r.weapon;
      r.weapon = p.weapon;
      r.reloading = false;
      dispatch(s,r,api,'swap');
    }
    if (!!p.reload !== r.reloading) {
      r.reloading = !!p.reload;
      dispatch(s,r,api,r.reloading ? 'load' : 'loaded');
    }
    if (p.jump > .12 && !r.airborne) {
      r.airborne = true;
      dispatch(s,r,api,'jump');
    } else if (r.airborne && !p.jump) {
      r.airborne = false;
      dispatch(s,r,api,'land');
    }
    r.still = p.speed > .05 ? 0 : r.still + dt;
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
    if (!r || !mag(p.weapon) || (p.lastShot && p.lastShot === r.fired)) return;
    r.fired = p.lastShot;
    r.shots++;
    dispatch(s,r,api,'fire');
    r.lastFire = r.t;
  }
  // 命中可以带致死目标，自爆兵伤害也可在它死亡后才传入。两者都必须来自本波敌群。
  const enemy = (s,a) => a && a.team !== s.player.team && s.actors.includes(a);
  function hit(s, a, damage, api) {
    const r = current(s), p = s.player;
    if (!r || !r.events.hit || !enemy(s,a) || !(damage > 0) || !mag(p.weapon) ||
        (p.lastShot && p.lastShot === r.shot) || !api.visible(s.map,p,a)) return;
    r.shot = p.lastShot;
    dispatch(s,r,api,'hit',a,damage);
    r.lastHit = r.t;
    r.marked = a;
  }
  function kill(s, a, api) {
    const r = current(s);
    if (!r || !r.events.kill || s.clearing || !enemy(s,a) || !a.dead || a.hp > 0 || r.seen.has(a)) return;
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
  function mag(id) {
    const w = id !== 'rocket' && window.Sim && window.Sim.weapons[id];
    return w && w.mag || 0;
  }
  function reserve(c,id,n) {
    if (!mag(id) || !c.p.stock[id]) return false;
    c.p.stock[id].reserve += n;
    return true;
  }
  function chamber(c,id,n) {
    const pile = c.p.stock[id], cap = mag(id);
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
  motion('Boot','风火靴',410,'开波冲刺5秒','开波后5秒移速加成35%','start',0,
    c => boost(c,'speed',.35,5));
  motion('Kite','燕尾风筝',360,'起跳吸取远处掉落','跃起时拾取半径增加2格，持续1.2秒','jump',1.8,
    c => boost(c,'magnet',2,1.2));
  motion('Hammer','布丁锤',530,'落地震晕近敌','落地打断3格内至多3个非首领敌人0.65秒','land',3,
    c => area(c,c.p,3,3,a=>stun(c,a,.65)) && ring(c,c.p,3));
  motion('Beads','计步珠',470,'边跑边从备弹上膛','每走4格把至多2发备弹装进手中常规枪','walk',0,
    c => chamber(c,c.p.weapon,2));
  motion('Skates','燕麦轮滑',450,'跑动换弹也能冲刺','移动中开始换弹，移速加成40%持续2秒','load',3.2,
    c => c.p.moving > .25 && boost(c,'speed',.4,2));
  motion('Scarf','追风围巾',540,'飞驰时命中织冰带','全速移动命中时，命中点周围2格内至多3人减速35%持续1.5秒','hit',2.8,
    c => c.p.moving > .85 && area(c,c.a,2,3,a=>chill(c,a,.35,1.5)) && ring(c,c.a,2));
  motion('Rotor','竹蜻蜓',620,'跃起时对空牵制','起跳向9格内最近敌人打出18伤害，优先无人机，击中无人机再使其停机1秒','jump',3,
    c => {
      const b = closest(c,c.p,9,null,a=>a.kind === 'drone' ? 0 : 1);
      if (!zap(c,c.p,b,18,'pierce')) return false;
      if (b.kind === 'drone') stun(c,b,1);
      return true;
    });
  motion('Pillow','猫爪软垫',470,'落地解缓速或补甲','落地解除缓速，没有缓速则修复3点护甲','land',4.5,
    c => cleanse(c,'slow') || armor(c,3));
  motion('Ribbon','冲线绶带',510,'跑步积攒速射','每走4格获得18%射速加成，持续1.6秒','walk',3,
    c => boost(c,'haste',.18,1.6));
  motion('Tail','警觉尾巴',430,'身后挨打反制追兵','背后受击时使可见的攻击者减速60%持续2秒，自己加速25%持续2秒','hurt',4,
    c => {
      if (faces(c,c.a) >= 0) return false;
      if (c.api.visible(c.s.map,c.p,c.a)) chill(c,c.a,.6,2);
      return boost(c,'speed',.25,2);
    });

  const ammo = family('枪械');
  ammo('Case','双层枪袋',500,'换枪时替旧枪装弹','切换武器时把至多半匣备弹装入刚收起的常规枪，向上取整','swap',2.5,
    c => chamber(c,c.r.previous,Math.ceil(mag(c.r.previous)/2)));
  ammo('Clutch','棘轮离合',520,'空匣装填加速','空匣开始换弹，装填速度加成60%持续3秒','load',3.5,
    c => !c.p.ammo && boost(c,'reload',.6,3));
  ammo('Pouch','松果弹袋',480,'快打光时得到一匣备弹','手中常规枪备弹耗尽且匣内剩余不超过2发时，补给一匣备弹','scan',Infinity,
    c => !c.p.reserve && c.p.ammo <= 2 && reserve(c,c.p.weapon,mag(c.p.weapon)));
  ammo('Fan','排气扇',540,'换好弹吹散贴身火力','完成换弹时打断正前方120°、5格内至多2个非首领敌人0.7秒','loaded',2.4,
    c => area(c,c.p,5,2,a=>faces(c,a)>=.5 && stun(c,a,.7)) && ring(c,c.p,5));
  ammo('Gyro','不倒陀螺',455,'连射四枪压后坐','每开4枪清空累计后坐扩散，影响下一枪','fire',0,
    c => {
      if (c.r.shots % 4) return false;
      c.p.bloom = 0;
      return true;
    });
  ammo('Satchel','快拔扣',510,'切到副枪短暂速射','换到常规副武器后获得32%射速加成，持续1.6秒','swap',4,
    c => c.p.weapon === c.p.slots.secondary && boost(c,'haste',.32,1.6));
  ammo('Shell','响壳花炮',620,'打空弹匣炸开火花','射出匣内最后一发时，身边2.5格内最多3人各受22伤害','fire',3,
    c => emptied(c.p) && area(c,c.p,2.5,3,a=>zap(c,c.p,a,22,'scatter')) && ring(c,c.p,2.5,'break'));
  ammo('Clamp','磁铁弹夹',530,'换好弹牵引补给','换弹完成后拾取半径增加2.8格，持续2秒','loaded',3,
    c => boost(c,'magnet',2.8,2));
  ammo('Spool','飞线绕组',590,'停火蓄能再开火放电','开波就绪，之后停火满1.5秒再开火，电击4格内最近敌人28点','fire',2.5,
    c => c.r.t-c.r.lastFire >= 1.5 && zap(c,c.p,closest(c,c.p,4),28));
  ammo('Clip','弹底保险',510,'末发命中抢装一发','打空弹匣的这一枪命中时，从备弹抢装1发','hit',2.2,
    c => emptied(c.p) && chamber(c,c.p.weapon,1));

  const watch = family('侦察');
  watch('Radar','兔耳雷达',650,'截断蓄力或连射','侦测10格内正在蓄力或连射的非首领敌人，打断1人0.8秒','scan',5,
    c => {
      const b = closest(c,c.p,10,a=>a.kind !== 'boss' && aiming(a));
      return stun(c,b,.8) && beam(c,c.p,b,'chain');
    });
  watch('Net','追兵网',480,'缠住突进的近敌','4格内出现疾行兵或自爆兵时，网住最近一人并减速65%持续2.2秒','scan',3.6,
    c => {
      const b = closest(c,c.p,4,a=>a.kind === 'runner' || a.kind === 'bomber');
      return chill(c,b,.65,2.2) && ring(c,b,.7);
    });
  watch('Saw','拆盾飞锯',540,'磨损盾牌变护甲','锯掉9格内一面盾牌至多30点耐久，回收为5点护甲','scan',4.4,
    c => {
      const b = closest(c,c.p,9,a=>a.shield > 0);
      if (!b) return false;
      b.shield = Math.max(0,b.shield-30);
      armor(c,5);
      return beam(c,c.p,b,'scatter') && ring(c,b,.45,'shatter');
    });
  watch('Owl','巡夜小鸮',600,'背后遇敌发射警戒针','背后6格内最近敌人受到16点伤害并减速40%持续1.5秒','scan',3.6,
    c => {
      const b = closest(c,c.p,6,a=>faces(c,a)<0);
      if (!zap(c,c.p,b,16,'pierce')) return false;
      chill(c,b,.4,1.5);
      return true;
    });
  watch('Lamp','天台探灯',590,'定点远望压制远敌','静止满1秒照射7至16格内最远敌人，造成25点伤害并打断非首领0.4秒','scan',4.8,
    c => {
      if (c.r.still < 1-eps) return false;
      const b = closest(c,c.p,16,a=>c.api.dist(c.p,a)>=7,(_,d)=>-d);
      if (!zap(c,c.p,b,25,'pierce')) return false;
      stun(c,b,.4);
      return true;
    });
  watch('Trap','夹心捕手',610,'追猎附近濒危目标','追击7格内生命不超过25%且血量最低的敌人，造成32点伤害','scan',3.4,
    c => zap(c,c.p,closest(c,c.p,7,a=>a.hp*4<=a.maxHp,a=>a.hp),32,'thorns'));
  watch('Hush','静音铃',550,'干扰医疗兵救治','让9格内一名医疗兵的开火和救治冷却增加1.8秒，并为自己回血6点','scan',6,
    c => {
      const b = closest(c,c.p,9,a=>a.kind === 'medic');
      if (!b) return false;
      b.cd = (b.cd || 0)+1.8;
      heal(c,6);
      return beam(c,c.p,b,'mend');
    });
  watch('Flare','解围烟弹',670,'遭包围时炸开烟幕','4格内有至少3名敌人时，对其中至多5人各造成15点伤害并减速30%持续2秒','scan',6,
    c => {
      if (area(c,c.p,4,3,()=>true) < 3) return false;
      area(c,c.p,4,5,a=>chill(c,a,.3,2) && zap(c,c.p,a,15,'scatter'));
      return ring(c,c.p,4,'gas');
    });
  watch('Sand','沙漏哨兵',640,'首领蓄力时加速走位','12格内首领蓄力时移速加成45%持续1.5秒，并补4点护甲','scan',5,
    c => {
      if (!closest(c,c.p,12,a=>a.kind === 'boss' && a.charge > 0)) return false;
      armor(c,4);
      return boost(c,'speed',.45,1.5);
    });
  watch('Prism','分光镜',630,'敌人扎堆时折射激光','8格内最近敌人的3格内另有可见敌人时，用激光给这两人各造成17点伤害','scan',4,
    c => {
      const a = closest(c,c.p,8);
      const b = a && closest(c,a,3,x=>x !== a && c.api.visible(c.s.map,c.p,x));
      return b && zap(c,c.p,a,17,'pierce') && zap(c,a,b,17,'pierce');
    });

  const guard = family('护卫');
  guard('Visor','防风面罩',495,'开镜正面防护','开镜时来自正前方120°的伤害降低35%','hurt',2,
    c => c.p.zoom && faces(c,c.a) >= .5 && cushion(c,.35));
  guard('Vest','排爆背心',540,'挡爆炸并震开近敌','受到自爆兵爆炸时减伤55%，打断身旁3格内至多3个非首领敌人0.5秒','hurt',4,
    c => {
      if (c.a.kind !== 'bomber' || !cushion(c,.55)) return false;
      area(c,c.p,3,3,a=>stun(c,a,.5));
      return ring(c,c.p,3);
    });
  guard('Fist','弹簧拳套',570,'近身挨打回敬一拳','反击2格内的攻击者24点并打断非首领0.55秒','hurt',3.2,
    c => {
      if (!near(c,c.p,c.a,2) || !zap(c,c.p,c.a,24,'thorns')) return false;
      stun(c,c.a,.55);
      return true;
    });
  guard('Mirror','折返小镜',605,'折返远处的重击','被6格外可见敌人打中时，返还本次护甲前伤害的两倍，最多45点','hurt',3.6,
    c => c.api.dist(c.p,c.a) >= 6 && zap(c,c.p,c.a,Math.min(45,c.amount*2),'bounce'));
  guard('Shellback','小龟壳',510,'站稳后抵挡连击','静止1秒以上，0.6秒内连续受击时将后续伤害降低40%','hurt',1.2,
    c => c.r.still >= 1-eps && c.r.t-c.r.lastDamage <= .6+eps && cushion(c,.4));
  guard('Whistle','空袭哨',510,'腾空挨打牵制整队','跃起至少0.12格时受击，使攻击者附近2格内至多4人减速45%持续2秒','hurt',3.6,
    c => c.p.jump >= .12 && c.api.visible(c.s.map,c.p,c.a) &&
      area(c,c.a,2,4,a=>chill(c,a,.45,2)) && ring(c,c.a,2));
  guard('Tin','罐头盔',480,'换弹受击转为快装','换弹时被击中，减伤25%并获得75%装填速度加成，持续2秒','hurt',4,
    c => c.p.reload && cushion(c,.25) && boost(c,'reload',.75,2));
  guard('Spikes','刺猬护腕',595,'无甲时释放尖刺','无护甲受到攻击时向4格内至多4名敌人各反击13点','hurt',4.6,
    c => !c.p.armor && area(c,c.p,4,4,a=>zap(c,c.p,a,13,'thorns')) && ring(c,c.p,4,'break'));
  guard('Crab','铁钳护符',525,'重击使敌人武器过热','受到至少12点伤害时，让可见非首领攻击者的攻击冷却额外延长1.5秒','hurt',5,
    c => {
      const a = c.a;
      if (c.amount < 12 || !hostile(c,a) || a.kind === 'boss' || !c.api.visible(c.s.map,c.p,a)) return false;
      a.cd = (a.cd || 0) + 1.5;
      return beam(c,c.p,a,'thorns');
    });
  guard('Float','九命浮圈',860,'挡下本波一次致命伤','单次来袭伤害足以在扣甲后致命时，抵消整次直接伤害，不挡后续中毒或燃烧','hurt',Infinity,
    c => {
      if (c.amount-Math.min(c.p.armor,Math.ceil(c.amount*.7)) < c.p.hp) return false;
      c.amount = 0;
      return ring(c,c.p,.7,'aegis');
    });

  const aid = family('救护');
  aid('Soda','灭火汽水',440,'熄火转为动能','熄灭自己身上的燃烧，获得25%射速加成，持续2秒','scan',5,
    c => cleanse(c,'burn') && boost(c,'haste',.25,2));
  aid('Filter','薄荷滤芯',470,'把毒雾收进滤芯','解除自身中毒，使身边3格内至多3名敌人减速50%持续2秒','scan',5,
    c => {
      if (!cleanse(c,'poison')) return false;
      area(c,c.p,3,3,a=>chill(c,a,.5,2));
      return ring(c,c.p,3,'gas');
    });
  aid('Mug','热可可',410,'融化缓速并回血','解除自身缓速并回复8点生命','scan',6,
    c => {
      if (!cleanse(c,'slow')) return false;
      heal(c,8);
      return true;
    });
  aid('Donut','急救甜圈',680,'危急时吃下点心','生命不超过上限30%时，回复24点生命','scan',Infinity,
    c => c.p.hp <= c.p.maxHp*.3 && heal(c,24));
  aid('Tent','野餐小帐',520,'停火扎营补给','静止且停火均满2秒时，回复6点生命和2点护甲','scan',5,
    c => {
      if (c.r.still < 2-eps || c.r.t-c.r.lastFire < 2-eps) return false;
      const h = heal(c,6);
      return armor(c,2) || h;
    });
  aid('Dagger','采药小刀',520,'持刀赶路采集草药','持近战武器每走满4格回复7点生命，换枪暂停累计路程','bladeWalk',3.6,
    c => heal(c,7));
  aid('Heart','金属心脏',500,'半血时熔甲自救','生命不足一半且护甲至少10点时，消耗5点护甲回复14点生命','scan',7,
    c => {
      if (c.p.hp*2 >= c.p.maxHp || c.p.armor < 10) return false;
      c.p.armor -= 5;
      return heal(c,14);
    });
  aid('Box','便当盒',470,'击败三人留小鱼干','本波每击败3人在其位置留下1条小鱼干，7秒内拾取回复10点生命','kill',0,
    c => {
      if (c.r.kills % 3) return false;
      c.s.drops.push({kind:'fish',x:c.a.x,y:c.a.y,life:7,heal:10,gadget:true});
      return true;
    });
  aid('Straw','反击吸管',560,'受击后命中吸取生命','受击后1.5秒内命中枪弹，按本枪有效伤害的20%回复，至少1点，至多10点','hit',3,
    c => c.r.t-c.r.lastDamage <= 1.5+eps && heal(c,Math.min(10,Math.max(1,Math.round(c.amount*.2)))));
  aid('Seal','无伤印章',560,'满血完成换弹补甲','生命全满时完成换弹，用多余补给回复7点护甲','loaded',5,
    c => c.p.hp === c.p.maxHp && armor(c,7));

  const tech = family('工事');
  tech('Drill','发条钻头',490,'开火加快下一座塔施工','有塔待建时，每开枪一次让当前建造剩余时间缩短0.25秒','fire',.4,
    c => {
      const e = c.s.eng;
      if (!e || !e.queue.length || !(e.buildCd > 0)) return false;
      e.buildCd = Math.max(0,e.buildCd-.25);
      return true;
    });
  tech('Tape','强力胶卷',465,'换好弹替塔包扎','完成换弹时修复6格内一座受损炮塔20点耐久，无塔可修则补3点护甲','loaded',3,
    c => fix(c,tower(c,c.p,t=>t.hp<t.maxHp),20) || armor(c,3));
  tech('Relay','双猫电台',600,'塔旁命中协同射击','命中仍存活的目标时，附近6格内的一座炮塔向它追加20点伤害','hit',1.8,
    c => {
      const t = tower(c,c.a);
      return t && zap(c,t,c.a,20,'pierce');
    });
  tech('Battery','并联电容',490,'击败敌人给护盾充电','有折光盾冷却时，击败敌人缩短其冷却2秒，否则补2点护甲','kill',1.4,
    c => {
      const e = c.s.eng;
      if (!e || !e.aegisCd) return armor(c,2);
      e.aegisCd = Math.max(0,e.aegisCd-2);
      return ring(c,c.p,.7,'battery');
    });
  tech('Caltrop','冰钉地垫',520,'给地雷加装冰圈','就绪地雷2.5格内有敌人时，减速至多3人55%持续2秒，地雷仍能正常引爆','scan',4,
    c => c.s.eng && c.s.eng.mines.some(m=>!m.arm && area(c,m,2.5,3,a=>chill(c,a,.55,2)) && ring(c,m,2.5)));
  tech('Horn','守塔喇叭',530,'守在塔旁加快射速','3格内存在可见炮塔时，获得16%射速加成，离开后至多保留1秒','scan',.8,
    c => tower(c,c.p,t=>c.api.dist(c.p,t)<=3) && boost(c,'haste',.16,1));
  tech('Beacon','急救信标',580,'残血给医疗塔加班','生命低于六成时，6格内冷却中的医疗塔立即就绪，无合适塔时自己回复4点生命','scan',5,
    c => {
      if (c.p.hp >= c.p.maxHp*.6) return false;
      const t = tower(c,c.p,a=>a.kind === 'medic' && a.cd > 0 && a.range >= c.api.dist(c.p,a));
      if (!t) return heal(c,4);
      t.cd = 0;
      return beam(c,c.p,t,'mend');
    });
  tech('Plug','浮炮插头',540,'让浮游炮掩护换弹','开始换弹时，浮游炮向其8格内最近敌人追加28点伤害，无炮则由自己朝4格内敌人打14点','load',2.6,
    c => {
      const o = c.s.eng && c.s.eng.orbiter;
      return o ? zap(c,o,closest(c,o,8),28,'bounce') : zap(c,c.p,closest(c,c.p,4),14,'bounce');
    });
  tech('Alarm','反拆警报',525,'塔受击时反制周围敌人','炮塔受击闪光时，从塔身放电，打断3格内至多3个非首领敌人1秒','alarm',4,
    c => c.s.eng && c.s.eng.towers.some(t=>t.hp > 0 && t.flash > 0 &&
      area(c,t,3,3,a=>stun(c,a,1)) && ring(c,t,3)));
  tech('Gauge','压力仪',570,'脉冲蓄力或就地护卫','受击时让脉冲环少等2秒，未在充能则使3格内最近敌人减速45%持续1.8秒','hurt',3,
    c => {
      const e = c.s.eng;
      if (!e || !e.pulseCd) return chill(c,closest(c,c.p,3),.45,1.8);
      e.pulseCd = Math.max(0,e.pulseCd-2);
      return ring(c,c.p,.8);
    });

  const hunt = family('捕猎');
  hunt('Hook','回旋钩',545,'换目标时回钩上一个','1.4秒内改射另一名敌人时，向10格内仍可见的上一名敌人追加20点伤害','hit',1.8,
    c => {
      const a = c.r.marked;
      return c.r.t-c.r.lastHit <= 1.4+eps && a && a !== c.a && near(c,c.p,a,10) && zap(c,c.p,a,20,'bounce');
    });
  hunt('Dart','追尾飞镖',610,'持续追踪压制强敌','1秒内连续命中同一敌人，追加本枪15%伤害，最低5点，最高22点','hit',.9,
    c => c.r.marked === c.a && c.r.t-c.r.lastHit <= 1+eps &&
      zap(c,c.p,c.a,Math.max(5,Math.min(22,Math.round(c.amount*.15))),'pierce'));
  hunt('Fang','乳牙项链',570,'贴身击败吸收体力','2格内击败敌人时回复9点生命，满血则补5点护甲','kill',2.8,
    c => near(c,c.p,c.a,2) && (heal(c,9) || armor(c,5)));
  hunt('Drum','连捷小鼓',580,'短时间连杀全速进攻','2秒内击败两人时，获得22%移速和射速加成，持续2.4秒','kill',4,
    c => c.r.t-c.r.lastKill <= 2+eps && boost(c,'speed',.22,2.4) && boost(c,'haste',.22,2.4));
  hunt('Dice','六面骰',515,'命中掷骰决定追击','命中仍存活的敌人掷一次骰子，1至5点造成点数乘4的伤害，6点造成30点并打断非首领0.5秒','hit',2,
    c => {
      if (!hostile(c,c.a)) return false;
      const n = roll(c,6)+1;
      if (n === 6) stun(c,c.a,.5);
      return zap(c,c.p,c.a,n === 6 ? 30 : n*4,'scatter');
    });
  hunt('Anvil','破阵铁砧',680,'首领转阶后追加重击','命中二阶段首领时追加85点伤害，也可在击中半血以下的精英时追加40点','hit',5,
    c => (c.a.stage === 2 || c.a.kind === 'elite' && c.a.hp*2 <= c.a.maxHp) &&
      zap(c,c.p,c.a,c.a.kind === 'boss' ? 85 : 40,'thorns'));
  hunt('Pin','猎手胸针',550,'强敌倒下补全弹匣','击败精英或首领后，用备弹装满当前常规枪，另获40%装填速度加成3秒','kill',3,
    c => {
      if (!tough(c.a)) return false;
      chamber(c,c.p.weapon,mag(c.p.weapon));
      return boost(c,'reload',.4,3);
    });
  hunt('Mask','狐狸面具',545,'精准命中使邻敌失衡','命中头部或无人机机体时，打断该目标3格内另一名非首领敌人0.9秒','hit',2.4,
    c => {
      if (!c.p.lastShot || !['head','hull'].includes(c.p.lastShot.zone)) return false;
      const b = closest(c,c.a,3,a=>a !== c.a && a.kind !== 'boss');
      return stun(c,b,.9) && beam(c,c.a,b,'bounce');
    });
  hunt('Bola','绊脚锁',480,'命中腿脚时绊倒敌人','击中脚部减速65%持续2秒，并让非首领的蓄力中断0.4秒','hit',2.2,
    c => {
      if (!c.p.lastShot || c.p.lastShot.zone !== 'feet' || !chill(c,c.a,.65,2)) return false;
      if (aiming(c.a)) stun(c,c.a,.4);
      return ring(c,c.a,.65);
    });
  hunt('Dynamite','礼花桶',660,'击败目标向外炸开','敌人倒下时向2.4格内至多3名敌人各溅射20点伤害，不触发道具连锁','kill',2.6,
    c => area(c,c.a,2.4,3,a=>zap(c,c.a,a,20,'scatter')) && ring(c,c.a,2.4,'break'));

  const supply = family('补给');
  supply('Pig','小猪钱罐',400,'每波首杀收红包','每波首次计入道具的击败额外奖励45金币','kill',Infinity,
    c => {
      c.p.money += 45;
      return ring(c,c.a,.5,'shatter');
    });
  supply('Wallet','零钱袋',480,'余款不足时领取补贴','开波金币低于150时，领取70金币补贴和4点护甲','start',0,
    c => {
      if (c.p.money >= 150) return false;
      c.p.money += 70;
      armor(c,4);
      return true;
    });
  supply('Train','补给列车',530,'开波补主副枪备弹','每波开始为在槽主副常规枪各补半匣备弹，向上取整','start',0,
    c => {
      const {primary,secondary} = c.p.slots;
      const any = reserve(c,primary,Math.ceil(mag(primary)/2));
      return reserve(c,secondary,Math.ceil(mag(secondary)/2)) || any;
    });
  supply('Parcel','接力邮包',435,'主副枪命中交替供弹','用主枪命中时为副枪装弹，反之亦然，每次从对应备弹装入至多3发','hit',1.5,
    c => chamber(c,c.p.weapon === c.p.slots.primary ? c.p.slots.secondary : c.p.slots.primary,3));
  supply('Tag','悬赏猫牌',520,'远程击败兑换金币','击败8格外的敌人额外获得25金币，每波最多3次','kill',0,
    c => {
      if (c.api.dist(c.p,c.a) < 8 || c.r.tags >= 3) return false;
      c.r.tags = (c.r.tags || 0)+1;
      c.p.money += 25;
      return ring(c,c.a,.6,'shatter');
    });
  supply('Lottery','扭蛋机',590,'开波随机领取小礼物','随机获得50金币、8点护甲或副枪一匣备弹，所抽奖励无法使用时改领金币','start',0,
    c => {
      const prize = roll(c,3), id = c.p.slots.secondary;
      if ((prize === 1 && armor(c,8)) || (prize === 2 && reserve(c,id,mag(id)))) return true;
      c.p.money += 50;
      return true;
    });
  supply('Clock','倒拨时钟',580,'拾取时停时增加时间','本波首次处于时停时，额外冻结敌人1.5秒','scan',Infinity,
    c => {
      if (!(c.s.freeze > 0)) return false;
      c.s.freeze += 1.5;
      return ring(c,c.p,.8);
    });
  supply('Icebox','保鲜冰柜',360,'延长地面补给寿命','地上的弹药包和小鱼干各延长8秒存留时间，每个掉落物只能延长一次','scan',0,
    c => {
      let saved = false;
      for (const d of c.s.drops) {
        if (d.chilled || d.life <= 0 || (d.kind !== 'ammo' && d.kind !== 'fish')) continue;
        d.life += 8;
        d.chilled = saved = true;
      }
      return saved;
    });
  supply('Rod','磁力钓竿',550,'把远处补给钓到脚下','拉回6格内可见的一个弹药包或能治疗自己的小鱼干，下一帧按正常拾取结算','scan',4,
    c => {
      const d = c.s.drops.find(x=>x.life > 0 && (x.kind === 'ammo' || x.kind === 'fish' && c.p.hp < c.p.maxHp)
        && c.api.dist(c.p,x) > 1.08 && near(c,c.p,x,6));
      if (!d) return false;
      beam(c,c.p,d,'mend');
      d.x = c.p.x; d.y = c.p.y;
      return true;
    });
  supply('Radio','空投电台',680,'第5次击败呼叫弹药包','本波第5次击败时，向脚下空投一包弹药，沿用普通弹药包结算','kill',Infinity,
    c => {
      if (c.r.kills !== 5) return false;
      c.s.drops.push({kind:'ammo',x:c.p.x,y:c.p.y,life:18});
      return ring(c,c.p,1,'battery');
    });

  const combo = family('共鸣');
  combo('Coal','余烬小炉',550,'燃烧目标倒下引燃邻敌','击败燃烧目标后，让其2.5格内至多3人各受12点伤害并燃烧2秒，持续伤害依赖燃烧强化','kill',3,
    c => c.a.burn > 0 && area(c,c.a,2.5,3,a=>{
      a.burn = Math.max(a.burn || 0,2);
      return zap(c,c.a,a,12,'scatter');
    }) && ring(c,c.a,2.5,'break'));
  combo('Vial','化学雪瓶',490,'毒或酸蚀转为冰霜','命中中毒或酸蚀目标时，使其减速55%持续2秒，并回复自己4点生命','hit',3.6,
    c => {
      if (!(c.a.poison > 0 || c.a.acid > 0) || !chill(c,c.a,.55,2)) return false;
      heal(c,4);
      return ring(c,c.a,.55);
    });
  combo('Pick','碎冰镐',600,'对缓速目标敲出冰片','命中缓速目标时追加14点伤害，另向其3格内一名敌人溅射14点伤害','hit',2.2,
    c => {
      if (!cooled(c.a)) return false;
      const b = closest(c,c.a,3,a=>a !== c.a);
      const struck = zap(c,c.p,c.a,14,'pierce');
      return zap(c,c.a,b,14,'scatter') || struck;
    });
  combo('Snowman','冰雕雪人',590,'时停期间命中引爆冰晶','时停中枪弹命中时，对命中点3格内至多4人各造成25点伤害','hit',1.8,
    c => c.s.freeze > 0 && area(c,c.a,3,4,a=>zap(c,c.a,a,25)) && ring(c,c.a,3));
  combo('Key','干扰钥匙',495,'击中被打断的敌人回弹','命中被打断的敌人时，为手中常规枪补充2发备弹并立即装入至多2发','hit',2,
    c => {
      if (!(c.a.jammed > 0) || !reserve(c,c.p.weapon,2)) return false;
      chamber(c,c.p.weapon,2);
      return true;
    });
  combo('Bell','回音风铃',500,'命中猫铃目标延长标记','命中带猫铃的活目标时，易伤延长1.5秒至多4秒，同时补4点护甲','hit',3,
    c => {
      if (!(c.a.bell > 0) || !hostile(c,c.a)) return false;
      c.a.bell = Math.min(4,c.a.bell+1.5);
      armor(c,4);
      return ring(c,c.a,.65);
    });
  combo('Crown','星星发卡',570,'触发天赋加快下次装填','射击天赋生效时，获得45%装填速度加成，持续3秒','hit',2,
    c => c.p.lastShot && c.p.lastShot.talent && boost(c,'reload',.45,3));
  combo('Comet','暴击彗星',610,'暴击向强敌弹跳','暴击时，从命中点向5格内另一名敌人追击28点，优先首领和精英','hit',2.6,
    c => c.p.lastShot && c.p.lastShot.crit &&
      zap(c,c.a,closest(c,c.a,5,a=>a!==c.a,a=>tough(a) ? 0 : 1),28,'bounce'));
  combo('Cheese','夹心奶酪',500,'持刀击败补主副弹匣','持近战武器击败敌人时，将主副常规枪各自至多三分之一匣备弹装入，向上取整','kill',2.6,
    c => {
      if (c.p.weapon !== c.p.slots.melee) return false;
      const {primary,secondary} = c.p.slots;
      const any = chamber(c,primary,Math.ceil(mag(primary)/3));
      return chamber(c,secondary,Math.ceil(mag(secondary)/3)) || any;
    });
  combo('Baton','星光魔棒',630,'工程设备集火强敌','7格内的精英或首领被减速、标记或腐蚀时，对其追加36点伤害，附近有炮塔则追加54点','scan',4,
    c => {
      const a = closest(c,c.p,7,b=>tough(b) && (cooled(b) || b.bell > 0 || b.acid > 0));
      if (!a) return false;
      const t = tower(c,a);
      return zap(c,t || c.p,a,t ? 54 : 36,'pierce');
    });

  const ids = Object.freeze(Object.keys(defs));
  window.Gadgets = {ids, defs:Object.freeze(defs), catalog, init, items, buy, begin, tick, end, hit, kill, hurt, fire, stats};
}());
