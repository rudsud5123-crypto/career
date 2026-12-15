/* ============================================================================
   진로계획 — 화면 렌더링과 상호작용
   ========================================================================== */
(function () {
  'use strict';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function S() { return Store.state; }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid(p) { return (p || 'x') + Math.random().toString(36).slice(2, 8); }

  var TABS = {
    orgs: { title: '목표 기관', sub: '기관을 누르면 기본 정보와 전형 준비가 펼쳐집니다' },
    specs: { title: '스펙관리', sub: '기관이 바뀌어도 공통으로 쓰는 자격·경력·필기 진도' },
    goals: { title: '장기 목표', sub: '진로·부업·일본어·복직까지 한눈에' },
    library: { title: '자료실 · 31주', sub: '2027년 1~8월, 출산 전 80~90% 완성 로드맵' }
  };

  var current = 'orgs';
  var openOrg = 'korad';
  var memoTimer = null;

  /* ---------- 날짜 ---------- */
  function ymd(d) {
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function parseDay(s) {
    var p = String(s).split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }
  function today0() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function addDays(s, n) { var d = parseDay(s); d.setDate(d.getDate() + n); return ymd(d); }
  function dday(s) { return Math.round((parseDay(s) - today0()) / 86400000); }
  function ddayLabel(n) { return n === 0 ? 'D-DAY' : (n > 0 ? 'D-' + n : 'D+' + (-n)); }
  function md(s) { var d = parseDay(s); return (d.getMonth() + 1) + '/' + d.getDate(); }
  function dots(s) { return s ? String(s).replace(/-/g, '.') : '—'; }

  /* ---------- 계산 ---------- */
  function orgItems(o) {
    return (o.stages || []).reduce(function (a, s) { return a.concat(s.items || []); }, []);
  }
  function orgPct(o) {
    var it = orgItems(o);
    if (!it.length) return 0;
    return Math.round(it.filter(function (i) { return i.done; }).length / it.length * 100);
  }
  function weekDone() {
    var d = S().curriculum.done || {};
    return Object.keys(d).filter(function (k) { return d[k] && d[k].done; }).length;
  }
  function booksPct() {
    var b = S().specs.books || [];
    if (!b.length) return 0;
    return Math.round(b.reduce(function (a, x) { return a + (+x.progress || 0); }, 0) / b.length);
  }
  function overallPct() {
    return Math.round((orgPct(S().orgs[0]) + booksPct() + Math.round(weekDone() / 31 * 100)) / 3);
  }
  function nextCert() {
    var list = (S().specs.certs || []).filter(function (c) { return c.exam; })
      .map(function (c) { return { c: c, n: dday(c.exam) }; })
      .filter(function (x) { return x.n >= 0; })
      .sort(function (a, b) { return a.n - b.n; });
    return list[0] || null;
  }

  /* ---------- 공통 조각 ---------- */
  function bar(pct, cls) {
    return '<span class="bar ' + (cls || '') + '"><i style="width:' + Math.max(0, Math.min(100, pct)) + '%"></i></span>';
  }
  function badgeKind(s) {
    s = String(s || '');
    if (/완료|취득/.test(s)) return 'green';
    if (/예정|옵션|탐색/.test(s)) return 'amber';
    if (/진행|준비|운영|유지/.test(s)) return 'teal';
    return 'gray';
  }
  function badge(s) {
    return '<span class="badge ' + badgeKind(s) + '">' + esc(s) + '</span>';
  }
  function icon(id, cls) { return '<svg class="ic ' + (cls || '') + '"><use href="#' + id + '"/></svg>'; }

  /* ---------- 상단/사이드 ---------- */
  function renderSide() {
    var pct = overallPct();
    $('#side-pct').textContent = pct;
    $('#side-bar').style.width = pct + '%';
    $('#side-detail').textContent = '31주 ' + weekDone() + '/31 완료';
    var real = S().orgs.filter(function (o) { return !o.placeholder; }).length;
    var badge = $('#badge-orgs');
    badge.hidden = real < 1;
    badge.textContent = real;
  }

  function renderTop() {
    var t = TABS[current];
    $('#tb-title').textContent = t.title;
    $('#tb-sub').textContent = t.sub;
    var nc = nextCert();
    var pill = $('#tb-dday');
    if (nc) {
      pill.innerHTML = '<span>' + esc(nc.c.name) + '</span><b>' + ddayLabel(nc.n) + '</b>';
    } else {
      pill.innerHTML = '<span>예정된 시험 없음</span>';
    }
    $$('[data-tab]').forEach(function (b) {
      var on = b.getAttribute('data-tab') === current;
      b.classList.toggle('on', on);
      if (b.classList.contains('side-item')) b.classList.toggle('on', on);
    });
  }

  function renderSync() {
    var led = $('#sync-led'), txt = $('#sync-text'), chip = $('#sync-chip');
    if (!Store.signedIn) {
      led.className = 'led';
      txt.textContent = '게스트 · 이 기기에 저장';
      chip.title = '눌러서 로그인하고 폰·PC 동기화';
      return;
    }
    if (Store.syncing) {
      led.className = 'led busy';
      txt.textContent = '동기화 중…';
    } else if (Store.lastError) {
      led.className = 'led err';
      txt.textContent = '동기화 오류 · 다시 시도';
    } else {
      led.className = 'led on';
      txt.textContent = '동기화됨 · ' + Store.email.split('@')[0];
    }
    chip.title = Store.email;
  }

  /* ---------- 기관 화면 ---------- */
  function kpis() {
    var nc = nextCert();
    return '<div class="kpis">'
      + '<div class="kpi hero"><div class="k">' + icon('i-clock') + '다음 시험</div>'
      + '<div class="v">' + (nc ? ddayLabel(nc.n) : '—') + '</div>'
      + '<div class="s">' + (nc ? esc(nc.c.name) + ' · ' + dots(nc.c.exam) : '일정을 입력해 주세요') + '</div></div>'
      + '<div class="kpi"><div class="k">' + icon('i-book') + '31주 커리큘럼</div>'
      + '<div class="v">' + weekDone() + '<small>/ 31주</small></div>'
      + '<div class="s">출산 전 80~90% 완성 목표</div></div>'
      + '<div class="kpi"><div class="k">' + icon('i-chart') + '필기 교재 진도</div>'
      + '<div class="v">' + booksPct() + '<small>%</small></div>'
      + '<div class="s">교재 5권 평균</div></div>'
      + '<div class="kpi"><div class="k">' + icon('i-star') + '서류 가점</div>'
      + '<div class="v">' + S().specs.score.earned + '<small>/ ' + S().specs.score.total + '점</small></div>'
      + '<div class="s">컴활 1급 + 한국사 1급</div></div>'
      + '</div>';
  }

  function orgCard(o, i) {
    var real = !o.placeholder;
    var items = orgItems(o);
    var done = items.filter(function (x) { return x.done; }).length;
    var pct = orgPct(o);
    var open = openOrg === o.id;
    return '<article class="card org' + (open ? ' open' : '') + (i === 0 ? ' top1' : '') + '" data-id="' + o.id + '">'
      + '<button class="org-head" data-action="toggle-org" data-id="' + o.id + '" aria-expanded="' + open + '">'
      + '<span class="rank r' + (i + 1) + '">' + (i + 1) + '</span>'
      + '<span class="org-main">'
      + '<span class="org-name">' + esc(o.name) + (o.sub ? ' <span class="muted">' + esc(o.sub) + '</span>' : '') + '</span>'
      + '<span class="org-role">' + esc(o.role || '기관명·직무를 입력해 주세요') + '</span>'
      + '</span>'
      + '<span class="org-right">'
      + (real
        ? '<span class="org-prog"><span class="t"><span>준비도</span><b>' + pct + '%</b></span>' + bar(pct, 'thin') + '</span>'
        : '<span class="chip line">추가 가능</span>')
      + badge(real ? (pct >= 100 ? '완료' : '진행 중') : '예정')
      + '<svg class="ic chev"><use href="#i-down"/></svg>'
      + '</span></button>'
      + '<div class="org-body"><div class="org-body-in">' + orgBody(o, i) + '</div></div>'
      + '</article>';
  }

  function stageBlock(o, st, si) {
    var items = st.items || [];
    var done = items.filter(function (i) { return i.done; }).length;
    return '<div class="stage">'
      + '<div class="stage-head"><div class="stage-title"><span class="stage-num">' + (si + 1) + '</span>' + esc(st.label) + '</div>'
      + '<span class="stage-count">' + done + '/' + items.length + '</span></div>'
      + items.map(function (it) {
        return '<div class="ci">'
          + '<button class="check' + (it.done ? ' done' : '') + '" data-action="toggle-item" data-org="' + o.id + '" data-stage="' + st.id + '" data-item="' + it.id + '">'
          + '<span class="cbox">' + icon('i-check') + '</span><span class="ctext">' + esc(it.text) + '</span></button>'
          + '<button class="iconbtn del" data-action="del-item" data-org="' + o.id + '" data-stage="' + st.id + '" data-item="' + it.id + '" aria-label="항목 삭제">' + icon('i-x') + '</button>'
          + '</div>';
      }).join('')
      + '<div class="additem"><input data-additem="' + st.id + '" data-org="' + o.id + '" placeholder="할 일 추가 후 Enter" aria-label="항목 추가">'
      + '<button class="btn sm" data-action="add-item" data-org="' + o.id + '" data-stage="' + st.id + '">추가</button></div>'
      + '</div>';
  }

  function orgBody(o, i) {
    if (o.placeholder) {
      return '<div class="empty-org">' + (i + 1) + '순위 후보를 아직 정하지 않았습니다.<br>기관명·직무·장단점을 넣어 두면 코라드와 비교하며 준비할 수 있어요.</div>'
        + '<div class="org-foot"><span class="nextline">' + icon('i-target') + '준비 과목이 겹치는 기관 위주로 후보를 추천합니다</span>'
        + '<span style="display:flex;gap:6px"><button class="btn" data-action="edit-org" data-id="' + o.id + '">' + icon('i-edit') + '정보 입력</button>'
        + (i > 0 ? '<button class="btn danger" data-action="delete-org" data-id="' + o.id + '">' + icon('i-trash') + '비우기</button>' : '') + '</span></div>';
    }
    var facts = (o.facts || []).map(function (f) {
      return '<div class="fact"><div class="k">' + esc(f.k) + '</div><div class="v">' + esc(f.v) + '</div></div>';
    }).join('');
    var certs = (o.certs || []).map(function (c) { return '<span class="chip blue">' + esc(c) + '</span>'; }).join('');
    var stages = (o.stages || []).map(function (st, si) { return stageBlock(o, st, si); }).join('');
    return '<div class="facts">' + (facts || '<div class="fact"><div class="k">기본 정보</div><div class="v">정보를 입력해 주세요</div></div>') + '</div>'
      + '<div class="detail-grid">'
      + '<div class="subcard"><div class="subhead"><h4>전형 단계 체크리스트</h4><span class="chip green">' + (o.stages || []).length + '단계</span></div>' + stages + '</div>'
      + '<div style="display:flex;flex-direction:column;gap:14px">'
      + '<div class="subcard"><div class="subhead"><h4>권장 자격증</h4><span class="chip">직무기술서</span></div>'
      + '<div class="certs">' + (certs || '<span class="chip line">자격증을 입력해 주세요</span>') + '</div>'
      + '<div class="nextline" style="margin-top:11px">' + icon('i-flag') + '<span>다음 액션 <b>' + esc(o.next || '미정') + '</b></span></div>'
      + '</div>'
      + '<div class="subcard"><div class="subhead"><h4>개인 메모</h4><span class="chip line">자동 저장</span></div>'
      + '<textarea class="memo" data-memo="' + o.id + '" placeholder="이 기관에 대해 기억할 점, 장단점, 면접 소재…">' + esc(o.memo || '') + '</textarea></div>'
      + '</div></div>'
      + '<div class="org-foot"><span class="nextline">' + icon('i-target') + esc(o.note || '') + '</span>'
      + '<span style="display:flex;gap:6px">'
      + (i > 1 ? '<button class="btn sm" data-action="move-org" data-id="' + o.id + '" data-dir="-1">' + icon('i-up') + '순위 올리기</button>' : '')
      + (i > 0 && i < S().orgs.length - 1 ? '<button class="btn sm" data-action="move-org" data-id="' + o.id + '" data-dir="1">' + icon('i-down') + '순위 내리기</button>' : '')
      + '<button class="btn sm" data-action="edit-org" data-id="' + o.id + '">' + icon('i-edit') + '기관 정보 수정</button>'
      + (i > 0 ? '<button class="btn sm danger" data-action="delete-org" data-id="' + o.id + '">' + icon('i-trash') + '비우기</button>' : '')
      + '</span></div>';
  }

  function screenOrgs() {
    var orgs = S().orgs;
    return kpis()
      + '<div class="section">'
      + '<div class="sec-head"><div><div class="sec-title">목표 기관 순위</div><div class="sec-desc">1순위에 집중하되, 2·3순위 후보도 함께 관리하세요</div></div>'
      + '<div class="sec-actions"><button class="btn" data-action="add-org">' + icon('i-plus') + '슬롯 추가</button></div></div>'
      + '<div class="org-list">' + orgs.map(function (o, i) { return orgCard(o, i); }).join('') + '</div>'
      + '</div>';
  }

  /* ---------- 스펙 화면 ---------- */
  function screenSpecs() {
    var sp = S().specs;
    var scorePct = Math.round(sp.score.earned / Math.max(1, sp.score.total) * 100);
    var owned = (sp.owned || []).map(function (s) {
      return '<div class="owned"><div class="l"><div class="lab">' + esc(s.label) + '</div>'
        + (s.note ? '<div class="note">' + esc(s.note) + '</div>' : '') + '</div>'
        + '<span class="val">' + esc(s.value) + '</span>'
        + '<span class="acts"><button class="iconbtn" data-action="edit-spec" data-id="' + s.id + '" aria-label="수정">' + icon('i-edit') + '</button>'
        + '<button class="iconbtn" data-action="del-spec" data-id="' + s.id + '" aria-label="삭제">' + icon('i-trash') + '</button></span></div>';
    }).join('');

    var certs = (sp.certs || []).map(function (c) {
      var n = c.exam ? dday(c.exam) : null;
      return '<div class="card cert-card">'
        + '<button class="iconbtn cert-del" data-action="del-cert" data-id="' + c.id + '" aria-label="삭제">' + icon('i-trash') + '</button>'
        + '<div class="cert-top"><div><div class="cert-name">' + esc(c.name) + '</div>'
        + '<div class="cert-round">' + esc(c.round || '') + ' · ' + (c.role === 'main' ? '메인 확정' : '선택 옵션') + '</div></div>'
        + '<div class="cert-dday"><div class="d num">' + (n === null ? '—' : ddayLabel(n)) + '</div><div class="u">시험일 ' + dots(c.exam) + '</div></div></div>'
        + '<div class="cert-meta"><div>접수<b>' + (c.applyFrom ? md(c.applyFrom) + ' ~ ' + md(c.applyTo) : '미정') + '</b></div>'
        + '<div>진행 상태<b>' + esc(c.status) + '</b></div></div>'
        + '<div class="cert-foot"><div>' + badge(c.status) + '</div><div style="display:flex;gap:6px"><button class="btn sm" data-action="cycle-cert" data-id="' + c.id + '">' + icon('i-refresh') + '상태 변경</button>'
        + '<button class="btn sm" data-action="edit-cert" data-id="' + c.id + '">' + icon('i-edit') + '수정</button></div></div>'
        + '</div>';
    }).join('');

    var books = (sp.books || []).map(function (b) {
      return '<div class="book"><div class="b-main"><div class="b-title">' + esc(b.title)
        + (b.edition ? '<span>' + esc(b.edition) + '</span>' : '') + '<span class="chip">' + esc(b.subject) + '</span></div>'
        + bar(b.progress) + '</div>'
        + '<span class="b-pct num" data-book-pct="' + b.id + '">' + (b.progress || 0) + '%</span>'
        + '<input type="range" min="0" max="100" step="5" value="' + (b.progress || 0) + '" data-book="' + b.id + '" aria-label="' + esc(b.title) + ' 진도">'
        + '</div>';
    }).join('');

    return '<div class="spec-top">'
      + '<div class="card scorecard">'
      + '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px">'
      + '<div><div class="sec-title">서류 전형 점수</div><div class="sec-desc">' + esc(sp.score.note) + '</div></div>'
      + '<span class="chip green">만점 확보</span></div>'
      + '<div class="score-big">' + sp.score.earned + '<span class="of">/ ' + sp.score.total + '점</span></div>'
      + '<div>' + bar(scorePct, 'green') + '</div>'
      + '<div class="score-note">자격증은 더 따도 점수가 늘지 않습니다. 남은 힘은 필기와 면접에 쓰면 됩니다.</div>'
      + '</div>'
      + '<div class="card"><div class="subhead" style="padding:14px 14px 4px;margin:0"><h4>보유 스펙</h4>'
      + '<button class="btn sm" data-action="add-spec">' + icon('i-plus') + '추가</button></div>'
      + '<div class="owned-list">' + owned + '</div></div>'
      + '</div>'

      + '<div class="section">'
      + '<div class="sec-head"><div><div class="sec-title">목표 자격증</div><div class="sec-desc">투자자산운용사를 메인으로, 재경관리사는 선택 옵션</div></div>'
      + '<div class="sec-actions"><button class="btn" data-action="add-cert">' + icon('i-plus') + '자격증 추가</button></div></div>'
      + '<div class="cert-grid">' + certs + '</div>'
      + '</div>'

      + '<div class="section">'
      + '<div class="sec-head"><div><div class="sec-title">공통 필기 학습 진도</div><div class="sec-desc">회계원리 → 회계학 → 재무관리 → 투자론 → NCS 순서</div></div>'
      + '<span class="chip blue">평균 <b class="num">' + booksPct() + '%</b></span></div>'
      + '<div class="card">' + books + '</div>'
      + '</div>';
  }

  /* ---------- 장기 목표 ---------- */
  function screenGoals() {
    var goals = (S().goals || []).map(function (g) {
      return '<div class="card goal">'
        + '<div class="goal-top"><div><div class="goal-title">' + esc(g.title) + '</div>'
        + '<div class="goal-status">' + esc(g.cat) + badge(g.status) + '</div></div>'
        + '<div class="goal-pct num">' + (g.progress || 0) + '%</div></div>'
        + bar(g.progress)
        + '<div class="goal-next"><b>다음 액션</b><br>' + esc(g.next || '—') + '</div>'
        + '<div class="goal-foot"><div>' + (g.link ? '<a class="btn sm" href="' + esc(g.link) + '" target="_blank" rel="noopener">' + icon('i-external') + '열기</a>' : '<span class="chip line">' + esc(g.status) + '</span>') + '</div>'
        + '<div class="goal-acts"><button class="iconbtn" data-action="edit-goal" data-id="' + g.id + '" aria-label="수정">' + icon('i-edit') + '</button>'
        + '<button class="iconbtn" data-action="del-goal" data-id="' + g.id + '" aria-label="삭제">' + icon('i-trash') + '</button></div></div>'
        + '</div>';
    }).join('');

    var timeline = [
      ['2027.01', '<b>코라드 연간 채용계획</b> 확인 (1/25 예정)'],
      ['2027.06', '<b>투자자산운용사</b> 응시 (6/20)'],
      ['2027.08', '<b>31주 커리큘럼</b> 80~90% 완성'],
      ['2027 하반기', '<b>코라드 경험 응시</b> (서류 → 필기 → 면접)'],
      ['2027.09', '둘째 출산 후 <b>오답 회전·복습</b> 구간'],
      ['2028', '<b>코라드 정기채용 합격</b> 목표'],
      ['2029', '<b>코레일 복직</b> 보험 유지']
    ].map(function (r) {
      return '<div class="tl-row"><div class="tl-when">' + r[0] + '</div><div class="tl-what">' + r[1] + '</div></div>';
    }).join('');

    return '<div class="section">'
      + '<div class="sec-head"><div><div class="sec-title">목표 보드</div><div class="sec-desc">진행률과 다음 액션만 짧게 — 나머지는 각 탭에서</div></div>'
      + '<div class="sec-actions"><button class="btn" data-action="add-goal">' + icon('i-plus') + '목표 추가</button></div></div>'
      + '<div class="goal-grid">' + goals + '</div></div>'
      + '<div class="section">'
      + '<div class="sec-head"><div><div class="sec-title">타임라인</div><div class="sec-desc">2027년 1월 → 2029년</div></div></div>'
      + '<div class="card timeline">' + timeline + '</div></div>';
  }

  /* ---------- 자료실 ---------- */
  function reviewInfo() {
    var done = S().curriculum.done || {};
    var due = [];
    var weeks = window.CAREER_META.weeks;
    weeks.forEach(function (w) {
      var r = done[w.no];
      if (!r || !r.done || !r.doneAt) return;
      var r1 = addDays(r.doneAt, 7), rm = addDays(r.doneAt, 30);
      if (!r.r1 && dday(r1) <= 0) due.push(w.no + '주차 1주 복습');
      if (!r.rM && dday(rm) <= 0) due.push(w.no + '주차 1달 복습');
    });
    return due;
  }

  function weekRow(w) {
    var rec = (S().curriculum.done || {})[w.no] || {};
    var chips = '';
    if (rec.done && rec.doneAt) {
      var r1 = addDays(rec.doneAt, 7), rm = addDays(rec.doneAt, 30);
      function chip(kind, dueDate, label, doneFlag) {
        var isDue = !doneFlag && dday(dueDate) <= 0;
        return '<button class="rv ' + (doneFlag ? 'ok' : (isDue ? 'due' : '')) + '" data-action="toggle-review" data-no="' + w.no + '" data-kind="' + kind + '" title="눌러서 복습 완료 표시">'
          + label + ' ' + md(dueDate) + (doneFlag ? ' ✓' : '') + '</button>';
      }
      chips = chip('r1', r1, '1주 복습', rec.r1) + chip('rM', rm, '1달 복습', rec.rM);
    }
    return '<div class="week' + (rec.done ? ' done' : '') + '">'
      + '<div class="wno">' + w.no + '주</div>'
      + '<div class="wmain"><div class="wfocus">' + esc(w.focus) + '</div>'
      + '<div class="wdate">' + dots(w.start) + ' ~ ' + dots(w.end) + '</div></div>'
      + '<div class="wreview"><button class="check' + (rec.done ? ' done' : '') + '" data-action="toggle-week" data-no="' + w.no + '" aria-label="' + w.no + '주차 완료">'
      + '<span class="cbox">' + icon('i-check') + '</span><span class="ctext">완료</span></button>' + chips + '</div>'
      + '</div>';
  }

  function screenLibrary() {
    var weeks = window.CAREER_META.weeks;
    var months = window.CAREER_META.months;
    var done = S().curriculum.done || {};
    var due = reviewInfo();

    var monthCards = months.map(function (m) {
      var ws = weeks.filter(function (w) { return w.month === m.m; });
      var d = ws.filter(function (w) { return done[w.no] && done[w.no].done; }).length;
      var pct = ws.length ? Math.round(d / ws.length * 100) : 0;
      return '<div class="card month"><div class="mh"><span class="mt">' + m.title + '</span><span class="mk">' + d + '/' + ws.length + '주</span></div>'
        + '<div class="mf">' + esc(m.focus) + '</div>' + bar(pct) + '<div class="mp">' + pct + '%</div></div>';
    }).join('');

    var links = (S().links || []).map(function (l) {
      var host = '';
      try { host = new URL(l.url).hostname.replace('www.', ''); } catch (e) { host = l.url; }
      return '<a class="linkrow" href="' + esc(l.url) + '" target="_blank" rel="noopener"><span class="li">' + icon('i-link') + '</span>'
        + '<span class="ln">' + esc(l.label) + '<div class="lu">' + esc(host) + '</div></span>' + icon('i-external') + '</a>';
    }).join('');

    var books = (S().specs.books || []).map(function (b) {
      return '<div class="linkrow"><span class="li">' + icon('i-book') + '</span>'
        + '<span class="ln">' + esc(b.title) + (b.edition ? ' <span style="color:var(--ink-3);font-weight:600">' + esc(b.edition) + '</span>' : '')
        + '<div class="lu">' + esc(b.subject) + ' · ' + (b.progress || 0) + '%</div></span></div>';
    }).join('');

    return '<div class="card review-box"><div class="review-left"><span class="review-ico">' + icon('i-refresh') + '</span>'
      + '<div><div class="review-t">' + (due.length ? '복습할 주차 ' + due.length + '개' : '지금 복습할 주차는 없습니다') + '</div>'
      + '<div class="review-s">' + (due.length ? esc(due.slice(0, 3).join(' · ')) : '주차를 완료하면 1주·1달 뒤 복습이 자동으로 뜹니다') + '</div></div></div>'
      + '<span class="chip blue">완료 <b class="num">' + weekDone() + '</b>/31주</span></div>'

      + '<div class="section"><div class="sec-head"><div><div class="sec-title">월별 로드맵</div>'
      + '<div class="sec-desc">2027년 1~8월 · 하루 기본 30분(주 6일), 자격증 구간 4~6월만 1시간</div></div></div>'
      + '<div class="months">' + monthCards + '</div></div>'

      + '<div class="section"><div class="sec-head"><div><div class="sec-title">31주 커리큘럼</div>'
      + '<div class="sec-desc">완료하면 1주·1달 복습 일정이 자동으로 표시됩니다</div></div></div>'
      + '<div class="card weeks">' + weeks.map(weekRow).join('') + '</div></div>'

      + '<div class="section"><div class="sec-head"><div><div class="sec-title">교재 · 자료</div>'
      + '<div class="sec-desc">필기 기본서 5권과 자주 쓰는 링크</div></div></div>'
      + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px" class="lib-grid">'
      + '<div class="card">' + books + '</div><div class="card">' + links + '</div></div></div>';
  }

  /* ---------- 렌더 ---------- */
  function renderScreen() {
    var fn = { orgs: screenOrgs, specs: screenSpecs, goals: screenGoals, library: screenLibrary }[current];
    $('#screen-' + current).innerHTML = fn();
    $$('.screen').forEach(function (s) { s.classList.toggle('on', s.id === 'screen-' + current); });
  }

  function renderAll() {
    renderSide();
    renderTop();
    renderSync();
    renderScreen();
  }

  /* ---------- 모달 ---------- */
  function openModal(html) {
    var root = $('#modal-root');
    root.innerHTML = '<div class="scrim" data-action="close-modal"></div>' + html;
    root.classList.add('on');
    document.body.style.overflow = 'hidden';
    var f = root.querySelector('input,textarea,select');
    if (f) setTimeout(function () { try { f.focus(); } catch (e) { } }, 80);
  }
  function closeModal() {
    var root = $('#modal-root');
    root.classList.remove('on');
    root.innerHTML = '';
    document.body.style.overflow = '';
  }
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(t._tm);
    t._tm = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }

  function formModal(opt) {
    var fields = opt.fields.map(function (f) {
      var val = f.value == null ? '' : f.value;
      var inner;
      if (f.type === 'textarea') {
        inner = '<textarea name="' + f.key + '" placeholder="' + esc(f.placeholder || '') + '">' + esc(val) + '</textarea>';
      } else if (f.type === 'select') {
        inner = '<select name="' + f.key + '">' + f.options.map(function (o) {
          return '<option value="' + esc(o.v) + '"' + (String(o.v) === String(val) ? ' selected' : '') + '>' + esc(o.l) + '</option>';
        }).join('') + '</select>';
      } else {
        var type = f.type === 'date' ? 'date' : (f.type === 'number' ? 'number' : 'text');
        inner = '<input type="' + type + '" name="' + f.key + '" value="' + esc(val) + '" placeholder="' + esc(f.placeholder || '') + '">';
      }
      return '<div class="field"><label>' + esc(f.label) + '</label>' + inner + (f.hint ? '<div class="hint">' + esc(f.hint) + '</div>' : '') + '</div>';
    }).join('');

    openModal('<form class="modal" id="modal-form">'
      + '<div class="modal-head"><h3>' + esc(opt.title) + '</h3>'
      + '<button type="button" class="iconbtn" data-action="close-modal" aria-label="닫기">' + icon('i-x') + '</button></div>'
      + '<div class="modal-body">' + fields + '</div>'
      + '<div class="modal-foot"><button type="button" class="btn" data-action="close-modal">취소</button>'
      + '<button type="submit" class="btn primary">' + esc(opt.submitLabel || '저장') + '</button></div>'
      + '</form>');

    $('#modal-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(e.target);
      var out = {};
      opt.fields.forEach(function (f) { out[f.key] = fd.get(f.key); });
      var ok = opt.onSubmit(out);
      if (ok !== false) closeModal();
    });
  }

  function syncModal() {
    if (!Store.signedIn) {
      openModal('<form class="modal" id="sync-form">'
        + '<div class="modal-head"><h3>폰 · PC 동기화</h3>'
        + '<button type="button" class="iconbtn" data-action="close-modal" aria-label="닫기">' + icon('i-x') + '</button></div>'
        + '<div class="modal-body">'
        + '<div class="auth-note">지금은 <b>이 기기에만 저장</b>되고 있습니다. 이메일로 로그인하면 같은 계정의 폰과 PC에서 이어서 볼 수 있어요.</div>'
        + '<div class="field"><label>이메일</label><input type="email" name="email" value="rudsud5123@gmail.com" autocomplete="email" required></div>'
        + '<div class="field"><div class="hint">매직링크를 보내면 메일함의 링크를 누르는 것만으로 로그인됩니다.</div></div>'
        + '</div><div class="modal-foot"><button type="button" class="btn" data-action="close-modal">닫기</button>'
        + '<button type="submit" class="btn primary">매직링크 보내기</button></div></form>');

      $('#sync-form').addEventListener('submit', async function (e) {
        e.preventDefault();
        var email = new FormData(e.target).get('email');
        var btn = e.target.querySelector('button[type=submit]');
        btn.disabled = true; btn.textContent = '보내는 중…';
        try {
          await Store.signIn(email);
          closeModal();
          toast('메일함에서 매직링크를 눌러 주세요');
        } catch (err) {
          btn.disabled = false; btn.textContent = '매직링크 보내기';
          toast('보내지 못했습니다 · ' + (err.message || '오류'));
        }
      });
      return;
    }

    var last = Store.lastSyncAt ? new Date(Store.lastSyncAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) : '아직 없음';
    openModal('<div class="modal">'
      + '<div class="modal-head"><h3>동기화</h3>'
      + '<button class="iconbtn" data-action="close-modal" aria-label="닫기">' + icon('i-x') + '</button></div>'
      + '<div class="modal-body">'
      + '<div class="auth-note"><b>' + esc(Store.email) + '</b> 계정으로 로그인되어 있습니다.<br>'
      + '마지막 동기화 ' + esc(last) + (Store.lastError ? ' · <b style="color:var(--red)">' + esc(Store.lastError) + '</b>' : '') + '</div>'
      + '</div><div class="modal-foot" style="flex-wrap:wrap">'
      + '<button class="btn danger" data-action="signout">로그아웃</button>'
      + '<button class="btn" data-action="reset-local">초기 데이터로 되돌리기</button>'
      + '<button class="btn primary" data-action="sync-now">지금 동기화</button>'
      + '</div></div>');
  }

  /* ---------- 찾기 ---------- */
  function findOrg(id) { return S().orgs.filter(function (o) { return o.id === id; })[0]; }
  function findStage(o, id) { return (o.stages || []).filter(function (s) { return s.id === id; })[0]; }
  function findSpec(id) { return S().specs.owned.filter(function (s) { return s.id === id; })[0]; }
  function findCert(id) { return S().specs.certs.filter(function (c) { return c.id === id; })[0]; }
  function findGoal(id) { return S().goals.filter(function (g) { return g.id === id; })[0]; }

  /* ---------- 액션 ---------- */
  function setTab(tab) {
    if (!TABS[tab]) return;
    current = tab;
    if (location.hash !== '#' + tab) history.replaceState(null, '', '#' + tab);
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function defaultStages() {
    return [
      { id: 'doc', label: '서류전형', items: [] },
      { id: 'test', label: '필기전형', items: [] },
      { id: 'interview', label: '면접전형', items: [] }
    ];
  }

  function editOrgModal(o) {
    formModal({
      title: (o.placeholder ? '후보 기관 입력' : '기관 정보 수정') + ' · ' + (S().orgs.indexOf(o) + 1) + '순위',
      fields: [
        { key: 'name', label: '기관명', value: o.placeholder ? '' : o.name, placeholder: '예: 한국가스공사' },
        { key: 'role', label: '직무 · 직급', value: o.placeholder ? '' : o.role, placeholder: '예: 재무·회계 일반직' },
        { key: 'note', label: '한 줄 메모 · 장단점', type: 'textarea', value: o.note, placeholder: '통근 거리, 보수, 준비 과목 겹침 등' },
        { key: 'next', label: '다음 액션', value: o.next, placeholder: '예: 2027-02 채용공고 확인' }
      ],
      onSubmit: function (v) {
        if (!v.name.trim()) { toast('기관명을 입력해 주세요'); return false; }
        o.name = v.name.trim();
        o.role = v.role.trim();
        o.note = v.note;
        o.next = v.next;
        if (o.placeholder) {
          o.placeholder = false;
          o.sub = '';
          if (!(o.stages || []).length) o.stages = defaultStages();
        }
        Store.save();
        openOrg = o.id;
        renderAll();
        toast('저장했습니다');
      }
    });
  }

  var ACTIONS = {
    'close-modal': function () { closeModal(); },
    'toggle-org': function (el) {
      var id = el.getAttribute('data-id');
      openOrg = openOrg === id ? '' : id;
      renderScreen();
    },
    'edit-org': function (el) { editOrgModal(findOrg(el.getAttribute('data-id'))); },
    'delete-org': function (el) {
      var o = findOrg(el.getAttribute('data-id'));
      var idx = S().orgs.indexOf(o);
      if (idx < 1) return;
      openModal('<div class="modal"><div class="modal-head"><h3>' + (idx + 1) + '순위 비우기</h3>'
        + '<button class="iconbtn" data-action="close-modal">' + icon('i-x') + '</button></div>'
        + '<div class="modal-body"><div class="auth-note">' + (idx + 1) + '순위 후보 정보를 지우고 빈 슬롯으로 되돌립니다.</div></div>'
        + '<div class="modal-foot"><button class="btn" data-action="close-modal">취소</button>'
        + '<button class="btn danger" data-action="confirm-delete-org" data-id="' + o.id + '">비우기</button></div></div>');
    },
    'confirm-delete-org': function (el) {
      var o = findOrg(el.getAttribute('data-id'));
      o.placeholder = true; o.name = '후보 탐색 중'; o.sub = (S().orgs.indexOf(o) + 1) + '순위 슬롯 · 추가 가능';
      o.role = '기관명·직무를 입력해 주세요'; o.note = ''; o.next = ''; o.facts = []; o.certs = [];
      o.stages = []; o.memo = '';
      Store.save(); closeModal(); renderAll();
    },
    'move-org': function (el) {
      var o = findOrg(el.getAttribute('data-id'));
      var i = S().orgs.indexOf(o);
      var to = i + parseInt(el.getAttribute('data-dir'), 10);
      if (to < 1 || to >= S().orgs.length) return;
      S().orgs.splice(i, 1);
      S().orgs.splice(to, 0, o);
      S().orgs.forEach(function (x, xi) { if (x.placeholder) x.sub = (xi + 1) + '순위 슬롯 · 추가 가능'; });
      Store.save(); renderAll();
      toast((to + 1) + '순위로 옮겼습니다');
    },
    'add-org': function () {
      var o = { id: uid('org'), name: '후보 탐색 중', sub: '', role: '기관명·직무를 입력해 주세요', placeholder: true, note: '', next: '', facts: [], certs: [], stages: [], memo: '' };
      S().orgs.push(o);
      Store.save();
      editOrgModal(o);
    },
    'toggle-item': function (el) {
      var o = findOrg(el.getAttribute('data-org'));
      var st = findStage(o, el.getAttribute('data-stage'));
      var it = st.items.filter(function (x) { return x.id === el.getAttribute('data-item'); })[0];
      it.done = !it.done;
      Store.save(); renderAll();
    },
    'add-item': function (el) {
      var o = findOrg(el.getAttribute('data-org'));
      var st = findStage(o, el.getAttribute('data-stage'));
      var input = $('input[data-additem="' + st.id + '"][data-org="' + o.id + '"]');
      var text = (input.value || '').trim();
      if (!text) { input.focus(); return; }
      st.items.push({ id: uid('it'), text: text, done: false });
      Store.save(); renderAll();
    },
    'del-item': function (el) {
      var o = findOrg(el.getAttribute('data-org'));
      var st = findStage(o, el.getAttribute('data-stage'));
      st.items = st.items.filter(function (x) { return x.id !== el.getAttribute('data-item'); });
      Store.save(); renderAll();
    },
    'add-spec': function () {
      formModal({
        title: '보유 스펙 추가',
        fields: [
          { key: 'label', label: '항목', placeholder: '예: 토익 800점' },
          { key: 'value', label: '값', placeholder: '예: 보유 / 2026-11' },
          { key: 'note', label: '메모', placeholder: '서류 가점 여부 등' }
        ],
        onSubmit: function (v) {
          if (!v.label.trim()) return false;
          S().specs.owned.push({ id: uid('s'), label: v.label.trim(), value: v.value.trim() || '보유', note: v.note });
          Store.save(); renderAll(); toast('추가했습니다');
        }
      });
    },
    'edit-spec': function (el) {
      var s = findSpec(el.getAttribute('data-id'));
      formModal({
        title: '스펙 수정',
        fields: [
          { key: 'label', label: '항목', value: s.label },
          { key: 'value', label: '값', value: s.value },
          { key: 'note', label: '메모', type: 'textarea', value: s.note }
        ],
        onSubmit: function (v) {
          s.label = v.label.trim(); s.value = v.value.trim(); s.note = v.note;
          Store.save(); renderAll();
        }
      });
    },
    'del-spec': function (el) {
      var s = findSpec(el.getAttribute('data-id'));
      S().specs.owned = S().specs.owned.filter(function (x) { return x !== s; });
      Store.save(); renderAll();
    },
    'cycle-cert': function (el) {
      var c = findCert(el.getAttribute('data-id'));
      var list = ['준비 중', '접수 예정', '접수 완료', '응시 완료', '취득'];
      var i = list.indexOf(c.status);
      c.status = list[(i + 1) % list.length];
      Store.save(); renderAll();
      toast(c.name + ' · ' + c.status);
    },
    'edit-cert': function (el) {
      var c = findCert(el.getAttribute('data-id'));
      formModal({
        title: '자격증 수정',
        fields: [
          { key: 'name', label: '자격증명', value: c.name },
          { key: 'round', label: '회차', value: c.round, placeholder: '예: 제49회' },
          { key: 'exam', label: '시험일', type: 'date', value: c.exam },
          { key: 'applyFrom', label: '접수 시작', type: 'date', value: c.applyFrom },
          { key: 'applyTo', label: '접수 마감', type: 'date', value: c.applyTo },
          { key: 'role', label: '구분', type: 'select', value: c.role, options: [{ v: 'main', l: '메인 확정' }, { v: 'option', l: '선택 옵션' }] },
          { key: 'status', label: '진행 상태', type: 'select', value: c.status, options: ['준비 중', '접수 예정', '접수 완료', '응시 완료', '취득', '선택 옵션'].map(function (s) { return { v: s, l: s }; }) }
        ],
        onSubmit: function (v) {
          Object.keys(v).forEach(function (k) { c[k] = v[k]; });
          Store.save(); renderAll();
        }
      });
    },
    'del-cert': function (el) {
      var c = findCert(el.getAttribute('data-id'));
      S().specs.certs = S().specs.certs.filter(function (x) { return x !== c; });
      Store.save(); renderAll();
    },
    'add-cert': function () {
      formModal({
        title: '목표 자격증 추가',
        fields: [
          { key: 'name', label: '자격증명' },
          { key: 'round', label: '회차' },
          { key: 'exam', label: '시험일', type: 'date' },
          { key: 'applyFrom', label: '접수 시작', type: 'date' },
          { key: 'applyTo', label: '접수 마감', type: 'date' },
          { key: 'role', label: '구분', type: 'select', value: 'option', options: [{ v: 'main', l: '메인 확정' }, { v: 'option', l: '선택 옵션' }] }
        ],
        onSubmit: function (v) {
          if (!v.name.trim()) return false;
          S().specs.certs.push({ id: uid('c'), name: v.name.trim(), round: v.round, exam: v.exam, applyFrom: v.applyFrom, applyTo: v.applyTo, role: v.role, status: '준비 중' });
          Store.save(); renderAll(); toast('자격증을 추가했습니다');
        }
      });
    },
    'add-goal': function () {
      formModal({
        title: '목표 추가',
        fields: [
          { key: 'title', label: '목표', placeholder: '예: 컴퓨터활용능력 강의 정리' },
          { key: 'cat', label: '분류', placeholder: '진로 / 수익 / 공부 / 가족' },
          { key: 'status', label: '현재 상태', placeholder: '예: 준비 중' },
          { key: 'progress', label: '진행률 (%)', type: 'number', value: 0 },
          { key: 'next', label: '다음 액션', type: 'textarea' },
          { key: 'link', label: '링크 (선택)', placeholder: 'https://' }
        ],
        onSubmit: function (v) {
          if (!v.title.trim()) return false;
          S().goals.push({ id: uid('g'), title: v.title.trim(), cat: v.cat || '기타', status: v.status || '준비 중', progress: Math.max(0, Math.min(100, +v.progress || 0)), next: v.next, link: v.link });
          Store.save(); renderAll(); toast('목표를 추가했습니다');
        }
      });
    },
    'edit-goal': function (el) {
      var g = findGoal(el.getAttribute('data-id'));
      formModal({
        title: '목표 수정',
        fields: [
          { key: 'title', label: '목표', value: g.title },
          { key: 'cat', label: '분류', value: g.cat },
          { key: 'status', label: '현재 상태', value: g.status },
          { key: 'progress', label: '진행률 (%)', type: 'number', value: g.progress },
          { key: 'next', label: '다음 액션', type: 'textarea', value: g.next },
          { key: 'link', label: '링크 (선택)', value: g.link }
        ],
        onSubmit: function (v) {
          g.title = v.title.trim(); g.cat = v.cat; g.status = v.status;
          g.progress = Math.max(0, Math.min(100, +v.progress || 0));
          g.next = v.next; g.link = v.link;
          Store.save(); renderAll();
        }
      });
    },
    'del-goal': function (el) {
      var g = findGoal(el.getAttribute('data-id'));
      S().goals = S().goals.filter(function (x) { return x !== g; });
      Store.save(); renderAll();
    },
    'toggle-week': function (el) {
      var no = el.getAttribute('data-no');
      var d = S().curriculum.done;
      var rec = d[no] || {};
      rec.done = !rec.done;
      if (rec.done) { rec.doneAt = ymd(today0()); rec.r1 = false; rec.rM = false; }
      else { rec.doneAt = ''; rec.r1 = false; rec.rM = false; }
      d[no] = rec;
      Store.save(); renderAll();
    },
    'toggle-review': function (el) {
      var no = el.getAttribute('data-no');
      var kind = el.getAttribute('data-kind');
      var d = S().curriculum.done;
      if (!d[no]) return;
      d[no][kind] = !d[no][kind];
      Store.save(); renderAll();
    },
    'sync': function () { syncModal(); },
    'sync-now': function () {
      Store.pull().then(function (ok) {
        renderAll();
        toast(ok ? '동기화했습니다' : '동기화하지 못했습니다');
        if (Store.signedIn) syncModal();
      });
    },
    'signout': function () {
      Store.signOut().then(function () {
        closeModal(); renderAll(); toast('로그아웃했습니다 · 이 기기에 저장');
      });
    },
    'reset-local': function () {
      openModal('<div class="modal"><div class="modal-head"><h3>초기 데이터로 되돌리기</h3>'
        + '<button class="iconbtn" data-action="close-modal">' + icon('i-x') + '</button></div>'
        + '<div class="modal-body"><div class="auth-note">이 기기의 수정 내역이 모두 사라지고 처음 화면으로 돌아갑니다. 로그인 상태라면 서버 데이터는 그대로 남습니다.</div></div>'
        + '<div class="modal-foot"><button class="btn" data-action="close-modal">취소</button>'
        + '<button class="btn danger" data-action="confirm-reset">되돌리기</button></div></div>');
    },
    'confirm-reset': function () {
      Store.resetLocal(); closeModal(); renderAll(); toast('처음 상태로 되돌렸습니다');
    }
  };

  /* ---------- 이벤트 ---------- */
  document.addEventListener('click', function (e) {
    var tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) { setTab(tabBtn.getAttribute('data-tab')); return; }
    var el = e.target.closest('[data-action]');
    if (!el) return;
    var action = el.getAttribute('data-action');
    if (!ACTIONS[action]) return;
    e.preventDefault();
    ACTIONS[action](el);
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.matches('[data-memo]')) {
      var o = findOrg(t.getAttribute('data-memo'));
      if (o) {
        o.memo = t.value;
        clearTimeout(memoTimer);
        memoTimer = setTimeout(function () { Store.save(); }, 500);
      }
    }
    if (t.matches('input[data-book]')) {
      var id = t.getAttribute('data-book');
      var pctEl = $('[data-book-pct="' + id + '"]');
      if (pctEl) pctEl.textContent = t.value + '%';
      var barEl = t.parentElement.querySelector('.bar > i');
      if (barEl) barEl.style.width = t.value + '%';
    }
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.matches('input[data-book]')) {
      var b = S().specs.books.filter(function (x) { return x.id === t.getAttribute('data-book'); })[0];
      if (b) { b.progress = +t.value; Store.save(); renderSide(); }
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeModal(); return; }
    if (e.key === 'Enter' && e.target.matches('input[data-additem]')) {
      e.preventDefault();
      var st = e.target.getAttribute('data-additem');
      var org = e.target.getAttribute('data-org');
      ACTIONS['add-item']({ getAttribute: function (n) { return n === 'data-stage' ? st : (n === 'data-org' ? org : null); } });
    }
  });

  /* ---------- 시작 ---------- */
  Store.init();
  var lastState = Store.state;
  Store.onChange(function () {
    if (Store.state !== lastState) { lastState = Store.state; renderAll(); }
    else { renderSync(); renderSide(); }
  });

  var h = (location.hash || '').replace('#', '');
  if (TABS[h]) current = h;
  renderAll();
  if (Store.signedIn) { Store.pull().then(function () { renderAll(); }); }
})();
