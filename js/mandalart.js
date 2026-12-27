/* ============================================================================
   인생계획 — 2027 만다라트 (81칸)
   - 9×9 만다라트: 가운데 블록(8기둥 + 핵심 문장) + 바깥 8블록(각 3×3)
   - 칸을 누르면 문구 수정 + 상태 색칠(미시작 / △ 진행 중 / ○ 완료 / ✕ 보류)
   - 기둥 칸(블록 가운데)은 가운데 블록의 같은 칸과 문구·색이 함께 바뀝니다
   - 저장: Store.state.life.mandalart (career.state.v1 · Supabase · JSON 백업에 함께 저장)
           + 이 기기 개별 백업 키 localStorage('roadmap_mandalart_2027_v1')
   - 보기 방식(전체 9×9 / 블록별 크게)만 이 기기의 localStorage('career.mandala.view')에 저장
   - ★ 공개 저장소에 올라가는 기본 문구에는 실제 이름 대신 나·배우자·아이 같은 일반 표현만
     둡니다. 화면에서 고친 문구·색은 본인 기기와 계정에만 저장됩니다.
   ========================================================================== */
(function (global) {
  'use strict';

  var VIEW_KEY = 'career.mandala.view';
  var STATUS_LABEL = { '': '미시작', doing: '진행 중', done: '완료', hold: '보류' };
  var KEY_OF_BLOCK = { 0: 'k0', 1: 'k1', 2: 'k2', 3: 'k3', 5: 'k4', 6: 'k5', 7: 'k6', 8: 'k7' };
  var BLOCK_ORDER = [0, 1, 2, 3, 5, 6, 7, 8, 4];

  var draft = null;              /* 지금 모달에서 고치는 칸 { b, c, status } */
  var view = readView();

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function ic(id) { return '<svg class="ic" aria-hidden="true"><use href="#' + id + '"/></svg>'; }

  function readView() {
    try {
      var v = global.localStorage.getItem(VIEW_KEY);
      if (v === 'grid' || v === 'blocks') return v;
    } catch (e) { }
    return 'grid';
  }

  function seedMd() {
    var sd = ((global.CAREER_SEED || {}).life || {}).mandalart || {};
    return global.Store.normalizeMandalart(JSON.parse(JSON.stringify(sd)));
  }

  /* 지금 계정 상태의 만다라트 — 없거나 모양이 어긋나면 정규화해서 채워 둡니다 */
  function md() {
    var st = global.Store && global.Store.state;
    if (!st) return seedMd();
    st.life = st.life || {};
    var m = st.life.mandalart;
    if (!m || typeof m !== 'object' || !Array.isArray(m.blocks) || m.blocks.length !== 9 || !Array.isArray(m.status) || m.status.length !== 9) {
      m = global.Store.normalizeMandalart(m);
      st.life.mandalart = m;
    }
    return m;
  }

  function persist(m) {
    if (global.Store) global.Store.save();
    try {
      global.localStorage.setItem((global.Store && global.Store.MANDALA_LS_KEY) || 'roadmap_mandalart_2027_v1', JSON.stringify(m));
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

  /* ---------- 칸 도우미 ---------- */
  function cellKey(b, c) {
    if (b === 4) return c === 4 ? 'core' : KEY_OF_BLOCK[c];
    return KEY_OF_BLOCK[b];
  }
  function isPillar(b, c) { return (b === 4 && c !== 4) || (b !== 4 && c === 4); }
  function isCore(b, c) { return b === 4 && c === 4; }
  function flat(t) { return String(t || '').replace(/\n/g, ' ').replace(/\s+/g, ' ').trim(); }

  function blockLabel(m, b) {
    if (b === 4) return '중심 블록';
    return flat(m.blocks[b][4]) || ('블록 ' + (b + 1));
  }

  function stats(m) {
    var s = { done: 0, doing: 0, hold: 0, none: 0, total: 0 };
    for (var b = 0; b < 9; b++) {
      for (var c = 0; c < 9; c++) {
        var v = m.status[b][c] || '';
        if (v === 'done' || v === 'doing' || v === 'hold') s[v]++;
        else s.none++;
        s.total++;
      }
    }
    return s;
  }

  function txHtml(text) {
    var s = String(text == null ? '' : text).trim();
    if (!s) return '<i class="md-plus" aria-hidden="true">＋</i>';
    return esc(s).replace(/\n/g, '<br>');
  }

  function cellHtml(m, b, c, opt) {
    opt = opt || {};
    var st = m.status[b][c] || '';
    var text = m.blocks[b][c];
    var cls = 'md-cell md-' + cellKey(b, c) + ' st-' + (st || 'none') + (isPillar(b, c) ? ' md-pillar' : '') + (isCore(b, c) ? ' md-core' : '');
    if (opt.preview) {
      return '<span class="' + cls + ' md-prevcell" id="md-prevcell" aria-hidden="true"><span class="md-tx" id="md-prevtx">' + txHtml(text) + '</span></span>';
    }
    var aria = (isCore(b, c) ? '핵심 문장' : blockLabel(m, b)) + ' · ' + (flat(text) || '빈칸') + ' · ' + STATUS_LABEL[st];
    return '<button type="button" class="' + cls + '" data-action="mandala-edit" data-b="' + b + '" data-c="' + c + '" aria-label="' + esc(aria) + '">'
      + '<span class="md-tx">' + txHtml(text) + '</span></button>';
  }

  /* ---------- 화면 조각 ---------- */
  function heroHtml(m) {
    var s = stats(m);
    var pct = Math.round(s.done / s.total * 100);
    var title = flat(m.title) || '2027 만다라트';
    return '<div class="md-hero">'
      + '<div class="md-hero-k">2027 MANDALART · 81칸 목표표</div>'
      + '<div class="md-hero-t">' + esc(title) + '</div>'
      + '<div class="md-hero-bar"><span class="bar"><i style="width:' + pct + '%"></i></span><b class="num">' + pct + '%</b>'
      + '<span class="md-hero-cnt">완료 <b class="num">' + s.done + '</b> / ' + s.total + '</span></div>'
      + '<div class="md-chips">'
      + '<span class="md-chip c-done">○ 완료 <b class="num">' + s.done + '</b></span>'
      + '<span class="md-chip c-doing">△ 진행 중 <b class="num">' + s.doing + '</b></span>'
      + '<span class="md-chip c-hold">✕ 보류 <b class="num">' + s.hold + '</b></span>'
      + '<span class="md-chip c-none">미시작 <b class="num">' + s.none + '</b></span>'
      + '</div></div>';
  }

  function toolsHtml() {
    return '<div class="md-tools">'
      + '<div class="md-legend" aria-label="색칠 안내">'
      + '<span class="md-lg"><i class="lg-done">○</i>달성 완료</span>'
      + '<span class="md-lg"><i class="lg-doing">△</i>진행 중</span>'
      + '<span class="md-lg"><i class="lg-hold">✕</i>보류</span>'
      + '</div>'
      + '<div class="md-seg" role="group" aria-label="보기 방식">'
      + '<button type="button" class="md-segb' + (view === 'grid' ? ' on' : '') + '" data-action="mandala-view" data-v="grid" aria-pressed="' + (view === 'grid') + '">전체 9×9</button>'
      + '<button type="button" class="md-segb' + (view === 'blocks' ? ' on' : '') + '" data-action="mandala-view" data-v="blocks" aria-pressed="' + (view === 'blocks') + '">블록별 크게</button>'
      + '</div></div>';
  }

  function gridHtml(m) {
    var blocks = '';
    for (var b = 0; b < 9; b++) {
      var cells = '';
      for (var c = 0; c < 9; c++) cells += cellHtml(m, b, c);
      blocks += '<div class="md-b ' + (b === 4 ? 'md-center' : 'md-' + KEY_OF_BLOCK[b]) + '" data-b="' + b + '">' + cells + '</div>';
    }
    return '<div class="md-board"><div class="md-grid" role="group" aria-label="2027 만다라트 9×9, 81칸">' + blocks + '</div></div>';
  }

  function blockCard(m, b) {
    var cells = '', done = 0, total = 0;
    for (var c = 0; c < 9; c++) {
      cells += cellHtml(m, b, c);
      total++;
      if ((m.status[b][c] || '') === 'done') done++;
    }
    var label = b === 4 ? '중심 블록 · 8가지 기둥 + 핵심 문장' : blockLabel(m, b);
    return '<article class="md-block">'
      + '<div class="md-block-head">'
      + '<span class="md-dot ' + (b === 4 ? 'md-core' : 'md-' + KEY_OF_BLOCK[b]) + '" aria-hidden="true"></span>'
      + '<b class="md-btitle">' + esc(label) + '</b>'
      + '<span class="md-bcount' + (done === total ? ' full' : '') + '">완료 <em class="num">' + done + '</em>/' + total + '</span>'
      + '</div>'
      + '<div class="md-bgrid">' + cells + '</div></article>';
  }

  function blocksHtml(m) {
    return '<div class="md-blocks">' + BLOCK_ORDER.map(function (b) { return blockCard(m, b); }).join('') + '</div>';
  }

  function html() {
    var m = md();
    return '<section class="section" id="life-mandala">'
      + '<div class="sec-head"><div>'
      + '<div class="sec-title">' + ic('i-grid') + '2027 만다라트</div>'
      + '<div class="sec-desc">81칸 목표표 · 칸을 눌러 문구를 고치거나 ○ △ ✕ 로 색칠해요</div>'
      + '</div><div class="sec-actions">'
      + '<button type="button" class="btn sm md-reset" data-action="mandala-reset" title="모든 칸을 처음 만다라트 문구와 색으로 되돌려요">' + ic('i-refresh') + '초기화</button>'
      + '</div></div>'
      + heroHtml(m)
      + toolsHtml()
      + (view === 'blocks' ? blocksHtml(m) : gridHtml(m))
      + '<div class="md-note">' + ic('i-edit') + '<span>칸을 누르면 <b>문구 수정</b>과 <b>상태 색칠</b> · 기둥 칸(블록 가운데)은 가운데 블록과 함께 바뀌어요</span></div>'
      + '</section>';
  }

  /* 장기 목표(진로계획) 탭 맨 위에 붙는 입구 카드 */
  function entryHtml() {
    var m = md();
    var s = stats(m);
    var pct = Math.round(s.done / s.total * 100);
    return '<section class="section" id="goals-mandala">'
      + '<div class="md-entry">'
      + '<div class="md-entry-ico">' + ic('i-grid') + '</div>'
      + '<div class="md-entry-txt"><b>2027 만다라트 · 81칸</b>'
      + '<span>완료 <em class="num">' + s.done + '</em> / ' + s.total + ' · 진행 중 <em class="num">' + s.doing + '</em> · 보류 <em class="num">' + s.hold + '</em></span></div>'
      + '<div class="md-entry-bar"><span class="bar"><i style="width:' + pct + '%"></i></span><b class="num">' + pct + '%</b></div>'
      + '<button type="button" class="btn sm primary" data-action="go-mandala">만다라트 열기' + ic('i-external') + '</button>'
      + '</div></section>';
  }

  /* ---------- 칸 수정 모달 ---------- */
  function modalHTML() {
    var m = md();
    var b = draft.b, c = draft.c;
    var key = cellKey(b, c);
    var pillar = isPillar(b, c), core = isCore(b, c);
    var st = draft.status || '';
    var pos = core ? '핵심 문장 · 가운데 칸'
      : pillar ? ('기둥 · ' + (b === 4 ? blockLabel(m, c) : blockLabel(m, b)))
        : (blockLabel(m, b) + ' · ' + (Math.floor(c / 3) + 1) + '행 ' + (c % 3 + 1) + '열');
    var buttons = [['', '미시작', 's-none'], ['doing', '△ 진행 중', 's-doing'], ['done', '○ 완료', 's-done'], ['hold', '✕ 보류', 's-hold']].map(function (x) {
      var on = st === x[0];
      return '<button type="button" class="md-state ' + x[2] + (on ? ' on' : '') + '" data-action="mandala-state" data-s="' + x[0] + '" aria-pressed="' + on + '">' + x[1] + '</button>';
    }).join('');
    return '<form class="modal md-modal" id="md-form" autocomplete="off">'
      + '<div class="modal-head"><h3>만다라트 칸 수정</h3>'
      + '<button type="button" class="iconbtn" data-action="close-modal" aria-label="닫기">' + ic('i-x') + '</button></div>'
      + '<div class="modal-body">'
      + '<div class="md-prevrow md-' + key + '">'
      + cellHtml(m, b, c, { preview: true })
      + '<div class="md-prevmeta"><span class="md-pos">' + esc(pos) + '</span>'
      + (pillar ? '<span class="md-mirror">기둥 칸 — 9×9 가운데 블록의 같은 칸과 문구·색이 함께 바뀌어요</span>' : '')
      + (core ? '<span class="md-mirror">가운데 파란 칸 — 2027 한 해의 핵심 문장이에요</span>' : '')
      + '</div></div>'
      + '<div class="field"><label for="md-text">문구</label>'
      + '<textarea id="md-text" name="text" rows="3" maxlength="80" placeholder="예: 전산회계 1급&#10;(1/30)">' + esc(m.blocks[b][c]) + '</textarea>'
      + '<div class="hint">줄바꿈으로 2~3줄까지 · 다 지우고 저장하면 빈칸이 돼요</div></div>'
      + '<div class="field"><label>상태 색칠</label>'
      + '<div class="md-states" role="group" aria-label="상태 고르기">' + buttons + '</div></div>'
      + '</div>'
      + '<div class="modal-foot"><button type="button" class="btn" data-action="close-modal">취소</button>'
      + '<button type="submit" class="btn primary">' + ic('i-check') + '저장</button></div>'
      + '</form>';
  }

  function closeEditor() {
    var root = document.getElementById('modal-root');
    if (root) { root.classList.remove('on'); root.innerHTML = ''; }
    document.body.style.overflow = '';
    draft = null;
  }

  function edit(b, c) {
    b = Number(b); c = Number(c);
    if (!(b >= 0 && b < 9 && c >= 0 && c < 9)) return;
    var m = md();
    draft = { b: b, c: c, status: m.status[b][c] || '' };
    var root = document.getElementById('modal-root');
    if (!root) return;
    root.innerHTML = '<div class="scrim" data-action="close-modal"></div>' + modalHTML();
    root.classList.add('on');
    document.body.style.overflow = 'hidden';
    var form = document.getElementById('md-form');
    var ta = document.getElementById('md-text');
    if (form) form.addEventListener('submit', onSubmit);
    if (ta) ta.addEventListener('input', onInput);
  }

  function onInput(e) {
    var tx = document.getElementById('md-prevtx');
    if (tx) tx.innerHTML = txHtml(e.target.value);
  }

  function pickState(s) {
    if (!draft) return;
    if (['', 'doing', 'done', 'hold'].indexOf(s) < 0) s = '';
    draft.status = s;
    var wrap = document.querySelector('#md-form .md-states');
    if (wrap) {
      Array.prototype.forEach.call(wrap.querySelectorAll('.md-state'), function (btn) {
        var on = (btn.getAttribute('data-s') || '') === s;
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    var pv = document.getElementById('md-prevcell');
    if (pv) pv.className = pv.className.replace(/ st-[a-z]+/g, '') + ' st-' + (s || 'none');
  }

  function onSubmit(e) {
    e.preventDefault();
    if (!draft) return;
    var ta = document.getElementById('md-text');
    var text = ta ? ta.value : '';
    saveCell(draft.b, draft.c, text, draft.status);
    closeEditor();
    toast('만다라트 칸을 저장했어요');
  }

  function saveCell(b, c, text, status) {
    var m = md();
    var t = String(text == null ? '' : text).replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 80);
    if (status !== 'doing' && status !== 'done' && status !== 'hold') status = '';
    if (isCore(b, c)) {
      m.title = t; m.blocks[4][4] = t; m.status[4][4] = status;
    } else if (b === 4) {
      m.blocks[4][c] = t; m.blocks[c][4] = t; m.status[4][c] = status; m.status[c][4] = status;
    } else if (c === 4) {
      m.blocks[b][4] = t; m.blocks[4][b] = t; m.status[b][4] = status; m.status[4][b] = status;
    } else {
      m.blocks[b][c] = t; m.status[b][c] = status;
    }
    m.updatedAt = Date.now();
    persist(m);
    refresh();
  }

  function refresh() {
    var el = document.getElementById('life-mandala');
    if (el) { el.outerHTML = html(); fitGrid(); return; }
    var eg = document.getElementById('goals-mandala');
    if (eg) eg.outerHTML = entryHtml();
  }

  /* 전체 9×9 — 좁은 폰에서 글자가 잘리지 않게 칸마다 글자 크기를 살짝 줄여 맞춥니다 */
  function fitGrid() {
    if (view !== 'grid') return;
    var cells = document.querySelectorAll('#life-mandala .md-grid .md-cell');
    if (!cells.length) return;
    Array.prototype.forEach.call(cells, function (cell) {
      cell.style.fontSize = '';
      var tx = cell.querySelector('.md-tx');
      if (!tx || !cell.clientHeight) return;
      var cs = global.getComputedStyle(cell);
      var avail = cell.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0);
      var size = parseFloat(cs.fontSize) || 8;
      var guard = 0;
      while (guard < 24) {
        var clamped = tx.scrollHeight > tx.clientHeight + 0.5 || tx.scrollWidth > tx.clientWidth + 0.5;
        var tooTall = tx.clientHeight > avail + 0.5;
        if ((!clamped && !tooTall) || size <= 6.1) break;
        size = Math.round((size - 0.3) * 10) / 10;
        cell.style.fontSize = size + 'px';
        guard++;
      }
    });
  }

  var fitTimer = null;
  global.addEventListener('resize', function () {
    clearTimeout(fitTimer);
    fitTimer = setTimeout(fitGrid, 160);
  });

  function setView(v) {
    if (v !== 'grid' && v !== 'blocks') return;
    view = v;
    try { global.localStorage.setItem(VIEW_KEY, v); } catch (e) { }
    refresh();
  }

  /* 초기화 — 두 번 눌러 확인(4초 뒤 저절로 풀림) */
  function reset(btn) {
    if (!btn) return;
    var now = Date.now();
    if (!btn._mdArmed || now - btn._mdArmed > 4000) {
      btn._mdArmed = now;
      btn.classList.add('armed');
      btn.innerHTML = '한 번 더 누르면 초기화';
      clearTimeout(btn._mdT);
      btn._mdT = setTimeout(function () {
        if (btn && btn.isConnected) {
          btn._mdArmed = 0;
          btn.classList.remove('armed');
          btn.innerHTML = ic('i-refresh') + '초기화';
        }
      }, 4200);
      return;
    }
    var sd = seedMd();
    var m = md();
    m.version = 1; m.title = sd.title; m.blocks = sd.blocks; m.status = sd.status; m.updatedAt = Date.now();
    persist(m);
    refresh();
    toast('처음 만다라트로 되돌렸어요');
  }

  global.CAREER_MANDALART = {
    html: html,
    entryHtml: entryHtml,
    edit: edit,
    pickState: pickState,
    setView: setView,
    reset: reset,
    mount: function () { try { fitGrid(); } catch (e) { } },
    closeEditor: closeEditor,
    stats: function () { return stats(md()); }
  };
})(window);
