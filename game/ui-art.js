(function () {
  'use strict';
  const ink = '#101f3f', ivory = '#fff8dc', yellow = '#ffda46';
  const shapes = {
    gear: ['.....###.....','.#...###...#.','.###########.','..#########..','..###...###..','####.....####','####.....####','####.....####','..###...###..','..#########..','.###########.','.#...###...#.','.....###.....'],
    book: ['.#####.#####.','#############','##...###...##','######.######','##...###...##','######.######','##...###...##','######.######','######.######','#############','.....###.....'],
    trophy: ['..#########..','#############','#.##.######.#','#.##.######.#','####.########','.###########.','...#######...','....#####....','.....###.....','.....###.....','....#####....','..#########..','..#########..'],
    help: ['..#####..','.#######.','###...###','###...###','.....###.','....###..','...###...','...###...','.........','...###...','...###...'],
    sound: ['......#......','.....##...#..','....###....#.','...####..#.##','#######...#.#','#######...#.#','#######...#.#','#######...#.#','#######...#.#','...####..#.##','....###....#.','.....##...#..','......#......'],
    mute: ['......#......','.....##......','....###......','...####.#...#','#######.##.##','#######..###.','#######...#..','#######..###.','#######.##.##','...####.#...#','....###......','.....##......','......#......'],
    pause: ['####..####','####..####','####..####','####..####','####..####','####..####','####..####','####..####','####..####','####..####'],
    close: ['##......##','###....###','.###..###.','..######..','...####...','...####...','..######..','.###..###.','###....###','##......##'],
    jump: ['.....#.....','....###....','...#####...','..#######..','.###.#.###.','###.###.###','.#..###..#.','....###....','....###....','....###....','...........','.#########.'],
    aim: ['.....#.....','...#####...','..#..#..#..','.#.......#.','.#.......#.','###..#..###','.#.......#.','.#.......#.','..#..#..#..','...#####...','.....#.....'],
    fire: ['....###....','..#######..','..#######..','..#######..','..#######..','..#######..','...........','..#######..','..#######..','..#######..','...........','.#########.'],
    reload: ['....###...#','..#######.#','.##....####','##......###','##.....####','##.........','##.........','##.......##','.##.....##.','..#######..','....###....'],
    cycle: ['.......##...','........##..','.##########.','###########.','##......##..','##.....##...','...##.....##','..##......##','.###########','.##########.','..##........','...##.......'],
    heart: ['.###...###.','#####.#####','#..########','#.#########','###########','.#########.','..#######..','...#####...','....###....','.....#.....'],
    cart: ['###..........','..#..........','..###########','..###########','...#########.','...#########.','....#######..','....#........','....########.','.............','....##....##.','....##....##.']
  };

  function drawMark(c, pattern, x, y, color) {
    c.fillStyle = color;
    pattern.forEach(function (row, j) {
      for (let i = 0; i < row.length; i++) if (row[i] !== '.') c.fillRect(x + i, y + j, 1, 1);
    });
  }

  function replace(el, source) {
    el.textContent = '';
    const cv = document.createElement('canvas');
    cv.width = source.width;
    cv.height = source.height;
    cv.getContext('2d').drawImage(source, 0, 0);
    el.appendChild(cv);
  }

  // 技能卡沿用实战母体精灵。金色尾迹朝右突进，冰蓝盾牌围住猫爪徽记。
  function mutantArt(id) {
    const cv=document.createElement('canvas'), c=cv.getContext('2d');
    cv.width=104;cv.height=41;
    const bar=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    const spark=(x,y,color)=>{bar(x-2,y,5,1,color);bar(x,y-2,1,5,color);};
    if(id==='sprint'){
      for(let i=0;i<6;i++){
        const x=[17,9,3,19,10,23][i], y=6+5*i;
        bar(x,y,58-x,3,i%2?'#ef7835':'#ffb434');
        bar(x+2,y,47-x,1,ivory);
      }
      c.drawImage(Art.sprite('mother',1,2,2),33,0);
      for (const x of [72,84]) for(let y=-10;y<=10;y++){
        const u=x-Math.floor(Math.abs(y)*.75);
        bar(u,21+y,10,1,ink);
        if(Math.abs(y)<9)bar(u+2,21+y,6,1,y>2?'#ff8233':yellow);
        if(Math.abs(y)<7)bar(u+3,21+y,2,1,ivory);
      }
      spark(30,4,ivory);spark(13,33,ivory);spark(96,15,ivory);
    }else{
      c.drawImage(Art.sprite('mother',0,2,0),21,0);
      for(let y=0;y<31;y++){
        const d=y<4?3-y:y<16?0:Math.floor((y-15)*.82);
        const w=14-d;
        bar(66-w,6+y,2*w+1,1,ink);
        if(y<2||y>=28)continue;
        bar(68-w,6+y,2*w-3,1,'#bfffff');
        if(y<4||y>=26)continue;
        bar(70-w,6+y,2*w-7,1,'#2480cd');
        bar(70-w,6+y,w-3,1,'#1cadde');
      }
      const paw=['...##.##...','...##.##...','##.##.##.##','##.......##','##..###..##',
        '...#####...','..#######..','.#########.','.####.####.','..##...##..'];
      drawMark(c,paw,61,16,'#164579');drawMark(c,paw,61,15,'#e5ffff');
      spark(21,11,ivory);spark(13,28,'#3482c1');spark(84,8,'#3482c1');spark(89,24,ivory);
    }
    return cv;
  }

  function populate(node) {
    node.querySelectorAll('[data-ui]').forEach(function (el) {
      const id = el.dataset.ui, pattern = shapes[id];
      if (!pattern) return;
      const cv = document.createElement('canvas');
      cv.width = cv.height = 15;
      drawMark(cv.getContext('2d'), pattern, Math.floor((15 - pattern[0].length) / 2),
        Math.floor((15 - pattern.length) / 2), id === 'heart' ? '#ff6256' : id === 'trophy' ? yellow : ivory);
      replace(el, cv);
    });
    if (window.EvoArt) node.querySelectorAll('[data-evo-model]').forEach(el=>{
      const [id,index,stage]=el.dataset.evoModel.split(':');
      replace(el,EvoArt.preview(id,Number(index),Number(stage)));
    });
    if (window.BossArt) {
      node.querySelectorAll('[data-boss]').forEach(el=>{
        replace(el, BossArt.sprite(el.dataset.boss, Number(el.dataset.stage)||1, Number(el.dataset.pose)||0, 0));
      });
      node.querySelectorAll('[data-relic]').forEach(el=>replace(el, BossArt.relic(el.dataset.relic)));
    }
    if (window.Art) node.querySelectorAll('[data-art]').forEach(function (el) {
      replace(el, Art.icon(el.dataset.art));
    });
    if (window.Art) node.querySelectorAll('[data-unit]').forEach(function (el) {
      replace(el, Art.sprite(el.dataset.unit,0,1));
    });
    if (window.Art) node.querySelectorAll('[data-mutant-art]').forEach(el=>replace(el,mutantArt(el.dataset.mutantArt)));
  }

  function logo() {
    const cv = document.getElementById('logo'), c = cv.getContext('2d');
    const blob = document.createElement('canvas');
    blob.width = 222; blob.height = 86;
    const b = blob.getContext('2d');
    const star = ['...#...','...#...','..###..','#######','.#####.','..###..','.##.##.','.##.##.'];
    // Build pixel lettering from a 12 px mask, with deliberate extra weight and a stepped extrusion.
    const mask = document.createElement('canvas');
    mask.width = 16; mask.height = 18;
    const m = mask.getContext('2d');
    m.font = '12px Fusion, sans-serif';
    m.textBaseline = 'middle';
    const title = '猫猫突击队';
    for (let k = 0; k < title.length; k++) {
      m.clearRect(0, 0, 16, 18); m.fillText(title[k], 0, 9);
      const data = m.getImageData(0, 0, 16, 18).data;
      for (let y = 0; y < 18; y++) for (let x = 0; x < 16; x++) {
        if (data[(y * 16 + x) * 4 + 3] < 90) continue;
        const u = 9 + k * 41 + x * 3, v = y * 3 + (k < 2 ? 4 : 6);
        b.fillStyle = k < 2 ? (v > 35 ? '#ffac18' : v > 23 ? '#ffd22f' : '#ffed68') :
          (v > 37 ? '#a9defb' : v > 28 ? '#e0f6ff' : '#fffdf3');
        b.fillRect(u, v, 5, 4);
      }
    }
    // Ears on the first two letters.
    [11, 36, 52, 77].forEach(function (x, i) {
      const dir = i % 2 ? -1 : 1;
      for (let y = 0; y < 12; y++) {
        b.fillStyle = '#ffca35'; b.fillRect(x, 5 + y, (3 + y) * dir, 1);
        if (y >= 4 && y <= 10) {
          b.fillStyle = '#ff7761'; b.fillRect(x + 3 * dir, 5 + y, (y - 3) * dir, 1);
        }
      }
    });
    c.clearRect(0, 0, cv.width, cv.height);
    function outline(radius, dy, color) {
      c.globalCompositeOperation = 'source-over';
      for (let x = -radius; x <= radius; x++) for (let y = -radius; y <= radius; y++) {
        if (Math.abs(x) + Math.abs(y) <= radius + 2) c.drawImage(blob, x, y + dy);
      }
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = color; c.fillRect(0, 0, cv.width, cv.height);
    }
    outline(4, 6, ink);
    c.globalCompositeOperation = 'source-over';
    const lower = c.getImageData(0, 0, 222, 86);
    c.clearRect(0, 0, 222, 86); outline(3, 4, '#22507a');
    const edges = c.getImageData(0, 0, 222, 86);
    c.clearRect(0, 0, 222, 86); outline(4, 0, ink);
    const top = c.getImageData(0, 0, 222, 86);
    c.putImageData(lower, 0, 0);
    c.globalCompositeOperation = 'source-over';
    [edges, top].forEach(function (data) {
      b.save();
      const layer = document.createElement('canvas');
      layer.width = cv.width; layer.height = cv.height;
      layer.getContext('2d').putImageData(data, 0, 0);
      c.drawImage(layer, 0, 0); b.restore();
    });
    c.drawImage(blob, 0, 0);
    c.fillStyle = ink;
    c.fillRect(45, 60, 132, 18);
    c.fillRect(41, 63, 140, 12);
    for (let i = 0; i < 3; i++) {
      c.fillRect(19 + i * 5, 65 + i * 4, 18 - i * 5, 2);
      c.fillRect(185, 65 + i * 4, 18 - i * 5, 2);
    }
    drawMark(c, star, 49, 65, yellow);
    drawMark(c, star, 166, 65, yellow);
    c.font = '12px Fusion, monospace';
    c.fillStyle = ivory;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    'CAT STRIKE'.split('').forEach(function (ch, k) {c.fillText(ch, 66 + k * 10, 69);});
    document.getElementById('words').hidden = true;
    cv.hidden = false;
  }
  document.addEventListener('DOMContentLoaded',function () {
    const loading=document.getElementById('loading');
    if (!loading.hidden && loading.disabled) {
      loading.disabled=false;
      loading.textContent='游戏未能启动，点击重试';
      loading.addEventListener('click',()=>location.reload());
    }
  });
  if (document.fonts && document.fonts.load) document.fonts.load('12px Fusion', '猫猫突击队').then(logo).catch(function () {});
  window.UIArt = {populate: populate};
}());
