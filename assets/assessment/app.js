/* 悦泽量表在线测评 · 前端主逻辑
 * 题库来自 data/scales.js（由 tool/export_web_data.py 从 App 题库导出）
 * 评分来自 js/scoring.js（与 App 的 scoreScale / hasCriticalFlag 一致）
 * 所有历史记录仅保存在本机浏览器 localStorage，不上传任何服务器。 */
(function () {
  'use strict';

  var D = window.SCALE_DATA;
  var SC = window.Scoring;
  var appEl = document.getElementById('app');
  var heroEl = document.getElementById('hero-slot');

  if (!D || !SC) {
    appEl.innerHTML = '<div class="empty">题库数据加载失败，请检查 data/scales.js 与 js/scoring.js 是否存在。</div>';
    return;
  }

  var byId = {};
  D.scales.forEach(function (s) { byId[s.id] = s; });
  var professionalCats = D.categories.filter(function (c) {
    return c.id !== 'frequently_used' && c.id !== 'other_scales';
  });
  var hot = D.scales.filter(function (s) { return s.frequentRank > 0; })
                    .sort(function (a, b) { return a.frequentRank - b.frequentRank; });
  var other = D.scales.filter(function (s) { return !s.frequentRank; });

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (m) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[m];
    });
  }
  function readLS(k, def) {
    try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; }
    catch (e) { return def; }
  }
  function writeLS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function fmt(iso) {
    try { return new Date(iso).toLocaleString('zh-CN', {hour12: false}); }
    catch (e) { return iso || ''; }
  }

  var S = {
    view: 'home', id: null, answers: [], idx: 0,
    query: '', filter: {type: '', id: ''}, guideCat: '',
    history: readLS('yozer_online_history', []),
    recent: readLS('yozer_online_recent', [])
  };

  /* ---------------- 路由 ---------------- */
  function route() {
    var raw = location.hash.replace(/^#\/?/, '');
    var parts = raw.split('/');
    return {view: parts[0] || 'home', id: parts[1] ? decodeURIComponent(parts[1]) : null};
  }
  function go(view, id) {
    var h = '#/' + view + (id ? '/' + encodeURIComponent(id) : '');
    if (location.hash === h) { applyRoute(); render(); }
    else location.hash = h;
  }
  function applyRoute() {
    var r = route();
    S.view = r.view;
    S.id = r.id;
    if (r.view === 'quiz' && byId[r.id]) {
      var d = readLS('yozer_draft_' + r.id, null);
      if (d && Array.isArray(d.answers) && d.answers.length === byId[r.id].items.length) {
        S.answers = d.answers; S.idx = d.idx || 0;
      } else {
        S.answers = new Array(byId[r.id].items.length).fill(-1); S.idx = 0;
      }
    }
  }
  window.addEventListener('hashchange', function () { applyRoute(); render(); window.scrollTo(0, 0); });

  /* ---------------- 通用组件 ---------------- */
  function heroHTML() { return ''; }

  function searchInput() {
    return '<input id="q" type="search" autocomplete="off" placeholder="搜索量表名称、英文缩写或关键词，如 PHQ-9、失眠、抑郁…" value="' + esc(S.query) + '">' +
      '<span class="sicon">🔍</span>';
  }

  function scaleCard(s) {
    var hotBadge = s.frequentRank > 0;
    var proBadge = s.rater.indexOf('他评') >= 0;
    var badge = hotBadge ? '常用高频' : (proBadge ? '专业他评' : '自评量表');
    var badgeCls = hotBadge ? 'badge hot' : (proBadge ? 'badge pro' : 'badge');
    return '<article class="scale-card">' +
      '<div class="top"><div><h3>' + esc(s.name) + '</h3><div class="en">' + esc(s.enName) + '</div></div>' +
      '<span class="' + badgeCls + '">' + badge + '</span></div>' +
      '<p class="desc">' + esc(s.description) + '</p>' +
      '<div class="meta-row"><span>' + esc(s.ageLabel) + '</span><span>' + s.items.length + ' 题</span>' +
      '<span>' + esc(s.rater) + '</span></div>' +
      '<div class="foot"><span style="font-size:12px;color:var(--muted)">' + esc(s.categoryName) + '</span>' +
      '<button class="btn btn-primary btn-sm" data-act="open-scale" data-id="' + esc(s.id) + '">查看并测评</button></div>' +
      '</article>';
  }

  function searchScales(q) {
    var needle = String(q || '').trim().toLowerCase();
    if (!needle) return [];
    return D.scales.filter(function (s) {
      return (s.name + ' ' + s.enName + ' ' + s.description + ' ' +
              s.categoryName + ' ' + s.ageLabel + ' ' + s.id).toLowerCase().indexOf(needle) >= 0;
    });
  }

  function emptyBox(msg) { return '<div class="empty">' + esc(msg) + '</div>'; }

  function filteredScales() {
    if (S.filter.type === 'hot') return hot;
    if (S.filter.type === 'other') return other;
    if (S.filter.type === 'cat') return D.scales.filter(function (s) { return s.category === S.filter.id; });
    if (S.filter.type === 'stage') return D.scales.filter(function (s) { return s.stages.indexOf(S.filter.id) >= 0; });
    return D.scales;
  }

  function filterTitle() {
    if (S.filter.type === 'hot') return '常用高频量表';
    if (S.filter.type === 'other') return '其它量表';
    if (S.filter.type === 'cat') {
      var c = D.categories.find(function (x) { return x.id === S.filter.id; });
      return c ? c.name : '心理分类';
    }
    if (S.filter.type === 'stage') {
      var g = D.stages.find(function (x) { return x.id === S.filter.id; });
      return g ? g.name : '年龄阶段';
    }
    return '全部量表';
  }

  /* ---------------- 首页 ---------------- */
  function searchResultsHTML() {
    var res = searchScales(S.query);
    return '<div class="sec-head"><h2>搜索结果</h2><span>' + res.length + ' 个量表</span></div>' +
      (res.length ? '<div class="scale-grid">' + res.map(scaleCard).join('') + '</div>'
                  : emptyBox('未找到相关量表，试试其他关键词'));
  }

  function renderHome() {
    // 容器始终存在，输入时只更新结果区，避免搜索框失焦
    var html = '<div class="searchbox">' + searchInput() + '</div>' +
      '<div id="search-results">' + (S.query.trim() ? searchResultsHTML() : '') + '</div>';

    html += '<div id="home-sections"' + (S.query.trim() ? ' style="display:none"' : '') + '>';
    {
      html += '<section class="sec"><div class="sec-head"><h2>按使用频率</h2><span>先看看最常被使用的量表</span></div>' +
        '<div class="big-grid">' +
        '<button class="big-card" data-act="filter" data-type="hot" data-id="hot"><span class="ico">⭐</span>' +
        '<h3>常用高频量表</h3><p>优先推荐，按常见度排序</p><span class="count">' + hot.length + ' 个量表 →</span></button>' +
        '<button class="big-card" data-act="filter" data-type="other" data-id="other"><span class="ico">📚</span>' +
        '<h3>其它量表</h3><p>非高频量表，全部收录</p><span class="count">' + other.length + ' 个量表 →</span></button>' +
        '</div></section>';

      html += '<section class="sec"><div class="sec-head"><h2>按心理分类</h2><span>' + professionalCats.length + ' 个专业分类</span></div>' +
        '<div class="chips">' + professionalCats.map(function (c) {
          var n = D.scales.filter(function (s) { return s.category === c.id; }).length;
          return '<button class="chip' + (S.filter.type === 'cat' && S.filter.id === c.id ? ' on' : '') +
            '" data-act="filter" data-type="cat" data-id="' + esc(c.id) + '">' +
            esc(c.emoji) + ' ' + esc(c.name) + '<small>' + n + '</small></button>';
        }).join('') + '</div></section>';

      html += '<section class="sec"><div class="sec-head"><h2>按年龄阶段</h2><span>按被测者年龄筛选</span></div>' +
        '<div class="chips">' + D.stages.map(function (g) {
          var n = D.scales.filter(function (s) { return s.stages.indexOf(g.id) >= 0; }).length;
          return '<button class="chip' + (S.filter.type === 'stage' && S.filter.id === g.id ? ' on' : '') +
            '" data-act="filter" data-type="stage" data-id="' + esc(g.id) + '">' +
            esc(g.name) + '<small>' + n + '</small></button>';
        }).join('') + '</div></section>';

      html += '<section class="sec"><div class="sec-head"><h2>按状态找量表</h2>' +
        '<span>不知道测什么？描述你的困扰</span>' +
        '<button class="linkbtn" data-act="nav" data-view="guide" style="margin-left:auto">查看全部 ' + D.guide.length + ' 条 →</button></div>' +
        '<div class="big-grid">' + D.guide.slice(0, 4).map(function (g) {
          var s = byId[g.sid];
          return '<button class="big-card" data-act="open-scale" data-id="' + esc(g.sid) + '">' +
            '<span class="ico">🧭</span><h3>' + esc(g.state) + '</h3>' +
            '<p>' + esc(g.signs) + '</p><span class="count">推荐：' + esc(s ? s.name : '') + ' →</span></button>';
        }).join('') + '</div></section>';

      if (S.recent.length) {
        html += '<section class="sec"><div class="sec-head"><h2>最近使用</h2><span>按你最近的测评顺序</span></div>' +
          '<div class="scale-grid">' + S.recent.map(function (id) { return byId[id]; })
            .filter(Boolean).slice(0, 5).map(scaleCard).join('') + '</div></section>';
      }

      var list = filteredScales();
      html += '<section class="sec" id="scale-list"><div class="sec-head"><h2>' + esc(filterTitle()) + '</h2>' +
        '<span>' + list.length + ' 个量表</span>' +
        (S.filter.type ? '<button class="linkbtn" data-act="clear-filter" style="margin-left:auto">清除筛选</button>' : '') +
        '</div><div class="scale-grid">' + list.map(scaleCard).join('') + '</div></section>';
    }
    html += '</div>';
    appEl.innerHTML = html;
    if (!S.query.trim() && S.filter.type) {
      requestAnimationFrame(function () {
        var el = document.getElementById('scale-list');
        if (el) el.scrollIntoView({behavior: 'smooth', block: 'start'});
      });
    }
  }

  /* ---------------- 按状态找 ---------------- */
  function renderGuide() {
    var groups = {};
    D.guide.forEach(function (g) { (groups[g.cat] = groups[g.cat] || []).push(g); });
    var cats = Object.keys(groups);
    var html = '<div class="sec-head"><h2>按状态找量表</h2><span>' + D.guide.length + ' 条常见困扰 → 对应量表</span></div>' +
      '<div class="chips" style="margin-bottom:20px">' +
      '<button class="chip' + (!S.guideCat ? ' on' : '') + '" data-act="guide-cat" data-cat="">全部</button>' +
      cats.map(function (c) {
        return '<button class="chip' + (S.guideCat === c ? ' on' : '') +
          '" data-act="guide-cat" data-cat="' + esc(c) + '">' + esc(c) + '</button>';
      }).join('') + '</div>';

    cats.forEach(function (cat) {
      if (S.guideCat && S.guideCat !== cat) return;
      html += '<section class="sec"><div class="sec-head"><h2>' + esc(cat) + '</h2><span>' + groups[cat].length + ' 条</span></div>' +
        '<div class="big-grid">' + groups[cat].map(function (g) {
          var s = byId[g.sid];
          return '<div class="big-card" style="cursor:default">' +
            '<h3>' + esc(g.state) + '</h3>' +
            '<p><b>典型表现：</b>' + esc(g.signs) + '</p>' +
            '<p><b>适用对象：</b>' + esc(g.audience) + '</p>' +
            '<p>' + esc(g.why) + '</p>' +
            '<p style="color:var(--warn)">' + esc(g.tip) + '</p>' +
            '<button class="btn btn-primary btn-sm" data-act="open-scale" data-id="' + esc(g.sid) + '">' +
            '测评：' + esc(s ? s.name : g.sid) + '</button>' +
            '</div>';
        }).join('') + '</div></section>';
    });
    appEl.innerHTML = html;
  }

  /* ---------------- 量表详情 ---------------- */
  function renderDetail() {
    var s = byId[S.id];
    if (!s) { appEl.innerHTML = emptyBox('未找到该量表'); return; }
    var pro = s.rater.indexOf('他评') >= 0 || s.rater.indexOf('家长') >= 0;
    appEl.innerHTML = '<div class="detail">' +
      '<h1>' + esc(s.name) + '</h1><div class="en">' + esc(s.enName) + '</div>' +
      '<div class="meta-row">' +
      '<span class="badge">' + esc(s.categoryName) + '</span>' +
      (s.frequentRank ? '<span class="badge hot">常用高频</span>' : '') +
      '<span class="meta-row"><span>' + s.items.length + ' 题</span><span>' + esc(s.ageLabel) + '</span>' +
      '<span>' + esc(s.rater) + '</span></span></div>' +
      (pro ? '<div class="alert alert-warn"><b>请留意评定方式</b>' +
        '该量表标注为「' + esc(s.rater) + '」。标准施测通常需要受训人员或家长依据观察填写；' +
        '网页版仅用于科普了解，请勿据此对他人作出判断或诊断。</div>' : '') +
      '<div class="block"><h3>量表说明</h3><p>' + esc(s.description) + '</p></div>' +
      '<div class="block"><h3>作答须知</h3><p>' + esc(s.instructions) + '</p></div>' +
      '<div class="block"><h3>来源</h3><p>' + esc(s.source) + '</p></div>' +
      '<div class="alert alert-danger"><b>免责声明</b>本测评为科普筛查，不是临床诊断。' +
      '结果仅供自我觉察与就医参考；如有持续困扰或功能受损，请到正规医疗机构评估。</div>' +
      '<div class="detail-actions">' +
      '<button class="btn btn-primary btn-lg" data-act="start" data-id="' + esc(s.id) + '">开始测评（' + s.items.length + ' 题）</button>' +
      '<button class="btn btn-ghost" data-act="nav" data-view="home">返回首页</button>' +
      '</div></div>';
  }

  /* ---------------- 作答 ---------------- */
  function renderQuiz() {
    var s = byId[S.id];
    if (!s) { appEl.innerHTML = emptyBox('未找到该量表'); return; }
    if (S.idx < 0) S.idx = 0;
    if (S.idx >= s.items.length) S.idx = s.items.length - 1;
    var item = s.items[S.idx];
    var answered = S.answers.filter(function (a) { return a >= 0; }).length;
    var pct = Math.round(answered / s.items.length * 100);
    var chosen = S.answers[S.idx];
    var isLast = S.idx === s.items.length - 1;

    var html = '<div class="quiz">' +
      '<div class="quiz-head"><h2>' + esc(s.name) + '</h2>' +
      '<button class="btn btn-ghost btn-sm" data-act="quit-quiz">退出测评</button></div>' +
      '<div class="progress-wrap"><div class="progress" style="width:' + pct + '%"></div></div>' +
      '<div class="quiz-count">第 ' + (S.idx + 1) + ' / ' + s.items.length + ' 题 · 已作答 ' + answered + ' 题</div>' +
      '<div class="qcard">' +
      (item.dim ? '<span class="qdim">' + esc(item.dim) + '</span>' : '') +
      '<div class="qtext">' + esc(item.text) + '</div>' +
      '<div class="opts">' + item.options.map(function (o, i) {
        return '<button class="opt' + (chosen === i ? ' on' : '') + '" data-act="opt" data-i="' + i + '">' +
          '<span class="dot">' + (chosen === i ? '✓' : '') + '</span><span>' + esc(o.label) + '</span></button>';
      }).join('') + '</div></div>' +
      '<div class="quiz-foot"><span class="quiz-tip">选择后自动进入下一题，可随时返回修改</span>' +
      '<div style="display:flex;gap:8px">' +
      (S.idx > 0 ? '<button class="btn btn-ghost" data-act="prev">上一题</button>' : '') +
      (isLast ? '<button class="btn btn-primary" data-act="submit">提交并查看结果</button>'
              : '<button class="btn btn-primary" data-act="next">下一题</button>') +
      '</div></div></div>';
    appEl.innerHTML = html;
  }

  /* ---------------- 结果 ---------------- */
  function getRecord(id) {
    return S.history.find(function (r) { return r.id === id; }) || null;
  }

  function renderResult() {
    var rec = getRecord(S.id);
    if (!rec || !byId[rec.scaleId]) { appEl.innerHTML = emptyBox('未找到该测评记录'); return; }
    var s = byId[rec.scaleId];
    var r = SC.scoreScale(s, rec.answers);
    var critical = !!rec.critical;

    var html = '<div class="result">' +
      '<div class="score-hero"><div><div class="lbl">测评总分</div>' +
      '<div class="big">' + r.total + '<span style="font-size:18px;opacity:.8"> / ' + (s.maxTotal || '—') + '</span></div>' +
      '<div class="level">' + esc(r.level || '—') + '</div></div>' +
      '<div class="side"><b>' + esc(s.name) + '</b>测评时间：' + esc(fmt(rec.at)) +
      '<br>本结果依据 ' + s.items.length + ' 道题的作答实时计算，与 App 评分规则一致。</div></div>';

    if (critical) {
      html += '<div class="alert alert-danger"><b>安全提醒</b>' +
        '你在关键条目上的作答提示可能存在自伤 / 自杀或其他高危信号。' +
        '请尽快联系家人、朋友陪伴，并及时就医或联系当地心理援助热线。' +
        '本提示不是诊断，但值得认真对待。</div>';
    }

    html += '<div class="result-card"><h3>结果解释</h3><p>' + esc(r.advice || '暂无解释。') + '</p></div>';

    if (r.subScores && r.subScores.length) {
      html += '<div class="result-card"><h3>各维度得分</h3><div class="sub-grid">' +
        r.subScores.map(function (sub) {
          return '<div class="sub-item"><b>' + esc(sub.name) + '</b><span class="v">' + sub.score + '</span>' +
            (sub.level ? '<p><b>' + esc(sub.level) + '</b></p>' : '') +
            (sub.advice ? '<p>' + esc(sub.advice) + '</p>' : '') + '</div>';
        }).join('') + '</div></div>';
    }

    html += '<div class="result-card"><h3>逐题作答明细</h3><div class="table-scroll"><table>' +
      '<thead><tr><th>#</th><th>题目</th><th>所选选项</th></tr></thead><tbody>' +
      s.items.slice(0, rec.answers.length).map(function (it, i) {
        var a = rec.answers[i];
        var label = (a >= 0 && it.options[a]) ? it.options[a].label : '未作答';
        return '<tr><td class="num">' + (i + 1) + '</td><td>' + esc(it.text) + '</td>' +
          '<td class="ans">' + esc(label) + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';

    html += '<div class="assessment-app-cta"><h3>想要更私密、可长期保存的测评？</h3>' +
      '<p>网页版记录只存在当前浏览器，清除数据即会消失；悦泽量表 App 可把结果保存在手机本地，支持离线测评、历史对比与 PDF 报告。</p>' +
      '<a class="btn btn-primary" href="psychometric.html">了解悦泽量表 App</a></div>';
    html += '<div class="result-actions">' +
      '<button class="btn btn-primary" data-act="again" data-id="' + esc(s.id) + '">重新测评</button>' +
      '<button class="btn btn-ghost" data-act="copy" data-id="' + esc(rec.id) + '">复制结果</button>' +
      '<button class="btn btn-ghost" data-act="print">打印 / 存为 PDF</button>' +
      '<button class="btn btn-ghost" data-act="nav" data-view="home">返回首页</button>' +
      '<button class="linkbtn" data-act="del-rec" data-id="' + esc(rec.id) + '" style="margin-left:auto;color:var(--danger)">删除此记录</button>' +
      '</div>' +
      '<p class="disclaimer">免责声明：本结果由量表自评 / 他评条目计算得出，仅作心理健康科普与自我觉察参考，' +
      '不构成临床诊断、治疗建议或药物指导。简版 / 科普版的分数不能与标准版常模直接比较。' +
      '本记录仅保存在你的浏览器中，不会上传。</p></div>';
    appEl.innerHTML = html;
  }

  function renderHistory() {
    if (!S.history.length) {
      appEl.innerHTML = '<div class="sec-head"><h2>测评记录</h2></div>' +
        emptyBox('还没有测评记录。完成一次测评后，结果会自动保存在本机浏览器中。');
      return;
    }
    appEl.innerHTML = '<div class="sec-head"><h2>测评记录</h2><span>共 ' + S.history.length + ' 条 · 仅保存在本机</span></div>' +
      '<div class="hist-list">' + S.history.map(function (rec) {
        var s = byId[rec.scaleId];
        return '<div class="hist-item"><div class="info"><b>' + esc(s ? s.name : rec.scaleName) + '</b>' +
          '<span>' + esc(fmt(rec.at)) + ' · 总分 ' + rec.total + '</span></div>' +
          '<span class="lv">' + esc(rec.level) + '</span>' +
          '<button class="btn btn-primary btn-sm" data-act="result" data-id="' + esc(rec.id) + '">查看结果</button></div>';
      }).join('') + '</div>';
  }

  function renderAbout() {
    appEl.innerHTML = '<div class="prose">' +
      '<h3>关于本网页</h3>' +
      '<p>悦泽量表在线测评网页与「悦泽量表」Android App 使用同一份题库：' + D.meta.scaleCount + ' 个量表、' +
      D.meta.itemCount + ' 道题、' + D.meta.optionCount + ' 个选项，题库版本 v' + D.meta.dbVersion + '。' +
      '题目、选项、计分、解释区间与危机预警均直接来自 App 内置数据库，网页端的评分逻辑与 App 逐行对应。</p>' +
      '<h3>隐私与数据</h3>' +
      '<p>所有作答与结果仅保存在你当前浏览器的本地存储中，不上传服务器、不联网同步。' +
      '清除浏览器数据后记录会消失。本网页不需要登录。</p>' +
      '<h3>使用提醒</h3><ul>' +
      '<li>量表为科普筛查工具，不是临床诊断；结果仅供自我觉察与就医参考。</li>' +
      '<li>标注「简版 / 节选 / 科普版」的量表，分数不能与标准版常模直接比较。</li>' +
      '<li>CARS、MMSE 等他评工具需由受训人员按标准流程施测，网页版仅用于了解评估维度。</li>' +
      '<li>出现自伤、自杀等高危信号时，请立即联系家人并就医，不要只靠自测结果。</li>' +
      '</ul><h3>联系方式</h3><p>微信：YozerHealth<br>邮箱：YozerHealth@163.com<br>网站：www.yozer.cn</p>' +
      '<h3>版本</h3><p>悦泽量表 ' + D.meta.appVersion + ' · 题库 v' + D.meta.dbVersion + '</p>' +
      '</div>';
  }

  /* ---------------- 渲染入口 ---------------- */
  function updateNav() {
    var view = S.view;
    if (view === 'detail' || view === 'quiz' || view === 'result') view = 'home';
    Array.prototype.forEach.call(document.querySelectorAll('#nav button'), function (b) {
      b.classList.toggle('active', b.dataset.view === view);
    });
  }
  function render() {
    heroEl.innerHTML = S.view === 'home' ? heroHTML() : '';
    if (S.view === 'home') renderHome();
    else if (S.view === 'guide') renderGuide();
    else if (S.view === 'detail') renderDetail();
    else if (S.view === 'quiz') renderQuiz();
    else if (S.view === 'result') renderResult();
    else if (S.view === 'history') renderHistory();
    else if (S.view === 'about') renderAbout();
    else renderHome();
    updateNav();
  }

  /* ---------------- 交互 ---------------- */
  function markRecent(id) {
    S.recent = [id].concat(S.recent.filter(function (x) { return x !== id; })).slice(0, 5);
    writeLS('yozer_online_recent', S.recent);
  }
  function saveDraft() { writeLS('yozer_draft_' + S.id, {answers: S.answers, idx: S.idx}); }
  function clearDraft() { try { localStorage.removeItem('yozer_draft_' + S.id); } catch (e) {} }

  function submit() {
    var s = byId[S.id];
    if (!s) return;
    var missing = -1;
    for (var i = 0; i < s.items.length; i++) { if (S.answers[i] < 0) { missing = i; break; } }
    if (missing >= 0) {
      S.idx = missing; render();
      alert('还有题目未作答，已跳转到第 ' + (missing + 1) + ' 题。');
      return;
    }
    var r = SC.scoreScale(s, S.answers);
    var critical = SC.hasCriticalFlag(s, S.answers);
    var rec = {
      id: 'r' + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36),
      scaleId: s.id, scaleName: s.name, answers: S.answers.slice(),
      total: r.total, level: r.level, critical: critical, at: new Date().toISOString()
    };
    S.history.unshift(rec);
    S.history = S.history.slice(0, 30);
    writeLS('yozer_online_history', S.history);
    markRecent(s.id);
    clearDraft();
    go('result', rec.id);
  }

  function copyResult(id) {
    var rec = getRecord(id);
    if (!rec) return;
    var s = byId[rec.scaleId];
    var r = SC.scoreScale(s, rec.answers);
    var lines = ['【悦泽量表测评结果】', '量表：' + s.name, '时间：' + fmt(rec.at),
      '总分：' + r.total + (s.maxTotal ? ' / ' + s.maxTotal : ''), '等级：' + r.level, '',
      r.advice || ''];
    if (r.subScores && r.subScores.length) {
      lines.push('', '各维度得分：');
      r.subScores.forEach(function (x) { lines.push('· ' + x.name + '：' + x.score + (x.level ? '（' + x.level + '）' : '')); });
    }
    lines.push('', '仅供科普参考，不构成临床诊断。');
    var text = lines.join('\n');
    var done = function () { alert('结果已复制到剪贴板。'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
    } else fallbackCopy(text, done);
  }
  function fallbackCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { alert('复制失败，请手动选择结果文本。'); }
    document.body.removeChild(ta);
  }

  document.addEventListener('input', function (e) {
    if (!e.target || e.target.id !== 'q') return;
    S.query = e.target.value;
    var box = document.getElementById('search-results');
    var sections = document.getElementById('home-sections');
    if (box) box.innerHTML = searchResultsHTML();
    if (sections) sections.style.display = S.query.trim() ? 'none' : '';
  });

  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) return;
    var act = el.dataset.act, id = el.dataset.id;

    if (act === 'nav') { S.query = ''; go(el.dataset.view); return; }
    if (act === 'open-scale' || act === 'start') {
      if (byId[id]) { markRecent(id); go(act === 'start' ? 'quiz' : 'detail', id); }
      return;
    }
    if (act === 'filter') { S.filter = {type: el.dataset.type, id: id}; go('home'); return; }
    if (act === 'clear-filter') { S.filter = {type: '', id: ''}; renderHome(); return; }
    if (act === 'guide-cat') { S.guideCat = el.dataset.cat || ''; renderGuide(); return; }
    if (act === 'quit-quiz') { clearDraft(); go('detail', S.id); return; }
    if (act === 'result') { go('result', id); return; }

    if (S.view === 'quiz') {
      var s = byId[S.id];
      if (!s) return;
      if (act === 'opt') {
        S.answers[S.idx] = parseInt(el.dataset.i, 10);
        saveDraft(); render();
        if (S.idx < s.items.length - 1) {
          var at = S.idx;
          setTimeout(function () {
            if (S.view === 'quiz' && S.id === s.id && at === S.idx) { S.idx++; saveDraft(); render(); }
          }, 240);
        }
        return;
      }
      if (act === 'prev' && S.idx > 0) { S.idx--; saveDraft(); render(); return; }
      if (act === 'next' && S.idx < s.items.length - 1) { S.idx++; saveDraft(); render(); return; }
      if (act === 'submit') { submit(); return; }
    }

    if (act === 'again') { go('quiz', id); return; }
    if (act === 'copy') { copyResult(id); return; }
    if (act === 'print') { window.print(); return; }
    if (act === 'del-rec') {
      if (!confirm('确定删除这条测评记录吗？')) return;
      S.history = S.history.filter(function (r) { return r.id !== id; });
      writeLS('yozer_online_history', S.history);
      go('history'); return;
    }
  });

  /* ---------------- 启动 ---------------- */
  applyRoute();
  render();
})();
