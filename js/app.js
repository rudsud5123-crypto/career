/* ============================================================================
   진로계획 — 화면 렌더링과 상호작용 (v5 · 7개 탭)
   ① 목표기관 ② 스펙관리(가점) ③ 자소서 ④ 필기(NCS/전공) ⑤ 면접 ⑥ 장기목표 ⑦ 자료실
   ========================================================================== */
(function () {
  'use strict';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function S() { return Store.state; }
  function C() { return S().common; }
  function LIB() { return (C().library = C().library || { announcements: [], sites: [], materials: [] }); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid(p) { return (p || 'x') + Math.random().toString(36).slice(2, 8); }
  function rankOf(o, i) { return (o && o.rankLabel) ? String(o.rankLabel) : String(i + 1); }
  function cc(s) { return Array.from(String(s == null ? '' : s)).length; }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }

  /* ---------- 배경 테마 (v20261220a) — 이 기기에만 저장 ---------- */
  var THEME_KEY = 'career.theme';
  var THEMES = [
    { id: 'sky', name: '모닝 스카이', desc: '맑은 하늘빛과 포근한 구름', meta: '#2B76CF' },
    { id: 'cream', name: '퓨어 크림', desc: '따뜻한 크림과 부드러운 베이지', meta: '#B2633C' },
    { id: 'lavender', name: '라벤더 브리즈', desc: '은은한 라벤더와 핑크빛 바람', meta: '#6B55D4' },
    { id: 'mint', name: '포레스트 민트', desc: '잔디밭처럼 싱그러운 초록', meta: '#23875E' },
    { id: 'night', name: '로파이 밤하늘', desc: '차분하게 집중이 잘 되는 다크모드', meta: '#131A32', wide: true }
  ];
  function themeFind(id) { return THEMES.filter(function (t) { return t.id === id; })[0] || THEMES[0]; }
  function currentTheme() {
    var t = document.documentElement.getAttribute('data-theme');
    try { t = localStorage.getItem(THEME_KEY) || t; } catch (e) { }
    return themeFind(t).id;
  }
  function applyTheme(id) {
    var t = themeFind(id || currentTheme());
    document.documentElement.setAttribute('data-theme', t.id);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', t.meta);
    try { localStorage.setItem(THEME_KEY, t.id); } catch (e) { }
    return t.id;
  }
  function themeModal() {
    var cur = currentTheme();
    var cards = THEMES.map(function (t) {
      var on = t.id === cur;
      return '<button type="button" class="theme-card' + (on ? ' on' : '') + (t.wide ? ' wide' : '') + '" data-action="set-theme" data-theme="' + t.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">'
        + '<span class="theme-prev" data-t="' + t.id + '"><i class="tp-pill"></i><i class="tp-dot"></i><span class="tp-card"></span><span class="tp-card tp-2"></span></span>'
        + '<span class="theme-meta"><span class="theme-txt"><b>' + esc(t.name) + '</b><em>' + esc(t.desc) + '</em></span>'
        + '<span class="theme-check">' + icon('i-check') + '</span></span></button>';
    }).join('');
    openModal('<div class="modal theme-modal">'
      + '<div class="modal-head"><h3>배경 테마</h3>'
      + '<button type="button" class="iconbtn" data-action="close-modal" aria-label="닫기">' + icon('i-x') + '</button></div>'
      + '<div class="modal-body">'
      + '<div class="theme-grid">' + cards + '</div>'
      + '<div class="theme-hint">마음에 드는 분위기를 골라 보세요. 고른 테마는 이 기기에만 저장되고, 폰·아이패드·PC에서 각각 따로 바꿀 수 있어요.</div>'
      + '</div>'
      + '<div class="modal-foot"><button type="button" class="btn" data-action="close-modal">닫기</button></div>'
      + '</div>');
    var root = $('#modal-root');
    var sel = root ? root.querySelector('.theme-card.on') : null;
    if (sel) setTimeout(function () { try { sel.focus(); } catch (e) { } }, 60);
  }
  applyTheme(currentTheme());

  var TABS = [
    { key: 'orgs', title: '목표 기관', side: '목표 기관', tab: '목표기관', icon: 'i-target',
      sub: '기관 순위 · 상세 채용정보 · 전형 체크리스트' },
    { key: 'specs', title: '스펙관리 (가점)', side: '스펙관리 (가점)', tab: '스펙', icon: 'i-chart',
      sub: '학력·자격증·어학·경력·수상 상세 + 선택한 기관의 서류 가점' },
    { key: 'letters', title: '자소서', side: '자소서', tab: '자소서', icon: 'i-pencil',
      sub: '기관별 문항·글자수·초안·작성 상태 + 공통 경험 은행' },
    { key: 'exam', title: '필기 (NCS/전공)', side: '필기 (NCS/전공)', tab: '필기', icon: 'i-book',
      sub: '기관별 시험 구성(NCS 영역·전공 과목)과 교재·인강·회독 진도' },
    { key: 'studyroom', title: '공부방', side: '공부방', tab: '공부방', icon: 'i-notebook',
      sub: 'S펜 필기 노트 · PDF 주석 · AI 질문과 메모를 한 화면에서' },
    { key: 'interview', title: '면접', side: '면접', tab: '면접', icon: 'i-mic',
      sub: '전형별 예상 질문 · 핵심 답변 · 모의 연습 체크' },
    { key: 'goals', title: '장기 목표', side: '장기 목표', tab: '장기', icon: 'i-flag',
      sub: '진로·부업·일본어·복직까지 한눈에' },
    { key: 'library', title: '자료실', side: '자료실', tab: '자료실', icon: 'i-folder',
      sub: '코라드 심화교재 PDF 1~5권 · 계획 PDF 2종, 공고문 링크·메모, 유용한 사이트, 개인 학습 자료' }
  ];
  var TABMAP = {};
  TABS.forEach(function (t) { TABMAP[t.key] = t; });

  /* 인생계획 모드의 구역 */
  var LIFE_NAV = [
    { key: 'diary', label: '아기 성장일기', tab: '성장일기', icon: 'i-camera' },
    { key: 'mandala', label: '2027 만다라트', tab: '만다라트', icon: 'i-grid' },
    { key: 'disaster', label: '재난대비 64', tab: '재난대비', icon: 'i-shield' },
    { key: 'timeline', label: '생애 타임라인', tab: '타임라인', icon: 'i-clock' },
    { key: 'areas', label: '분야 대시보드', tab: '분야카드', icon: 'i-chart' },
    { key: 'savings', label: '저축 대시보드', tab: '저축', icon: 'i-wallet' },
    { key: 'child', label: '아이 성장', tab: '아이성장', icon: 'i-sprout' },
    { key: 'age100', label: '가족 100세표', tab: '100세표', icon: 'i-user' },
    { key: 'mind', label: '마음 기록', tab: '마음기록', icon: 'i-pencil' }
  ];
  /* 지식도감 모드의 구역 (지식도감 화면 안의 7탭 + 영유아 응급 가이드) */
  var KNOW_NAV = [
    { key: 'notes', label: '도감 161', tab: '도감', icon: 'i-book' },
    { key: 'cards', label: '용어 60', tab: '용어', icon: 'i-star' },
    { key: 'people', label: '위인 100', tab: '위인', icon: 'i-user' },
    { key: 'arts', label: '명작 100', tab: '명작', icon: 'i-palette' },
    { key: 'idioms', label: '명언 100', tab: '명언', icon: 'i-flag' },
    { key: 'curriculum', label: '교과과정 100', tab: '교과', icon: 'i-cap' },
    { key: 'more', label: '더보기+ 390', tab: '더보기', icon: 'i-grid' },
    { key: 'emergency', label: '응급 · 재난 매뉴얼', tab: '응급·재난', icon: 'i-shield' }
  ];
  function normKnow(k) {
    k = String(k || '');
    if (k === 'quiz') return 'cards';
    if (k === 'emergency') return 'emergency';
    return KNOW_NAV.some(function (t) { return t.key === k; }) ? k : 'notes';
  }
  var mode = 'home';
  var knowledgeTab = 'notes';
  var knowledgeHub = false;   /* 지식도감 허브(탭해서 들어가기) 상태 */
  var lifeSection = 'hub';    /* 'hub' | diary | mandala | disaster | timeline | areas | savings | child | age100 | mind */
  var ageFilter = 'all';
  var ageTimer = null;
  var mindFilter = 'all';
  var mindQuery = '';
  var mindDraft = null;

  var current = 'hub';        /* 'hub' | orgs | specs | letters | exam | studyroom | interview | goals | library */
  var openOrg = '';
  var memoTimer = null;
  var studyMemoTimer = null;
  var specFilter = '전체';
  var letterFilter = '전체';

  /* ---------- 날짜 ---------- */
  function ymd(d) {
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function parseDay(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function today0() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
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
  function stagePct(o) { return pctOf(orgItems(o)); }
  function booksAvg(o) {
    var b = (o && o.books) || [];
    if (!b.length) return 0;
    return Math.round(b.reduce(function (a, x) { return a + num(x.progress); }, 0) / b.length);
  }
  function roundsAvg(o) {
    var b = (o && o.books) || [];
    if (!b.length) return 0;
    var sum = b.reduce(function (a, x) { return a + (num(x.target) ? num(x.rounds) / num(x.target) : 0); }, 0);
    return Math.round(sum / b.length * 100);
  }
  function letters(o) { return (o && o.letters) || []; }
  function lettersDone(o) { return letters(o).filter(function (l) { return l.status === '완료'; }).length; }
  function lettersPct(o) {
    var n = letters(o).length;
    return n ? Math.round(lettersDone(o) / n * 100) : 0;
  }
  function questions(o) { return (o && o.questions) || []; }
  function qDone(o) { return questions(o).filter(function (q) { return q.done; }).length; }
  function qPct(o) {
    var n = questions(o).length;
    return n ? Math.round(qDone(o) / n * 100) : 0;
  }
  function partsStats(o) {
    var p = (o && o.exam && o.exam.parts) || [];
    var ncs = 0, major = 0, etc = 0;
    p.forEach(function (x) {
      var q = num(x.q);
      if (x.kind === 'NCS') ncs += q;
      else if (x.kind === '전공') major += q;
      else etc += q;
    });
    return { count: p.length, ncs: ncs, major: major, etc: etc };
  }
  /* 준비도 = 전형 체크 · 필기 교재 · 자소서 완료 · 면접 연습의 평균(있는 항목만) */
  function orgProgress(o) {
    if (!o) return 0;
    var parts = [];
    if (orgItems(o).length) parts.push(stagePct(o));
    if ((o.books || []).length) parts.push(booksAvg(o));
    if (letters(o).length) parts.push(lettersPct(o));
    if (questions(o).length) parts.push(qPct(o));
    if (!parts.length) return 0;
    return Math.round(parts.reduce(function (a, b) { return a + b; }, 0) / parts.length);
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
      total += num(it.points);
      if (hit) earned += num(it.points);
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
  function bar(pct, cls) { return '<span class="bar ' + (cls || '') + '"><i style="width:' + Math.max(0, Math.min(100, Math.round(pct))) + '%"></i></span>'; }
  function badgeKind(s) {
    s = String(s || '');
    if (/완료|취득/.test(s)) return 'green';
    if (/선택됨/.test(s)) return 'teal';
    if (/예정|옵션|탐색|미작성/.test(s)) return 'amber';
    if (/진행|준비|운영|유지|작성중/.test(s)) return 'teal';
    return 'gray';
  }
  function badge(s) { return '<span class="badge ' + badgeKind(s) + '">' + esc(s) + '</span>'; }
  function gate(title, desc, tab) {
    return '<div class="card gate"><div class="gate-ico">' + icon('i-target') + '</div>'
      + '<div class="gate-t"><b>' + esc(title) + '</b><span>' + esc(desc) + '</span></div>'
      + '<button class="btn primary" data-action="' + (tab ? 'go-tab" data-to="' + tab : 'go-orgs') + '">'
      + (tab ? '이 탭에서 기관 바꾸기' : '기관 선택하기') + '</button></div>';
  }
  function orgScope(o) {
    return '<div class="org-scope">' + icon('i-target') + '<b>' + esc(o.name) + '</b><span>' + esc(o.role) + '</span>'
      + '<span class="chip blue">준비도 <b class="num">' + orgProgress(o) + '%</b></span></div>';
  }
  function emptyRow(text) { return '<div class="mini-empty" style="padding:18px">' + esc(text) + '</div>'; }

  /* ---------- 상단 ---------- */
  function renderModeSwitch() {
    /* v20261229a — 상단 3모드 스위치 대신 홈 허브(카드 3개: 1 인생계획 · 2 진로계획 · 3 지식도감)와
       화면 안의 ← 홈으로 / ← 허브 버튼으로 이동합니다. 기존 컨테이너는 비워 둡니다. */
    var a = $('#side-mode'), b = $('#top-mode');
    if (a) a.innerHTML = '';
    if (b) b.innerHTML = '';
  }

  /* ---------- 허브 도우미 (v20261229a) ---------- */
  function isHub() {
    if (mode === 'home') return true;
    if (mode === 'life') return lifeSection === 'hub';
    if (mode === 'career') return current === 'hub';
    if (mode === 'knowledge') return knowledgeHub;
    return false;
  }
  function modeLabel(m) {
    m = m || mode;
    return m === 'life' ? '인생계획' : (m === 'career' ? '진로계획' : (m === 'knowledge' ? '지식도감' : '홈'));
  }
  function sectionLabel() {
    if (mode === 'life') {
      var l = LIFE_NAV.filter(function (x) { return x.key === lifeSection; })[0];
      return l ? l.label : '인생계획';
    }
    if (mode === 'career') {
      var c = TABMAP[current];
      return c ? c.title : '진로계획';
    }
    if (mode === 'knowledge') {
      var k = KNOW_NAV.filter(function (x) { return x.key === knowledgeTab; })[0];
      return k ? k.label : '지식도감';
    }
    return '';
  }
  function renderBackRow() {
    var el = $('#tb-backrow');
    if (!el) return;
    if (mode === 'home') { el.innerHTML = ''; el.hidden = true; return; }
    el.hidden = false;
    var hub = isHub();
    var mLabel = modeLabel();
    var html = '<button type="button" class="backbtn" data-action="go-home">← 홈으로</button>';
    if (hub) {
      html += '<span class="backcrumb"><b>' + esc(mLabel) + '</b> · 카드를 눌러 들어가요</span>';
    } else {
      html += '<button type="button" class="backbtn soft" data-action="go-hub">← ' + esc(mLabel) + '</button>'
        + '<span class="backcrumb"><b>' + esc(sectionLabel()) + '</b></span>';
    }
    el.innerHTML = html;
  }

  function renderNav() {
    renderModeSwitch();
    if (mode === 'home') {
      $('#side-nav').innerHTML = '';
      $('#tabbar').innerHTML = '';
      return;
    }
    if (mode === 'knowledge') {
      $('#side-nav').innerHTML = '<button class="side-item side-home-item" data-action="go-home">' + icon('i-bulb') + '<span class="side-label">홈으로</span></button>'
        + KNOW_NAV.map(function (t) {
          return '<button class="side-item' + (knowledgeTab === t.key ? ' on' : '') + '" data-know="' + t.key + '">' + icon(t.icon)
            + '<span class="side-label">' + esc(t.label) + '</span></button>';
        }).join('');
      $('#tabbar').innerHTML = '<div class="tabrow">' + KNOW_NAV.map(function (t) {
        return '<button class="tab' + (knowledgeTab === t.key ? ' on' : '') + '" data-know="' + t.key + '">' + icon(t.icon)
          + '<span>' + esc(t.tab) + '</span></button>';
      }).join('') + '</div>';
      setTimeout(updateTabFade, 0);
      return;
    }
    if (mode === 'life') {
      $('#side-nav').innerHTML = '<button class="side-item side-home-item" data-action="go-home">' + icon('i-bulb') + '<span class="side-label">홈으로</span></button>'
        + LIFE_NAV.map(function (t) {
          return '<button class="side-item' + (lifeSection === t.key ? ' on' : '') + '" data-life="' + t.key + '">' + icon(t.icon)
            + '<span class="side-label">' + esc(t.label) + '</span></button>';
        }).join('');
      /* 폰 하단 탭 — 한 줄(스크롤)로 유지해서 세로 화면을 덜 차지합니다 */
      $('#tabbar').innerHTML = '<div class="tabrow">' + LIFE_NAV.map(function (t) {
        return '<button class="tab' + (lifeSection === t.key ? ' on' : '') + '" data-life="' + t.key + '">' + icon(t.icon)
          + '<span>' + esc(t.tab) + '</span></button>';
      }).join('') + '</div>';
      setTimeout(updateTabFade, 0);
      return;
    }
    $('#side-nav').innerHTML = '<button class="side-item side-home-item" data-action="go-home">' + icon('i-bulb') + '<span class="side-label">홈으로</span></button>'
      + TABS.map(function (t) {
        return '<button class="side-item' + (current === t.key ? ' on' : '') + '" data-tab="' + t.key + '">' + icon(t.icon)
          + '<span class="side-label">' + esc(t.side) + '</span></button>';
      }).join('');

    $('#tabbar').innerHTML = '<div class="tabrow">' + TABS.map(function (t) {
      return '<button class="tab' + (current === t.key ? ' on' : '') + '" data-tab="' + t.key + '">' + icon(t.icon) + '<span>' + esc(t.tab) + '</span></button>';
    }).join('') + '</div>';
    setTimeout(updateTabFade, 0);
  }

  function renderTop() {
    if (mode === 'home') {
      $('#tb-kicker').textContent = 'MY ROADMAP';
      $('#tb-title').textContent = '나의 로드맵';
      $('#tb-sub').textContent = '인생계획 · 진로계획 · 지식도감 — 들어가고 싶은 곳을 눌러요';
      var nd = new Date();
      var wd = ['일', '월', '화', '수', '목', '금', '토'][nd.getDay()];
      $('#tb-dday').innerHTML = '<span>오늘</span><b>' + (nd.getMonth() + 1) + '.' + nd.getDate() + ' ' + wd + '</b>';
      $('#orgbar').innerHTML = '';
      $('#orgbar').style.display = 'none';
      return;
    }
    if (mode === 'knowledge') {
      $('#tb-kicker').textContent = 'KNOWLEDGE';
      $('#tb-title').textContent = '지식도감';
      $('#tb-sub').textContent = knowledgeHub
        ? '카드를 눌러 들어가요 · 1,011항목 도감·용어·위인·명작·명언·교과·더보기 + 🚨 응급 · 🛡️ 재난 매뉴얼'
        : '1,011항목 · 도감·용어·위인·명작·명언·교과과정·더보기 + 🚨 응급 · 🛡️ 재난 매뉴얼';
      $('#tb-dday').innerHTML = '<span>총 항목</span><b>1,011</b>';
      $('#orgbar').innerHTML = '';
      $('#orgbar').style.display = 'none';
      $$('[data-know]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-know') === knowledgeTab); });
      return;
    }
    if (mode === 'life') {
      $('#tb-kicker').textContent = 'LIFE PLAN';
      $('#tb-title').textContent = '인생계획';
      $('#tb-sub').textContent = lifeSection === 'hub'
        ? '카드를 눌러 들어가요 · 아기 성장일기 · 만다라트 · 재난대비 · 저축 · 아이 성장 · 마음 기록'
        : '아기 성장일기 · 만다라트 · 재난대비 · 생애 타임라인 · 분야별 목표 · 저축 · 아이 성장 · 마음 기록';
      var nm = nextMilestone();
      $('#tb-dday').innerHTML = nm
        ? '<span>' + esc(nm.title) + '</span><b>' + esc(nm.when) + '</b>'
        : '<span>마일스톤</span><b>—</b>';
      $('#orgbar').innerHTML = '';
      $('#orgbar').style.display = 'none';
      $$('[data-life]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-life') === lifeSection); });
      return;
    }
    $('#tb-kicker').textContent = 'CAREER PLAN';
    if (current === 'hub') {
      $('#tb-title').textContent = '진로계획';
      $('#tb-sub').textContent = '카드를 눌러 들어가요 · 목표 기관 · 스펙 · 자소서 · 필기 · 공부방 · 면접 · 장기목표 · 자료실';
      var oh = activeOrg(), nch = nextCert(oh);
      if (oh && nch) $('#tb-dday').innerHTML = '<span>' + esc(nch.c.name) + '</span><b>' + ddayLabel(nch.n) + '</b>';
      else if (oh) $('#tb-dday').innerHTML = '<span>' + esc(oh.name) + '</span><b>진행 중</b>';
      else $('#tb-dday').innerHTML = '<span>기관 미선택</span><b>—</b>';
      $('#orgbar').innerHTML = '';
      $('#orgbar').style.display = 'none';
      return;
    }
    $('#orgbar').style.display = '';
    var t = TABMAP[current];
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
    if (mode === 'knowledge') {
      var ks = (window.CAREER_KNOWLEDGE && window.CAREER_KNOWLEDGE.stats) ? window.CAREER_KNOWLEDGE.stats() : { read: 0, total: 161, bm: 0 };
      var kp = ks.total ? Math.round(ks.read / ks.total * 100) : 0;
      $('#side-pct').textContent = kp;
      $('#side-bar').style.width = kp + '%';
      $('#side-detail').textContent = '도감 ' + ks.read + '/' + ks.total + '편 · 북마크 ' + ks.bm + ' · 항목 1,011';
      return;
    }
    if (mode === 'life') {
      var lp = lifePct();
      $('#side-pct').textContent = lp;
      $('#side-bar').style.width = lp + '%';
      $('#side-detail').textContent = '마일스톤 ' + (L().milestones || []).length + ' · 분야 ' + (L().areas || []).length + '개';
      return;
    }
    var o = activeOrg();
    var pct = o ? orgProgress(o) : 0;
    $('#side-pct').textContent = o ? pct : '—';
    $('#side-bar').style.width = pct + '%';
    var bits = [];
    if (o) {
      if (letters(o).length) bits.push('자소서 ' + lettersDone(o) + '/' + letters(o).length);
      if ((o.books || []).length) bits.push('필기 ' + booksAvg(o) + '%');
      if (questions(o).length) bits.push('면접 ' + qDone(o) + '/' + questions(o).length);
    }
    $('#side-detail').textContent = o
      ? (bits.join(' · ') || '준비 항목을 채워 보세요')
      : '기관을 선택하면 준비도가 표시됩니다';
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
        + '<div class="s">선택한 기관의 가점·자소서·필기·면접만 표시됩니다</div></div>'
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
    var ll = letters(o), dn = lettersDone(o);
    var writing = ll.filter(function (l) { return l.status === '작성중'; }).length;
    return '<div class="kpis">'
      + '<div class="kpi hero"><div class="k">' + icon('i-clock') + '다음 시험</div>'
      + '<div class="v">' + (nc ? ddayLabel(nc.n) : '—') + '</div>'
      + '<div class="s">' + (nc ? esc(nc.c.name) + ' · ' + dots(nc.c.exam) : '자격증 일정을 입력해 주세요') + '</div></div>'
      + '<div class="kpi"><div class="k">' + icon('i-pencil') + '자소서</div>'
      + '<div class="v">' + dn + '<small> / ' + ll.length + '문항</small></div>'
      + '<div class="s">작성중 ' + writing + ' · 미작성 ' + (ll.length - dn - writing) + '</div></div>'
      + '<div class="kpi"><div class="k">' + icon('i-book') + '필기 교재 진도</div>'
      + '<div class="v">' + booksAvg(o) + '<small>%</small></div>'
      + '<div class="s">교재·인강 ' + (o.books || []).length + '개 평균 · 회독 ' + roundsAvg(o) + '%</div></div>'
      + '<div class="kpi"><div class="k">' + icon('i-star') + '서류 가점</div>'
      + '<div class="v">' + b.earned + '<small> / ' + b.total + '점</small></div>'
      + '<div class="s">' + (b.total === 0 ? '가점 기준 미입력' : (b.earned >= b.total ? '만점 확보' : '미충족 항목 확인')) + '</div></div>'
      + '</div>';
  }

  /* ---------- 기관 카드 ---------- */
  function prepStrip(o) {
    function cell(to, label, txt, pct) {
      return '<button class="prep" data-action="go-tab" data-to="' + to + '">'
        + '<span class="pl">' + label + '</span><b class="num">' + esc(txt) + '</b>' + bar(pct, 'thin') + '</button>';
    }
    var ll = letters(o);
    return '<div class="prep-strip">'
      + cell('letters', '자소서', ll.length ? lettersDone(o) + '/' + ll.length : '—', lettersPct(o))
      + cell('exam', '필기', (o.books || []).length ? booksAvg(o) + '%' : '—', booksAvg(o))
      + cell('interview', '면접', questions(o).length ? qDone(o) + '/' + questions(o).length : '—', qPct(o))
      + '</div>';
  }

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

  function orgBody(o, i) {
    if (o.placeholder) {
      return '<div class="empty-org">' + (i + 1) + '순위 후보를 아직 정하지 않았습니다.<br>기관명·직무·장단점을 넣고 선택하면, 이 기관 전용 자소서·필기·면접 칸이 따로 만들어집니다.</div>'
        + '<div class="org-foot"><span class="nextline">' + icon('i-target') + '준비 과목이 겹치는 기관 위주로 후보를 추천합니다</span>'
        + '<span style="display:flex;gap:6px"><button class="btn" data-action="edit-org" data-id="' + o.id + '">' + icon('i-edit') + '정보 입력</button>'
        + (i > 0 ? '<button class="btn danger" data-action="delete-org" data-id="' + o.id + '">' + icon('i-trash') + '비우기</button>' : '') + '</span></div>';
    }
    var facts = (o.facts || []).map(function (f) {
      return '<div class="fact"><div class="k">' + esc(f.k) + '</div><div class="v">' + esc(f.v) + '</div></div>';
    }).join('');
    var stages = (o.stages || []).map(function (st, si) { return stageBlock(o, st, si); }).join('');
    var recruit = o.recruitUrl
      ? '<div class="recruit-row">'
      + '<a class="btn primary recruit" href="' + esc(o.recruitUrl) + '" target="_blank" rel="noopener noreferrer">' + icon('i-external') + '채용 홈페이지 바로가기</a>'
      + (o.recruitNote ? '<span class="recruit-note">' + esc(o.recruitNote) + '</span>' : '')
      + '</div>'
      : '';
    return recruit
      + '<div class="facts">' + (facts || '<div class="fact"><div class="k">기본 정보</div><div class="v">정보를 입력해 주세요</div></div>') + '</div>'
      + prepStrip(o)
      + '<div class="detail-grid">'
      + '<div class="subcard"><div class="subhead"><h4>전형 단계 체크리스트</h4><span class="chip green">' + (o.stages || []).length + '단계</span></div>' + stages + '</div>'
      + '<div class="subcard"><div class="subhead"><h4>개인 메모</h4><span class="chip line">자동 저장</span></div>'
      + '<textarea class="memo" data-memo="' + o.id + '" placeholder="이 기관에 대해 기억할 점, 장단점, 면접 소재…">' + esc(o.memo || '') + '</textarea>'
      + '<div class="nextline" style="margin-top:12px">' + icon('i-flag') + '<span>다음 액션 <b>' + esc(o.next || '미정') + '</b></span></div>'
      + (o.note ? '<div class="hintline">' + esc(o.note) + '</div>' : '')
      + '</div></div>'
      + '<div class="org-foot"><span class="nextline">' + icon('i-target') + '체크·진도·자소서가 기관별로 따로 저장됩니다</span>'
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
      + '<div class="sec-desc">기관을 누르면 선택되고, 그 기관의 채용정보와 전형 체크리스트가 펼쳐집니다</div></div>'
      + '<div class="sec-actions"><button class="btn" data-action="add-org">' + icon('i-plus') + '슬롯 추가</button></div></div>'
      + '<div class="org-list">' + S().orgs.map(function (org, i) { return orgCard(org, i); }).join('') + '</div>'
      + '</div>';
  }

  /* ---------- 스펙(가점) ---------- */
  var SPEC_CATS = ['자격증', '어학', '경력', '수상·기타'];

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
      + '<div class="card rowlist">' + (rows || emptyRow('아직 등록한 학력이 없습니다 · 학력 추가를 눌러 주세요')) + '</div></div>';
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
      ? emptyRow(specFilter + ' 항목이 없습니다 · 스펙 추가로 넣어 주세요')
      : emptyRow('자격증·어학·경력을 추가하면 여기에 쌓입니다');

    return '<div class="section"><div class="sec-head"><div><div class="sec-title">' + icon('i-star') + '자격증 · 어학 · 경력</div>'
      + '<div class="sec-desc">분류·등급·발급기관·취득일·만료일까지 한 번에 적고, 분류로 골라 보며 최근 연도 순으로 정렬합니다</div></div>'
      + '<div class="sec-actions"><button class="btn primary" data-action="add-spec">' + icon('i-plus') + '스펙 추가</button></div></div>'
      + '<div class="fchips" style="margin:0 2px 10px">' + filters + '</div>'
      + '<div class="card rowlist">' + (rows || empty) + '</div></div>';
  }

  /* ---------- 취득 목표 스펙 (앞으로 딸 자격증·어학) ---------- */
  var TARGET_CATS = ['자격증', '어학', '기타'];
  var TARGET_STATUS = [
    { v: 'planned', l: '준비 전' },
    { v: 'studying', l: '공부 중' },
    { v: 'applied', l: '접수 완료' },
    { v: 'done', l: '취득 완료' }
  ];
  function targets() {
    if (!Array.isArray(C().targetSpecs)) C().targetSpecs = [];
    return C().targetSpecs;
  }
  function findTarget(id) { return targets().filter(function (t) { return t.id === id; })[0]; }
  function targetStatusLabel(v) {
    var f = TARGET_STATUS.filter(function (x) { return x.v === v; })[0];
    return f ? f.l : '준비 전';
  }
  function targetCatCls(cat) { return cat === '어학' ? 'violet' : (cat === '기타' ? 'amber' : 'blue'); }
  /* 가까운 목표일이 위로, 취득 완료한 항목은 뒤로 */
  function targetSort(a, b) {
    var da = a.status === 'done' ? 1 : 0, db = b.status === 'done' ? 1 : 0;
    if (da !== db) return da - db;
    var x = String(a.targetDate || '9999-99-99'), y = String(b.targetDate || '9999-99-99');
    if (x === y) return 0;
    return x < y ? -1 : 1;
  }

  function targetCard(t) {
    var n = t.targetDate ? dday(t.targetDate) : null;
    var cls = t.status === 'done' ? ' done' : (n === null ? '' : (n < 0 ? ' over' : (n <= 30 ? ' soon' : '')));
    var moved = !!t.specId && (C().specs || []).some(function (s) { return s.id === t.specId; });
    var ss = t.study ? studyStats(t) : null;
    return '<article class="card tgt-card' + cls + '">'
      + '<div class="tgt-top">'
      + '<div class="tgt-main tgt-open" data-action="study-open" data-id="' + t.id + '" role="button" tabindex="0" title="공부 준비 대시보드 열기">'
      + '<div class="tgt-name-row">'
      + '<span class="chip ' + targetCatCls(t.category) + '">' + esc(t.category || '자격증') + '</span>'
      + '<b class="tgt-name">' + esc(t.name || '이름 미입력') + '</b>'
      + (moved ? '<span class="chip green">보유 스펙 반영</span>' : '')
      + '</div>'
      + ((t.roundOrTarget || t.orgNote || ss)
        ? '<div class="tgt-meta">'
        + (t.roundOrTarget ? '<span><i>회차 · 목표</i>' + esc(t.roundOrTarget) + '</span>' : '')
        + (t.orgNote ? '<span><i>연계</i>' + esc(t.orgNote) + '</span>' : '')
        + (ss ? '<span><i>준비</i>체크 ' + ss.checkPct + '% · ' + ss.rounds + '/' + ss.targetRounds + '회독</span>' : '')
        + '</div>'
        : '')
      + '</div>'
      + '<div class="tgt-dday" data-action="study-open" data-id="' + t.id + '"><div class="d num">' + (n === null ? '—' : ddayLabel(n)) + '</div>'
      + '<div class="u">' + dots(t.targetDate) + '</div></div>'
      + '</div>'
      + (t.memo ? '<div class="tgt-memo">' + esc(t.memo) + '</div>' : '')
      + '<div class="tgt-foot">'
      + '<label class="tgt-statussel"><span class="k">상태</span>'
      + '<select class="tgt-select" data-target-status="' + t.id + '" aria-label="' + esc(t.name || '목표 스펙') + ' 상태">'
      + TARGET_STATUS.map(function (s) {
        return '<option value="' + s.v + '"' + (s.v === (t.status || 'planned') ? ' selected' : '') + '>' + s.l + '</option>';
      }).join('')
      + '</select></label>'
      + '<div class="tgt-acts">'
      + '<button class="btn sm" data-action="study-open" data-id="' + t.id + '">' + icon('i-book') + '공부 대시보드</button>'
      + (t.status === 'done' && !moved ? '<button class="btn sm primary" data-action="target-to-spec" data-id="' + t.id + '">' + icon('i-check') + '보유 스펙으로' + '</button>' : '')
      + '<button class="iconbtn" data-action="edit-target" data-id="' + t.id + '" aria-label="목표 스펙 수정">' + icon('i-edit') + '</button>'
      + '<button class="iconbtn" data-action="del-target" data-id="' + t.id + '" aria-label="목표 스펙 삭제">' + icon('i-trash') + '</button>'
      + '</div></div></article>';
  }

  function targetSpecSection() {
    var all = targets().slice().sort(targetSort);
    var cnt = { planned: 0, studying: 0, applied: 0, done: 0 };
    all.forEach(function (t) {
      var k = t.status || 'planned';
      cnt[k] = (cnt[k] || 0) + 1;
    });
    function cell(k, v, cls) {
      return '<div class="sb-cell"><span class="k">' + k + '</span><b class="num ' + (cls || '') + '">' + v + '</b></div>';
    }
    return '<div class="section"><div class="sec-head"><div><div class="sec-title"><span class="tgt-emoji" aria-hidden="true">🎯</span>취득 목표 스펙</div>'
      + '<div class="sec-desc">앞으로 딸 자격증·어학을 목표일과 상태로 관리합니다 · 취득 완료하면 [보유 스펙으로]를 눌러 위 목록에 그대로 올립니다</div></div>'
      + '<div class="sec-actions"><button class="btn primary" data-action="add-target">' + icon('i-plus') + '목표 스펙 추가</button></div></div>'
      + '<div class="card statusbar tgt-bar">' + cell('전체', all.length) + cell('준비 전', cnt.planned)
      + cell('공부 중', cnt.studying, 'c-teal') + cell('접수 완료', cnt.applied, 'c-teal') + cell('취득 완료', cnt.done, 'c-green') + '</div>'
      + '<div class="tgt-grid">' + (all.map(function (t) { return targetCard(t); }).join('')
        || '<div class="card" style="padding:18px"><div class="mini-empty">취득할 자격증·어학을 넣으면 목표일 D-day와 준비 상태가 여기에 쌓입니다</div></div>') + '</div></div>';
  }

  /* 취득 완료한 목표를 보유 스펙(state.common.specs)으로 옮깁니다 */
  function moveTargetToSpec(t) {
    if (!t) return;
    var name = String(t.name || '').trim();
    if (!name) { toast('이름을 먼저 입력해 주세요'); return; }
    var cat = t.category === '어학' ? '어학' : (t.category === '기타' ? '수상·기타' : '자격증');
    var dup = (C().specs || []).filter(function (s) { return String(s.name || '').trim() === name; })[0];
    if (dup) {
      t.status = 'done'; t.specId = dup.id;
      Store.save(); renderAll();
      toast('이미 보유 스펙에 있습니다 · ' + name);
      return;
    }
    var past = t.targetDate && dday(t.targetDate) <= 0;
    var spec = {
      id: uid('sp'), cat: cat, name: name, grade: '', issuer: '',
      acquired: past ? String(t.targetDate).slice(0, 7) : '', expire: '', number: '', current: false,
      note: [t.roundOrTarget, t.orgNote, t.memo].filter(function (x) { return x && String(x).trim(); }).join(' · ') || '목표 스펙에서 옮김'
    };
    C().specs.push(spec);
    t.status = 'done';
    t.specId = spec.id;
    Store.save(); renderAll();
    toast('보유 스펙에 추가했습니다 · ' + name);
  }

  function targetModal(t) {
    var isNew = !t;
    var cur = t || { category: '자격증', name: '', targetDate: '', roundOrTarget: '', orgNote: '', status: 'planned', memo: '' };
    formModal({
      title: isNew ? '목표 스펙 추가' : '목표 스펙 수정',
      submitLabel: isNew ? '추가' : '저장',
      note: '앞으로 취득할 자격증·어학을 적어 두세요. 목표일이 지나면 D-day가 D+로 바뀌고, 취득하면 [보유 스펙으로]로 넘길 수 있습니다.',
      fields: [
        { key: 'category', label: '분류', type: 'select', value: cur.category || '자격증', options: TARGET_CATS.map(function (c) { return { v: c, l: c }; }), half: true },
        { key: 'status', label: '상태', type: 'select', value: cur.status || 'planned', options: TARGET_STATUS.map(function (s) { return { v: s.v, l: s.l }; }), half: true },
        { key: 'name', label: '자격증 · 시험명', value: cur.name, placeholder: '예: 투자자산운용사' },
        { key: 'targetDate', label: '목표일 · 시험일', type: 'date', value: cur.targetDate, half: true, hint: 'D-day는 이 날짜로 계산합니다' },
        { key: 'roundOrTarget', label: '회차 · 목표 점수', value: cur.roundOrTarget, placeholder: '예: 49회 / OPIc IM2', half: true },
        { key: 'orgNote', label: '관련 순위 · 기관', value: cur.orgNote, placeholder: '예: 1순위 코라드 재무금융 권장' },
        { key: 'memo', label: '메모', type: 'textarea', value: cur.memo, placeholder: '교재 · 접수 일정 · 준비 방법' }
      ],
      onSubmit: function (v) {
        if (!String(v.name).trim()) { toast('자격증·시험명을 입력해 주세요'); return false; }
        var next = {
          category: v.category || '자격증', name: String(v.name).trim(),
          targetDate: String(v.targetDate || '').slice(0, 10),
          roundOrTarget: String(v.roundOrTarget || '').trim(),
          orgNote: String(v.orgNote || '').trim(),
          status: v.status || 'planned',
          memo: String(v.memo || '').trim()
        };
        if (isNew) { next.id = uid('ts'); targets().push(next); }
        else {
          var keepSpec = cur.specId;
          Object.keys(next).forEach(function (k) { cur[k] = next[k]; });
          if (keepSpec) cur.specId = keepSpec;
        }
        Store.save(); renderAll();
        toast(isNew ? '목표 스펙을 추가했습니다' : '목표 스펙을 저장했습니다');
      }
    });
  }

  /* ---------- 자격증 공부 준비 대시보드 ---------- */
  function studyTemplate() {
    return [
      { id: uid('ck'), text: '접수 일정·응시료 확인', done: false },
      { id: uid('ck'), text: '기본서·인강 선정', done: false },
      { id: uid('ck'), text: '1회독 완료', done: false },
      { id: uid('ck'), text: '기출·모의고사 풀이', done: false },
      { id: uid('ck'), text: '수험표 출력·시험장 확인', done: false }
    ];
  }
  /* 공부 데이터가 없으면 꾸러미를 만들고, 체크리스트만 없을 때는 기본 단계를 넣습니다 */
  function ensureStudy(t) {
    if (!t.study || typeof t.study !== 'object') t.study = {};
    var s = t.study;
    if (typeof s.targetHours !== 'number') s.targetHours = 0;
    if (typeof s.doneHours !== 'number') s.doneHours = 0;
    if (typeof s.rounds !== 'number') s.rounds = 0;
    if (!s.targetRounds) s.targetRounds = 3;
    if (!Array.isArray(s.books)) s.books = [];
    if (!Array.isArray(s.checklist)) s.checklist = studyTemplate();
    if (typeof s.notes !== 'string') s.notes = '';
    return s;
  }
  function studyStats(t) {
    var s = ensureStudy(t);
    var total = s.checklist.length;
    var done = s.checklist.filter(function (c) { return c.done; }).length;
    var bookPct = s.books.length
      ? Math.round(s.books.reduce(function (a, b) { return a + (b.done ? 100 : num(b.progress)); }, 0) / s.books.length)
      : 0;
    return {
      s: s,
      checkTotal: total,
      checkDone: done,
      checkPct: total ? Math.round(done / total * 100) : 0,
      bookPct: bookPct,
      rounds: num(s.rounds),
      targetRounds: num(s.targetRounds) || 3
    };
  }

  function studyHtml(t) {
    var st = studyStats(t);
    var s = st.s;
    var n = t.targetDate ? dday(t.targetDate) : null;
    var checks = s.checklist.map(function (c) {
      return '<div class="st-row"><label class="st-check"><input type="checkbox" data-stcheck="' + t.id + '" data-cid="' + c.id + '"'
        + (c.done ? ' checked' : '') + '><span>' + esc(c.text || '(빈 단계)') + '</span></label>'
        + '<button class="iconbtn" data-action="st-del-check" data-id="' + t.id + '" data-cid="' + c.id + '" aria-label="단계 삭제">' + icon('i-x') + '</button></div>';
    }).join('') || '<div class="mini-empty">준비 단계를 추가해 보세요</div>';

    var books = s.books.map(function (b) {
      return '<div class="st-book">'
        + '<div class="st-book-top">'
        + '<label class="st-check"><input type="checkbox" data-stbookdone="' + t.id + '" data-bid="' + b.id + '"' + (b.done ? ' checked' : '') + '><span>'
        + esc(b.title || '교재') + '</span></label>'
        + '<span class="st-book-pct num" data-stbookpct="' + b.id + '">' + (b.done ? 100 : num(b.progress)) + '%</span>'
        + '<button class="iconbtn" data-action="st-del-book" data-id="' + t.id + '" data-bid="' + b.id + '" aria-label="교재 삭제">' + icon('i-x') + '</button>'
        + '</div>'
        + '<input type="range" min="0" max="100" step="5" value="' + (b.done ? 100 : num(b.progress)) + '" data-stbook="' + t.id + '" data-bid="' + b.id + '" aria-label="' + esc(b.title || '교재') + ' 진도">'
        + '</div>';
    }).join('') || '<div class="mini-empty">교재·인강을 추가하면 진도를 기록할 수 있습니다</div>';

    return '<div class="modal study">'
      + '<div class="modal-head"><h3>' + esc(t.name || '목표 스펙') + ' · 공부 준비</h3>'
      + '<button class="iconbtn" data-action="close-modal" aria-label="닫기">' + icon('i-x') + '</button></div>'
      + '<div class="modal-body">'
      + '<div class="st-hero">'
      + '<div class="st-hero-l">'
      + '<div class="st-hero-top"><span class="chip ' + targetCatCls(t.category) + '">' + esc(t.category || '자격증') + '</span>'
      + '<span class="badge ' + (t.status === 'done' ? 'green' : (t.status === 'planned' ? 'gray' : 'teal')) + '">' + targetStatusLabel(t.status) + '</span></div>'
      + '<div class="st-hero-name">' + esc(t.name || '이름 미입력') + '</div>'
      + '<div class="st-hero-meta">' + (t.roundOrTarget ? esc(t.roundOrTarget) : '회차 미입력') + ' · ' + dots(t.targetDate) + '</div>'
      + (t.orgNote ? '<div class="st-hero-org">' + esc(t.orgNote) + '</div>' : '')
      + '</div>'
      + '<div class="st-dday"><div class="d num">' + (n === null ? '—' : ddayLabel(n)) + '</div><div class="u">목표일까지</div></div>'
      + '</div>'

      + '<div class="st-sum">'
      + '<div class="st-cell"><span class="k">체크리스트</span><b class="num">' + st.checkPct + '%</b>'
      + '<div class="st-cells">' + st.checkDone + ' / ' + st.checkTotal + '단계</div>' + bar(st.checkPct, 'green') + '</div>'
      + '<div class="st-cell"><span class="k">회독</span><b class="num">' + st.rounds + '<small>/' + st.targetRounds + '</small></b>'
      + '<div class="st-cells st-rounds"><button class="rbtn" data-action="st-round" data-id="' + t.id + '" data-dir="-1" aria-label="회독 줄이기">−</button>'
      + '<button class="rbtn" data-action="st-round" data-id="' + t.id + '" data-dir="1" aria-label="회독 늘리기">+</button></div></div>'
      + '<div class="st-cell"><span class="k">교재 진도</span><b class="num">' + st.bookPct + '%</b>'
      + '<div class="st-cells">' + s.books.length + '권</div>' + bar(st.bookPct) + '</div>'
      + '</div>'

      + '<div class="st-block"><div class="st-head"><b>준비 체크리스트</b>'
      + '<button class="btn sm" data-action="st-add-check" data-id="' + t.id + '">' + icon('i-plus') + '단계 추가</button></div>'
      + '<div class="st-list">' + checks + '</div></div>'

      + '<div class="st-block"><div class="st-head"><b>교재 · 인강</b>'
      + '<button class="btn sm" data-action="st-add-book" data-id="' + t.id + '">' + icon('i-plus') + '교재 추가</button></div>'
      + '<div class="st-list">' + books + '</div></div>'

      + '<div class="st-block"><div class="st-head"><b>공부 메모</b>'
      + '<span class="hintline" style="margin:0">시험 범위 · 약점 · 오답 노트</span></div>'
      + '<textarea class="st-note" data-studynote="' + t.id + '" placeholder="예: 3과목 회계원리 약함 · 기출 3회분 남음">' + esc(s.notes) + '</textarea></div>'
      + '</div>'
      + '<div class="modal-foot" style="flex-wrap:wrap">'
      + '<button class="btn" data-action="studytarget-edit" data-id="' + t.id + '">' + icon('i-edit') + '목표 정보 수정</button>'
      + '<button class="btn primary" data-action="close-modal">닫기</button>'
      + '</div></div>';
  }

  function paintStudy(t, scroll) {
    if (!t) return;
    var root = $('#modal-root');
    root.innerHTML = '<div class="scrim" data-action="close-modal"></div>' + studyHtml(t);
    root.classList.add('on');
    document.body.style.overflow = 'hidden';
    var m = root.querySelector('.modal.study');
    if (m && scroll) m.scrollTop = scroll;
    return m;
  }
  function studyModal(t) { paintStudy(t, 0); }
  function refreshStudy(t) {
    var m = $('.modal.study');
    var sc = m ? m.scrollTop : 0;
    paintStudy(t, sc);
  }

  function certGrid(o) {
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
    }).join('') || emptyRow('아직 이 기관의 목표 자격증이 없습니다. 추가해 보세요.');

    return '<div class="section"><div class="sec-head"><div><div class="sec-title">목표 자격증</div>'
      + '<div class="sec-desc">' + esc(o.name) + ' 기준 D-day와 접수 일정</div></div>'
      + '<div class="sec-actions"><button class="btn" data-action="add-cert">' + icon('i-plus') + '자격증 추가</button></div></div>'
      + '<div class="cert-grid">' + certs + '</div></div>';
  }

  /* AI 시대 평생 자격증 지도 64 (스펙 탭 · js/certmap64.js) */
  function certmapEntryHtml() { return window.CAREER_CERTMAP ? window.CAREER_CERTMAP.entryHtml() : ''; }
  function certmapSection() { return window.CAREER_CERTMAP ? window.CAREER_CERTMAP.html() : ''; }

  function screenSpecs() {
    var o = activeOrg();

    if (!o) {
      return gate('목표 기관을 선택해 주세요', '기관을 고르면 그 기관의 서류 가점·권장 자격증·목표 자격증이 표시됩니다. 학력과 스펙은 기관과 상관없이 여기에 그대로 남습니다.')
        + '<div class="spec-sumwrap">' + sumStrip() + '</div>'
        + certmapEntryHtml()
        + eduCard() + specCard() + targetSpecSection()
        + certmapSection();
    }

    var b = bonusState(o);
    var scorePct = b.total ? Math.round(b.earned / b.total * 100) : 0;
    var scoreCard = '<div class="card scorecard">'
      + '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px">'
      + '<div><div class="sec-title">' + esc(o.name) + ' 서류 가점</div><div class="sec-desc">' + esc(o.role) + '</div></div>'
      + (b.total > 0 && b.earned >= b.total ? '<span class="chip green">만점 확보</span>' : '<span class="chip amber">' + (b.total ? '확인 필요' : '기준 미입력') + '</span>') + '</div>'
      + '<div class="score-big">' + b.earned + '<span class="of">/ ' + b.total + '점</span></div>'
      + '<div>' + bar(scorePct, 'green') + '</div>'
      + bonusRows(o)
      + (o.bonus && o.bonus.note ? '<div class="score-note">' + esc(o.bonus.note) + '</div>' : '')
      + '<div class="sub-actions"><button class="btn sm" data-action="add-bonus">' + icon('i-plus') + '가점 기준 추가</button>'
      + '<button class="btn sm" data-action="edit-bonus-note">' + icon('i-edit') + '기준 메모</button></div>'
      + '</div>';

    var recs = (o.recSpecs || []).map(function (c) {
      return '<span class="chip blue chip-del">' + esc(c.label) + '<button data-action="del-rec" data-id="' + c.id + '" aria-label="삭제">' + icon('i-x') + '</button></span>';
    }).join('') || '<span class="chip line">권장 자격증을 추가해 주세요</span>';

    return '<div class="spec-top">' + scoreCard
      + '<div class="spec-mine"><div class="sec-desc" style="margin:0 0 8px">내 스펙 한눈에</div>' + sumStrip()
      + '<div class="hintline">학력·스펙은 어느 기관을 골라도 그대로 남고, 가점·권장 스펙만 기관별로 바뀝니다.</div></div>'
      + '</div>'
      + certmapEntryHtml()
      + eduCard() + specCard() + targetSpecSection()
      + '<div class="section"><div class="sec-head"><div><div class="sec-title">' + esc(o.name) + ' 권장 스펙</div>'
      + '<div class="sec-desc">직무기술서 기준 권장 자격증입니다</div></div>'
      + '<div class="sec-actions"><button class="btn" data-action="add-rec">' + icon('i-plus') + '권장 스펙 추가</button></div></div>'
      + '<div class="card" style="padding:16px 18px"><div class="certs">' + recs + '</div></div></div>'
      + certGrid(o)
      + certmapSection();
  }

  function bonusRows(o) {
    var b = bonusState(o);
    var rows = b.rows.map(function (r) {
      return '<div class="bonus-row">'
        + '<span class="br-name">' + esc(r.it.label) + '</span>'
        + '<span class="br-match">' + (r.hit ? '내 스펙 · ' + esc(r.hit.name) : '내 스펙에 없음') + '</span>'
        + '<span class="br-pt">' + (r.hit ? '+' : '0/') + num(r.it.points) + '점</span>'
        + '<span class="br-st">' + (r.hit ? '<span class="badge green">충족</span>' : '<span class="badge gray">미충족</span>') + '</span>'
        + '<button class="iconbtn del" data-action="del-bonus" data-id="' + r.it.id + '" aria-label="가점 기준 삭제">' + icon('i-x') + '</button>'
        + '</div>';
    }).join('');
    return '<div class="bonus-list">' + (rows || '<div class="mini-empty">가점 기준을 추가해 주세요</div>') + '</div>';
  }

  /* ---------- 자소서 ---------- */
  function letterCard(o, l, idx) {
    var len = cc(l.draft);
    var lim = num(l.limit);
    var pct = lim ? Math.round(len / lim * 100) : 0;
    var draft = String(l.draft || '').trim();
    var excerpt = draft ? draft.slice(0, 160) + (draft.length > 160 ? '…' : '') : '';
    return '<article class="card letter ' + (l.status === '완료' ? 'done' : (l.status === '작성중' ? 'writing' : '')) + '">'
      + '<div class="letter-top">'
      + '<span class="lno">Q' + (idx + 1) + '</span>'
      + '<div class="lq">' + esc(l.q || '문항을 입력해 주세요') + '</div>'
      + badge(l.status)
      + '</div>'
      + '<div class="letter-meta">'
      + '<span class="lm">글자수 <b class="num">' + len + '</b>' + (lim ? ' / ' + lim + '자' : '자 <span class="lm-dim">(제한 미입력)</span>') + '</span>'
      + (lim ? '<span class="lm-bar">' + bar(pct, pct > 100 ? 'red' : (l.status === '완료' ? 'green' : '')) + '</span>' : '')
      + '</div>'
      + (excerpt ? '<div class="letter-draft">' + esc(excerpt) + '</div>' : '<div class="letter-draft empty">아직 초안이 없습니다 · [작성]을 눌러 시작하세요</div>')
      + (l.tip ? '<div class="hintline">' + esc(l.tip) + '</div>' : '')
      + '<div class="letter-foot">'
      + '<button class="btn sm primary" data-action="edit-letter" data-id="' + l.id + '">' + icon('i-pencil') + (draft ? '이어쓰기' : '작성') + '</button>'
      + '<button class="btn sm" data-action="cycle-letter" data-id="' + l.id + '">' + icon('i-refresh') + '상태 변경</button>'
      + '<button class="btn sm danger" data-action="del-letter" data-id="' + l.id + '">' + icon('i-trash') + '삭제</button>'
      + '</div></article>';
  }

  function episodesSection() {
    var eps = C().episodes || [];
    var cards = eps.map(function (e) {
      var body = String(e.body || '').trim();
      return '<article class="card ep">'
        + '<div class="ep-top"><b>' + esc(e.title || '제목 없음') + '</b>'
        + '<span class="ep-acts">'
        + '<button class="iconbtn" data-action="edit-episode" data-id="' + e.id + '" aria-label="수정">' + icon('i-edit') + '</button>'
        + '<button class="iconbtn" data-action="del-episode" data-id="' + e.id + '" aria-label="삭제">' + icon('i-trash') + '</button>'
        + '</span></div>'
        + ((e.tags || '').split(',').filter(function (t) { return t.trim(); }).map(function (t) {
          return '<span class="chip line">' + esc(t.trim()) + '</span>';
        }).join(' '))
        + (body ? '<div class="ep-body">' + esc(body.slice(0, 220)) + (body.length > 220 ? '…' : '') + '</div>'
          : '<div class="ep-body empty">내용을 채워 두면 자소서·면접 답변 재료로 그대로 씁니다</div>')
        + '</article>';
    }).join('');

    return '<div class="section"><div class="sec-head"><div><div class="sec-title">' + icon('i-star') + '공통 경험 · 에피소드 은행</div>'
      + '<div class="sec-desc">기관과 상관없이 계속 쓰는 소재입니다 · 자소서와 면접 답변의 재료</div></div>'
      + '<div class="sec-actions"><button class="btn" data-action="add-episode">' + icon('i-plus') + '경험 추가</button></div></div>'
      + '<div class="ep-grid">' + (cards || '<div class="card" style="padding:18px"><div class="mini-empty">경험을 추가해 두면 기관별 자소서를 쓸 때 그대로 꺼내 씁니다</div></div>') + '</div></div>';
  }

  function screenLetters() {
    var o = activeOrg();
    if (!o) {
      return gate('목표 기관을 선택해 주세요', '기관을 고르면 그 기관의 자소서 문항이 열리고, 문항·글자수·초안·작성 상태를 관리할 수 있습니다. 아래 경험 은행은 기관과 상관없이 계속 남습니다.')
        + episodesSection();
    }
    var ls = letters(o);
    var counts = { '미작성': 0, '작성중': 0, '완료': 0 };
    ls.forEach(function (l) { counts[l.status] = (counts[l.status] || 0) + 1; });
    var totalLen = ls.reduce(function (a, l) { return a + cc(l.draft); }, 0);

    var strip = '<div class="card statusbar">'
      + '<div class="sb-cell"><span class="k">문항</span><b class="num">' + ls.length + '</b></div>'
      + '<div class="sb-cell"><span class="k">미작성</span><b class="num">' + counts['미작성'] + '</b></div>'
      + '<div class="sb-cell"><span class="k">작성중</span><b class="num c-teal">' + counts['작성중'] + '</b></div>'
      + '<div class="sb-cell"><span class="k">완료</span><b class="num c-green">' + counts['완료'] + '</b></div>'
      + '<div class="sb-cell"><span class="k">총 글자수</span><b class="num">' + totalLen + '</b></div>'
      + '</div>';

    var filters = ['전체', '미작성', '작성중', '완료'].map(function (f) {
      var n = f === '전체' ? ls.length : counts[f];
      return '<button class="fchip' + (letterFilter === f ? ' on' : '') + '" data-action="filter-letter" data-st="' + f + '">' + f + '<b class="num">' + n + '</b></button>';
    }).join('');

    var shown = letterFilter === '전체' ? ls : ls.filter(function (l) { return l.status === letterFilter; });

    return orgScope(o)
      + strip
      + '<div class="section"><div class="sec-head"><div><div class="sec-title">' + icon('i-pencil') + '자소서 문항</div>'
      + '<div class="sec-desc">문항·글자수 제한·초안·작성 상태를 문항별로 관리합니다</div></div>'
      + '<div class="sec-actions"><button class="btn primary" data-action="add-letter">' + icon('i-plus') + '문항 추가</button></div></div>'
      + '<div class="fchips" style="margin:0 2px 10px">' + filters + '</div>'
      + '<div class="letter-list">' + (shown.map(function (l) { return letterCard(o, l, ls.indexOf(l)); }).join('')
        || emptyRow(o.name + ' 자소서 문항이 없습니다 · 문항 추가로 실제 공고 문항을 넣어 주세요')) + '</div></div>'
      + episodesSection();
  }

  /* ---------- 필기 ---------- */
  function partCard(o, p) {
    return '<div class="part">'
      + '<span class="chip ' + (p.kind === 'NCS' ? 'blue' : (p.kind === '전공' ? 'violet' : 'amber')) + '">' + esc(p.kind || '기타') + '</span>'
      + '<div class="part-main"><div class="part-name">' + esc(p.name || '영역명 미입력') + '</div>'
      + (p.note ? '<div class="part-note">' + esc(p.note) + '</div>' : '') + '</div>'
      + '<span class="part-q num">' + (num(p.q) ? num(p.q) + '문항' : '문항 미정') + '</span>'
      + '<span class="row-acts">'
      + '<button class="iconbtn" data-action="edit-part" data-id="' + p.id + '" aria-label="수정">' + icon('i-edit') + '</button>'
      + '<button class="iconbtn" data-action="del-part" data-id="' + p.id + '" aria-label="삭제">' + icon('i-trash') + '</button>'
      + '</span></div>';
  }

  function materialRow(o, b) {
    var target = num(b.target) || 3;
    var rounds = num(b.rounds);
    return '<div class="book">'
      + '<span class="chip ' + (b.kind === '인강' ? 'violet' : 'line') + '">' + esc(b.kind || '교재') + '</span>'
      + '<div class="b-main"><div class="b-title">' + esc(b.title)
      + (b.edition ? '<span>' + esc(b.edition) + '</span>' : '') + '<span class="chip">' + esc(b.subject || '과목 미입력') + '</span></div>'
      + bar(b.progress) + '</div>'
      + '<span class="b-pct num" data-book-pct="' + b.id + '">' + num(b.progress) + '%</span>'
      + '<input type="range" min="0" max="100" step="5" value="' + num(b.progress) + '" data-book="' + b.id + '" aria-label="' + esc(b.title) + ' 진도">'
      + '<span class="rounds">'
      + '<button class="rbtn" data-action="round-step" data-id="' + b.id + '" data-dir="-1" aria-label="회독 줄이기">−</button>'
      + '<b class="num">' + rounds + '<small>/' + target + '회독</small></b>'
      + '<button class="rbtn" data-action="round-step" data-id="' + b.id + '" data-dir="1" aria-label="회독 늘리기">+</button>'
      + '</span>'
      + '<span class="book-acts"><button class="iconbtn" data-action="edit-material" data-id="' + b.id + '" aria-label="수정">' + icon('i-edit') + '</button>'
      + '<button class="iconbtn" data-action="del-material" data-id="' + b.id + '" aria-label="삭제">' + icon('i-trash') + '</button></span>'
      + '</div>';
  }

  function screenExam() {
    var o = activeOrg();
    var warm = (window.CAREER_WARMUP ? window.CAREER_WARMUP.html() : '');
    if (!o) {
      return gate('목표 기관을 선택해 주세요', '기관을 고르면 그 기관의 필기 시험 구성(NCS 영역·전공 과목)과 교재·인강 회독 진도가 열립니다. 기관마다 따로 저장됩니다.')
        + warm;
    }
    var st = partsStats(o);
    var summary = '<div class="card statusbar">'
      + '<div class="sb-cell"><span class="k">시험 영역</span><b class="num">' + st.count + '</b></div>'
      + '<div class="sb-cell"><span class="k">NCS</span><b class="num">' + (st.ncs ? st.ncs + '문항' : '—') + '</b></div>'
      + '<div class="sb-cell"><span class="k">전공</span><b class="num">' + (st.major ? st.major + '문항' : '—') + '</b></div>'
      + '<div class="sb-cell"><span class="k">교재 진도</span><b class="num c-teal">' + booksAvg(o) + '%</b></div>'
      + '<div class="sb-cell"><span class="k">회독</span><b class="num c-green">' + roundsAvg(o) + '%</b></div>'
      + '</div>';

    var parts = (o.exam.parts || []).map(function (p) { return partCard(o, p); }).join('')
      || emptyRow('시험 구성을 추가해 주세요 (예: NCS 직업기초능력 48문항 / 전공 55문항)');

    var mats = (o.books || []).map(function (b) { return materialRow(o, b); }).join('')
      || emptyRow('교재나 인강을 추가하면 진도와 회독을 기록할 수 있습니다');

    var certs = (o.certs || []).length
      ? '<div class="card" style="padding:14px 16px"><div class="certs">' + o.certs.map(function (c) {
        var n = c.exam ? dday(c.exam) : null;
        return '<span class="chip blue">' + esc(c.name) + (n === null ? '' : ' · ' + ddayLabel(n)) + '</span>';
      }).join('') + '</div><div class="hintline">자격증 일정은 스펙관리(가점) 탭에서 수정할 수 있습니다</div></div>'
      : '';

    return orgScope(o)
      + summary
      + warm
      + '<div class="section"><div class="sec-head"><div><div class="sec-title">' + icon('i-book') + '시험 구성 (NCS · 전공)</div>'
      + '<div class="sec-desc">공고문의 영역·문항 수를 그대로 옮겨 적어 두면 진도 관리가 쉬워집니다</div></div>'
      + '<div class="sec-actions"><button class="btn" data-action="add-part">' + icon('i-plus') + '영역 추가</button></div></div>'
      + (o.exam.note ? '<div class="hintline" style="margin:-4px 2px 10px">' + esc(o.exam.note) + '</div>' : '')
      + '<div class="card partlist">' + parts + '</div></div>'
      + '<div class="section"><div class="sec-head"><div><div class="sec-title">' + icon('i-chart') + '교재 · 인강 · 회독 진도</div>'
      + '<div class="sec-desc">슬라이더로 진도를, −/+로 회독 횟수를 기록합니다</div></div>'
      + '<div class="sec-actions"><button class="btn primary" data-action="add-material">' + icon('i-plus') + '교재·인강 추가</button></div></div>'
      + '<div class="card">' + mats + '</div>'
      + certs
      + '</div>'
      + roadmapSection(o);
  }

  /* ---------- 면접 ---------- */
  function interviewCard(o, it) {
    return '<div class="card ircard">'
      + '<div class="ir-top"><b>' + esc(it.name || '면접') + '</b>'
      + '<span class="chip ' + (it.type === '직무·인성' ? 'blue' : 'violet') + '">' + esc(it.type || '직무·인성') + '</span>'
      + '<span class="row-acts">'
      + '<button class="iconbtn" data-action="edit-interview" data-id="' + it.id + '" aria-label="수정">' + icon('i-edit') + '</button>'
      + '<button class="iconbtn" data-action="del-interview" data-id="' + it.id + '" aria-label="삭제">' + icon('i-trash') + '</button>'
      + '</span></div>'
      + '<div class="ir-note">' + esc(it.note || '차수·방식은 공고로 확인') + '</div>'
      + '</div>';
  }

  function questionCard(o, q, idx) {
    var ans = String(q.a || '').trim();
    return '<div class="qcard' + (q.done ? ' done' : '') + '">'
      + '<div class="q-top">'
      + '<button class="check' + (q.done ? ' done' : '') + '" data-action="toggle-q" data-id="' + q.id + '" aria-label="연습 완료">'
      + '<span class="cbox">' + icon('i-check') + '</span><span class="ctext">Q' + (idx + 1) + ' ' + esc(q.q || '질문을 입력해 주세요') + '</span></button>'
      + '</div>'
      + '<div class="q-meta"><span class="chip line">' + esc(q.stage || '공통') + '</span>'
      + (ans ? '<span class="chip green">답변 있음 · ' + cc(ans) + '자</span>' : '<span class="chip amber">답변 없음</span>') + '</div>'
      + (ans ? '<div class="q-ans">' + esc(ans.slice(0, 240)) + (ans.length > 240 ? '…' : '') + '</div>' : '')
      + '<div class="q-foot">'
      + '<button class="btn sm" data-action="edit-question" data-id="' + q.id + '">' + icon('i-pencil') + (ans ? '답변 수정' : '답변 쓰기') + '</button>'
      + '<button class="btn sm danger" data-action="del-question" data-id="' + q.id + '">' + icon('i-trash') + '삭제</button>'
      + '</div></div>';
  }

  function screenInterview() {
    var o = activeOrg();
    if (!o) {
      return gate('목표 기관을 선택해 주세요', '기관을 고르면 그 기관의 면접 전형(1차·2차·PT/토론)과 예상 질문·핵심 답변·연습 체크가 열립니다.');
    }
    var rounds = (o.interviews || []).map(function (it) { return interviewCard(o, it); }).join('')
      || '<div class="mini-empty" style="padding:18px">면접 전형을 추가해 주세요 (예: 1차 면접 · 직무·인성)</div>';
    var qs = questions(o);
    var answered = qs.filter(function (q) { return String(q.a || '').trim(); }).length;
    var summary = '<div class="card statusbar">'
      + '<div class="sb-cell"><span class="k">예상 질문</span><b class="num">' + qs.length + '</b></div>'
      + '<div class="sb-cell"><span class="k">답변 작성</span><b class="num c-teal">' + answered + '</b></div>'
      + '<div class="sb-cell"><span class="k">연습 완료</span><b class="num c-green">' + qDone(o) + '</b></div>'
      + '<div class="sb-cell"><span class="k">연습률</span><b class="num">' + qPct(o) + '%</b></div>'
      + '</div>';

    return orgScope(o)
      + summary
      + '<div class="section"><div class="sec-head"><div><div class="sec-title">' + icon('i-mic') + '면접 전형 구성</div>'
      + '<div class="sec-desc">1차·2차, 직무·인성·PT·토론처럼 차수와 유형을 적어 둡니다</div></div>'
      + '<div class="sec-actions"><button class="btn" data-action="add-interview">' + icon('i-plus') + '전형 추가</button></div></div>'
      + '<div class="ir-grid">' + rounds + '</div></div>'
      + '<div class="section"><div class="sec-head"><div><div class="sec-title">' + icon('i-star') + '예상 질문 · 핵심 답변</div>'
      + '<div class="sec-desc">질문마다 핵심 답변을 적고, 연습하면 체크하세요</div></div>'
      + '<div class="sec-actions"><button class="btn primary" data-action="add-question">' + icon('i-plus') + '질문 추가</button></div></div>'
      + '<div class="qlist">' + (qs.map(function (q, i) { return questionCard(o, q, i); }).join('')
        || emptyRow('예상 질문을 추가해 보세요 · 공고 직무기술서와 자소서에서 나옵니다')) + '</div></div>';
  }

  /* ---------- 장기 목표 ---------- */
  function screenGoals() {
    /* 2027 만다라트 입구 카드 (인생계획 탭의 만다라트로 이동 · js/mandalart.js) */
    var mandalaEntry = (window.CAREER_MANDALART ? window.CAREER_MANDALART.entryHtml() : '');
    /* 2026 연말 자기정리 · 2027 통합 전략 (공개 저장소용 일반화 문구 · js/strategy.js) */
    var strategy = (window.CAREER_STRATEGY ? window.CAREER_STRATEGY.html() : '');
    var goals = (C().goals || []).map(function (g) {
      return '<div class="card goal">'
        + '<div class="goal-top"><div><div class="goal-title">' + esc(g.title) + '</div>'
        + '<div class="goal-status">' + esc(g.cat) + badge(g.status) + '</div></div>'
        + '<div class="goal-pct num">' + num(g.progress) + '%</div></div>'
        + bar(g.progress)
        + '<div class="goal-next"><b>다음 액션</b><br>' + esc(g.next || '—') + '</div>'
        + '<div class="goal-foot"><div>' + (g.link ? '<a class="btn sm" href="' + esc(g.link) + '" target="_blank" rel="noopener">' + icon('i-external') + '열기</a>' : '<span class="chip line">' + esc(g.status) + '</span>') + '</div>'
        + '<div class="goal-acts"><button class="iconbtn" data-action="edit-goal" data-id="' + g.id + '" aria-label="수정">' + icon('i-edit') + '</button>'
        + '<button class="iconbtn" data-action="del-goal" data-id="' + g.id + '" aria-label="삭제">' + icon('i-trash') + '</button></div></div>'
        + '</div>';
    }).join('');

    var timeline = [
      ['2027 상반기', '<b>목표 기관 공고</b> 확인 · 지원 일정 정리'],
      ['2027 하반기', '<b>서류 → 필기 → 면접</b> 전형 진행'],
      ['2028', '<b>합격 목표</b> · 부족한 스펙 보완'],
      ['2029', '<b>복직 또는 이직</b> 방향 정리'],
      ['2036', '<b>10년 버킷리스트</b> 해외여행']
    ].map(function (r) {
      return '<div class="tl-row"><div class="tl-when">' + r[0] + '</div><div class="tl-what">' + r[1] + '</div></div>';
    }).join('');

    return mandalaEntry + strategy
      + '<div class="section"><div class="sec-head"><div><div class="sec-title">목표 보드</div>'
      + '<div class="sec-desc">기관과 무관하게 계속 가져가는 목표입니다</div></div>'
      + '<div class="sec-actions"><button class="btn" data-action="add-goal">' + icon('i-plus') + '목표 추가</button></div></div>'
      + '<div class="goal-grid">' + goals + '</div></div>'
      + '<div class="section"><div class="sec-head"><div><div class="sec-title">타임라인</div><div class="sec-desc">2027년 1월 → 2029년</div></div></div>'
      + '<div class="card timeline">' + timeline + '</div></div>';
  }

  /* ---------- 자료실 ---------- */
  function hostOf(url) {
    try { return new URL(url).hostname.replace('www.', ''); } catch (e) { return String(url || ''); }
  }
  function libRows(list, kind) {
    return list.map(function (it) {
      var title = kind === 'site' ? (it.label || it.url) : (it.title || it.url || '제목 없음');
      return '<div class="librow">'
        + '<span class="li">' + icon(kind === 'site' ? 'i-link' : (kind === 'material' ? 'i-book' : 'i-file')) + '</span>'
        + '<span class="ln">' + (it.url
          ? '<a href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer">' + esc(title) + '</a>'
          : esc(title))
        + '<div class="lu">' + esc(it.url ? hostOf(it.url) : '링크 없음') + (it.note ? ' · ' + esc(it.note) : '') + '</div></span>'
        + (kind === 'material' && it.tag ? '<span class="chip line">' + esc(it.tag) + '</span>' : '')
        + '<span class="row-acts">'
        + '<button class="iconbtn" data-action="edit-lib" data-kind="' + kind + '" data-id="' + it.id + '" aria-label="수정">' + icon('i-edit') + '</button>'
        + '<button class="iconbtn" data-action="del-lib" data-kind="' + kind + '" data-id="' + it.id + '" aria-label="삭제">' + icon('i-trash') + '</button>'
        + '</span></div>';
    }).join('');
  }

  /* 코라드 심화교재 PDF 5권 · 계획 PDF 2종 — 자료실에서 바로 열거나 필기/공부방에서 필기하며 보기 */
  function koradBooksSection(planOnly) {
    var all = (window.CAREER_WARMUP && window.CAREER_WARMUP.books) || [];
    if (!all.length) return '';
    var books = all.filter(function (b) { return planOnly ? b.tag === '계획' : b.tag !== '계획'; });
    if (!books.length) return '';
    var total = books.reduce(function (n, b) { return n + (num(b.pages) || 0); }, 0);
    var rows = books.map(function (b) {
      return '<div class="kbrow">'
        + '<span class="li">' + icon(planOnly ? 'i-file' : 'i-book') + '</span>'
        + '<span class="ln"><b>' + esc(b.title) + '</b>'
        + '<div class="lu">' + esc(b.desc || '') + ' · ' + (num(b.pages) || 0) + '쪽</div></span>'
        + '<span class="chip line">' + esc(b.tag || 'PDF') + '</span>'
        + '<span class="kbacts">'
        + '<button class="btn sm primary" data-action="open-warmup-book" data-book="' + esc(b.id) + '">' + icon('i-book') + '필기 탭에서 열기</button>'
        + '<a class="btn sm" href="' + esc(b.file) + '" target="_blank" rel="noopener">' + icon('i-external') + 'PDF 열기</a>'
        + '<a class="btn sm" href="' + esc(b.file) + '" download>' + icon('i-download') + '다운로드</a>'
        + '</span></div>';
    }).join('');
    var title = planOnly ? '코라드 계획 PDF (만점 세분화 · 과목별 세분화 v2)' : '코라드 심화교재 PDF';
    var desc = planOnly
      ? '뮤가 만든 만점 세분화 계획(7쪽)과 과목별 세분화 v2(4쪽)입니다 · 자료 보관과 출력·공부방 교재 목록(계획 2종)에서 볼 수 있어요'
      : '필기·공부방 탭에서 페이지를 넘기며 필기할 수 있는 코라드 심화교재 1~5권입니다 · 새 창 열기·다운로드도 여기서';
    return '<div class="section" id="' + (planOnly ? 'lib-korad-plan' : 'lib-korad-pdf') + '"><div class="sec-head"><div>'
      + '<div class="sec-title">' + icon(planOnly ? 'i-file' : 'i-book') + title + '</div>'
      + '<div class="sec-desc">' + desc + '</div></div>'
      + '<div class="sec-actions"><span class="chip ' + (planOnly ? 'green' : 'blue') + '">' + books.length + '종 · ' + total + '쪽</span></div></div>'
      + '<div class="card liblist">' + rows + '</div></div>';
  }

  function screenLibrary() {
    var o = activeOrg();
    var lib = LIB();
    var orgCard = o
      ? '<div class="card liborg">'
      + '<div class="liborg-main"><div class="sec-title">' + esc(o.name) + '</div>'
      + '<div class="sec-desc">' + esc(o.role) + ' · 자소서 ' + lettersDone(o) + '/' + letters(o).length + ' · 필기 ' + booksAvg(o) + '%</div></div>'
      + (o.recruitUrl ? '<a class="btn primary" href="' + esc(o.recruitUrl) + '" target="_blank" rel="noopener noreferrer">' + icon('i-external') + '채용 홈페이지</a>' : '')
      + '</div>'
      : '';

    return orgCard
      + koradBooksSection(false)
      + koradBooksSection(true)
      + '<div class="section"><div class="sec-head"><div><div class="sec-title">' + icon('i-file') + '공고문 · 메모</div>'
      + '<div class="sec-desc">공고문 링크와 확인할 점을 저장합니다 (기관과 상관없이 보관)</div></div>'
      + '<div class="sec-actions"><button class="btn primary" data-action="add-lib" data-kind="announcement">' + icon('i-plus') + '공고 추가</button></div></div>'
      + '<div class="card liblist">' + (libRows(lib.announcements, 'announcement') || emptyRow('아직 저장한 공고가 없습니다 · 공고문 링크와 마감일을 적어 두세요')) + '</div></div>'
      + '<div class="section"><div class="sec-head"><div><div class="sec-title">' + icon('i-link') + '유용한 사이트</div>'
      + '<div class="sec-desc">알리오·NCS·기관 채용포털처럼 자주 가는 곳</div></div>'
      + '<div class="sec-actions"><button class="btn" data-action="add-lib" data-kind="site">' + icon('i-plus') + '사이트 추가</button></div></div>'
      + '<div class="card liblist">' + (libRows(lib.sites, 'site') || emptyRow('사이트를 추가해 두면 바로 열 수 있습니다')) + '</div></div>'
      + '<div class="section"><div class="sec-head"><div><div class="sec-title">' + icon('i-book') + '개인 학습 자료</div>'
      + '<div class="sec-desc">내가 쓰는 정리 노트·기출·강의 북마크</div></div>'
      + '<div class="sec-actions"><button class="btn" data-action="add-lib" data-kind="material">' + icon('i-plus') + '자료 추가</button></div></div>'
      + '<div class="card liblist">' + (libRows(lib.materials, 'material') || emptyRow('학습 자료를 북마크해 두세요')) + '</div></div>';
  }

  /* ---------- 월별 로드맵 (기관별) ---------- */
  function monthLabel(m) { return m ? String(m).replace('-', '.') : '월 미정'; }
  function roadmapSection(o) {
    var list = (o.roadmap || []).slice().sort(function (a, b) { return String(a.month).localeCompare(String(b.month)); });
    var done = list.filter(function (r) { return r.done; }).length;
    var rows = list.map(function (r) {
      return '<div class="rm-row' + (r.done ? ' done' : '') + '">'
        + '<span class="rm-month">' + esc(monthLabel(r.month)) + '</span>'
        + '<button class="check" data-action="toggle-roadmap" data-id="' + r.id + '">'
        + '<span class="cbox">' + icon('i-check') + '</span>'
        + '<span class="ctext">' + esc(r.focus || '월 목표를 입력해 주세요') + '</span></button>'
        + (r.note ? '<span class="rm-note">' + esc(r.note) + '</span>' : '')
        + '<span class="row-acts">'
        + '<button class="iconbtn" data-action="edit-roadmap" data-id="' + r.id + '" aria-label="수정">' + icon('i-edit') + '</button>'
        + '<button class="iconbtn" data-action="del-roadmap" data-id="' + r.id + '" aria-label="삭제">' + icon('i-trash') + '</button>'
        + '</span></div>';
    }).join('') || emptyRow('월별 목표를 추가해 보세요 · 예: 2027-01 · 회계원리 1~2장');
    return '<div class="section"><div class="sec-head"><div><div class="sec-title">' + icon('i-clock') + '월별 로드맵</div>'
      + '<div class="sec-desc">이 기관의 월별 목표 · 끝나면 체크하세요</div></div>'
      + '<div class="sec-actions"><span class="chip blue">완료 <b class="num">' + done + '</b>/' + list.length + '</span>'
      + '<button class="btn" data-action="add-roadmap">' + icon('i-plus') + '월 목표 추가</button></div></div>'
      + '<div class="card roadmap">' + rows + '</div></div>';
  }

  /* ---------- 인생계획 ---------- */
  function L() { return S().life || (S().life = { milestones: [], areas: [] }); }
  function lifePct() {
    var all = [];
    (L().areas || []).forEach(function (a) { all = all.concat(a.items || []); });
    (L().milestones || []).forEach(function (m) { all.push({ progress: m.done ? 100 : 0 }); });
    if (!all.length) return 0;
    return Math.round(all.reduce(function (s, x) { return s + num(x.progress); }, 0) / all.length);
  }
  function nextMilestone() {
    return (L().milestones || []).filter(function (m) { return !m.done; })[0] || null;
  }
  function areaPct(a) {
    var items = (a && a.items) || [];
    if (!items.length) return 0;
    return Math.round(items.reduce(function (s, x) { return s + num(x.progress); }, 0) / items.length);
  }

  /* ---------- 가족 100세 생애표 ---------- */
  var AGE_START = 2026;
  function peopleList() { return (L().people = L().people || []); }
  function horizonYear() {
    var ps = peopleList();
    if (!ps.length || !num(ps[0].birth)) return 0;
    return num(ps[0].birth) + 99;
  }
  function ageOf(p, y) {
    var b = num(p.birth);
    if (!b) return '—';
    if (y < b) return p.planned ? '예정' : '—';
    return String(y - b + 1);
  }
  function milestoneYears() {
    var out = {};
    (L().milestones || []).forEach(function (m) {
      var s = String(m.when || '').match(/(?:19|20)\d{2}/);
      if (s) out[+s[0]] = true;
    });
    return out;
  }

  function personChips() {
    var ps = peopleList();
    if (!ps.length) return '<div class="mini-empty">구성원을 추가하면 표가 만들어집니다</div>';
    return ps.map(function (p, i) {
      return '<span class="pchip' + (i === 0 ? ' base' : '') + '">'
        + '<b>' + esc(p.name || '구성원') + '</b>'
        + '<em class="num">' + (num(p.birth) || '—') + '년</em>'
        + (p.planned ? '<span class="chip amber">예정</span>' : '')
        + (i === 0 ? '<span class="chip blue">기준</span>' : '')
        + '<button data-action="edit-person" data-id="' + p.id + '" aria-label="수정">' + icon('i-edit') + '</button>'
        + '<button data-action="del-person" data-id="' + p.id + '" aria-label="삭제">' + icon('i-x') + '</button>'
        + '</span>';
    }).join('');
  }

  function age100Section() {
    var ps = peopleList();
    var notes = (L().ageNotes = L().ageNotes || {});
    var end = horizonYear();
    var msy = milestoneYears();
    var years = [];
    if (ps.length && end >= AGE_START) {
      for (var y = AGE_START; y <= end; y++) years.push(y);
    }
    var shown = years.filter(function (y) {
      if (ageFilter === 'decade') return y === years[0] || y === years[years.length - 1] || y % 10 === 0 || !!notes[y];
      if (ageFilter === 'ms') return !!msy[y] || !!notes[y] || y === years[years.length - 1];
      return true;
    });

    var filters = ['all', 'decade', 'ms'].map(function (f) {
      var label = f === 'all' ? '전체' : (f === 'decade' ? '10년 단위' : '마일스톤');
      return '<button class="fchip' + (ageFilter === f ? ' on' : '') + '" data-action="filter-age" data-f="' + f + '">' + label + '</button>';
    }).join('');

    var table = '';
    if (ps.length && years.length) {
      var head = '<thead><tr><th class="age-y">연도</th>'
        + ps.map(function (p) {
          return '<th class="age-p">' + esc(p.name || '구성원') + '<small class="num">' + (num(p.birth) || '—') + '년' + (p.planned ? ' · 예정' : '') + '</small></th>';
        }).join('')
        + '<th class="age-memo">거시적 계획 · 메모</th></tr></thead>';
      var body = shown.map(function (y) {
        var cls = (y % 10 === 0 ? ' decade' : '') + (msy[y] ? ' ms' : '') + (y === years[years.length - 1] ? ' last' : '');
        return '<tr class="age-row' + cls + '">'
          + '<th class="age-y">' + y + (msy[y] ? '<i class="age-dot"></i>' : '') + '</th>'
          + ps.map(function (p) {
            var a = ageOf(p, y);
            return '<td class="age-cell' + (a === '예정' ? ' planned' : '') + '">' + esc(a) + '</td>';
          }).join('')
          + '<td class="age-memo"><textarea class="age-note" rows="1" data-ageyear="' + y + '" placeholder="' + (y % 10 === 0 ? '10년 단위 계획' : '이 해에 할 일') + '">' + esc(notes[y] || '') + '</textarea></td>'
          + '</tr>';
      }).join('');
      table = '<div class="agetable-wrap"><table class="agetable">' + head + '<tbody>' + body + '</tbody></table></div>';
    } else {
      table = '<div class="card" style="padding:18px"><div class="mini-empty">구성원과 출생연도를 추가하면 2026년부터 기준 인물이 100세가 되는 해까지 표가 자동으로 만들어집니다.</div></div>';
    }

    var base = ps[0];
    var summary = base && end
      ? '<div class="age-sum">기준 <b>' + esc(base.name || '구성원') + '</b>(' + (num(base.birth) || '—') + '년) 한국나이 100세 = <b class="num">' + end + '</b>년 · ' + years.length + '행'
      + ' · 마일스톤 <b class="num">' + Object.keys(msy).length + '</b>개 표시</div>'
      : '';

    return '<section class="section" id="life-age100"><div class="sec-head"><div><div class="sec-title">' + icon('i-user') + '가족 100세 생애표</div>'
      + '<div class="sec-desc">2026년부터 기준 인물이 한국나이 100세가 되는 해까지 · 해마다 나이와 거시적 계획을 적어 둡니다</div></div>'
      + '<div class="sec-actions"><button class="btn primary" data-action="add-person">' + icon('i-plus') + '구성원 추가</button></div></div>'
      + '<div class="people">' + personChips() + '</div>'
      + (summary ? summary : '')
      + '<div class="age-tools"><div class="fchips">' + filters + '</div></div>'
      + table
      + '</section>';
  }

  function personModal(p) {
    var isNew = !p;
    var cur = p || { name: '', birth: '', planned: false };
    formModal({
      title: isNew ? '구성원 추가' : '구성원 수정',
      note: '첫 번째 구성원이 표의 기준이 됩니다. 출생연도는 4자리 숫자로 넣어 주세요.',
      fields: [
        { key: 'name', label: '이름 · 호칭', value: cur.name, placeholder: '예: 나 / 배우자 / 첫째', half: true },
        { key: 'birth', label: '출생연도', type: 'number', value: cur.birth || '', placeholder: '예: 1990', half: true },
        { key: 'planned', label: '예정', type: 'checkbox', value: cur.planned, checkLabel: '아직 태어나지 않음(예정)' }
      ],
      onSubmit: function (v) {
        if (!String(v.name).trim()) { toast('이름을 입력해 주세요'); return false; }
        var by = parseInt(v.birth, 10) || 0;
        if (!by || by < 1900 || by > 2100) { toast('출생연도를 4자리로 입력해 주세요'); return false; }
        var next = { name: String(v.name).trim(), birth: by, planned: !!v.planned };
        if (isNew) { next.id = uid('pp'); peopleList().push(next); }
        else { cur.name = next.name; cur.birth = next.birth; cur.planned = next.planned; }
        Store.save(); renderAll();
        toast(isNew ? '구성원을 추가했습니다' : '저장했습니다');
      }
    });
  }

  /* ---------- 마음 기록 (일기 · 중요한 기록 · 유서) ---------- */
  var MIND_CATS = [
    { v: 'diary', l: '오늘의 일기', cls: 'teal' },
    { v: 'important', l: '중요한 기록', cls: 'blue' },
    { v: 'will', l: '마음 공부 (유서)', cls: 'violet' }
  ];
  var MIND_MOODS = ['', '☀️ 맑음', '🌤️ 잔잔함', '⛅ 무덤덤', '🌧️ 가라앉음', '🌙 지침'];

  function mindList() { return (L().mindNotes = L().mindNotes || []); }
  function mindCat(v) {
    return MIND_CATS.filter(function (c) { return c.v === v; })[0] || MIND_CATS[0];
  }
  function mindDraftObj() {
    if (!mindDraft) mindDraft = { date: '', category: 'diary', title: '', content: '', mood: '' };
    if (!mindDraft.date) mindDraft.date = ymd(new Date());
    return mindDraft;
  }
  function mindSorted() {
    return mindList().slice().sort(function (a, b) {
      var d = String(b.date || '').localeCompare(String(a.date || ''));
      if (d) return d;
      return num(b.updatedAt) - num(a.updatedAt);
    });
  }
  function mindFind(id) {
    return mindList().filter(function (n) { return n.id === id; })[0] || null;
  }
  function mindMatch(n) {
    if (mindFilter !== 'all' && n.category !== mindFilter) return false;
    var q = String(mindQuery || '').trim().toLowerCase();
    if (!q) return true;
    var hay = String(n.title || '') + ' ' + String(n.content || '') + ' ' + mindCat(n.category).l;
    return hay.toLowerCase().indexOf(q) >= 0;
  }

  function mindCard(n) {
    var c = mindCat(n.category);
    var content = String(n.content || '');
    var long = cc(content) > 90 || (content.match(/\n/g) || []).length > 2;
    return '<article class="mind-card cat-' + c.v + '" data-action="toggle-mind" data-id="' + esc(n.id) + '">'
      + '<div class="mind-top">'
      + '<span class="mind-date num">' + esc(dots(n.date)) + '</span>'
      + '<span class="badge ' + c.cls + '">' + esc(c.l) + '</span>'
      + (n.mood ? '<span class="mind-mood">' + esc(n.mood) + '</span>' : '')
      + '<span class="row-acts">'
      + '<button class="iconbtn" data-action="edit-mind" data-id="' + esc(n.id) + '" aria-label="수정">' + icon('i-edit') + '</button>'
      + '<button class="iconbtn" data-action="del-mind" data-id="' + esc(n.id) + '" aria-label="삭제">' + icon('i-trash') + '</button>'
      + '</span></div>'
      + '<div class="mind-title">' + esc(n.title || '(제목 없음)') + '</div>'
      + (content ? '<div class="mind-body">' + esc(content) + '</div>' : '')
      + (long ? '<div class="mind-more">펼치기</div>' : '')
      + '</article>';
  }

  function mindChipsHTML() {
    var all = mindList();
    var counts = { all: all.length };
    MIND_CATS.forEach(function (c) { counts[c.v] = 0; });
    all.forEach(function (n) { if (counts[n.category] !== undefined) counts[n.category]++; });
    var defs = [{ v: 'all', l: '전체' }].concat(MIND_CATS.map(function (c) { return { v: c.v, l: c.l }; }));
    return defs.map(function (f) {
      return '<button class="fchip' + (mindFilter === f.v ? ' on' : '') + '" data-action="filter-mind" data-f="' + f.v + '">'
        + esc(f.l) + ' <b class="num">' + (counts[f.v] || 0) + '</b></button>';
    }).join('');
  }

  function mindResultsHTML() {
    var q = String(mindQuery || '').trim();
    var shown = mindSorted().filter(mindMatch);
    var meta = shown.length
      ? '기록 <b class="num">' + shown.length + '</b>개' + (q ? ' · ‘' + esc(q) + '’ 검색' : '') + ' · 최신 날짜순'
      : (q ? '‘' + esc(q) + '’와 맞는 기록이 없습니다' : '아직 기록이 없습니다');
    var body = shown.length
      ? '<div class="mind-list">' + shown.map(mindCard).join('') + '</div>'
      : '<div class="card mind-empty"><b>' + (q ? '검색 결과가 없습니다' : '첫 기록을 남겨 보세요') + '</b>'
        + '<span>' + (q ? '다른 낱말로 찾아보거나 검색어를 지워 보세요.' : '오늘의 일기 한 줄이면 충분해요. 위 카드에 적고 저장을 눌러 주세요.') + '</span></div>';
    return '<div class="mind-count">' + meta + '</div>' + body;
  }

  function renderMind() {
    var chips = $('#mind-chips');
    if (chips) chips.innerHTML = mindChipsHTML();
    var res = $('#mind-results');
    if (res) res.innerHTML = mindResultsHTML();
  }

  function mindCompose() {
    var d = mindDraftObj();
    var catOpts = MIND_CATS.map(function (c) {
      return '<option value="' + c.v + '"' + (d.category === c.v ? ' selected' : '') + '>' + esc(c.l) + '</option>';
    }).join('');
    var moodOpts = MIND_MOODS.map(function (m) {
      return '<option value="' + esc(m) + '"' + (d.mood === m ? ' selected' : '') + '>' + (m ? esc(m) : '선택 안 함') + '</option>';
    }).join('');
    return '<div class="card mind-compose" id="mind-compose">'
      + '<div class="mc-head"><b>새 기록</b><span>쓰고 나서 저장을 눌러 주세요</span></div>'
      + '<div class="two">'
      + '<div class="field"><label for="mind-date">날짜</label><input type="date" id="mind-date" value="' + esc(d.date) + '"></div>'
      + '<div class="field"><label for="mind-cat">분류</label><select id="mind-cat">' + catOpts + '</select></div>'
      + '</div>'
      + '<div class="two">'
      + '<div class="field"><label for="mind-title">제목 <small>선택</small></label><input type="text" id="mind-title" maxlength="80" value="' + esc(d.title) + '" placeholder="예: 오늘 마음에 남은 것"></div>'
      + '<div class="field"><label for="mind-mood">오늘의 마음 <small>선택</small></label><select id="mind-mood">' + moodOpts + '</select></div>'
      + '</div>'
      + '<div class="field"><label for="mind-content">본문</label>'
      + '<textarea id="mind-content" rows="9" placeholder="지금 마음에 있는 그대로, 정해진 형식 없이 적어 두세요.">' + esc(d.content) + '</textarea>'
      + '</div>'
      + '<div class="mc-foot"><span class="mc-count" id="mind-count">' + cc(d.content) + '자</span>'
      + '<button class="btn primary" data-action="save-mind">' + icon('i-check') + '저장</button></div>'
      + '</div>';
  }

  function mindSection() {
    var banner = '<div class="card mind-banner">'
      + '<div class="mb-ico">' + icon('i-pencil') + '</div>'
      + '<div class="mb-text"><b>마음 공부의 연장선, 채점하지 않는 공간</b>'
      + '<p>오늘의 일기, 잊고 싶지 않은 중요한 기록, 가끔 써 보는 유서까지. 형식 없이 지금 마음에 있는 그대로 적어 두세요. 읽고 고칠 사람은 나 하나뿐입니다.</p>'
      + '<p class="mb-mini">글은 이 기기에 저장되고, 로그인해 동기화하면 내 계정에도 함께 보관됩니다. 화면 왼쪽 아래 <b>잠금</b>으로 비밀번호를 걸어 두면 열 때마다 확인합니다.</p></div></div>';
    var tools = '<div class="mind-tools">'
      + '<div class="fchips" id="mind-chips">' + mindChipsHTML() + '</div>'
      + '<div class="mind-search"><input type="search" id="mind-search" value="' + esc(mindQuery) + '" placeholder="제목·본문 검색" aria-label="기록 검색">'
      + '<button class="mind-search-clear" data-action="clear-mind-search" aria-label="검색어 지우기">' + icon('i-x') + '</button></div>'
      + '</div>';
    return '<section class="section" id="life-mind">'
      + '<div class="sec-head"><div><div class="sec-title">' + icon('i-pencil') + '마음 기록</div>'
      + '<div class="sec-desc">일기 · 중요한 기록 · 마음 공부(유서) — 쓰고 싶은 만큼만</div></div>'
      + '<div class="sec-actions"><button class="btn" data-action="focus-mind">' + icon('i-plus') + '기록 쓰기</button></div></div>'
      + banner + mindCompose() + tools
      + '<div id="mind-results">' + mindResultsHTML() + '</div>'
      + '</section>';
  }

  function mindModal(n) {
    var catOpts = MIND_CATS.map(function (c) { return { v: c.v, l: c.l }; });
    var moodOpts = MIND_MOODS.map(function (m) { return { v: m, l: m || '선택 안 함' }; });
    formModal({
      title: '기록 수정',
      fields: [
        { key: 'date', label: '날짜', type: 'date', value: n.date, half: true },
        { key: 'category', label: '분류', type: 'select', value: n.category, options: catOpts, half: true },
        { key: 'title', label: '제목', value: n.title, placeholder: '비워 두어도 됩니다' },
        { key: 'content', label: '본문', type: 'textarea', value: n.content },
        { key: 'mood', label: '오늘의 마음', type: 'select', value: n.mood || '', options: moodOpts }
      ],
      onSubmit: function (v) {
        n.date = String(v.date || '').slice(0, 10) || n.date;
        n.category = v.category || 'diary';
        n.title = String(v.title || '');
        n.content = String(v.content || '');
        n.mood = String(v.mood || '');
        n.updatedAt = Date.now();
        Store.save();
        renderMind();
        toast('수정했습니다');
      }
    });
  }

  /* ============================================================
     인생계획 · 저축 대시보드
     ============================================================ */
  var SAVE_CATS = ['아이들 자산형성', '노후 대비', '주거·목적자금', '비상금', '기타'];
  var saveFilter = 'all';
  var saveMemoTimer = null;

  function SV() {
    return (L().savings = L().savings || { monthlyBudget: 0, items: [], checklist: [], lastReview: '' });
  }
  function svItems() { return (SV().items = SV().items || []); }
  function svFind(id) { return svItems().filter(function (x) { return x.id === id; })[0]; }
  function svCatCls(cat) {
    return {
      '아이들 자산형성': 'blue', '노후 대비': 'violet', '주거·목적자금': 'teal', '비상금': 'green', '기타': 'gray'
    }[cat] || 'gray';
  }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function won(n) { return Math.round(num(n)).toLocaleString('ko-KR') + '원'; }
  /* 금액을 '1억 5,000만' 처럼 읽기 쉽게 줄입니다 */
  function wonShort(n) {
    n = Math.round(num(n));
    if (n <= 0) return '0원';
    if (n < 10000) return n.toLocaleString('ko-KR') + '원';
    var eok = Math.floor(n / 1e8), man = Math.round((n % 1e8) / 1e4);
    if (eok && man) return eok + '억 ' + man.toLocaleString('ko-KR') + '만';
    if (eok) return eok + '억';
    return man.toLocaleString('ko-KR') + '만';
  }
  /* 목표 연도까지 남은 개월(연말 기준) */
  function svMonths(year) {
    var now = new Date();
    if (!year) return 0;
    return Math.max(0, (year - now.getFullYear()) * 12 + (12 - now.getMonth() - 1));
  }
  function svRate(it) { return num(it.rate) / 100 / 12; }
  /* 목표 시점까지 필요한 월 저축액(현재 금액·수익률 반영) */
  function svNeedMonthly(it) {
    var G = num(it.goal), P = num(it.now);
    if (!G || G <= P) return 0;
    var m = svMonths(it.year);
    if (!it.year || m <= 0) return G - P;
    var r = svRate(it);
    if (r > 0) {
      var fv = P * Math.pow(1 + r, m);
      if (fv >= G) return 0;
      return Math.max(0, Math.round((G - fv) * r / (Math.pow(1 + r, m) - 1)));
    }
    return Math.max(0, Math.round((G - P) / m));
  }
  /* 지금 월 저축액으로 목표에 도달하는 데 걸리는 개월 */
  function svEtaMonths(it) {
    var G = num(it.goal), P = num(it.now), pmt = num(it.monthly), r = svRate(it);
    if (G <= 0 || P >= G) return 0;
    if (r > 0) {
      var a = P * r + pmt, b = G * r + pmt;
      if (a <= 0 || b <= 0 || b <= a) return Infinity;
      return Math.log(b / a) / Math.log(1 + r);
    }
    if (pmt <= 0) return Infinity;
    return (G - P) / pmt;
  }
  function svEtaText(it) {
    if (num(it.goal) <= 0) return { t: '목표 금액을 넣어 주세요', cls: '', late: 0 };
    if (num(it.now) >= num(it.goal)) return { t: '목표 달성', cls: 'ok', late: 0 };
    var n = svEtaMonths(it);
    if (!isFinite(n)) return { t: '월 저축액을 넣으면 계산돼요', cls: '', late: 0 };
    if (n > 720) return { t: '60년 넘게 걸려요', cls: 'over', late: 0 };
    var m = Math.ceil(n);
    var d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() + m);
    var cls = '';
    if (it.year) cls = d.getFullYear() > num(it.year) ? 'over' : 'ok';
    return {
      t: d.getFullYear() + '.' + p2(d.getMonth() + 1) + ' 무렵',
      cls: cls,
      late: it.year ? Math.max(0, d.getFullYear() - num(it.year)) : 0
    };
  }

  function saveSummary() {
    var items = svItems();
    var goal = 0, now = 0, monthly = 0, need = 0;
    items.forEach(function (x) {
      goal += num(x.goal); now += num(x.now); monthly += num(x.monthly); need += svNeedMonthly(x);
    });
    return {
      goal: goal, now: now, monthly: monthly, need: need,
      pct: goal ? Math.round(now / goal * 100) : 0,
      diff: monthly - need,
      count: items.length
    };
  }

  function saveKpis() {
    var s = saveSummary();
    var diffTxt = !s.count ? '목표를 추가해 보세요'
      : (s.diff >= 0 ? '월 ' + wonShort(s.diff) + ' 여유' : '월 ' + wonShort(-s.diff) + ' 부족');
    return '<div class="kpis save-kpis">'
      + '<div class="kpi hero"><div class="k">' + icon('i-wallet') + '총 목표액</div>'
      + '<div class="v">' + wonShort(s.goal) + '</div>'
      + '<div class="s">목표 ' + s.count + '개 · 전체 달성률 ' + s.pct + '%</div>'
      + '<div class="bar sv-herobar"><i style="width:' + Math.max(0, Math.min(100, s.pct)) + '%"></i></div></div>'
      + '<div class="kpi"><div class="k">' + icon('i-chart') + '지금까지 모은 금액</div>'
      + '<div class="v">' + wonShort(s.now) + '</div>'
      + '<div class="s">전체 목표의 ' + s.pct + '%</div></div>'
      + '<div class="kpi"><div class="k">' + icon('i-plus') + '월 총 저축액</div>'
      + '<div class="v">' + wonShort(s.monthly) + '</div>'
      + '<div class="s">항목별 월 납입 합계</div></div>'
      + '<div class="kpi' + (s.count && s.diff < 0 ? ' warn' : '') + '"><div class="k">' + icon('i-target') + '예상 월 부족 / 여유</div>'
      + '<div class="v ' + (!s.count ? '' : (s.diff >= 0 ? 'ok' : 'over')) + '">' + diffTxt + '</div>'
      + '<div class="s">' + (!s.count ? '목표 시점까지 필요한 금액을 계산합니다'
        : (s.diff >= 0 ? '이대로면 목표 시점을 맞출 수 있어요' : '필요 월 ' + wonShort(s.need) + ' · 계획 ' + wonShort(s.monthly))) + '</div></div>'
      + '</div>';
  }

  function saveChips() {
    var items = svItems();
    var counts = { all: items.length };
    SAVE_CATS.forEach(function (c) { counts[c] = 0; });
    items.forEach(function (x) { if (counts[x.cat] !== undefined) counts[x.cat]++; });
    var defs = [{ v: 'all', l: '전체' }].concat(SAVE_CATS.map(function (c) { return { v: c, l: c }; }));
    return defs.map(function (f) {
      return '<button class="fchip' + (saveFilter === f.v ? ' on' : '') + '" data-action="filter-save" data-f="' + esc(f.v) + '">'
        + esc(f.l) + ' <b class="num">' + (counts[f.v] || 0) + '</b></button>';
    }).join('');
  }

  function savingCard(it) {
    var goal = num(it.goal), now = num(it.now);
    var pct = goal ? Math.round(now / goal * 100) : 0;
    var need = svNeedMonthly(it);
    var eta = svEtaText(it);
    var left = it.year ? svMonths(it.year) : 0;
    var leftTxt = !it.year ? '목표 시점 미입력'
      : (left > 0 ? '목표까지 ' + Math.floor(left / 12) + '년 ' + (left % 12) + '개월'
        : (num(it.year) < new Date().getFullYear() ? '목표 시점이 지났어요' : '올해 안에 도달해야 해요'));
    var overNeed = need > num(it.monthly);
    return '<article class="card save-card' + (goal && now >= goal ? ' done' : '') + '">'
      + '<div class="sv-top"><div class="sv-titlewrap"><span class="badge ' + svCatCls(it.cat) + '">' + esc(it.cat) + '</span>'
      + '<b>' + esc(it.title || '목표') + '</b></div>'
      + '<span class="row-acts">'
      + '<button class="iconbtn" data-action="edit-saving" data-id="' + it.id + '" aria-label="수정">' + icon('i-edit') + '</button>'
      + '<button class="iconbtn" data-action="del-saving" data-id="' + it.id + '" aria-label="삭제">' + icon('i-trash') + '</button>'
      + '</span></div>'
      + '<div class="sv-meta">'
      + (it.who ? '<span>대상 <b>' + esc(it.who) + '</b></span>' : '')
      + '<span>목표 <b>' + (it.year ? it.year + '년' : '—') + '</b></span>'
      + '<span>' + esc(leftTxt) + '</span>'
      + '</div>'
      + '<div class="sv-amounts">'
      + '<div><i>목표 금액</i><b class="num">' + wonShort(goal) + '</b></div>'
      + '<div><i>현재 금액</i><label class="sv-cur"><input type="number" min="0" step="10000" data-svnow="' + it.id + '" value="' + now + '" aria-label="현재 금액"><em>원</em></label></div>'
      + '<div><i>달성률</i><b class="num">' + pct + '<small>%</small></b></div>'
      + '</div>'
      + bar(pct, pct >= 100 ? 'green' : '')
      + '<div class="sv-plan">'
      + '<div><span>월 저축액</span><b class="num">' + wonShort(it.monthly) + '</b></div>'
      + '<div><span>목표까지 필요</span><b class="num' + (overNeed ? ' over' : '') + '">' + wonShort(need) + '<em>/월</em></b></div>'
      + '<div><span>예상 도달</span><b class="' + (eta.cls === 'over' ? 'over' : (eta.cls === 'ok' ? 'ok' : '')) + '">' + esc(eta.t) + '</b></div>'
      + '</div>'
      + (eta.late ? '<div class="sv-warn">' + icon('i-clock') + '지금 속도면 목표보다 ' + eta.late + '년 늦어요 · 필요 월 ' + wonShort(need) + '</div>' : '')
      + (it.note ? '<div class="sv-memo">' + esc(it.note) + '</div>' : '')
      + '<div class="sv-rate"><label for="svr-' + it.id + '">연 수익률 <b class="num" data-svrateval="' + it.id + '">' + (Math.round(num(it.rate) * 10) / 10).toFixed(1) + '%</b></label>'
      + '<input type="range" id="svr-' + it.id + '" min="0" max="10" step="0.5" value="' + num(it.rate) + '" data-svrate="' + it.id + '"></div>'
      + '</article>';
  }

  function saveAllocBlock() {
    var s = saveSummary();
    var budget = num(SV().monthlyBudget);
    var rows = svItems().map(function (x) {
      var share = s.monthly ? Math.round(num(x.monthly) / s.monthly * 100) : 0;
      return '<div class="sv-arow">'
        + '<span class="badge ' + svCatCls(x.cat) + '">' + esc(x.cat) + '</span>'
        + '<b class="sv-aname">' + esc(x.title || '목표') + '</b>'
        + '<label class="sv-ainp"><input type="number" min="0" step="10000" data-svmonthly="' + x.id + '" value="' + num(x.monthly) + '" aria-label="월 납입액"><em>원</em></label>'
        + '<span class="sv-ashare num">' + share + '%</span>'
        + '</div>';
    }).join('');
    var rest = budget - s.monthly;
    return '<div class="card save-alloc">'
      + '<div class="sv-alloc-head"><div class="sv-alloc-t"><b>' + icon('i-wallet') + '월 저축 배분표</b>'
      + '<span>항목별 월 납입액을 합쳐 전체 월 저축 가능액과 비교합니다</span></div>'
      + '<label class="sv-budget">월 저축 가능액 <input type="number" min="0" step="10000" data-svbudget value="' + budget + '"><em>원</em></label></div>'
      + (rows ? '<div class="sv-arows">' + rows + '</div>' : '<div class="mini-empty" style="padding:14px 2px">목표를 추가하면 항목별 배분이 여기에 나옵니다</div>')
      + '<div class="sv-atotal">'
      + '<span>납입 합계 <b class="num">' + won(s.monthly) + '</b></span>'
      + '<span>가능액 <b class="num">' + won(budget) + '</b></span>'
      + '<span class="badge ' + (rest >= 0 ? 'green' : 'amber') + '">' + (rest >= 0 ? '잔여 ' + won(rest) : '초과 ' + won(-rest)) + '</span>'
      + '</div></div>';
  }

  function saveCheckBlock() {
    var list = (SV().checklist = SV().checklist || []);
    var done = list.filter(function (c) { return c.done; }).length;
    var rows = list.map(function (c) {
      return '<div class="sv-crow' + (c.done ? ' done' : '') + '">'
        + '<label class="sv-cchk"><input type="checkbox" data-svcheck="' + c.id + '"' + (c.done ? ' checked' : '') + '><span>' + icon('i-check') + '</span></label>'
        + '<div class="sv-cmain"><b>' + esc(c.text || '점검 항목') + '</b>'
        + '<input type="text" class="sv-cmemo" data-svcmemo="' + c.id + '" value="' + esc(c.memo || '') + '" placeholder="메모"></div>'
        + '<button class="iconbtn" data-action="del-savecheck" data-id="' + c.id + '" aria-label="삭제">' + icon('i-trash') + '</button>'
        + '</div>';
    }).join('') || '<div class="mini-empty" style="padding:12px 2px">점검 항목을 추가해 보세요</div>';
    return '<div class="card save-check">'
      + '<div class="sv-alloc-head"><div class="sv-alloc-t"><b>' + icon('i-check') + '연간 점검 체크리스트</b>'
      + '<span>해마다 한 번씩 · 적립액·만기·비상금을 점검합니다</span></div>'
      + '<div class="sv-review"><label>마지막 점검 <input type="date" data-svreview value="' + esc(SV().lastReview || '') + '"></label>'
      + '<span class="chip blue">' + done + ' / ' + list.length + '</span></div></div>'
      + '<div class="sv-crows">' + rows + '</div>'
      + '<div class="additem sv-cadd"><input type="text" data-svchecktext placeholder="점검 항목 추가 · 예: 자녀 보험 만기 확인">'
      + '<button class="btn sm" data-action="add-savecheck">' + icon('i-plus') + '추가</button></div>'
      + '</div>';
  }

  function savingsSection() {
    var items = svItems();
    var shown = items.filter(function (x) { return saveFilter === 'all' || x.cat === saveFilter; });
    var cards = shown.map(savingCard).join('');
    var empty = '<div class="card sv-empty"><b>아직 저축 목표가 없어요</b>'
      + '<span>아이들 자산형성 · 노후 대비 · 주거·목적자금 · 비상금으로 나눠 목표를 세워 보세요. 입력한 금액은 이 기기와 내 계정에만 저장됩니다.</span>'
      + '<div class="sv-empty-actions"><button class="btn primary" data-action="add-saving">' + icon('i-plus') + '목표 추가</button>'
      + '<button class="btn" data-action="seed-saving">예시 항목 넣기</button></div></div>';
    return '<section class="section" id="life-savings">'
      + '<div class="sec-head"><div><div class="sec-title">' + icon('i-wallet') + '저축 대시보드</div>'
      + '<div class="sec-desc">목적별 목표 · 달성률 · 필요 월 저축액 · 연간 점검을 한눈에</div></div>'
      + '<div class="sec-actions"><button class="btn primary" data-action="add-saving">' + icon('i-plus') + '목표 추가</button></div></div>'
      + saveKpis()
      + (items.length ? '<div class="fchips sv-chips">' + saveChips() + '</div>' : '')
      + (shown.length ? '<div class="save-grid">' + cards + '</div>'
        : (items.length ? '<div class="card sv-empty"><b>이 분류에는 목표가 없어요</b><span>다른 분류를 골라 보거나 새 목표를 추가해 보세요.</span></div>' : empty))
      + saveAllocBlock()
      + saveCheckBlock()
      + '</section>';
  }

  function savingModal(it) {
    var isNew = !it;
    var cur = it || {
      title: '', cat: '아이들 자산형성', who: '', year: new Date().getFullYear() + 5,
      goal: 0, now: 0, monthly: 0, rate: 3, note: ''
    };
    formModal({
      title: isNew ? '저축 목표 추가' : '저축 목표 수정',
      note: '금액은 원 단위로 넣어 주세요. 입력한 내용은 이 기기와 내 계정에만 저장됩니다.',
      fields: [
        { key: 'title', label: '목표 이름', value: cur.title, placeholder: '예: 첫째 교육비 적립' },
        { key: 'cat', label: '분류', type: 'select', value: cur.cat, options: SAVE_CATS.map(function (c) { return { v: c, l: c }; }), half: true },
        { key: 'who', label: '대상', value: cur.who, placeholder: '예: 첫째 / 둘째 / 부부 / 가정', half: true },
        { key: 'year', label: '목표 시점 (연도)', type: 'number', value: cur.year, placeholder: '예: 2033', half: true },
        { key: 'rate', label: '참고 수익률 (연 %)', type: 'number', value: cur.rate, placeholder: '예: 3', half: true, hint: '기본 3% · 카드에서 슬라이더로도 조절' },
        { key: 'goal', label: '목표 금액 (원)', type: 'number', value: cur.goal },
        { key: 'now', label: '현재 금액 (원)', type: 'number', value: cur.now, half: true },
        { key: 'monthly', label: '월 저축액 (원)', type: 'number', value: cur.monthly, half: true },
        { key: 'note', label: '메모 (선택)', type: 'textarea', value: cur.note, placeholder: '예: 청약저축 연 240만원' }
      ],
      onSubmit: function (v) {
        if (!String(v.title).trim()) { toast('목표 이름을 입력해 주세요'); return false; }
        var rec = {
          id: isNew ? uid('sv') : it.id,
          title: String(v.title).trim(),
          cat: SAVE_CATS.indexOf(v.cat) >= 0 ? v.cat : '기타',
          who: String(v.who || '').trim(),
          year: parseInt(v.year, 10) || 0,
          goal: Math.max(0, Math.round(num(v.goal))),
          now: Math.max(0, Math.round(num(v.now))),
          monthly: Math.max(0, Math.round(num(v.monthly))),
          rate: Math.min(20, Math.max(0, Math.round(num(v.rate) * 10) / 10)),
          note: String(v.note || '')
        };
        if (isNew) svItems().push(rec);
        else Object.keys(rec).forEach(function (k) { it[k] = rec[k]; });
        Store.save();
        renderAll();
        toast(isNew ? '목표를 추가했습니다' : '저장했습니다');
      }
    });
  }

  /* ============================================================
     인생계획 · 아이 성장 대시보드
     ============================================================ */
  var KID_STAGES = [
    { key: 'home', label: '가정 보육', range: '만 0세', from: 0, to: 11, items: [
      '수면·식사 루틴 잡아 주기', '그림책 매일 조금씩 읽어 주기', '물놀이·감각 놀이로 몸 감각 키우기',
      '화면(미디어) 노출 규칙 정하기', '이름 부르면 쳐다보기 같은 상호작용 놀이', '낮잠·밤잠 시간 일정하게'
    ] },
    { key: 'daycare', label: '어린이집', range: '만 1~2세', from: 12, to: 35, items: [
      '등원·하원 인사와 하루 이야기 나누기', '스스로 먹고 정리하는 습관', '친구와 놀이 규칙(차례·양보) 연습',
      '그림책·노래로 말문 트기', '건강 검진·예방접종 일정 확인', '가방·옷 스스로 챙기기'
    ] },
    { key: 'kg', label: '유치원', range: '만 3~5세', from: 36, to: 71, items: [
      '한글·숫자 놀이로 흥미 붙이기 (학습지보다 놀이)', '수영·줄넘기 같은 기초 운동', '감정을 말로 표현하기 연습',
      '친구 갈등 상황에서 말로 풀기', '그림·만들기 등 좋아하는 활동 깊게', '초등 입학 준비(가방·화장실·시간 개념)'
    ] },
    { key: 'elem-low', label: '초등학교 저학년', range: '초1~3', from: 72, to: 107, items: [
      '용돈기입장·저축 습관 들이기', '매일 독서 20분 루틴', '숙제 스스로 챙기는 시간표',
      '영어·악기 등 흥미 탐색 (강요 없이)', '친구 관계·학교생활 이야기 자주 듣기', '자전거·수영 같은 평생 운동 하나'
    ] },
    { key: 'elem-high', label: '초등학교 고학년', range: '초4~6', from: 108, to: 143, items: [
      '공부 계획 스스로 세우기', '관심 분야 깊이 파기(독서·프로젝트)', '휴대폰·게임 규칙 함께 정하기',
      '경제·용돈 관리 확장(목표 저축)', '사춘기 몸·마음 변화 미리 알려 주기', '중학교 진학 정보 함께 알아보기'
    ] },
    { key: 'teen', label: '중·고등 · 이후', range: '중1 이후', from: 144, to: 999, items: [
      '진로·적성 탐색 대화 이어 가기', '스스로 목표 세우고 점검하는 습관', '건강·수면·운동 리듬 지키기',
      '금융·생활 기본기(계좌·세금·약속)', '필요할 때 도움 요청하는 관계 유지', '부모와의 대화 시간 정기적으로'
    ] }
  ];
  var KID_PROFILE = [
    { key: 'likes', title: '❤️ 좋아하는 것', ph: '예: 자동차, 바깥놀이' },
    { key: 'interests', title: '✨ 흥미 있어 하는 것', ph: '예: 공룡, 물놀이' },
    { key: 'strengths', title: '🌟 잘하는 것 · 강점', ph: '예: 인사 잘하기' },
    { key: 'cautions', title: '⚠️ 조심해야 할 것', ph: '예: 알레르기, 예민한 부분' },
    { key: 'rhythm', title: '🏡 가정 리듬 약속', ph: '예: 8시 반 잠자리, 화면 20분' }
  ];
  var KID_TAGS = [
    { v: '좋아함', cls: 'teal' }, { v: '흥미', cls: 'blue' }, { v: '건강', cls: 'amber' },
    { v: '생활', cls: 'green' }, { v: '기타', cls: 'gray' }
  ];
  var childStage = '';
  var childTag = 'all';
  var childQuery = '';
  var kidMemoTimer = null;

  function CH() { return (L().child = L().child || { kids: [], activeId: '', lastStage: '' }); }
  function kidList() { return (CH().kids = CH().kids || []); }
  function kidFind(id) { return kidList().filter(function (k) { return k.id === id; })[0]; }
  function activeKid() {
    var c = CH();
    var k = kidFind(c.activeId);
    if (!k && kidList().length) { k = kidList()[0]; c.activeId = k.id; }
    return k || null;
  }
  function kidMonths(k) {
    var m = /^(\d{4})-(\d{2})$/.exec(String((k && k.birth) || ''));
    if (!m) return null;
    var now = new Date();
    var n = (now.getFullYear() - parseInt(m[1], 10)) * 12 + (now.getMonth() + 1 - parseInt(m[2], 10));
    return n >= 0 ? n : null;
  }
  function kidKoreanAge(k) {
    var m = /^(\d{4})-/.exec(String((k && k.birth) || ''));
    if (!m) return null;
    return new Date().getFullYear() - parseInt(m[1], 10) + 1;
  }
  function kidStageNow(k) {
    var n = kidMonths(k);
    if (n === null) return null;
    return KID_STAGES.filter(function (s) { return n >= s.from && n <= s.to; })[0] || KID_STAGES[KID_STAGES.length - 1];
  }
  function kidStageData(k, key) {
    k.stages = k.stages || {};
    var d = k.stages[key];
    if (!d || typeof d !== 'object') d = k.stages[key] = { done: {}, custom: [], memo: '' };
    if (!d.done || typeof d.done !== 'object') d.done = {};
    if (!Array.isArray(d.custom)) d.custom = [];
    if (typeof d.memo !== 'string') d.memo = '';
    return d;
  }
  function kidStageStats(k, key) {
    var def = KID_STAGES.filter(function (s) { return s.key === key; })[0];
    var d = kidStageData(k, key);
    var total = (def ? def.items.length : 0) + d.custom.length;
    var done = 0;
    if (def) def.items.forEach(function (t, i) { if (d.done[key + '-' + i]) done++; });
    d.custom.forEach(function (c) { if (c.done) done++; });
    return { done: done, total: total };
  }
  function kidTagCls(t) {
    var f = KID_TAGS.filter(function (x) { return x.v === t; })[0];
    return f ? f.cls : 'gray';
  }

  function kidChips() {
    var list = kidList();
    var act = activeKid();
    return list.map(function (k) {
      var on = act && act.id === k.id;
      return '<span class="kchip' + (on ? ' on' : '') + '">'
        + '<button class="kchip-main" data-action="select-kid" data-id="' + k.id + '"><b>' + esc(k.name || '아이') + '</b>'
        + '<em>' + (k.birth ? esc(k.birth.replace('-', '.')) + ' 출생' : '출생연월 입력') + '</em></button>'
        + '<button class="kchip-ico" data-action="edit-kid" data-id="' + k.id + '" aria-label="수정">' + icon('i-edit') + '</button>'
        + (list.length > 1 ? '<button class="kchip-ico" data-action="del-kid" data-id="' + k.id + '" aria-label="삭제">' + icon('i-x') + '</button>' : '')
        + '</span>';
    }).join('');
  }

  function kidHero(k) {
    var cur = kidStageNow(k);
    var months = kidMonths(k);
    var korAge = kidKoreanAge(k);
    var obs = 0;
    KID_PROFILE.forEach(function (g) { obs += ((k.profile || {})[g.key] || []).length; });
    var stageDone = 0, stageTotal = 0;
    KID_STAGES.forEach(function (s) { var st = kidStageStats(k, s.key); stageDone += st.done; stageTotal += st.total; });
    return '<div class="card kid-hero">'
      + '<div class="kh-l"><div class="kh-k">CHILD GROWTH</div>'
      + '<div class="kh-name">' + esc(k.name || '아이') + (cur ? ' <span class="badge blue">' + esc(cur.label) + ' 시기</span>' : '') + '</div>'
      + '<div class="kh-sub">' + (k.birth ? esc(k.birth.replace('-', '.')) + ' 출생 · ' : '')
      + (months === null ? '출생연월을 넣으면 개월 수가 자동으로 계산됩니다'
        : '만 ' + months + '개월' + (korAge ? ' · 한국나이 ' + korAge + '살' : '')) + '</div>'
      + '<div class="kh-note">' + icon('i-sprout') + '<span>아이의 속도가 우선이에요. 단계별 체크는 참고용입니다.</span></div></div>'
      + '<div class="kh-r">'
      + '<div class="kh-stat"><span>단계 체크</span><b class="num">' + stageDone + '<small>/' + stageTotal + '</small></b></div>'
      + '<div class="kh-stat"><span>관찰 카드</span><b class="num">' + obs + '<small>개</small></b></div>'
      + '<div class="kh-stat"><span>성장 기록</span><b class="num">' + (k.logs || []).length + '<small>개</small></b></div>'
      + '</div></div>';
  }

  function kidStageRail(k) {
    var cur = kidStageNow(k);
    var open = childStage || (cur ? cur.key : KID_STAGES[0].key);
    return '<div class="kid-rail">' + KID_STAGES.map(function (s, i) {
      var st = kidStageStats(k, s.key);
      var pct = st.total ? Math.round(st.done / st.total * 100) : 0;
      var cls = (open === s.key ? ' on' : '') + (cur && cur.key === s.key ? ' now' : '') + (st.total && st.done >= st.total ? ' full' : '');
      return '<button class="kid-step' + cls + '" data-action="open-kid-stage" data-k="' + s.key + '">'
        + '<span class="ks-no num">' + (i + 1) + '</span>'
        + '<b>' + esc(s.label) + '</b><em>' + esc(s.range) + '</em>'
        + '<span class="ks-bar"><i style="width:' + pct + '%"></i></span>'
        + '<span class="ks-p num">' + st.done + '/' + st.total + '</span>'
        + '</button>';
    }).join('') + '</div>';
  }

  function kidStagePanel(k) {
    var cur = kidStageNow(k);
    var key = childStage || (cur ? cur.key : KID_STAGES[0].key);
    var def = KID_STAGES.filter(function (s) { return s.key === key; })[0] || KID_STAGES[0];
    var data = kidStageData(k, def.key);
    var rows = def.items.map(function (txt, i) {
      var id = def.key + '-' + i;
      return '<label class="kid-check' + (data.done[id] ? ' done' : '') + '">'
        + '<input type="checkbox" data-kstage="' + def.key + '" data-i="' + id + '"' + (data.done[id] ? ' checked' : '') + '>'
        + '<span>' + esc(txt) + '</span></label>';
    }).join('');
    var custom = data.custom.map(function (c) {
      return '<div class="kid-check own' + (c.done ? ' done' : '') + '">'
        + '<label class="kc-main"><input type="checkbox" data-kcustom="' + c.id + '" data-k="' + def.key + '"' + (c.done ? ' checked' : '') + '><span>' + esc(c.text) + '</span></label>'
        + '<button class="iconbtn" data-action="del-kcustom" data-k="' + def.key + '" data-id="' + c.id + '" aria-label="삭제">' + icon('i-x') + '</button></div>';
    }).join('');
    var st = kidStageStats(k, def.key);
    return '<div class="card kid-panel">'
      + '<div class="kpn-head"><div><b>' + esc(def.label) + '</b><span>' + esc(def.range) + ' · 이 시기에 시작·준비하면 좋은 것</span></div>'
      + '<span class="chip blue">완료 <b class="num">' + st.done + '</b>/' + st.total + '</span></div>'
      + '<div class="kpn-list">' + rows + custom + '</div>'
      + '<div class="additem kid-add"><input type="text" data-kadd="' + def.key + '" placeholder="직접 항목 추가 · 예: 유치원 적응 놀이">'
      + '<button class="btn sm" data-action="add-kcustom" data-k="' + def.key + '">' + icon('i-plus') + '추가</button></div>'
      + '<textarea class="kid-memo" data-kmemo="' + def.key + '" rows="2" placeholder="이 시기 메모 — 요즘 어떻게 지내는지, 준비할 것">' + esc(data.memo) + '</textarea>'
      + '</div>';
  }

  function kidProfileCards(k) {
    k.profile = k.profile || {};
    return '<div class="kid-profile">' + KID_PROFILE.map(function (g) {
      var list = (k.profile[g.key] = k.profile[g.key] || []);
      var rows = list.map(function (x) {
        return '<div class="kp-row"><span>' + esc(x.text) + '</span>'
          + '<button class="iconbtn" data-action="edit-kprofile" data-g="' + g.key + '" data-id="' + x.id + '" aria-label="수정">' + icon('i-edit') + '</button>'
          + '<button class="iconbtn" data-action="del-kprofile" data-g="' + g.key + '" data-id="' + x.id + '" aria-label="삭제">' + icon('i-x') + '</button></div>';
      }).join('') || '<div class="mini-empty kp-empty">한 줄씩 적어 보세요</div>';
      return '<div class="card kid-pcard kid-' + g.key + '">'
        + '<div class="kp-head"><b>' + g.title + '</b><span class="num">' + list.length + '</span></div>'
        + '<div class="kp-list">' + rows + '</div>'
        + '<div class="kp-add"><input type="text" id="kp-' + g.key + '" placeholder="' + esc(g.ph) + '">'
        + '<button class="btn sm" data-action="add-kprofile" data-g="' + g.key + '">' + icon('i-plus') + '추가</button></div>'
        + '</div>';
    }).join('') + '</div>';
  }

  function kidLogChips(k) {
    var logs = k.logs || [];
    var counts = { all: logs.length };
    KID_TAGS.forEach(function (t) { counts[t.v] = 0; });
    logs.forEach(function (l) { if (counts[l.tag] !== undefined) counts[l.tag]++; });
    var defs = [{ v: 'all', l: '전체' }].concat(KID_TAGS.map(function (t) { return { v: t.v, l: t.v }; }));
    return defs.map(function (f) {
      return '<button class="fchip' + (childTag === f.v ? ' on' : '') + '" data-action="filter-klog" data-f="' + esc(f.v) + '">'
        + esc(f.l) + ' <b class="num">' + (counts[f.v] || 0) + '</b></button>';
    }).join('');
  }
  function kidLogMatch(l) {
    if (childTag !== 'all' && l.tag !== childTag) return false;
    var q = String(childQuery || '').trim().toLowerCase();
    if (!q) return true;
    return (String(l.text || '') + ' ' + String(l.tag || '')).toLowerCase().indexOf(q) >= 0;
  }
  function kidLogsHTML(k) {
    var logs = (k.logs || []).slice().sort(function (a, b) {
      var d = String(b.date || '').localeCompare(String(a.date || ''));
      return d || String(b.id).localeCompare(String(a.id));
    });
    var shown = logs.filter(kidLogMatch);
    var q = String(childQuery || '').trim();
    var meta = shown.length
      ? '기록 <b class="num">' + shown.length + '</b>개' + (q ? ' · ‘' + esc(q) + '’ 검색' : '') + ' · 최신 날짜순'
      : (q ? '‘' + esc(q) + '’와 맞는 기록이 없습니다' : '아직 기록이 없습니다');
    var body = shown.length ? '<div class="kid-logs">' + shown.map(function (l) {
      return '<article class="kid-log">'
        + '<div class="kl-top"><span class="kl-date num">' + esc(dots(l.date)) + '</span>'
        + '<span class="badge ' + kidTagCls(l.tag) + '">' + esc(l.tag) + '</span>'
        + '<button class="iconbtn" data-action="del-klog" data-id="' + l.id + '" aria-label="삭제">' + icon('i-trash') + '</button></div>'
        + '<div class="kl-text">' + esc(l.text) + '</div></article>';
    }).join('') + '</div>'
      : '<div class="card kid-empty"><b>' + (q ? '검색 결과가 없습니다' : '첫 기록을 남겨 보세요') + '</b><span>'
      + (q ? '다른 낱말로 찾아보거나 검색어를 지워 보세요.' : '오늘 새로 보인 모습 한 줄이면 충분해요.') + '</span></div>';
    return '<div class="kid-count">' + meta + '</div>' + body;
  }

  function kidLogsBlock(k) {
    var tagOpts = KID_TAGS.map(function (t) {
      return '<option value="' + esc(t.v) + '">' + esc(t.v) + '</option>';
    }).join('');
    return '<div class="kid-block" id="kid-log-block">'
      + '<div class="kb-head"><b>날짜별 성장 기록</b><span>좋아함 · 흥미 · 건강 · 생활 — 그날 본 그대로</span></div>'
      + '<div class="card kid-logform">'
      + '<div class="klf-row">'
      + '<div class="field"><label for="klog-date">날짜</label><input type="date" id="klog-date" value="' + ymd(new Date()) + '"></div>'
      + '<div class="field"><label for="klog-tag">태그</label><select id="klog-tag">' + tagOpts + '</select></div>'
      + '</div>'
      + '<div class="field"><label for="klog-text">내용</label><textarea id="klog-text" rows="3" placeholder="예: 처음으로 혼자 신발을 신었다. 오래 걸려도 기다려 주기로."></textarea></div>'
      + '<div class="klf-foot"><button class="btn primary" data-action="save-klog">' + icon('i-check') + '기록 저장</button></div>'
      + '</div>'
      + '<div class="kid-tools"><div class="fchips" id="kid-log-chips">' + kidLogChips(k) + '</div>'
      + '<div class="mind-search"><input type="search" id="klog-search" value="' + esc(childQuery) + '" placeholder="기록 검색" aria-label="기록 검색"></div></div>'
      + '<div id="kid-logs">' + kidLogsHTML(k) + '</div>'
      + '</div>';
  }

  function renderKidLogs() {
    var k = activeKid();
    if (!k) return;
    var wrap = $('#kid-logs'), chips = $('#kid-log-chips');
    if (chips) chips.innerHTML = kidLogChips(k);
    if (wrap) wrap.innerHTML = kidLogsHTML(k);
  }

  function childSection() {
    var kids = kidList();
    var k = activeKid();
    var head = '<div class="sec-head"><div><div class="sec-title">' + icon('i-sprout') + '아이 성장</div>'
      + '<div class="sec-desc">아이별 성장 단계 체크 · 관찰 카드 · 날짜별 기록</div></div>'
      + '<div class="sec-actions"><button class="btn primary" data-action="add-kid">' + icon('i-plus') + '아이 추가</button></div></div>';
    if (!kids.length || !k) {
      return '<section class="section" id="life-child">' + head
        + '<div class="card sv-empty"><b>아이를 추가해 주세요</b><span>이름과 출생연월을 넣으면 개월 수와 지금 시기를 자동으로 보여 줍니다. 이름·생년월일은 공개 코드에 저장되지 않고, 이 기기와 내 계정에만 보관됩니다.</span>'
        + '<div class="sv-empty-actions"><button class="btn primary" data-action="add-kid">' + icon('i-plus') + '아이 추가</button></div></div>'
        + '</section>';
    }
    return '<section class="section" id="life-child">' + head
      + '<div class="kid-chips">' + kidChips()
      + '<button class="kchip add" data-action="add-kid">' + icon('i-plus') + '아이 추가</button></div>'
      + kidHero(k)
      + '<div class="kid-block"><div class="kb-head"><b>성장 단계</b><span>단계를 눌러 이 시기에 할 일을 펼쳐 보세요</span></div>'
      + kidStageRail(k) + kidStagePanel(k) + '</div>'
      + '<div class="kid-block"><div class="kb-head"><b>아이 관찰 프로필</b><span>지금 보이는 모습을 한 줄씩 · 언제든 고칠 수 있어요</span></div>'
      + kidProfileCards(k) + '</div>'
      + kidLogsBlock(k)
      + '</section>';
  }

  function kidModal(k) {
    var isNew = !k;
    var cur = k || { name: '', birth: '' };
    formModal({
      title: isNew ? '아이 추가' : '아이 정보 수정',
      note: '이름과 출생연월은 이 기기와 내 계정에만 저장됩니다. 둘째·셋째도 여기서 추가할 수 있어요.',
      fields: [
        { key: 'name', label: '이름 · 호칭', value: cur.name, placeholder: '예: 첫째 / 둘째 아이' },
        { key: 'birth', label: '출생연월', type: 'month', value: cur.birth, hint: '모르면 비워 두어도 됩니다 (개월 수만 계산)' }
      ],
      onSubmit: function (v) {
        if (!String(v.name).trim()) { toast('이름이나 호칭을 입력해 주세요'); return false; }
        var birth = String(v.birth || '').slice(0, 7);
        if (birth && !/^\d{4}-\d{2}$/.test(birth)) { toast('출생연월을 선택해 주세요'); return false; }
        if (isNew) {
          var rec = {
            id: uid('kd'), name: String(v.name).trim(), birth: birth,
            stages: {}, profile: { likes: [], interests: [], strengths: [], cautions: [], rhythm: [] }, logs: []
          };
          kidList().push(rec);
          CH().activeId = rec.id;
        } else {
          k.name = String(v.name).trim();
          k.birth = birth;
          CH().activeId = k.id;
        }
        Store.save();
        renderAll();
        toast(isNew ? '아이를 추가했습니다' : '저장했습니다');
      }
    });
  }

  function milestoneRow(m) {
    return '<div class="ms-row' + (m.done ? ' done' : '') + '">'
      + '<div class="ms-when">' + esc(m.when || '—') + '</div>'
      + '<div class="ms-line"><span class="ms-dot"></span></div>'
      + '<button class="check ms-check" data-action="toggle-milestone" data-id="' + m.id + '">'
      + '<span class="cbox">' + icon('i-check') + '</span>'
      + '<span class="ctext"><b>' + esc(m.title || '제목 없음') + '</b>'
      + (m.note ? '<span class="ms-note">' + esc(m.note) + '</span>' : '') + '</span></button>'
      + '<span class="row-acts">'
      + '<button class="iconbtn" data-action="edit-milestone" data-id="' + m.id + '" aria-label="수정">' + icon('i-edit') + '</button>'
      + '<button class="iconbtn" data-action="del-milestone" data-id="' + m.id + '" aria-label="삭제">' + icon('i-trash') + '</button>'
      + '</span></div>';
  }

  function areaCard(a) {
    var items = a.items || [];
    var pct = areaPct(a);
    var rows = items.map(function (it) {
      var p = num(it.progress);
      return '<div class="li-row' + (p >= 100 ? ' done' : '') + '">'
        + '<button class="lcheck' + (p >= 100 ? ' on' : '') + '" data-action="toggle-life-item" data-area="' + a.id + '" data-id="' + it.id + '" aria-label="완료 체크">' + icon('i-check') + '</button>'
        + '<div class="li-main"><div class="li-title">' + esc(it.title || '항목') + '</div>'
        + (it.note ? '<div class="li-note">' + esc(it.note) + '</div>' : '')
        + '<input type="range" min="0" max="100" step="10" value="' + p + '" data-litem="' + it.id + '" data-area="' + a.id + '" aria-label="' + esc(it.title) + ' 진행도">'
        + '</div>'
        + '<b class="num li-pct" data-lpct="' + it.id + '">' + p + '%</b>'
        + '<span class="row-acts">'
        + '<button class="iconbtn" data-action="edit-life-item" data-area="' + a.id + '" data-id="' + it.id + '" aria-label="수정">' + icon('i-edit') + '</button>'
        + '<button class="iconbtn" data-action="del-life-item" data-area="' + a.id + '" data-id="' + it.id + '" aria-label="삭제">' + icon('i-trash') + '</button>'
        + '</span></div>';
    }).join('') || '<div class="mini-empty">항목을 추가해 보세요</div>';
    return '<article class="card area">'
      + '<div class="area-head"><span class="area-ico">' + esc(String(a.name || '분').slice(0, 1)) + '</span>'
      + '<div class="area-title"><b>' + esc(a.name || '분야') + '</b>' + (a.note ? '<span>' + esc(a.note) + '</span>' : '') + '</div>'
      + '<span class="row-acts">'
      + '<button class="iconbtn" data-action="edit-area" data-id="' + a.id + '" aria-label="분야 수정">' + icon('i-edit') + '</button>'
      + '<button class="iconbtn" data-action="del-area" data-id="' + a.id + '" aria-label="분야 삭제">' + icon('i-trash') + '</button>'
      + '</span></div>'
      + '<div class="area-prog"><div class="t"><span>진행도</span><b class="num">' + pct + '%</b></div>' + bar(pct) + '</div>'
      + '<div class="area-items">' + rows + '</div>'
      + '<button class="btn sm area-add" data-action="add-life-item" data-area="' + a.id + '">' + icon('i-plus') + '항목 추가</button>'
      + '</article>';
  }

  function lifeHero() {
    var areas = L().areas || [];
    var nm = nextMilestone();
    return '<div class="card life-hero">'
      + '<div class="lh-main"><div class="lh-k">LIFE PLAN · 2026 → 2036</div>'
      + '<div class="lh-t">인생계획 대시보드</div>'
      + '<div class="lh-s">출산 · 진로 · 복직 · 집 · 버킷리스트를 한 호흡으로</div>'
      + '<div class="lh-bar">' + bar(lifePct()) + '<span class="lh-bar-t">전체 진행도 <b class="num">' + lifePct() + '%</b></span></div></div>'
      + '<div class="lh-stats">'
      + '<div class="lh-stat"><span>다음 마일스톤</span><b>' + (nm ? esc(nm.when) + ' · ' + esc(nm.title) : '모두 완료') + '</b></div>'
      + '<div class="lh-stat"><span>분야</span><b class="num">' + areas.length + '<small>개</small></b></div>'
      + '<div class="lh-stat"><span>전체 진행도</span><b class="num">' + lifePct() + '<small>%</small></b></div>'
      + '</div></div>';
  }
  function timelineSection() {
    var ms = L().milestones || [];
    var doneMs = ms.filter(function (m) { return m.done; }).length;
    var msRows = ms.map(milestoneRow).join('') || emptyRow('마일스톤을 추가해 보세요');
    return '<section class="section" id="life-timeline"><div class="sec-head"><div><div class="sec-title">' + icon('i-clock') + '생애 타임라인</div>'
      + '<div class="sec-desc">연도별 마일스톤 · 끝나면 체크 (완료 ' + doneMs + '/' + ms.length + ')</div></div>'
      + '<div class="sec-actions"><button class="btn primary" data-action="add-milestone">' + icon('i-plus') + '마일스톤 추가</button></div></div>'
      + '<div class="card timeline-life">' + msRows + '</div></section>';
  }
  function areasSection() {
    var areas = L().areas || [];
    var areaCards = areas.map(areaCard).join('') || emptyRow('분야를 추가해 보세요');
    return '<section class="section" id="life-areas"><div class="sec-head"><div><div class="sec-title">' + icon('i-chart') + '분야별 카드 대시보드</div>'
      + '<div class="sec-desc">가족·주거·부업·여행 등 분야별 목표와 진행도</div></div>'
      + '<div class="sec-actions"><button class="btn" data-action="add-area">' + icon('i-plus') + '분야 추가</button></div></div>'
      + '<div class="areas">' + areaCards + '</div></section>';
  }
  function diarySection() { return window.CAREER_BABYDIARY ? window.CAREER_BABYDIARY.html() : ''; }
  function lifeSectionHtml(k) {
    switch (k) {
      case 'diary': return diarySection();
      case 'mandala': return mandalaSection();
      case 'disaster': return disasterSection();
      case 'timeline': return timelineSection();
      case 'areas': return areasSection();
      case 'savings': return savingsSection();
      case 'child': return childSection();
      case 'age100': return age100Section();
      case 'mind': return mindSection();
      default: return '';
    }
  }

  /* ---------- 홈 허브 · 모드 허브 (v20261229a) ---------- */
  var LIFE_HUB_DESC = {
    diary: '2025.07 ~ 2026.12 · 18개월 · 24칸 사진 · A4 PDF',
    mandala: '2027 만다라트 81칸 — 문구 수정 · 색칠 진행',
    disaster: '재난대비 물품 64 체크리스트',
    timeline: '생애 타임라인 — 연도별 마일스톤',
    areas: '분야별 카드 대시보드',
    savings: '저축 대시보드 — 목표 · 배분 · 연간 점검',
    child: '아이 성장 — 단계 체크 · 관찰 카드 · 기록',
    age100: '가족 100세 생애표',
    mind: '마음 기록 — 일기 · 중요한 기록 · 유서'
  };
  var LIFE_HUB_EMOJI = { diary: '📷', mandala: '🧩', disaster: '🎒', timeline: '🗓️', areas: '🗂️', savings: '💰', child: '🌱', age100: '👨‍👩‍👧', mind: '✍️' };
  var KNOW_HUB_DESC = {
    notes: '생활 · 경제 · 건강 · 상식 도감 161',
    cards: '용어 60 — 플래시카드 · 4지선다 퀴즈',
    people: '위인 100 — 인물 · 업적 이야기',
    arts: '명작 100 — 예술 작품 이야기',
    idioms: '명언 100 — 한 줄 지혜',
    curriculum: '교과과정 100 — 핵심 개념',
    more: '더보기+ 390 — 추가 항목 모음',
    emergency: '🚨 영유아 응급 가이드 · 🛡️ 재난대비 행동 매뉴얼'
  };

  function hubCard(opt) {
    return '<button type="button" class="hub-card' + (opt.cls ? ' ' + opt.cls : '') + '" ' + opt.attr + '>'
      + '<span class="hub-ico" aria-hidden="true">' + opt.ico + '</span>'
      + (opt.badge ? '<span class="hub-badge">' + esc(opt.badge) + '</span>' : '')
      + '<span class="hub-t">' + esc(opt.title) + '</span>'
      + '<span class="hub-d">' + esc(opt.desc) + '</span>'
      + '</button>';
  }

  function lifeHub() {
    var cards = LIFE_NAV.map(function (t) {
      if (t.key === 'diary') {
        return hubCard({
          cls: 'new wide', attr: 'data-life="diary"', ico: '📷', badge: 'NEW',
          title: '아기 성장일기', desc: LIFE_HUB_DESC.diary + ' · ☁ 비공개 사진함 동기화'
        });
      }
      return hubCard({
        attr: 'data-life="' + t.key + '"',
        ico: (LIFE_HUB_EMOJI[t.key] || icon(t.icon)),
        title: t.label, desc: LIFE_HUB_DESC[t.key] || ''
      });
    }).join('');
    return '<div class="hub-wrap hub-life">'
      + '<div class="hub-head"><span class="hub-emoji">🌱</span><div><div class="hub-kicker">1 · LIFE PLAN</div>'
      + '<h2 class="hub-title">인생계획</h2><p class="hub-desc">아기 성장일기부터 만다라트 · 저축 · 마음 기록까지 — 카드를 눌러 들어가요.</p></div></div>'
      + '<div class="hub-grid">' + cards + '</div></div>';
  }

  function careerHub() {
    var cards = TABS.map(function (t) {
      return hubCard({ attr: 'data-tab="' + t.key + '"', ico: icon(t.icon), title: t.title, desc: t.sub });
    }).join('');
    return '<div class="hub-wrap hub-career">'
      + '<div class="hub-head"><span class="hub-emoji">🎯</span><div><div class="hub-kicker">2 · CAREER PLAN</div>'
      + '<h2 class="hub-title">진로계획</h2><p class="hub-desc">목표 기관부터 스펙 · 공부방 · 자료실까지 — 카드를 눌러 들어가요.</p></div></div>'
      + '<div class="hub-grid">' + cards + '</div></div>';
  }

  function knowledgeHubScreen() {
    var cards = KNOW_NAV.map(function (t) {
      return hubCard({ attr: 'data-know="' + t.key + '"', ico: icon(t.icon), title: t.label, desc: KNOW_HUB_DESC[t.key] || '' });
    }).join('');
    return '<div class="hub-wrap hub-know">'
      + '<div class="hub-head"><span class="hub-emoji">📚</span><div><div class="hub-kicker">3 · KNOWLEDGE</div>'
      + '<h2 class="hub-title">지식도감</h2><p class="hub-desc">1,011항목 — 카드를 눌러 들어가요.</p></div></div>'
      + '<div class="hub-grid">' + cards + '</div></div>';
  }

  function screenHome() {
    var nd = new Date();
    var wd = ['일', '월', '화', '수', '목', '금', '토'][nd.getDay()];
    var lp = lifePct();
    var o = activeOrg();
    var kk = (window.CAREER_KNOWLEDGE && window.CAREER_KNOWLEDGE.stats) ? window.CAREER_KNOWLEDGE.stats() : { read: 0, total: 161 };
    var kp = kk.total ? Math.round(kk.read / kk.total * 100) : 0;
    var careerStat = o ? (o.name + ' · 준비도 ' + orgProgress(o) + '%') : '메뉴 8개 · 기관 미선택';
    return '<div class="home-wrap">'
      + '<div class="home-hero"><img class="home-icon" src="assets/icon-192.png" alt="나의 로드맵 아이콘">'
      + '<div class="home-hello"><div class="hh-kicker">오늘도 한 걸음 · ' + (nd.getMonth() + 1) + '.' + nd.getDate() + ' ' + wd + '</div>'
      + '<h2 class="hh-title">어디로 들어가 볼까요?</h2>'
      + '<p class="hh-sub">1 인생계획 · 2 진로계획 · 3 지식도감 — 카드를 누르면 그 안으로 들어가요.</p></div></div>'
      + '<div class="home-grid">'
      + '<button type="button" class="home-card hc-life" data-action="set-mode" data-mode="life">'
      + '<span class="hc-top"><span class="hc-num">1</span><span class="hc-ico" aria-hidden="true">🌱</span></span>'
      + '<span class="hc-kicker">LIFE PLAN</span><span class="hc-title">인생계획</span>'
      + '<span class="hc-desc">아기 성장일기 · 2027 만다라트 · 재난대비 · 생애 타임라인 · 저축 · 아이 성장 · 100세표 · 마음 기록</span>'
      + '<span class="hc-foot"><span class="hc-stat">메뉴 9개 · 진행도 ' + lp + '%</span><span class="hc-go">들어가기 →</span></span>'
      + '</button>'
      + '<button type="button" class="home-card hc-career" data-action="set-mode" data-mode="career">'
      + '<span class="hc-top"><span class="hc-num">2</span><span class="hc-ico" aria-hidden="true">🎯</span></span>'
      + '<span class="hc-kicker">CAREER PLAN</span><span class="hc-title">진로계획</span>'
      + '<span class="hc-desc">목표 기관 · 스펙관리 · 자소서 · 필기 · 공부방 · 면접 · 장기 목표 · 자료실</span>'
      + '<span class="hc-foot"><span class="hc-stat">' + esc(careerStat) + '</span><span class="hc-go">들어가기 →</span></span>'
      + '</button>'
      + '<button type="button" class="home-card hc-know" data-action="set-mode" data-mode="knowledge">'
      + '<span class="hc-top"><span class="hc-num">3</span><span class="hc-ico" aria-hidden="true">📚</span></span>'
      + '<span class="hc-kicker">KNOWLEDGE</span><span class="hc-title">지식도감</span>'
      + '<span class="hc-desc">도감 161 · 용어 60 · 위인 100 · 명작 100 · 명언 100 · 교과과정 100 · 더보기+ 390 · 응급 · 재난 매뉴얼</span>'
      + '<span class="hc-foot"><span class="hc-stat">1,011항목 · 읽음 ' + kp + '%</span><span class="hc-go">들어가기 →</span></span>'
      + '</button>'
      + '</div>'
      + '<p class="home-note">기록은 이 기기와 내 이메일 계정에만 저장돼요 · 아기 성장일기 사진은 로그인하면 내 비공개 사진함에 동기화돼요.</p>'
      + '</div>';
  }

  /* 2027 만다라트 (인생계획 탭 · js/mandalart.js) */
  function mandalaSection() { return window.CAREER_MANDALART ? window.CAREER_MANDALART.html() : ''; }
  /* 재난대비 물품 64 (인생계획 탭 · js/disaster.js) */
  function disasterSection() { return window.CAREER_DISASTER ? window.CAREER_DISASTER.html() : ''; }

  /* ---------- 렌더 ---------- */
  var SCREENS = {
    orgs: screenOrgs, specs: screenSpecs, letters: screenLetters,
    exam: screenExam, studyroom: screenStudyroom, interview: screenInterview, goals: screenGoals, library: screenLibrary
  };
  function screenStudyroom() { return window.CAREER_STUDYROOM ? window.CAREER_STUDYROOM.html() : ''; }
  function renderScreen() {
    var target = '';
    if (mode === 'home') {
      var homeEl = $('#screen-home');
      if (homeEl) { homeEl.innerHTML = screenHome(); target = 'screen-home'; }
    } else if (mode === 'knowledge') {
      if (knowledgeHub) {
        var hubEl = $('#screen-hub');
        if (hubEl) { hubEl.innerHTML = knowledgeHubScreen(); target = 'screen-hub'; }
      } else {
        target = 'screen-knowledge';
      }
    } else if (mode === 'life') {
      $('#screen-life').innerHTML = lifeSection === 'hub' ? lifeHub() : lifeSectionHtml(lifeSection);
      target = 'screen-life';
      if (lifeSection === 'mandala' && window.CAREER_MANDALART) { try { window.CAREER_MANDALART.mount(); } catch (e) { } }
      if (lifeSection === 'disaster' && window.CAREER_DISASTER) { try { window.CAREER_DISASTER.mount(); } catch (e) { } }
      if (lifeSection === 'diary' && window.CAREER_BABYDIARY) { try { window.CAREER_BABYDIARY.mount(); } catch (e) { } }
    } else {
      if (current === 'hub') {
        var hb = $('#screen-hub');
        if (hb) { hb.innerHTML = careerHub(); target = 'screen-hub'; }
      } else {
        $('#screen-' + current).innerHTML = SCREENS[current]();
        target = 'screen-' + current;
        /* 워밍업 PDF 뷰어는 innerHTML 교체 뒤에 다시 붙입니다 */
        if (current === 'exam' && window.CAREER_WARMUP) { try { window.CAREER_WARMUP.mount($('#screen-exam')); } catch (e) { } }
        if (current === 'studyroom' && window.CAREER_STUDYROOM) { try { window.CAREER_STUDYROOM.mount($('#screen-studyroom')); } catch (e) { } }
        if (current === 'specs' && window.CAREER_CERTMAP) { try { window.CAREER_CERTMAP.mount(); } catch (e) { } }
      }
    }
    $$('.screen').forEach(function (s) { s.classList.toggle('on', s.id === target); });
    if (mode === 'knowledge' && !knowledgeHub && window.CAREER_KNOWLEDGE) { try { window.CAREER_KNOWLEDGE.syncTop(); } catch (e) { } }
  }
  function fitAgeNote(el) {
    el.style.height = 'auto';
    el.style.height = Math.max(el.scrollHeight, 26) + 'px';
  }
  function fitAllAgeNotes() {
    $$('textarea.age-note').forEach(fitAgeNote);
  }
  function renderAll() {
    if (locked()) return;
    document.body.classList.toggle('home-mode', mode === 'home');
    document.body.classList.toggle('hub-mode', mode !== 'home' && isHub());
    renderNav();
    renderTop(); renderBackRow(); renderSide(); renderSync(); renderScreen();
    fitAllAgeNotes();
    updateTabFade();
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
        + '</div><div class="modal-foot" style="flex-wrap:wrap">'
        + '<button type="button" class="btn" data-action="app-reload">' + icon('i-refresh') + '앱 새로고침 (최신 버전 확인)</button>'
        + '<button type="button" class="btn" data-action="export-backup">백업 저장</button>'
        + '<button type="button" class="btn" data-action="import-backup">백업 불러오기</button>'
        + '<button type="button" class="btn" data-action="close-modal">닫기</button>'
        + '<button type="submit" class="btn primary">매직링크 보내기</button>'
        + '<div class="hintline" style="width:100%;text-align:left">앱(홈 화면 추가)으로 열면 주소창 새로고침이 없습니다 · 새 버전이 안 보일 때 눌러 주세요.</div></div></form>');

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
      + '<button class="btn" data-action="app-reload">' + icon('i-refresh') + '앱 새로고침 (최신 버전 확인)</button>'
      + '<button class="btn" data-action="export-backup">백업 저장</button>'
      + '<button class="btn" data-action="import-backup">백업 불러오기</button>'
      + '<button class="btn danger" data-action="signout">로그아웃</button>'
      + '<button class="btn" data-action="reset-local">초기 데이터로 되돌리기</button>'
      + '<button class="btn primary" data-action="sync-now">지금 동기화</button>'
      + '<div class="hintline" style="width:100%;text-align:left">앱(홈 화면 추가)으로 열면 주소창 새로고침이 없습니다 · 새 버전이 안 보일 때 눌러 주세요. 기록은 이 기기에 저장된 뒤 다시 불러옵니다.</div>'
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
  function findLetter(o, id) { return letters(o).filter(function (l) { return l.id === id; })[0]; }
  function findEpisode(id) { return (C().episodes || []).filter(function (e) { return e.id === id; })[0]; }
  function findPart(o, id) { return ((o.exam && o.exam.parts) || []).filter(function (p) { return p.id === id; })[0]; }
  function findMaterial(o, id) { return (o.books || []).filter(function (b) { return b.id === id; })[0]; }
  function findInterview(o, id) { return (o.interviews || []).filter(function (i) { return i.id === id; })[0]; }
  function findQuestion(o, id) { return questions(o).filter(function (q) { return q.id === id; })[0]; }
  function findArea(id) { return (L().areas || []).filter(function (a) { return a.id === id; })[0]; }
  function libKey(kind) { return kind === 'site' ? 'sites' : (kind === 'material' ? 'materials' : 'announcements'); }
  function findLib(kind, id) { return (LIB()[libKey(kind)] || []).filter(function (x) { return x.id === id; })[0]; }

  /* 폰 하단 탭(한 줄 가로 스크롤)에서 지금 탭이 가운데 보이게 */
  function revealTab(sel) {
    var tb = $('#tabbar');
    if (!tb) return;
    var el = tb.querySelector(sel || '.tab.on') || tb.querySelector('.tab.on');
    if (!el) return;
    if (tb.scrollWidth <= tb.clientWidth + 2) return;
    var tr = tb.getBoundingClientRect(), er = el.getBoundingClientRect();
    var left = tb.scrollLeft + (er.left - tr.left) - (tr.width - er.width) / 2;
    if (left < 0) left = 0;
    try { tb.scrollTo({ left: left, behavior: 'smooth' }); } catch (e) { tb.scrollLeft = left; }
  }
  /* 하단 탭 가로 스크롤 힌트: 남은 탭이 있을 때만 오른쪽 페이드 + › 표시 */
  function updateTabFade() {
    var tb = $('#tabbar'), fd = $('#tabfade');
    if (!tb || !fd) return;
    var max = tb.scrollWidth - tb.clientWidth;
    var more = max > 2 && tb.scrollLeft < max - 2;
    if (more) fd.style.height = Math.round(tb.getBoundingClientRect().height) + 'px';
    fd.classList.toggle('on', more);
  }
  function setTab(tab) {
    if (!TABMAP[tab]) return;
    mode = 'career'; S().mode = 'career'; knowledgeHub = false;
    current = tab;
    if (location.hash !== '#' + tab) history.replaceState(null, '', '#' + tab);
    Store.save();
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    revealTab('.tab.on');
    setTimeout(updateTabFade, 380);
  }
  function setMode(m) {
    /* 홈 허브의 카드(1 인생계획 · 2 진로계획 · 3 지식도감)를 누르면 각 모드의 '탭 허브'로 들어갑니다 */
    if (m === 'home') {
      mode = 'home'; S().mode = 'home'; knowledgeHub = false;
      try { history.replaceState(null, '', '#home'); } catch (e) { }
    } else if (m === 'life') {
      mode = 'life'; S().mode = 'life'; lifeSection = 'hub'; knowledgeHub = false;
      try { history.replaceState(null, '', '#life'); } catch (e) { }
    } else if (m === 'knowledge') {
      mode = 'knowledge'; S().mode = 'knowledge'; knowledgeHub = true;
      if (window.CAREER_KNOWLEDGE) { try { knowledgeTab = normKnow(window.CAREER_KNOWLEDGE.currentTab()); } catch (e) { } }
      try { history.replaceState(null, '', '#knowledge'); } catch (e) { }
    } else {
      mode = 'career'; S().mode = 'career'; current = 'hub'; knowledgeHub = false;
      try { history.replaceState(null, '', '#home'); } catch (e) { }
    }
    Store.save();
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  /* 허브(탭 목록)로 돌아가기 — 화면 위 ← 인생계획 / ← 진로계획 / ← 지식도감 버튼 */
  function goHub() {
    if (mode === 'life') { lifeSection = 'hub'; }
    else if (mode === 'career') { current = 'hub'; }
    else if (mode === 'knowledge') { knowledgeHub = true; }
    else { setMode('home'); return; }
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  /* 지식도감 모드 안의 7탭 + 🚨 영유아 응급 가이드 — 사이드바·하단 탭·재난대비 버튼에서 이동 */
  function setKnowledgeTab(key) {
    key = normKnow(key);
    knowledgeTab = key;
    var need = (mode !== 'knowledge' || knowledgeHub);
    mode = 'knowledge'; S().mode = 'knowledge'; knowledgeHub = false;
    if (need) {
      Store.save();
      try { history.replaceState(null, '', '#knowledge'); } catch (e) { }
      renderAll();
    }
    if (window.CAREER_KNOWLEDGE) { try { window.CAREER_KNOWLEDGE.setTab(key); } catch (e) { } }
    $$('[data-know]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-know') === knowledgeTab); });
    revealTab('.tab.on'); setTimeout(updateTabFade, 380);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  /* which: 'emergency'(영유아 응급 가이드) | 'disaster'(재난대비 행동 매뉴얼) */
  function openKnowledgeGuide(which) {
    mode = 'knowledge'; S().mode = 'knowledge'; knowledgeTab = 'emergency'; knowledgeHub = false;
    Store.save();
    try { history.replaceState(null, '', '#knowledge'); } catch (e) { }
    renderAll();
    if (window.CAREER_KNOWLEDGE) {
      try { window.CAREER_KNOWLEDGE.openGuide(which === 'disaster' ? 'disaster' : 'emergency'); } catch (e) { }
    }
    revealTab('.tab.on'); setTimeout(updateTabFade, 380);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function openKnowledgeEmergency() { openKnowledgeGuide('emergency'); }
  function setLifeSection(k) {
    if (!k) return;
    if (mode !== 'life') { mode = 'life'; S().mode = 'life'; }
    knowledgeHub = false;
    lifeSection = k;
    Store.save();
    try { history.replaceState(null, '', '#life'); } catch (e) { }
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    revealTab('.tab.on');
    setTimeout(updateTabFade, 380);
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
          if (!Array.isArray(o.letters)) o.letters = [];
          if (!o.exam) o.exam = { note: '', parts: [] };
          if (!Array.isArray(o.interviews)) o.interviews = [];
          if (!Array.isArray(o.questions)) o.questions = [];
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

  /* 증빙 이미지: 최대 900px · JPEG 0.75로 줄여 저장합니다 */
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
    var n = num(bytes);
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

  /* ---------- 자소서 · 경험 · 필기 · 면접 · 자료실 모달 ---------- */
  var LETTER_STATUS = ['미작성', '작성중', '완료'];
  var LETTER_CYCLE = ['미작성', '작성중', '완료'];

  function letterModal(o, l) {
    var isNew = !l;
    var cur = l || { status: '미작성', limit: 0, draft: '', q: '', tip: '' };
    formModal({
      title: isNew ? '자소서 문항 추가' : '자소서 쓰기',
      submitLabel: isNew ? '추가' : '저장',
      note: esc(o.name) + ' 문항입니다. 초안은 여기에 그대로 저장됩니다.',
      fields: [
        { key: 'q', label: '문항', type: 'textarea', value: cur.q, placeholder: '예: 지원동기와 입사 후 포부를 기술해 주세요' },
        { key: 'limit', label: '글자수 제한 (공백 포함)', type: 'number', value: cur.limit || '', placeholder: '예: 800', half: true, hint: '모르면 비워 두세요' },
        { key: 'status', label: '작성 상태', type: 'select', value: cur.status || '미작성', options: LETTER_STATUS.map(function (s) { return { v: s, l: s }; }), half: true },
        { key: 'draft', label: '초안', type: 'textarea', value: cur.draft, placeholder: '자유롭게 쓰고 저장하세요 · 나중에 이어서 쓸 수 있습니다' },
        { key: 'tip', label: '메모 · 평가 포인트 (선택)', value: cur.tip, placeholder: '예: 기관 사업 이해를 지원동기에 연결' }
      ],
      extraHtml: '<div class="hintline" data-count></div>',
      onReady: function (form) {
        var ta = form.querySelector('textarea[name=draft]');
        var out = form.querySelector('[data-count]');
        function upd() {
          var n = cc(ta.value);
          var lim = parseInt(form.querySelector('input[name=limit]').value, 10) || 0;
          out.textContent = '현재 ' + n + '자' + (lim ? ' / ' + lim + '자 (' + Math.round(n / lim * 100) + '%)' : '');
        }
        ta.addEventListener('input', upd);
        form.querySelector('input[name=limit]').addEventListener('input', upd);
        upd();
      },
      onSubmit: function (v) {
        if (!String(v.q).trim()) { toast('문항을 입력해 주세요'); return false; }
        var next = {
          q: String(v.q).trim(), limit: parseInt(v.limit, 10) || 0,
          draft: String(v.draft || ''), status: v.status || '미작성', tip: String(v.tip || '')
        };
        if (next.status === '미작성' && next.draft.trim()) next.status = '작성중';
        if (isNew) { next.id = uid('lt'); o.letters.push(next); }
        else { Object.keys(next).forEach(function (k) { cur[k] = next[k]; }); }
        Store.save(); renderAll();
        toast(isNew ? '문항을 추가했습니다' : '자소서를 저장했습니다');
      }
    });
  }

  function episodeModal(e) {
    var isNew = !e;
    var cur = e || { title: '', tags: '', body: '' };
    formModal({
      title: isNew ? '경험 추가' : '경험 수정',
      note: '자소서·면접에서 계속 꺼내 쓰는 소재입니다. 상황 → 행동 → 결과 순으로 적어 두면 편합니다.',
      fields: [
        { key: 'title', label: '제목', value: cur.title, placeholder: '예: 돌발상황 응대 · 민원 처리' },
        { key: 'tags', label: '태그', value: cur.tags, placeholder: '민원, 안전, 협업 (쉼표로 구분)' },
        { key: 'body', label: '내용', type: 'textarea', value: cur.body, placeholder: '상황 / 내가 한 행동 / 결과와 배운 점' }
      ],
      onSubmit: function (v) {
        if (!String(v.title).trim()) { toast('제목을 입력해 주세요'); return false; }
        var next = { title: String(v.title).trim(), tags: String(v.tags || ''), body: String(v.body || '') };
        if (isNew) { next.id = uid('ep'); C().episodes.push(next); }
        else { Object.keys(next).forEach(function (k) { cur[k] = next[k]; }); }
        Store.save(); renderAll();
        toast(isNew ? '경험을 추가했습니다' : '경험을 저장했습니다');
      }
    });
  }

  var EXAM_KINDS = ['NCS', '전공', '논술', '인성', '기타'];

  function partModal(o, p) {
    var isNew = !p;
    var cur = p || { kind: 'NCS', name: '', q: 0, note: '' };
    formModal({
      title: isNew ? '시험 영역 추가' : '시험 영역 수정',
      fields: [
        { key: 'kind', label: '구분', type: 'select', value: cur.kind, options: EXAM_KINDS.map(function (k) { return { v: k, l: k }; }), half: true },
        { key: 'q', label: '문항 수', type: 'number', value: cur.q || '', half: true, hint: '모르면 비워 두세요' },
        { key: 'name', label: '영역 · 과목명', value: cur.name, placeholder: '예: 재무·회계·세무·기금운용' },
        { key: 'note', label: '메모', value: cur.note, placeholder: '예: 객관식 5지선다 · 배점 25점' }
      ],
      onSubmit: function (v) {
        if (!String(v.name).trim()) { toast('영역명을 입력해 주세요'); return false; }
        var next = { kind: v.kind, name: String(v.name).trim(), q: parseInt(v.q, 10) || 0, note: String(v.note || '') };
        if (isNew) { next.id = uid('pt'); o.exam.parts.push(next); }
        else { Object.keys(next).forEach(function (k) { cur[k] = next[k]; }); }
        Store.save(); renderAll();
        toast(isNew ? '영역을 추가했습니다' : '영역을 저장했습니다');
      }
    });
  }

  function materialModal(o, b) {
    var isNew = !b;
    var cur = b || { kind: '교재', title: '', subject: '', edition: '', progress: 0, rounds: 0, target: 3 };
    formModal({
      title: isNew ? '교재 · 인강 추가' : '교재 · 인강 수정',
      fields: [
        { key: 'kind', label: '구분', type: 'select', value: cur.kind, options: [{ v: '교재', l: '교재' }, { v: '인강', l: '인강' }], half: true },
        { key: 'subject', label: '과목', value: cur.subject, placeholder: '예: 재무회계', half: true },
        { key: 'title', label: '제목', value: cur.title, placeholder: '예: 황윤하 회계학 기본서' },
        { key: 'edition', label: '판 · 회차', value: cur.edition, placeholder: '예: 제3판 / 2027년 기본강의', half: true },
        { key: 'target', label: '목표 회독', type: 'number', value: cur.target || 3, half: true },
        { key: 'progress', label: '진도 (%)', type: 'number', value: cur.progress || 0, half: true },
        { key: 'rounds', label: '완료 회독', type: 'number', value: cur.rounds || 0, half: true }
      ],
      onSubmit: function (v) {
        if (!String(v.title).trim()) { toast('제목을 입력해 주세요'); return false; }
        var next = {
          kind: v.kind, title: String(v.title).trim(), subject: String(v.subject || '').trim(),
          edition: String(v.edition || ''), progress: Math.max(0, Math.min(100, parseInt(v.progress, 10) || 0)),
          rounds: Math.max(0, parseInt(v.rounds, 10) || 0), target: Math.max(1, parseInt(v.target, 10) || 3)
        };
        if (isNew) { next.id = uid('b'); o.books.push(next); }
        else { Object.keys(next).forEach(function (k) { cur[k] = next[k]; }); }
        Store.save(); renderAll();
        toast(isNew ? '추가했습니다' : '저장했습니다');
      }
    });
  }

  var IR_TYPES = ['직무·인성', '직무', '인성', 'PT', '토론', '심층·PT', '심층'];

  function interviewModal(o, it) {
    var isNew = !it;
    var cur = it || { name: '', type: '직무·인성', note: '' };
    formModal({
      title: isNew ? '면접 전형 추가' : '면접 전형 수정',
      fields: [
        { key: 'name', label: '전형명', value: cur.name, placeholder: '예: 1차 면접' },
        { key: 'type', label: '유형', type: 'select', value: cur.type, options: IR_TYPES.map(function (t) { return { v: t, l: t }; }), half: true },
        { key: 'note', label: '메모', value: cur.note, placeholder: '예: 2배수 선발 · 10분 발표 포함', half: true }
      ],
      onSubmit: function (v) {
        if (!String(v.name).trim()) { toast('전형명을 입력해 주세요'); return false; }
        var next = { name: String(v.name).trim(), type: v.type, note: String(v.note || '') };
        if (isNew) { next.id = uid('ir'); o.interviews.push(next); }
        else { Object.keys(next).forEach(function (k) { cur[k] = next[k]; }); }
        Store.save(); renderAll();
        toast(isNew ? '전형을 추가했습니다' : '저장했습니다');
      }
    });
  }

  function questionModal(o, q) {
    var isNew = !q;
    var cur = q || { stage: ((o.interviews || [])[0] || {}).name || '1차 면접', q: '', a: '', done: false };
    var stages = (o.interviews || []).map(function (i) { return i.name; });
    if (!stages.length) stages = ['1차 면접', '공통'];
    if (stages.indexOf(cur.stage) < 0) stages.unshift(cur.stage);
    formModal({
      title: isNew ? '예상 질문 추가' : '예상 질문 · 답변',
      fields: [
        { key: 'stage', label: '전형', type: 'select', value: cur.stage, options: stages.map(function (s) { return { v: s, l: s }; }), half: true },
        { key: 'done', label: '연습', type: 'checkbox', value: cur.done, checkLabel: '모의 연습 완료', half: true },
        { key: 'q', label: '질문', type: 'textarea', value: cur.q, placeholder: '예: 이전 근무 경험이 이 직무에 어떻게 도움이 됩니까?' },
        { key: 'a', label: '핵심 답변', type: 'textarea', value: cur.a, placeholder: '두괄식으로 결론 → 근거(경험) → 지원 직무 연결' }
      ],
      onSubmit: function (v) {
        if (!String(v.q).trim()) { toast('질문을 입력해 주세요'); return false; }
        var next = { stage: v.stage, q: String(v.q).trim(), a: String(v.a || ''), done: !!v.done };
        if (isNew) { next.id = uid('q'); o.questions.push(next); }
        else { Object.keys(next).forEach(function (k) { cur[k] = next[k]; }); }
        Store.save(); renderAll();
        toast(isNew ? '질문을 추가했습니다' : '저장했습니다');
      }
    });
  }

  function libModal(kind, it) {
    var isNew = !it;
    var cur = it || (kind === 'site' ? { label: '', url: '', note: '' } : { title: '', url: '', note: '', tag: '' });
    var label = kind === 'site' ? '사이트' : (kind === 'material' ? '자료' : '공고');
    formModal({
      title: (isNew ? label + ' 추가' : label + ' 수정'),
      fields: [isNew || kind !== 'site'
        ? { key: 'title', label: label + ' 제목', value: cur.title || cur.label || '', placeholder: kind === 'announcement' ? '예: OO 공단 2027 공채 공고' : '예: 재무회계 기출 정리 노트' }
        : { key: 'title', label: '사이트 이름', value: cur.label || '', placeholder: '예: 알리오' },
        { key: 'url', label: '링크 (URL)', value: cur.url, placeholder: 'https://' },
        kind === 'material' ? { key: 'tag', label: '태그', value: cur.tag || '', placeholder: '예: 기출 / 노트 / 강의', half: true } : { key: 'tag', label: '', value: '', type: 'hidden' },
        { key: 'note', label: '메모', value: cur.note, placeholder: '확인할 점 · 마감일 · 활용법' }
      ].filter(function (f) { return f.type !== 'hidden'; }),
      onSubmit: function (v) {
        var title = String(v.title || '').trim();
        if (!title) { toast('제목을 입력해 주세요'); return false; }
        var url = String(v.url || '').trim();
        if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
        var next = { url: url, note: String(v.note || '') };
        if (kind === 'site') next.label = title; else next.title = title;
        if (kind === 'material') next.tag = String(v.tag || '').trim();
        if (isNew) {
          next.id = uid('lb');
          LIB()[libKey(kind)].push(next);
        } else {
          Object.keys(next).forEach(function (k) { cur[k] = next[k]; });
        }
        Store.save(); renderAll();
        toast(isNew ? '추가했습니다' : '저장했습니다');
      }
    });
  }

  /* ---------- 월별 로드맵 · 인생계획 모달 ---------- */
  function roadmapModal(o, r) {
    var isNew = !r;
    var cur = r || { month: '', focus: '', note: '', done: false };
    formModal({
      title: isNew ? '월 목표 추가' : '월 목표 수정',
      note: esc(o.name) + ' 월별 로드맵입니다. 한 달에 한 줄씩 잡아 두면 진도가 보입니다.',
      fields: [
        { key: 'month', label: '월 (YYYY-MM)', value: cur.month, placeholder: '예: 2027-01', half: true, hint: '2027-1 처럼 적어도 자동으로 맞춰집니다' },
        { key: 'done', label: '완료', type: 'checkbox', value: cur.done, checkLabel: '이 달 목표 완료', half: true },
        { key: 'focus', label: '핵심 과제', value: cur.focus, placeholder: '예: 회계원리 1~2장 · NCS 이론 시작' },
        { key: 'note', label: '메모 (선택)', value: cur.note, placeholder: '교재·인강·시험 일정 등' }
      ],
      onSubmit: function (v) {
        var mon = normMonth(v.month);
        if (!/^\d{4}(-\d{2})?$/.test(mon)) { toast('월을 YYYY-MM으로 입력해 주세요'); return false; }
        if (!String(v.focus).trim()) { toast('핵심 과제를 입력해 주세요'); return false; }
        var next = { month: mon, focus: String(v.focus).trim(), note: String(v.note || ''), done: !!v.done };
        if (!Array.isArray(o.roadmap)) o.roadmap = [];
        if (isNew) { next.id = uid('rm'); o.roadmap.push(next); }
        else { Object.keys(next).forEach(function (k) { cur[k] = next[k]; }); }
        Store.save(); renderAll();
        toast(isNew ? '월 목표를 추가했습니다' : '저장했습니다');
      }
    });
  }

  function milestoneModal(m) {
    var isNew = !m;
    var cur = m || { when: '', title: '', note: '', done: false };
    formModal({
      title: isNew ? '마일스톤 추가' : '마일스톤 수정',
      note: '생애 타임라인에 놓을 큰 사건입니다. 연도나 시기만 적어도 됩니다.',
      fields: [
        { key: 'when', label: '시기', value: cur.when, placeholder: '예: 2027 상반기 / 2036', half: true },
        { key: 'done', label: '완료', type: 'checkbox', value: cur.done, checkLabel: '이뤘어요', half: true },
        { key: 'title', label: '제목', value: cur.title, placeholder: '예: 가족 계획' },
        { key: 'note', label: '메모', type: 'textarea', value: cur.note, placeholder: '무엇을 준비할지 적어 두세요' }
      ],
      onSubmit: function (v) {
        if (!String(v.title).trim()) { toast('제목을 입력해 주세요'); return false; }
        var next = { when: String(v.when || '').trim(), title: String(v.title).trim(), note: String(v.note || ''), done: !!v.done };
        if (isNew) { next.id = uid('lm'); L().milestones.push(next); }
        else { Object.keys(next).forEach(function (k) { cur[k] = next[k]; }); }
        Store.save(); renderAll();
        toast(isNew ? '마일스톤을 추가했습니다' : '저장했습니다');
      }
    });
  }

  function areaModal(a) {
    var isNew = !a;
    var cur = a || { name: '', note: '' };
    formModal({
      title: isNew ? '분야 추가' : '분야 수정',
      fields: [
        { key: 'name', label: '분야 이름', value: cur.name, placeholder: '예: 건강 · 운동' },
        { key: 'note', label: '한 줄 설명', value: cur.note, placeholder: '예: 체력 · 식사 · 수면' }
      ],
      onSubmit: function (v) {
        if (!String(v.name).trim()) { toast('분야 이름을 입력해 주세요'); return false; }
        var next = { name: String(v.name).trim(), note: String(v.note || '') };
        if (isNew) { next.id = uid('ar'); next.items = []; L().areas.push(next); }
        else { cur.name = next.name; cur.note = next.note; }
        Store.save(); renderAll();
        toast(isNew ? '분야를 추가했습니다' : '저장했습니다');
      }
    });
  }

  function lifeItemModal(a, it) {
    var isNew = !it;
    var cur = it || { title: '', note: '', progress: 0 };
    formModal({
      title: (isNew ? '목표 추가 · ' : '목표 수정 · ') + esc(a.name),
      fields: [
        { key: 'title', label: '목표', value: cur.title, placeholder: '예: 주 2회 걷기' },
        { key: 'note', label: '메모', value: cur.note, placeholder: '왜 하는지 · 어떻게 할지' },
        { key: 'progress', label: '진행도 (%)', type: 'number', value: cur.progress || 0, half: true }
      ],
      onSubmit: function (v) {
        if (!String(v.title).trim()) { toast('목표를 입력해 주세요'); return false; }
        var next = {
          title: String(v.title).trim(), note: String(v.note || ''),
          progress: Math.max(0, Math.min(100, parseInt(v.progress, 10) || 0))
        };
        if (!Array.isArray(a.items)) a.items = [];
        if (isNew) { next.id = uid('li'); a.items.push(next); }
        else { Object.keys(next).forEach(function (k) { cur[k] = next[k]; }); }
        Store.save(); renderAll();
        toast(isNew ? '목표를 추가했습니다' : '저장했습니다');
      }
    });
  }

  /* ---------- 앱 잠금 ---------- */
  var unlocked = true;
  var lockTries = 0;

  function locked() { return !!S().lockHash && !unlocked; }

  function randSalt() {
    var a = new Uint8Array(16);
    if (window.crypto && crypto.getRandomValues) { crypto.getRandomValues(a); }
    else { for (var i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256); }
    return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  function fallbackHash(text) {
    var h1 = 0x811c9dc5, h2 = 0x01000193;
    for (var i = 0; i < text.length; i++) {
      h1 ^= text.charCodeAt(i); h1 = Math.imul(h1, 16777619) >>> 0;
      h2 = (h2 + text.charCodeAt(i) * 31) >>> 0;
    }
    return ('00000000' + h1.toString(16)).slice(-8) + ('00000000' + h2.toString(16)).slice(-8) + '-' + text.length + '-fh';
  }
  function sha256(text) {
    try {
      if (window.crypto && crypto.subtle && crypto.subtle.digest && window.TextEncoder) {
        var enc = new TextEncoder().encode(text);
        return crypto.subtle.digest('SHA-256', enc).then(function (buf) {
          return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
        });
      }
    } catch (e) { }
    return Promise.resolve(fallbackHash(text));
  }
  function hashPass(pass, salt) { return sha256(String(salt || '') + ':' + String(pass || '')); }

  function renderLock() {
    var el = $('#lock');
    if (!el) return;
    el.innerHTML = '<div class="lock-card">'
      + '<div class="lock-mark">職</div>'
      + '<div class="lock-title">나의 로드맵</div>'
      + '<div class="lock-sub">이 기기에 잠금이 걸려 있습니다.<br>비밀번호를 입력하면 이어서 볼 수 있어요.</div>'
      + '<form id="lock-form">'
      + '<input type="password" id="lock-pass" placeholder="비밀번호 / PIN" autocomplete="current-password" aria-label="비밀번호">'
      + '<button class="btn primary lock-btn" type="submit">' + icon('i-lock') + '잠금 해제</button>'
      + '</form>'
      + '<div class="lock-err" id="lock-err"></div>'
      + '<div class="lock-foot">'
      + '<button class="btn ghost" data-action="sync">이메일로 로그인</button>'
      + '<button class="btn ghost" data-action="lock-reset">비밀번호 분실</button>'
      + '</div></div>';
    bindLock();
    var inp = $('#lock-pass');
    if (inp) setTimeout(function () { try { inp.focus(); } catch (e) { } }, 120);
  }
  function bindLock() {
    var form = $('#lock-form');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var inp = $('#lock-pass');
      var err = $('#lock-err');
      var pass = inp.value || '';
      if (!pass) { err.textContent = '비밀번호를 입력해 주세요'; return; }
      hashPass(pass, S().lockSalt).then(function (h) {
        if (h === S().lockHash) {
          unlocked = true; lockTries = 0;
          $('#lock').classList.remove('on');
          document.body.classList.remove('locked');
          renderNav(); renderAll();
          toast('잠금을 풀었습니다');
        } else {
          lockTries++;
          err.textContent = '비밀번호가 맞지 않습니다' + (lockTries >= 3 ? ' · ' + lockTries + '번째 시도' : '');
          inp.value = '';
          inp.focus();
        }
      });
    });
  }

  function lockNow() {
    if (!S().lockHash) { toast('먼저 비밀번호를 설정해 주세요'); return; }
    unlocked = false;
    document.body.classList.add('locked');
    var el = $('#lock');
    if (el) { el.classList.add('on'); renderLock(); }
  }

  function lockModal() {
    var has = !!S().lockHash;
    openModal('<form class="modal" id="lock-setup">'
      + '<div class="modal-head"><h3>' + (has ? '잠금 설정' : '잠금 걸기') + '</h3>'
      + '<button type="button" class="iconbtn" data-action="close-modal" aria-label="닫기">' + icon('i-x') + '</button></div>'
      + '<div class="modal-body">'
      + '<div class="auth-note">' + (has
        ? '비밀번호를 바꾸려면 지금 쓰는 비밀번호를 먼저 입력하세요. 앱을 열 때마다 잠금 화면이 뜹니다.'
        : '이 기기에서 앱을 열 때 비밀번호를 먼저 묻습니다. 비밀번호는 <b>해시(SHA-256)</b>로만 저장되며, 서버에도 같은 해시만 올라갑니다.') + '</div>'
      + (has ? '<div class="field"><label>지금 비밀번호</label><input type="password" name="cur" autocomplete="current-password"></div>' : '')
      + '<div class="field"><label>새 비밀번호 / PIN (4자 이상)</label><input type="password" name="new" autocomplete="new-password"></div>'
      + '<div class="field"><label>새 비밀번호 확인</label><input type="password" name="new2" autocomplete="new-password"></div>'
      + '<div class="lock-err" id="lock-setup-err"></div>'
      + '</div>'
      + '<div class="modal-foot" style="flex-wrap:wrap">'
      + (has ? '<button type="button" class="btn danger" data-action="lock-off">잠금 끄기</button>'
        + '<button type="button" class="btn" data-action="lock-now">지금 잠그기</button>' : '')
      + '<button type="button" class="btn" data-action="close-modal">취소</button>'
      + '<button type="submit" class="btn primary">저장</button>'
      + '</div></form>');

    var form = $('#lock-setup');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(form);
      var cur = String(fd.get('cur') || '');
      var p1 = String(fd.get('new') || '');
      var p2 = String(fd.get('new2') || '');
      var err = $('#lock-setup-err');
      if (p1.length < 4) { err.textContent = '비밀번호는 4자 이상으로 정해 주세요'; return; }
      if (p1 !== p2) { err.textContent = '새 비밀번호가 서로 다릅니다'; return; }
      function save() {
        var salt = randSalt();
        hashPass(p1, salt).then(function (h) {
          S().lockHash = h; S().lockSalt = salt;
          Store.save();
          unlocked = true;
          closeModal(); renderAll();
          toast('잠금 비밀번호를 저장했습니다');
        });
      }
      if (!has) { save(); return; }
      hashPass(cur, S().lockSalt).then(function (h) {
        if (h !== S().lockHash) { err.textContent = '지금 비밀번호가 맞지 않습니다'; return; }
        save();
      });
    });
  }

  /* ---------- 액션 ---------- */
  var ACTIONS = {
    'app-reload': function () {
      /* PWA(홈 화면 앱)에는 주소창 새로고침이 없어서 여기서 직접 최신 버전을 불러옵니다.
         - 먼저 이 기기 저장(localStorage)을 확실히 마무리하고
         - _r=타임스탬프를 붙여 캐시된 정적 파일을 건너뜁니다
         - 오프라인 PWA(sw.js)가 있으면 이 앱의 캐시(career-roadmap-*)를 비우고 서비스 워커도 새로 확인합니다
           (오프라인이면 캐시를 지우지 않습니다 — 저장된 화면이 열려야 하므로)
         - 탭 해시(#specs 등)는 유지하되, 로그인 토큰이 담긴 해시는 다시 쓰지 않습니다 */
      try { Store.save(); } catch (e) { }
      var base = location.href.split('#')[0].replace(/[?&]_r=[^&#]*/g, '');
      var href = base + (base.indexOf('?') >= 0 ? '&' : '?') + '_r=' + Date.now();
      var hash = location.hash || '';
      if (hash && !/access_token|refresh_token|error_description/.test(hash)) href += hash;
      toast('최신 버전을 불러옵니다…');
      var gone = false;
      var go = function () { if (gone) return; gone = true; location.replace(href); };
      var online = true;
      try { online = navigator.onLine !== false; } catch (e) { }
      try {
        if (online && 'serviceWorker' in navigator && window.caches) {
          var jobs = [];
          try {
            jobs.push(caches.keys().then(function (keys) {
              return Promise.all(keys.filter(function (k) { return k.indexOf('career-roadmap-') === 0; }).map(function (k) { return caches.delete(k); }));
            }).catch(function () { }));
          } catch (e) { }
          try {
            if (navigator.serviceWorker.getRegistrations) {
              jobs.push(navigator.serviceWorker.getRegistrations().then(function (regs) {
                return Promise.all(regs.map(function (r) { try { return r.update().catch(function () { }); } catch (e) { return null; } }));
              }).catch(function () { }));
            }
          } catch (e) { }
          setTimeout(go, 1500);
          Promise.all(jobs).then(function () { setTimeout(go, 60); }).catch(function () { setTimeout(go, 60); });
          return;
        }
      } catch (e) { }
      setTimeout(go, 260);
    },
    'close-modal': function () { closeModal(); },
    'go-orgs': function () { setTab('orgs'); },
    'go-tab': function (el) { setTab(el.getAttribute('data-to')); },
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
    'edit-org': function (el) { editOrgModal(findOrg(el.getAttribute('data-id'))); },
    'delete-org': function (el) {
      var o = findOrg(el.getAttribute('data-id'));
      var idx = S().orgs.indexOf(o);
      if (idx < 1) return;
      openModal('<div class="modal"><div class="modal-head"><h3>' + rankOf(o, idx) + '순위 비우기</h3>'
        + '<button class="iconbtn" data-action="close-modal">' + icon('i-x') + '</button></div>'
        + '<div class="modal-body"><div class="auth-note">' + rankOf(o, idx) + '순위 후보 정보와 이 기관의 가점·자소서·필기·면접 기록이 함께 지워지고 빈 슬롯으로 돌아갑니다.</div></div>'
        + '<div class="modal-foot"><button class="btn" data-action="close-modal">취소</button>'
        + '<button class="btn danger" data-action="confirm-delete-org" data-id="' + o.id + '">비우기</button></div></div>');
    },
    'confirm-delete-org': function (el) {
      var o = findOrg(el.getAttribute('data-id'));
      var idx = S().orgs.indexOf(o);
      if (S().selectedOrgId === o.id) S().selectedOrgId = null;
      o.placeholder = true; o.name = '후보 탐색 중'; o.sub = (idx + 1) + '순위 슬롯 · 추가 가능';
      o.role = '기관명·직무를 입력해 주세요'; o.note = ''; o.next = ''; o.facts = []; o.recruitUrl = ''; o.recruitNote = '';
      o.bonus = { note: '', items: [] }; o.recSpecs = []; o.certs = []; o.books = [];
      o.curriculum = { done: {}, note: '' }; o.stages = []; o.memo = ''; o.rankLabel = String(idx + 1);
      o.letters = []; o.exam = { note: '', parts: [] }; o.interviews = []; o.questions = [];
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
        exam: { note: '', parts: [] }, letters: [], interviews: [], questions: [],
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
          o.bonus.items.push({ id: uid('bo'), label: v.label.trim(), points: num(v.points), match: v.match || v.label.trim() });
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
    'add-target': function () { targetModal(null); },
    'edit-target': function (el) { targetModal(findTarget(el.getAttribute('data-id'))); },
    'del-target': function (el) {
      var t = findTarget(el.getAttribute('data-id'));
      if (!t) return;
      C().targetSpecs = targets().filter(function (x) { return x !== t; });
      Store.save(); renderAll(); toast('목표 스펙을 삭제했습니다');
    },
    'target-to-spec': function (el) { moveTargetToSpec(findTarget(el.getAttribute('data-id'))); },
    'study-open': function (el) {
      var t = findTarget(el.getAttribute('data-id'));
      if (!t) return;
      ensureStudy(t);
      studyModal(t);
    },
    'studytarget-edit': function (el) { targetModal(findTarget(el.getAttribute('data-id'))); },
    'st-round': function (el) {
      var t = findTarget(el.getAttribute('data-id'));
      if (!t) return;
      var s = ensureStudy(t);
      s.rounds = Math.max(0, num(s.rounds) + (el.getAttribute('data-dir') === '-1' ? -1 : 1));
      s.updatedAt = Date.now();
      Store.save(); renderScreen(); refreshStudy(t);
    },
    'st-add-check': function (el) {
      var t = findTarget(el.getAttribute('data-id'));
      if (!t) return;
      var s = ensureStudy(t);
      formModal({
        title: '준비 단계 추가',
        fields: [{ key: 'text', label: '단계', placeholder: '예: 2회독 완료 · 오답 정리' }],
        onSubmit: function (v) {
          if (!String(v.text).trim()) { toast('단계를 입력해 주세요'); return false; }
          s.checklist.push({ id: uid('ck'), text: String(v.text).trim(), done: false });
          s.updatedAt = Date.now();
          Store.save(); renderScreen();
          setTimeout(function () { studyModal(t); }, 0);
          return false;
        }
      });
    },
    'st-del-check': function (el) {
      var t = findTarget(el.getAttribute('data-id'));
      if (!t) return;
      var s = ensureStudy(t);
      var cid = el.getAttribute('data-cid');
      s.checklist = s.checklist.filter(function (c) { return c.id !== cid; });
      s.updatedAt = Date.now();
      Store.save(); renderScreen(); refreshStudy(t);
    },
    'st-add-book': function (el) {
      var t = findTarget(el.getAttribute('data-id'));
      if (!t) return;
      var s = ensureStudy(t);
      formModal({
        title: '교재 · 인강 추가',
        fields: [
          { key: 'title', label: '교재 · 강의 이름', placeholder: '예: 황윤하 투자자산운용사 기본서' },
          { key: 'progress', label: '현재 진도 (%)', type: 'number', value: 0, half: true, hint: '모르면 0으로 두세요' }
        ],
        onSubmit: function (v) {
          if (!String(v.title).trim()) { toast('이름을 입력해 주세요'); return false; }
          s.books.push({ id: uid('bk'), title: String(v.title).trim(), progress: Math.max(0, Math.min(100, parseInt(v.progress, 10) || 0)), done: false });
          s.updatedAt = Date.now();
          Store.save(); renderScreen();
          setTimeout(function () { studyModal(t); }, 0);
          return false;
        }
      });
    },
    'st-del-book': function (el) {
      var t = findTarget(el.getAttribute('data-id'));
      if (!t) return;
      var s = ensureStudy(t);
      var bid = el.getAttribute('data-bid');
      s.books = s.books.filter(function (b) { return b.id !== bid; });
      s.updatedAt = Date.now();
      Store.save(); renderScreen(); refreshStudy(t);
    },
    'filter-letter': function (el) {
      letterFilter = el.getAttribute('data-st') || '전체';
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
    /* 자소서 */
    'add-letter': function () {
      var o = activeOrg(); if (!o) return;
      letterModal(o, null);
    },
    'edit-letter': function (el) {
      var o = activeOrg(); if (!o) return;
      var l = findLetter(o, el.getAttribute('data-id'));
      if (l) letterModal(o, l);
    },
    'cycle-letter': function (el) {
      var o = activeOrg(); if (!o) return;
      var l = findLetter(o, el.getAttribute('data-id'));
      if (!l) return;
      l.status = LETTER_CYCLE[(LETTER_CYCLE.indexOf(l.status) + 1) % LETTER_CYCLE.length];
      Store.save(); renderAll(); toast('상태 · ' + l.status);
    },
    'del-letter': function (el) {
      var o = activeOrg(); if (!o) return;
      o.letters = o.letters.filter(function (x) { return x.id !== el.getAttribute('data-id'); });
      Store.save(); renderAll(); toast('문항을 삭제했습니다');
    },
    'add-episode': function () { episodeModal(null); },
    'edit-episode': function (el) { episodeModal(findEpisode(el.getAttribute('data-id'))); },
    'del-episode': function (el) {
      var e = findEpisode(el.getAttribute('data-id'));
      if (!e) return;
      C().episodes = (C().episodes || []).filter(function (x) { return x !== e; });
      Store.save(); renderAll(); toast('경험을 삭제했습니다');
    },
    /* 필기 */
    'add-part': function () {
      var o = activeOrg(); if (!o) return;
      partModal(o, null);
    },
    'edit-part': function (el) {
      var o = activeOrg(); if (!o) return;
      var p = findPart(o, el.getAttribute('data-id'));
      if (p) partModal(o, p);
    },
    'del-part': function (el) {
      var o = activeOrg(); if (!o) return;
      o.exam.parts = o.exam.parts.filter(function (x) { return x.id !== el.getAttribute('data-id'); });
      Store.save(); renderAll();
    },
    'add-material': function () {
      var o = activeOrg(); if (!o) return;
      materialModal(o, null);
    },
    'edit-material': function (el) {
      var o = activeOrg(); if (!o) return;
      var b = findMaterial(o, el.getAttribute('data-id'));
      if (b) materialModal(o, b);
    },
    'del-material': function (el) {
      var o = activeOrg(); if (!o) return;
      o.books = o.books.filter(function (x) { return x.id !== el.getAttribute('data-id'); });
      Store.save(); renderAll();
    },
    'round-step': function (el) {
      var o = activeOrg(); if (!o) return;
      var b = findMaterial(o, el.getAttribute('data-id'));
      if (!b) return;
      b.rounds = Math.max(0, num(b.rounds) + parseInt(el.getAttribute('data-dir'), 10));
      Store.save(); renderAll();
    },
    /* 면접 */
    'add-interview': function () {
      var o = activeOrg(); if (!o) return;
      interviewModal(o, null);
    },
    'edit-interview': function (el) {
      var o = activeOrg(); if (!o) return;
      var it = findInterview(o, el.getAttribute('data-id'));
      if (it) interviewModal(o, it);
    },
    'del-interview': function (el) {
      var o = activeOrg(); if (!o) return;
      o.interviews = o.interviews.filter(function (x) { return x.id !== el.getAttribute('data-id'); });
      Store.save(); renderAll();
    },
    'add-question': function () {
      var o = activeOrg(); if (!o) return;
      questionModal(o, null);
    },
    'edit-question': function (el) {
      var o = activeOrg(); if (!o) return;
      var q = findQuestion(o, el.getAttribute('data-id'));
      if (q) questionModal(o, q);
    },
    'del-question': function (el) {
      var o = activeOrg(); if (!o) return;
      o.questions = o.questions.filter(function (x) { return x.id !== el.getAttribute('data-id'); });
      Store.save(); renderAll();
    },
    'toggle-q': function (el) {
      var o = activeOrg(); if (!o) return;
      var q = findQuestion(o, el.getAttribute('data-id'));
      if (!q) return;
      q.done = !q.done;
      Store.save(); renderAll();
    },
    /* 장기 목표 */
    'toggle-strategy': function () {
      if (window.CAREER_STRATEGY) { window.CAREER_STRATEGY.toggle(); renderAll(); }
    },
    /* 재난대비 물품 64 → 🚨 응급 · 재난 매뉴얼 (지식도감 모드) */
    'go-emergency': function (el) { openKnowledgeGuide((el && el.getAttribute('data-guide')) || 'emergency'); },
    'go-guide': function (el) { openKnowledgeGuide((el && el.getAttribute('data-guide')) || 'emergency'); },
    /* 2027 만다라트 (js/mandalart.js) */
    'go-mandala': function () {
      setLifeSection('mandala');
    },
    'mandala-edit': function (el) {
      if (window.CAREER_MANDALART) window.CAREER_MANDALART.edit(Number(el.getAttribute('data-b')), Number(el.getAttribute('data-c')));
    },
    'mandala-state': function (el) {
      if (window.CAREER_MANDALART) window.CAREER_MANDALART.pickState(el.getAttribute('data-s') || '');
    },
    'mandala-view': function (el) {
      if (window.CAREER_MANDALART) window.CAREER_MANDALART.setView(el.getAttribute('data-v'));
    },
    'mandala-reset': function (el) {
      if (window.CAREER_MANDALART) window.CAREER_MANDALART.reset(el);
    },
    /* 재난대비 물품 64 (js/disaster.js) */
    'disaster-edit': function (el) {
      if (window.CAREER_DISASTER) window.CAREER_DISASTER.edit(el.getAttribute('data-id') || '');
    },
    'disaster-add': function (el) {
      if (window.CAREER_DISASTER) window.CAREER_DISASTER.add(el.getAttribute('data-cat') || 'bag');
    },
    'disaster-state': function (el) {
      if (window.CAREER_DISASTER) window.CAREER_DISASTER.pickState(el.getAttribute('data-s') || '');
    },
    'disaster-status': function (el) {
      if (window.CAREER_DISASTER) window.CAREER_DISASTER.setStatus(el.getAttribute('data-id') || '', el.getAttribute('data-s') || '');
    },
    'disaster-filter': function (el) {
      if (window.CAREER_DISASTER) window.CAREER_DISASTER.setFilter(el.getAttribute('data-f') || 'all');
    },
    'disaster-view': function (el) {
      if (window.CAREER_DISASTER) window.CAREER_DISASTER.setView(el.getAttribute('data-v') || 'grid');
    },
    'disaster-reset': function (el) {
      if (window.CAREER_DISASTER) window.CAREER_DISASTER.reset(el);
    },
    'disaster-delete': function () {
      if (window.CAREER_DISASTER) window.CAREER_DISASTER.removeDraft();
    },
    /* AI 시대 평생 자격증 지도 64 (스펙 탭 · js/certmap64.js) */
    'certmap-jump': function () {
      if (window.CAREER_CERTMAP) window.CAREER_CERTMAP.jump();
    },
    'certmap-edit': function (el) {
      if (window.CAREER_CERTMAP) window.CAREER_CERTMAP.edit(el.getAttribute('data-id') || '');
    },
    'certmap-add': function (el) {
      if (window.CAREER_CERTMAP) window.CAREER_CERTMAP.add(el.getAttribute('data-cat') || 'q1');
    },
    'certmap-state': function (el) {
      if (window.CAREER_CERTMAP) window.CAREER_CERTMAP.pickState(el.getAttribute('data-s') || '');
    },
    'certmap-status': function (el) {
      if (window.CAREER_CERTMAP) window.CAREER_CERTMAP.setStatus(el.getAttribute('data-id') || '', el.getAttribute('data-s') || '');
    },
    'certmap-filter': function (el) {
      if (window.CAREER_CERTMAP) window.CAREER_CERTMAP.setFilter(el.getAttribute('data-f') || 'all');
    },
    'certmap-cat': function (el) {
      if (window.CAREER_CERTMAP) window.CAREER_CERTMAP.setCat(el.getAttribute('data-c') || 'all');
    },
    'certmap-view': function (el) {
      if (window.CAREER_CERTMAP) window.CAREER_CERTMAP.setView(el.getAttribute('data-v') || 'grid');
    },
    'certmap-reset': function (el) {
      if (window.CAREER_CERTMAP) window.CAREER_CERTMAP.reset(el);
    },
    'certmap-delete': function (el) {
      if (window.CAREER_CERTMAP) window.CAREER_CERTMAP.removeDraft(el);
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
          C().goals.push({ id: uid('g'), title: v.title.trim(), cat: v.cat || '기타', status: v.status || '준비 중', progress: Math.max(0, Math.min(100, parseInt(v.progress, 10) || 0)), next: v.next, link: v.link });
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
          g.progress = Math.max(0, Math.min(100, parseInt(v.progress, 10) || 0));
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
    /* 자료실 */
    'open-warmup-book': function (el) {
      var id = el.getAttribute('data-book') || '';
      if (window.CAREER_WARMUP && window.CAREER_WARMUP.openBook) { try { window.CAREER_WARMUP.openBook(id); } catch (e) { } }
      setTab('exam');
    },
    'add-lib': function (el) {
      libModal(el.getAttribute('data-kind') || 'announcement', null);
    },
    'edit-lib': function (el) {
      var kind = el.getAttribute('data-kind') || 'announcement';
      var it = findLib(kind, el.getAttribute('data-id'));
      if (it) libModal(kind, it);
    },
    'del-lib': function (el) {
      var kind = el.getAttribute('data-kind') || 'announcement';
      var key = libKey(kind);
      LIB()[key] = (LIB()[key] || []).filter(function (x) { return x.id !== el.getAttribute('data-id'); });
      Store.save(); renderAll(); toast('삭제했습니다');
    },
    /* 월별 로드맵 */
    'add-roadmap': function () { var o = activeOrg(); if (o) roadmapModal(o, null); },
    'edit-roadmap': function (el) { var o = activeOrg(); if (o) { var r = (o.roadmap || []).filter(function (x) { return x.id === el.getAttribute('data-id'); })[0]; if (r) roadmapModal(o, r); } },
    'del-roadmap': function (el) { var o = activeOrg(); if (!o) return; o.roadmap = (o.roadmap || []).filter(function (x) { return x.id !== el.getAttribute('data-id'); }); Store.save(); renderAll(); },
    'toggle-roadmap': function (el) { var o = activeOrg(); if (!o) return; var r = (o.roadmap || []).filter(function (x) { return x.id === el.getAttribute('data-id'); })[0]; if (!r) return; r.done = !r.done; Store.save(); renderAll(); },
    /* 모드 · 인생계획 */
    'set-mode': function (el) { setMode(el.getAttribute('data-mode')); },
    'go-home': function () { setMode('home'); },
    'go-hub': function () { goHub(); },
    'add-milestone': function () { milestoneModal(null); },
    'edit-milestone': function (el) { var m = (L().milestones || []).filter(function (x) { return x.id === el.getAttribute('data-id'); })[0]; if (m) milestoneModal(m); },
    'del-milestone': function (el) { L().milestones = (L().milestones || []).filter(function (x) { return x.id !== el.getAttribute('data-id'); }); Store.save(); renderAll(); },
    'toggle-milestone': function (el) { var m = (L().milestones || []).filter(function (x) { return x.id === el.getAttribute('data-id'); })[0]; if (!m) return; m.done = !m.done; Store.save(); renderAll(); },
    'add-area': function () { areaModal(null); },
    'edit-area': function (el) { var a = findArea(el.getAttribute('data-id')); if (a) areaModal(a); },
    'del-area': function (el) { L().areas = (L().areas || []).filter(function (x) { return x.id !== el.getAttribute('data-id'); }); Store.save(); renderAll(); },
    'add-life-item': function (el) { var a = findArea(el.getAttribute('data-area')); if (a) lifeItemModal(a, null); },
    'edit-life-item': function (el) { var a = findArea(el.getAttribute('data-area')); if (!a) return; var it = (a.items || []).filter(function (x) { return x.id === el.getAttribute('data-id'); })[0]; if (it) lifeItemModal(a, it); },
    'del-life-item': function (el) { var a = findArea(el.getAttribute('data-area')); if (!a) return; a.items = (a.items || []).filter(function (x) { return x.id !== el.getAttribute('data-id'); }); Store.save(); renderAll(); },
    'toggle-life-item': function (el) {
      var a = findArea(el.getAttribute('data-area')); if (!a) return;
      var it = (a.items || []).filter(function (x) { return x.id === el.getAttribute('data-id'); })[0]; if (!it) return;
      it.progress = num(it.progress) >= 100 ? 0 : 100;
      Store.save(); renderAll();
    },
    /* 잠금 */
    'add-person': function () { personModal(null); },
    'edit-person': function (el) { var p = peopleList().filter(function (x) { return x.id === el.getAttribute('data-id'); })[0]; if (p) personModal(p); },
    'del-person': function (el) {
      L().people = peopleList().filter(function (x) { return x.id !== el.getAttribute('data-id'); });
      Store.save(); renderAll(); toast('구성원을 삭제했습니다');
    },
    'filter-age': function (el) { ageFilter = el.getAttribute('data-f') || 'all'; renderAll(); },
    /* 저축 대시보드 */
    'add-saving': function () { savingModal(null); },
    'edit-saving': function (el) { var it = svFind(el.getAttribute('data-id')); if (it) savingModal(it); },
    'del-saving': function (el) {
      var it = svFind(el.getAttribute('data-id'));
      if (!it) return;
      openModal('<div class="modal"><div class="modal-head"><h3>목표 삭제</h3>'
        + '<button class="iconbtn" data-action="close-modal" aria-label="닫기">' + icon('i-x') + '</button></div>'
        + '<div class="modal-body"><div class="auth-note"><b>' + esc(it.title || '목표') + '</b>'
        + (it.goal ? ' · 목표 ' + wonShort(it.goal) : '') + '<br>이 저축 목표를 삭제하면 되돌릴 수 없습니다.</div></div>'
        + '<div class="modal-foot"><button class="btn" data-action="close-modal">취소</button>'
        + '<button class="btn danger" data-action="confirm-del-saving" data-id="' + it.id + '">삭제</button></div></div>');
    },
    'confirm-del-saving': function (el) {
      var id = el.getAttribute('data-id');
      SV().items = svItems().filter(function (x) { return x.id !== id; });
      Store.save(); closeModal(); renderAll(); toast('목표를 삭제했습니다');
    },
    'filter-save': function (el) { saveFilter = el.getAttribute('data-f') || 'all'; renderAll(); },
    'seed-saving': function () {
      var y = new Date().getFullYear();
      [
        { title: '첫째 자산형성 적립', cat: '아이들 자산형성', who: '첫째', year: y + 12 },
        { title: '둘째 자산형성 적립', cat: '아이들 자산형성', who: '둘째', year: y + 12 },
        { title: '노후 연금 적립', cat: '노후 대비', who: '부부', year: y + 25 },
        { title: '집 마련 목적자금', cat: '주거·목적자금', who: '가정', year: y + 3 },
        { title: '비상금 (생활비 6개월)', cat: '비상금', who: '가정', year: y + 1 }
      ].forEach(function (b) {
        SV().items.push({ id: uid('sv'), title: b.title, cat: b.cat, who: b.who, year: b.year, goal: 0, now: 0, monthly: 0, rate: 3, note: '' });
      });
      saveFilter = 'all';
      Store.save(); renderAll(); toast('예시 항목을 넣었습니다 · 금액을 채워 보세요');
    },
    'add-savecheck': function () {
      var inp = $('input[data-svchecktext]');
      var text = inp ? String(inp.value || '').trim() : '';
      if (!text) { toast('점검 항목을 적어 주세요'); if (inp) { try { inp.focus(); } catch (e) { } } return; }
      (SV().checklist = SV().checklist || []).push({ id: uid('sk'), text: text, done: false, memo: '' });
      Store.save(); renderAll(); toast('점검 항목을 추가했습니다');
    },
    'del-savecheck': function (el) {
      SV().checklist = (SV().checklist || []).filter(function (c) { return c.id !== el.getAttribute('data-id'); });
      Store.save(); renderAll();
    },
    /* 아이 성장 */
    'add-kid': function () { kidModal(null); },
    'edit-kid': function (el) { var k = kidFind(el.getAttribute('data-id')); if (k) kidModal(k); },
    'select-kid': function (el) {
      var k = kidFind(el.getAttribute('data-id'));
      if (!k) return;
      CH().activeId = k.id;
      childStage = ''; childTag = 'all'; childQuery = '';
      Store.save(); renderAll();
    },
    'del-kid': function (el) {
      var k = kidFind(el.getAttribute('data-id'));
      if (!k) return;
      openModal('<div class="modal"><div class="modal-head"><h3>아이 삭제</h3>'
        + '<button class="iconbtn" data-action="close-modal" aria-label="닫기">' + icon('i-x') + '</button></div>'
        + '<div class="modal-body"><div class="auth-note"><b>' + esc(k.name || '아이') + '</b><br>'
        + '이 아이의 단계 체크·관찰 카드·성장 기록(' + (k.logs || []).length + '개)이 함께 삭제됩니다. 되돌릴 수 없습니다.</div></div>'
        + '<div class="modal-foot"><button class="btn" data-action="close-modal">취소</button>'
        + '<button class="btn danger" data-action="confirm-del-kid" data-id="' + k.id + '">삭제</button></div></div>');
    },
    'confirm-del-kid': function (el) {
      var id = el.getAttribute('data-id');
      CH().kids = kidList().filter(function (k) { return k.id !== id; });
      if (CH().activeId === id) CH().activeId = kidList().length ? kidList()[0].id : '';
      childStage = ''; childTag = 'all'; childQuery = '';
      Store.save(); closeModal(); renderAll(); toast('아이를 삭제했습니다');
    },
    'open-kid-stage': function (el) {
      var k = activeKid();
      if (!k) return;
      childStage = el.getAttribute('data-k') || '';
      CH().lastStage = childStage;
      var rail = $('.kid-rail'), panel = $('.kid-panel');
      if (rail) rail.outerHTML = kidStageRail(k);
      if (panel) panel.outerHTML = kidStagePanel(k);
    },
    'add-kcustom': function (el) {
      var k = activeKid();
      if (!k) return;
      var key = el.getAttribute('data-k');
      var inp = $('input[data-kadd="' + key + '"]');
      var text = inp ? String(inp.value || '').trim() : '';
      if (!text) { toast('추가할 항목을 적어 주세요'); if (inp) { try { inp.focus(); } catch (e) { } } return; }
      kidStageData(k, key).custom.push({ id: uid('kc'), text: text, done: false });
      Store.save(); renderAll(); toast('항목을 추가했습니다');
    },
    'del-kcustom': function (el) {
      var k = activeKid();
      if (!k) return;
      var key = el.getAttribute('data-k'), id = el.getAttribute('data-id');
      var d = kidStageData(k, key);
      d.custom = d.custom.filter(function (c) { return c.id !== id; });
      Store.save(); renderAll();
    },
    'add-kprofile': function (el) {
      var k = activeKid();
      if (!k) return;
      var g = el.getAttribute('data-g');
      var inp = $('#kp-' + g);
      var text = inp ? String(inp.value || '').trim() : '';
      if (!text) { toast('내용을 적어 주세요'); if (inp) { try { inp.focus(); } catch (e) { } } return; }
      k.profile = k.profile || {};
      (k.profile[g] = k.profile[g] || []).push({ id: uid('kp'), text: text });
      Store.save(); renderAll(); toast('한 줄을 추가했습니다');
    },
    'edit-kprofile': function (el) {
      var k = activeKid();
      if (!k) return;
      var g = el.getAttribute('data-g'), id = el.getAttribute('data-id');
      var item = ((k.profile || {})[g] || []).filter(function (x) { return x.id === id; })[0];
      if (!item) return;
      var meta = KID_PROFILE.filter(function (x) { return x.key === g; })[0] || { title: '관찰 카드' };
      formModal({
        title: meta.title + ' 수정',
        fields: [{ key: 'text', label: '내용', type: 'textarea', value: item.text }],
        onSubmit: function (v) {
          var text = String(v.text || '').trim();
          if (!text) { toast('내용을 적어 주세요'); return false; }
          item.text = text;
          Store.save(); renderAll(); toast('수정했습니다');
        }
      });
    },
    'del-kprofile': function (el) {
      var k = activeKid();
      if (!k) return;
      var g = el.getAttribute('data-g'), id = el.getAttribute('data-id');
      k.profile = k.profile || {};
      k.profile[g] = (k.profile[g] || []).filter(function (x) { return x.id !== id; });
      Store.save(); renderAll();
    },
    'save-klog': function () {
      var k = activeKid();
      if (!k) return;
      var txt = $('#klog-text');
      var text = txt ? String(txt.value || '').trim() : '';
      if (!text) { toast('내용을 적어 주세요'); if (txt) { try { txt.focus(); } catch (e) { } } return; }
      var dEl = $('#klog-date'), tEl = $('#klog-tag');
      var date = ((dEl && dEl.value) || ymd(new Date())).slice(0, 10);
      var tag = (tEl && tEl.value) || '기타';
      (k.logs = k.logs || []).push({ id: uid('kl'), date: date, tag: tag, text: text });
      Store.save();
      if (txt) txt.value = '';
      if (!kidLogMatch({ tag: tag, text: text })) {
        childTag = 'all'; childQuery = '';
        var s = $('#klog-search'); if (s) s.value = '';
      }
      renderKidLogs();
      var hero = $('.kid-hero');
      if (hero) hero.outerHTML = kidHero(k);
      toast('기록을 저장했습니다');
    },
    'del-klog': function (el) {
      var k = activeKid();
      if (!k) return;
      var id = el.getAttribute('data-id');
      k.logs = (k.logs || []).filter(function (l) { return l.id !== id; });
      Store.save(); renderKidLogs();
      var hero = $('.kid-hero');
      if (hero) hero.outerHTML = kidHero(k);
    },
    'filter-klog': function (el) { childTag = el.getAttribute('data-f') || 'all'; renderKidLogs(); },
    /* 마음 기록 */
    'focus-mind': function () {
      var el = $('#mind-compose');
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(function () { var c = $('#mind-content'); if (c) { try { c.focus(); } catch (e) { } } }, 280);
    },
    'save-mind': function () {
      var d = mindDraftObj();
      var dateEl = $('#mind-date'), catEl = $('#mind-cat'), titleEl = $('#mind-title'), moodEl = $('#mind-mood'), contentEl = $('#mind-content');
      var title = titleEl ? titleEl.value : d.title;
      var content = contentEl ? contentEl.value : d.content;
      if (!String(content).trim() && !String(title).trim()) {
        toast('내용을 적어 주세요');
        if (contentEl) { try { contentEl.focus(); } catch (e) { } }
        return;
      }
      var note = {
        id: uid('mn'),
        date: ((dateEl && dateEl.value) || d.date || ymd(new Date())).slice(0, 10),
        category: (catEl && catEl.value) || d.category || 'diary',
        title: String(title).trim(),
        content: String(content),
        mood: (moodEl && moodEl.value) || '',
        updatedAt: Date.now()
      };
      mindList().push(note);
      Store.save();
      /* 다음 기록을 위해 제목·본문만 비우고 날짜·분류는 이어 쓴다 */
      mindDraft.title = ''; mindDraft.content = ''; mindDraft.mood = '';
      if (titleEl) titleEl.value = '';
      if (contentEl) contentEl.value = '';
      if (moodEl) moodEl.value = '';
      var cnt = $('#mind-count'); if (cnt) cnt.textContent = '0자';
      if (!mindMatch(note)) { mindFilter = 'all'; mindQuery = ''; var s = $('#mind-search'); if (s) s.value = ''; }
      renderMind();
      toast('기록을 저장했습니다');
    },
    'filter-mind': function (el) { mindFilter = el.getAttribute('data-f') || 'all'; renderMind(); },
    'clear-mind-search': function () {
      mindQuery = '';
      var s = $('#mind-search');
      if (s) { s.value = ''; try { s.focus(); } catch (e) { } }
      renderMind();
    },
    'toggle-mind': function (el) {
      var card = el.closest ? el.closest('.mind-card') : null;
      if (!card) return;
      card.classList.toggle('open');
      var more = card.querySelector('.mind-more');
      if (more) more.textContent = card.classList.contains('open') ? '접기' : '펼치기';
    },
    'edit-mind': function (el) {
      var n = mindFind(el.getAttribute('data-id'));
      if (n) mindModal(n);
    },
    'del-mind': function (el) {
      var id = el.getAttribute('data-id');
      var n = mindFind(id);
      if (!n) return;
      openModal('<div class="modal"><div class="modal-head"><h3>기록 삭제</h3>'
        + '<button class="iconbtn" data-action="close-modal" aria-label="닫기">' + icon('i-x') + '</button></div>'
        + '<div class="modal-body"><div class="auth-note">' + esc(dots(n.date)) + ' · ' + esc(mindCat(n.category).l) + '<br>'
        + '<b>' + esc(n.title || '(제목 없음)') + '</b><br>이 기록을 삭제하면 되돌릴 수 없습니다.</div></div>'
        + '<div class="modal-foot"><button class="btn" data-action="close-modal">취소</button>'
        + '<button class="btn danger" data-action="confirm-del-mind" data-id="' + esc(id) + '">삭제</button></div></div>');
    },
    'confirm-del-mind': function (el) {
      var id = el.getAttribute('data-id');
      L().mindNotes = mindList().filter(function (n) { return n.id !== id; });
      Store.save();
      closeModal();
      renderMind();
      toast('삭제했습니다');
    },
    'lock-settings': function () { lockModal(); },
    'theme-picker': function () { themeModal(); },
    'set-theme': function (el) {
      var id = applyTheme(el.getAttribute('data-theme'));
      themeModal();
      toast(themeFind(id).name + ' 테마로 바꿨어요');
    },
    'lock-now': function () { closeModal(); lockNow(); },
    'lock-off': function () {
      if (!S().lockHash) return;
      formModal({
        title: '잠금 끄기',
        note: '확인을 위해 지금 비밀번호를 입력해 주세요.',
        fields: [{ key: 'p', label: '지금 비밀번호', type: 'password' }],
        onSubmit: function (v) {
          hashPass(v.p, S().lockSalt).then(function (h) {
            if (h !== S().lockHash) { toast('비밀번호가 맞지 않습니다'); return; }
            S().lockHash = ''; S().lockSalt = ''; unlocked = true;
            Store.save(); closeModal(); renderAll(); toast('잠금을 껐습니다');
          });
          return false;
        }
      });
    },
    'lock-reset': function () {
      openModal('<div class="modal"><div class="modal-head"><h3>비밀번호 분실</h3>'
        + '<button class="iconbtn" data-action="close-modal" aria-label="닫기">' + icon('i-x') + '</button></div>'
        + '<div class="modal-body"><div class="auth-note">비밀번호는 해시로만 저장되어 되찾을 수 없습니다.<br>이 기기의 데이터를 지우고 처음부터 시작할 수 있어요. 서버에 동기화된 데이터는 그대로 남습니다.</div></div>'
        + '<div class="modal-foot"><button class="btn" data-action="close-modal">취소</button>'
        + '<button class="btn danger" data-action="confirm-lock-reset">이 기기 데이터 지우고 시작</button></div></div>');
    },
    'confirm-lock-reset': function () {
      Store.resetLocal();
      unlocked = true; lockTries = 0;
      document.body.classList.remove('locked');
      $('#lock').classList.remove('on');
      closeModal(); renderNav(); renderAll();
      toast('이 기기를 초기화했습니다');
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
    'confirm-reset': function () { Store.resetLocal(); closeModal(); renderAll(); toast('처음 상태로 되돌렸습니다'); },
    'export-backup': function () {
      try {
        var json = JSON.stringify(Store.state, null, 2);
        var blob = new Blob([json], { type: 'application/json' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = '나의로드맵-백업-' + new Date().toISOString().slice(0, 10) + '.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
        toast('백업 파일을 저장했습니다');
      } catch (e) { toast('백업 저장에 실패했습니다'); }
    },
    'import-backup': function () {
      var inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'application/json,.json';
      inp.onchange = function () {
        var f = inp.files && inp.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = async function () {
          try {
            var data = JSON.parse(String(reader.result || '{}'));
            await Store.importState(data);
            closeModal();
            renderAll();
            toast(Store.signedIn ? '복원하고 서버에도 동기화했습니다' : '복원했습니다 (로그인 시 서버에도 저장됩니다)');
          } catch (e) {
            toast('복원 실패 · 올바른 JSON 백업 파일인지 확인해 주세요');
          }
        };
        reader.readAsText(f, 'utf-8');
      };
      inp.click();
    }
  };

  /* ---------- 이벤트 ---------- */
  document.addEventListener('click', function (e) {
    var knowBtn = e.target.closest('[data-know]');
    if (knowBtn) { setKnowledgeTab(knowBtn.getAttribute('data-know')); return; }
    var lifeBtn = e.target.closest('[data-life]');
    if (lifeBtn) { setLifeSection(lifeBtn.getAttribute('data-life')); return; }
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
      var barEl = t.parentElement.querySelector('.b-main .bar > i');
      if (barEl) barEl.style.width = t.value + '%';
    }
    if (t.matches('input[data-litem]')) {
      var lp = $('[data-lpct="' + t.getAttribute('data-litem') + '"]');
      if (lp) lp.textContent = t.value + '%';
    }
    if (t.matches('[data-ageyear]')) {
      fitAgeNote(t);
      (L().ageNotes = L().ageNotes || {})[t.getAttribute('data-ageyear')] = t.value;
      clearTimeout(ageTimer);
      ageTimer = setTimeout(function () { Store.save(); }, 500);
    }
    if (t.matches('#mind-search')) {
      mindQuery = t.value;
      renderMind();
    }
    if (t.matches('textarea[data-studynote]')) {
      var tgn = findTarget(t.getAttribute('data-studynote'));
      if (tgn) {
        ensureStudy(tgn).notes = t.value;
        clearTimeout(studyMemoTimer);
        studyMemoTimer = setTimeout(function () {
          tgn.study.updatedAt = Date.now();
          Store.save();
        }, 500);
      }
    }
    if (t.matches('#mind-title,#mind-content,#mind-date')) {
      var md = mindDraftObj();
      if (t.id === 'mind-title') md.title = t.value;
      else if (t.id === 'mind-date') md.date = t.value;
      else {
        md.content = t.value;
        var mc = $('#mind-count');
        if (mc) mc.textContent = cc(t.value) + '자';
      }
    }
    /* 저축 — 수익률 슬라이더는 끄는 동안 숫자만 바꾸고, 놓을 때 저장합니다 */
    if (t.matches('input[data-svrate]')) {
      var svr = svFind(t.getAttribute('data-svrate'));
      if (svr) svr.rate = num(t.value);
      var svl = $('[data-svrateval="' + t.getAttribute('data-svrate') + '"]');
      if (svl) svl.textContent = num(t.value).toFixed(1) + '%';
    }
    if (t.matches('input[data-svcmemo]')) {
      var skc = (SV().checklist || []).filter(function (x) { return x.id === t.getAttribute('data-svcmemo'); })[0];
      if (skc) {
        skc.memo = t.value;
        clearTimeout(saveMemoTimer);
        saveMemoTimer = setTimeout(function () { Store.save(); }, 500);
      }
    }
    /* 아이 성장 — 단계 메모 · 기록 검색 */
    if (t.matches('textarea[data-kmemo]')) {
      var kmk = activeKid();
      if (kmk) {
        kidStageData(kmk, t.getAttribute('data-kmemo')).memo = t.value;
        clearTimeout(kidMemoTimer);
        kidMemoTimer = setTimeout(function () { Store.save(); }, 500);
      }
    }
    if (t.matches('#klog-search')) {
      childQuery = t.value;
      renderKidLogs();
    }
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.matches('input[data-book]')) {
      var o = activeOrg(); if (!o) return;
      var b = (o.books || []).filter(function (x) { return x.id === t.getAttribute('data-book'); })[0];
      if (b) { b.progress = num(t.value); Store.save(); renderAll(); }
    }
    if (t.matches('input[data-litem]')) {
      var a = findArea(t.getAttribute('data-area')); if (!a) return;
      var it = (a.items || []).filter(function (x) { return x.id === t.getAttribute('data-litem'); })[0];
      if (it) { it.progress = num(t.value); Store.save(); renderAll(); }
    }
    if (t.matches('#mind-cat,#mind-mood')) {
      var md2 = mindDraftObj();
      if (t.id === 'mind-cat') md2.category = t.value;
      else md2.mood = t.value;
    }
    if (t.matches('input[data-stcheck]')) {
      var tgc = findTarget(t.getAttribute('data-stcheck'));
      if (tgc) {
        var sc1 = ensureStudy(tgc);
        var cid1 = t.getAttribute('data-cid');
        sc1.checklist.forEach(function (c) { if (c.id === cid1) c.done = !!t.checked; });
        sc1.updatedAt = Date.now();
        Store.save(); renderScreen(); refreshStudy(tgc);
      }
    }
    if (t.matches('input[data-stbook]')) {
      var tgb = findTarget(t.getAttribute('data-stbook'));
      if (tgb) {
        var sb = ensureStudy(tgb);
        var bid1 = t.getAttribute('data-bid');
        sb.books.forEach(function (b) {
          if (b.id !== bid1) return;
          b.progress = Math.max(0, Math.min(100, num(t.value)));
          if (b.progress >= 100) b.done = true;
          else if (b.done) b.done = false;
        });
        sb.updatedAt = Date.now();
        Store.save(); renderScreen(); refreshStudy(tgb);
      }
    }
    if (t.matches('input[data-stbookdone]')) {
      var tgd = findTarget(t.getAttribute('data-stbookdone'));
      if (tgd) {
        var sd = ensureStudy(tgd);
        var bid2 = t.getAttribute('data-bid');
        sd.books.forEach(function (b) {
          if (b.id !== bid2) return;
          b.done = !!t.checked;
          if (b.done) b.progress = 100;
        });
        sd.updatedAt = Date.now();
        Store.save(); renderScreen(); refreshStudy(tgd);
      }
    }
    if (t.matches('select[data-target-status]')) {
      var tg = findTarget(t.getAttribute('data-target-status'));
      if (tg) {
        tg.status = t.value;
        Store.save(); renderAll();
        toast((tg.name || '목표 스펙') + ' · ' + targetStatusLabel(tg.status));
      }
    }
    /* 저축 대시보드 */
    if (t.matches('input[data-svrate]')) {
      var svr2 = svFind(t.getAttribute('data-svrate'));
      if (svr2) {
        svr2.rate = Math.min(20, Math.max(0, num(t.value)));
        Store.save(); renderAll();
      }
    }
    if (t.matches('input[data-svnow]')) {
      var svn = svFind(t.getAttribute('data-svnow'));
      if (svn) {
        svn.now = Math.max(0, Math.round(num(t.value)));
        Store.save(); renderAll(); toast('현재 금액을 저장했습니다');
      }
    }
    if (t.matches('input[data-svmonthly]')) {
      var svm = svFind(t.getAttribute('data-svmonthly'));
      if (svm) {
        svm.monthly = Math.max(0, Math.round(num(t.value)));
        Store.save(); renderAll();
      }
    }
    if (t.matches('input[data-svbudget]')) {
      SV().monthlyBudget = Math.max(0, Math.round(num(t.value)));
      Store.save(); renderAll();
    }
    if (t.matches('input[data-svcheck]')) {
      var svc = (SV().checklist || []).filter(function (x) { return x.id === t.getAttribute('data-svcheck'); })[0];
      if (svc) { svc.done = !!t.checked; Store.save(); renderAll(); }
    }
    if (t.matches('input[data-svreview]')) {
      SV().lastReview = String(t.value || '').slice(0, 10);
      Store.save();
    }
    /* 아이 성장 — 단계 체크 · 직접 항목 */
    if (t.matches('input[data-kstage]')) {
      var kst = activeKid();
      if (kst) {
        var stkey = t.getAttribute('data-kstage'), stid = t.getAttribute('data-i');
        var std = kidStageData(kst, stkey);
        if (t.checked) std.done[stid] = true;
        else delete std.done[stid];
        Store.save(); renderAll();
      }
    }
    if (t.matches('input[data-kcustom]')) {
      var kct = activeKid();
      if (kct) {
        var kcd = kidStageData(kct, t.getAttribute('data-k'));
        var kcid = t.getAttribute('data-kcustom');
        kcd.custom.forEach(function (c) { if (c.id === kcid) c.done = !!t.checked; });
        Store.save(); renderAll();
      }
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeModal(); return; }
    if (e.key === 'Enter' && e.target.matches('input[data-additem]')) {
      e.preventDefault();
      var st = e.target.getAttribute('data-additem');
      var org = e.target.getAttribute('data-org');
      ACTIONS['add-item']({ getAttribute: function (n) { return n === 'data-stage' ? st : (n === 'data-org' ? org : null); } });
      return;
    }
    if (e.key === 'Enter' && e.target.matches('input[data-kadd]')) {
      e.preventDefault();
      var kk = e.target.getAttribute('data-kadd');
      ACTIONS['add-kcustom']({ getAttribute: function (n) { return n === 'data-k' ? kk : null; } });
      return;
    }
    if (e.key === 'Enter' && e.target.matches('input[data-svchecktext]')) {
      e.preventDefault();
      ACTIONS['add-savecheck']();
      return;
    }
    if (e.key === 'Enter' && e.target.matches('input[id^="kp-"]')) {
      e.preventDefault();
      var kg = e.target.id.replace('kp-', '');
      ACTIONS['add-kprofile']({ getAttribute: function (n) { return n === 'data-g' ? kg : null; } });
    }
  });

  /* 지식도감 안의 탭·응급/재난 매뉴얼 클릭 → 사이드바·하단 탭 하이라이트 동기화 */
  document.addEventListener('career-lk-tab', function (e) {
    knowledgeTab = normKnow(e.detail);
    $$('[data-know]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-know') === knowledgeTab); });
    if (mode === 'knowledge') { renderSide(); revealTab('.tab.on'); setTimeout(updateTabFade, 380); }
  });

  /* ---------- 시작 ---------- */
  var tabbarEl = $('#tabbar');
  if (tabbarEl) tabbarEl.addEventListener('scroll', updateTabFade, { passive: true });
  window.addEventListener('resize', function () { setTimeout(updateTabFade, 60); });
  window.addEventListener('orientationchange', function () { setTimeout(updateTabFade, 120); });
  Store.init();
  /* v20261229a — 앱을 열면 언제나 홈 허브(1 인생계획 · 2 진로계획 · 3 지식도감)부터.
     주소 해시(#life · #knowledge · #orgs 등)가 있으면 그 화면으로 바로 갑니다. */
  mode = 'home';
  if (window.CAREER_KNOWLEDGE) { try { knowledgeTab = normKnow(window.CAREER_KNOWLEDGE.currentTab()); } catch (e) { } }
  unlocked = !S().lockHash;
  var lastState = Store.state;
  Store.onChange(function () {
    if (Store.state !== lastState) { lastState = Store.state; renderAll(); }
    else { renderSync(); renderSide(); }
  });

  var h = (location.hash || '').replace('#', '');
  if (h === 'life') { mode = 'life'; lifeSection = 'hub'; }
  else if (h === 'knowledge') { mode = 'knowledge'; knowledgeHub = true; }
  else if (TABMAP[h]) { mode = 'career'; current = h; }
  else { mode = 'home'; }
  S().mode = mode;
  openOrg = S().selectedOrgId || '';
  if (!unlocked) {
    document.body.classList.add('locked');
    var lockEl = $('#lock');
    if (lockEl) lockEl.classList.add('on');
    renderLock();
  } else {
    renderNav();
    renderAll();
    revealTab('.tab.on');
    if (Store.signedIn) { Store.pull().then(function () { renderAll(); }); }
  }
})();
