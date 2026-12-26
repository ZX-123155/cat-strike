// 生存进化按基础武器记账。效果只走次生伤害，既不重放扳机也不借用其他随机流。
(function () {
  'use strict';
  const recipes = {
    pistol: { name:'蜂后双刺', skill:'triple', round:'bounce', relic:'queen', color:'#ffdb49',
      desc:'双刺分击或集火', detail:'命中追加两枚18点蜂刺，分击4格内近敌。独敌或直接命中首领时集火。' },
    sheriff: { name:'赤角裁决', skill:'pinpoint', round:'shatter', relic:'rhino', color:'#ff7855',
      desc:'破盾并追斩残血', detail:'命中打碎盾牌，追击64点及已损生命的6%，合计上限284点。' },
    shorty: { name:'熔炉双吼', skill:'rescue', round:'fuse', relic:'bear', color:'#ff973a',
      desc:'整枪引燃扇面', detail:'任一弹丸命中，喷火灼烧前方5.5格、74°内所有敌人132点，2.8格内翻倍。' },
    frenzy: { name:'雷牙幻影', skill:'focus', round:'scatter', relic:'wolf', color:'#be93ff',
      desc:'连中两枪召雷', detail:'0.8秒内连续命中同一目标两次，0.12和0.24秒后各追击56点闪电。' },
    smg: { name:'毒沼喷泉', skill:'skate', round:'acid', relic:'frog', color:'#9eef48',
      desc:'四次命中留下毒泉', detail:'每命中4枪留下半径2.4格毒泉，立刻喷发，每0.3秒28点，共5次。最多两处。' },
    knife: { name:'霜翎月刃', skill:'leap', round:'ice', relic:'owl', color:'#86eeff',
      desc:'挥出减速月刃', detail:'挥刀放出110°月刃，扫过前方4.5格，每敌104点并减速50%持续1.2秒。' },
    rifle: { name:'破阵战矛', skill:'refit', round:'pierce', relic:'rhino', color:'#ff9566',
      desc:'战矛贯穿整列', detail:'命中追加32点，战矛沿命中方向再贯穿9格，对两侧各0.55格内的后排造成52点。' },
    mg: { name:'蜂巢机群', skill:'hunt', round:'bell', relic:'queen', color:'#fff282',
      desc:'六枪放飞猎蜂', detail:'每开6枪放飞3只猎蜂，间隔0.12秒，各追击10格内当前生命最高的敌人72点。' },
    hmg: { name:'熔心重炮', skill:'tail', round:'recycle', relic:'bear', color:'#ff6535',
      desc:'连中升温引发熔爆', detail:'0.3秒内连续命中，每枪叠加6点追击，至多48点。每8连中再引发2.6格、140点熔爆。' },
    sniper: { name:'极光天镜', skill:'scope', round:'cleanse', relic:'owl', color:'#67dcff',
      desc:'定点十字冰爆', detail:'命中处0.35秒后向四方各迸出4.5格冰线，线宽1.2格，伤害240点，中心1格内翻倍。' }
  };
  const ids = Object.keys(recipes);
  for (const id of ids) {
    const row = recipes[id];
    row.id = id;
    row.detail += '对首领伤害+50%。';
    Object.freeze(row);
  }
  Object.freeze(recipes);

  const eps = 1e-8;
  function init(s) {
    if (s.mode !== 'survival' || s.evolution) return;
    s.evolution = { owned:{}, run:null };
    if (s.phase === 'fight') begin(s);
  }
  function begin(s) {
    const e = s.evolution;
    if (s.mode !== 'survival' || !e || e.run && e.run.wave === s.wave) return;
    e.run = { wave:s.wave, blocked:{}, hit:null, fired:null, focus:null, lastHeat:-1,
      heat:0, gas:0, bees:0, pending:[], pools:[], waves:[] };
  }
  function end(s) {
    if (s.evolution) s.evolution.run = null;
  }
  function has(s,id) {
    return !!(s.mode === 'survival' && s.evolution && ids.includes(id) && s.evolution.owned[id]);
  }
  function sync(s) {
    const added = [], e = s.evolution, p = s.player;
    if (s.mode !== 'survival' || !e || !s.rogue || !s.treasures || !p || p.dead || p.hp<=0 ||
        (s.phase !== 'buy' && s.phase !== 'fight')) return added;
    const lv = s.rogue.levels;
    for (const id of ids) {
      const row = recipes[id];
      if (e.owned[id] || !p.owned.includes(id) || !(lv[row.skill]>0 && lv[row.round]>0 &&
          s.treasures.levels[row.relic]>0)) continue;
      e.owned[id] = true;
      // 首领死亡可能发生在实弹结算中间，当前枪和同枪的其余弹丸均不能倒推触发。
      if (e.run && p.lastShot) e.run.blocked[id] = p.lastShot;
      added.push(id);
    }
    return added;
  }
  function active(s) {
    const r = s.evolution && s.evolution.run;
    return s.mode === 'survival' && r && r.wave === s.wave && s.phase === 'fight' &&
      !s.countdown && !s.player.dead && s.player.hp>0 ? r : null;
  }
  function eligible(s,r) {
    const p = s.player, shot = p.lastShot;
    return shot && shot.weapon === p.weapon && has(s,p.weapon) && r.blocked[p.weapon] !== shot;
  }
  const hostile = (s,a) => a && a.team !== s.player.team && !a.dead && a.hp>0;
  const point = (a,angle,d) => ({ x:a.x+Math.cos(angle)*d, y:a.y+Math.sin(angle)*d });
  const pos = a => ({x:a.x, y:a.y});
  function visible(s,api,from,a) {
    return hostile(s,a) && api.visible(s.map,s.player,a) && (from===s.player || api.visible(s.map,from,a));
  }
  function damage(s,api,a,n) {
    if (hostile(s,a)) api.hit(s,a,a.kind==='boss' ? Math.round(n*1.5) : n);
  }
  function ring(s,a,type,radius,life) {
    s.effects.push({kind:'eng', type, x:a.x, y:a.y, z:a.kind==='drone'?.7:.34, radius, life, duration:life});
  }
  // 限制光迹长度。伤害仍对每个实际受击位置单独判断遮挡。
  function endpoint(s,api,from,angle,range) {
    let d=range;
    while (d>.1 && !api.visible(s.map,from,point(from,angle,d))) d-=.25;
    return d>.1 ? point(from,angle,d) : null;
  }
  function ray(s,api,from,angle,range,form) {
    const end=endpoint(s,api,from,angle,range);
    if (end) api.arc(s,'pierce',from,end,form);
  }

  function stingers(s,api,a) {
    const near = s.actors.filter(b=>b!==a && api.dist(a,b)<=4 && visible(s,api,a,b));
    near.sort((b,c)=>api.dist(a,b)-api.dist(a,c) || b.id-c.id);
    const first = hostile(s,a) ? a : near.shift();
    if (!first) return;
    const second = first.kind==='boss' ? first : near[0] || first;
    api.arc(s,'bounce',s.player,first,'pistol',-1);
    api.arc(s,'bounce',s.player,second,'pistol',1);
    if (first===second) {
      ring(s,first,'shatter',.4,.22);
      damage(s,api,first,36);
    } else {
      damage(s,api,first,18);
      damage(s,api,second,18);
    }
  }
  function verdict(s,api,a) {
    if (!hostile(s,a)) return;
    a.shield=0;
    api.arc(s,'thorns',s.player,a,'sheriff');
    ring(s,a,'shatter',.5,.28);
    damage(s,api,a,64+Math.min(220,Math.round(Math.max(0,a.maxHp-a.hp)*.06)));
  }
  function flame(s,api) {
    const p=s.player;
    // 只生成三束视觉火舌，伤害按每个敌人与扇面的交集结算一次。
    for (const offset of [-.48,0,.48]) {
      const a=p.a+offset, end=endpoint(s,api,p,a,5.5);
      if (!end) continue;
      s.effects.push({kind:'eng', type:'flame', a, x:p.x, y:p.y, tx:end.x, ty:end.y, tz:.35,
        life:.24, duration:.24});
    }
    for (const b of s.actors) {
      const d=api.dist(p,b);
      if (d<=5.5 && Math.cos(api.angle(p,b)-p.a)>=Math.cos(37*Math.PI/180) && visible(s,api,p,b))
        damage(s,api,b,d<=2.8 ? 264 : 132);
    }
  }
  function lightning(s,r,api,a) {
    const f=r.focus;
    if (!f || f.actor!==a || s.time-f.time>.8+eps) {
      r.focus={actor:a,time:s.time};
      return;
    }
    r.focus=null;
    if (!hostile(s,a)) return;
    api.sound('chain');
    for (const delay of [.12,.24]) r.pending.push({type:'bolt', delay, from:pos(s.player), actor:a});
  }
  function spray(s,api,pool) {
    ring(s,pool,'gas',2.4,.3);
    for (const b of s.actors) {
      if (api.dist(pool,b)<=2.4 && visible(s,api,pool,b)) damage(s,api,b,28);
    }
    pool.left--;
    pool.delay+=.3;
  }
  function fountain(s,r,api,a) {
    if (++r.gas<4) return;
    r.gas=0;
    if (r.pools.length===2) r.pools.shift();
    const pool={x:a.x,y:a.y,left:5,delay:0};
    r.pools.push(pool);
    spray(s,api,pool);
  }
  function crescent(s,api,w,d) {
    const before=w.radius;
    w.radius=Math.min(4.5,w.radius+d);
    // 以挥刀瞬间的位置和方向为准。新进入已经扫过的区域也不会补伤。
    for (const b of s.actors) {
      const gap=api.dist(w,b);
      if (gap<before || gap>w.radius || w.struck.has(b) ||
          Math.cos(api.angle(w,b)-w.a)<Math.cos(55*Math.PI/180) || !visible(s,api,w,b)) continue;
      w.struck.add(b);
      api.slow(b,.5,1.2);
      damage(s,api,b,104);
    }
    if (w.radius+eps<w.drawAt) return;
    w.drawAt+=1;
    let prev=null;
    for (let i=-3;i<=3;i++) {
      const edge=point(w,w.a+i*55*Math.PI/540,w.radius);
      if (!api.visible(s.map,w,edge)) { prev=null; continue; }
      if (prev && api.visible(s.map,prev,edge)) api.arc(s,'pierce',prev,edge,'knife');
      prev=edge;
    }
  }
  function spear(s,api,a) {
    const p=s.player, angle=api.angle(p,a), dx=Math.cos(angle), dy=Math.sin(angle);
    api.arc(s,'pierce',p,a,'rifle');
    ray(s,api,a,angle,9,'rifle');
    damage(s,api,a,32);
    for (const b of s.actors) {
      const x=b.x-a.x, y=b.y-a.y, ahead=x*dx+y*dy;
      if (ahead>0 && ahead<=9 && Math.abs(y*dx-x*dy)<=.55 && visible(s,api,a,b)) damage(s,api,b,52);
    }
  }
  function hunt(s,api,lane) {
    const p=s.player;
    let target=null;
    for (const b of s.actors) {
      if (api.dist(p,b)>10 || !visible(s,api,p,b)) continue;
      if (!target || b.hp>target.hp || b.hp===target.hp && b.id<target.id) target=b;
    }
    if (!target) return;
    api.arc(s,'bounce',p,target,'mg',lane);
    damage(s,api,target,72);
  }
  function furnace(s,r,api,a) {
    r.heat=s.time-r.lastHeat<=.3+eps ? r.heat+1 : 1;
    r.lastHeat=s.time;
    damage(s,api,a,6*Math.min(r.heat,8));
    if (r.heat%8) {
      ring(s,a,'break',.14+.04*Math.min(8,r.heat),.12);
      return;
    }
    api.boom(s,a,2.6);
    api.sound('detonation');
    for (const b of s.actors) {
      if (api.dist(a,b)<=2.6 && visible(s,api,a,b)) damage(s,api,b,140);
    }
  }
  function iceCross(s,api,q) {
    const dx=Math.cos(q.a), dy=Math.sin(q.a);
    for (let i=0;i<4;i++) ray(s,api,q,q.a+i*Math.PI/2,4.5,'sniper');
    ring(s,q,'pulse',1,.35);
    for (const b of s.actors) {
      const x=b.x-q.x, y=b.y-q.y, u=Math.abs(x*dx+y*dy), v=Math.abs(y*dx-x*dy);
      const center=api.dist(q,b)<=1;
      if ((center || Math.max(u,v)<=4.5 && Math.min(u,v)<=.6) && visible(s,api,q,b))
        damage(s,api,b,center ? 480 : 240);
    }
  }

  // hit 只接收整枪首个直接命中。短炮、刀、轻机枪由聚合后的 fire 单独处理。
  function hit(s,a,n,api) {
    const r=active(s), p=s.player;
    if (!r || !eligible(s,r) || r.hit===p.lastShot || !(n>0) || !a || a.team===p.team ||
        (p.lastShot.id!=null && p.lastShot.id!==a.id) ||
        !s.actors.includes(a) || !api.visible(s.map,p,a)) return;
    r.hit=p.lastShot;
    switch (p.weapon) {
      case 'pistol': stingers(s,api,a); break;
      case 'sheriff': verdict(s,api,a); break;
      case 'frenzy': lightning(s,r,api,a); break;
      case 'smg': fountain(s,r,api,a); break;
      case 'rifle': spear(s,api,a); break;
      case 'hmg': furnace(s,r,api,a); break;
      case 'sniper':
        ring(s,a,'battery',1,.35);
        r.pending.push({type:'cross',delay:.35,x:a.x,y:a.y,a:api.angle(p,a)});
        break;
    }
  }
  function fire(s,connected,api) {
    const r=active(s), p=s.player;
    if (!r || !p.lastShot || r.fired===p.lastShot) return;
    r.fired=p.lastShot;
    if (p.weapon!=='frenzy' || !connected || r.hit!==p.lastShot) r.focus=null;
    if (p.weapon!=='hmg' || !connected || r.hit!==p.lastShot) r.heat=0;
    if (!eligible(s,r)) return;
    if (p.weapon==='shorty' && connected) flame(s,api);
    if (p.weapon==='knife') {
      const wave={x:p.x,y:p.y,a:p.a,radius:0,drawAt:1.5,struck:new Set()};
      r.waves.push(wave);
      crescent(s,api,wave,1.5);
    }
    if (p.weapon==='mg' && ++r.bees===6) {
      r.bees=0;
      hunt(s,api,-1);
      r.pending.push({type:'bee',delay:.12,lane:1},{type:'bee',delay:.24,lane:0});
    }
  }
  function tick(s,dt,api) {
    const r=active(s);
    if (!r || !(dt>0) || !Number.isFinite(dt)) return;
    for (let i=0;i<r.pending.length;) {
      const q=r.pending[i];
      if ((q.delay-=dt)>eps) { i++; continue; }
      r.pending.splice(i,1);
      if (q.type==='cross') iceCross(s,api,q);
      else if (q.type==='bee') hunt(s,api,q.lane);
      else if (visible(s,api,q.from,q.actor) && s.actors.includes(q.actor)) {
        api.arc(s,'chain',s.player,q.actor,'frenzy');
        damage(s,api,q.actor,56);
      }
    }
    for (let i=r.pools.length-1;i>=0;i--) {
      const pool=r.pools[i];
      pool.delay-=dt;
      while (pool.left && pool.delay<=eps) spray(s,api,pool);
      if (!pool.left) r.pools.splice(i,1);
    }
    for (let i=r.waves.length-1;i>=0;i--) {
      const w=r.waves[i];
      crescent(s,api,w,dt*16);
      if (w.radius>=4.5-eps) r.waves.splice(i,1);
    }
  }
  window.Evolution={recipes,init,begin,end,has,sync,hit,fire,tick};
}());
