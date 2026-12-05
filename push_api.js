/* 通过 GitHub Git Data API 推送（github.com 的 git 通道被代理拦截时的备用方案）
   用法：node push_api.js "<提交信息>" */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const TOKEN = process.env.GH_TOKEN || '';
const OWNER = 'yueyinging';
const REPO = 'gongkao-Knowledge-Mind-Workbench';
const BRANCH = 'main';
const API = `https://api.github.com/repos/${OWNER}/${REPO}`;
const MSG = process.argv[2] || 'chore: 更新';

function api(method, url, body) {
  const args = ['-sS', '-m', '120', '-X', method,
    '-H', 'Authorization: token ' + TOKEN,
    '-H', 'Accept: application/vnd.github+json',
    '-H', 'User-Agent: workbench-push'];
  if (body !== undefined) {
    args.push('-H', 'Content-Type: application/json', '--data-binary', '@-');
  }
  args.push(url);
  const out = execFileSync('curl', args, {
    input: body !== undefined ? JSON.stringify(body) : undefined,
    encoding: 'utf8', maxBuffer: 128 * 1024 * 1024
  });
  let o;
  try { o = JSON.parse(out); } catch (e) { throw new Error('接口返回非 JSON：' + out.slice(0, 300)); }
  if (o && o.message && !o.sha && !o.object && !o.tree) throw new Error(method + ' ' + url + ' 失败：' + o.message);
  return o;
}

// 本次改动的文件（相对仓库根）
const changed = [
  'src/data/16_gongji.js',
  'src/data/90_exams.js',
  'src/app.html',
  'selftest.js',
  'dist/考公知识点梳理工作台.html'
];

const root = __dirname;
const head = api('GET', `${API}/git/ref/heads/${BRANCH}`);
const headSha = head.object.sha;
const headCommit = api('GET', `${API}/git/commits/${headSha}`);
console.log('当前远程 HEAD:', headSha.slice(0, 7), '|', String(headCommit.message||'').split('\n')[0]);
console.log('基线 tree:', headCommit.tree.sha.slice(0, 7));

const tree = [];
for (const rel of changed) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) throw new Error('文件不存在：' + rel);
  const buf = fs.readFileSync(abs);
  const blob = api('POST', `${API}/git/blobs`, {
    content: buf.toString('base64'),
    encoding: 'base64'
  });
  tree.push({ path: rel.split(path.sep).join('/'), mode: '100644', type: 'blob', sha: blob.sha });
  console.log('已上传', rel, '->', blob.sha.slice(0, 7), `(${buf.length} 字节)`);
}

const newTree = api('POST', `${API}/git/trees`, { base_tree: headCommit.tree.sha, tree });
console.log('新 tree:', newTree.sha.slice(0, 7));

const commit = api('POST', `${API}/git/commits`, {
  message: MSG,
  tree: newTree.sha,
  parents: [headSha],
  author: { name: 'yueyinging', email: 'yueyinging@users.noreply.github.com' },
  committer: { name: 'yueyinging', email: 'yueyinging@users.noreply.github.com' }
});
console.log('新 commit:', commit.sha.slice(0, 7));

const upd = api('PATCH', `${API}/git/refs/heads/${BRANCH}`, { sha: commit.sha, force: false });
console.log('分支已更新 ->', upd.object.sha.slice(0, 7));

const check = api('GET', `${API}/git/ref/heads/${BRANCH}`);
console.log(check.object.sha === commit.sha ? '远程核验通过 ✔' : '远程核验不一致 ✘');
