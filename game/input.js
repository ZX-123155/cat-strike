(function () {
  'use strict';
  const battle = document.getElementById('battle'), pad = document.getElementById('stick');
  const keys = Object.create(null), points = new Map();
  const slots = ['primary', 'secondary', 'melee'];
  const once = {};
  let axis = [0,0], turn = 0, tilt = 0, aim = false, pressed = false;
  let wire, rotate = false, width = 1, height = 1;
  let mobile = matchMedia('(pointer:coarse)').matches || !!(window.xhs && window.xhs.miniTool);
  const clamp = (v,min,max)=>Math.max(min,Math.min(max,v));
  function setTouch(flag) {
    mobile = flag;
    battle.classList.toggle('mobile',flag);
  }
  function coords(e) {
    return rotate ? [e.clientY, height - e.clientX] : [e.clientX,e.clientY];
  }
  function stopCharging(){
    const s=wire&&wire.state();
    if(s&&s.player.weapon==='blade')Sim.cancelBlade(s.player);
  }
  function reset() {
    stopCharging();
    points.clear(); turn = tilt = 0; aim = false; pressed = false;
    axis = [0,0]; pad.firstElementChild.style.transform = '';
    for (const key of Object.keys(keys)) delete keys[key];
    for (const key of Object.keys(once)) delete once[key];
    battle.querySelectorAll('.held').forEach(el=>el.classList.remove('held'));
  }
  function choose(slot) {
    const p = wire.state().player;
    if (p.dead || p.weapon === 'claw') return;
    const target = Sim.slots(p)[slot];
    if (!target) return;
    once.slot = slot;
    if (p.weapon !== target) aim = false;
  }
  function bioAction() {
    const s=wire.state();
    return s.canHero || (s.mode==='bio' && s.phase==='fight' && s.player.team===2 && !s.player.dead);
  }
  function joystick(q, x, y) {
    const length = Math.hypot(x-q.ox, y-q.oy);
    const r = Math.max(10, pad.clientWidth * .34);
    const scale = 1 / Math.max(r, length);
    axis = [(x-q.ox)*scale, (q.oy-y)*scale];
    pad.firstElementChild.style.transform = 'translate(' + (axis[0]*r)+'px,'+(-axis[1]*r)+'px)';
  }
  function start(e) {
    if (!wire.playing()) return;
    const el = e.target.closest('button');
    if (!el && e.target.closest('#weaponSlots')) return;
    if (el && (!el.dataset.act || el.disabled)) return;
    const mouse = e.pointerType === 'mouse';
    const xy = coords(e);
    let act = el && el.dataset.act;
    if (!mouse && !mobile) setTouch(true);
    const onStick=pad.contains(e.target);
    if (mouse && mobile && !el && !onStick && matchMedia('(pointer:fine)').matches && !window.xhs) setTouch(false);
    if (!act) {
      const moveSide=PadLayout.rightHandStick()?xy[0]>width*.61:xy[0]<width*.39;
      if (onStick || (!mouse && moveSide && !using('stick'))) act=using('stick')?'look':'stick';
      else if (mouse) act = e.button === 2 ? 'look' : e.button === 1 ? 'aim' : 'fire';
      else act = 'look';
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
    } else if (slots.includes(act)) choose(act);
    else if (act === 'aim') aim = !aim;
    else if (act === 'fire') pressed = true;
    else if (act === 'use' && bioAction()) once.hero = true;
    else if (act === 'use' && wire.state().phase === 'buy') wire.command('shop');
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
      const x = clamp(xy[0]-q.x,-width*.5,width*.5);
      const y = clamp(q.y-xy[1],-height*.5,height*.5);
      // 微调以低灵敏度对准像素，快速横划仍可及时回身。开火键也接受上下拖动。
      const gain = Math.min(1, Math.abs(x) / (width*.025));
      turn += x / width * (q.mouse ? 2.35 + gain*2.3 : 2.75 + gain*3.35);
      tilt += y / height * (q.mouse ? .9 : .78);
    }
    q.x=xy[0]; q.y=xy[1];
  }
  function end(e) {
    const q = points.get(e.pointerId);
    if (!q) return;
    if (q.act === 'stick') {axis=[0,0]; pad.firstElementChild.style.transform = '';}
    if (q.el) q.el.classList.remove('held');
    points.delete(e.pointerId);
    if(q.act==='fire' && /cancel|lostpointercapture/.test(e.type) && !using('fire') && !held('fire')){
      pressed=false;
      stopCharging();
    }
  }
  function using(act) {
    for (const q of points.values()) if (q.act === act) return true;
    return false;
  }
  function held(action) {
    for (const code in keys) {
      if (keys[code] === action && window.Keymap.action(code) === action) return true;
    }
    return false;
  }
  function keyboard(e) {
    const code = e.code;
    if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
    if (code === 'Escape') {
      if (!e.repeat) wire.command('back');
      return;
    }
    const action = window.Keymap.action(code);
    if (action === 'shop') {
      if (e.cancelable) e.preventDefault();
      if (!e.repeat) wire.command('shop');
      return;
    }
    if (!wire.playing()) return;
    // 键盘聚焦武器格时，确认键沿用按钮的原生激活行为。
    if ((code === 'Enter' || code === 'Space') && e.target && e.target.dataset &&
        (slots.includes(e.target.dataset.act) || (e.target.dataset.act==='use' && bioAction()))) return;
    if (e.cancelable && (action || code === 'Enter' || code === 'Space' || code.startsWith('Arrow'))) e.preventDefault();
    if (!action || e.repeat) return;
    if (action === 'pause') {wire.command('pause');return;}
    keys[code] = action;
    if (action === 'reload') once.reload = true;
    if (action === 'hero' || (action === 'use' && bioAction())) once.hero = true;
    if (action === 'jump') once.jump = true;
    if (action === 'level') once.level = true;
    if (action === 'aim') aim = !aim;
    if (action === 'fire') pressed = true;
    if (slots.includes(action)) choose(action);
  }
  function bind(hooks) {
    wire = hooks; setTouch(mobile);
    window.addEventListener('keydown',keyboard);
    window.addEventListener('keyup',e=>{delete keys[e.code];});
    battle.addEventListener('contextmenu',e=>e.preventDefault());
    battle.addEventListener('click',e=>{
      // 触摸和鼠标已在按下时响应。仅补齐键盘和辅助技术触发的 click。
      if (e.detail || !wire.playing()) return;
      const el=e.target.closest('button');
      if (el && !el.disabled && slots.includes(el.dataset.act)) choose(el.dataset.act);
      if (el && !el.disabled && el.dataset.act==='use' && bioAction()) once.hero=true;
    });
    if (window.PointerEvent) {
      battle.addEventListener('touchstart',e=>{
        const el=e.target.closest('button');
        if (e.cancelable && (!el || el.dataset.act)) e.preventDefault();
      },{passive:false});
      battle.addEventListener('pointerdown',start);
      window.addEventListener('pointermove',move);
      ['pointerup','pointercancel','lostpointercapture'].forEach(type=>window.addEventListener(type,end));
    } else {
      const pairs = {touchstart:start,touchmove:move,touchend:end,touchcancel:end};
      Object.keys(pairs).forEach(type=>battle.addEventListener(type,e=>{
        for (let i=0;i<e.changedTouches.length;i++) {
          const t=e.changedTouches[i];
          pairs[type]({type,pointerId:t.identifier,target:t.target,clientX:t.clientX,clientY:t.clientY,
            pointerType:'touch',cancelable:e.cancelable,preventDefault:()=>e.preventDefault()});
        }
      },{passive:false}));
    }
  }
  function read(dt) {
    const p = wire.state().player;
    if (!Sim.weapons[p.weapon].mag) aim = false;
    const zoom = !!Sim.weapons[p.weapon].mag && (aim || held('holdAim'));
    const inMotion = Number(held('turnRight')) - Number(held('turnLeft'));
    const drag = turn + dt * inMotion * 2.25;
    const vertical = tilt + dt * (Number(held('lookUp'))-Number(held('lookDown'))) * .42;
    const sensitivity = (window.Editor ? window.Editor.sensitivity() : 1) * (zoom ? (p.weapon === 'sniper' ? .34 : .61) : 1);
    const forward = axis[1] + Number(held('forward')) - Number(held('back'));
    const right = axis[0] + Number(held('right')) - Number(held('left'));
    const scale = Math.max(1, Math.hypot(forward, right));
    const i = {
      forward:forward / scale, right:right / scale,
      turn:drag * sensitivity, tilt:vertical * sensitivity, level:!!once.level,
      aim:zoom, fire:!!(pressed||held('fire')||using('fire')),
      use:!!(held('use')||using('use')), slot:once.slot||'',
      jump:!!once.jump, reload:!!once.reload, hero:!!once.hero
    };
    pressed=false; turn=tilt=0;
    Object.keys(once).forEach(k=>delete once[k]);
    return i;
  }
  window.Controls = {bind:bind,read:read,reset:reset,isTouch:()=>mobile,
    resize:(w,h,rotated)=>{width=w;height=h;rotate=rotated;}};
}());
