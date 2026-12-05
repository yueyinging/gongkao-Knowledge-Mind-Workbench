/* 深度机械审查：node audit.js
   检查题目结构层面的自洽性（选项字母、答案与解析一致性、重复项、关联自环等） */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const dir = path.join(__dirname, 'src', 'data');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort();
const sandbox = { console };
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const f of files) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), sandbox, { filename: f });
const KB = sandbox.KB;

const nodes = new Map();
const seen = new Set();
function walk(n) {
  if (!n || typeof n !== 'object' || seen.has(n)) return;
  seen.add(n); nodes.set(n.id, n);
  (n.kids || []).forEach(walk);
}
Object.keys(KB.lib).forEach(k => walk(KB.lib[k]));
KB.exams.forEach(walk);

const warn = [];
function W(id, msg) { warn.push(`[${id}] ${msg}`); }

let qTotal = 0;
for (const [id, n] of nodes) {
  if (n.t !== 'l') continue;
  // 讲解/重难点/举一反三 空串
  (n.d || []).forEach((p, i) => { if (!String(p).trim()) W(id, `讲解第${i + 1}段为空`); });
  (n.k || []).forEach((p, i) => { if (!String(p).trim()) W(id, `重难点第${i + 1}条为空`); });
  (n.x || []).forEach((x, i) => { if (!x.t || !x.c) W(id, `举一反三第${i + 1}条缺标题或内容`); });
  (n.r || []).forEach(([t, rel], i) => { if (t === id) W(id, `关联考点第${i + 1}条指向自身`); });

  (n.q || []).forEach((q, i) => {
    qTotal++;
    const tag = `第${i + 1}题`;
    if (!q.o) { // 主观题
      if (/^[A-D]$/.test(q.a)) W(id, `${tag} 无选项但答案为字母 ${q.a}`);
      return;
    }
    const letters = q.o.map(o => (String(o).match(/^[A-D]/) || [])[0]);
    if (letters.join('') !== 'ABCD') W(id, `${tag} 选项字母异常: ${letters.join(',')} | ${q.o.map(o => String(o).slice(0, 12)).join(' / ')}`);
    const texts = q.o.map(o => String(o).replace(/^[A-D]\s*[.、．]\s*/, '').trim());
    if (new Set(texts).size !== texts.length) W(id, `${tag} 存在重复选项`);
    if (!/^[A-D]$/.test(q.a)) { W(id, `${tag} 答案非字母: ${q.a}`); return; }
    // 解析中出现的"X项"集合 与 答案 交叉检查
    const mentioned = new Set((String(q.e).match(/[A-D]\s*项/g) || []).map(s => s[0]));
    // 排除"误选 C""错选 C""会得 50（选 A）"这类陷阱提示，只看真正断言答案的表述
    const ansMentioned = new Set((String(q.e).match(/(?:答案|正确答案|参考答案)\s*[：:为]?\s*([A-D])|故选\s*([A-D])/g) || [])
      .map(s => s.match(/[A-D]/)[0]));
    for (const a of ansMentioned) if (a !== q.a) W(id, `${tag} 解析中"答案/故选"指向 ${a}，但答案为 ${q.a}`);
    // 选非题（问"不属于/错误的是"）中，解析称某项错误恰恰说明该项是答案，不算矛盾
    const isNegative = /不属于|错误的是|不正确|不恰当的是|不符合/.test(String(q.s));
    // 解析里说"X项正确/当选/为答案"但 X 不是答案
    (String(q.e).match(/([A-D])\s*项[^。；;]{0,12}(?:正确|当选|为答案|符合题意|正确选项)/g) || []).forEach(s => {
      const L = s[0];
      if (L !== q.a && !/表述错误|错误，符合题意/.test(s)) W(id, `${tag} 解析称 ${L} 项正确，但答案为 ${q.a}`);
    });
    // 解析里说"X项错误/不当/不正确"但 X 恰是答案
    if (!isNegative) {
      (String(q.e).match(/([A-D])\s*项[^。；;]{0,14}(?:错误|不当|不正确|有误|不恰当|不符合)/g) || []).forEach(s => {
        const L = s[0];
        if (L === q.a) W(id, `${tag} 解析称 ${L} 项错误，但 ${L} 正是答案`);
      });
    }
    if (!mentioned.size) W(id, `${tag} 解析未逐项说明（仅提示）`);
  });
}

// 同级重名
function checkSiblings(n) {
  const ks = n.kids || [];
  const names = ks.map(k => k.name);
  names.forEach((nm, i) => { if (names.indexOf(nm) !== i) W(n.id, `下级重名: ${nm}`); });
  ks.forEach(checkSiblings);
}
Object.keys(KB.lib).forEach(k => checkSiblings(KB.lib[k]));
KB.exams.forEach(checkSiblings);

console.log(`审查题目 ${qTotal} 道，节点 ${nodes.size} 个`);
if (!warn.length) { console.log('机械审查通过 ✔'); process.exit(0); }
console.log(`发现 ${warn.length} 处待人工确认：`);
warn.forEach(w => console.log(' - ' + w));
