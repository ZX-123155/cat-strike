// 仅测试进程构造赛点。实际模拟器处理本回合胜负、结算和公开榜调用。
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const mode of ['bomb','bio']){
      const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
      p.setDefaultTimeout(9000);
      await p.addInitScript(()=>{
        window.posts=[];
        window.xhs={launchOptions:{miniToolEnv:{buildVersion:9510000}},miniTool:{
          async submitScore(row){posts.push(row);return {score:row.score};},
          async getMyRank({board}){return {status:'EXACT',rank:1,score:posts[0].score};},
          async getRankList({board}){return {data:[{rank:1,nickname:'测试玩家',score:posts[0].score}]};}
        }};
      });
      await p.goto(pathToFileURL(require('path').resolve('game/index.html')).href);
      await p.waitForFunction(()=>document.getElementById('loading').hidden);
      await p.evaluate(()=>{
        const start=Sim.create;
        Sim.create=(...args)=>{
          const s=start(...args);
          s.score=[11,11];s.round=23;s.roundWins=11;s.objectives=5;
          s.player.kills=36;s.player.infections=s.mode==='bio'?7:0;
          s.phase='fight';s.timer=.001;s.countdown=0;s.barriers=null;
          return s;
        };
      });
      const tap=q=>p.locator(q).first().tap();
      await tap('[data-mode='+mode+']');await tap('[data-cmd=start]');
      await p.waitForSelector('#scoreStatus');
      await p.getByText(/已自动提交/).waitFor();
      const score=Number(await p.locator('.scoreStrip b').textContent());
      assert(score>0&&score<=10000);
      await p.screenshot({path:'artifacts/end213-'+mode+'.png'});
      await tap('#panel [data-cmd=ranks]');
      assert.equal(await p.locator('[data-rank='+mode+']').getAttribute('aria-pressed'),'true');
      assert.equal(await p.locator('.recent').count(),1);
      await tap('[data-rank=online]');await p.getByText('测试玩家').waitFor();
      assert.deepEqual(await p.evaluate(()=>posts),[{board:5,score}]);
      console.log(mode,score);
      await p.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
