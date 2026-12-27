/* ============================================================================
   인생계획 — 재난대비 물품 64 체크리스트
   - 4갈래(생존가방 72시간 · 아기 & 임산부 전용 · 집에서 버티기 2주+ · 대피 / 문서 / 점검) × 16개 = 64개
   - 물품마다 상태 4가지: '' 미보유 / 'low' △ 부족·임박 / 'have' ○ 보유 완료 / 'na' ✕ 해당없음
   - 물품을 누르면 이름 · 메모(위치·소비기한) · 상태 수정, 갈래마다 물품 추가, 두 번 눌러 초기화
   - 보기: 4×4 격자 / 목록 · 상태 필터(전체 / 미보유 / 부족 / 보유)
   - 저장: Store.state.life.disaster (career.state.v1 · Supabase · JSON 백업에 함께 저장)
           + 이 기기 개별 백업 키 localStorage('roadmap_disaster_64_v1')
   - 보기 방식·필터만 이 기기의 localStorage('career.disaster.view' · 'career.disaster.filter')에 저장
   - ★ 공개 저장소에 올라가는 기본 목록에는 이름·주소·단지명 같은 개인 정보가 없습니다.
     화면에서 고친 이름·메모·상태는 본인 기기와 계정에만 저장됩니다.
   ========================================================================== */
(function (global) {
  'use strict';

  var LS_KEY = 'roadmap_disaster_64_v1';
  var VIEW_KEY = 'career.disaster.view';
  var FILTER_KEY = 'career.disaster.filter';

  var CATS = [
    { key: 'bag', cls: 'c0', label: '생존가방 72시간', short: '생존가방', desc: '당장 메고 대피소로 뛸 필수 생존템' },
    { key: 'baby', cls: 'c1', label: '아기 & 임산부 전용', short: '아기·임산부', desc: '영유아·임산부 가정 맞춤 세트' },
    { key: 'home', cls: 'c2', label: '집에서 버티기 2주+', short: '장기 비축', desc: '단수·정전·장기 고립 대비 비축 물자' },
    { key: 'info', cls: 'c3', label: '대피 / 문서 / 점검', short: '대피·점검', desc: '동선 파악, 중요 서류, 연 2회 소비기한 교체' }
  ];
  var CATMAP = {};
  CATS.forEach(function (c) { CATMAP[c.key] = c; });

  var STATUSES = [
    { v: '', label: '미보유' },
    { v: 'low', label: '△ 부족·임박' },
    { v: 'have', label: '○ 보유 완료' },
    { v: 'na', label: '✕ 해당없음' }
  ];
  var ST_LABEL = { '': '미보유', low: '△ 부족·임박', have: '○ 보유 완료', na: '✕ 해당없음' };
  var ST_MARK = { '': '', low: '△', have: '○', na: '✕' };
  var FILTERS = [
    { v: 'all', label: '전체' },
    { v: 'none', label: '미보유' },
    { v: 'low', label: '부족' },
    { v: 'have', label: '보유' }
  ];

  var view = readPref(VIEW_KEY, ['grid', 'list'], 'grid');
  var filter = readPref(FILTER_KEY, ['all', 'none', 'low', 'have'], 'all');
  var draft = null;              /* 지금 모달에서 고치는 물품 { isNew, id, cat, name, note, status, ico } */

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

  function seedDisaster() {
    var sd = ((global.CAREER_SEED || {}).life || {}).disaster || {};
    return global.Store.normalizeDisaster(JSON.parse(JSON.stringify(sd)));
  }

  /* 지금 계정 상태의 재난대비 목록 — 없거나 모양이 어긋나면 정규화해서 채워 둡니다 */
  function ds() {
    var st = global.Store && global.Store.state;
    if (!st) return seedDisaster();
    st.life = st.life || {};
    var d = st.life.disaster;
    if (!d || typeof d !== 'object' || !Array.isArray(d.items) || !d.items.length) {
      d = global.Store.normalizeDisaster(d);
      st.life.disaster = d;
    }
    return d;
  }

  function persist(d) {
    d.updatedAt = Date.now();
    if (global.Store) global.Store.save();
    try {
      global.localStorage.setItem((global.Store && global.Store.DISASTER_LS_KEY) || LS_KEY, JSON.stringify(d));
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
    var s = { have: 0, low: 0, none: 0, na: 0, total: 0, active: 0, pct: 0 };
    items.forEach(function (it) {
      if (it.status === 'have') s.have++;
      else if (it.status === 'low') s.low++;
      else if (it.status === 'na') s.na++;
      else s.none++;
      s.total++;
    });
    s.active = s.total - s.na;
    s.pct = s.active ? Math.round(s.have / s.active * 100) : 0;
    return s;
  }

  function matchFilter(it) {
    if (filter === 'all') return true;
    var st = it.status || '';
    if (filter === 'none') return st === '';
    if (filter === 'low') return st === 'low';
    if (filter === 'have') return st === 'have';
    return true;
  }

  function icoOf(it) {
    var t = it.ico || '';
    if (!t) t = chars(it.name)[0] || '•';
    return t;
  }
  function icoHtml(it, extraCls) {
    var t = icoOf(it);
    return '<span class="ds-ico' + (chars(t).length > 1 ? ' two' : '') + (extraCls ? ' ' + extraCls : '') + '" aria-hidden="true">' + esc(t) + '</span>';
  }

  /* ---------- 화면 조각 ---------- */
  function heroHtml(d) {
    var s = stats(d.items);
    return '<div class="md-hero ds-hero">'
      + '<div class="md-hero-k">DISASTER PREP · ' + s.total + ' ITEMS</div>'
      + '<div class="md-hero-t">우리 집 재난대비 물품 ' + s.total + '</div>'
      + '<div class="md-hero-bar"><span class="bar"><i style="width:' + s.pct + '%"></i></span><b class="num">' + s.pct + '%</b>'
      + '<span class="md-hero-cnt">보유 <b class="num">' + s.have + '</b> / ' + s.active + ' · 부족 <b class="num">' + s.low + '</b> · 미보유 <b class="num">' + s.none + '</b></span></div>'
      + '<div class="md-chips">'
      + '<span class="md-chip c-done">○ 보유 완료 <b class="num">' + s.have + '</b></span>'
      + '<span class="md-chip">△ 부족·임박 <b class="num">' + s.low + '</b></span>'
      + '<span class="md-chip">미보유 <b class="num">' + s.none + '</b></span>'
      + '<span class="md-chip">✕ 해당없음 <b class="num">' + s.na + '</b></span>'
      + '</div></div>';
  }

  function toolsHtml() {
    return '<div class="ds-tools">'
      + '<div class="md-seg ds-filter" role="group" aria-label="상태 필터">'
      + FILTERS.map(function (f) {
        var on = filter === f.v;
        return '<button type="button" class="md-segb' + (on ? ' on' : '') + '" data-action="disaster-filter" data-f="' + f.v + '" aria-pressed="' + on + '">' + esc(f.label) + '</button>';
      }).join('')
      + '</div>'
      + '<div class="md-seg" role="group" aria-label="보기 방식">'
      + '<button type="button" class="md-segb' + (view === 'grid' ? ' on' : '') + '" data-action="disaster-view" data-v="grid" aria-pressed="' + (view === 'grid') + '">4×4 격자</button>'
      + '<button type="button" class="md-segb' + (view === 'list' ? ' on' : '') + '" data-action="disaster-view" data-v="list" aria-pressed="' + (view === 'list') + '">목록</button>'
      + '</div></div>';
  }

  function catHeadHtml(cat, cs) {
    return '<div class="ds-cat-head">'
      + '<span class="ds-dot" aria-hidden="true"></span>'
      + '<div class="ds-cat-title"><b>' + esc(cat.label) + '</b><span>' + esc(cat.desc) + '</span></div>'
      + '<span class="ds-cat-pill" title="보유 / 해당없음 제외">○ <em class="num">' + cs.have + '</em>/' + cs.active + '</span>'
      + '</div>'
      + '<div class="ds-cat-badges">'
      + '<span class="dsb s-have">○ 보유 <b class="num">' + cs.have + '</b></span>'
      + '<span class="dsb s-low">△ 부족 <b class="num">' + cs.low + '</b></span>'
      + '<span class="dsb s-none">미보유 <b class="num">' + cs.none + '</b></span>'
      + (cs.na ? '<span class="dsb s-na">✕ 해당없음 <b class="num">' + cs.na + '</b></span>' : '')
      + '</div>';
  }

  function cellHtml(it, cat) {
    var st = it.status || '';
    var aria = cat.short + ' · ' + (it.name || '이름 없음') + ' · ' + ST_LABEL[st] + (it.note ? ' · 메모 ' + it.note : '');
    var mark = ST_MARK[st];
    return '<button type="button" class="ds-cell st-' + (st || 'none') + (it.note ? ' has-note' : '') + (it.custom ? ' is-custom' : '') + '" data-action="disaster-edit" data-id="' + esc(it.id) + '" aria-label="' + esc(aria) + '">'
      + icoHtml(it)
      + '<span class="ds-name">' + esc(it.name || '이름 없음') + '</span>'
      + (mark ? '<span class="ds-mark" aria-hidden="true">' + mark + '</span>' : '')
      + '</button>';
  }

  function rowHtml(it) {
    var st = it.status || '';
    var chips = STATUSES.map(function (s) {
      var on = st === s.v;
      return '<button type="button" class="ds-chip ' + (s.v || 'none') + (on ? ' on' : '') + '" data-action="disaster-status" data-id="' + esc(it.id) + '" data-s="' + s.v + '" aria-pressed="' + on + '"'
        + (on && s.v ? ' title="다시 누르면 미보유로"' : '') + '>' + esc(s.label) + '</button>';
    }).join('');
    return '<div class="ds-row st-' + (st || 'none') + (it.custom ? ' is-custom' : '') + '" data-id="' + esc(it.id) + '">'
      + icoHtml(it)
      + '<div class="ds-row-main">'
      + '<div class="ds-row-top"><b class="ds-row-name">' + esc(it.name || '이름 없음') + '</b>'
      + '<button type="button" class="iconbtn ds-edit" data-action="disaster-edit" data-id="' + esc(it.id) + '" aria-label="' + esc((it.name || '물품') + ' 이름·메모 수정') + '">' + ic('i-edit') + '</button></div>'
      + (it.hint ? '<div class="ds-row-hint">' + esc(it.hint) + '</div>' : '')
      + (it.note ? '<div class="ds-row-note">' + ic('i-pencil') + '<span>' + esc(it.note) + '</span></div>' : '')
      + '<div class="ds-chips" role="group" aria-label="' + esc((it.name || '물품') + ' 상태') + '">' + chips + '</div>'
      + '</div></div>';
  }

  function catHtml(d, cat) {
    var all = d.items.filter(function (it) { return it.cat === cat.key; });
    var cs = stats(all);
    var shown = all.filter(matchFilter);
    var body;
    if (!shown.length) {
      body = '<div class="ds-empty">이 조건에 맞는 물품이 없어요</div>';
    } else if (view === 'grid') {
      body = '<div class="ds-grid" role="group" aria-label="' + esc(cat.label) + ' 물품">' + shown.map(function (it) { return cellHtml(it, cat); }).join('') + '</div>';
    } else {
      body = '<div class="ds-rows">' + shown.map(function (it) { return rowHtml(it); }).join('') + '</div>';
    }
    return '<article class="ds-cat ' + cat.cls + '" data-cat="' + cat.key + '">'
      + catHeadHtml(cat, cs)
      + body
      + '<div class="ds-cat-foot"><button type="button" class="btn sm ds-add" data-action="disaster-add" data-cat="' + cat.key + '">' + ic('i-plus') + '물품 추가</button></div>'
      + '</article>';
  }

  function innerHtml() {
    var d = ds();
    return heroHtml(d)
      + toolsHtml()
      + '<div class="ds-cats">' + CATS.map(function (cat) { return catHtml(d, cat); }).join('') + '</div>'
      + '<div class="md-note ds-tip">' + ic('i-check') + '<span><b>3대 핵심 루틴</b> · 1. 가방은 현관 근처 1곳에 고정 · 2. 소비기한 임박 물자는 평소 식단에 돌려서 소비(롤링스톡) · 3. 매년 3월·9월 소비기한 전체 점검 · <b>1인 물 3L × 3일 + 아기 약·기저귀 우선</b></span></div>'
      + '<div class="md-note">' + ic('i-cloud') + '<span>이 체크리스트는 <b>오프라인에서도</b> 열리고 이 기기에 저장돼요 · 격자 칸을 누르면 이름·메모·상태를 고칠 수 있어요</span></div>';
  }

  function secHeadHtml(total) {
    return '<div class="sec-head"><div>'
      + '<div class="sec-title">' + ic('i-shield') + '재난대비 물품 ' + total + '</div>'
      + '<div class="sec-desc">72시간 생존가방 · 아기·임산부 · 집에서 버티기 2주+ · 대피·문서·점검 — 물품을 눌러 상태와 메모를 고쳐요</div>'
      + '</div><div class="sec-actions">'
      + '<button type="button" class="btn sm ds-emg-jump" data-action="go-guide" data-guide="disaster" title="지식도감 모드의 응급 · 재난 매뉴얼로 이동">🚨 응급 · 재난 매뉴얼 바로 보기</button>'
      + '<button type="button" class="btn sm md-reset ds-reset" data-action="disaster-reset" title="모든 물품을 처음 목록과 미보유 상태로 되돌려요">' + ic('i-refresh') + '초기화</button>'
      + '</div></div>';
  }

  function refresh() {
    var el = document.getElementById('life-disaster');
    if (!el) return;
    var total = stats(ds().items).total;
    el.innerHTML = secHeadHtml(total) + innerHtml();
  }

  function html() {
    var d = ds();
    var total = stats(d.items).total;
    return '<section class="section" id="life-disaster">'
      + secHeadHtml(total)
      + innerHtml()
      + '</section>';
  }

  /* ---------- 물품 수정 · 추가 모달 ---------- */
  function posLabel(it) {
    var list = ds().items.filter(function (x) { return x.cat === it.cat; });
    var i = list.indexOf(it);
    return (i >= 0 ? (i + 1) + '번째 · ' : '') + (it.custom ? '직접 추가' : '기본 목록');
  }

  function modalHTML() {
    var cat = CATMAP[draft.cat] || CATS[0];
    var isNew = !!draft.isNew;
    var st = draft.status || '';
    var ico = draft.ico || '';
    var buttons = STATUSES.map(function (s) {
      var on = st === s.v;
      return '<button type="button" class="ds-state s-' + (s.v || 'none') + (on ? ' on' : '') + '" data-action="disaster-state" data-s="' + s.v + '" aria-pressed="' + on + '">' + esc(s.label) + '</button>';
    }).join('');
    var pos = isNew ? (esc(cat.label) + ' · 새 물품') : (esc(cat.label) + ' · ' + esc(draft.pos || ''));
    return '<form class="modal md-modal ds-modal" id="ds-form" autocomplete="off">'
      + '<div class="modal-head"><h3>' + (isNew ? '재난대비 물품 추가' : '재난대비 물품 수정') + '</h3>'
      + '<button type="button" class="iconbtn" data-action="close-modal" aria-label="닫기">' + ic('i-x') + '</button></div>'
      + '<div class="modal-body">'
      + '<div class="ds-prev ' + cat.cls + '"><span class="ds-ico' + (chars(ico).length > 1 ? ' two' : '') + '" id="ds-previco" aria-hidden="true">' + esc(ico || '＋') + '</span>'
      + '<div class="ds-prevmeta"><span class="ds-pos">' + pos + '</span>'
      + '<span class="ds-mirror">' + esc(cat.desc) + '</span></div></div>'
      + '<div class="field"><label for="ds-name">이름</label>'
      + '<input id="ds-name" name="name" type="text" maxlength="40" placeholder="예: 손전등·헤드랜턴" value="' + esc(draft.name) + '">'
      + '<div class="hint" id="ds-name-err" hidden style="color:var(--red);font-weight:700">이름을 입력해 주세요</div></div>'
      + '<div class="field"><label for="ds-note">메모 · 위치 · 소비기한</label>'
      + '<input id="ds-note" name="note" type="text" maxlength="120" placeholder="예: 2027-06 만료 · 현관 수납장" value="' + esc(draft.note) + '">'
      + '<div class="hint">어디에 두었는지, 언제까지 써야 하는지 적어 두면 점검할 때 편해요</div></div>'
      + '<div class="field"><label>상태</label><div class="ds-states" role="group" aria-label="상태 고르기">' + buttons + '</div></div>'
      + '</div>'
      + '<div class="modal-foot">'
      + (!isNew && draft.custom ? '<button type="button" class="btn danger" data-action="disaster-delete">' + ic('i-trash') + '삭제</button>' : '')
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
    var form = document.getElementById('ds-form');
    if (form) form.addEventListener('submit', onSubmit);
    var nm = document.getElementById('ds-name');
    if (nm) {
      nm.addEventListener('input', function () {
        var err = document.getElementById('ds-name-err');
        if (err && nm.value.trim()) err.hidden = true;
        if (draft && draft.isNew) {
          var pv = document.getElementById('ds-previco');
          if (pv) {
            var t = chars(nm.value.trim())[0] || '＋';
            pv.textContent = t;
            pv.classList.remove('two');
          }
        }
      });
      setTimeout(function () { try { nm.focus(); } catch (e) { } }, 80);
    }
  }

  function edit(id) {
    var d = ds();
    var it = d.items.filter(function (x) { return x.id === id; })[0];
    if (!it) return;
    draft = { isNew: false, id: it.id, cat: it.cat, name: it.name || '', note: it.note || '', status: it.status || '', ico: it.ico || '', custom: !!it.custom, pos: posLabel(it) };
    openModal();
  }

  function add(catKey) {
    var cat = CATMAP[catKey];
    if (!cat) cat = CATS[0];
    draft = { isNew: true, id: '', cat: cat.key, name: '', note: '', status: '', ico: '' };
    openModal();
  }

  function pickState(s) {
    if (!draft) return;
    if (['', 'low', 'have', 'na'].indexOf(s) < 0) s = '';
    draft.status = s;
    var wrap = document.querySelector('#ds-form .ds-states');
    if (wrap) {
      Array.prototype.forEach.call(wrap.querySelectorAll('.ds-state'), function (btn) {
        var on = (btn.getAttribute('data-s') || '') === s;
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
  }

  function onSubmit(e) {
    e.preventDefault();
    if (!draft) return;
    var nm = document.getElementById('ds-name');
    var nt = document.getElementById('ds-note');
    var name = String(nm ? nm.value : '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!name) {
      var err = document.getElementById('ds-name-err');
      if (err) err.hidden = false;
      if (nm) nm.focus();
      return;
    }
    var note = String(nt ? nt.value : '').replace(/\s+/g, ' ').trim().slice(0, 120);
    var d = ds();
    if (draft.isNew) {
      var id = 'x-' + draft.cat + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      d.items.push({
        id: id, cat: draft.cat, ico: chars(name)[0] || '＋', name: name, hint: '',
        status: draft.status || '', note: note, custom: true
      });
      persist(d);
      closeEditor();
      refresh();
      toast('재난대비 물품을 추가했어요');
      return;
    }
    var it = d.items.filter(function (x) { return x.id === draft.id; })[0];
    if (it) {
      it.name = name;
      it.note = note;
      it.status = draft.status || '';
      persist(d);
    }
    closeEditor();
    refresh();
    toast('재난대비 물품을 저장했어요');
  }

  function removeDraft() {
    if (!draft || draft.isNew || !draft.id) return;
    var d = ds();
    var it = d.items.filter(function (x) { return x.id === draft.id; })[0];
    if (!it || !it.custom) return;
    d.items = d.items.filter(function (x) { return x.id !== draft.id; });
    persist(d);
    closeEditor();
    refresh();
    toast('추가한 물품을 삭제했어요');
  }

  /* 목록 보기의 상태 칩 — 누르면 그 상태로, 이미 켜진 칩을 다시 누르면 미보유로 */
  function setStatus(id, s) {
    if (['', 'low', 'have', 'na'].indexOf(s) < 0) s = '';
    var d = ds();
    var it = d.items.filter(function (x) { return x.id === id; })[0];
    if (!it) return;
    var cur = it.status || '';
    if (cur === s && s !== '') s = '';
    it.status = s;
    persist(d);
    refresh();
    var g = stats(d.items);
    toast((it.name || '물품') + ' · ' + ST_LABEL[s] + ' · 보유 ' + g.have + '/' + g.active);
  }

  function setView(v) {
    if (v !== 'grid' && v !== 'list') return;
    view = v;
    writePref(VIEW_KEY, v);
    refresh();
  }

  function setFilter(f) {
    if (['all', 'none', 'low', 'have'].indexOf(f) < 0) return;
    filter = f;
    writePref(FILTER_KEY, f);
    refresh();
  }

  /* 초기화 — 두 번 눌러 확인(4초 뒤 저절로 풀림) */
  function reset(btn) {
    if (!btn) return;
    var now = Date.now();
    if (!btn._dsArmed || now - btn._dsArmed > 4000) {
      btn._dsArmed = now;
      btn.classList.add('armed');
      btn.innerHTML = '한 번 더 누르면 초기화';
      clearTimeout(btn._dsT);
      btn._dsT = setTimeout(function () {
        if (btn && btn.isConnected) {
          btn._dsArmed = 0;
          btn.classList.remove('armed');
          btn.innerHTML = ic('i-refresh') + '초기화';
        }
      }, 4200);
      return;
    }
    var sd = seedDisaster();
    var d = ds();
    d.version = 1; d.items = sd.items; d.updatedAt = Date.now();
    persist(d);
    refresh();
    toast('처음 재난대비 목록으로 되돌렸어요');
  }

  global.CAREER_DISASTER = {
    html: html,
    edit: edit,
    add: add,
    pickState: pickState,
    setStatus: setStatus,
    setView: setView,
    setFilter: setFilter,
    reset: reset,
    removeDraft: removeDraft,
    closeEditor: closeEditor,
    mount: function () { },
    stats: function () { return stats(ds().items); }
  };
})(window);
