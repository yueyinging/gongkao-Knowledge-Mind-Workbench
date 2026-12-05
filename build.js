/* 构建脚本：把数据与界面合并为单个离线 HTML
   用法：node build.js [输出路径] */
const fs = require('fs');
const path = require('path');

const root = __dirname;
const dataDir = path.join(root, 'src', 'data');
const tpl = fs.readFileSync(path.join(root, 'src', 'app.html'), 'utf8');
const files = fs.readdirSync(dataDir).filter(f => f.endsWith('.js')).sort();
const data = files.map(f => `/* ---- ${f} ---- */\n` + fs.readFileSync(path.join(dataDir, f), 'utf8')).join('\n');

if (tpl.indexOf('/*__DATA__*/') < 0) throw new Error('模板缺少 /*__DATA__*/ 占位符');
if (data.indexOf('</script') >= 0) throw new Error('数据中包含 </script，无法内联');

const out = tpl.replace('/*__DATA__*/', () => data);
const outPath = process.argv[2] || path.join(root, 'dist', '考公知识点梳理工作台.html');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, out, 'utf8');
console.log('已生成：' + outPath);
console.log('大小：' + (Buffer.byteLength(out, 'utf8') / 1024).toFixed(1) + ' KB（数据文件 ' + files.length + ' 个）');
