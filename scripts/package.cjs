// Validate the static runtime and produce a flat, deterministic MiniTool ZIP.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const assert = require('node:assert/strict');
const {zipSync,unzipSync} = require('fflate');
const {parse} = require('acorn');
const root=path.resolve(__dirname,'..'), src=path.join(root,'game'), dist=path.join(root,'artifacts');
const files=fs.readdirSync(src).sort(), data=Object.create(null);
const allowed=/^[a-z0-9_-]+\.(js|css|html|woff2|webp|json)$/;
assert.deepEqual(files.filter(f=>f.endsWith('.html')),['index.html']);
const refs=new Set(['index.html','licenses.json']);
let total=0;
for (const name of files) {
  assert.match(name,allowed);
  const file=path.join(src,name);
  assert(fs.lstatSync(file).isFile());
  const buf=fs.readFileSync(file);
  total+=buf.length;
  if (name.endsWith('.js')) {
    const code=buf.toString();
    parse(code,{ecmaVersion:2017});
    assert.doesNotMatch(code,/\b(fetch|XMLHttpRequest|WebSocket|WebAssembly|eval|localStorage|sessionStorage|requestFullscreen)\b|new Function\b/);
  }
  if (name.endsWith('.html')||name.endsWith('.css')) {
    const code=buf.toString();
    if(name.endsWith('.html')) {
      assert.match(code,/<meta name="viewport"/);
      assert.doesNotMatch(code,/<(?:base|iframe|object)\b|\son\w+=|<script(?! defer src="\.\/[^"]+\.js"><\/script>)/i);
    }
    for (const m of code.matchAll(/(?:(?:src|href)=|url\()["']?([^"'\s)]+)/g)) {
      assert.match(m[1],/^\.\/[a-z0-9_.-]+$/);
      const target=m[1].slice(2);
      assert(files.includes(target),'资源缺失 '+target);
      refs.add(target);
    }
  }
  data[name]=[buf,{level:/\.(webp|woff2)$/.test(name)?0:9,mtime:new Date(2025,0,1)}];
}
assert.deepEqual([...refs].sort(),files);
const archive=zipSync(data), payload=unzipSync(archive);
assert(archive.length<=10*1024*1024 && total<=30*1024*1024 && files.length<=2000);
assert.deepEqual(Object.keys(payload).sort(),files);
for(const name of files) assert(data[name][0].equals(payload[name]));
fs.mkdirSync(dist,{recursive:true});
const dest=path.join(dist,'xhs-cat-strike-'+require('../package.json').version+'.zip');
fs.writeFileSync(dest,archive);
console.log(path.relative(root,dest),files.length+' files',archive.length+' bytes',total+' uncompressed');
console.log('SHA256',createHash('sha256').update(archive).digest('hex'));
