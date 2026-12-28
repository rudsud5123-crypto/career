/* ============================================================================
   진로계획 · 스펙 — AI 시대 평생 자격증 지도 64
   - 4사분면(보유·인간 강점 · 2027 핵심 서명/필기 · AI 통제·보안·자산 · 독점·대면돌봄·노후) × 16칸 = 64개
   - 항목마다 상태 4가지: '' 미시작 / 'doing' △ 준비 중 / 'done' ○ 보유·취득 / 'skip' ✕ 보류·제외
   - 칸을 누르면 이름 · 짧은 설명(부제) · 메모(목표일·응시회차·교재) · 상태를 고치고 색칠,
     사분면마다 항목 추가, 직접 추가한 항목은 바로 삭제(기본 항목은 두 번 눌러 확인) 후 삭제,
     섹션의 초기화는 두 번 눌러 확인
   - 보기: 4×4 격자 / 목록 · 사분면 필터 · 상태 필터
   - 저장: Store.state.common.certmap64 (career.state.v1 · Supabase · JSON 백업에 함께 저장)
           + 이 기기 개별 백업 키 localStorage('roadmap_cert_map_64_v1')
   - 보기 방식·필터만 이 기기의 localStorage('career.certmap.view' · 'career.certmap.filter' · 'career.certmap.cat')에 저장
   - ★ 공개 저장소에 올라가는 기본 목록에는 이름·기관명·가족·일정 같은 개인 정보가 없습니다.
     화면에서 고친 이름·설명·메모·상태는 본인 기기와 계정에만 저장됩니다.
   ========================================================================== */
(function (global) {
  'use strict';

  var LS_KEY = 'roadmap_cert_map_64_v1';
  var VIEW_KEY = 'career.certmap.view';
  var FILTER_KEY = 'career.certmap.filter';
  var CAT_KEY = 'career.certmap.cat';

  var CATS = [
    { key: 'q1', cls: 'cm-c0', tab: '① 보유·강점', label: '보유·인간 강점', short: '보유·강점', desc: '이미 가진 자격·경험 + AI가 대신 못 하는 강점' },
    { key: 'q2', cls: 'cm-c1', tab: '② 2027 핵심', label: '2027 핵심 · 서명/필기', short: '2027 핵심', desc: '법정 서명·책임 판단으로 가는 핵심 자격' },
    { key: 'q3', cls: 'cm-c2', tab: '③ AI·보안', label: 'AI 통제·보안·자산', short: 'AI·보안', desc: 'AI를 부리는 쪽 — 감사·개인정보·보안·데이터·투자' },
    { key: 'q4', cls: 'cm-c3', tab: '④ 독점·돌봄', label: '독점·대면돌봄·노후', short: '독점·돌봄', desc: '법정 독점·대면 돌봄·현장 실사 — AI 대체 최하' }
  ];
  var CATMAP = {};
  CATS.forEach(function (c) { CATMAP[c.key] = c; });

  var STATUSES = [
    { v: '', label: '미시작' },
    { v: 'doing', label: '△ 준비 중' },
    { v: 'done', label: '○ 보유·취득' },
    { v: 'skip', label: '✕ 보류·제외' }
  ];
  var ST_LABEL = { '': '미시작', doing: '△ 준비 중', done: '○ 보유·취득', skip: '✕ 보류·제외' };
  var ST_MARK = { '': '', doing: '△', done: '○', skip: '✕' };
  var FILTERS = [
    { v: 'all', label: '전체' },
    { v: 'none', label: '미시작' },
    { v: 'doing', label: '△ 준비' },
    { v: 'done', label: '○ 보유' },
    { v: 'skip', label: '✕ 제외' }
  ];

  var view = readPref(VIEW_KEY, ['grid', 'list'], 'grid');
  var filter = readPref(FILTER_KEY, ['all', 'none', 'doing', 'done', 'skip'], 'all');
  var catFilter = readPref(CAT_KEY, ['all', 'q1', 'q2', 'q3', 'q4'], 'all');
  var draft = null;              /* 지금 모달에서 고치는 항목 { isNew, id, cat, name, hint, note, status, ico, custom, pos } */

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function ic(id) { return '<svg class="ic" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function chars(s) { return Array.from(String(s == null ? '' : s)); }

  function readPref(key, allowed, def) {
    try {
      var v = global.localStorage.getItem(key);
      if (allowed.indexOf(v) >= 0) return v;
    } catch (e) { }
    return def;
  }
  function writePref(key, v) {
    try { global.localStorage.setItem(key, v); } catch (e) { }
  }

  function seedCm() {
    var sd = ((global.CAREER_SEED || {}).common || {}).certmap64 || {};
    return global.Store.normalizeCertmap(JSON.parse(JSON.stringify(sd)));
  }

  /* 지금 계정 상태의 자격증 지도 — 없거나 모양이 어긋나면 정규화해서 채워 둡니다 */
  function cm() {
    var st = global.Store && global.Store.state;
    if (!st) return seedCm();
    st.common = st.common || {};
    var d = st.common.certmap64;
    if (!d || typeof d !== 'object' || !Array.isArray(d.items) || !d.items.length) {
      d = global.Store.normalizeCertmap(d);
      st.common.certmap64 = d;
    }
    return d;
  }

  function persist(d) {
    d.updatedAt = Date.now();
    if (global.Store) global.Store.save();
    try {
      global.localStorage.setItem((global.Store && global.Store.CERTMAP_LS_KEY) || LS_KEY, JSON.stringify(d));
    } catch (e) { }
  }

  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(t._tm);
    t._tm = setTimeout(function () { t.classList.remove('on'); }, 2300);
  }

  function stats(items) {
    var s = { done: 0, doing: 0, skip: 0, none: 0, total: 0, active: 0, pct: 0 };
    items.forEach(function (it) {
      if (it.status === 'done') s.done++;
      else if (it.status === 'doing') s.doing++;
      else if (it.status === 'skip') s.skip++;
      else s.none++;
      s.total++;
    });
    s.active = s.total - s.skip;
    s.pct = s.active ? Math.round(s.done / s.active * 100) : 0;
    return s;
  }

  function matchFilter(it) {
    if (filter === 'all') return true;
    var st = it.status || '';
    if (filter === 'none') return st === '';
    return st === filter;
  }

  function icoOf(it) {
    var t = it.ico || '';
    if (!t) t = chars(it.name)[0] || '•';
    return t;
  }
  function icoHtml(it, extraCls) {
    var t = icoOf(it);
    var n = chars(t).length;
    return '<span class="ds-ico cm-ico' + (n === 2 ? ' two' : (n >= 3 ? ' three' : '')) + (extraCls ? ' ' + extraCls : '') + '" aria-hidden="true">' + esc(t) + '</span>';
  }

  /* ---------- 화면 조각 ---------- */
  function heroHtml(d) {
    var s = stats(d.items);
    return '<div class="md-hero cm-hero">'
      + '<div class="md-hero-k">CERTIFICATE MAP 64 · AI ERA</div>'
      + '<div class="md-hero-t">AI 시대 평생 자격증 지도 ' + s.total + '</div>'
      + '<div class="md-hero-bar"><span class="bar"><i style="width:' + s.pct + '%"></i></span><b class="num">' + s.pct + '%</b>'
      + '<span class="md-hero-cnt">보유·취득 <b class="num">' + s.done + '</b> / ' + s.active + '</span></div>'
      + '<div class="md-chips">'
      + '<span class="md-chip c-done">○ 보유·취득 <b class="num">' + s.done + '</b></span>'
      + '<span class="md-chip c-doing">△ 준비 중 <b class="num">' + s.doing + '</b></span>'
      + '<span class="md-chip c-none">미시작 <b class="num">' + s.none + '</b></span>'
      + '<span class="md-chip c-skip">✕ 보류·제외 <b class="num">' + s.skip + '</b></span>'
      + '</div></div>';
  }

  function toolsHtml() {
    return '<div class="ds-tools cm-tools">'
      + '<div class="md-seg ds-filter cm-catseg" role="group" aria-label="사분면 필터">'
      + '<button type="button" class="md-segb' + (catFilter === 'all' ? ' on' : '') + '" data-action="certmap-cat" data-c="all" aria-pressed="' + (catFilter === 'all') + '">전체</button>'
      + CATS.map(function (c) {
        var on = catFilter === c.key;
        return '<button type="button" class="md-segb' + (on ? ' on' : '') + '" data-action="certmap-cat" data-c="' + c.key + '" aria-pressed="' + on + '">' + esc(c.tab) + '</button>';
      }).join('')
      + '</div>'
      + '<div class="md-seg ds-filter cm-stseg" role="group" aria-label="상태 필터">'
      + FILTERS.map(function (f) {
        var on = filter === f.v;
        return '<button type="button" class="md-segb' + (on ? ' on' : '') + '" data-action="certmap-filter" data-f="' + f.v + '" aria-pressed="' + on + '">' + esc(f.label) + '</button>';
      }).join('')
      + '</div>'
      + '<div class="md-seg" role="group" aria-label="보기 방식">'
      + '<button type="button" class="md-segb' + (view === 'grid' ? ' on' : '') + '" data-action="certmap-view" data-v="grid" aria-pressed="' + (view === 'grid') + '">4×4 격자</button>'
      + '<button type="button" class="md-segb' + (view === 'list' ? ' on' : '') + '" data-action="certmap-view" data-v="list" aria-pressed="' + (view === 'list') + '">목록</button>'
      + '</div></div>'
      + '<div class="md-legend cm-legend" aria-label="색칠 안내">'
      + '<span class="md-lg"><i class="lg-done">○</i>보유·취득</span>'
      + '<span class="md-lg"><i class="lg-doing">△</i>준비 중</span>'
      + '<span class="md-lg"><i class="lg-skip">✕</i>보류·제외</span>'
      + '<span class="md-lg"><i class="lg-none">□</i>미시작</span>'
      + '</div>';
  }

  function catHeadHtml(cat, cs) {
    return '<div class="ds-cat-head">'
      + '<span class="ds-dot" aria-hidden="true"></span>'
      + '<div class="ds-cat-title"><b>' + esc(cat.label) + ' (' + cs.total + ')</b><span>' + esc(cat.desc) + '</span></div>'
      + '<span class="ds-cat-pill" title="보유·취득 / 보류·제외 제외">○ <em class="num">' + cs.done + '</em>/' + cs.active + '</span>'
      + '</div>'
      + '<div class="ds-cat-badges">'
      + '<span class="dsb s-have">○ 보유·취득 <b class="num">' + cs.done + '</b></span>'
      + '<span class="dsb s-low">△ 준비 <b class="num">' + cs.doing + '</b></span>'
      + '<span class="dsb s-none">미시작 <b class="num">' + cs.none + '</b></span>'
      + (cs.skip ? '<span class="dsb s-na">✕ 보류·제외 <b class="num">' + cs.skip + '</b></span>' : '')
      + '</div>';
  }

  function cellHtml(it, cat) {
    var st = it.status || '';
    var aria = cat.short + ' · ' + (it.name || '이름 없음') + (it.hint ? ' · ' + it.hint : '') + ' · ' + ST_LABEL[st] + (it.note ? ' · 메모 ' + it.note : '');
    var mark = ST_MARK[st];
    return '<button type="button" class="ds-cell cm-cell st-' + (st || 'none') + (it.note ? ' has-note' : '') + (it.custom ? ' is-custom' : '') + '" data-action="certmap-edit" data-id="' + esc(it.id) + '" aria-label="' + esc(aria) + '">'
      + icoHtml(it)
      + '<span class="ds-name">' + esc(it.name || '이름 없음') + '</span>'
      + '<span class="cm-hint' + (it.hint ? '' : ' empty') + '">' + esc(it.hint || '—') + '</span>'
      + (mark ? '<span class="ds-mark cm-mark" aria-hidden="true">' + mark + '</span>' : '')
      + '</button>';
  }

  function rowHtml(it) {
    var st = it.status || '';
    var chips = STATUSES.map(function (s) {
      var on = st === s.v;
      return '<button type="button" class="ds-chip cm-chip ' + (s.v || 'none') + (on ? ' on' : '') + '" data-action="certmap-status" data-id="' + esc(it.id) + '" data-s="' + s.v + '" aria-pressed="' + on + '"'
        + (on && s.v ? ' title="다시 누르면 미시작으로"' : '') + '>' + esc(s.label) + '</button>';
    }).join('');
    return '<div class="ds-row cm-row st-' + (st || 'none') + (it.custom ? ' is-custom' : '') + '" data-id="' + esc(it.id) + '">'
      + icoHtml(it)
      + '<div class="ds-row-main">'
      + '<div class="ds-row-top"><b class="ds-row-name">' + esc(it.name || '이름 없음') + '</b>'
      + '<button type="button" class="iconbtn ds-edit" data-action="certmap-edit" data-id="' + esc(it.id) + '" aria-label="' + esc((it.name || '항목') + ' 이름·설명·메모 수정') + '">' + ic('i-edit') + '</button></div>'
      + (it.hint ? '<div class="ds-row-hint">' + esc(it.hint) + '</div>' : '')
      + (it.note ? '<div class="ds-row-note">' + ic('i-pencil') + '<span>' + esc(it.note) + '</span></div>' : '')
      + '<div class="ds-chips" role="group" aria-label="' + esc((it.name || '항목') + ' 상태') + '">' + chips + '</div>'
      + '</div></div>';
  }

  function catHtml(d, cat) {
    var all = d.items.filter(function (it) { return it.cat === cat.key; });
    var cs = stats(all);
    var shown = all.filter(matchFilter);
    var body;
    if (!shown.length) {
      body = '<div class="ds-empty">이 조건에 맞는 항목이 없어요</div>';
    } else if (view === 'grid') {
      body = '<div class="ds-grid cm-grid" role="group" aria-label="' + esc(cat.label) + ' 항목">' + shown.map(function (it) { return cellHtml(it, cat); }).join('') + '</div>';
    } else {
      body = '<div class="ds-rows">' + shown.map(function (it) { return rowHtml(it); }).join('') + '</div>';
    }
    return '<article class="ds-cat cm-cat ' + cat.cls + '" data-cat="' + cat.key + '">'
      + catHeadHtml(cat, cs)
      + body
      + '<div class="ds-cat-foot"><button type="button" class="btn sm ds-add" data-action="certmap-add" data-cat="' + cat.key + '">' + ic('i-plus') + '항목 추가</button></div>'
      + '</article>';
  }

  function innerHtml() {
    var d = cm();
    var cats = catFilter === 'all' ? CATS : CATS.filter(function (c) { return c.key === catFilter; });
    return heroHtml(d)
      + toolsHtml()
      + '<div class="ds-cats cm-cats">' + cats.map(function (cat) { return catHtml(d, cat); }).join('') + '</div>'
      + '<div class="cm-cut"><b>AI 시대에 과감히 뺀 항목</b><span>GTQ 포토샵 · FAT/TAT 중복 입력 · 워드 · ITQ · CS리더스 · 한국어교원 3급 · 단순 행정 서식대행 · 단순 텍스트 번역</span></div>'
      + '<div class="md-note ds-tip">' + ic('i-bulb') + '<span><b>AI가 못 하는 3가지</b> · 법적 책임 · 대면 신뢰 · AI 감독 — 칸을 누르면 이름·설명·메모를 고치고 <b>○ 보유·취득</b>은 초록으로 꽉 채워 색칠돼요</span></div>'
      + '<div class="md-note">' + ic('i-cloud') + '<span>이 지도는 <b>오프라인에서도</b> 열리고 이 기기에 저장돼요 · 상태를 바꾸면 진행률과 사분면 카운트가 바로 바뀝니다</span></div>';
  }

  function secHeadHtml(total) {
    return '<div class="sec-head"><div>'
      + '<div class="sec-title"><span class="tgt-emoji cm-title-emoji" aria-hidden="true">🪪</span>AI 시대 평생 자격증 지도 ' + total + '</div>'
      + '<div class="sec-desc">4사분면 × 16칸 = 64종 · 칸을 눌러 이름·설명·메모를 고치고 미시작 / △ 준비 중 / ○ 보유·취득 / ✕ 보류·제외 로 색칠해요</div>'
      + '</div><div class="sec-actions">'
      + '<button type="button" class="btn sm md-reset cm-reset" data-action="certmap-reset" title="모든 항목을 처음 지도와 기본 색으로 되돌려요">' + ic('i-refresh') + '초기화</button>'
      + '</div></div>';
  }

  function html() {
    var d = cm();
    var total = stats(d.items).total;
    return '<section class="section" id="career-certmap">'
      + secHeadHtml(total)
      + innerHtml()
      + '</section>';
  }

  /* 스펙 탭 맨 위의 점프 입구 카드 */
  function entryHtml() {
    var s = stats(cm().items);
    return '<section class="section cm-entry-sec" id="cm-entry">'
      + '<button type="button" class="cm-entry" data-action="certmap-jump" aria-label="AI 시대 평생 자격증 지도 64로 이동 — 보유·취득 ' + s.done + ' / ' + s.active + ', ' + s.pct + '퍼센트">'
      + '<span class="cm-entry-ico" aria-hidden="true">🪪</span>'
      + '<span class="cm-entry-txt"><b>AI 시대 평생 자격증 지도 ' + s.total + '</b>'
      + '<span>○ 보유·취득 <em class="num">' + s.done + '</em> / ' + s.active + ' · △ 준비 중 <em class="num">' + s.doing + '</em> · ✕ 보류·제외 <em class="num">' + s.skip + '</em></span></span>'
      + '<span class="cm-entry-bar"><span class="bar"><i style="width:' + s.pct + '%"></i></span><b class="num">' + s.pct + '%</b></span>'
      + '<span class="cm-entry-go">지도 보기 ↓</span>'
      + '</button></section>';
  }

  function refresh() {
    var el = document.getElementById('career-certmap');
    if (el) el.innerHTML = secHeadHtml(stats(cm().items).total) + innerHtml();
    var en = document.getElementById('cm-entry');
    if (en) en.outerHTML = entryHtml();
  }

  function jump() {
    var el = document.getElementById('career-certmap');
    if (!el) return;
    try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { el.scrollIntoView(); }
  }

  /* ---------- 항목 수정 · 추가 모달 ---------- */
  function posLabel(it) {
    var list = cm().items.filter(function (x) { return x.cat === it.cat; });
    var i = list.indexOf(it);
    return (i >= 0 ? (i + 1) + '번째 · ' : '') + (it.custom ? '직접 추가' : '기본 목록');
  }

  function modalHTML() {
    var cat = CATMAP[draft.cat] || CATS[0];
    var isNew = !!draft.isNew;
    var st = draft.status || '';
    var ico = draft.ico || '';
    var n = chars(ico).length;
    var buttons = STATUSES.map(function (s) {
      var on = st === s.v;
      return '<button type="button" class="ds-state cm-state s-' + (s.v || 'none') + (on ? ' on' : '') + '" data-action="certmap-state" data-s="' + s.v + '" aria-pressed="' + on + '">' + esc(s.label) + '</button>';
    }).join('');
    var pos = isNew ? (esc(cat.label) + ' · 새 항목') : (esc(cat.label) + ' · ' + esc(draft.pos || ''));
    return '<form class="modal md-modal ds-modal cm-modal" id="cm-form" autocomplete="off">'
      + '<div class="modal-head"><h3>' + (isNew ? '자격증 지도 항목 추가' : '자격증 지도 항목 수정') + '</h3>'
      + '<button type="button" class="iconbtn" data-action="close-modal" aria-label="닫기">' + ic('i-x') + '</button></div>'
      + '<div class="modal-body">'
      + '<div class="ds-prev cm-prev ' + cat.cls + '"><span class="ds-ico cm-ico' + (n === 2 ? ' two' : (n >= 3 ? ' three' : '')) + '" id="cm-previco" aria-hidden="true">' + esc(ico || '＋') + '</span>'
      + '<div class="ds-prevmeta"><span class="ds-pos">' + pos + '</span>'
      + '<span class="ds-mirror">' + esc(cat.desc) + '</span>'
      + '<span class="cm-prevst" id="cm-prevst">상태 · ' + esc(ST_LABEL[st]) + '</span></div></div>'
      + '<div class="field"><label for="cm-name">이름 · 자격증/강점</label>'
      + '<input id="cm-name" name="name" type="text" maxlength="40" placeholder="예: 전산회계 1급" value="' + esc(draft.name) + '">'
      + '<div class="hint" id="cm-name-err" hidden style="color:var(--red);font-weight:700">이름을 입력해 주세요</div></div>'
      + '<div class="field"><label for="cm-hint">짧은 설명 (부제)</label>'
      + '<input id="cm-hint" name="hint" type="text" maxlength="40" placeholder="예: 2027.01.30 권장" value="' + esc(draft.hint) + '">'
      + '<div class="hint">칸 아래에 작게 보이는 한 줄 — 목표일·핵심 포인트</div></div>'
      + '<div class="field"><label for="cm-note">메모</label>'
      + '<input id="cm-note" name="note" type="text" maxlength="120" placeholder="예: 접수 1/8~1/15 · 교재 회계원리" value="' + esc(draft.note) + '">'
      + '<div class="hint">목표일·응시회차·교재·가점처럼 기억할 내용 — 목록에 ✎와 함께 보여요</div></div>'
      + '<div class="field"><label>상태 색칠</label><div class="ds-states" role="group" aria-label="상태 고르기">' + buttons + '</div></div>'
      + '</div>'
      + '<div class="modal-foot">'
      + (isNew ? '' : '<button type="button" class="btn danger cm-del" data-action="certmap-delete">' + ic('i-trash') + '<span>삭제</span></button>')
      + '<button type="button" class="btn" data-action="close-modal">취소</button>'
      + '<button type="submit" class="btn primary">' + ic('i-check') + (isNew ? '추가' : '저장') + '</button></div>'
      + '</form>';
  }

  function closeEditor() {
    var root = document.getElementById('modal-root');
    if (root) { root.classList.remove('on'); root.innerHTML = ''; }
    document.body.style.overflow = '';
    draft = null;
  }

  function openModal() {
    var root = document.getElementById('modal-root');
    if (!root) return;
    root.innerHTML = '<div class="scrim" data-action="close-modal"></div>' + modalHTML();
    root.classList.add('on');
    document.body.style.overflow = 'hidden';
    var form = document.getElementById('cm-form');
    if (form) form.addEventListener('submit', onSubmit);
    var nm = document.getElementById('cm-name');
    if (nm) {
      nm.addEventListener('input', function () {
        var err = document.getElementById('cm-name-err');
        if (err && nm.value.trim()) err.hidden = true;
        if (draft && draft.isNew) {
          var pv = document.getElementById('cm-previco');
          if (pv) {
            pv.textContent = chars(nm.value.trim())[0] || '＋';
            pv.classList.remove('two', 'three');
          }
        }
      });
      setTimeout(function () { try { nm.focus(); } catch (e) { } }, 80);
    }
  }

  function edit(id) {
    var d = cm();
    var it = d.items.filter(function (x) { return x.id === id; })[0];
    if (!it) return;
    draft = { isNew: false, id: it.id, cat: it.cat, name: it.name || '', hint: it.hint || '', note: it.note || '', status: it.status || '', ico: it.ico || '', custom: !!it.custom, pos: posLabel(it) };
    openModal();
  }

  function add(catKey) {
    var cat = CATMAP[catKey];
    if (!cat) cat = CATS[0];
    draft = { isNew: true, id: '', cat: cat.key, name: '', hint: '', note: '', status: '', ico: '' };
    openModal();
  }

  function pickState(s) {
    if (!draft) return;
    if (['', 'doing', 'done', 'skip'].indexOf(s) < 0) s = '';
    draft.status = s;
    var wrap = document.querySelector('#cm-form .ds-states');
    if (wrap) {
      Array.prototype.forEach.call(wrap.querySelectorAll('.cm-state'), function (btn) {
        var on = (btn.getAttribute('data-s') || '') === s;
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    var ps = document.getElementById('cm-prevst');
    if (ps) ps.textContent = '상태 · ' + ST_LABEL[s];
  }

  function onSubmit(e) {
    e.preventDefault();
    if (!draft) return;
    var nm = document.getElementById('cm-name');
    var hnt = document.getElementById('cm-hint');
    var nt = document.getElementById('cm-note');
    var name = String(nm ? nm.value : '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!name) {
      var err = document.getElementById('cm-name-err');
      if (err) err.hidden = false;
      if (nm) nm.focus();
      return;
    }
    var hint = String(hnt ? hnt.value : '').replace(/\s+/g, ' ').trim().slice(0, 40);
    var note = String(nt ? nt.value : '').replace(/\s+/g, ' ').trim().slice(0, 120);
    var finalSt = draft.status || '';
    var d = cm();
    if (draft.isNew) {
      var id = 'x-' + draft.cat + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      d.items.push({
        id: id, cat: draft.cat, ico: chars(name)[0] || '＋', name: name, hint: hint,
        status: finalSt, note: note, custom: true
      });
      persist(d);
      closeEditor();
      refresh();
      toast('자격증 지도에 항목을 추가했어요');
      return;
    }
    var it = d.items.filter(function (x) { return x.id === draft.id; })[0];
    if (it) {
      it.name = name;
      it.hint = hint;
      it.note = note;
      it.status = finalSt;
      persist(d);
    }
    closeEditor();
    refresh();
    toast('저장했어요 · ' + name + ' · ' + ST_LABEL[finalSt]);
  }

  /* 삭제 — 직접 추가한 항목은 바로, 기본 목록 항목은 한 번 더 눌러 확인 */
  function removeDraft(btn) {
    if (!draft || draft.isNew || !draft.id) return;
    var d = cm();
    var it = d.items.filter(function (x) { return x.id === draft.id; })[0];
    if (!it) return;
    if (!it.custom) {
      if (!btn) return;
      var now = Date.now();
      if (!btn._cmDelArmed || now - btn._cmDelArmed > 3500) {
        btn._cmDelArmed = now;
        btn.classList.add('armed');
        var sp = btn.querySelector('span');
        if (sp) sp.textContent = '한 번 더 누르면 삭제';
        clearTimeout(btn._cmDelT);
        btn._cmDelT = setTimeout(function () {
          if (btn && btn.isConnected) {
            btn._cmDelArmed = 0;
            btn.classList.remove('armed');
            var s2 = btn.querySelector('span');
            if (s2) s2.textContent = '삭제';
          }
        }, 3600);
        return;
      }
    }
    d.items = d.items.filter(function (x) { return x.id !== draft.id; });
    persist(d);
    closeEditor();
    refresh();
    toast(it.custom ? '추가한 항목을 삭제했어요' : '항목을 삭제했어요 · 초기화하면 되돌아와요');
  }

  /* 목록 보기의 상태 칩 — 누르면 그 상태로, 이미 켜진 칩을 다시 누르면 미시작으로 */
  function setStatus(id, s) {
    if (['', 'doing', 'done', 'skip'].indexOf(s) < 0) s = '';
    var d = cm();
    var it = d.items.filter(function (x) { return x.id === id; })[0];
    if (!it) return;
    var cur = it.status || '';
    if (cur === s && s !== '') s = '';
    it.status = s;
    persist(d);
    refresh();
    var g = stats(d.items);
    toast((it.name || '항목') + ' · ' + ST_LABEL[s] + ' · 보유·취득 ' + g.done + '/' + g.active);
  }

  function setView(v) {
    if (v !== 'grid' && v !== 'list') return;
    view = v;
    writePref(VIEW_KEY, v);
    refresh();
  }

  function setFilter(f) {
    if (['all', 'none', 'doing', 'done', 'skip'].indexOf(f) < 0) return;
    filter = f;
    writePref(FILTER_KEY, f);
    refresh();
  }

  function setCat(c) {
    if (['all', 'q1', 'q2', 'q3', 'q4'].indexOf(c) < 0) return;
    catFilter = c;
    writePref(CAT_KEY, c);
    refresh();
  }

  /* 초기화 — 두 번 눌러 확인(4초 뒤 저절로 풀림) */
  function reset(btn) {
    if (!btn) return;
    var now = Date.now();
    if (!btn._cmArmed || now - btn._cmArmed > 4000) {
      btn._cmArmed = now;
      btn.classList.add('armed');
      btn.innerHTML = '한 번 더 누르면 초기화';
      clearTimeout(btn._cmT);
      btn._cmT = setTimeout(function () {
        if (btn && btn.isConnected) {
          btn._cmArmed = 0;
          btn.classList.remove('armed');
          btn.innerHTML = ic('i-refresh') + '초기화';
        }
      }, 4200);
      return;
    }
    var sd = seedCm();
    var d = cm();
    d.version = 1; d.items = sd.items; d.updatedAt = Date.now();
    persist(d);
    refresh();
    toast('처음 자격증 지도로 되돌렸어요');
  }

  global.CAREER_CERTMAP = {
    html: html,
    entryHtml: entryHtml,
    edit: edit,
    add: add,
    pickState: pickState,
    setStatus: setStatus,
    setView: setView,
    setFilter: setFilter,
    setCat: setCat,
    jump: jump,
    reset: reset,
    removeDraft: removeDraft,
    closeEditor: closeEditor,
    mount: function () { },
    stats: function () { return stats(cm().items); }
  };
})(window);
