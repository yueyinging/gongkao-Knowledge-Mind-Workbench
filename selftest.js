/* 生成自测页面并用 headless Chrome 跑一遍交互，输出报告 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const dist = path.join(__dirname, 'dist', '考公知识点梳理工作台.html');
let html = fs.readFileSync(dist, 'utf8');

const catcher = `<script>window.__errs=[];window.addEventListener('error',function(e){window.__errs.push((e.message||'')+' @'+(e.lineno||''));});</script>`;
const appIdx = html.lastIndexOf('<script>');
html = html.slice(0, appIdx) + catcher + '\n' + html.slice(appIdx);

const test = `
<pre id="__report" style="display:none"></pre>
<script>
setTimeout(function(){
  var rep=[]; function ok(n,c,extra){rep.push((c?'PASS':'FAIL')+' | '+n+(extra?' | '+extra:''));}
  function q(s){return document.querySelector(s);}
  function qa(s){return [].slice.call(document.querySelectorAll(s));}
  try{
    ok('知识树渲染', qa('.tline').length>50, qa('.tline').length+' 行');
    ok('导图渲染', qa('#mapg .mnode').length>=3, qa('#mapg .mnode').length+' 节点');
    ok('考试页签', qa('.exam-tab').length===5, qa('.exam-tab').length+' 个');
    ok('进度统计', /已掌握/.test(q('#progress').textContent), q('#progress').textContent.replace(/\\s+/g,' '));

    // 下钻：点击模块节点
    var mod=qa('.tline').filter(function(e){return e.dataset.id==='xy';})[0];
    mod.click();
    ok('模块下钻后导图更新', qa('#mapg .mnode').length>3, qa('#mapg .mnode').length+' 节点');

    // 点击末端知识点
    var leaf=qa('.tline').filter(function(e){return e.dataset.id==='xy_lj_1';})[0];
    leaf.click();
    var d=q('#detail').textContent;
    ok('末端详情含讲解', /考点讲解/.test(d));
    ok('末端详情含重难点', /重难点/.test(d));
    ok('末端详情含例题', /例题与解析/.test(d));
    ok('末端详情含举一反三', /举一反三/.test(d));
    ok('末端详情含关联考点', /关联考点/.test(d));
    ok('题目选项渲染', qa("#detail .opt").length===8, qa('#detail .opt').length+' 个选项');

    // 答题交互
    qa('#detail .opt')[1].click();
    q('#detail [data-reveal]').click();
    ok('答案与解析展开', /参考答案：[A-D]/.test(q('#detail').textContent));
    q('#detail [data-wrong]').click();
    ok('加入错题本', /已在错题本/.test(q('#detail').textContent));

    // 关联考点跳转
    var rel=q('#detail .relitem');
    ok('关联考点可点击', !!rel, rel?rel.textContent.slice(0,30):'');
    if(rel){ rel.click(); ok('跳转后详情变化', q('#detail .d-title').textContent.length>0, q('#detail .d-title').textContent); }

    // 掌握度
    qa('#detail .mbtn').filter(function(b){return b.dataset.m==='mastered';})[0].click();
    ok('标记已掌握', /已掌握 1/.test(q('#progress').textContent), q('#progress').textContent.replace(/\\s+/g,' '));

    // 笔记保存
    var ta=q('#noteArea'); ta.value='测试笔记'; ta.dispatchEvent(new Event('input'));
    ok('笔记写入', !!localStorage.getItem('kaogong_workbench_v1'));

    // 搜索
    var s=q('#search'); s.value='隔板'; s.dispatchEvent(new Event('input'));
    ok('搜索有结果', qa('.sresult').length>0, qa('.sresult').length+' 条');
    s.value=''; s.dispatchEvent(new Event('input'));

    // 切换考试
    qa('.exam-tab').filter(function(b){return b.dataset.exam==='shiye';})[0].click();
    ok('切换考试后树重建', qa('.tline').length>50, qa('.tline').length+' 行');
    ok('事业单位含公基科目', /公共基础知识/.test(q('#tree').textContent));
    // 各省科目组合对照表
    ok('事业单位含对照表节点', /各省科目组合对照表/.test(q('#tree').textContent));
    var tbNode=qa('.tline').filter(function(e){return e.dataset.id==='sy_prov';})[0];
    ok('对照表节点可点击', !!tbNode);
    if(tbNode){
      tbNode.click();
      var provRows=qa('#detail table[data-table="0"] tbody tr').length;
      var clsRows=qa('#detail table[data-table="1"] tbody tr').length;
      ok('省份对照表 31 行覆盖全国', provRows===31, provRows+' 行');
      ok('联考 A—E 分类表 5 行', clsRows===5, clsRows+' 行');
      ok('对照表含北京与新疆', /北京/.test(q('#detail table').textContent) && /新疆/.test(q('#detail table').textContent));
      var tf=q('#detail .tbl-filter');
      ok('对照表筛选框存在', !!tf);
      tf.value='江苏'; tf.dispatchEvent(new Event('input'));
      ok('筛选江苏只剩 1 行', qa('#detail table[data-table="0"] tbody tr:not(.hide)').length===1, qa('#detail table[data-table="0"] tbody tr:not(.hide)').length+' 行');
      ok('筛选后行数提示更新', /1 \\/ 31/.test(q('#detail .tbl-count').textContent), q('#detail .tbl-count').textContent);
      tf.value='不存在的关键词'; tf.dispatchEvent(new Event('input'));
      ok('无匹配时给出空态提示', getComputedStyle(q('#detail .tbl-empty')).display!=='none');
      tf.value=''; tf.dispatchEvent(new Event('input'));
      ok('清空筛选后恢复全部', qa('#detail table[data-table="0"] tbody tr:not(.hide)').length===31);
      ok('对照表可记笔记', !!q('#noteArea'));
      var s2=q('#search'); s2.value='职测 + 综应'; s2.dispatchEvent(new Event('input'));
      ok('搜索能命中对照表内容', qa('.sresult').length>0, qa('.sresult').length+' 条');
      s2.value=''; s2.dispatchEvent(new Event('input'));
    }
    qa('.exam-tab').filter(function(b){return b.dataset.exam==='sanzhi';})[0].click();
    ok('三支一扶只看公基+面试', /公共基础知识/.test(q('#tree').textContent) && !/行政职业能力测验/.test(q('#tree').textContent));
    ok('三支一扶公基考点可见', /唯物辩证法|中国式现代化|行政处罚/.test(q('#tree').textContent));
    qa('.exam-tab').filter(function(b){return b.dataset.exam==='guokao';})[0].click();

    // 随机抽查
    q('#btnQuiz').click();
    ok('抽查弹窗', qa('.modal .qcard').length===1);
    var rv=q('.modal [data-reveal]'); if(rv) rv.click();
    ok('抽查可看解析', !!q('.modal .ans'));
    q('#mNext').click();
    ok('换一题', qa('.modal .qcard').length===1);
    q('#mClose').click();
    ok('关闭弹窗', q('#modalRoot').innerHTML.trim()==='');

    // 错题本
    q('#btnWrong').click();
    ok('错题本有题', qa('.modal .qcard').length>=1, qa('.modal .qcard').length+' 题');
    q('#mClose').click();

    // 新增知识点
    q('#btnAdd').click();
    q('#fName').value='自测知识点';
    q('#fDesc').value='第一段讲解\\n第二段讲解';
    q('#fKey').value='重难点一';
    q('#fStem').value='自测题干';
    q('#fOpt').value='A. 一 | B. 二 | C. 三 | D. 四';
    q('#fAns').value='B';
    q('#fExp').value='自测解析';
    q('#fExt').value='标题一｜内容一';
    q('#mSave').click();
    ok('新增知识点出现在树中', qa('.tline').some(function(e){return e.textContent.indexOf('自测知识点')>=0;}));
    var newLeaf=qa('.tline').filter(function(e){return e.textContent.indexOf('自测知识点')>=0;})[0];
    newLeaf.click();
    ok('自建知识点详情', /自测题干/.test(q('#detail').textContent) && /第一段讲解/.test(q('#detail').textContent));

    // 返回上级
    q('#btnUp').click();
    ok('返回上级', q('#crumb').textContent.length>0);

    // 布局无重叠（默认视图 + 展开全部）
    function overlapCount(){
      var rs=qa('#mapg .mnode > rect:nth-child(1)').map(function(r){return r.getBoundingClientRect();});
      var bad=0;
      for(var i=0;i<rs.length;i++) for(var j=i+1;j<rs.length;j++){
        var a=rs[i],b=rs[j];
        if(a.left<b.right-1 && b.left<a.right-1 && a.top<b.bottom-1 && b.top<a.bottom-1) bad++;
      }
      return bad;
    }
    qa('.exam-tab').filter(function(b){return b.dataset.exam==='shengkao';})[0].click();
    ok('默认视图节点无重叠', overlapCount()===0, overlapCount()+' 处重叠 / '+qa('#mapg .mnode').length+' 节点');
    q('#btnExpand').click();
    ok('展开全部后节点无重叠', overlapCount()===0, overlapCount()+' 处重叠 / '+qa('#mapg .mnode').length+' 节点');
    q('#btnCollapse').click();
    q('#btnExpand').click();
    qa('.tline').filter(function(e){return e.dataset.id==='xy_lj_1';})[0].click();
    q('#detail [data-act=edit]').click();
    ok('编辑弹窗打开', !!q('#fName') && !!q('#fD'));
    var oldName=q('#fName').value;
    q('#fName').value='逻辑填空·编辑自测';
    q('#fD').value='编辑后的讲解第一段\\n编辑后的讲解第二段';
    q('#qAdd').click();
    var cards=qa('#qList .subcard');
    ok('可新增题目', cards.length>=2, cards.length+' 题');
    var last=cards[cards.length-1];
    last.querySelector('.q-s').value='编辑新增的题干';
    last.querySelectorAll('.q-o')[0].value='选项甲';
    last.querySelector('.q-a').value='A';
    last.querySelector('.q-e').value='编辑新增的解析';
    q('#mSave').click();
    ok('保存后名称生效', q('#detail .d-title').textContent==='逻辑填空·编辑自测', q('#detail .d-title').textContent);
    ok('保存后讲解生效', /编辑后的讲解第二段/.test(q('#detail').textContent));
    ok('保存后新题生效', /编辑新增的题干/.test(q('#detail').textContent));
    ok('显示已修改标记', /已修改/.test(q('#detail').textContent));
    ok('树中名称同步', qa('.tline').some(function(e){return e.textContent.indexOf('逻辑填空·编辑自测')>=0;}));
    // 刷新后仍在（写入 localStorage）
    ok('修订已持久化', /逻辑填空·编辑自测/.test(localStorage.getItem('kaogong_workbench_v1')||''));
    // 还原
    window.confirm=function(){return true;};
    q('#detail [data-act=reset]').click();
    ok('还原默认生效', q('#detail .d-title').textContent===oldName, q('#detail .d-title').textContent);
    ok('还原后无修订残留', !/逻辑填空·编辑自测/.test(localStorage.getItem('kaogong_workbench_v1')||''));

    // 本地数据持久化
    ok('保存状态徽标', !!q('#syncText') && q('#syncText').textContent.length>0, q('#syncText').textContent);
    ok('错题本计数', /错题本\\(\\d+\\)/.test(q('#btnWrong').textContent), q('#btnWrong').textContent);
    q('#btnData').click();
    ok('数据弹窗打开', /本地数据/.test(q('.modal header span').textContent));
    var ds=q('.modal .dstat').textContent;
    ok('数据统计含错题/笔记/自建', /错题本/.test(ds) && /笔记/.test(ds) && /自建知识点/.test(ds));
    ok('已自动生成快照', qa('.modal .bkrow').length>=1, qa('.modal .bkrow').length+' 份');
    ok('可绑定本地文件', !!q('#dBindNew') && !!q('#dBindOpen'));
    q('#mClose2').click();
    ok('数据弹窗可关闭', q('#modalRoot').innerHTML.trim()==='');
    var raw=localStorage.getItem('kaogong_workbench_v1')||'';
    ok('错题/笔记/自建/修订均已落盘',
      raw.indexOf('"wrong":{')>=0 && raw.indexOf('"notes":{')>=0 && raw.indexOf('"custom":[')>=0 && raw.indexOf('"edits":{')>=0);
    ok('快照已落盘', (localStorage.getItem('kaogong_workbench_v1_backups')||'').length>10);
    ok('顶栏显示已保存时间', /已保存|已同步/.test(q('#syncText').textContent), q('#syncText').textContent);
    ok('首次保存提示条出现', q('#hintBar').classList.contains('show'));
    q('#hbLater').click();
    ok('提示条可关闭且不再打扰',
      !q('#hintBar').classList.contains('show') &&
      !!JSON.parse(localStorage.getItem('kaogong_workbench_v1_meta')||'{}').bindHintOff);
    ok('数据弹窗显示最近保存时间', (function(){
      q('#btnData').click();
      var has=/最近保存/.test(q('.modal').textContent);
      q('#mClose2').click();
      return has;
    })());

    // 面板宽度可调
    ok('分隔条存在', !!q('#spLeft') && !!q('#spRight'));
    var rw0=q('#right').getBoundingClientRect().width;
    function pe(el,type,x){ el.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:300,pointerId:1,pointerType:'mouse',isPrimary:true})); }
    var sp=q('#spRight');
    pe(sp,'pointerdown',1000); pe(sp,'pointermove',800); pe(sp,'pointerup',800);
    var rw1=q('#right').getBoundingClientRect().width;
    ok('拖拽分隔条可加宽详情', rw1>rw0+100, Math.round(rw0)+' → '+Math.round(rw1)+'px');
    var rawUI=localStorage.getItem('kaogong_workbench_v1')||'';
    ok('宽度已持久化', rawUI.indexOf('"ui":{')>=0 && /"right":\\d+/.test(rawUI));
    sp.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
    var rw2=q('#right').getBoundingClientRect().width;
    ok('双击恢复默认宽度', Math.abs(rw2-rw0)<3, Math.round(rw2)+'px');
    q('#btnWide').click();
    ok('加宽模式隐藏导图与知识树', getComputedStyle(q('#center')).display==='none' && getComputedStyle(q('#left')).display==='none');
    q('#btnWide').click();
    ok('还原后导图恢复', getComputedStyle(q('#center')).display!=='none' && qa('#mapg .mnode').length>0);
  }catch(e){ rep.push('FAIL | 脚本异常 | '+e.message+' @'+(e.stack||'').split('\\n')[1]); }
  rep.push('JS错误数: '+window.__errs.length + (window.__errs.length? ' -> '+window.__errs.join(' ; ') : ''));
  q('#__report').textContent=rep.join('\\n');
}, 600);
</script>`;
html = html.replace('</body>', test + '\n</body>');

const testPath = path.join(__dirname, 'dist', '_selftest.html');
fs.writeFileSync(testPath, html, 'utf8');

const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const out = execFileSync(chrome, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--window-size=1600,950',
  '--virtual-time-budget=6000',
  '--dump-dom', 'file:///' + testPath.replace(/\\\\/g, '/')
], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

const m = out.match(/<pre id="__report"[^>]*>([\s\S]*?)<\/pre>/);
console.log(m ? m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') : '未取得报告');
