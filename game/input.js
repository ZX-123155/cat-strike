(function () {
  'use strict';
  const battle = document.getElementById('battle'), pad = document.getElementById('stick');
  const touch = document.getElementById('touch');
  const keys = Object.create(null), points = new Map();
  const ids = ['pistol', 'rifle', 'mg', 'sniper', 'knife'];
  const once = {};
  let axis = [0,0], turn = 0, aim = false, pressed = false;
  let wire, rotate = false, width = 1, height = 1, lastWheel = 0;
  let mobile = matchMedia('(pointer:coarse)').matches || !!(window.xhs && window.xhs.miniTool);
  const clamp = (v,min,max)=>Math.max(min,Math.min(max,v));
  function setTouch(flag) {
    mobile = flag;
    touch.hidden = !flag;
    battle.classList.toggle('mobile',flag);
  }
  function coords(e) {
    return rotate ? [e.clientY, height - e.clientX] : [e.clientX,e.clientY];
  }
  function reset() {
    points.clear(); turn = 0; aim = false; pressed = false;
    axis = [0,0]; pad.firstElementChild.style.transform = '';
    for (const key of Object.keys(keys)) delete keys[key];
    for (const key of Object.keys(once)) delete once[key];
    battle.querySelectorAll('.held').forEach(el=>el.classList.remove('held'));
  }
  function cycle(dir) {
    const p = wire.state().player;
    const i = p.owned.indexOf(p.weapon);
    once.switchTo = p.owned[(i + dir + p.owned.length) % p.owned.length];
    aim = false;
  }
  function joystick(q, x, y) {
    const length = Math.hypot(x-q.ox, y-q.oy);
    const r = Math.max(16, pad.clientWidth * .34);
    const scale = 1 / Math.max(r, length);
    axis = [(x-q.ox)*scale, (q.oy-y)*scale];
    pad.firstElementChild.style.transform = 'translate(' + (axis[0]*r)+'px,'+(-axis[1]*r)+'px)';
  }
  function start(e) {
    if (!wire.playing()) return;
    const el = e.target.closest('button');
    if (el && !el.dataset.act) return;
    const mouse = e.pointerType === 'mouse';
    const xy = coords(e);
    let act = el && el.dataset.act;
    if (!mouse && !mobile) setTouch(true);
    if (mouse && mobile && !el && matchMedia('(pointer:fine)').matches && !window.xhs) setTouch(false);
    if (!act) {
      if (mouse) act = e.button === 2 ? 'look' : e.button === 1 ? 'aim' : 'fire';
      else act = xy[0] < width * .39 && !using('stick') ? 'stick' : 'look';
    }
    if (e.cancelable) e.preventDefault();
    if (e.pointerId != null && battle.setPointerCapture) {
      try {battle.setPointerCapture(e.pointerId);} catch (err) { /* Capture can end on blur. */ }
    }
    const q = {act:act, mouse:mouse, el:el, x:xy[0], y:xy[1]};
    points.set(e.pointerId,q);
    if (el) el.classList.add('held');
    if (act === 'stick') {
      const b = pad.getBoundingClientRect(), mid = coords({clientX:b.left+b.width/2,clientY:b.top+b.height/2});
      const near = Math.hypot(mid[0]-q.x,mid[1]-q.y) < pad.clientWidth*.68;
      q.ox = near ? mid[0] : q.x; q.oy = near ? mid[1] : q.y;
      joystick(q, q.x, q.y);
    } else if (act === 'cycle') cycle(1);
    else if (act === 'aim') aim = !aim;
    else if (act === 'fire') pressed = true;
    else if (act === 'use' && wire.state().canHero) once.hero = true;
    else if (act === 'use' && wire.state().phase === 'buy') wire.command('ready');
    else if (act !== 'look' && act !== 'use') once[act] = true;
  }
  function move(e) {
    const q = points.get(e.pointerId);
    if (!q || !wire.playing()) return;
    const xy = coords(e);
    if (q.act === 'stick') joystick(q,xy[0],xy[1]);
    if (q.mouse && !q.el && (q.act === 'look' || q.act === 'fire')) {
      if (q.act === 'look' && (e.buttons & 1)) pressed=true;
      q.act = (e.buttons & 1) ? 'fire' : 'look';
    }
    if (q.act === 'look' || q.act === 'fire') {
      turn += clamp(xy[0]-q.x,-width*.5,width*.5) / width * (q.mouse ? 4.65 : 6.1);
    }
    q.x=xy[0]; q.y=xy[1];
  }
  function end(e) {
    const q = points.get(e.pointerId);
    if (!q) return;
    if (q.act === 'stick') {axis=[0,0]; pad.firstElementChild.style.transform = '';}
    if (q.el) q.el.classList.remove('held');
    points.delete(e.pointerId);
  }
  function using(act) {
    for (const q of points.values()) if (q.act === act) return true;
    return false;
  }
  function keyboard(e) {
    const code = e.code;
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (code === 'Escape' && !e.repeat) {wire.command('back');return;}
    if (code === 'KeyB' && !e.repeat) {wire.command('shop');return;}
    if (!wire.playing()) return;
    if (['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter'].indexOf(code)>=0) e.preventDefault();
    if (e.repeat) return;
    if (code === 'KeyP') {wire.command('pause');return;}
    if (code === 'Enter') {wire.command('ready');return;}
    keys[code] = true;
    if (code === 'KeyQ') cycle(1);
    if (code === 'KeyR') once.reload = true;
    if (code === 'KeyE' || code === 'KeyH') once.hero = true;
    if (code === 'Space') once.jump = true;
    if (code === 'KeyF') aim = !aim;
    if (code === 'KeyJ') pressed = true;
    if (/^Digit[1-5]$/.test(code)) {once.switchTo = ids[Number(code[5])-1]; aim=false;}
  }
  function bind(hooks) {
    wire = hooks; setTouch(mobile);
    window.addEventListener('keydown',keyboard);
    window.addEventListener('keyup',e=>{delete keys[e.code];});
    battle.addEventListener('contextmenu',e=>e.preventDefault());
    battle.addEventListener('wheel',e=>{
      if (!wire.playing() || performance.now()-lastWheel < 120) return;
      lastWheel = performance.now(); cycle(e.deltaY > 0 ? 1 : -1);
    });
    if (window.PointerEvent) {
      battle.addEventListener('pointerdown',start);
      window.addEventListener('pointermove',move);
      ['pointerup','pointercancel','lostpointercapture'].forEach(type=>window.addEventListener(type,end));
    } else {
      const pairs = {touchstart:start,touchmove:move,touchend:end,touchcancel:end};
      Object.keys(pairs).forEach(type=>battle.addEventListener(type,e=>{
        for (let i=0;i<e.changedTouches.length;i++) {
          const t=e.changedTouches[i];
          pairs[type]({pointerId:t.identifier,target:t.target,clientX:t.clientX,clientY:t.clientY,
            pointerType:'touch',cancelable:e.cancelable,preventDefault:()=>e.preventDefault()});
        }
      },{passive:false}));
    }
  }
  function read(dt) {
    const p = wire.state().player;
    if (!Sim.weapons[p.weapon].mag) aim = false;
    const zoom = !!Sim.weapons[p.weapon].mag && (aim || !!keys.ShiftLeft || !!keys.ShiftRight);
    const inMotion = (keys.ArrowRight?1:0) - (keys.ArrowLeft?1:0);
    const drag = turn + dt * inMotion * 2.25;
    const i = {
      forward:axis[1]+(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0),
      right:axis[0]+(keys.KeyD?1:0)-(keys.KeyA?1:0),
      turn:drag * (zoom ? (p.weapon === 'sniper' ? .34 : .61) : 1),
      aim:zoom, fire:!!(pressed||keys.KeyJ||using('fire')),
      use:!!(keys.KeyE||using('use')), switchTo:once.switchTo||'',
      jump:!!once.jump, reload:!!once.reload, hero:!!once.hero
    };
    pressed=false; turn=0;
    Object.keys(once).forEach(k=>delete once[k]);
    return i;
  }
  window.Controls = {bind:bind,read:read,reset:reset,isTouch:()=>mobile,
    resize:(w,h,rotated)=>{width=w;height=h;rotate=rotated;}};
}());
