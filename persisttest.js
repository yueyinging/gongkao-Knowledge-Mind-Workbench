/* 真实浏览器持久化验证：独立配置目录 + 两次进程重启
   1) 写入：答错入错题本、写笔记、新增自建知识点
   2) 重启：数据仍在，且树里能看到自建知识点
   用法：node persisttest.js
*/
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ROOT = __dirname;
const PROFILE = path.join(ROOT, '.tmp_profile_persist');
const DIST = path.join(ROOT, 'dist', '考公知识点梳理工作台.html');

if (!fs.existsSync(CHROME)) { console.log('未找到 Chrome，跳过'); process.exit(0); }
const base = fs.readFileSync(DIST, 'utf8');

function run(name, js) {
  const html = base.replace('</body>',
    '<script>setTimeout(function(){try{' + js +
    '}catch(e){var p=document.createElement("pre");p.id="__r";p.textContent="ERR "+e.message;document.body.appendChild(p);}},600);</script></body>');
  const f = path.join(ROOT, 'dist', '_pt_' + name + '.html');
  fs.writeFileSync(f, html, 'utf8');
  const out = execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox',
    '--user-data-dir=' + PROFILE, '--window-size=1600,950',
    '--virtual-time-budget=8000', '--dump-dom',
    'file:///' + path.resolve(f).replace(/\\/g, '/')],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  fs.unlinkSync(f);
  const m = out.match(/<pre id="__r">([\s\S]*?)<\/pre>/);
  return m ? m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') : '(无输出)';
}

const rep = [];
function ok(name, cond, extra) { rep.push((cond ? 'PASS' : 'FAIL') + ' | ' + name + (extra ? ' | ' + extra : '')); }

try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}

console.log('【1/2 写入数据】');
const r1 = run('w', `
  var l=[].slice.call(document.querySelectorAll(".tline")).filter(function(e){return e.dataset.id==="xy_lj_1";})[0];
  if(l) l.click();
  setTimeout(function(){
    var a=document.querySelectorAll("#detail .opt"); if(a[1]) a[1].click();
    var w=document.querySelector("#detail [data-wrong]"); if(w) w.click();
    var ta=document.querySelector("#noteArea"); if(ta){ ta.value="持久化笔记A"; ta.dispatchEvent(new Event("input")); }
    document.getElementById("btnAdd").click();
    setTimeout(function(){
      document.getElementById("fType").value="p";
      document.getElementById("fType").onchange();
      document.getElementById("fName").value="持久化自建考点";
      document.getElementById("mSave").click();
      var raw=localStorage.getItem("kaogong_workbench_v1")||"";
      var o={}; try{o=JSON.parse(raw);}catch(e){}
      var p=document.createElement("pre");p.id="__r";
      p.textContent="错题="+Object.keys(o.wrong||{}).length+" 笔记="+((o.notes||{}).xy_lj_1||"无")+" 自建="+((o.custom||[]).length)+" 徽标="+document.getElementById("syncText").textContent;
      document.body.appendChild(p);
    },300);
  },400);
`);
console.log(r1);
ok('写入后错题已落盘', /错题=1/.test(r1), r1.trim());
ok('写入后笔记已落盘', /笔记=持久化笔记A/.test(r1));
ok('写入后自建知识点已落盘', /自建=1/.test(r1));
ok('徽标显示已保存时间', /已保存 \d/.test(r1));

console.log('【2/2 重启浏览器后读取】');
const r2 = run('r', `
  var raw=localStorage.getItem("kaogong_workbench_v1")||"";
  var o={}; try{o=JSON.parse(raw);}catch(e){}
  var names=[].map.call(document.querySelectorAll("#tree .tn"),function(e){return e.textContent;});
  var p=document.createElement("pre");p.id="__r";
  p.textContent="错题="+Object.keys(o.wrong||{}).length+"|笔记="+((o.notes||{}).xy_lj_1||"无")+"|自建="+((o.custom||[]).length)+"|树中可见="+names.some(function(t){return t.indexOf("持久化自建考点")>=0;})+"|徽标="+document.getElementById("syncText").textContent;
  document.body.appendChild(p);
`);
console.log(r2);
ok('重启后错题仍在', /错题=1/.test(r2), r2.trim());
ok('重启后笔记仍在', /笔记=持久化笔记A/.test(r2));
ok('重启后自建知识点仍在', /自建=1/.test(r2) && /树中可见=true/.test(r2));
ok('重启后徽标仍显示保存时间', /已保存 \d/.test(r2));

try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
console.log('');
console.log(rep.join('\n'));
const pass = rep.every(function (l) { return l.indexOf('PASS') === 0; });
console.log('');
console.log(pass ? '持久化验证全部通过 ✔' : '存在失败项 ✘');
process.exit(pass ? 0 : 1);
