/* 数据校验脚本：node validate.js */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const dir = path.join(__dirname, 'src', 'data');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort();
const sandbox = { console };
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const f of files) {
  vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), sandbox, { filename: f });
}
const KB = sandbox.KB;

const ids = new Map();
const seen = new Set();
const errs = [];
function walk(node, trail) {
  if (!node || typeof node !== 'object') { errs.push('节点为空: ' + trail); return; }
  if (seen.has(node)) return;
  seen.add(node);
  if (!node.id) { errs.push('缺少 id: ' + trail); return; }
  if (ids.has(node.id)) errs.push('重复 id: ' + node.id + ' @ ' + trail);
  ids.set(node.id, node);
  if (!node.name) errs.push('缺少 name: ' + node.id);
  if (node.t === 'l') {
    for (const k of ['d', 'k', 'q', 'x', 'r']) {
      if (!Array.isArray(node[k]) || !node[k].length) errs.push(`叶子 ${node.id} 缺少数组字段 ${k}`);
    }
    (node.q || []).forEach((q, i) => {
      if (!q.s) errs.push(`${node.id} 第${i + 1}题缺题干`);
      if (!q.a) errs.push(`${node.id} 第${i + 1}题缺答案`);
      if (!q.e) errs.push(`${node.id} 第${i + 1}题缺解析`);
      if (q.o && q.o.length !== 4) errs.push(`${node.id} 第${i + 1}题选项数=${q.o && q.o.length}（应为4）`);
      if (q.o && !/^[A-D]$/.test(q.a)) errs.push(`${node.id} 第${i + 1}题答案格式异常: ${q.a}`);
    });
  }
  (node.kids || []).forEach(c => walk(c, trail + ' > ' + (c.name || '?')));
}
for (const k of Object.keys(KB.lib)) walk(KB.lib[k], 'lib:' + k);
KB.exams.forEach(e => walk(e, 'exam:' + e.id));

// 关联考点可解析
let linkCount = 0;
for (const [id, n] of ids) {
  (n.r || []).forEach(([target, rel]) => {
    linkCount++;
    if (!ids.has(target)) errs.push(`关联考点目标不存在: ${id} -> ${target}`);
    if (!rel) errs.push(`关联考点缺少关系说明: ${id} -> ${target}`);
  });
}
// exam ref 可解析
KB.exams.forEach(e => (e.kids || []).forEach(s => {
  if (s.ref && !KB.lib[s.ref]) errs.push('exam ref 无法解析: ' + s.ref);
}));

// 统计
let leaves = 0, questions = 0, extendsCount = 0;
for (const [, n] of ids) {
  if (n.t === 'l') { leaves++; questions += (n.q || []).length; extendsCount += (n.x || []).length; }
}
console.log('科目库:', Object.keys(KB.lib).join(', '));
console.log('考试:', KB.exams.map(e => e.name).join(' | '));
console.log(`节点总数 ${ids.size}｜末端知识点 ${leaves}｜题目 ${questions}｜举一反三 ${extendsCount}｜关联考点 ${linkCount}`);
if (errs.length) {
  console.log('\n发现 ' + errs.length + ' 个问题:');
  errs.slice(0, 60).forEach(e => console.log(' - ' + e));
  process.exit(1);
} else {
  console.log('校验通过 ✔');
}
