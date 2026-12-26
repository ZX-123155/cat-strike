// Local foreground timing and lifecycle probe. Observes game frames without advancing the simulation.
'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const entry=pathToFileURL(path.resolve(__dirname,'../game/index.html')).href;
const state=p=>p.evaluate(()=>JSON.parse(render_game_to_text()));
const probe=p=>p.evaluate(()=>window.frameTrace.read());
async function observe(p) {
  await p.addInitScript(()=>{
    const request=window.requestAnimationFrame.bind(window);
    const cancel=window.cancelAnimationFrame.bind(window);
    const waiting=new Set(), ticks=[];
    let peak=0, resets=0;
    window.requestAnimationFrame=fn=>{
      const handle=request(now=>{
        waiting.delete(handle);
        ticks.push(now);
        fn(now);
      });
      waiting.add(handle);
      peak=Math.max(peak,waiting.size);
      return handle;
    };
    window.cancelAnimationFrame=id=>{waiting.delete(id);cancel(id);};
    for(const key of ['width','height']) {
      const type=HTMLCanvasElement.prototype;
      const def=Object.getOwnPropertyDescriptor(type,key);
      Object.defineProperty(type,key,{...def,set(value){
        if(this.id==='world') resets++;
        def.set.call(this,value);
      }});
    }
    window.frameTrace={
      begin(){ticks.length=0;peak=waiting.size;},
      read(){
        const dt=ticks.slice(1).map((t,i)=>t-ticks[i]).sort((a,b)=>a-b);
        return {pending:waiting.size,peak,frames:ticks.length,resets,
          medianMs:dt[Math.floor(dt.length/2)]||0,p95Ms:dt[Math.floor(dt.length*.95)]||0};
      }
    };
  });
}
async function still(p,screen) {
  const first=await state(p), before=await probe(p);
  assert.equal(first.screen,screen);
  assert.equal(before.pending,0,screen+' should not draw continuously');
  await p.waitForTimeout(380);
  const last=await state(p), after=await probe(p);
  assert.equal(after.frames,before.frames);
  assert.equal(last.time,first.time);
  assert.equal(last.steps,first.steps);
}
async function run() {
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  const errors=[];
  try {
    const p=await b.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
    p.setDefaultTimeout(24000);
    p.on('pageerror',e=>errors.push(e.message));
    await p.route(/^https?:/,r=>{errors.push('remote request');return r.abort();});
    await observe(p);
    await p.goto(entry);await still(p,'home');
    const tap=s=>p.locator(s).tap();
    for(const map of ['mill','isle','mill']) {
      await tap('[data-mode=bomb]');await tap('[data-value="20"]');
      await tap('[data-value='+map+']');await tap('[data-cmd=start]');
      await p.waitForFunction(()=>JSON.parse(render_game_to_text()).steps>=8);
      assert.deepEqual((await state(p)).alive,[20,20]);
      await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
      await still(p,'pause');
      const count=(await probe(p)).resets;
      await p.evaluate(()=>{for(let i=0;i<10;i++) window.dispatchEvent(new Event('resize'));});
      assert.equal((await probe(p)).resets,count,'Repeated same-size events should not reset the canvas');
      await tap('.big[data-cmd=back]');
      await p.waitForFunction(()=>JSON.parse(render_game_to_text()).phase==='fight');
      await p.evaluate(()=>window.frameTrace.begin());
      await p.waitForTimeout(3000);
      const result=await probe(p);
      assert(result.frames>10);
      assert.equal(result.peak,1,'Only one RAF may run during play');
      assert.equal(result.pending,1);
      console.log(map,JSON.stringify(result));
      await tap('#pause');await still(p,'pause');
      await tap('[data-cmd=home]');await still(p,'home');
    }
    assert.deepEqual(errors,[]);
    console.log('Lifecycle — three 20v20 entries, blur, repeated resize, resume, 1 active loop, 0 paused frames and clean return passed.');
  } finally {await b.close();}
}
run().catch(err=>{console.error(err);process.exitCode=1;});
