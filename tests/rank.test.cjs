// 只加载本地产物，异步模拟小工具接口。测试不访问真实授权、缓存或平台成绩。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'game', 'rank.js'), 'utf8');
const boards = { easy: 1, normal: 2, hard: 3, impossible: 4 };
const session = (difficulty = 'normal', wave = 4, kills = 13, map = 'dock') => ({
  mode: 'survival', phase: 'end', difficulty, wave, player: { kills }, map: { id: map }
});

function host(buildVersion = 9510000) {
  const cache = new Map(), reads = [], writes = [], scores = [], lists = [], mine = [];
  const launchOptions = { miniToolEnv: { buildVersion } };
  const miniTool = {
    async getLaunchOptions() { return launchOptions; },
    async getStorage({ key }) {
      reads.push(key);
      return { errMsg: 'getStorage:ok', data: cache.get(key) || '' };
    },
    async setStorage({ key, data }) {
      writes.push(data);
      cache.set(key, data);
      return { errMsg: 'setStorage:ok' };
    },
    async submitScore({ board, score }) {
      scores.push({ board, score });
      return { errMsg: 'submitScore:ok', score: Math.max(score, 750) };
    },
    async getRankList({ board, period, limit }) {
      lists.push({ board, period, limit });
      return { errMsg: 'getRankList:ok', data: [{ rank: 1, score: board * 1000, nickname: '模拟昵称' }] };
    },
    async getMyRank({ board, period }) {
      mine.push({ board, period });
      return { errMsg: 'getMyRank:ok', status: 'EXACT', rank: 7, score: 750 };
    }
  };
  return { xhs: { launchOptions, miniTool }, reads, writes, scores, lists, mine };
}

test('爆破、生化必须打到12分，自动提交第五榜，本机分模式存档',async()=>{
  const mock=host(),ranks=await boot(mock);
  const game={mode:'bomb',phase:'end',score:[11,0],round:11,roundWins:11,difficulty:'normal',
    map:{id:'mill'},objectives:4,player:{kills:12,infections:0}};
  assert.equal(await ranks.record(game),null);
  Object.assign(game,{score:[12,0],round:12,roundWins:12});
  assert.equal((await ranks.record(game)).score,6080);
  assert.equal(await ranks.record(game),null);
  const bio={...game,mode:'bio',difficulty:'impossible',map:{id:'school'},player:{kills:12,infections:6}};
  assert.equal((await ranks.record(bio)).score,7400);
  assert.equal(ranks.matchScore({...bio,player:{kills:900,infections:0}}),10000);
  assert.deepEqual(mock.scores,[{board:5,score:6080},{board:5,score:7400}]);
  await ranks.globalList('versus');
  assert.equal(mock.lists[0].board,5);
  const again=await boot(mock);
  assert.equal(again.list('bomb')[0].score,6080);
  assert.equal(again.list('bio')[0].score,7400);
  assert.equal(mock.scores.length,2);
});

test('新图成绩与旧地图同时保存后仍能读取',async()=>{
  const mock=host(), ranks=await boot(mock);
  for(const map of ['dock','pine','market','town','reef','park'])await ranks.record(session('normal',5,20,map));
  const read=await boot(mock);
  assert.equal(read.storage(),'device');
  assert.deepEqual(Array.from(read.list('normal'),r=>r.map),['dock','pine','market','town','reef','park']);
});

async function boot(mock) {
  const window = { xhs: mock && mock.xhs, setTimeout, clearTimeout };
  vm.runInNewContext(src, { window, setTimeout, clearTimeout }, { filename: 'rank.js' });
  await window.Ranks.init();
  return window.Ranks;
}

test('只结算结束的生存局，同一对象重复回调只计一次，封顶一百万', async () => {
  const ranks = await boot();
  assert.equal(ranks.online(), false);
  for (const mode of ['bomb', 'bio']) assert.equal(await ranks.record({ ...session(), mode }), null);
  const s = session('hard', 4, 13, 'town');
  s.phase = 'between';
  assert.equal(await ranks.record(s), null);
  s.phase = 'end';
  const results = await Promise.all([ranks.record(s), ranks.record(s)]);
  assert.equal(results.filter(v => v === null).length, 1);
  const { score, wave, kills, map, difficulty } = results.find(Boolean);
  assert.deepEqual({ score, wave, kills, map, difficulty },
    { score: 430, wave: 4, kills: 13, map: 'town', difficulty: 'hard' });
  assert.equal(await ranks.record(s), null);
  assert.equal(ranks.list('hard').length, 1);
  assert.equal((await ranks.record(session('easy', 1, 0))).score, 0);
  assert.equal((await ranks.record(session('normal', 10001, 1))).score, 1000000);
});

test('分难度保留最高十局，9.46 起能从容器恢复，低于公榜版本不联网', async () => {
  const mock = host(9460000);
  const ranks = await boot(mock);
  assert.equal(ranks.online(), false);
  for (const kills of [2, 8, 6, 12, 1, 11, 3, 10, 5, 7, 9, 4]) {
    await ranks.record(session('easy', 3, kills));
  }
  await ranks.record(session('normal', 1, 2, 'town'));
  assert.ok(mock.reads.length && mock.writes.length);
  for (const data of mock.writes) {
    assert.equal(typeof data, 'string');
    assert.doesNotThrow(() => JSON.parse(data));
  }
  const restored = await boot(mock);
  for (const rank of [ranks, restored]) {
    assert.deepEqual(Array.from(rank.list('easy'), row => row.score), [320,310,300,290,280,270,260,250,240,230]);
    assert.deepEqual(Array.from(rank.list('normal'), row => row.map), ['town']);
    assert.equal(rank.list('hard').length, 0);
  }
  assert.equal(mock.scores.length + mock.lists.length + mock.mine.length, 0);
});

test('低版本或未知版本不调新接口，缺少任一公榜接口不开放公榜', async () => {
  for (const version of [null, 9459999, 9509999]) {
    const mock = host(version);
    const ranks = await boot(mock);
    assert.equal(ranks.online(), false);
    await ranks.record(session());
    assert.equal(ranks.list('normal').length, 1);
    if (!version || version < 9460000) assert.equal(mock.reads.length + mock.writes.length, 0);
  }
  for (const key of ['submitScore', 'getRankList', 'getMyRank']) {
    const mock = host();
    delete mock.xhs.miniTool[key];
    assert.equal((await boot(mock)).online(), false);
  }
});

test('同步参数不全时异步取版本，按难度读取总榜和本人排名，昵称不写入本地', async () => {
  const mock = host('9510001');
  mock.xhs.launchOptions = { miniToolEnv: {} };
  const ranks = await boot(mock);
  assert.equal(ranks.online(), true);
  for (const [difficulty, board] of Object.entries(boards)) {
    const { rows, mine } = await ranks.globalList(difficulty);
    assert.deepEqual(mock.lists.at(-1), { board, period: 'all', limit: undefined });
    assert.deepEqual(mock.mine.at(-1), { board, period: 'all' });
    assert.deepEqual(Array.from(rows, r => [r.rank, r.nickname, r.score]), [[1, '模拟昵称', board * 1000]]);
    assert.deepEqual([mine.status, mine.rank, mine.score], ['EXACT', 7, 750]);
    await ranks.record(session(difficulty));
  }
  assert.deepEqual(mock.scores,Object.values(boards).map(board=>({board,score:430})));
  for (const data of mock.writes) assert.doesNotMatch(data, /模拟昵称/);
});

test('本人榜外、无成绩、未参加均为成功状态，真实空榜可区分', async () => {
  for (const status of ['OVER_LIMIT', 'NO_SCORE', 'NOT_PARTICIPATING']) {
    const mock = host();
    mock.xhs.miniTool.getRankList = async () => ({ errMsg: 'getRankList:ok', data: [] });
    mock.xhs.miniTool.getMyRank = async () => ({ errMsg: 'getMyRank:ok', status, rank: null, score: null });
    const ranks = await boot(mock);
    const result = await ranks.globalList('hard');
    assert.equal(result.rows.length, 0);
    assert.equal(result.mine.status, status);
    assert.equal(ranks.online(), true);
  }
});

test('生存自然结算即提交，重复结算、未结束和其他模式不提交', async () => {
  const mock = host(), ranks = await boot(mock);
  for(const mode of ['bio','bomb'])await ranks.record({...session(),mode});
  await ranks.record({...session(),phase:'fight'});
  assert.equal(mock.scores.length,0);
  for (const [difficulty, board] of Object.entries(boards)) {
    const s=session(difficulty);
    await Promise.all([ranks.record(s),ranks.record(s)]);
    assert.equal(ranks.receipt().state,'sent');
    assert.equal(ranks.receipt().best,750);
    assert.equal(mock.scores.length,board);
    assert.deepEqual(mock.scores.at(-1),{board,score:430});
  }
});

test('快速再玩时回执只影响对应局，失败和畸形回执不重发',async()=>{
  const mock=host(), ranks=await boot(mock);
  let finish;
  mock.xhs.miniTool.submitScore=({board})=>{
    mock.scores.push(board);
    if(board===1)return new Promise(resolve=>{finish=resolve;});
    if(board===3)throw new Error('offline');
    return board===2?{score:760}:{};
  };
  const first=ranks.record(session('easy'));
  await ranks.record(session('normal'));
  finish({score:10});
  await first;
  assert.equal(ranks.receipt().best,760);
  for(const id of ['hard','impossible']){
    const s=session(id);
    await ranks.record(s);await ranks.record(s);
    assert.equal(ranks.receipt().state,'unknown');
    assert.equal(ranks.list(id).length,1);
  }
  assert.deepEqual(mock.scores,[1,2,3,4]);
});

test('平台拒绝授权时关闭公榜，提交或查询失败不影响本地成绩', async () => {
  for (const method of ['getRankList', 'getMyRank', 'submitScore']) {
    const mock = host();
    mock.xhs.miniTool[method] = async () => { throw { errCode: 1005, errMsg: method + ':fail' }; };
    const ranks = await boot(mock);
    await ranks.record(session());
    if (method === 'submitScore') assert.equal(ranks.receipt().state,'denied');
    else await assert.rejects(ranks.globalList('normal'));
    assert.equal(ranks.online(), false, method);
    assert.equal(ranks.list('normal')[0].score, 430);
  }
});

test('查询限频不能当作空榜或永久撤销授权', async () => {
  const mock = host();
  mock.xhs.miniTool.getRankList = async () => { throw { errCode: 2009, errMsg: 'getRankList:fail' }; };
  const ranks = await boot(mock);
  await assert.rejects(ranks.globalList('easy'));
  assert.equal(ranks.online(), true);
});

test('历史缓存损坏或读取失败不覆盖旧存档，写入失败仍保留本次成绩', async () => {
  for (const read of [
    async () => ({ errMsg: 'getStorage:ok', data: '{broken' }),
    async () => ({ data: '' }),
    async () => { throw { errMsg: 'getStorage:fail' }; }
  ]) {
    const mock = host();
    mock.xhs.miniTool.getStorage = read;
    const ranks = await boot(mock);
    await ranks.record(session());
    assert.equal(ranks.list('normal')[0].score, 430);
    assert.equal(mock.writes.length, 0);
  }
  const mock = host();
  mock.xhs.miniTool.setStorage = async () => { throw { errMsg: 'setStorage:fail' }; };
  const ranks = await boot(mock);
  await ranks.record(session());
  assert.equal(ranks.list('normal')[0].score, 430);
});

test('排名和积分只接受有效数字，拒绝用异常响应绘制空榜', async () => {
  for (const method of ['getMyRank','getRankList']) {
    const mock = host();
    const bad = { rank: '<em>1</em>', score: 2 };
    mock.xhs.miniTool[method] = async () => method==='getMyRank'?{status:'EXACT',...bad}:{data:[bad]};
    const ranks = await boot(mock);
    await assert.rejects(ranks.globalList('hard'));
  }
});

test('未就绪的榜单退避后重新读取，昵称缺失时保留该名次', async () => {
  const mock = host();
  let calls = 0;
  mock.xhs.miniTool.getRankList = async () => {
    if (++calls === 1) throw { errCode: 2002, errMsg: 'getRankList:fail' };
    return { errMsg: 'getRankList:ok', data: [{ rank: 1, score: 800, nickname: null }] };
  };
  const ranks = await boot(mock);
  const { rows } = await ranks.globalList('easy');
  assert.equal(calls, 2);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].rank, 1);
});

test('相同榜单的并发与短期重复查询复用结果，提交成功后再读取新成绩', async () => {
  const mock = host();
  const ranks = await boot(mock);
  const lookup = () => ranks.globalList('normal');
  await Promise.all([lookup(), lookup()]);
  await lookup();
  assert.equal(mock.lists.length, 1);
  assert.equal(mock.mine.length, 1);
  await ranks.record(session('normal', 10, 5));
  assert.equal(ranks.receipt().best, 950);
  mock.xhs.miniTool.getMyRank = async () => ({ errMsg: 'getMyRank:ok', status: 'EXACT', rank: 3, score: 950 });
  const { mine } = await lookup();
  assert.equal(mine.score, 950);
  assert.equal(mine.rank, 3);
});

test('提交前发起的本人排名查询晚到时，不得覆盖提交后的新结果', async () => {
  const mock = host(), ranks = await boot(mock);
  let ready, finish;
  const waiting = new Promise(resolve => { ready = resolve; });
  mock.xhs.miniTool.getMyRank = async () => {
    if (mock.scores.length) return { errMsg: 'getMyRank:ok', status: 'EXACT', rank: 7, score: 750 };
    ready();
    return new Promise(resolve => { finish = resolve; });
  };
  const stale = ranks.globalList('normal').catch(() => null);
  await waiting;
  await ranks.record(session());
  const fresh = ranks.globalList('normal');
  // 模拟新查询先完成的乱序回包。若实现复用了旧请求，也会在下一轮事件循环正常结束。
  await new Promise(resolve => setImmediate(resolve));
  finish({ errMsg: 'getMyRank:ok', status: 'NO_SCORE', rank: null, score: null });
  await stale;
  assert.equal((await fresh).mine.score, 750);
  assert.equal((await ranks.globalList('normal')).mine.score, 750);
});

test('四榜独立排序，各保留十条，重新打开后旧难度和新难度可同时读取', async () => {
  const mock = host(), ranks=await boot(mock);
  for (const [id, board] of Object.entries(boards)) {
    for (let i=0;i<12;i++) await ranks.record(session(id,board, i));
  }
  const loaded=await boot(mock);
  for (const [id,board] of Object.entries(boards)) {
    const list=loaded.list(id);
    assert.equal(list.length,10);
    assert(list.every((row,i)=>row.difficulty===id && row.score===(board-1)*100+(11-i)*10));
  }
  assert.equal(mock.scores.length,48);
});
