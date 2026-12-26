// 本局材料决定进化阶段。选路、配方查询和附伤都不消耗随机数。
(function () {
  'use strict';
  const colors = { queen:'#ffdb49', rhino:'#ff7855', bear:'#ff973a', wolf:'#be93ff', frog:'#9eef48', owl:'#86eeff' };
  const paths = {}, recipes = {}, power = [0,.25,.55,1], eps = 1e-8;
  function path(id,name,skill,round,relic,desc,detail,color) {
    const list = paths[id] || (paths[id]=[]);
    const row = Object.freeze({id,route:list.length,name,skill,round,relic,desc,
      detail:detail+'对首领+50%。',color:color||colors[relic]});
    if (!list.length) recipes[id]=row;
    list.push(row);
  }

  path('pistol','蜂后双刺','triple','bounce','queen','双刺分击或集火',
    '命中追加两枚45点蜂刺，分击4格内近敌。独敌或打中首领时集火。');
  path('pistol','雷牙连弧','pawPocket','scatter','wolf','电弧逐次跳跃',
    '命中追加72点，向3.5格内近敌连跳两次，各42点。不重复电击同一敌人。');
  path('pistol','沼心汲取','pawMint','capSip','frog','汲取敌人生命',
    '命中追加102点。附伤扣血时回复4点生命，回复间隔1秒。');

  path('sheriff','赤角裁决','pinpoint','shatter','rhino','破盾追斩残血',
    '命中拆盾，追加160点及已损生命的15%，合计至多710点。');
  path('sheriff','霜羽钉锤','pawWheel','ice','owl','钉住后落锤',
    '命中使目标减速60%持续1.4秒，0.3秒后追踪重击310点。');
  path('sheriff','蜂王通缉','pawDebt','capWarrant','queen','二次命中引爆悬赏',
    '首中追加145点并通缉2秒。再中该敌引爆540点，2.4格内旁敌各230点。');

  path('shorty','熔炉双吼','rescue','fuse','bear','整枪引燃扇面',
    '任一弹丸命中，向前5.5格、74°喷火330点，2.8格内翻倍。');
  path('shorty','赤角冲车','pawFan','pierce','rhino','直线冲锋拆盾',
    '任一弹丸命中，沿枪口向前冲击8.5格，宽2.4格，拆盾并造成575点。');
  path('shorty','霜翼回潮','pawBlast','capTide','owl','随身两轮冰潮',
    '整枪命中震击身边4.5格195点，减速50%持续1秒。0.4秒后随身再震315点。');

  path('frenzy','雷牙幻影','focus','scatter','wolf','连中两枪召雷',
    '0.8秒内连续两枪命中同一敌人，0.12和0.24秒后各追击140点。');
  path('frenzy','沼毒蚀骨','pawSpicy','acid','frog','每枪独立追毒',
    '命中追加42点，0.25秒和0.5秒后各追毒36点。多枪可叠加。');
  path('frenzy','熔火弹鼓','pawRapid','capEmber','bear','第三枪喷出火幕',
    '每开3枪向前5.5格、90°喷火360点，落空也计数。');

  path('smg','毒沼喷泉','skate','acid','frog','四次命中留下毒泉',
    '每中4枪留2.4格毒泉，立即喷发，间隔0.3秒，每次70点，共5次。最多两处。');
  path('smg','金蜂散阵','pawDodge','bounce','queen','蜂针追猎残敌',
    '命中追加54点，分射蜂针追击3.5格内血量最低的两名旁敌，各64点。');
  path('smg','铁蹄震地','pawSlide','capQuake','rhino','近身震地缓速',
    '每命中4枪震击身边4.5格350点，减速50%持续0.9秒。');

  path('knife','霜翎月刃','leap','ice','owl','挥出减速月刃',
    '挥刀扫出4.5格、110°月刃，每敌260点并减速50%持续1.2秒。');
  path('knife','熔环旋刃','pawSweep','fuse','bear','旋身横扫背后',
    '挥刀横扫身边3.3格，前半圈250点，身后半圈370点。');
  path('knife','雷牙飞刃','pawGuard','capBolt','wolf','回旋刃两次贯穿',
    '向前掷出8格、宽1.2格飞刃155点，0.28秒后沿原线返回175点。');

  path('rifle','破阵战矛','refit','pierce','rhino','战矛贯穿整列',
    '命中追加80点，沿弹道继续贯穿9格，对宽1.1格内后排造成130点。','#ff9566');
  path('rifle','雷狼双轨','pawBeat','scatter','wolf','弹道分叉扫后排',
    '命中追加91点，向左右各偏15°分叉贯穿8格，宽1.2格，后排各146点。');
  path('rifle','毒棘丛生','pawRail','capBriar','frog','交叉引爆毒棘',
    '命中追加68点并种棘3秒。打中另一敌人时引爆上处毒棘，半径2.5格，162点。');

  path('mg','蜂巢机群','hunt','bell','queen','六枪放飞猎蜂',
    '每开6枪放飞3只猎蜂，间隔0.12秒，各追击10格内血量最高的敌人180点。','#fff282');
  path('mg','沼泽绞盘','pawWall','fish','frog','毒蔓缠住近敌',
    '每开5枪缠住9格内最近的4敌，各190点并减速45%持续0.9秒。');
  path('mg','雷网风暴','pawBelt','capNet','wolf','两处弹孔拉网',
    '命中追加86点。1秒内相邻两次命中点间拉电网，宽1.4格，旁敌各135点。');

  path('hmg','熔心重炮','tail','recycle','bear','连中升温引发熔爆',
    '0.3秒内连中每枪叠15点至120点。每8连中再熔爆2.6格350点。','#ff6535');
  path('hmg','寒潮阵列','pawBrace','mend','owl','横切冰墙封路',
    '命中处横扫左右各4格，宽1.4格，各99点并减速45%持续0.6秒。');
  path('hmg','王巢卫星','pawAnchor','capHive','queen','卫蜂环绕护身',
    '每中5枪放卫蜂，立即扫身边3.6格，间隔0.2秒，每次125点，共4次。');

  path('sniper','极光天镜','scope','cleanse','owl','定点十字冰爆',
    '命中处0.35秒后十字冰爆，四臂各4.5格、宽1.2格，600点。中心1格翻倍。','#67dcff');
  path('sniper','天坠熔星','ambush','fuse','bear','落星轰炸整片',
    '命中追加310点，0.45秒后熔星砸向原处，半径3.6格，880点。');
  path('sniper','铁角贯日','pawLens','capHorn','rhino','远射蓄能击穿',
    '命中拆盾追加740点，每整格再加48点至12格。贯穿后方10格、宽1.4格710点。');

  path('rocket','赤钢裂星','pawFresh','shatter','rhino','裂片追击拆盾',
    '爆心6.5格内最近的6名敌人各受780点裂片伤害并拆盾。');
  path('rocket','霜翼封界','pawFuse','ice','owl','冰封爆炸区',
    '爆心5.2格内520点，冰封1.4秒。首领仅减速35%持续2秒。');
  path('rocket','毒沼云爆','pawFinish','acid','frog','毒雾向外扩散',
    '爆心毒雾从2.8格扩至5.2格，立即喷发，间隔0.45秒，每次225点，共5次。');
  const ids = Object.keys(paths);
  for (const id of ids) Object.freeze(paths[id]);
  Object.freeze(paths);
  Object.freeze(recipes);

  function init(s) {
    if (s.mode !== 'survival' || s.evolution) return;
    s.evolution = { owned:{}, selected:{}, stages:{}, unlocked:{}, run:null };
    if (s.phase === 'fight') begin(s);
  }
  function begin(s) {
    const e = s.evolution;
    if (s.mode !== 'survival' || !e || e.run && e.run.wave === s.wave) return;
    e.run = { wave:s.wave, blocked:{}, hit:null, fired:null, focus:null, lastHeat:-1,
      heat:0, gas:0, bees:0, fireDrum:0, stomp:0, vine:0, swarm:0, sip:0, marks:new Map(),
      thorn:null, net:null, pending:[], pools:[], waves:[] };
  }
  function end(s) {
    if (s.evolution) s.evolution.run = null;
  }
  const validIndex = i => i===0 || i===1 || i===2;
  function route(s,id) {
    return ids.includes(id) && s.evolution ? s.evolution.selected[id] || 0 : 0;
  }
  function recipe(s,id) {
    return ids.includes(id) ? paths[id][route(s,id)] : null;
  }
  // 预览也以本局所持材料为准，不修改选择、商店或终阶通知。
  function stage(s,id,index=route(s,id)) {
    if (s.mode!=='survival' || !s.evolution || !ids.includes(id) || !validIndex(index) ||
        !s.player.owned.includes(id) || !s.rogue) return 0;
    const row=paths[id][index], lv=s.rogue.levels;
    const count=Number(lv[row.skill]>0)+Number(lv[row.round]>0);
    return count===2 && s.treasures && s.treasures.levels[row.relic]>0 ? 3 : count;
  }
  function has(s,id) {
    return !!(s.mode==='survival' && s.evolution && ids.includes(id) && s.evolution.owned[id]);
  }
  function update(s,id) {
    const e=s.evolution, now=stage(s,id), old=e.stages[id]||0;
    if (old===now) return now;
    // 首领死亡可能发生在实弹结算途中。当枪保留原有小进化，不补发刚解锁的终阶。
    const shot=s.player.lastShot, r=e.run;
    if (r && shot && shot.weapon===id && (!r.blocked[id] || r.blocked[id].shot!==shot))
      r.blocked[id]={shot,level:old};
    e.stages[id]=now;
    if (now===3) e.owned[id]=true;
    else delete e.owned[id];
    return now;
  }
  function choose(s,id,index) {
    if (s.mode!=='survival' || s.phase!=='buy' || !s.evolution || !s.player ||
        s.player.dead || !(s.player.hp>0) || !ids.includes(id) ||
        !validIndex(index) || route(s,id)===index) return false;
    s.evolution.selected[id]=index;
    update(s,id);
    return true;
  }
  function sync(s) {
    const added=[], e=s.evolution, p=s.player;
    if (s.mode!=='survival' || !e || !s.rogue || !s.treasures || !p || p.dead || !(p.hp>0) ||
        (s.phase!=='buy' && s.phase!=='fight')) return added;
    for (const id of ids) {
      if (update(s,id)!==3) continue;
      // 通知按路线去重。切回已完成的路线只恢复能力。
      const bit=1<<route(s,id);
      if (e.unlocked[id]&bit) continue;
      e.unlocked[id]=(e.unlocked[id]||0)|bit;
      added.push(id);
    }
    return added;
  }
  function active(s) {
    const r=s.evolution && s.evolution.run;
    return s.mode==='survival' && r && !r.applying && r.wave===s.wave && s.phase==='fight' &&
      !s.countdown && !s.player.dead && s.player.hp>0 ? r : null;
  }
  function strength(s,r) {
    const p=s.player, shot=p.lastShot, id=p.weapon;
    if (!shot || shot.weapon!==id || id==='rocket' || !ids.includes(id)) return 0;
    const block=r.blocked[id];
    return power[block && block.shot===shot ? block.level : s.evolution.stages[id] || 0];
  }
  const hostile = (s,a) => a && a.team !== s.player.team && !a.dead && a.hp>0;
  const point = (a,angle,d) => ({ x:a.x+Math.cos(angle)*d, y:a.y+Math.sin(angle)*d });
  const pos = a => ({x:a.x, y:a.y});
  function visible(s,api,from,a) {
    return hostile(s,a) && api.visible(s.map,s.player,a) && (from===s.player || api.visible(s.map,from,a));
  }
  function damage(s,api,a,n,k) {
    if (!hostile(s,a)) return;
    // 只走次生伤害。即使扣血回调内有其他效果，也不能再次进入进化的命中和扳机入口。
    const r=s.evolution.run;
    r.applying=true;
    try { api.hit(s,a,Math.round(n*k*(a.kind==='boss' ? 1.5 : 1))); }
    finally { r.applying=false; }
  }
  function strip(a,k) {
    if (a.shield>0) a.shield=Math.floor(a.shield*(1-k)+eps);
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

  function stingers(s,api,a,k) {
    const near = nearby(s,api,a,4);
    const first = hostile(s,a) ? a : near.shift();
    if (!first) return;
    const second = first.kind==='boss' ? first : near[0] || first;
    api.arc(s,'bounce',s.player,first,'pistol',-1);
    api.arc(s,'bounce',s.player,second,'pistol',1);
    if (first===second) {
      ring(s,first,'shatter',.4,.22);
      damage(s,api,first,90,k);
    } else {
      damage(s,api,first,45,k);
      damage(s,api,second,45,k);
    }
  }
  function verdict(s,api,a,k) {
    if (!hostile(s,a)) return;
    strip(a,k);
    api.arc(s,'thorns',s.player,a,'sheriff');
    ring(s,a,'shatter',.5,.28);
    damage(s,api,a,160+Math.min(550,Math.max(0,a.maxHp-a.hp)*.15),k);
  }
  function flame(s,api,k,drum=false) {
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
      if (d<=5.5+eps && Math.cos(api.angle(p,b)-p.a)>=Math.cos((drum ? 45 : 37)*Math.PI/180)-eps && visible(s,api,p,b))
        damage(s,api,b,drum ? 360 : d<=2.8+eps ? 660 : 330,k);
    }
  }
  function lightning(s,r,api,a,k) {
    const f=r.focus;
    if (!f || f.actor!==a || s.time-f.time>.8+eps) {
      r.focus={actor:a,time:s.time};
      return;
    }
    r.focus=null;
    if (!hostile(s,a)) return;
    api.sound('chain');
    for (const delay of [.12,.24]) r.pending.push({type:'bolt', delay, from:pos(s.player), actor:a,k});
  }
  function spray(s,api,pool) {
    ring(s,pool,'gas',2.4,.3);
    area(s,api,pool,2.4,70,pool.k);
    pool.left--;
    pool.delay+=.3;
  }
  function fountain(s,r,api,a,k) {
    if (++r.gas<4) return;
    r.gas=0;
    if (r.pools.length===2) r.pools.shift();
    const pool={x:a.x,y:a.y,left:5,delay:0,k};
    r.pools.push(pool);
    spray(s,api,pool);
  }
  function crescent(s,api,w,d) {
    const before=w.radius;
    w.radius=Math.min(4.5,w.radius+d);
    // 以挥刀瞬间的位置和方向为准。新进入已经扫过的区域也不会补伤。
    for (const b of s.actors) {
      const gap=api.dist(w,b);
      if (gap<before-eps || gap>w.radius+eps || w.struck.has(b) ||
          Math.cos(api.angle(w,b)-w.a)<Math.cos(55*Math.PI/180)-eps || !visible(s,api,w,b)) continue;
      w.struck.add(b);
      api.slow(b,.5,1.2*w.k);
      damage(s,api,b,260,w.k);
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
  function spear(s,api,a,k) {
    const p=s.player, angle=api.angle(p,a), inside=stripLine(a,angle,9,1.1);
    api.arc(s,'pierce',p,a,'rifle');
    ray(s,api,a,angle,9,'rifle');
    damage(s,api,a,80,k);
    for (const b of s.actors) {
      if (inside(b) && visible(s,api,a,b)) damage(s,api,b,130,k);
    }
  }
  function hunt(s,api,lane,k) {
    const p=s.player;
    let target=null;
    for (const b of s.actors) {
      if (api.dist(p,b)>10+eps || !visible(s,api,p,b)) continue;
      if (!target || b.hp>target.hp || b.hp===target.hp && b.id<target.id) target=b;
    }
    if (!target) return;
    api.arc(s,'bounce',p,target,'mg',lane);
    damage(s,api,target,180,k);
  }
  function furnace(s,r,api,a,k) {
    r.heat=s.time-r.lastHeat<=.3+eps ? r.heat+1 : 1;
    r.lastHeat=s.time;
    damage(s,api,a,15*Math.min(r.heat,8),k);
    if (r.heat%8) {
      ring(s,a,'break',.14+.04*Math.min(8,r.heat),.12);
      return;
    }
    api.boom(s,a,2.6);
    api.sound('detonation');
    area(s,api,a,2.6,350,k);
  }
  function iceCross(s,api,q) {
    const dx=Math.cos(q.a), dy=Math.sin(q.a);
    for (let i=0;i<4;i++) ray(s,api,q,q.a+i*Math.PI/2,4.5,'sniper');
    ring(s,q,'pulse',1,.35);
    for (const b of s.actors) {
      const x=b.x-q.x, y=b.y-q.y, u=Math.abs(x*dx+y*dy), v=Math.abs(y*dx-x*dy);
      const center=api.dist(q,b)<=1+eps;
      if ((center || Math.max(u,v)<=4.5+eps && Math.min(u,v)<=.6+eps) && visible(s,api,q,b))
        damage(s,api,b,center ? 1200 : 600,q.k);
    }
  }

  // 同一条线或同一片范围命中同一敌人一次。边缘宽度按中心到中线的距离判断。
  function stripLine(from,angle,reach,width) {
    const dx=Math.cos(angle), dy=Math.sin(angle);
    return b=>{
      const x=b.x-from.x, y=b.y-from.y, ahead=x*dx+y*dy;
      return ahead>0 && ahead<=reach+eps && Math.abs(y*dx-x*dy)<=width/2+eps;
    };
  }
  function area(s,api,from,radius,n,k,slow=0,seconds=0,skip=null) {
    for (const b of s.actors) {
      if (b===skip || api.dist(from,b)>radius+eps || !visible(s,api,from,b)) continue;
      if (slow) api.slow(b,slow,seconds*k);
      damage(s,api,b,n,k);
    }
  }
  function nearby(s,api,from,radius,weak=false) {
    const list=s.actors.filter(b=>b!==from && api.dist(from,b)<=radius+eps && visible(s,api,from,b));
    return list.sort((b,c)=>(weak ? b.hp-c.hp : api.dist(from,b)-api.dist(from,c)) || b.id-c.id);
  }
  function circuit(s,api,a,k) {
    const seen=new Set([a]);
    api.arc(s,'chain',s.player,a,'pistol');
    damage(s,api,a,72,k);
    for (let i=0;i<2;i++) {
      const next=nearby(s,api,a,3.5).find(b=>!seen.has(b));
      if (!next) break;
      api.arc(s,'chain',a,next,'pistol');
      damage(s,api,next,42,k);
      seen.add(next);
      a=next;
    }
  }
  function sip(s,r,api,a,k) {
    if (!hostile(s,a)) return;
    const p=s.player, before=a.hp;
    api.arc(s,'mend',a,p,'pistol');
    damage(s,api,a,102,k);
    if (before>a.hp && p.hp<p.maxHp && s.time+eps>=r.sip) {
      api.heal(p,4*k);
      r.sip=s.time+1;
    }
  }
  function hammer(s,r,api,a,k) {
    if (!hostile(s,a)) return;
    ring(s,a,'pulse',.6,.3);
    api.slow(a,.6,1.4*k);
    r.pending.push({type:'hammer',delay:.3,from:pos(s.player),actor:a,k});
  }
  function warrant(s,r,api,a,k) {
    const until=r.marks.get(a);
    if (!(until>=s.time-eps)) {
      if (!hostile(s,a)) return;
      r.marks.set(a,s.time+2);
      ring(s,a,'battery',.66,.32);
      damage(s,api,a,145,k);
      return;
    }
    r.marks.delete(a);
    api.boom(s,a,2.4);
    damage(s,api,a,540,k);
    area(s,api,a,2.4,230,k,0,0,a);
  }
  function ram(s,api,k) {
    const p=s.player, inside=stripLine(p,p.a,8.5,2.4);
    ray(s,api,p,p.a,8.5,'shorty');
    for (const b of s.actors) {
      if (!inside(b) || !visible(s,api,p,b)) continue;
      strip(b,k);
      ring(s,b,'shatter',.44,.24);
      damage(s,api,b,575,k);
    }
  }
  function tide(s,r,api,k) {
    ring(s,s.player,'pulse',4.5,.4);
    area(s,api,s.player,4.5,195,k,.5,1);
    r.pending.push({type:'tide',delay:.4,k});
  }
  function venom(s,r,api,a,k) {
    if (!hostile(s,a)) return;
    ring(s,a,'gas',.42,.22);
    damage(s,api,a,42,k);
    if (!hostile(s,a)) return;
    for (const delay of [.25,.5]) r.pending.push({type:'venom',delay,from:pos(s.player),actor:a,k});
  }
  function swarm(s,api,a,k) {
    const targets=nearby(s,api,a,3.5,true).slice(0,2);
    api.arc(s,'bounce',s.player,a,'smg');
    damage(s,api,a,54,k);
    for (const b of targets) {
      api.arc(s,'bounce',a,b,'smg',b===targets[0] ? -1 : 1);
      damage(s,api,b,64,k);
    }
  }
  function spin(s,api,k) {
    const p=s.player;
    ring(s,p,'break',3.3,.24);
    for (const b of s.actors) {
      if (api.dist(p,b)>3.3+eps || !visible(s,api,p,b)) continue;
      api.arc(s,'thorns',p,b,'knife');
      damage(s,api,b,Math.cos(api.angle(p,b)-p.a)<-eps ? 370 : 250,k);
    }
  }
  function blade(s,api,from,k,back) {
    const inside=stripLine(from,from.a,8,1.2), end=endpoint(s,api,from,from.a,8);
    if (end) api.arc(s,'chain',back ? end : from,back ? from : end,'knife');
    for (const b of s.actors) {
      if (inside(b) && visible(s,api,from,b)) damage(s,api,b,back ? 175 : 155,k);
    }
  }
  function rails(s,api,a,k) {
    const angle=api.angle(s.player,a), split=Math.PI/12;
    const left=stripLine(a,angle-split,8,1.2), right=stripLine(a,angle+split,8,1.2);
    api.arc(s,'chain',s.player,a,'rifle');
    for (const offset of [-split,split]) ray(s,api,a,angle+offset,8,'rifle');
    damage(s,api,a,91,k);
    for (const b of s.actors) {
      if (b!==a && (left(b)||right(b)) && visible(s,api,a,b)) damage(s,api,b,146,k);
    }
  }
  function thorns(s,r,api,a,k) {
    const prev=r.thorn;
    r.thorn={x:a.x,y:a.y,actor:a,until:s.time+3,k};
    ring(s,a,'gas',.48,.24);
    damage(s,api,a,68,k);
    if (!prev || prev.actor===a || prev.until<s.time-eps) return;
    ring(s,prev,'gas',2.5,.28);
    area(s,api,prev,2.5,162,prev.k);
  }
  function vines(s,api,k) {
    for (const b of nearby(s,api,s.player,9).slice(0,4)) {
      api.arc(s,'mend',s.player,b,'mg');
      api.slow(b,.45,.9*k,'gas');
      damage(s,api,b,190,k);
    }
  }
  function net(s,r,api,a,k) {
    const prev=r.net;
    r.net={x:a.x,y:a.y,until:s.time+1};
    api.arc(s,'chain',s.player,a,'mg');
    damage(s,api,a,86,k);
    if (!prev || prev.until<s.time-eps || !api.visible(s.map,prev,a)) return;
    const length=api.dist(a,prev);
    if (length<eps) return;
    const inside=stripLine(a,api.angle(a,prev),length,1.4);
    api.arc(s,'chain',prev,a,'mg');
    for (const b of s.actors) {
      if (b!==a && inside(b) && visible(s,api,prev,b) && api.visible(s.map,a,b)) damage(s,api,b,135,k);
    }
  }
  function iceWall(s,api,a,k) {
    const angle=api.angle(s.player,a), dx=Math.cos(angle), dy=Math.sin(angle);
    for (const side of [-1,1]) ray(s,api,a,angle+side*Math.PI/2,4,'hmg');
    for (const b of s.actors) {
      const x=b.x-a.x, y=b.y-a.y;
      if (Math.abs(x*dx+y*dy)>.7+eps || Math.abs(y*dx-x*dy)>4+eps || !visible(s,api,a,b)) continue;
      api.slow(b,.45,.6*k);
      damage(s,api,b,99,k);
    }
  }
  function guard(s,api,k) {
    ring(s,s.player,'battery',3.6,.2);
    area(s,api,s.player,3.6,125,k);
  }
  function meteor(s,r,api,a,k) {
    ring(s,a,'battery',3.6,.45);
    damage(s,api,a,310,k);
    r.pending.push({type:'meteor',delay:.45,x:a.x,y:a.y,k});
  }
  function lance(s,api,a,k) {
    const p=s.player, angle=api.angle(p,a), inside=stripLine(a,angle,10,1.4);
    api.arc(s,'pierce',p,a,'sniper');
    ray(s,api,a,angle,10,'sniper');
    strip(a,k);
    damage(s,api,a,740+48*Math.min(12,Math.floor(api.dist(p,a)+eps)),k);
    for (const b of s.actors) {
      if (inside(b) && visible(s,api,a,b)) damage(s,api,b,710,k);
    }
  }
  // 火箭按原生爆炸的三维距离判断，仰射越过头顶不会在地面触发范围伤害。
  function blastTargets(s,api,q,radius) {
    const sim=window.Sim, list=[];
    for (const b of s.actors) {
      if (!hostile(s,b)) continue;
      const z=sim.heightOf(b)*.42+sim.elevation(b,s.aiTime);
      const d=Math.hypot(q.x-b.x,q.y-b.y,q.z-z);
      if (d<=radius+eps && visible(s,api,q,b)) list.push({b,d});
    }
    return list;
  }
  function cloud(s,api,q,k,radius) {
    ring(s,q,'gas',radius,.45);
    for (const {b} of blastTargets(s,api,q,radius)) damage(s,api,b,225,k);
  }
  function rocket(s,q,api) {
    const r=active(s);
    // 最后一发离膛时库存已移除。只认弹体快照，不读取当前手持枪或爆炸之后的材料。
    if (!r || !q || q.kind!=='rocket' || !q.report || q.report.weapon!=='rocket' ||
        q.evoDone || !validIndex(q.evoRoute) || !Number.isInteger(q.evoStage) ||
        !power[q.evoStage] || ![q.x,q.y,q.z].every(Number.isFinite)) return false;
    const k=power[q.evoStage];
    q.evoDone=true;
    if (q.evoRoute===0) {
      ring(s,q,'break',6.5,.34);
      const list=blastTargets(s,api,q,6.5).sort((a,b)=>a.d-b.d || a.b.id-b.b.id);
      for (const {b} of list.slice(0,6)) {
        api.arc(s,'scatter',q,b,'rocket');
        ring(s,b,'shatter',.5,.27);
        strip(b,k);
        damage(s,api,b,780,k);
      }
    } else if (q.evoRoute===1) {
      ring(s,q,'pulse',5.2,.45);
      for (const {b} of blastTargets(s,api,q,5.2)) {
        if (b.kind==='boss') api.slow(b,.7,2*k);
        else api.interrupt(b,1.4*k,'ice');
        damage(s,api,b,520,k);
      }
    } else {
      cloud(s,api,q,k,2.8);
      for (let i=1;i<5;i++) r.pending.push({type:'cloud',delay:i*.45,x:q.x,y:q.y,z:q.z,k,radius:2.8+i*.6});
    }
    return true;
  }
  function every(r,field,count) {
    r[field]=(r[field]+1)%count;
    return !r[field];
  }
  // 只接收整枪首个直接命中。按开枪时的阶段保存每一份延迟伤害。
  function hit(s,a,n,api) {
    const r=active(s), p=s.player;
    if (!r || r.hit===p.lastShot || !(n>0) || !a || a.team===p.team) return;
    const k=strength(s,r), i=route(s,p.weapon);
    if (!k || (p.lastShot.id!=null && p.lastShot.id!==a.id) ||
        !s.actors.includes(a) || !api.visible(s.map,p,a)) return;
    r.hit=p.lastShot;
    switch (p.weapon) {
      case 'pistol':
        if (i===0) stingers(s,api,a,k);
        if (i===1) circuit(s,api,a,k);
        if (i===2) sip(s,r,api,a,k);
        break;
      case 'sheriff':
        if (i===0) verdict(s,api,a,k);
        if (i===1) hammer(s,r,api,a,k);
        if (i===2) warrant(s,r,api,a,k);
        break;
      case 'frenzy':
        if (i===0) lightning(s,r,api,a,k);
        if (i===1) venom(s,r,api,a,k);
        break;
      case 'smg':
        if (i===0) fountain(s,r,api,a,k);
        if (i===1) swarm(s,api,a,k);
        if (i===2 && every(r,'stomp',4)) {
          ring(s,p,'break',4.5,.28);
          area(s,api,p,4.5,350,k,.5,.9);
        }
        break;
      case 'rifle':
        if (i===0) spear(s,api,a,k);
        if (i===1) rails(s,api,a,k);
        if (i===2) thorns(s,r,api,a,k);
        break;
      case 'mg':
        if (i===2) net(s,r,api,a,k);
        break;
      case 'hmg':
        if (i===0) furnace(s,r,api,a,k);
        if (i===1) iceWall(s,api,a,k);
        if (i===2 && every(r,'swarm',5)) {
          guard(s,api,k);
          for (const delay of [.2,.4,.6]) r.pending.push({type:'guard',delay,k});
        }
        break;
      case 'sniper':
        if (i===0) {
          ring(s,a,'battery',1,.35);
          r.pending.push({type:'cross',delay:.35,x:a.x,y:a.y,a:api.angle(p,a),k});
        }
        if (i===1) meteor(s,r,api,a,k);
        if (i===2) lance(s,api,a,k);
        break;
    }
  }
  // 短炮要等全部弹丸结算。刀、弹鼓和无人蜂群允许挥空或打空。
  function fire(s,connected,api) {
    const r=active(s), p=s.player;
    if (!r || !p.lastShot || r.fired===p.lastShot) return;
    r.fired=p.lastShot;
    if (p.weapon!=='frenzy' || !connected || r.hit!==p.lastShot) r.focus=null;
    if (p.weapon!=='hmg' || !connected || r.hit!==p.lastShot) r.heat=0;
    const k=strength(s,r), i=route(s,p.weapon);
    if (!k) return;
    if (p.weapon==='shorty' && connected) {
      if (i===0) flame(s,api,k);
      if (i===1) ram(s,api,k);
      if (i===2) tide(s,r,api,k);
    }
    if (p.weapon==='knife') {
      if (i===0) {
        const wave={x:p.x,y:p.y,a:p.a,radius:0,drawAt:1.5,struck:new Set(),k};
        r.waves.push(wave);
        crescent(s,api,wave,1.5);
      }
      if (i===1) spin(s,api,k);
      if (i===2) {
        blade(s,api,p,k,false);
        r.pending.push({type:'blade',delay:.28,x:p.x,y:p.y,a:p.a,k});
      }
    }
    if (p.weapon==='frenzy' && i===2 && every(r,'fireDrum',3)) flame(s,api,k,true);
    if (p.weapon==='mg' && i===0 && every(r,'bees',6)) {
      hunt(s,api,-1,k);
      r.pending.push({type:'bee',delay:.12,lane:1,k},{type:'bee',delay:.24,lane:0,k});
    }
    if (p.weapon==='mg' && i===1 && every(r,'vine',5)) vines(s,api,k);
  }
  function resolve(s,api,q) {
    const k=q.k;
    switch (q.type) {
      case 'cross': iceCross(s,api,q); break;
      case 'bee': hunt(s,api,q.lane,k); break;
      case 'blade': blade(s,api,q,k,true); break;
      case 'guard': guard(s,api,k); break;
      case 'cloud': cloud(s,api,q,k,q.radius); break;
      case 'tide':
        ring(s,s.player,'pulse',4.5,.25);
        area(s,api,s.player,4.5,315,k);
        break;
      case 'meteor':
        api.boom(s,q,3.6);
        area(s,api,q,3.6,880,k);
        break;
      case 'bolt':
      case 'hammer':
      case 'venom':
        if (!visible(s,api,q.from,q.actor) || !s.actors.includes(q.actor)) break;
        if (q.type==='bolt') api.arc(s,'chain',s.player,q.actor,'frenzy');
        if (q.type==='hammer') api.arc(s,'pierce',s.player,q.actor,'sheriff');
        if (q.type==='venom') ring(s,q.actor,'gas',.36,.2);
        damage(s,api,q.actor,q.type==='bolt' ? 140 : q.type==='hammer' ? 310 : 36,k);
        break;
    }
  }
  function tick(s,dt,api) {
    const r=active(s);
    if (!r || !(dt>0) || !Number.isFinite(dt)) return;
    for (let i=0;i<r.pending.length;) {
      const q=r.pending[i];
      if ((q.delay-=dt)>eps) { i++; continue; }
      r.pending.splice(i,1);
      resolve(s,api,q);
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
  window.Evolution={recipes,paths,init,begin,end,route,stage,recipe,choose,has,sync,hit,fire,rocket,tick};
}());
