(function () {
  'use strict';
  const $=id=>document.getElementById(id);
  const ui=$('configurator'), pad=$('editpad'), grid=$('keyGrid');
  const storageKey='cat_strike.controls.v1';
  const clone=v=>JSON.parse(JSON.stringify(v));
  const touchHelp='拖动按键，选中后用减号或加号调大小';
  const keysHelp='点击动作再按新键 · 重复键自动交换 · Esc 返回';
  let look=100;
  let touch=PadLayout.defaults(), draft=null, view=null, onClose;
  let mode='touch', selected='fire', pending='', drag=null, dirty=false;
  let api=null, load=null, queue=Promise.resolve(), serial=0, dismiss=0, failure=false;
  const targets={};
  const label=text=>{$('editorHint').textContent=text;};
  const button=id=>ui.querySelector('[data-setting="'+id+'"]');
  function timed(promise) {
    let timer;
    const limit=new Promise((resolve,reject)=>{timer=setTimeout(()=>reject(new Error('timeout')),2400);});
    return Promise.race([promise,limit]).then(v=>{clearTimeout(timer);return v;},e=>{clearTimeout(timer);throw e;});
  }
  async function restore() {
    try {
      const version=await Ranks.version(), host=window.catStrikeStorage || (window.xhs && window.xhs.miniTool);
      if((!window.catStrikeStorage && version<9460) || !host || typeof host.getStorage!=='function' || typeof host.setStorage!=='function') return;
      const res=await timed(host.getStorage({key:storageKey}));
      if(!res || res.errMsg!=='getStorage:ok') throw new Error('read failed');
      if(res.data!==null && res.data!=='') {
        const data=JSON.parse(res.data);
        const keys=data && Keymap.migrate(data.keys), layout=data && PadLayout.migrate(data.touch);
        if(!keys || !layout) throw new Error('invalid preferences');
        if(serial===0) {
          touch=layout;
          if(Number.isInteger(data.look)&&data.look>=30&&data.look<=200)look=data.look;
          Keymap.apply(keys);
          if(view) PadLayout.apply(touch,view);
          if(draft && !dirty && !drag) {draft=copySaved();showTab(mode);}
        }
      }
      api=host;
    } catch(e) {failure=true;}
  }
  function flash(text) {
    const el=$('savedHint');
    clearTimeout(dismiss);el.textContent=text;el.hidden=false;
    dismiss=setTimeout(()=>{el.hidden=true;},2200);
  }
  function save() {
    if(!draft || !PadLayout.valid(draft.touch) || !Keymap.apply(draft.keys)) return false;
    touch=clone(draft.touch);look=draft.look;
    const body=JSON.stringify(copySaved());
    const revision=++serial;
    queue=queue.then(async()=>{
      await load;
      let msg=failure?'旧设置读取失败，更改仅本次有效':'按键已应用 · 仅本次打开有效';
      if(api) {
        try {
          const result=await timed(api.setStorage({key:storageKey,data:body}));
          if(!result || result.errMsg!=='setStorage:ok') throw new Error('write failed');
          msg='按键设置已保存到本机';
        } catch(e) {msg='未能写入本机，设置仅本次有效';}
      }
      if(serial===revision && !draft) flash(msg);
    });
    return true;
  }
  function copySaved() {return {touch:clone(touch),keys:Keymap.current(),look:look};}
  function renderTargets() {
    if(!draft || !view) return;
    const boxes=PadLayout.arrange(draft.touch,view);
    for(const id of PadLayout.ids) {
      const t=targets[id];
      PadLayout.place(t,boxes[id],id,draft.touch.pos[id]);
      t.classList.toggle('selected',id===selected);
      t.setAttribute('aria-pressed',String(id===selected));
    }
    const size=draft.touch.pos[selected].size;
    $('activeControl').textContent=PadLayout.defs[selected][0]+' '+size+'%';
    button('smaller').disabled=size<=70;button('bigger').disabled=size>=160;
  }
  function renderKeys() {
    grid.innerHTML=Keymap.rows().map(row=>{
      const waiting=row.id===pending;
      const text=waiting?'按新键':Keymap.name(draft.keys[row.id]);
      return '<button class="keySet'+(waiting?' waiting':'')+'" data-bind="'+row.id+'"><span>'+row.name+
        '</span><kbd>'+text+'</kbd></button>';
    }).join('');
  }
  function showTab(id) {
    mode=id;drag=null;pending='';
    for(const tab of ['touch','keys','look']) {
      button(tab).classList.toggle('chosen',mode===tab);
      button(tab).setAttribute('aria-pressed',String(mode===tab));
    }
    pad.hidden=$('adjust').hidden=id!=='touch';grid.hidden=id!=='keys';
    $('lookPanel').hidden=id!=='look';
    ui.classList.toggle('keyMode',id!=='touch');
    ui.classList.remove('low');
    button('dock').textContent='下移面板';
    if(mode==='look'){
      $('lookValue').textContent='视角灵敏度 '+draft.look+'%';
      button('slower').disabled=draft.look<=30;
      button('faster').disabled=draft.look>=200;
      label('触屏、鼠标与方向键同步调整 · 开镜保留减速');
      return;
    }
    if(mode==='touch') renderTargets(); else renderKeys();
    label(mode==='touch'?touchHelp:keysHelp);
  }
  function close(commit) {
    if(!draft) return;
    if(commit && !save()) {label('请先还原无效的按键');return;}
    ui.hidden=true;$('root').classList.remove('mapping');
    draft=null;drag=null;pending='';
    if(document.activeElement) document.activeElement.blur();
    onClose();
  }
  function open(done) {
    onClose=done;draft=copySaved();dirty=false;selected='fire';
    $('savedHint').hidden=true;
    $('root').classList.add('mapping');ui.hidden=false;
    showTab('touch');
  }
  function keydown(e) {
    if(!draft || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    e.stopImmediatePropagation();
    if(e.code==='Escape') {
      e.preventDefault();
      if(e.repeat) return;
      if(pending) {pending='';renderKeys();label(keysHelp);}
      else close(false);
      return;
    }
    if(!pending) return;
    e.preventDefault();if(e.repeat) return;
    const result=Keymap.assign(draft.keys,pending,e.code);
    if(result.ok) {dirty=true;pending='';renderKeys();}
    label(result.message);
  }
  function action(el) {
    if(!draft) return;
    const op=el.dataset.setting, id=el.dataset.bind;
    if(id) {
      pending=id;renderKeys();label('请按一个新键 · Esc 取消本次改键');
    } else if(op==='save' || op==='cancel') close(op==='save');
    else if(op==='touch' || op==='keys'||op==='look') showTab(op);
    else if(mode==='look' && op!=='reset'){
      const value={slower:draft.look-10,faster:draft.look+10,low:60,normal:100,high:150}[op];
      if(value){dirty=true;draft.look=Math.max(30,Math.min(200,value));showTab(mode);}
    }
    else if(op==='reset') {
      dirty=true;
      if(mode==='look')draft.look=100;else if(mode==='touch') draft.touch=PadLayout.defaults(); else draft.keys=Keymap.defaults();
      showTab(mode);label('已恢复本页默认值，点保存生效');
    } else if(op==='flip') {
      dirty=true;PadLayout.flip(draft.touch);renderTargets();label('左右手已互换，仍可继续微调');
    } else if(op==='dock') {
      el.textContent=ui.classList.toggle('low')?'上移面板':'下移面板';
    } else if(op==='bigger' || op==='smaller') {
      dirty=true;
      const item=draft.touch.pos[selected];
      item.size=Math.max(70,Math.min(160,item.size+(op==='bigger'?10:-10)));
      renderTargets();label(touchHelp);
    }
  }
  function xy(e) {
    return view.rotated?[e.clientY,view.height-e.clientX]:[e.clientX,e.clientY];
  }
  function pointer(type,id,e) {
    if(!draft || mode!=='touch') return;
    if(type==='down') {
      const t=e.target.closest('[data-move]');
      if(!t || drag) return;
      selected=t.dataset.move;
      const b=PadLayout.arrange(draft.touch,view)[selected], coord=xy(e);
      drag={id:id,dx:b.x-coord[0],dy:b.y-coord[1]};
      renderTargets();label(touchHelp);
    } else if(drag && drag.id===id) {
      if(type==='move') {
        const coord=xy(e);
        dirty=true;
        PadLayout.move(draft.touch,selected,view,coord[0]+drag.dx,coord[1]+drag.dy);
        const b=PadLayout.rect(draft.touch,selected,view);
        PadLayout.place(targets[selected],b,selected,draft.touch.pos[selected]);
      } else {
        drag=null;
        const want=PadLayout.rect(draft.touch,selected,view);
        const actual=PadLayout.arrange(draft.touch,view)[selected];
        if(Math.hypot(want.x-actual.x,want.y-actual.y)>1) label('已避开重叠按键，可继续调整');
        renderTargets();
      }
    }
  }
  function bind() {
    const icons={buy:'cart',special:'use',stick:'stick'};
    pad.innerHTML=PadLayout.ids.map(id=>{
      const title=PadLayout.defs[id][0], icon=icons[id]||id;
      const inside=id==='weaponSlots'?['rifle','pistol','knife'].map(k=>'<span data-art="'+k+'"></span>').join(''):
        icon==='stick'?'<i></i>':icon==='use'?'交互':icon==='cart'?'<span data-ui="cart"></span>商店':
        '<span data-ui="'+icon+'"></span>';
      return '<button class="movable" data-move="'+id+'" aria-label="'+title+'">'+inside+'</button>';
    }).join('');
    UIArt.populate(pad);
    pad.querySelectorAll('[data-move]').forEach(el=>{targets[el.dataset.move]=el;});
    window.addEventListener('keydown',keydown,true);
    if(window.PointerEvent) {
      // A rapid drag can otherwise start a browser fling and swallow the next toolbar tap.
      pad.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault();},{passive:false});
      pad.addEventListener('pointerdown',e=>{
        if(e.button!==0) return;
        pointer('down',e.pointerId,e);
        if(drag && pad.setPointerCapture) {
          try{pad.setPointerCapture(e.pointerId);}catch(err){ /* pointer already released */ }
        }
      });
      window.addEventListener('pointermove',e=>{if(drag)pointer('move',e.pointerId,e);});
      for(const type of ['pointerup','pointercancel','lostpointercapture']) {
        window.addEventListener(type,e=>{if(drag)pointer('up',e.pointerId,e);});
      }
    } else {
      const map={touchstart:'down',touchmove:'move',touchend:'up',touchcancel:'up'};
      Object.keys(map).forEach(type=>pad.addEventListener(type,e=>{
        if(e.cancelable)e.preventDefault();
        for(let j=0;j<e.changedTouches.length;j++) {
          const t=e.changedTouches[j];pointer(map[type],t.identifier,t);
        }
      },{passive:false}));
    }
    load=restore();
  }
  function resize(v) {
    view=v;drag=null;
    PadLayout.apply(touch,v);
    if(draft && mode==='touch') renderTargets();
  }
  window.Editor={sensitivity:()=>look/100,bind:bind,resize:resize,open:open,action:action,opened:()=>!!draft};
}());
