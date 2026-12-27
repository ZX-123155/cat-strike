'use strict';
async function scanAndFire(p,kills=0) {
  // 只操作转向与开火键，不改钱包、站位、抽卡和时间。
  await p.evaluate(stopAt=>{
    const pressed=new Set();
    function key(code,want) {
      if(pressed.has(code)===want) return;
      if(want) pressed.add(code); else pressed.delete(code);
      window.dispatchEvent(new KeyboardEvent(want?'keydown':'keyup',{code,bubbles:true}));
    }
    function guard() {
      const s=JSON.parse(render_game_to_text());
      const live=s.phase==='fight' && (!stopAt || s.player.kills<stopAt);
      key('ArrowRight',live && !s.target);
      key('KeyJ',live && s.target);
      if(live) requestAnimationFrame(guard);
    }
    guard();
  },kills);
}
module.exports={scanAndFire};
