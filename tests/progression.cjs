// node tests/progression.cjs [每图种子数] [目标波数] [--new-maps|--all-maps] [--weapons] [--head] [--hip] [--jsonl] [--trace]
// [--cover] [--weapon=smg] [--level=impossible]
// 可选一项历史参数对照 [--classic|--baseline|--light-elite|--costly-defense]
// 只用真实动作、公开商店与固定时步，绝不改写角色状态、奖励或战斗结算。
'use strict';
const assert = require('node:assert/strict');
const { track } = require('./balance.cjs');
const args = process.argv.slice(2);
const useCover=args.includes('--cover');
const choice=args.find(a=>a.startsWith('--weapon='))?.slice(9);
const level=args.find(a=>a.startsWith('--level='))?.slice(8);
const weapons = choice ? [choice] : args.includes('--weapons') ? ['pistol','sheriff','shorty','frenzy','smg','rifle','mg','hmg','sniper','knife'] : ['rifle'];
const zone = args.includes('--head') ? 'head' : 'body';
const hip = args.includes('--hip');
const controls = ['--classic', '--baseline', '--light-elite', '--costly-defense'].filter(k => args.includes(k));
assert.ok(controls.length <= 1, '一次只比较一项改动');
const classic = controls[0] === '--classic';
const defense = controls[0] === '--baseline' ? 110 : controls[0] === '--costly-defense' ? 250 : 200;
const lightElite = controls[0] === '--light-elite';
global.window = {};
require('../game/maps.js');
if (defense !== 200 || lightElite) {
  // 对照试验只在当前测试进程切换一组常量，无需改动游戏文件。
  const filename = require.resolve('../game/growth.js');
  const source = require('node:fs').readFileSync(filename, 'utf8');
  const variant = lightElite ? source.replace('elite: [125, 12]', 'elite: [110, 10]') :
    source.replace('const defenseSlope = 200;', 'const defenseSlope = ' + defense + ';');
  assert.notEqual(variant, source, '请核对成长定价或精英参数并更新对照实验');
  require('node:vm').runInThisContext(variant, { filename });
} else require('../game/growth.js');
require('../game/rogue.js');
require('../game/engineer.js');
require('../game/bounty.js');
require('../game/bosses.js');
require('../game/treasures.js');
require('../game/evolution.js');
require('../game/gadgets.js');
require('../game/market.js');
require('../game/sim.js');
const { Sim, Growth, Market } = window;
const policies = {
  supply: [],
  assault: ['damage','haste','crit','chain','blast','reload','burn','poison','leech','health'],
  sustain: ['health','leech','regen','damage','slow','thorns','haste','crit','reload','blast']
};
const numbers = args.filter(v => !v.startsWith('--')).map(Number);
const [count = 8, horizon = 12] = numbers;
const trace = args.includes('--trace');
const jsonl = args.includes('--jsonl') || trace;
assert.ok(Number.isInteger(count) && count > 0 && Number.isInteger(horizon) && horizon > 0);
const newMaps = args.includes('--new-maps');
const allMaps = args.includes('--all-maps');
const maps = allMaps ? ['dock','town','pine','market','reef','park'] : newMaps ? ['pine','market'] : ['dock','town'];
if (choice) assert.ok(Sim.weapons[choice] && 'price' in Sim.weapons[choice], '无效常规武器');
if (level) assert.ok(Object.hasOwn(Sim.rules,level), '无效难度');
const difficulties = level ? [level] : Object.keys(Sim.rules);
const arrivals = { medic: 3, flamer: 4, elite: 5, toxic: 6, frost: 7 };
// 旧阵型对照只推迟新兵解锁时间。战斗、地形、奖励、倒计时和购物策略共用当版代码。
for (const [id, wave] of Object.entries(arrivals)) {
  assert.equal(Sim.enemies[id].wave, wave);
  if (classic) Sim.enemies[id].wave = Infinity;
}
const seedOf = i => Math.imul(i + 1244, 1597334677) >>> 0;
const fixed = n => Math.round(n * 100) / 100;
const mean = a => a.reduce((sum, n) => sum + n, 0) / a.length;
const quantile = (list, q) => list[Math.floor((list.length - 1) * q)];

function control(s, tick) {
  const p = s.player;
  const gun = Sim.weapons[p.weapon];
  const { nearest, turn, tilt, fire } = track(Sim, s, gun.mag ? zone : 'body', .21, .3);
  const input = { turn, tilt, fire, jump: tick % 24 === 0,
    aim: !hip && !!gun.mag && Number.isFinite(nearest) && nearest >= 4 && Math.abs(turn) < .12,
    right: nearest < 4 ? (tick % 32 < 16 ? .25 : -.25) : 0,
    reload: !Number.isFinite(nearest) && p.ammo < gun.mag * .4 };
  if (gun.mag && !p.ammo && !p.reserve) {
    input.switchTo = Object.values(Sim.slots(p)).find(id => id && (p.stock[id].ammo || p.stock[id].reserve)) || 'knife';
  }
  // 近战先转向，接近一格后停下。丢失目标时原地搜索，避免绕着敌人空转。
  if (p.weapon === 'knife' && Number.isFinite(nearest) && nearest > 1 && Math.abs(turn) < .18) {
    input.forward = 1;
    if (p.speed < .15) {
      // 视线能穿过墙边时，角色的碰撞半径仍可能被墙卡住。往当前格中心侧移。
      const x = Math.floor(p.x) + .5 - p.x, y = Math.floor(p.y) + .5 - p.y;
      input.right = Math.sign(y * Math.cos(p.a) - x * Math.sin(p.a));
    }
  }
  return input;
}
function shop(s, policy, log) {
  const p = s.player, priorities = policies[policy];
  function buy(id) {
    const before = p.money;
    Sim.buy(s, id);
    if (before > p.money) {
      log.spent += before - p.money;
      log.buys.push(id);
    }
    assert.ok(p.money >= 0 && p.money <= before);
  }
  // 三组均不购买天赋或弹头，保持只比较军需与两种强化优先级。
  // 共用首波手枪。机枪和狙击枪先攒金币，买到前用手枪过渡。
  const primary = log.weapon;
  if (!p.owned.includes(primary)) buy(primary);
  if (!p.owned.includes(primary)) return;
  if (p.stock[primary].reserve < Sim.weapons[primary].mag * 10 / 3) buy('ammo');
  if (p.armor < 30) buy('armor');
  let upgraded = 0, refreshed = false;
  while (priorities.length && upgraded < 3) {
    const cards = Market.items(s).filter(o => o.kind === 'growth');
    const pick = priorities.find(id => cards.some(c => c.id === id && !c.disabled));
    if (!refreshed && p.money >= Growth.refreshCost(s) + 650 &&
        (!pick || priorities.indexOf(pick) >= 4)) {
      buy('refresh');
      refreshed = true;
      continue;
    }
    if (!pick) break;
    buy(pick);
    upgraded++;
  }
}

function verifyWave(s) {
  assert.ok(Number.isFinite(s.player.hp) && s.player.hp > 0);
  assert.equal(s.actors.length, Sim.roster(s.wave,s.difficulty).length);
  const count = id => s.actors.filter(a => a.kind === id).length;
  assert.equal(count('boss'), Number(s.wave % 5 === 0));
  for (const [id, wave] of Object.entries(arrivals)) {
    assert.equal(count(id), Number(!classic && s.wave >= wave), id + ' at ' + s.wave);
  }
  for (const a of s.actors) {
    const expected = Growth.enemy(s.wave, a.kind);
    assert.equal(s.map.grid[Math.floor(a.y)][Math.floor(a.x)], 0, a.kind + ' 出生格被阻挡');
    assert.equal(a.hp, expected.hp);
    assert.equal(a.damage, Math.round(expected.damage*Sim.rules[s.difficulty].damage));
  }
}

// 利用关店后的三秒走位。根据地形挑选背靠墙、可见远处来路较少的位置。
// 确定路线时下一波尚未生成，仅读取公开地图与自身位置，移动和换弹都通过正常输入执行。
function coverRoute(s, speed){
  const grid=s.map.grid, p=s.player;
  const queue=[{x:Math.floor(p.x),y:Math.floor(p.y),path:[]}], seen=new Set();
  const reach=Math.floor(speed*2.7);
  let best, minExposure=Infinity;
  for (const cell of queue){
    const {x,y,path}=cell;
    if (grid[y][x] || seen.has(y*grid[0].length+x)) continue;
    seen.add(y*grid[0].length+x);
    const rays=[];
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12,dx=Math.cos(a),dy=Math.sin(a);
      let d=.25;
      while(d<13&&!grid[Math.floor(y+.5+d*dy)][Math.floor(x+.5+d*dx)])d+=.25;
      rays.push(d);
    }
    const exposure=rays.reduce((sum,d)=>sum+Math.min(d,8),0)+.1*path.length;
    if (exposure<minExposure){
      const a=rays.indexOf(Math.max(...rays))*Math.PI/12;
      minExposure=exposure;
      best={path:path.slice(),a};
    }
    if(path.length<reach) for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const step={x:x+dx,y:y+dy};
      queue.push({...step,path:path.concat(step)});
    }
  }
  return best;
}
function reposition(s, switchTo) {
  const p=s.player,speed=Sim.weapons[switchTo].speed, route=coverRoute(s,speed);
  const path=route.path;
  for(let i=0;i<30;i++){
    const input=i?{}:{reload:true,switchTo};
    if (path.length){
      const {x,y}=path[0];
      const dx=x+.5-p.x,dy=y+.5-p.y,d=Math.hypot(dx,dy);
      const scale=1/Math.max(.1*speed,d);
      input.forward=(dx*Math.cos(p.a)+dy*Math.sin(p.a))*scale;
      input.right=(dy*Math.cos(p.a)-dx*Math.sin(p.a))*scale;
      if (d<=.1*speed+1e-5) path.shift();
    } else {
      input.turn=route.a-p.a;
      input.level=true;
    }
    Sim.step(s,input,.1);
  }
}

function run(seed, map, difficulty, policy, weapon) {
  const s = Sim.create('survival', map, 5, 'attack', seed, difficulty);
  assert.equal(s.map.id, map);
  verifyWave(s);
  const balance = (classic ? 'classic' : lightElite ? 'light-elite' : 'special') + '-defense' + defense;
  const log = { balance, useCover, policy, weapon, zone, hip, seed, map, difficulty,
    horizon, buys: [], spent: 0, countdownHp: 0, countdowns: 0, equippedAt: null, shots: 0, hits: 0,
    firstClearSec: null, firstClearHp: null, longestWave: 0, longestSearch: 0, searchWave: 0 };
  // 只观测首波之后指定武器的直接攻击。命中判定和散布全部由游戏处理。
  let hitReported=false;
  Sim.onSound = id => {
    if (s.wave <= 1 || s.player.weapon !== weapon) return;
    if (id === weapon) { log.shots++; hitReported=false; }
    if (['hit','headHit','headKill'].includes(id) && !hitReported && s.player.lastShot && s.player.lastShot.weapon===weapon) {
      log.hits++; hitReported=true;
    }
  };
  if (trace) log.history = [];
  let tick = 0, cleared = 0, waveStart = 0, searching = 0, unseen = 0;
  while (s.phase !== 'end' && cleared < horizon) {
    // 触碰经验球后必须领取奖励才能继续计时。三组均选第一张，避免对照停在弹窗。
    if (s.xp.choices.length) {
      assert.ok(Sim.claim(s, s.xp.choices[0].id));
      continue;
    }
    if (s.phase === 'buy') {
      cleared = s.wave;
      assert.equal(s.timer, 0);
      assert.ok(Object.values(s.player.debuffs).every(t => t === 0), '过关后残留异常状态');
      assert.equal(Market.items(s).length, 6);
      if (cleared === 1) {
        assert.equal(s.player.money, Sim.gold(difficulty,300)+s.actors.length*Sim.gold(difficulty,200)+s.headGold);
        log.firstClearSec = fixed(s.time);
        log.firstClearHp = s.player.hp;
      }
      if (cleared === horizon) break;
      const event = trace && { wave: cleared, money: s.player.money, offers: Market.items(s), hp: s.player.hp };
      const offset = log.buys.length;
      shop(s, policy, log);
      const time = s.time, paidHp = s.player.hp, healed = s.player.healed;
      Sim.step(s, {}, 120);
      assert.equal(s.time, time);
      assert.equal(s.player.hp, paidHp);
      assert.equal(s.player.healed, healed);
      assert.equal(Sim.closeShop(s), true);
      assert.equal(s.phase, 'countdown');
      assert.equal(s.timer, 3);
      const switchTo = s.player.slots.primary === 'rocket' ? 'rocket' : s.player.owned.includes(weapon) ? weapon : 'pistol';
      if (useCover) reposition(s, switchTo);
      else Sim.step(s, { reload: true, switchTo }, 3);
      assert.equal(s.phase, 'fight');
      assert.equal(s.wave, cleared + 1);
      assert.equal(s.player.weapon, switchTo);
      if (switchTo === weapon && !log.equippedAt) log.equippedAt = s.wave;
      verifyWave(s);
      assert.ok(Math.abs(s.time - time - 3) < 1e-8);
      const countdownHp = s.player.hp - paidHp;
      log.countdowns++;
      log.countdownHp += countdownHp;
      if (trace) log.history.push({ ...event, bought: log.buys.slice(offset), left: s.player.money,
        paidHp, countdownHp, switchTo });
      waveStart = s.time;
      searching = unseen = 0;
    }
    if (s.time - waveStart >= 100) break;
    const input = control(s, tick++);
    // 搜索一整圈仍没有射击机会时，靠侧移改变视线，避免隔着墙角持续对峙。
    searching = input.fire ? 0 : searching + 1;
    if (searching > 30 && searching % 30 < 9) input.right = 1;
    Sim.step(s, input, .1);
    log.longestWave = Math.max(log.longestWave, fixed(s.time - waveStart));
    unseen = s.actors.some(a => !a.dead && a.target === 0) || input.fire ? 0 : unseen + 1;
    if (unseen / 10 > log.longestSearch) {
      log.longestSearch = unseen / 10;
      log.searchWave = s.wave;
    }
  }
  Sim.onSound = null;
  assert.ok(log.hits <= log.shots);
  const stop = cleared === horizon ? 'target' : s.player.dead ? 'dead' : 'timeout';
  return Object.assign(log, { cleared, stop, seconds: fixed(s.time), kills: s.player.kills, coins: s.player.money,
    hp: s.player.hp, upgrades: Object.values(Growth.levels(s)).reduce((sum, lv) => sum + lv, 0),
    levels: Growth.levels(s), rerolls: log.buys.filter(id => id === 'refresh').length });
}
function compare(difficulty, policy, weapon, group) {
  const results = [];
  for (const map of group) for (let i = 0; i < count; i++) {
    const seed = seedOf(i);
    try {
      const row = run(seed, map, difficulty, policy, weapon);
      results.push(row);
      if (jsonl) console.log(JSON.stringify(row));
    } catch (err) {
      console.error({ seed, map, difficulty, policy, weapon, zone });
      throw err;
    }
  }
  const waves = results.map(r => r.cleared).sort((a,b) => a - b);
  const pct = wave => fixed(100 * mean(waves.map(n => Number(n >= wave))));
  const countdowns = results.reduce((sum, r) => sum + r.countdowns, 0);
  const recovery = results.reduce((sum, r) => sum + r.countdownHp, 0);
  const shots = results.reduce((sum, r) => sum + r.shots, 0);
  const hits = results.reduce((sum, r) => sum + r.hits, 0);
  const opening = results.filter(r => r.firstClearSec !== null);
  return { map: group.join('+'), difficulty, policy, weapon, n: results.length, mean: fixed(mean(waves)),
    wave1: opening.length, sec1: opening.length ? fixed(mean(opening.map(r => r.firstClearSec))) : null,
    hp1: opening.length ? fixed(mean(opening.map(r => r.firstClearHp))) : null,
    p25: quantile(waves,.25), p50: quantile(waves,.5), p75: quantile(waves,.75),
    pass5: horizon >= 5 ? pct(5) : null, pass7: horizon >= 7 ? pct(7) : null,
    pass10: horizon >= 10 ? pct(10) : null, target: pct(horizon),
    timeout: results.filter(r => r.stop === 'timeout').length,
    equipped: results.filter(r => r.equippedAt).length, hitPct: shots ? fixed(100 * hits / shots) : null,
    countdowns, hpPerCountdown: countdowns ? fixed(recovery / countdowns) : null,
    upgrades: fixed(mean(results.map(r => r.upgrades))), rerolls: fixed(mean(results.map(r => r.rerolls))) };
}
const groups = newMaps || allMaps ? maps.map(map => [map]) : [maps];
const summary = groups.flatMap(group => difficulties.flatMap(difficulty => weapons.flatMap(weapon =>
  (weapons.length === 1 ? Object.keys(policies) : ['assault']).map(id => compare(difficulty, id, weapon, group)))));
if (!jsonl) console.table(summary);
