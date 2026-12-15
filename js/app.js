/* ============================================================================
   진로계획 — 화면 렌더링과 상호작용 (v2 · 기관별 데이터)
   ========================================================================== */
(function () {
  'use strict';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function S() { return Store.state; }
  function C() { return S().common; }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid(p) { return (p || 'x') + Math.random().toString(36).slice(2, 8); }
  function rankOf(o, i) { return (o && o.rankLabel) ? String(o.rankLabel) : String(i + 1); }

  var TABS = {
    orgs: { title: '목표 기관', sub: '기관을 선택하면 그 기관의 가점·스펙·커리큘럼·진도가 열립니다' },
    specs: { title: '스펙관리', sub: '학력·자격증·어학·경력을 항목별로 적고, 선택한 기관의 가점·필기 진도를 봅니다' },
    goals: { title: '장기 목표', sub: '진로·부업·일본어·복직까지 한눈에' },
    library: { title: '자료실 · 31주', sub: '선택한 기관의 31주 커리큘럼과 자료' }
  };

  var current = 'orgs';
  var openOrg = '';
  var memoTimer = null;

  /* ---------- 날짜 ---------- */
  function ymd(d) {
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function parseDay(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function today0() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function addDays(s, n) { var d = parseDay(s); d.setDate(d.getDate() + n); return ymd(d); }
  function dday(s) { return Math.round((parseDay(s) - today0()) / 86400000); }
  function ddayLabel(n) { return n === 0 ? 'D-DAY' : (n > 0 ? 'D-' + n : 'D+' + (-n)); }
  function md(s) { var d = parseDay(s); return (d.getMonth() + 1) + '/' + d.getDate(); }
  function dots(s) { return s ? String(s).replace(/-/g, '.') : '—'; }

  /* ---------- 계산 ---------- */
  function activeOrg() { return S().selectedOrgId ? findOrg(S().selectedOrgId) : null; }
  function orgItems(o) { return (o && o.stages || []).reduce(function (a, s) { return a.concat(s.items || []); }, []); }
  function pctOf(items) {
    if (!items.length) return 0;
    return Math.round(items.filter(function (i) { return i.done; }).length / items.length * 100);
  }
  function orgPct(o) { return pctOf(orgItems(o)); }
  function booksAvg(o) {
    var b = (o && o.books) || [];
    if (!b.length) return 0;
    return Math.round(b.reduce(function (a, x) { return a + (+x.progress || 0); }, 0) / b.length);
  }
  function weeksDone(o) {
    var d = (o && o.curriculum && o.curriculum.done) || {};
    return Object.keys(d).filter(function (k) { return d[k] && d[k].done; }).length;
  }
  function orgProgress(o) {
    if (!o) return 0;
    return Math.round((orgPct(o) + booksAvg(o) + Math.round(weeksDone(o) / 31 * 100)) / 3);
  }
  function bonusState(o) {
    var owned = C().specs || [];
    var items = (o && o.bonus && o.bonus.items) || [];
    var total = 0, earned = 0;
    var rows = items.map(function (it) {
      var key = it.match || it.label;
      var hit = owned.filter(function (s) {
        return String(s.name || '').indexOf(key) >= 0;
      })[0];
      total += (+it.points || 0);
      if (hit) earned += (+it.points || 0);
      return { it: it, hit: hit };
    });
    return { rows: rows, earned: earned, total: total };
  }
  function nextCert(o) {
    var list = ((o && o.certs) || []).filter(function (c) { return c.exam; })
      .map(function (c) { return { c: c, n: dday(c.exam) }; })
      .filter(function (x) { return x.n >= 0; })
      .sort(function (a, b) { return a.n - b.n; });
    return list[0] || null;
  }

  /* ---------- 공통 조각 ---------- */
  function icon(id, cls) { return '<svg class="ic ' + (cls || '') + '"><use href="#' + id + '"/></svg>'; }
  function bar(pct, cls) { return '<span class="bar ' + (cls || '') + '"><i style="width:' + Math.max(0, Math.min(100, pct)) + '%"></i></span>'; }
  function badgeKind(s) {
    s = String(s || '');
    if (/완료|취득/.test(s)) return 'green';
    if (/선택됨/.test(s)) return 'teal';
    if (/예정|옵션|탐색/.test(s)) return 'amber';
    if (/진행|준비|운영|유지/.test(s)) return 'teal';
    return 'gray';
  }
  function badge(s) { return '<span class="badge ' + badgeKind(s) + '">' + esc(s) + '</span>'; }
  function gate(title, desc) {
    return '<div class="card gate"><div class="gate-ico">' + icon('i-target') + '</div>'
      + '<div class="gate-t"><b>' + esc(title) + '</b><span>' + esc(desc) + '</span></div>'
      + '<button class="btn primary" data-action="go-orgs">기관 선택하기</button></div>';
  }

  /* ---------- 상단 ---------- */
  function renderTop() {
    var t = TABS[current];
    $('#tb-title').textContent = t.title;
    $('#tb-sub').textContent = t.sub;
    var o = activeOrg();
    var nc = nextCert(o);
    var pill = $('#tb-dday');
    if (o && nc) pill.innerHTML = '<span>' + esc(nc.c.name) + '</span><b>' + ddayLabel(nc.n) + '</b>';
    else if (o) pill.innerHTML = '<span>' + esc(o.name) + '</span><b>진행 중</b>';
    else pill.innerHTML = '<span>기관 미선택</span><b>—</b>';

    var chips = '<span class="orgbar-label">' + icon('i-target') + '목표 기관</span>';
    chips += '<button class="orgchip clear' + (S().selectedOrgId ? '' : ' on') + '" data-action="clear-selection">선택 안 함</button>';
    S().orgs.forEach(function (org, i) {
      var on = org.id === S().selectedOrgId;
      var label = org.placeholder ? rankOf(org, i) + '순위 후보' : org.name;
      chips += '<button class="orgchip' + (on ? ' on' : '') + (org.placeholder ? ' dim' : '') + '" data-action="select-org" data-id="' + org.id + '" title="' + esc(label) + '">'
        + '<span class="oc-rank">' + esc(rankOf(org, i)) + '</span><span class="oc-name">' + esc(label) + '</span>'
        + (on ? icon('i-check') : '') + '</button>';
    });
    $('#orgbar').innerHTML = chips;

    $$('[data-tab]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === current); });
  }

  function renderSide() {
    var o = activeOrg();
    var pct = o ? orgProgress(o) : 0;
    $('#side-pct').textContent = o ? pct : '—';
    $('#side-bar').style.width = pct + '%';
    $('#side-detail').textContent = o
      ? esc(o.name) + ' · 31주 ' + weeksDone(o) + '/31'
      : '기관을 선택하면 준비도가 표시됩니다';
    var real = S().orgs.filter(function (x) { return !x.placeholder; }).length;
    var badgeEl = $('#badge-orgs');
    badgeEl.hidden = real < 1;
    badgeEl.textContent = real;
  }

  function renderSync() {
    var led = $('#sync-led'), txt = $('#sync-text'), chip = $('#sync-chip');
    if (!Store.signedIn) {
      led.className = 'led';
      txt.textContent = '게스트 · 이 기기에 저장';
      chip.title = '눌러서 로그인하고 폰·PC 동기화';
      return;
    }
    if (Store.syncing) { led.className = 'led busy'; txt.textContent = '동기화 중…'; }
    else if (Store.lastError) { led.className = 'led err'; txt.textContent = '동기화 오류 · 다시 시도'; }
    else { led.className = 'led on'; txt.textContent = '동기화됨 · ' + Store.email.split('@')[0]; }
    chip.title = Store.email;
  }

  /* ---------- KPI ---------- */
  function kpis(o) {
    if (!o) {
      return '<div class="kpis">'
        + '<div class="kpi hero"><div class="k">' + icon('i-target') + '기관 미선택</div>'
        + '<div class="v kpi-hero-t">기관을 선택하세요</div>'
        + '<div class="s">선택한 기관의 가점·스펙·31주 진도만 표시됩니다</div></div>'
        + '<div class="kpi"><div class="k">' + icon('i-flag') + '등록된 기관</div>'
        + '<div class="v">' + S().orgs.filter(function (x) { return !x.placeholder; }).length + '<small> / ' + S().orgs.length + '곳</small></div>'
        + '<div class="s">1순위 + 후보 슬롯</div></div>'
        + '<div class="kpi"><div class="k">' + icon('i-star') + '내 스펙</div>'
        + '<div class="v">' + ((C().specs || []).length + (C().education || []).length) + '<small>개</small></div>'
        + '<div class="s">학력 · 자격증 · 어학 · 경력</div></div>'
        + '<div class="kpi"><div class="k">' + icon('i-flag') + '장기 목표</div>'
        + '<div class="v">' + (C().goals || []).length + '<small>개</small></div>'
        + '<div class="s">진로·부업·공부·보험</div></div>'
        + '</div>';
    }
    var nc = nextCert(o);
    var b = bonusState(o);
    return '<div class="kpis">'
      + '<div class="kpi hero"><div class="k">' + icon('i-clock') + '다음 시험</div>'
      + '<div class="v">' + (nc ? ddayLabel(nc.n) : '—') + '</div>'
      + '<div class="s">' + (nc ? esc(nc.c.name) + ' · ' + dots(nc.c.exam) : '자격증 일정을 입력해 주세요') + '</div></div>'
      + '<div class="kpi"><div class="k">' + icon('i-book') + '31주 커리큘럼</div>'
      + '<div class="v">' + weeksDone(o) + '<small> / 31주</small></div>'
      + '<div class="s">' + esc(o.name) + '</div></div>'
      + '<div class="kpi"><div class="k">' + icon('i-chart') + '필기 교재 진도</div>'
      + '<div class="v">' + booksAvg(o) + '<small>%</small></div>'
      + '<div class="s">교재 ' + (o.books || []).length + '권 평균</div></div>'
      + '<div class="kpi"><div class="k">' + icon('i-star') + '서류 가점</div>'
      + '<div class="v">' + b.earned + '<small> / ' + b.total + '점</small></div>'
      + '<div class="s">' + (b.earned >= b.total && b.total > 0 ? '만점 확보' : '미충족 항목 확인') + '</div></div>'
      + '</div>';
  }

  /* ---------- 기관 카드 ---------- */
  function orgCard(o, i) {
    var real = !o.placeholder;
    var sel = o.id === S().selectedOrgId;
    var open = sel && openOrg === o.id;
    var pct = orgProgress(o);
    return '<article class="card org' + (open ? ' open' : '') + (sel ? ' selected top1' : '') + '" data-id="' + o.id + '">'
      + '<button class="org-head" data-action="select-org" data-id="' + o.id + '" aria-expanded="' + open + '">'
      + '<span class="rank r' + (i + 1) + (String(rankOf(o, i)).length > 1 ? ' wide' : '') + '">' + esc(rankOf(o, i)) + '</span>'
      + '<span class="org-main">'
      + '<span class="org-name">' + esc(o.name) + (o.sub ? ' <span class="muted">' + esc(o.sub) + '</span>' : '') + '</span>'
      + '<span class="org-role">' + esc(o.role || '기관명·직무를 입력해 주세요') + '</span>'
      + '</span>'
      + '<span class="org-right">'
      + (real
        ? '<span class="org-prog"><span class="t"><span>준비도</span><b>' + pct + '%</b></span>' + bar(pct, 'thin') + '</span>'
        : '<span class="chip line">추가 가능</span>')
      + badge(sel ? '선택됨' : (real ? (pct >= 100 ? '완료' : '진행 중') : '예정'))
      + '<svg class="ic chev"><use href="#i-down"/></svg>'
      + '</span></button>'
      + (open ? '<div class="org-body"><div class="org-body-in">' + orgBody(o, i) + '</div></div>' : '')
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

  function bonusBlock(o) {
    var b = bonusState(o);
    var rows = b.rows.map(function (r) {
      return '<div class="bonus-row">'
        + '<span class="br-name">' + esc(r.it.label) + '</span>'
        + '<span class="br-match">' + (r.hit ? '내 스펙 · ' + esc(r.hit.name) : '내 스펙에 없음') + '</span>'
        + '<span class="br-pt">' + (r.hit ? '+' : '0/') + (r.it.points || 0) + '점</span>'
        + '<span class="br-st">' + (r.hit ? '<span class="badge green">충족</span>' : '<span class="badge gray">미충족</span>') + '</span>'
        + '<button class="iconbtn del" data-action="del-bonus" data-id="' + r.it.id + '" aria-label="가점 기준 삭제">' + icon('i-x') + '</button>'
        + '</div>';
    }).join('');
    var pct = b.total ? Math.round(b.earned / b.total * 100) : 0;
    return '<div class="subcard">'
      + '<div class="subhead"><h4>서류 가점</h4><span class="bonus-score">' + b.earned + '<small> / ' + b.total + '점</small></span></div>'
      + bar(pct, 'green')
      + '<div class="bonus-list">' + (rows || '<div class="mini-empty">가점 기준을 추가해 주세요</div>') + '</div>'
      + (o.bonus && o.bonus.note ? '<div class="hintline">' + esc(o.bonus.note) + '</div>' : '')
      + '<div class="sub-actions"><button class="btn sm" data-action="add-bonus">' + icon('i-plus') + '가점 기준 추가</button>'
      + '<button class="btn sm" data-action="edit-bonus-note">' + icon('i-edit') + '기준 메모</button></div>'
      + '</div>';
  }

  function orgBody(o, i) {
    if (o.placeholder) {
      return '<div class="empty-org">' + (i + 1) + '순위 후보를 아직 정하지 않았습니다.<br>기관명·직무·장단점을 넣고 선택하면, 이 기관 전용 가점·커리큘럼이 따로 만들어집니다.</div>'
        + '<div class="org-foot"><span class="nextline">' + icon('i-target') + '준비 과목이 겹치는 기관 위주로 후보를 추천합니다</span>'
        + '<span style="display:flex;gap:6px"><button class="btn" data-action="edit-org" data-id="' + o.id + '">' + icon('i-edit') + '정보 입력</button>'
        + (i > 0 ? '<button class="btn danger" data-action="delete-org" data-id="' + o.id + '">' + icon('i-trash') + '비우기</button>' : '') + '</span></div>';
    }
    var facts = (o.facts || []).map(function (f) {
      return '<div class="fact"><div class="k">' + esc(f.k) + '</div><div class="v">' + esc(f.v) + '</div></div>';
    }).join('');
    var recs = (o.recSpecs || []).map(function (c) {
      return '<span class="chip blue chip-del">' + esc(c.label) + '<button data-action="del-rec" data-id="' + c.id + '" aria-label="삭제">' + icon('i-x') + '</button></span>';
    }).join('') || '<span class="chip line">자격증을 추가해 주세요</span>';
    var stages = (o.stages || []).map(function (st, si) { return stageBlock(o, st, si); }).join('');
    var recruit = o.recruitUrl
      ? '<div class="recruit-row">'
      + '<a class="btn primary recruit" href="' + esc(o.recruitUrl) + '" target="_blank" rel="noopener noreferrer">' + icon('i-external') + '채용 홈페이지 바로가기</a>'
      + (o.recruitNote ? '<span class="recruit-note">' + esc(o.recruitNote) + '</span>' : '')
      + '</div>'
      : '';
    return recruit
      + '<div class="facts">' + (facts || '<div class="fact"><div class="k">기본 정보</div><div class="v">정보를 입력해 주세요</div></div>') + '</div>'
      + '<div class="detail-grid">'
      + bonusBlock(o)
      + '<div class="subcard"><div class="subhead"><h4>권장 스펙 · 자격증</h4><button class="btn sm" data-action="add-rec">' + icon('i-plus') + '추가</button></div>'
      + '<div class="certs">' + recs + '</div>'
      + '<div class="nextline" style="margin-top:12px">' + icon('i-flag') + '<span>다음 액션 <b>' + esc(o.next || '미정') + '</b></span></div>'
      + '</div>'
      + '</div>'
      + '<div class="detail-grid">'
      + '<div class="subcard"><div class="subhead"><h4>전형 단계 체크리스트</h4><span class="chip green">' + (o.stages || []).length + '단계</span></div>' + stages + '</div>'
      + '<div class="subcard"><div class="subhead"><h4>개인 메모</h4><span class="chip line">자동 저장</span></div>'
      + '<textarea class="memo" data-memo="' + o.id + '" placeholder="이 기관에 대해 기억할 점, 장단점, 면접 소재…">' + esc(o.memo || '') + '</textarea>'
      + '<div class="hintline" style="margin-top:10px">' + esc(o.note || '') + '</div>'
      + '</div></div>'
      + '<div class="org-foot"><span class="nextline">' + icon('i-target') + '이 기관은 선택된 상태입니다 · 체크·진도가 기관별로 따로 저장됩니다</span>'
      + '<span style="display:flex;gap:6px;flex-wrap:wrap">'
      + '<button class="btn sm" data-action="clear-selection">선택 해제</button>'
      + (i > 1 ? '<button class="btn sm" data-action="move-org" data-id="' + o.id + '" data-dir="-1">' + icon('i-up') + '순위 올리기</button>' : '')
      + (i > 0 && i < S().orgs.length - 1 ? '<button class="btn sm" data-action="move-org" data-id="' + o.id + '" data-dir="1">' + icon('i-down') + '순위 내리기</button>' : '')
      + '<button class="btn sm" data-action="edit-org" data-id="' + o.id + '">' + icon('i-edit') + '기관 정보 수정</button>'
      + (i > 0 ? '<button class="btn sm danger" data-action="delete-org" data-id="' + o.id + '">' + icon('i-trash') + '비우기</button>' : '')
      + '</span></div>';
  }

  function screenOrgs() {
    var o = activeOrg();
    return kpis(o)
      + '<div class="section">'
      + '<div class="sec-head"><div><div class="sec-title">목표 기관 순위</div>'
      + '<div class="sec-desc">기관을 누르면 선택되고, 그 기관의 정보와 준비 항목이 펼쳐집니다</div></div>'
      + '<div class="sec-actions"><button class="btn" data-action="add-org">' + icon('i-plus') + '슬롯 추가</button></div></div>'
      + '<div class="org-list">' + S().orgs.map(function (org, i) { return orgCard(org, i); }).join('') + '</div>'
      + '</div>';
  }

  /* ---------- 스펙 ---------- */
  var SPEC_CATS = ['자격증', '어학', '경력', '수상·기타'];
  var specFilter = '전체';

  function specCatCls(cat) {
    return cat === '자격증' ? 'blue' : cat === '어학' ? 'violet' : cat === '경력' ? 'green' : 'amber';
  }
  function monthTxt(s) { return s ? String(s) : '—'; }
  /* '2026-05' '2026.5' '202605' '2026년 5월'을 모두 2026-05로 맞춥니다 */
  function normMonth(v) {
    var s = String(v == null ? '' : v).trim();
    if (!s) return '';
    var m = s.match(/^(\d{4})\D*(\d{1,2})?/);
    if (m) {
      var mo = m[2] ? parseInt(m[2], 10) : 0;
      if (mo >= 1 && mo <= 12) return m[1] + '-' + (mo < 10 ? '0' + mo : mo);
      return m[1];
    }
    return s;
  }
  function periodRange(a, b, cur) {
    if (cur) return (a ? esc(a) : '—') + ' ~ 재직 중';
    if (!a && !b) return '—';
    return (a ? esc(a) : '?') + ' ~ ' + (b ? esc(b) : '진행 중');
  }

  function sumStrip() {
    var all = C().specs || [], edu = C().education || [];
    var cells = [['학력', edu.length]].concat(SPEC_CATS.map(function (c) {
      return [c, all.filter(function (s) { return s.cat === c; }).length];
    }));
    return '<div class="card sumstrip">' + cells.map(function (p) {
      return '<div class="sum-item"><span class="k">' + esc(p[0]) + '</span><b class="num">' + p[1] + '</b></div>';
    }).join('') + '</div>';
  }

  function byDateDesc(a, b) {
    var da = String(a || ''), db = String(b || '');
    if (!da && !db) return 0;
    if (!da) return 1;
    if (!db) return -1;
    return db.localeCompare(da);
  }

  function eduCard() {
    var list = (C().education || []).slice().sort(function (a, b) { return byDateDesc(a.end || a.start, b.end || b.start); });
    var rows = list.map(function (e) {
      var talent = e.regionTalent === '해당' ? '<span class="chip green">지역인재 해당</span>'
        : e.regionTalent === '미해당' ? '<span class="chip line">지역인재 미해당</span>'
          : '<span class="chip amber">지역인재 확인 필요</span>';
      return '<div class="edu">'
        + '<div class="row-main">'
        + '<div class="row-top"><b class="row-name">' + esc(e.school || '학교명 미입력') + '</b>'
        + (e.degree ? '<span class="chip blue">' + esc(e.degree) + '</span>' : '') + talent + attachChips(e) + '</div>'
        + (e.major ? '<div class="row-sub">' + esc(e.major) + '</div>' : '')
        + '<div class="row-meta">'
        + '<span><i>소재지</i>' + esc(e.region || '—') + '</span>'
        + '<span><i>재학기간</i>' + periodRange(e.start, e.end, false) + '</span>'
        + '<span><i>학점</i>' + esc(e.gpa || '—') + '</span>'
        + '</div>'
        + (e.note ? '<div class="row-note">' + esc(e.note) + '</div>' : '')
        + '</div>'
        + '<span class="row-acts">'
        + '<button class="iconbtn" data-action="edit-edu" data-id="' + e.id + '" aria-label="학력 수정">' + icon('i-edit') + '</button>'
        + '<button class="iconbtn" data-action="del-edu" data-id="' + e.id + '" aria-label="학력 삭제">' + icon('i-trash') + '</button>'
        + '</span></div>';
    }).join('');

    return '<div class="section"><div class="sec-head"><div><div class="sec-title">' + icon('i-cap') + '내 학력</div>'
      + '<div class="sec-desc">학교·전공·학위·소재지·지역인재 여부·재학기간·학점까지 항목별로 적고, 최근 연도 순으로 정렬합니다</div></div>'
      + '<div class="sec-actions"><button class="btn" data-action="add-edu">' + icon('i-plus') + '학력 추가</button></div></div>'
      + '<div class="card rowlist">' + (rows || '<div class="mini-empty" style="padding:18px">아직 등록한 학력이 없습니다 · 학력 추가를 눌러 주세요</div>') + '</div></div>';
  }

  function specCard() {
    var all = C().specs || [];
    var counts = {};
    SPEC_CATS.forEach(function (c) { counts[c] = all.filter(function (s) { return s.cat === c; }).length; });
    var shown = specFilter === '전체' ? all : all.filter(function (s) { return s.cat === specFilter; });
    /* 연도(취득일·입사일) 최신순으로 정렬하고, 날짜가 없는 항목은 뒤로 보냅니다 */
    shown = shown.slice().sort(function (a, b) {
      var r = byDateDesc(a.acquired || a.expire, b.acquired || b.expire);
      if (r !== 0) return r;
      var ia = SPEC_CATS.indexOf(a.cat), ib = SPEC_CATS.indexOf(b.cat);
      return (ia < 0 ? 9 : ia) - (ib < 0 ? 9 : ib);
    });

    var filters = ['전체'].concat(SPEC_CATS).map(function (c) {
      var n = c === '전체' ? all.length : counts[c];
      return '<button class="fchip' + (specFilter === c ? ' on' : '') + '" data-action="filter-spec" data-cat="' + esc(c) + '">'
        + esc(c) + '<b class="num">' + n + '</b></button>';
    }).join('');

    var rows = shown.map(function (s) {
      var meta = [];
      if (s.issuer) meta.push('<span><i>발급·소속</i>' + esc(s.issuer) + '</span>');
      meta.push('<span><i>' + (s.cat === '경력' ? '입사' : '취득') + '</i>' + esc(monthTxt(s.acquired)) + '</span>');
      if (s.expire || s.current) {
        meta.push('<span><i>' + (s.cat === '경력' ? '퇴사' : '만료') + '</i>' + (s.current ? '재직 중' : esc(monthTxt(s.expire))) + '</span>');
      }
      if (s.number) meta.push('<span><i>번호</i>' + esc(s.number) + '</span>');
      return '<div class="spec">'
        + '<div class="row-main">'
        + '<div class="row-top"><span class="chip ' + specCatCls(s.cat) + '">' + esc(s.cat) + '</span>'
        + '<b class="row-name">' + esc(s.name || '명칭 미입력') + '</b>'
        + (s.grade ? '<span class="chip line">' + esc(s.grade) + '</span>' : '') + attachChips(s)
        + '</div>'
        + '<div class="row-meta">' + meta.join('') + '</div>'
        + (s.note ? '<div class="row-note">' + esc(s.note) + '</div>' : '')
        + '</div>'
        + '<span class="row-acts">'
        + '<button class="iconbtn" data-action="edit-spec" data-id="' + s.id + '" aria-label="스펙 수정">' + icon('i-edit') + '</button>'
        + '<button class="iconbtn" data-action="del-spec" data-id="' + s.id + '" aria-label="스펙 삭제">' + icon('i-trash') + '</button>'
        + '</span></div>';
    }).join('');

    var empty = all.length
      ? '<div class="mini-empty" style="padding:18px">' + esc(specFilter) + ' 항목이 없습니다 · 스펙 추가로 넣어 주세요</div>'
      : '<div class="mini-empty" style="padding:18px">자격증·어학·경력을 추가하면 여기에 쌓입니다</div>';

    return '<div class="section"><div class="sec-head"><div><div class="sec-title">' + icon('i-star') + '자격증 · 어학 · 경력</div>'
      + '<div class="sec-desc">분류·등급·발급기관·취득일·만료일까지 한 번에 적고, 분류로 골라 보며 최근 연도 순으로 정렬합니다</div></div>'
      + '<div class="sec-actions"><button class="btn primary" data-action="add-spec">' + icon('i-plus') + '스펙 추가</button></div></div>'
      + '<div class="fchips" style="margin:0 2px 10px">' + filters + '</div>'
      + '<div class="card rowlist">' + (rows || empty) + '</div></div>';
  }

  function screenSpecs() {
    var o = activeOrg();

    if (!o) {
      return gate('목표 기관을 선택해 주세요', '기관을 고르면 그 기관의 서류 가점·권장 자격증·필기 교재·31주 진도가 표시됩니다. 학력과 스펙은 기관과 상관없이 여기에 그대로 남습니다.')
        + '<div class="spec-sumwrap">' + sumStrip() + '</div>'
        + eduCard() + specCard();
    }

    var b = bonusState(o);
    var scorePct = b.total ? Math.round(b.earned / b.total * 100) : 0;
    var scoreCard = '<div class="card scorecard">'
      + '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px">'
      + '<div><div class="sec-title">' + esc(o.name) + ' 서류 가점</div><div class="sec-desc">' + esc(o.role) + '</div></div>'
      + (b.total > 0 && b.earned >= b.total ? '<span class="chip green">만점 확보</span>' : '<span class="chip amber">' + (b.total ? '확인 필요' : '기준 미입력') + '</span>') + '</div>'
      + '<div class="score-big">' + b.earned + '<span class="of">/ ' + b.total + '점</span></div>'
      + '<div>' + bar(scorePct, 'green') + '</div>'
      + (o.bonus && o.bonus.note ? '<div class="score-note">' + esc(o.bonus.note) + '</div>' : '')
      + '</div>';

    var certs = (o.certs || []).map(function (c) {
      var n = c.exam ? dday(c.exam) : null;
      return '<div class="card cert-card">'
        + '<button class="iconbtn cert-del" data-action="del-cert" data-id="' + c.id + '" aria-label="삭제">' + icon('i-trash') + '</button>'
        + '<div class="cert-top"><div><div class="cert-name">' + esc(c.name) + '</div>'
        + '<div class="cert-round">' + esc(c.round || '') + ' · ' + (c.role === 'main' ? '메인 확정' : '선택 옵션') + '</div></div>'
        + '<div class="cert-dday"><div class="d num">' + (n === null ? '—' : ddayLabel(n)) + '</div><div class="u">시험일 ' + dots(c.exam) + '</div></div></div>'
        + '<div class="cert-meta"><div>접수<b>' + (c.applyFrom ? md(c.applyFrom) + ' ~ ' + md(c.applyTo) : '미정') + '</b></div>'
        + '<div>진행 상태<b>' + esc(c.status) + '</b></div></div>'
        + '<div class="cert-foot"><div>' + badge(c.status) + '</div><div style="display:flex;gap:6px">'
        + '<button class="btn sm" data-action="cycle-cert" data-id="' + c.id + '">' + icon('i-refresh') + '상태 변경</button>'
        + '<button class="btn sm" data-action="edit-cert" data-id="' + c.id + '">' + icon('i-edit') + '수정</button></div></div>'
        + '</div>';
    }).join('') || '<div class="mini-empty card" style="padding:18px">아직 이 기관의 목표 자격증이 없습니다. 추가해 보세요.</div>';

    var books = (o.books || []).map(function (bk) {
      return '<div class="book"><div class="b-main"><div class="b-title">' + esc(bk.title)
        + (bk.edition ? '<span>' + esc(bk.edition) + '</span>' : '') + '<span class="chip">' + esc(bk.subject) + '</span></div>'
        + bar(bk.progress) + '</div>'
        + '<span class="b-pct num" data-book-pct="' + bk.id + '">' + (bk.progress || 0) + '%</span>'
        + '<input type="range" min="0" max="100" step="5" value="' + (bk.progress || 0) + '" data-book="' + bk.id + '" aria-label="' + esc(bk.title) + ' 진도">'
        + '<span class="book-acts"><button class="iconbtn" data-action="edit-book" data-id="' + bk.id + '" aria-label="교재 수정">' + icon('i-edit') + '</button>'
        + '<button class="iconbtn" data-action="del-book" data-id="' + bk.id + '" aria-label="교재 삭제">' + icon('i-trash') + '</button></span>'
        + '</div>';
    }).join('') || '<div class="mini-empty" style="padding:18px">교재를 추가하면 진도를 기록할 수 있습니다.</div>';

    var recs = (o.recSpecs || []).map(function (c) {
      return '<span class="chip blue chip-del">' + esc(c.label) + '<button data-action="del-rec" data-id="' + c.id + '" aria-label="삭제">' + icon('i-x') + '</button></span>';
    }).join('') || '<span class="chip line">권장 자격증을 추가해 주세요</span>';

    return '<div class="spec-top">' + scoreCard
      + '<div class="spec-mine"><div class="sec-desc" style="margin:0 0 8px">내 스펙 한눈에</div>' + sumStrip()
      + '<div class="hintline">학력·스펙은 어느 기관을 골라도 그대로 남고, 아래 가점·교재·진도만 기관별로 바뀝니다.</div></div>'
      + '</div>'
      + eduCard() + specCard()
      + '<div class="section"><div class="sec-head"><div><div class="sec-title">' + esc(o.name) + ' 권장 스펙</div>'
      + '<div class="sec-desc">직무기술서 기준 권장 자격증입니다</div></div>'
      + '<div class="sec-actions"><button class="btn" data-action="add-rec">' + icon('i-plus') + '권장 스펙 추가</button></div></div>'
      + '<div class="card" style="padding:16px 18px"><div class="certs">' + recs + '</div></div></div>'
      + '<div class="section"><div class="sec-head"><div><div class="sec-title">목표 자격증</div>'
      + '<div class="sec-desc">이 기관 기준 D-day와 접수 일정</div></div>'
      + '<div class="sec-actions"><button class="btn" data-action="add-cert">' + icon('i-plus') + '자격증 추가</button></div></div>'
      + '<div class="cert-grid">' + certs + '</div></div>'
      + '<div class="section"><div class="sec-head"><div><div class="sec-title">공통 필기 학습 진도</div>'
      + '<div class="sec-desc">회계원리 → 회계학 → 재무관리 → 투자론 → NCS 순서</div></div>'
      + '<div class="sec-actions"><button class="btn" data-action="add-book">' + icon('i-plus') + '교재 추가</button></div>'
      + '<span class="chip blue">평균 <b class="num">' + booksAvg(o) + '%</b></span></div>'
      + '<div class="card">' + books + '</div></div>';
  }

  /* ---------- 장기 목표 ---------- */
  function screenGoals() {
    var goals = (C().goals || []).map(function (g) {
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

    return '<div class="section"><div class="sec-head"><div><div class="sec-title">목표 보드</div>'
      + '<div class="sec-desc">기관과 무관하게 계속 가져가는 목표입니다</div></div>'
      + '<div class="sec-actions"><button class="btn" data-action="add-goal">' + icon('i-plus') + '목표 추가</button></div></div>'
      + '<div class="goal-grid">' + goals + '</div></div>'
      + '<div class="section"><div class="sec-head"><div><div class="sec-title">타임라인</div><div class="sec-desc">2027년 1월 → 2029년</div></div></div>'
      + '<div class="card timeline">' + timeline + '</div></div>';
  }

  /* ---------- 자료실 ---------- */
  function reviewDue(o) {
    var done = (o.curriculum && o.curriculum.done) || {};
    var due = [];
    window.CAREER_META.weeks.forEach(function (w) {
      var r = done[w.no];
      if (!r || !r.done || !r.doneAt) return;
      if (!r.r1 && dday(addDays(r.doneAt, 7)) <= 0) due.push(w.no + '주차 1주 복습');
      if (!r.rM && dday(addDays(r.doneAt, 30)) <= 0) due.push(w.no + '주차 1달 복습');
    });
    return due;
  }

  function weekRow(o, w) {
    var rec = ((o.curriculum && o.curriculum.done) || {})[w.no] || {};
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
    var o = activeOrg();
    if (!o) {
      return gate('목표 기관을 선택해 주세요', '기관을 고르면 그 기관의 31주 커리큘럼과 교재, 복습 일정이 열립니다. 기관마다 진도가 따로 저장됩니다.');
    }
    var weeks = window.CAREER_META.weeks;
    var months = window.CAREER_META.months;
    var done = (o.curriculum && o.curriculum.done) || {};
    var due = reviewDue(o);

    var monthCards = months.map(function (m) {
      var ws = weeks.filter(function (w) { return w.month === m.m; });
      var d = ws.filter(function (w) { return done[w.no] && done[w.no].done; }).length;
      var pct = ws.length ? Math.round(d / ws.length * 100) : 0;
      return '<div class="card month"><div class="mh"><span class="mt">' + m.title + '</span><span class="mk">' + d + '/' + ws.length + '주</span></div>'
        + '<div class="mf">' + esc(m.focus) + '</div>' + bar(pct) + '<div class="mp">' + pct + '%</div></div>';
    }).join('');

    var allLinks = (o.recruitUrl ? [{ label: o.name + ' 채용 홈페이지', url: o.recruitUrl }] : []).concat(C().links || []);
    var links = allLinks.map(function (l) {
      var host = '';
      try { host = new URL(l.url).hostname.replace('www.', ''); } catch (e) { host = l.url; }
      return '<a class="linkrow" href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer"><span class="li">' + icon('i-link') + '</span>'
        + '<span class="ln">' + esc(l.label) + '<div class="lu">' + esc(host) + '</div></span>' + icon('i-external') + '</a>';
    }).join('');

    var books = (o.books || []).map(function (bk) {
      return '<div class="linkrow"><span class="li">' + icon('i-book') + '</span>'
        + '<span class="ln">' + esc(bk.title) + (bk.edition ? ' <span style="color:var(--ink-3);font-weight:600">' + esc(bk.edition) + '</span>' : '')
        + '<div class="lu">' + esc(bk.subject) + ' · ' + (bk.progress || 0) + '%</div></span></div>';
    }).join('');

    return '<div class="org-scope">' + icon('i-target') + '<b>' + esc(o.name) + '</b><span>' + esc(o.role) + '</span>'
      + '<span class="chip blue">31주 ' + weeksDone(o) + '/31</span></div>'
      + (o.focusNote ? '<div class="hintline" style="margin:-4px 2px 12px">' + esc(o.focusNote) + '</div>' : '')
      + '<div class="card review-box"><div class="review-left"><span class="review-ico">' + icon('i-refresh') + '</span>'
      + '<div><div class="review-t">' + (due.length ? '복습할 주차 ' + due.length + '개' : '지금 복습할 주차는 없습니다') + '</div>'
      + '<div class="review-s">' + (due.length ? esc(due.slice(0, 3).join(' · ')) : '주차를 완료하면 1주·1달 뒤 복습이 자동으로 뜹니다') + '</div></div></div>'
      + '<span class="chip blue">완료 <b class="num">' + weeksDone(o) + '</b>/31주</span></div>'
      + '<div class="section"><div class="sec-head"><div><div class="sec-title">월별 로드맵</div>'
      + '<div class="sec-desc">2027년 1~8월 · 하루 기본 30분(주 6일), 자격증 구간 4~6월만 1시간</div></div></div>'
      + '<div class="months">' + monthCards + '</div></div>'
      + '<div class="section"><div class="sec-head"><div><div class="sec-title">31주 커리큘럼</div>'
      + '<div class="sec-desc">완료하면 1주·1달 복습 일정이 자동으로 표시됩니다</div></div></div>'
      + '<div class="card weeks">' + weeks.map(function (w) { return weekRow(o, w); }).join('') + '</div></div>'
      + '<div class="section"><div class="sec-head"><div><div class="sec-title">교재 · 자료</div>'
      + '<div class="sec-desc">' + esc(o.name) + ' 필기 교재와 자주 쓰는 링크</div></div></div>'
      + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px" class="lib-grid">'
      + '<div class="card">' + (books || '<div class="mini-empty" style="padding:18px">교재가 없습니다 · 스펙관리에서 추가</div>') + '</div>'
      + '<div class="card">' + links + '</div></div></div>';
  }

  /* ---------- 렌더 ---------- */
  function renderScreen() {
    var fn = { orgs: screenOrgs, specs: screenSpecs, goals: screenGoals, library: screenLibrary }[current];
    $('#screen-' + current).innerHTML = fn();
    $$('.screen').forEach(function (s) { s.classList.toggle('on', s.id === 'screen-' + current); });
  }
  function renderAll() { renderTop(); renderSide(); renderSync(); renderScreen(); }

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
    t._tm = setTimeout(function () { t.classList.remove('on'); }, 2300);
  }

  function formModal(opt) {
    var html = '';
    var buf = [];
    function flushPair() {
      if (buf.length === 2) { html += '<div class="two">' + buf.join('') + '</div>'; buf = []; }
    }
    opt.fields.forEach(function (f) {
      var val = f.value == null ? '' : f.value;
      var inner;
      if (f.type === 'textarea') {
        inner = '<textarea name="' + f.key + '" placeholder="' + esc(f.placeholder || '') + '">' + esc(val) + '</textarea>';
      } else if (f.type === 'select') {
        inner = '<select name="' + f.key + '">' + f.options.map(function (o) {
          return '<option value="' + esc(o.v) + '"' + (String(o.v) === String(val) ? ' selected' : '') + '>' + esc(o.l) + '</option>';
        }).join('') + '</select>';
      } else if (f.type === 'checkbox') {
        inner = '<label class="checkline"><input type="checkbox" name="' + f.key + '"' + (val ? ' checked' : '') + '>'
          + '<span>' + esc(f.checkLabel || '해당') + '</span></label>';
      } else {
        var type = (f.type === 'date' || f.type === 'month' || f.type === 'number') ? f.type : 'text';
        inner = '<input type="' + type + '" name="' + f.key + '" value="' + esc(val) + '" placeholder="' + esc(f.placeholder || '') + '">';
      }
      var one = '<div class="field" data-f="' + f.key + '"' + (f.catShow ? ' data-catshow="' + esc(f.catShow) + '"' : '') + '>'
        + '<label>' + esc(f.label) + '</label>' + inner
        + (f.hint ? '<div class="hint">' + esc(f.hint) + '</div>' : '') + '</div>';
      if (f.half) { buf.push(one); flushPair(); }
      else { if (buf.length) { html += buf.join(''); buf = []; } html += one; }
    });
    if (buf.length) html += buf.join('');

    openModal('<form class="modal" id="modal-form">'
      + '<div class="modal-head"><h3>' + esc(opt.title) + '</h3>'
      + '<button type="button" class="iconbtn" data-action="close-modal" aria-label="닫기">' + icon('i-x') + '</button></div>'
      + '<div class="modal-body">' + (opt.note ? '<div class="auth-note">' + opt.note + '</div>' : '') + html + (opt.extraHtml || '') + '</div>'
      + '<div class="modal-foot"><button type="button" class="btn" data-action="close-modal">취소</button>'
      + '<button type="submit" class="btn primary">' + esc(opt.submitLabel || '저장') + '</button></div>'
      + '</form>');

    var form = $('#modal-form');
    if (opt.onReady) { try { opt.onReady(form); } catch (e) { } }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(e.target);
      var out = {};
      opt.fields.forEach(function (f) {
        out[f.key] = f.type === 'checkbox' ? !!fd.get(f.key) : (fd.get(f.key) || '');
      });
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
        + '<div class="field"><label>이메일</label><input type="email" name="email" value="" placeholder="name@example.com" autocomplete="email" required></div>'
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
  function findOwned(id) { return (C().specs || []).filter(function (s) { return s.id === id; })[0]; }
  function findEdu(id) { return (C().education || []).filter(function (s) { return s.id === id; })[0]; }
  function findAttach(id) { return findOwned(id) || findEdu(id); }
  function attachTitle(it) { return it ? (it.name || it.school || '증빙 파일') : '증빙 파일'; }
  function findCert(o, id) { return (o.certs || []).filter(function (c) { return c.id === id; })[0]; }
  function findGoal(id) { return C().goals.filter(function (g) { return g.id === id; })[0]; }

  function setTab(tab) {
    if (!TABS[tab]) return;
    current = tab;
    if (location.hash !== '#' + tab) history.replaceState(null, '', '#' + tab);
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function selectOrg(id) {
    S().selectedOrgId = id;
    openOrg = id;
    Store.save();
    renderAll();
  }
  function clearSelection() {
    S().selectedOrgId = null;
    openOrg = '';
    Store.save();
    renderAll();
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
      title: (o.placeholder ? '후보 기관 입력' : '기관 정보 수정') + ' · ' + rankOf(o, S().orgs.indexOf(o)) + '순위',
      fields: [
        { key: 'name', label: '기관명', value: o.placeholder ? '' : o.name, placeholder: '예: 한국가스공사' },
        { key: 'role', label: '직무 · 직급', value: o.placeholder ? '' : o.role, placeholder: '예: 재무·회계 일반직' },
        { key: 'note', label: '한 줄 메모 · 장단점', type: 'textarea', value: o.note, placeholder: '통근 거리, 보수, 준비 과목 겹침 등' },
        { key: 'next', label: '다음 액션', value: o.next, placeholder: '예: 2027-02 채용공고 확인' },
        { key: 'rankLabel', label: '순위 표시', value: o.rankLabel, placeholder: '예: 2-4', half: true, hint: '2-4처럼 직접 써도 됩니다' },
        { key: 'recruitUrl', label: '채용 홈페이지 URL', value: o.recruitUrl, placeholder: 'https://', hint: '기관 상세를 열면 이 주소로 가는 버튼이 보입니다' },
        { key: 'recruitNote', label: '채용 안내 메모', value: o.recruitNote, placeholder: '예: 하위 기관 채용 페이지 주소' }
      ],
      onSubmit: function (v) {
        if (!v.name.trim()) { toast('기관명을 입력해 주세요'); return false; }
        o.name = v.name.trim();
        o.role = v.role.trim();
        o.note = v.note;
        o.next = v.next;
        o.rankLabel = String(v.rankLabel || '').trim() || String(S().orgs.indexOf(o) + 1);
        var url = String(v.recruitUrl || '').trim();
        if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
        o.recruitUrl = url;
        o.recruitNote = String(v.recruitNote || '').trim();
        if (o.placeholder) {
          o.placeholder = false;
          o.sub = '';
          if (!(o.stages || []).length) o.stages = defaultStages();
        }
        Store.save();
        S().selectedOrgId = o.id;
        openOrg = o.id;
        renderAll();
        toast('저장했습니다 · 이 기관 전용 항목이 열렸습니다');
      }
    });
  }

  /* ---------- 학력 · 스펙 상세 폼 ---------- */
  var DEGREES = ['학사 졸업', '학사 졸업 예정', '전문학사', '석사', '박사', '고등학교', '기타'];
  var TALENT = [{ v: '확인 필요', l: '확인 필요 (공고 확인)' }, { v: '해당', l: '해당' }, { v: '미해당', l: '미해당' }];
  var SPEC_LABEL = {
    '자격증': { name: '자격증명', namePh: '예: 물류관리사', grade: '등급', gradePh: '예: 1급', issuer: '발급기관', issuerPh: '예: 한국산업인력공단', acquired: '취득일', expire: '만료일', number: '자격번호 (선택)', numberPh: '비워 두어도 됩니다' },
    '어학': { name: '시험명', namePh: '예: TOEIC · JLPT', grade: '점수 · 등급', gradePh: '예: 800점 / N2', issuer: '주관 기관', issuerPh: '예: ETS · JLPT', acquired: '응시 · 취득일', expire: '유효기간 만료일', number: '등록번호 (선택)', numberPh: '비워 두어도 됩니다' },
    '경력': { name: '기관 · 회사', namePh: '예: 한국철도공사', grade: '직무 · 직급', gradePh: '예: 여객전무', issuer: '소속 · 업종', issuerPh: '예: 철도 여객운송', acquired: '입사일', expire: '퇴사일', number: '사번 (선택)', numberPh: '비워 두어도 됩니다' },
    '수상·기타': { name: '명칭', namePh: '예: OO 공모전 수상', grade: '훈격 · 등급', gradePh: '예: 최우수상', issuer: '주최 · 발급처', issuerPh: '예: OO협회', acquired: '수상 · 취득일', expire: '만료일', number: '번호 (선택)', numberPh: '비워 두어도 됩니다' }
  };

  /* 순위 표시 기본값: 마지막 카드가 2-3이면 다음은 2-4 */
  function nextRankLabel() {
    var orgs = S().orgs || [];
    var last = orgs.length ? String(orgs[orgs.length - 1].rankLabel || orgs.length) : '';
    var m = last.match(/^(\d+)-(\d+)$/);
    if (m) return m[1] + '-' + (parseInt(m[2], 10) + 1);
    var n = parseInt(last, 10);
    return String(isNaN(n) ? orgs.length + 1 : n + 1);
  }

  /* 자격증 이미지: 최대 900px · JPEG 0.75로 줄여 저장합니다 */
  function shrinkImage(file, cb) {
    try {
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var MAX = 900;
          var w = img.width, h = img.height;
          var scale = Math.min(1, MAX / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
          var cv = document.createElement('canvas');
          cv.width = cw; cv.height = ch;
          var cx = cv.getContext('2d');
          cx.fillStyle = '#ffffff';
          cx.fillRect(0, 0, cw, ch);
          cx.drawImage(img, 0, 0, cw, ch);
          cb(cv.toDataURL('image/jpeg', 0.75));
        };
        img.onerror = function () { cb(''); };
        img.src = String(reader.result);
      };
      reader.onerror = function () { cb(''); };
      reader.readAsDataURL(file);
    } catch (e) { cb(''); }
  }

  function fileSafe(name, ext) {
    var base = String(name || '증빙').replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 40);
    return (base || '증빙') + ext;
  }
  function photoName(name) { return fileSafe(name, '-증빙.jpg'); }
  function kbLabel(bytes) {
    var n = +bytes || 0;
    if (!n) return '';
    return n >= 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB';
  }
  function dataUrlKb(dataUrl) { return Math.round(String(dataUrl || '').length / 1365); }
  function readDataUrl(file, cb) {
    try {
      var r = new FileReader();
      r.onload = function () { cb(String(r.result)); };
      r.onerror = function () { cb(''); };
      r.readAsDataURL(file);
    } catch (e) { cb(''); }
  }
  function isPdfFile(file) {
    return /pdf/i.test(file.type || '') || /\.pdf$/i.test(file.name || '');
  }

  /* 증빙 첨부: 이미지(자동 압축)와 PDF를 함께 보관합니다 */
  function attachInner(a) {
    var has = a.imageData || a.pdfData;
    return (a.imageData ? '<div class="photo-slot"><img class="photo-thumb" src="' + esc(a.imageData) + '" alt="첨부 이미지"></div>' : '')
      + '<div class="photo-acts">'
      + '<label class="btn sm photo-btn">' + icon('i-camera') + (has ? '파일 바꾸기' : '이미지·PDF 추가')
      + '<input type="file" accept="image/*,application/pdf,.pdf" data-attach-input hidden></label>'
      + (a.imageData ? '<button type="button" class="btn sm danger" data-attach-clear="image">' + icon('i-trash') + '이미지 빼기</button>' : '')
      + (a.pdfData ? '<button type="button" class="btn sm danger" data-attach-clear="pdf">' + icon('i-trash') + 'PDF 빼기</button>' : '')
      + (a.imageData ? '<span class="photo-size num">' + dataUrlKb(a.imageData) + 'KB</span>' : '')
      + '</div>'
      + (a.pdfData ? '<div class="pdf-badge">' + icon('i-file') + '<span>' + esc(a.pdfName || 'attach.pdf') + '</span><em class="num">' + kbLabel(a.pdfSize) + '</em></div>' : '');
  }
  function attachBlock(a) {
    return '<div class="field"><label>증빙 파일 첨부 (선택)</label>'
      + '<div class="photo-box">' + attachInner(a) + '</div>'
      + '<div class="hint">이미지는 최대 900px·JPEG로 자동 압축 · PDF는 1.5MB 이하 권장(최대 2MB) · 이 기기에 저장됩니다</div></div>';
  }
  function bindAttach(form, a) {
    function repaint() {
      var box = form.querySelector('.photo-box');
      if (!box) return;
      box.innerHTML = attachInner(a);
      bindAttach(form, a);
    }
    var inp = form.querySelector('[data-attach-input]');
    if (inp) {
      inp.addEventListener('change', function () {
        var file = inp.files && inp.files[0];
        if (!file) return;
        if (isPdfFile(file)) {
          if (file.size > 2 * 1024 * 1024) { toast('PDF는 2MB 이하만 첨부할 수 있습니다'); return; }
          readDataUrl(file, function (dataUrl) {
            if (!dataUrl) { toast('PDF를 읽지 못했습니다'); return; }
            a.pdfData = dataUrl; a.pdfName = file.name; a.pdfSize = file.size;
            repaint();
            toast('PDF를 첨부했습니다 · ' + kbLabel(file.size));
          });
        } else {
          shrinkImage(file, function (dataUrl) {
            if (!dataUrl) { toast('이미지를 읽지 못했습니다'); return; }
            a.imageData = dataUrl;
            repaint();
            toast('이미지를 첨부했습니다 · ' + dataUrlKb(dataUrl) + 'KB');
          });
        }
      });
    }
    var clr = form.querySelector('[data-attach-clear]');
    if (clr) {
      clr.addEventListener('click', function () {
        if (clr.getAttribute('data-attach-clear') === 'pdf') { a.pdfData = ''; a.pdfName = ''; a.pdfSize = 0; }
        else { a.imageData = ''; }
        repaint();
      });
    }
  }
  function attachChips(it) {
    var out = '';
    if (!it) return out;
    if (it.imageData) out += '<button class="spec-thumb" data-action="view-photo" data-id="' + it.id + '" aria-label="이미지 크게 보기"><img src="' + esc(it.imageData) + '" alt=""></button>';
    if (it.pdfData) out += '<button class="spec-pdf" data-action="view-pdf" data-id="' + it.id + '" aria-label="PDF 보기">' + icon('i-file') + '<span>PDF</span></button>';
    return out;
  }
  function attachFields(a) {
    return { imageData: a.imageData || '', pdfData: a.pdfData || '', pdfName: a.pdfName || '', pdfSize: a.pdfSize || 0 };
  }
  function saveWarn() {
    if (Store.lastWriteOk === false) toast('저장 공간이 부족해요 · 사진·PDF 크기를 줄여 주세요');
  }

  function eduModal(e) {
    var isNew = !e;
    var cur = e || {};
    var att = { imageData: cur.imageData || '', pdfData: cur.pdfData || '', pdfName: cur.pdfName || '', pdfSize: cur.pdfSize || 0 };

    formModal({
      title: isNew ? '학력 추가' : '학력 수정',
      note: '원서·자소서에 그대로 옮겨 적는 항목입니다. 모르는 칸은 비워 두고 나중에 채우세요.',
      fields: [
        { key: 'school', label: '학교명', value: cur.school, placeholder: '예: 한국교통대학교', half: true },
        { key: 'major', label: '전공 · 학과', value: cur.major, placeholder: '예: 철도경영물류학과', half: true },
        { key: 'degree', label: '학위 · 구분', type: 'select', value: cur.degree || '학사 졸업', options: DEGREES.map(function (d) { return { v: d, l: d }; }), half: true },
        { key: 'region', label: '소재지', value: cur.region, placeholder: '예: 충북 충주', half: true },
        { key: 'regionTalent', label: '지역인재 대상', type: 'select', value: cur.regionTalent || '확인 필요', options: TALENT, half: true, hint: '기관마다 기준(학교 소재지·본인 거주)이 달라 공고 확인' },
        { key: 'gpa', label: '학점', value: cur.gpa, placeholder: '예: 3.8 / 4.5', half: true },
        { key: 'start', label: '입학', value: cur.start, placeholder: 'YYYY-MM (예: 2016-03)', half: true },
        { key: 'end', label: '졸업', value: cur.end, placeholder: 'YYYY-MM (예: 2020-02)', half: true },
        { key: 'note', label: '비고', type: 'textarea', value: cur.note, placeholder: '복수전공 · 졸업논문 · 교환학생 · 편입 등' }
      ],
      extraHtml: attachBlock(att),
      onReady: function (form) { bindAttach(form, att); },
      onSubmit: function (v) {
        if (!String(v.school).trim()) { toast('학교명을 입력해 주세요'); return false; }
        var next = {
          school: String(v.school).trim(), major: String(v.major || '').trim(), degree: v.degree,
          region: String(v.region || '').trim(), regionTalent: v.regionTalent || '확인 필요',
          start: normMonth(v.start), end: normMonth(v.end), gpa: String(v.gpa || '').trim(), note: String(v.note || '').trim()
        };
        var f = attachFields(att);
        Object.keys(f).forEach(function (k) { next[k] = f[k]; });
        if (isNew) { next.id = uid('edu'); C().education.push(next); }
        else { Object.keys(next).forEach(function (k) { cur[k] = next[k]; }); }
        Store.save(); renderAll();
        toast(isNew ? '학력을 추가했습니다' : '학력을 저장했습니다');
        saveWarn();
      }
    });
  }

  function specModal(s, presetCat) {
    var isNew = !s;
    var cur = s || { cat: presetCat || '자격증' };
    var att = { imageData: cur.imageData || '', pdfData: cur.pdfData || '', pdfName: cur.pdfName || '', pdfSize: cur.pdfSize || 0 };

    formModal({
      title: isNew ? '스펙 추가' : '스펙 수정',
      submitLabel: isNew ? '추가' : '저장',
      note: '분류를 먼저 고르면 아래 항목 이름이 그 분류에 맞게 바뀝니다.',
      fields: [
        { key: 'cat', label: '분류', type: 'select', value: cur.cat, options: SPEC_CATS.map(function (c) { return { v: c, l: c }; }), half: true },
        { key: 'name', label: '명칭', value: cur.name, placeholder: '예: 물류관리사', half: true },
        { key: 'grade', label: '등급 · 점수', value: cur.grade, placeholder: '예: 1급 / 800점', half: true },
        { key: 'issuer', label: '발급 · 소속 기관', value: cur.issuer, placeholder: '예: 한국산업인력공단', half: true },
        { key: 'acquired', label: '취득일', value: cur.acquired, placeholder: 'YYYY-MM (예: 2026-05)', half: true, hint: '월 단위로 적어 주세요' },
        { key: 'expire', label: '만료일', value: cur.expire, placeholder: 'YYYY-MM (예: 2028-05)', half: true, hint: '어학 유효기간 · 경력은 퇴사일' },
        { key: 'current', label: '현재 상태', type: 'checkbox', value: cur.current, checkLabel: '지금 재직 중 (경력)', half: true, catShow: '경력' },
        { key: 'number', label: '자격 · 등록번호 (선택)', value: cur.number, half: true },
        { key: 'note', label: '비고', type: 'textarea', value: cur.note, placeholder: '가점 여부 · 활용 계획 · 준비 메모' }
      ],
      extraHtml: attachBlock(att),
      onReady: function (form) {
        bindAttach(form, att);
        var sel = form.querySelector('select[name=cat]');
        function apply(cat) {
          var t = SPEC_LABEL[cat] || SPEC_LABEL['자격증'];
          function set(key, txt, ph) {
            var w = form.querySelector('[data-f="' + key + '"]');
            if (!w) return;
            var lb = w.querySelector('label');
            if (lb) lb.textContent = txt;
            var inp = w.querySelector('input,textarea,select');
            if (inp && ph !== undefined) inp.setAttribute('placeholder', ph);
          }
          set('name', t.name, t.namePh);
          set('grade', t.grade, t.gradePh);
          set('issuer', t.issuer, t.issuerPh);
          set('acquired', t.acquired, '');
          set('expire', t.expire, '');
          set('number', t.number, t.numberPh);
          var w = form.querySelector('[data-f="current"]');
          if (w) w.hidden = cat !== '경력';
        }
        apply(sel.value);
        sel.addEventListener('change', function () { apply(sel.value); });
      },
      onSubmit: function (v) {
        if (!String(v.name).trim()) { toast('명칭을 입력해 주세요'); return false; }
        var next = {
          cat: v.cat, name: String(v.name).trim(), grade: String(v.grade || '').trim(),
          issuer: String(v.issuer || '').trim(), acquired: normMonth(v.acquired), expire: normMonth(v.expire),
          number: String(v.number || '').trim(), current: !!v.current && v.cat === '경력',
          note: String(v.note || '').trim()
        };
        var f = attachFields(att);
        Object.keys(f).forEach(function (k) { next[k] = f[k]; });
        if (isNew) { next.id = uid('sp'); C().specs.push(next); specFilter = next.cat; }
        else { Object.keys(next).forEach(function (k) { cur[k] = next[k]; }); }
        Store.save(); renderAll();
        toast(isNew ? '스펙을 추가했습니다' : '스펙을 저장했습니다');
        saveWarn();
      }
    });
  }

  /* ---------- 액션 ---------- */
  var ACTIONS = {
    'close-modal': function () { closeModal(); },
    'go-orgs': function () { setTab('orgs'); },
    'select-org': function (el) {
      var id = el.getAttribute('data-id');
      if (S().selectedOrgId === id) {
        openOrg = openOrg === id ? '' : id;
        renderAll();
      } else {
        selectOrg(id);
      }
    },
    'clear-selection': function () { clearSelection(); },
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
      openModal('<div class="modal"><div class="modal-head"><h3>' + rankOf(o, idx) + '순위 비우기</h3>'
        + '<button class="iconbtn" data-action="close-modal">' + icon('i-x') + '</button></div>'
        + '<div class="modal-body"><div class="auth-note">' + rankOf(o, idx) + '순위 후보 정보와 이 기관의 가점·자격증·교재·진도가 함께 지워지고 빈 슬롯으로 돌아갑니다.</div></div>'
        + '<div class="modal-foot"><button class="btn" data-action="close-modal">취소</button>'
        + '<button class="btn danger" data-action="confirm-delete-org" data-id="' + o.id + '">비우기</button></div></div>');
    },
    'confirm-delete-org': function (el) {
      var o = findOrg(el.getAttribute('data-id'));
      var idx = S().orgs.indexOf(o);
      if (S().selectedOrgId === o.id) S().selectedOrgId = null;
      o.placeholder = true; o.name = '후보 탐색 중'; o.sub = (S().orgs.indexOf(o) + 1) + '순위 슬롯 · 추가 가능';
      o.role = '기관명·직무를 입력해 주세요'; o.note = ''; o.next = ''; o.facts = []; o.recruitUrl = ''; o.recruitNote = '';
      o.bonus = { note: '', items: [] }; o.recSpecs = []; o.certs = []; o.books = [];
      o.curriculum = { done: {}, note: '' }; o.stages = []; o.memo = ''; o.rankLabel = String(idx + 1);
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
      toast(rankOf(o, to) + '순위로 옮겼습니다');
    },
    'add-org': function () {
      var o = {
        id: uid('org'), name: '후보 탐색 중', sub: '', role: '기관명·직무를 입력해 주세요', placeholder: true, rankLabel: nextRankLabel(),
        note: '', next: '', facts: [], recruitUrl: '', recruitNote: '', bonus: { note: '', items: [] }, recSpecs: [], certs: [], books: [],
        curriculum: { done: {}, note: '' }, stages: [], memo: ''
      };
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
    'add-bonus': function () {
      var o = activeOrg(); if (!o) return;
      formModal({
        title: o.name + ' · 가점 기준 추가',
        fields: [
          { key: 'label', label: '가점 항목', placeholder: '예: 컴퓨터활용능력 1급' },
          { key: 'points', label: '배점', type: 'number', value: 5 },
          { key: 'match', label: '내 공통 스펙에서 찾을 단어', placeholder: '예: 컴퓨터활용능력', hint: '공통 스펙 이름에 이 단어가 있으면 충족으로 계산합니다' }
        ],
        onSubmit: function (v) {
          if (!v.label.trim()) return false;
          o.bonus.items.push({ id: uid('bo'), label: v.label.trim(), points: +v.points || 0, match: v.match || v.label.trim() });
          Store.save(); renderAll(); toast('가점 기준을 추가했습니다');
        }
      });
    },
    'del-bonus': function (el) {
      var o = activeOrg(); if (!o) return;
      o.bonus.items = o.bonus.items.filter(function (x) { return x.id !== el.getAttribute('data-id'); });
      Store.save(); renderAll();
    },
    'edit-bonus-note': function () {
      var o = activeOrg(); if (!o) return;
      formModal({
        title: o.name + ' · 가점 메모',
        fields: [{ key: 'note', label: '메모', type: 'textarea', value: o.bonus.note, placeholder: '예: 어학 미반영 · 자격증 가점 없음' }],
        onSubmit: function (v) { o.bonus.note = v.note; Store.save(); renderAll(); }
      });
    },
    'add-rec': function () {
      var o = activeOrg(); if (!o) return;
      formModal({
        title: o.name + ' · 권장 스펙 추가',
        fields: [{ key: 'label', label: '자격증·스펙', placeholder: '예: 투자자산운용사' }],
        onSubmit: function (v) {
          if (!v.label.trim()) return false;
          o.recSpecs.push({ id: uid('rs'), label: v.label.trim() });
          Store.save(); renderAll();
        }
      });
    },
    'del-rec': function (el) {
      var o = activeOrg(); if (!o) return;
      o.recSpecs = o.recSpecs.filter(function (x) { return x.id !== el.getAttribute('data-id'); });
      Store.save(); renderAll();
    },
    'add-edu': function () { eduModal(null); },
    'edit-edu': function (el) { eduModal(findEdu(el.getAttribute('data-id'))); },
    'del-edu': function (el) {
      var e = findEdu(el.getAttribute('data-id'));
      if (!e) return;
      C().education = (C().education || []).filter(function (x) { return x !== e; });
      Store.save(); renderAll(); toast('학력을 삭제했습니다');
    },
    'add-spec': function () { specModal(null, specFilter === '전체' ? '자격증' : specFilter); },
    'edit-spec': function (el) { specModal(findOwned(el.getAttribute('data-id'))); },
    'del-spec': function (el) {
      var s = findOwned(el.getAttribute('data-id'));
      if (!s) return;
      C().specs = (C().specs || []).filter(function (x) { return x !== s; });
      Store.save(); renderAll(); toast('스펙을 삭제했습니다');
    },
    'filter-spec': function (el) {
      specFilter = el.getAttribute('data-cat') || '전체';
      renderScreen();
    },
    'view-photo': function (el) {
      var s = findAttach(el.getAttribute('data-id'));
      if (!s || !s.imageData) return;
      openModal('<div class="modal photo-modal">'
        + '<div class="modal-head"><h3>' + esc(attachTitle(s)) + '</h3>'
        + '<button class="iconbtn" data-action="close-modal" aria-label="닫기">' + icon('i-x') + '</button></div>'
        + '<div class="modal-body"><img class="photo-full" src="' + esc(s.imageData) + '" alt="' + esc(attachTitle(s)) + ' 이미지"></div>'
        + '<div class="modal-foot" style="flex-wrap:wrap">'
        + '<button class="btn danger" data-action="del-photo" data-id="' + s.id + '">' + icon('i-trash') + '이미지 삭제</button>'
        + '<a class="btn" href="' + esc(s.imageData) + '" download="' + esc(photoName(attachTitle(s))) + '">' + icon('i-download') + '이미지 다운로드</a>'
        + '<button class="btn primary" data-action="close-modal">닫기</button></div></div>');
    },
    'del-photo': function (el) {
      var s = findAttach(el.getAttribute('data-id'));
      if (!s) return;
      s.imageData = '';
      Store.save(); closeModal(); renderAll(); toast('이미지를 삭제했습니다');
    },
    'view-pdf': function (el) {
      var s = findAttach(el.getAttribute('data-id'));
      if (!s || !s.pdfData) return;
      var fname = s.pdfName || 'attach.pdf';
      openModal('<div class="modal photo-modal">'
        + '<div class="modal-head"><h3>' + esc(attachTitle(s)) + '</h3>'
        + '<button class="iconbtn" data-action="close-modal" aria-label="닫기">' + icon('i-x') + '</button></div>'
        + '<div class="modal-body">'
        + '<div class="pdf-head">' + icon('i-file') + '<span class="pdf-name">' + esc(fname) + '</span><em class="num">' + kbLabel(s.pdfSize) + '</em></div>'
        + '<iframe class="pdf-frame" src="' + esc(s.pdfData) + '" title="PDF 미리보기"></iframe>'
        + '<div class="hintline">미리보기가 보이지 않으면 아래 다운로드로 저장해서 열어 주세요.</div>'
        + '</div>'
        + '<div class="modal-foot" style="flex-wrap:wrap">'
        + '<button class="btn danger" data-action="del-pdf" data-id="' + s.id + '">' + icon('i-trash') + 'PDF 삭제</button>'
        + '<a class="btn" href="' + esc(s.pdfData) + '" download="' + esc(fname) + '">' + icon('i-download') + 'PDF 다운로드</a>'
        + '<button class="btn primary" data-action="close-modal">닫기</button></div></div>');
    },
    'del-pdf': function (el) {
      var s = findAttach(el.getAttribute('data-id'));
      if (!s) return;
      s.pdfData = ''; s.pdfName = ''; s.pdfSize = 0;
      Store.save(); closeModal(); renderAll(); toast('PDF를 삭제했습니다');
    },
    'cycle-cert': function (el) {
      var o = activeOrg(); if (!o) return;
      var c = findCert(o, el.getAttribute('data-id'));
      var list = ['준비 중', '접수 예정', '접수 완료', '응시 완료', '취득'];
      c.status = list[(list.indexOf(c.status) + 1) % list.length];
      Store.save(); renderAll(); toast(c.name + ' · ' + c.status);
    },
    'edit-cert': function (el) {
      var o = activeOrg(); if (!o) return;
      var c = findCert(o, el.getAttribute('data-id'));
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
        onSubmit: function (v) { Object.keys(v).forEach(function (k) { c[k] = v[k]; }); Store.save(); renderAll(); }
      });
    },
    'del-cert': function (el) {
      var o = activeOrg(); if (!o) return;
      o.certs = o.certs.filter(function (x) { return x.id !== el.getAttribute('data-id'); });
      Store.save(); renderAll();
    },
    'add-book': function () {
      var o = activeOrg(); if (!o) return;
      formModal({
        title: o.name + ' · 교재 추가',
        fields: [
          { key: 'title', label: '교재명', placeholder: '예: 공기업 객관식 재무회계' },
          { key: 'edition', label: '판·개정', placeholder: '예: 제3판' },
          { key: 'subject', label: '과목', placeholder: '예: 재무회계' }
        ],
        onSubmit: function (v) {
          if (!v.title.trim()) return false;
          o.books.push({ id: uid('b'), title: v.title.trim(), edition: v.edition, subject: v.subject || '기타', progress: 0 });
          Store.save(); renderAll(); toast('교재를 추가했습니다');
        }
      });
    },
    'edit-book': function (el) {
      var o = activeOrg(); if (!o) return;
      var b = (o.books || []).filter(function (x) { return x.id === el.getAttribute('data-id'); })[0];
      if (!b) return;
      formModal({
        title: '교재 수정',
        fields: [
          { key: 'title', label: '교재명', value: b.title },
          { key: 'edition', label: '판·개정', value: b.edition },
          { key: 'subject', label: '과목', value: b.subject }
        ],
        onSubmit: function (v) {
          b.title = v.title.trim(); b.edition = v.edition; b.subject = v.subject;
          Store.save(); renderAll();
        }
      });
    },
    'del-book': function (el) {
      var o = activeOrg(); if (!o) return;
      o.books = o.books.filter(function (x) { return x.id !== el.getAttribute('data-id'); });
      Store.save(); renderAll();
    },
    'add-cert': function () {
      var o = activeOrg(); if (!o) return;
      formModal({
        title: o.name + ' · 목표 자격증 추가',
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
          o.certs.push({ id: uid('c'), name: v.name.trim(), round: v.round, exam: v.exam, applyFrom: v.applyFrom, applyTo: v.applyTo, role: v.role, status: '준비 중' });
          Store.save(); renderAll(); toast('자격증을 추가했습니다');
        }
      });
    },
    'add-goal': function () {
      formModal({
        title: '목표 추가',
        fields: [
          { key: 'title', label: '목표', placeholder: '예: 자소서 초안 작성' },
          { key: 'cat', label: '분류', placeholder: '진로 / 수익 / 공부 / 가족' },
          { key: 'status', label: '현재 상태', placeholder: '예: 준비 중' },
          { key: 'progress', label: '진행률 (%)', type: 'number', value: 0 },
          { key: 'next', label: '다음 액션', type: 'textarea' },
          { key: 'link', label: '링크 (선택)', placeholder: 'https://' }
        ],
        onSubmit: function (v) {
          if (!v.title.trim()) return false;
          C().goals.push({ id: uid('g'), title: v.title.trim(), cat: v.cat || '기타', status: v.status || '준비 중', progress: Math.max(0, Math.min(100, +v.progress || 0)), next: v.next, link: v.link });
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
      C().goals = C().goals.filter(function (x) { return x !== g; });
      Store.save(); renderAll();
    },
    'toggle-week': function (el) {
      var o = activeOrg(); if (!o) return;
      var no = el.getAttribute('data-no');
      var d = o.curriculum.done;
      var rec = d[no] || {};
      rec.done = !rec.done;
      if (rec.done) { rec.doneAt = ymd(today0()); rec.r1 = false; rec.rM = false; }
      else { rec.doneAt = ''; rec.r1 = false; rec.rM = false; }
      d[no] = rec;
      Store.save(); renderAll();
    },
    'toggle-review': function (el) {
      var o = activeOrg(); if (!o) return;
      var no = el.getAttribute('data-no'), kind = el.getAttribute('data-kind');
      if (!o.curriculum.done[no]) return;
      o.curriculum.done[no][kind] = !o.curriculum.done[no][kind];
      Store.save(); renderAll();
    },
    'sync': function () { syncModal(); },
    'sync-now': function () {
      Store.pull().then(function (ok) {
        renderAll(); toast(ok ? '동기화했습니다' : '동기화하지 못했습니다');
        if (Store.signedIn) syncModal();
      });
    },
    'signout': function () {
      Store.signOut().then(function () { closeModal(); renderAll(); toast('로그아웃했습니다 · 이 기기에 저장'); });
    },
    'reset-local': function () {
      openModal('<div class="modal"><div class="modal-head"><h3>초기 데이터로 되돌리기</h3>'
        + '<button class="iconbtn" data-action="close-modal">' + icon('i-x') + '</button></div>'
        + '<div class="modal-body"><div class="auth-note">이 기기의 수정 내역이 모두 사라지고 처음 화면으로 돌아갑니다. 로그인 상태라면 서버 데이터는 그대로 남습니다.</div></div>'
        + '<div class="modal-foot"><button class="btn" data-action="close-modal">취소</button>'
        + '<button class="btn danger" data-action="confirm-reset">되돌리기</button></div></div>');
    },
    'confirm-reset': function () { Store.resetLocal(); closeModal(); renderAll(); toast('처음 상태로 되돌렸습니다'); }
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
      var o = activeOrg(); if (!o) return;
      var b = (o.books || []).filter(function (x) { return x.id === t.getAttribute('data-book'); })[0];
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
  openOrg = S().selectedOrgId || '';
  renderAll();
  if (Store.signedIn) { Store.pull().then(function () { renderAll(); }); }
})();
