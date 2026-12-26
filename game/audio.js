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
  function play(id) {
    if (!enabled || !ac || ac.state!=='running') return;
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
    else if(ac) ac.suspend().catch(function(){});
  }};
}());
