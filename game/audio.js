(function () {
  'use strict';
  // Short synthesized game effects. Each envelope disconnects at its own stop time.
  let ac, noise, enabled=true;
  function unlock() {
    if (!enabled) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      if (!ac) {
        ac=new Audio();
        noise=ac.createBuffer(1, Math.round(ac.sampleRate * .28), ac.sampleRate);
        const data=noise.getChannelData(0);
        for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
      }
      if(ac.state==='suspended') ac.resume().catch(function(){});
    } catch (e) { enabled=false; }
  }
  // 弹头撞击的金属碎响。用不成整数比的短共振、滤过的噪声和钝击合成，独立于战斗随机流。
  const impacts=Object.create(null), ringing=new Set();
  function headBuffer(kill) {
    const id=kill?'down':'tap';
    if(impacts[id])return impacts[id];
    const rate=ac.sampleRate,len=Math.round(rate*(kill ? .34 : .155));
    const buf=ac.createBuffer(1,len,rate),data=buf.getChannelData(0);
    const tau=Math.PI*2;
    let seed=79213,prev=0,low=0;
    for(let i=0;i<len;i++) {
      const t=i/rate;
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const white=seed/2147483648-1;
      low+=.48*(white-low);
      const crack=(low-prev)*Math.exp(-174*t)*.33;
      prev=low;
      // 短促的金属破裂声先穿过枪声。击杀时多一次低频冲击与较长的明亮余响。
      const edge=Math.sin(tau*(1690*t+2.8*(1-Math.exp(-310*t))))*.106*Math.exp(-40*t)
        +Math.sin(tau*2917*t)*.058*Math.exp(-69*t)
        +Math.sin(tau*4471*t)*.041*Math.exp(-104*t);
      const u=Math.max(0,t-.018);
      const body=kill ? .17*Math.sin(tau*(76*t+2.1*(1-Math.exp(-62*t))))*Math.exp(-30*t):0;
      const tail=kill?Math.min(1,u*650)*(.09*Math.sin(tau*1196*u)*Math.exp(-15*u)
        +.056*Math.sin(tau*1973*u)*Math.exp(-21*u)+.021*Math.sin(tau*3621*u)*Math.exp(-35*u)):0;
      const air=kill?low*.118*Math.min(1,u*190)*Math.exp(-22*u):0;
      data[i]=(crack+edge+body+tail+air)*Math.min(1,t*1450,(len-i)/(rate*.012));
    }
    impacts[id]=buf;
    return buf;
  }
  function headSound(kill) {
    const src=ac.createBufferSource(),gain=ac.createGain();
    src.buffer=headBuffer(kill);
    const start=ac.currentTime+.006;
    // 快速连射时压低上一发的尾音，保留击杀音的低频。每个扳机最多启动一个爆头声源。
    for(const voice of ringing){
      if(!kill&&voice.kill)continue;
      const volume=voice.gain.gain;
      if(volume.setTargetAtTime)volume.setTargetAtTime(.025,start,.006);
      else volume.exponentialRampToValueAtTime(.025,start+.018);
    }
    gain.gain.value=kill?1:.86;
    src.connect(gain);gain.connect(ac.destination);
    const voice={src,gain,kill};
    ringing.add(voice);
    src.onended=function(){ringing.delete(voice);src.disconnect();gain.disconnect();};
    src.start(start);
  }
  const heard=Object.create(null);
  function play(id) {
    if (!enabled || !ac || ac.state!=='running') return;
    if(id==='headHit'||id==='headKill')return headSound(id==='headKill');
    // 同一短炮散弹或连爆可在一个声音采样周期中触发多次同类音效。
    if(id==='chain'||id==='detonation'){
      const now=ac.currentTime;
      if(now-heard[id]<(id==='chain'?.045:.065))return;
      heard[id]=now;
    }
    const hit = {pistol: [185,.12], sheriff:[98,.23], shorty:[72,.245], frenzy:[218,.078],
      smg:[162,.063], hmg:[70,.11], rocket:[59,.26], chain:[670,.11], rifle: [132,.092], mg: [104,.08], sniper: [80,.27],
      knife: [430,.12],claw: [255,.16],hurt:[85,.15],reload:[670,.055],
      launcher:[108,.195],detonation:[63,.275],blade:[890,.215]};
    const ping = {crate:[380,1650,.2], pickup:[670,1220,.09],freeze:[1800,290,.26],click:[660,425,.055], hit:[900,300,.065], kill:[970,1690,.1],
      buy:[650,1400,.13],infect:[400,60,.4],win:[440,1320,.27],lose:[300,75,.35],awaken:[255,1450,.38]};
    const t=ac.currentTime;
    function route(src,node,vol,duration) {
      const gain=ac.createGain();
      gain.gain.setValueAtTime(vol,t);
      gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
      node.connect(gain); gain.connect(ac.destination);
      src.onended=function(){src.disconnect();if(src!==node)node.disconnect();gain.disconnect();};
      src.start(t);src.stop(t+duration+.01);
    }
    const h=hit[id], p=ping[id];
    if(h) {
      const src=ac.createBufferSource(), f=ac.createBiquadFilter();
      src.buffer=noise;f.type='lowpass';f.frequency.value=h[0]*12;src.connect(f);
      route(src,f,.34,h[1]);
    }
    if(!h&&!p) return;
    const o=ac.createOscillator();
    o.type=h?'triangle':'square';
    o.frequency.setValueAtTime(h?h[0]:p[0],t);
    o.frequency.exponentialRampToValueAtTime(h?33:p[1],t+(h?h[1]:p[2]));
    route(o,o,h ? .18 : .045,h?h[1]:p[2]);
  }
  window.Sfx={unlock:unlock, play:play, enabled:()=>enabled, toggle:()=>{
    enabled=!enabled;
    if (enabled) {unlock();play('click');}
    else if(ac) {
      for(const voice of ringing)voice.src.stop();
      ac.suspend().catch(function(){});
    }
  }};
}());
