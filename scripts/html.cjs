// 从同一套页面源码构建可直接用 file:// 打开的独立版，所有依赖随 HTML 一起移动。
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {Script} = require('node:vm');
const assert = require('node:assert/strict');
const {version} = require('../package.json');
const root = path.resolve(__dirname, '..');
const src = path.join(root,'game'), output = path.join(root,'artifacts');
const used = new Set();
function read(name, encoding = 'utf8') {
  assert.match(name, /^[a-z0-9_-]+\.(html|css|js|json|woff2|webp)$/);
  used.add(name);
  const file = path.join(src,name);
  assert(fs.lstatSync(file).isFile());
  const data = fs.readFileSync(file,encoding);
  return encoding === 'utf8' ? data.replace(/\r\n/g,'\n') : data;
}
function stylesheet(_,name) {
  const css = read(name).replace(/url\(["']?\.\/([\w.-]+)["']?\)/g,(_match,asset) => {
    const mime = {'.woff2':'font/woff2','.webp':'image/webp'}[path.extname(asset)];
    assert(mime,asset);
    return 'url("data:'+mime+';base64,'+read(asset,'base64')+'")';
  });
  assert.doesNotMatch(css,/<\/style\b|@import\b/i);
  return '<style data-source="'+name+'">\n'+css+'\n</style>';
}
function script(_,name) {
  const js = read(name);
  new Script(js,{filename:name});
  assert.doesNotMatch(js,/<\/script\b/i);
  return '<script data-source="'+name+'">\n'+js+'\n</script>';
}
// 仅在独立版注入本机存储，不伪装成小红书宿主，不开启网络榜。
const offline = '<script>\n'+
  'window.catStrikeStorage = Object.freeze({\n'+
  '  async getStorage({key}) {return {errMsg:"getStorage:ok", data:window.localStorage.getItem(key)};},\n'+
  '  async setStorage({key,data}) {window.localStorage.setItem(key,data);return {errMsg:"setStorage:ok"};}\n'+
  '});\n</script>';
const icon = fs.readFileSync(path.join(root,'assets','cat-strike-icon.png'),'base64');
const favicon = '<link rel="icon" type="image/png" href="data:image/png;base64,'+icon+'">';
const credits = JSON.stringify(JSON.parse(read('licenses.json'))).replace(/</g,'\\u003c');
const html = read('index.html')
  .replace(/<link href="\.\/([\w-]+\.css)" rel="stylesheet">/g,stylesheet)
  .replace(/<script defer src="\.\/([\w-]+\.js)"><\/script>/g,script)
  .replace('</head>',()=>'<meta name="version" content="'+version+'">\n'+favicon+'\n'+offline+'\n</head>')
  .replace('</body>',()=>'<script type="application/json" id="asset-licenses">'+credits+'</script>\n</body>');
assert.deepEqual([...used].sort(),fs.readdirSync(src).sort());
assert.doesNotMatch(html,/(?:src=|href=|url\()["']?\.\/|<script [^>]*\bsrc=|<iframe\b/i);
// 历史版本留在本机。固定文件路径让浏览器可沿用本机的按键、成就和四档个人榜。
const files = [path.join(root,'dist','cat-strike.html'),path.join(output,'猫猫突击队-'+version+'.html')];
for(const file of files) {
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,html);
  assert.equal(fs.readFileSync(file,'utf8'),html);
  console.log(path.relative(root,file),used.size+' files',Buffer.byteLength(html)+' bytes','with icon');
}
