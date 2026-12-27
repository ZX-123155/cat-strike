// 清场动画只读当前波次。画面暂停、奖励和入店流程由主循环负责。
(function () {
  'use strict';
  const ink='#101f3f', navy='#213d66', blue='#4575a1', white='#fffce9';
  const gold='#ffd13a', light='#fff480', orange='#f89822', rust='#bd501f';
  const W=264, H=116;
  let playing=null;

  function child(parent,tag,name) {
    const node=document.createElement(tag);
    node.className=name;
    parent.appendChild(node);
    return node;
  }

  function layer(stage,name) {
    const canvas=child(stage,'canvas',name);
    canvas.width=W;canvas.height=H;
    const g=canvas.getContext('2d');
    g.imageSmoothingEnabled=false;
    const rect=(color,x,y,w,h)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
    // 两翼和缎带褶皱都以中线对称，避免旋转和插值产生模糊边缘。
    const pair=(color,x,y,w,h)=>{
      rect(color,x,y,w,h);
      rect(color,W-x-w,y,w,h);
    };
    return {g,rect,pair};
  }

  function ribbons(stage) {
    const {rect,pair}=layer(stage,'wc-ribbon');
    for(let y=0;y<30;y++) {
      const notch=Math.floor((14-Math.abs(14-y))/2);
      pair(ink,17+notch,56+y,34-notch,1);
      if(y>1 && y<27) pair(y<17?gold:orange,20+notch,56+y,30-notch,1);
      if(y>2 && y<26) pair(y<16?light:gold,24+notch,56+y,1,1);
      if(y>=18 && y<27) pair(rust,33+Math.floor((y-18)*1.55),56+y,16-Math.floor((y-18)*1.55),1);
    }
    // 下方的深色奖励牌与缎带共用一道硬阴影。
    for(let y=0;y<26;y++) {
      const cut=Math.max(0,y-18);
      rect(ink,83+cut,75+y,98-2*cut,1);
      if(y<22) rect(navy,86+cut,75+y,92-2*cut,1);
    }
    rect(blue,92,96,80,1);
    for(let y=0;y<37;y++) {
      const cut=Math.max(0,4-y,y-32);
      rect(ink,36+cut,43+y,192-2*cut,1);
      if(y>=2 && y<33) {
        const i=Math.max(0,5-y,y-29);
        const color=y<5?light:y<25?gold:y<29?'#ffbc2a':orange;
        rect(color,38+i,43+y,188-i*2,1);
      }
    }
    pair(rust,40,71,17,2);pair(orange,57,71,9,2);
    pair(white,42,46,28,2);pair(white,72,46,5,2);
    for(let i=0;i<9;i++) {
      const k=Math.abs(i-4);
      pair(rust,51-k,56+i,4,2);pair(rust,59-k,56+i,4,2);
      pair(light,51-k,55+i,3,1);pair(light,59-k,55+i,3,1);
    }
    pair(rust,41,58,3,4);pair(white,41,57,3,2);
  }

  function badge(stage,head) {
    const {g,pair}=layer(stage,'wc-badge');
    for(let row=0;row<3;row++) {
      const x=76+row*7,y=16+row*9,w=38-row*7;
      for(let i=0;i<13;i++) {
        const start=x+Math.max(0,i-4);
        pair(ink,start,y+i,x+w-start,1);
        if(i>=2 && i<10) pair(i<6?white:'#bbebf9',start+3,y+i,x+w-start-3,1);
      }
      pair('#7fa2ca',x+9,y+9,w-9,1);
    }
    pair(ink,101,15,12,28);pair(orange,103,17,9,23);pair(light,103,18,3,17);
    g.drawImage(Art.icon(head?'headMedal':'survival'),108,0,48,48);
  }

  function glints(stage) {
    const {pair}=layer(stage,'wc-glints');
    for(const [x,y,r] of [[62,32,6],[92,9,3],[31,39,4],[11,78,3],[67,91,5],[86,105,2]]) {
      for(let n=-r-1;n<=r+1;n++) {
        const w=Math.max(0,r-2*Math.abs(n));
        pair(ink,x-w-1,y+n,w*2+3,1);
        if(Math.abs(n)<=r) pair(n>0?gold:light,x-w,y+n,w*2+1,1);
      }
      pair(white,x-1,y-2,3,5);
    }
    const dust=layer(stage,'wc-dust');
    for(const [x,y,w,h] of [[15,25,4,5],[44,15,5,2],[50,91,3,6],[74,103,6,3],[79,41,4,3],
      [59,9,3,2],[127,108,3,3],[19,97,2,4],[6,47,4,4],[28,52,5,2]]) {
      dust.pair(ink,x-1,y-1,w+2,h+2);
      dust.pair(x%2?gold:'#79f1ff',x,y,w,h);
    }
  }

  function build(s,short) {
    const root=document.getElementById('root');
    const node=child(root,'div',short?'wc-short':'');
    node.id='interlude';
    node.setAttribute('role','status');
    node.setAttribute('aria-live','polite');
    root.classList.add('wave-cleared');
    const stage=child(node,'div','wc-stage');
    // 最后一击和清场同一帧，改用爆头章收尾，保持原过渡时长和金币显示。
    const head=s.headMedal&&Math.abs(s.headMedal.time-s.time)<1e-6;
    ribbons(stage);badge(stage,head);glints(stage);
    const title=child(stage,'div','wc-title');
    title.textContent=s.nuked?'清图 · '+s.nuked+' 击败':'守住第 '+s.wave+' 波';
    const reward=child(stage,'div','wc-reward');
    const coin=child(reward,'canvas','wc-coin');
    coin.width=coin.height=32;
    coin.getContext('2d').drawImage(Art.icon('coin'),0,0);
    reward.appendChild(document.createTextNode('+'+s.clearGold+' 金币'));
    return node;
  }

  function cancel() {
    if(playing) playing.remove();
    const panel=document.getElementById('panel');
    if(panel) panel.classList.remove('wc-enter');
  }

  function play(s,onDone) {
    cancel();
    const short=window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const node=build(s,short), duration=short?460:1160;
    node.style.setProperty('--wc-duration',duration+'ms');
    let remaining=duration, since=null, timer=0;
    const session=playing={remove:remove};

    function remove() {
      clearTimeout(timer);
      node.removeEventListener('animationend',finished);
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('pagehide',pause);
      window.removeEventListener('pageshow',visibility);
      node.parentNode.classList.remove('wave-cleared');
      node.remove();
      playing=null;
    }
    function finish() {
      if(playing!==session || since===null || document.hidden) return;
      remove();
      onDone();
      const panel=document.getElementById('panel');
      if(panel && panel.classList.contains('shop')) panel.classList.add('wc-enter');
    }
    function finished(e) {
      if(e.target===node && e.animationName==='wc-life' && since!==null &&
         performance.now()-since>=remaining-30) finish();
    }
    function pause() {
      if(since!==null) remaining=Math.max(0,remaining-(performance.now()-since));
      since=null;
      clearTimeout(timer);
      node.classList.add('wc-held');
    }
    function visibility() {
      if(document.hidden) {pause();return;}
      if(since!==null) return;
      node.classList.remove('wc-held');
      since=performance.now();
      // 某些宿主关闭 CSS 动画，仍应正常入店。后台不计入兜底时长。
      timer=setTimeout(finish,remaining+105);
    }
    node.addEventListener('animationend',finished);
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',pause);
    window.addEventListener('pageshow',visibility);
    visibility();
  }
  window.Interlude={play:play,cancel:cancel,active:()=>!!playing};
}());
