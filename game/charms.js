// 每个挂饰有独立的像素轮廓和金属分面。图鉴和枪上的挂件共享同一张小图。
(function(){
  'use strict';
  const tiers=[
    ['青铜','#632c25','#b5562f','#eb9050','#ffdb95'],
    ['白银','#35496e','#617da0','#b3d4ec','#fbfff9'],
    ['黄金','#84411f','#d5841d','#ffbf25','#fff486'],
    ['铂金','#15557e','#249fb4','#63f3e2','#dcfff6'],
    ['钻石','#55289f','#9560e0','#d598ff','#fff2ff'],
    ['超凡','#0e564b','#17a36d','#49ee9d','#e0ffb5'],
    ['神话','#74123b','#c52348','#ff525f','#ffd69f'],
    ['赋能','#a04e1b','#ff9e2b','#ffe362','#fffdef']
  ];
  const ink='#101930', white='#fffdee', cache={};
  const names=tiers.map(t=>t[0]);
  function icon(level) {
    if(cache[level]) return cache[level];
    const el=document.createElement('canvas');
    el.width=el.height=36;
    const g=el.getContext('2d'), colors=tiers[level-1];
    const dark=colors[1],low=colors[2],face=colors[3],light=colors[4];
    const box=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
    const pair=(x,y,w,h,color)=>{box(x,y,w,h,color);box(36-x-w,y,w,h,color);};
    function gem(cx,cy,r,a,b) {
      for(let i=-r;i<=r;i++) {
        const n=r-Math.abs(i);
        box(cx-n,cy+i,n*2+1,1,a);
        if(n) box(cx-n+1,cy+i,Math.ceil(n*.85),1,b);
      }
    }
    // 金属扣、阶梯翅、宝石和尖角尾坠使用整数像素。
    box(14,1,8,7,ink); box(13,3,10,4,ink); box(15,2,6,5,light);
    box(16,3,4,3,dark);box(16,5,4,6,face);
    if(level===2 || level===4 || level===6 || level===8) {
      const feathers=level===2?1:level===4?2:3;
      for(let i=feathers-1;i>=0;i--) {
        const y=8+i*5, x=level===8?0:i+1;
        pair(x,y,11,6,ink);pair(x+2,y+4,11,5,ink);
        pair(x+1,y+1,10,2,light);pair(x+3,y+3,9,2,face);pair(x+5,y+5,7,2,low);
      }
    }
    if(level===3 || level===5 || level===7 || level===8) {
      const k=level===3?6:4;
      pair(k,3,4,15,ink);pair(k+2,6,4,10,ink);
      pair(k+1,5,2,10,light);pair(k+3,8,3,7,face);
      if(level>=5) {pair(2,14,5,8,ink);pair(3,15,4,4,face);}
      if(level>=7) {pair(10,4,3,9,ink);pair(11,5,1,6,white);pair(0,10,4,3,light);}
    }
    if(level>=4) {
      pair(5,20,6,7,ink);pair(6,23,2,3,light);pair(8,26,5,3,dark);
      gem(17,30,5,ink,ink);gem(17,30,3,level===8?'#74fcff':face,white);
    }
    for(let y=0;y<23;y++) {
      const cut=y<3?3-y:y>15?Math.ceil((y-15)*1.18):0;
      const taper=level===5?Math.round(Math.abs(10-y)*.36):level===1?2:0;
      const r=Math.max(2,12-cut-taper), left=18-r;
      box(left,8+y,r*2,1,ink);
      if(y>1 && y<21) {
        box(left+2,8+y,r*2-4,1,y<10?face:low);
        box(left+2,8+y,Math.max(1,r-2),1,y<11?light:face);
      }
      if(y>3 && y<18 && r>5) box(left+4,8+y,r*2-8,1,dark);
    }
    // 一枚猫爪贯穿整套，最后两档有白色高光和晶核。
    const paw=level>=7?white:light;
    pair(12,16,2,3,paw);pair(15,14,2,4,paw);
    box(16,18,4,2,paw);box(14,20,8,3,paw);box(15,23,6,1,paw);
    if(level>=5) {box(17,20,2,2,level===8?'#17c0ff':face);box(17,20,1,1,white);}
    if(level===8 || level===7) {
      pair(3,20,3,5,light);pair(1,22,7,1,white);
      pair(7,28,3,1,face);pair(8,27,1,3,white);
    }
    box(11,10,6,1,white);box(10,11,2,2,white);
    cache[level]=el;return el;
  }
  function mount(node,level) {
    const c=document.createElement('canvas');c.width=c.height=36;
    c.getContext('2d').drawImage(icon(level),0,0);
    node.textContent='';node.appendChild(c);
  }
  function hang(ctx,s,x,y,w,h,ads,recoil) {
    const level=window.Achievements && Achievements.equipped();
    if(!level) return;
    const p=s.player, pistol=p.weapon==='pistol';
    const load=Math.sin((p.reload||0)*Math.PI);
    // 扣点跟随枪身透视、换弹位移和后坐。摆动只读模拟时钟，暂停不会继续摆动。
    const cx=(ads?(pistol?107:109):(pistol?154:160))+Math.round(recoil*4*(ads?0:1)+load*10);
    const cy=(ads?96:(pistol?96:95))+Math.round(-recoil*6+load*22);
    const ax=Math.round(x+cx*w/240), ay=Math.round(y+cy*h/135);
    const scale=h/135, size=Math.round(scale*(ads?16:19));
    const swing=.065*Math.sin(s.time*4)+.27*p.moving*Math.sin(s.time*10-.7)-.34*recoil+.09*load;
    const length=scale*(ads?4.6:6.2);
    const bx=Math.round(ax+Math.sin(swing)*length), by=Math.round(ay+Math.cos(swing)*length);
    ctx.save();ctx.imageSmoothingEnabled=false;
    const r=Math.max(1,Math.round(scale));
    ctx.fillStyle=ink;ctx.fillRect(ax-2*r,ay-2*r,4*r,4*r);
    ctx.fillStyle='#ffdd80';ctx.fillRect(ax-r,ay-r,2*r,2*r);
    const n=Math.max(1,by-ay);
    for(let i=1;i<=n;i++) {
      const u=Math.round(ax+(bx-ax)*i/n);
      ctx.fillStyle=ink;ctx.fillRect(u-r-1,ay+i,2*r+2,1);
      ctx.fillStyle=(Math.floor(i/r)%2)?'#ffde7e':'#ac733d';ctx.fillRect(u-r,ay+i,2*r,1);
    }
    ctx.translate(bx,by);ctx.rotate(-swing);
    ctx.drawImage(icon(level),-Math.round(size/2),-r,size,size);
    ctx.restore();
  }
  window.Charms={names:names,mount:mount,icon:icon,hang:hang};
}());
