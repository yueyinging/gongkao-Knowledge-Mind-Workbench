/* 题目导出工具：node show.js <节点id> [题号]  或  node show.js --all [文件前缀] */
const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = path.join(__dirname, 'src', 'data');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort();
const sb = { console }; sb.window = sb; vm.createContext(sb);
for (const f of files) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), sb, { filename: f });
const KB = sb.KB;
const map = new Map(), seen = new Set();
function walk(n) { if (!n || seen.has(n)) return; seen.add(n); map.set(n.id, n); (n.kids || []).forEach(walk); }
Object.keys(KB.lib).forEach(k => walk(KB.lib[k]));
KB.exams.forEach(walk);

function dump(n, idxs) {
  console.log('=== ' + n.id + '｜' + n.name + (n.freq ? '｜' + n.freq : ''));
  (n.d || []).forEach(p => console.log('讲解: ' + p));
  (n.k || []).forEach(p => console.log('重难点: ' + p));
  (n.q || []).forEach((q, i) => {
    if (idxs && !idxs.includes(i + 1)) return;
    console.log(`-- 第${i + 1}题${q.lv ? '（' + q.lv + '）' : ''}`);
    console.log('题干: ' + q.s);
    (q.o || []).forEach(o => console.log('   ' + o));
    console.log('答案: ' + q.a);
    console.log('解析: ' + q.e);
  });
  (n.x || []).forEach(x => console.log('举一反三: 【' + x.t + '】' + x.c));
  (n.r || []).forEach(r => console.log('关联: ' + r[0] + '（' + (map.get(r[0]) || {}).name + '）— ' + r[1]));
}

const args = process.argv.slice(2);
if (args[0] === '--all') {
  const prefix = args[1] || '';
  for (const [id, n] of map) {
    if (n.t !== 'l') continue;
    if (prefix && !id.startsWith(prefix)) continue;
    dump(n);
    console.log('');
  }
} else if (args.length) {
  const n = map.get(args[0]);
  if (!n) { console.log('未找到节点 ' + args[0]); process.exit(1); }
  const idxs = args.slice(1).map(Number).filter(x => x > 0);
  dump(n, idxs.length ? idxs : null);
} else {
  console.log('用法: node show.js <节点id> [题号...] | node show.js --all [id前缀]');
}
