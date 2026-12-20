/* ============================================================================
   필기 (NCS/전공) — 코라드 심화교재 PDF 뷰어 · 공부 메모 · AI 질문
   - PDF.js(CDN) 로 코라드 심화교재 5권을 앱 안에서 넘겨 봅니다(모바일 사파리/삼성인터넷 포함)
   - 현재 페이지 본문을 자동 추출해 질문 맥락으로 씁니다
   - 메모·Q&A는 Store.state.common.warmupStudy 에 저장 → Supabase 동기화·JSON 백업에 포함
   - PDF 위에 형광펜·펜 필기를 그려 warmupStudy.draws[교재][페이지] 에 0~1 비율 좌표로 저장합니다
     (화면 크기가 달라도 같은 위치에 다시 그려집니다 · 보기 모드에서는 터치·스크롤을 막지 않음)
   - PDF 위에 직접 글자를 넣는 '텍스트' 도구 → warmupStudy.texts[교재][페이지] 에 {id,x,y,w,text,color,f,updatedAt} 로 저장
   - '지우개' 도구는 문지른 자리에 닿는 형광펜·펜 획과 글자만 골라 지웁니다(되돌리기 가능)
   - Gemini API 키는 이 기기 localStorage 에만 저장합니다(코드/서버로 보내지 않음)
   ========================================================================== */
(function (global) {
  'use strict';

  var PDFJS_VER = '3.11.174';
  var CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/' + PDFJS_VER + '/';
  var KEY_LS = 'career.gemini.key';

  var BOOKS = [
    {
      id: 'vol1', title: '코라드 심화교재 1권 · 재무회계', short: '1권 · 재무회계', tag: '전공',
      file: 'docs/korad-vol1-financial-accounting.pdf', pages: 33,
      desc: '회계 기초·순환부터 자산·부채·자본·리스·법인세·현금흐름·재무비율, 종업원급여·헤지·연결·지분법까지 18장'
    },
    {
      id: 'vol2', title: '코라드 심화교재 2권 · 원가관리회계·세무', short: '2권 · 원가관리·세무', tag: '전공',
      file: 'docs/korad-vol2-cost-tax.pdf', pages: 31,
      desc: '제조원가의 흐름·표준원가·CVP·관련원가·자본예산, 2026년 기준 부가가치세·법인세·소득세·원천징수까지 15장'
    },
    {
      id: 'vol3', title: '코라드 심화교재 3권 · 재무관리·투자', short: '3권 · 재무관리·투자', tag: '전공',
      file: 'docs/korad-vol3-finance-investment.pdf', pages: 35,
      desc: '화폐의 시간가치·CAPM·채권·주식·WACC·자본구조·파생·펀드·기금운용·위험관리·운전자본까지 16장'
    },
    {
      id: 'vol4', title: '코라드 심화교재 4권 · NCS 완성편', short: '4권 · NCS 완성편', tag: 'NCS',
      file: 'docs/korad-vol4-ncs-complete.pdf', pages: 106,
      desc: '의사소통·수리·문제해결·디지털 48문항 70분 실전 완성 — 이론·예제·함정·확인문제 78문항·하프 24·풀 모의 3회 144문항'
    },
    {
      id: 'vol5', title: '코라드 심화교재 5권 · 기출함정 만점체크북', short: '5권 · 기출함정 체크북', tag: '점검',
      file: 'docs/korad-vol5-exam-traps-checkbook.pdf', pages: 75,
      desc: '자격증 5종 49단원 범위 대조 · 함정 42선 · OX 함정선지 288제 · 기출형 30문항 · 회독표 · 시험장 카드 · 금융법규·직무윤리'
    },
    {
      id: 'plan', title: '코라드 재무금융 만점 세분화 계획 (2026-12-20)', short: '계획 · 만점 세분화', tag: '계획',
      file: 'docs/korad-perfect-score-plan.pdf', pages: 7,
      desc: '전형별 만점 지도 · 직무지식 45단원·NCS 14유형 세분화 · 만점 수준 L1~L5 기준 · 자격증 우선순위 · 지역균형인재 정리'
    },
    {
      id: 'breakdown', title: '코라드 재무금융 필기 과목별 세분화 v2', short: '계획 · 과목별 세분화 v2', tag: '계획',
      file: 'docs/korad-study-breakdown-v2.pdf', pages: 4,
      desc: '자격증 5종 시간축(2027) · 필기 구성 · 목표 수준 L3~L5 · 단원별 겹침과 목표 수준 (2026 공고 기준)'
    }
  ];
  function tagClass(tag) { return tag === 'NCS' ? 'blue' : ((tag === '보충' || tag === '점검') ? 'orange' : (tag === '계획' ? 'green' : 'violet')); }
  var MODELS = [
    { v: 'gemini-2.5-flash', l: 'gemini-2.5-flash · 빠른 답변' },
    { v: 'gemini-2.5-pro', l: 'gemini-2.5-pro · 정밀 답변' }
  ];

  function $(s, r) { return (r || document).querySelector(s); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function ic(id) { return '<svg class="ic" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function uid(p) { return (p || 'wu') + Math.random().toString(36).slice(2, 9); }
  function num(v) { var n = parseInt(v, 10); return isFinite(n) ? n : 0; }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(t) { var d = new Date(t || Date.now()); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function dayLabel(t) {
    var d = new Date(t || Date.now());
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hhmm(t);
  }
  function clamp(n, a, b) { return Math.min(b, Math.max(a, n)); }

  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(t._wuTm);
    t._wuTm = setTimeout(function () { t.classList.remove('on'); }, 2600);
  }

  function bookOf(id) {
    for (var i = 0; i < BOOKS.length; i++) if (BOOKS[i].id === id) return BOOKS[i];
    return BOOKS[0];
  }

  /* ---------- 저장 구조 (Store.state.common.warmupStudy) ---------- */
  function blank() {
    return { book: BOOKS[0].id, pages: {}, notes: [], qa: [], draws: {}, texts: {}, model: 'gemini-2.5-flash', includePage: true };
  }
  function home() {
    var st = global.Store && global.Store.state;
    if (!st) return null;
    if (!st.common) st.common = {};
    var h = st.common.warmupStudy;
    if (!h || typeof h !== 'object') { h = blank(); st.common.warmupStudy = h; }
    if (!h.pages || typeof h.pages !== 'object') h.pages = {};
    if (!Array.isArray(h.notes)) h.notes = [];
    if (!Array.isArray(h.qa)) h.qa = [];
    if (!h.draws || typeof h.draws !== 'object') h.draws = {};
    if (!h.texts || typeof h.texts !== 'object') h.texts = {};
    if (!h.book || h.book === '') h.book = BOOKS[0].id;
    if (!h.model) h.model = 'gemini-2.5-flash';
    if (h.includePage === undefined) h.includePage = true;
    return h;
  }
  var saveTimer = null;
  function saveSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      if (global.Store) global.Store.save();
    }, 550);
  }
  function saveNow() {
    clearTimeout(saveTimer);
    if (global.Store) global.Store.save();
  }

  /* ---------- 보기 상태 (이번 세션) ---------- */
  var view = {
    init: false, book: BOOKS[0].id, page: 1, fit: true, scale: 1, eff: 1, fitScale: 1,
    docs: {}, docP: {}, texts: {}, token: 0, busy: false, renderTask: null, renderP: null
  };

  function syncFromHome() {
    var h = home(); if (!h) return;
    if (!view.init) {
      view.init = true;
      view.book = bookOf(h.book).id;
      view.page = clamp(num(h.pages[view.book]) || 1, 1, bookOf(view.book).pages);
    }
  }
  function remember() {
    var h = home(); if (!h) return;
    h.book = view.book;
    h.pages[view.book] = view.page;
  }
  /* 다른 탭(자료실)에서 특정 교재를 눌러 바로 필기 탭으로 넘어올 때 */
  function openBook(id) {
    view.init = true;
    view.book = bookOf(id).id;
    var h = home();
    view.page = clamp(num(h && h.pages[view.book]) || 1, 1, bookOf(view.book).pages);
    remember(); saveSoon();
  }

  /* ---------- 노트 ---------- */
  function noteFor(book, page) {
    var h = home(); if (!h) return null;
    for (var i = 0; i < h.notes.length; i++) {
      if (h.notes[i].book === book && num(h.notes[i].page) === page) return h.notes[i];
    }
    return null;
  }
  function noteSet(text) {
    var h = home(); if (!h) return;
    var e = noteFor(view.book, view.page);
    var t = String(text || '');
    if (!t.trim()) {
      if (e) h.notes = h.notes.filter(function (x) { return x !== e; });
      return;
    }
    if (!e) { e = { id: uid('nt'), book: view.book, page: view.page, text: '', at: 0 }; h.notes.push(e); }
    if (e.text !== t) { e.text = t; e.at = Date.now(); }
  }
  function notesOnPage() {
    var h = home(); if (!h) return 0;
    return h.notes.filter(function (n) { return n.book === view.book && num(n.page) === view.page; }).length;
  }

  /* ---------- PDF 위 필기 (형광펜 · 펜 · 텍스트 · 지우개) ----------
     좌표는 캔버스 너비·높이 기준 0~1 비율로 저장해 PC·폰 화면 크기가 달라도 같은 자리에 보입니다 */
  var INK = {
    hl: { w: 0.017, alpha: 0.38, colors: ['#FFE066', '#FFB3C7', '#9BE7C4'] },
    pen: { w: 0.0042, alpha: 1, colors: ['#E23D3D', '#2F6BC8'] }
  };
  /* 텍스트 도구 — 글자 크기는 캔버스 너비 대비 비율(f)로 저장해 화면 크기가 달라도 같은 비율로 보입니다 */
  var TEXT = {
    colors: ['#16202E', '#E23D3D', '#2F6BC8', '#2E7D4F'],
    sizes: [{ f: 0.014, label: '작게' }, { f: 0.019, label: '보통' }, { f: 0.026, label: '크게' }],
    f: 0.019, w: 0.55
  };
  var ink = {
    tool: 'view',
    color: { hl: '#FFE066', pen: '#E23D3D' },
    textColor: TEXT.colors[0], textF: TEXT.f,
    drawing: false, stroke: null, pid: null, erasing: false
  };
  var INK_MAX_STROKES = 400;   /* 한 페이지 */
  var INK_MAX_POINTS = 900;    /* 한 선 */

  /* 이번 세션 되돌리기 내역 (페이지별 · 서버에 저장하지 않음) */
  var hist = {};
  function histKey() { return view.book + ':' + view.page; }
  function histPush(e) {
    var k = histKey(), a = hist[k] || (hist[k] = []);
    e.at = Date.now();
    a.push(e);
    if (a.length > 80) a.shift();
  }
  function histPop() {
    var a = hist[histKey()];
    return (a && a.length) ? a.pop() : null;
  }
  var txt = { editing: null };   /* 지금 열려 있는 글자 입력창 */

  function inkPageEntry(create) {
    var h = home(); if (!h) return null;
    if (!h.draws || typeof h.draws !== 'object') { if (!create) return null; h.draws = {}; }
    var b = h.draws[view.book];
    if (!b || typeof b !== 'object') { if (!create) return null; b = {}; h.draws[view.book] = b; }
    var key = String(view.page);
    var p = b[key];
    if (!p || typeof p !== 'object' || !Array.isArray(p.strokes)) {
      if (!create) return null;
      p = { strokes: [], at: 0 };
      b[key] = p;
    }
    return p;
  }
  function inkStrokes() {
    var p = inkPageEntry(false);
    return (p && Array.isArray(p.strokes)) ? p.strokes : [];
  }
  function inkCommit() {
    var h = home(); if (!h) return;
    var p = inkPageEntry(false);
    if (p) p.at = Date.now();
    inkTidy();
    saveNow();
  }

  /* 빈 페이지 키는 지워서 저장 파일이 불어나지 않게 합니다 */
  function inkTidy() {
    var h = home(); if (!h) return;
    if (h.draws && h.draws[view.book]) {
      var k = String(view.page), b = h.draws[view.book];
      if (b[k] && (!Array.isArray(b[k].strokes) || !b[k].strokes.length)) delete b[k];
      if (!Object.keys(b).length) delete h.draws[view.book];
    }
    if (h.texts && h.texts[view.book]) {
      var k2 = String(view.page), b2 = h.texts[view.book];
      if (Array.isArray(b2[k2]) && !b2[k2].length) delete b2[k2];
      if (!Object.keys(b2).length) delete h.texts[view.book];
    }
  }

  /* ---------- PDF 위 글자(텍스트) ----------
     warmupStudy.texts[교재][페이지] = [{ id, x, y, w, text, color, f, updatedAt }] · x·y·w·f 모두 0~1 비율 */
  function txtArr(create) {
    var h = home(); if (!h) return null;
    if (!h.texts || typeof h.texts !== 'object') { if (!create) return null; h.texts = {}; }
    var b = h.texts[view.book];
    if (!b || typeof b !== 'object') { if (!create) return null; b = {}; h.texts[view.book] = b; }
    var k = String(view.page), a = b[k];
    if (!Array.isArray(a)) { if (!create) return null; a = []; b[k] = a; }
    return a;
  }
  function txtItems() { return txtArr(false) || []; }
  function txtCount() { return txtItems().length; }
  function txtSaveState() { inkTidy(); saveNow(); }
  function txtFontPx(f, W) { return Math.max(9, Math.round((f || TEXT.f) * (W || 600))); }
  function txtLayerOf(root) { return root ? root.querySelector('#wu-txtlayer') : null; }

  function txtItemsHtml(W) {
    var ed = txt.editing, out = '';
    txtItems().forEach(function (it) {
      if (ed && !ed.isNew && ed.id === it.id) return;   /* 편집 중인 글자는 입력창에 가립니다 */
      out += '<div class="wu-txt" data-id="' + esc(it.id) + '" style="left:' + (clamp(num0(it.x), 0, 1) * 100).toFixed(3)
        + '%;top:' + (clamp(num0(it.y), 0, 1) * 100).toFixed(3)
        + '%;width:' + ((it.w || TEXT.w) * 100).toFixed(2)
        + '%;font-size:' + txtFontPx(it.f, W) + 'px;color:' + esc(it.color || TEXT.colors[0]) + '">'
        + esc(it.text) + '</div>';
    });
    return out;
  }
  function num0(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }

  /* 글자 레이어를 PDF 캔버스와 같은 자리에 겹치고 다시 그립니다 */
  function txtRedraw(root) {
    if (!root) return;
    var layer = txtLayerOf(root);
    var pdf = root.querySelector('#wu-canvas');
    var stage = root.querySelector('#wu-stage');
    if (!layer || !pdf || !stage) return;
    var w = parseFloat(pdf.style.width) || pdf.clientWidth || 0;
    var hgt = parseFloat(pdf.style.height) || pdf.clientHeight || 0;
    if (!w || !hgt) return;
    var pr = pdf.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    layer.style.left = Math.round(pr.left - sr.left - (stage.clientLeft || 0) + stage.scrollLeft) + 'px';
    layer.style.top = Math.round(pr.top - sr.top - (stage.clientTop || 0) + stage.scrollTop) + 'px';
    layer.style.width = Math.round(w) + 'px';
    layer.style.height = Math.round(hgt) + 'px';
    var box = layer.querySelector('#wu-txtitems');
    if (box) box.innerHTML = txtItemsHtml(w);
    var edEl = layer.querySelector('#wu-txtedit');
    if (edEl && txt.editing) {
      edEl.style.fontSize = txtFontPx(txt.editing.f, w) + 'px';
      edEl.style.width = ((txt.editing.w || TEXT.w) * 100).toFixed(2) + '%';
    }
  }

  function autosizeTa(ta) {
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = Math.min(240, Math.max(30, ta.scrollHeight)) + 'px';
  }

  function editorHtml(ed, W) {
    var st = 'left:' + (clamp(ed.x, 0, 1) * 100).toFixed(3) + '%;top:' + (clamp(ed.y, 0, 1) * 100).toFixed(3) + '%;'
      + 'width:' + ((ed.w || TEXT.w) * 100).toFixed(2) + '%;font-size:' + txtFontPx(ed.f, W) + 'px;color:' + esc(ed.color || TEXT.colors[0]) + ';';
    return '<div class="wu-txtedit" id="wu-txtedit" style="' + st + '">'
      + '<textarea id="wu-txt-in" rows="1" spellcheck="false" placeholder="적을 내용을 입력하세요"></textarea>'
      + '<div class="wu-txtedit-acts"><span class="wu-txtedit-hint">⌘/Ctrl+Enter</span>'
      + '<button class="btn sm ghost" data-wu="txt-del">삭제</button>'
      + '<button class="btn sm" data-wu="txt-cancel">취소</button>'
      + '<button class="btn sm primary" data-wu="txt-save">저장</button></div></div>';
  }

  /* 지금 입력창에 친 내용을 저장합니다. 바뀐 게 있으면 true */
  function txtApplyEditor(root) {
    var ed = txt.editing; if (!ed) return false;
    var layer = txtLayerOf(root);
    var ta = layer && layer.querySelector('#wu-txt-in');
    var val = ta ? String(ta.value || '') : String(ed.text || '');
    var arr = txtArr(true); if (!arr) return false;
    var idx = -1, cur = null;
    for (var i = 0; i < arr.length; i++) if (arr[i].id === ed.id) { idx = i; cur = arr[i]; break; }
    var t = val.replace(/\r/g, '');
    var changed = false;
    if (!t.trim()) {
      if (cur) {
        arr.splice(idx, 1);
        histPush({ type: 'text-del', item: cur, index: idx });
        changed = true;
      }
    } else if (cur) {
      if (cur.text !== t || cur.color !== ed.color || num0(cur.f) !== num0(ed.f)) {
        histPush({ type: 'text-edit', id: cur.id, before: { text: cur.text, color: cur.color, f: cur.f } });
        cur.text = t; cur.color = ed.color; cur.f = ed.f; cur.updatedAt = Date.now();
        changed = true;
      }
    } else {
      var item = { id: ed.id, x: ed.x, y: ed.y, w: ed.w || TEXT.w, text: t, color: ed.color, f: ed.f, updatedAt: Date.now() };
      arr.push(item);
      histPush({ type: 'text-add', id: item.id });
      changed = true;
    }
    return changed;
  }

  function txtCloseEditor(root) {
    txt.editing = null;
    var layer = txtLayerOf(root);
    if (layer) { var el = layer.querySelector('#wu-txtedit'); if (el) el.remove(); }
  }

  function txtHit(root, cx, cy) {
    var layer = txtLayerOf(root);
    if (!layer) return null;
    var els = layer.querySelectorAll('.wu-txt');
    for (var i = els.length - 1; i >= 0; i--) {
      var r = els[i].getBoundingClientRect();
      if (cx >= r.left - 3 && cx <= r.right + 3 && cy >= r.top - 3 && cy <= r.bottom + 3) return els[i].getAttribute('data-id');
    }
    return null;
  }

  function txtOpenEditor(root, opt) {
    opt = opt || {};
    if (txt.editing) {
      var ch0 = txtApplyEditor(root);
      txtCloseEditor(root);
      if (ch0) txtSaveState();
    }
    var pdf = root.querySelector('#wu-canvas');
    var W = parseFloat(pdf && pdf.style.width) || (pdf && pdf.clientWidth) || 600;
    var arr = txtItems(), it = null;
    if (opt.id) { for (var i = 0; i < arr.length; i++) if (arr[i].id === opt.id) { it = arr[i]; break; } }
    var ed = {
      id: it ? it.id : uid('tx'),
      isNew: !it,
      x: it ? num0(it.x) : clamp(num0(opt.x), 0, 0.96),
      y: it ? num0(it.y) : clamp(num0(opt.y), 0, 0.96),
      w: it ? (it.w || TEXT.w) : TEXT.w,
      f: it ? (it.f || TEXT.f) : ink.textF,
      color: it ? (it.color || TEXT.colors[0]) : ink.textColor,
      text: it ? it.text : ''
    };
    txt.editing = ed;
    txtRedraw(root);
    var layer = txtLayerOf(root);
    if (!layer) return;
    var old = layer.querySelector('#wu-txtedit');
    if (old) old.remove();
    var wrap = document.createElement('div');
    wrap.innerHTML = editorHtml(ed, W);
    var box = wrap.firstChild;
    if (!box) return;
    layer.appendChild(box);
    var ta = box.querySelector('textarea');
    if (ta) {
      ta.value = ed.text;
      autosizeTa(ta);
      setTimeout(function () { try { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } catch (e) { } }, 40);
    }
  }

  function txtDeleteEditing(root) {
    var ed = txt.editing;
    if (!ed) return;
    var arr = txtArr(false);
    if (arr) {
      for (var i = 0; i < arr.length; i++) {
        if (arr[i].id === ed.id) { histPush({ type: 'text-del', item: arr[i], index: i }); arr.splice(i, 1); break; }
      }
    }
    txtCloseEditor(root);
    txtSaveState();
    inkRedraw(root);
    txtRedraw(root);
    toast('글자를 지웠어요 · 되돌리기로 되살릴 수 있어요');
  }

  /* ---------- 지우개 ---------- */
  function segDist(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay;
    var L = dx * dx + dy * dy;
    var t = L ? clamp(((px - ax) * dx + (py - ay) * dy) / L, 0, 1) : 0;
    var qx = ax + dx * t, qy = ay + dy * t;
    return Math.sqrt((px - qx) * (px - qx) + (py - qy) * (py - qy));
  }
  function eraseRadius(w, hgt) { return clamp(Math.min(w || 300, hgt || 300) * 0.03, 9, 26); }

  /* 문지른 자리(client 좌표)에 닿는 획·글자를 지우고 지운 개수를 돌려줍니다 */
  function eraseAt(root, cx, cy) {
    var cv = root.querySelector('#wu-ink');
    if (!cv) return 0;
    var r = cv.getBoundingClientRect();
    var W = Math.max(1, r.width), H = Math.max(1, r.height);
    var px = cx - r.left, py = cy - r.top;
    var R = eraseRadius(W, H);
    var p = inkPageEntry(false);
    var hitS = [], hitT = [];
    if (p && Array.isArray(p.strokes) && p.strokes.length) {
      var keep = [];
      p.strokes.forEach(function (s, i) {
        var pts = (s && s.pts) || [];
        var cfg = INK[s.tool] || INK.pen;
        var tol = R + Math.max(1.2, (s.w || cfg.w) * W) / 2;
        var hit = false;
        if (pts.length === 1) hit = Math.sqrt(Math.pow(pts[0][0] * W - px, 2) + Math.pow(pts[0][1] * H - py, 2)) <= tol;
        for (var j = 1; j < pts.length && !hit; j++) {
          if (segDist(px, py, pts[j - 1][0] * W, pts[j - 1][1] * H, pts[j][0] * W, pts[j][1] * H) <= tol) hit = true;
        }
        if (hit) hitS.push({ item: s, index: i }); else keep.push(s);
      });
      if (hitS.length) p.strokes = keep;
    }
    var arr = txtArr(false);
    var layer = txtLayerOf(root);
    if (arr && arr.length && layer) {
      var gone = [];
      layer.querySelectorAll('.wu-txt').forEach(function (el) {
        var b = el.getBoundingClientRect();
        if (cx < b.left - 3 || cx > b.right + 3 || cy < b.top - 3 || cy > b.bottom + 3) return;
        var id = el.getAttribute('data-id');
        for (var i = 0; i < arr.length; i++) if (arr[i].id === id) { gone.push({ item: arr[i], index: i }); break; }
      });
      if (gone.length) {
        gone.slice().sort(function (a, b) { return b.index - a.index; }).forEach(function (d) { arr.splice(d.index, 1); });
        hitT = gone;
      }
    }
    var n = hitS.length + hitT.length;
    if (n) {
      histPush({ type: 'erase', strokes: hitS, texts: hitT });
      if (p) p.at = Date.now();
      inkTidy();
      saveSoon();
      inkRedraw(root);
    }
    return n;
  }

  /* 지우개 반경을 화면에 보여 주는 고리 */
  function eraseRing(root, cx, cy, on) {
    var stage = root && root.querySelector('#wu-stage');
    var ring = root && root.querySelector('#wu-erase-ring');
    var pdf = root && root.querySelector('#wu-canvas');
    if (!stage || !ring) return;
    if (!on) { ring.style.display = 'none'; return; }
    var pr = pdf ? pdf.getBoundingClientRect() : { width: 300, height: 300 };
    var R = eraseRadius(pr.width, pr.height);
    var sr = stage.getBoundingClientRect();
    ring.style.display = 'block';
    ring.style.width = ring.style.height = (R * 2) + 'px';
    ring.style.left = Math.round(cx - sr.left - R + (stage.scrollLeft || 0)) + 'px';
    ring.style.top = Math.round(cy - sr.top - R + (stage.scrollTop || 0)) + 'px';
  }

  function inkPaint(ctx, s, w, hgt) {
    var pts = (s && s.pts) || [];
    if (!pts.length || !w || !hgt) return;
    var cfg = INK[s.tool] || INK.pen;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = s.color || cfg.colors[0];
    ctx.globalAlpha = s.tool === 'hl' ? cfg.alpha : 1;
    ctx.lineWidth = Math.max(1.2, (s.w || cfg.w) * w);
    ctx.beginPath();
    ctx.moveTo(pts[0][0] * w, pts[0][1] * hgt);
    if (pts.length === 1) ctx.lineTo(pts[0][0] * w + 0.01, pts[0][1] * hgt);
    else { for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] * w, pts[i][1] * hgt); }
    ctx.stroke();
    ctx.restore();
  }

  /* PDF 캔버스 위에 오버레이 캔버스를 정확히 겹치고, 저장된 필기를 다시 그립니다 */
  function inkRedraw(root) {
    if (!root) return;
    var cv = root.querySelector('#wu-ink');
    var pdf = root.querySelector('#wu-canvas');
    var stage = root.querySelector('#wu-stage');
    if (!cv || !pdf || !stage) return;
    var w = parseFloat(pdf.style.width) || pdf.clientWidth || 0;
    var hgt = parseFloat(pdf.style.height) || pdf.clientHeight || 0;
    if (!w || !hgt) return;
    var pr = pdf.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    var left = pr.left - sr.left - (stage.clientLeft || 0) + stage.scrollLeft;
    var top = pr.top - sr.top - (stage.clientTop || 0) + stage.scrollTop;
    cv.style.left = Math.round(left) + 'px';
    cv.style.top = Math.round(top) + 'px';
    cv.style.width = Math.round(w) + 'px';
    cv.style.height = Math.round(hgt) + 'px';
    var dpr = Math.min(2.5, global.devicePixelRatio || 1);
    var pw = Math.max(1, Math.round(w * dpr)), ph = Math.max(1, Math.round(hgt * dpr));
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    var ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, hgt);
    var list = inkStrokes();
    for (var i = 0; i < list.length; i++) inkPaint(ctx, list[i], w, hgt);
    if (ink.stroke) inkPaint(ctx, ink.stroke, w, hgt);
    txtRedraw(root);
    inkUI(root);
  }

  function inkPaletteHtml() {
    if (ink.tool === 'text') {
      var codes = TEXT.colors.map(function (c) {
        var on = ink.textColor === c;
        return '<button class="wu-swatch' + (on ? ' on' : '') + '" data-wu="tcolor" data-color="' + c
          + '" style="--sw:' + c + '" aria-label="글자색 ' + c + '"></button>';
      });
      var sizes = TEXT.sizes.map(function (s) {
        var on = Math.abs(ink.textF - s.f) < 0.0005;
        return '<button class="wu-sizebtn' + (on ? ' on' : '') + '" data-wu="tfont" data-f="' + s.f + '">' + s.label + '</button>';
      });
      return codes.join('') + '<span class="wu-pal-gap"></span>' + sizes.join('');
    }
    if (ink.tool !== 'hl' && ink.tool !== 'pen') return '';
    var groups = ['hl', 'pen'].map(function (t) {
      return INK[t].colors.map(function (c) {
        var on = ink.color[t] === c;
        return '<button class="wu-swatch' + (on ? ' on' : '') + (t === 'hl' ? ' hl' : '') + '" data-wu="color" data-tool="' + t
          + '" data-color="' + c + '" style="--sw:' + c + '" aria-label="' + (t === 'hl' ? '형광펜 ' : '펜 ') + c + '"></button>';
      }).join('');
    });
    return groups.join('<span class="wu-pal-gap"></span>');
  }

  function inkUI(root) {
    if (!root) return;
    var cv = root.querySelector('#wu-ink');
    if (cv) {
      var drawOn = ink.tool !== 'view';
      cv.style.pointerEvents = drawOn ? 'auto' : 'none';
      cv.style.touchAction = drawOn ? 'none' : 'auto';
      cv.classList.toggle('on', drawOn);
      cv.classList.toggle('txt', ink.tool === 'text');
      cv.classList.toggle('er', ink.tool === 'eraser');
    }
    root.querySelectorAll('[data-wu="tool"]').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-tool') === ink.tool);
    });
    var pal = root.querySelector('#wu-palette');
    if (pal) {
      var ph = inkPaletteHtml();
      pal.innerHTML = ph;
      pal.style.display = ph ? '' : 'none';
    }
    var n = inkStrokes().length, m = txtCount();
    var cnt = root.querySelector('#wu-annot-n');
    if (cnt) {
      cnt.textContent = (n || m)
        ? ('이 페이지 필기 ' + n + ' · 글자 ' + m)
        : '이 페이지 필기 없음';
    }
    var undo = root.querySelector('[data-wu="undo"]');
    if (undo) undo.disabled = !((hist[histKey()] || []).length || n || m);
    var clr = root.querySelector('[data-wu="clear-page"]');
    if (clr) clr.disabled = !(n || m);
  }

  function inkTool(root, tool) {
    if (tool !== 'view' && !INK[tool] && tool !== 'text' && tool !== 'eraser') return;
    if (txt.editing) {
      var ch = txtApplyEditor(root);
      txtCloseEditor(root);
      if (ch) txtSaveState();
    }
    ink.erasing = false;
    eraseRing(root, 0, 0, false);
    ink.tool = tool;
    inkUI(root);
    inkRedraw(root);   /* 필기·글자 층을 PDF 캔버스에 다시 맞춥니다 */
    if (tool === 'hl') toast('형광펜 · 손가락이나 마우스로 쓸어 칠해 보세요');
    else if (tool === 'pen') toast('펜 · 얇게 메모할 수 있어요');
    else if (tool === 'text') toast('텍스트 · PDF 위를 눌러 글자를 넣고, 쓴 글자를 누르면 고칠 수 있어요');
    else if (tool === 'eraser') toast('지우개 · 지울 필기나 글자 위를 문질러 주세요');
  }

  function inkPoint(e, cv) {
    var r = cv.getBoundingClientRect();
    var x = (e.clientX - r.left) / Math.max(1, r.width);
    var y = (e.clientY - r.top) / Math.max(1, r.height);
    function q(v) { return Math.round(clamp(v, -0.02, 1.02) * 10000) / 10000; }
    return [q(x), q(y)];
  }
  function inkSize(cv) {
    return [parseFloat(cv.style.width) || cv.clientWidth || 1, parseFloat(cv.style.height) || cv.clientHeight || 1];
  }

  function inkDown(root, e) {
    if (ink.tool === 'view') return;
    inkEnsure(root);   /* 캔버스 크기가 아직 안 맞았으면 먼저 맞춥니다(좌표 어긋남 방지) */
    var cv = root.querySelector('#wu-ink');
    if (!cv) return;
    if (typeof e.button === 'number' && e.button !== 0) return;
    e.preventDefault();

    /* 지우개 — 누른 자리에 닿는 획·글자를 바로 지우고, 끌면 이어서 지웁니다 */
    if (ink.tool === 'eraser') {
      ink.erasing = true;
      ink.pid = e.pointerId;
      try { cv.setPointerCapture(e.pointerId); } catch (er) { }
      eraseRing(root, e.clientX, e.clientY, true);
      if (!eraseAt(root, e.clientX, e.clientY)) inkUI(root);
      return;
    }

    /* 텍스트 — 빈 자리를 누르면 새 입력창, 이미 쓴 글자를 누르면 그 글자를 고칩니다 */
    if (ink.tool === 'text') {
      var hitId = txtHit(root, e.clientX, e.clientY);
      if (hitId) { txtOpenEditor(root, { id: hitId }); return; }
      var pt = inkPoint(e, cv);
      txtOpenEditor(root, { x: pt[0], y: pt[1] });
      return;
    }

    ink.drawing = true;
    ink.pid = e.pointerId;
    try { cv.setPointerCapture(e.pointerId); } catch (er) { }
    var cfg = INK[ink.tool];
    ink.stroke = { tool: ink.tool, color: ink.color[ink.tool], w: cfg.w, pts: [inkPoint(e, cv)] };
    var s = inkSize(cv);
    inkPaint(cv.getContext('2d'), ink.stroke, s[0], s[1]);
  }
  function inkMove(root, e) {
    if (ink.erasing) {
      var cve = root.querySelector('#wu-ink');
      if (!cve) return;
      e.preventDefault();
      if (ink.pid !== null && e.pointerId !== ink.pid) return;
      eraseRing(root, e.clientX, e.clientY, true);
      eraseAt(root, e.clientX, e.clientY);
      return;
    }
    if (!ink.drawing || !ink.stroke) return;
    var cv = root.querySelector('#wu-ink');
    if (!cv) return;
    e.preventDefault();
    if (ink.pid !== null && e.pointerId !== ink.pid) return;
    var p = inkPoint(e, cv);
    var pts = ink.stroke.pts;
    var last = pts[pts.length - 1];
    var dx = p[0] - last[0], dy = p[1] - last[1];
    if (dx * dx + dy * dy < 0.0000035) return;
    if (pts.length >= INK_MAX_POINTS) return;
    pts.push(p);
    var s = inkSize(cv);
    var ctx = cv.getContext('2d');
    var cfg = INK[ink.stroke.tool] || INK.pen;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = ink.stroke.color;
    ctx.globalAlpha = ink.stroke.tool === 'hl' ? cfg.alpha : 1;
    ctx.lineWidth = Math.max(1.2, ink.stroke.w * s[0]);
    ctx.beginPath();
    ctx.moveTo(last[0] * s[0], last[1] * s[1]);
    ctx.lineTo(p[0] * s[0], p[1] * s[1]);
    ctx.stroke();
    ctx.restore();
  }
  function inkUp(root) {
    if (ink.erasing) {
      ink.erasing = false;
      ink.pid = null;
      eraseRing(root, 0, 0, false);
      inkTidy();
      saveSoon();
      inkUI(root);
      return;
    }
    if (!ink.drawing) return;
    ink.drawing = false;
    ink.pid = null;
    var s = ink.stroke;
    ink.stroke = null;
    if (!s) return;
    var page = inkPageEntry(true);
    if (!page) { inkRedraw(root); return; }
    if (page.strokes.length >= INK_MAX_STROKES) page.strokes.shift();
    page.strokes.push(s);
    histPush({ type: 'stroke-add', stroke: s });
    inkCommit();
    inkRedraw(root);
  }

  /* 되돌리기 — 추가·삭제·수정 모두 이번 세션 안에서 한 단계씩 되돌립니다 */
  function inkUndo(root) {
    var e = histPop();
    if (!e) {
      toast('되돌릴 작업이 없어요');
      return;
    }
    var p = inkPageEntry(true);   /* 지운 뒤 페이지 키가 비워졌어도 다시 되살릴 수 있게 */
    if (e.type === 'stroke-add') {
      if (p && p.strokes) {
        var i0 = p.strokes.indexOf(e.stroke);
        if (i0 < 0) {
          for (var k = p.strokes.length - 1; k >= 0; k--) if (p.strokes[k] === e.stroke) { i0 = k; break; }
        }
        if (i0 >= 0) p.strokes.splice(i0, 1);
      }
    } else if (e.type === 'erase') {
      if (p && p.strokes && e.strokes && e.strokes.length) {
        e.strokes.slice().sort(function (a, b) { return a.index - b.index; }).forEach(function (x) {
          if (x.item) p.strokes.splice(Math.min(x.index, p.strokes.length), 0, x.item);
        });
      }
      if (e.texts && e.texts.length) {
        var a1 = txtArr(true);
        e.texts.slice().sort(function (a, b) { return a.index - b.index; }).forEach(function (x) {
          if (x.item) a1.splice(Math.min(x.index, a1.length), 0, x.item);
        });
      }
    } else if (e.type === 'text-add') {
      var a2 = txtArr(false);
      if (a2) for (var i2 = a2.length - 1; i2 >= 0; i2--) if (a2[i2].id === e.id) { a2.splice(i2, 1); break; }
    } else if (e.type === 'text-del') {
      if (e.item) { var a3 = txtArr(true); a3.splice(Math.min(e.index || 0, a3.length), 0, e.item); }
    } else if (e.type === 'text-edit') {
      var a4 = txtArr(false);
      if (a4) for (var i4 = 0; i4 < a4.length; i4++) {
        if (a4[i4].id === e.id) {
          a4[i4].text = e.before.text; a4[i4].color = e.before.color; a4[i4].f = e.before.f; a4[i4].updatedAt = Date.now();
          break;
        }
      }
    } else if (e.type === 'clear-page') {
      var pe = inkPageEntry(true);
      if (pe) { pe.strokes = (e.strokes || []).slice(); pe.at = Date.now(); }
      var a5 = txtArr(true);
      a5.length = 0;
      (e.texts || []).forEach(function (t) { a5.push(t); });
    }
    inkTidy();
    saveNow();
    inkRedraw(root);
    txtRedraw(root);
    toast('되돌렸어요');
  }

  function openConfirm(title, bodyHtml, okLabel, okAct) {
    var root = document.getElementById('modal-root');
    if (!root) return;
    root.innerHTML = '<div class="scrim" data-wu="close-modal"></div>'
      + '<div class="modal"><div class="modal-head"><h3>' + esc(title) + '</h3>'
      + '<button class="iconbtn" data-wu="close-modal" aria-label="닫기">' + ic('i-x') + '</button></div>'
      + '<div class="modal-body"><div class="auth-note">' + bodyHtml + '</div></div>'
      + '<div class="modal-foot"><button class="btn" data-wu="close-modal">취소</button>'
      + '<button class="btn danger" data-wu="' + okAct + '">' + esc(okLabel) + '</button></div></div>';
    root.classList.add('on');
    document.body.style.overflow = 'hidden';
  }

  function inkClearPage(root) {
    var p = inkPageEntry(false);
    var ns = (p && Array.isArray(p.strokes)) ? p.strokes.length : 0;
    var nt = txtCount();
    if (!ns && !nt) { toast('이 페이지에는 필기가 없어요'); return; }
    var b = bookOf(view.book);
    openConfirm('이 페이지 필기 지우기',
      esc(b.short) + ' ' + view.page + '쪽의 필기 <b>' + ns + '개</b> · 글자 <b>' + nt + '개</b>를 모두 지웁니다.<br>잘못 지웠다면 바로 [되돌리기]로 되살릴 수 있어요.',
      '지우기', 'ink-clear-yes');
  }
  function inkClearYes(root) {
    var h = home();
    if (!h) return;
    var p = inkPageEntry(true);
    var arr = txtArr(true);
    histPush({ type: 'clear-page', pageEntry: p, strokes: (p.strokes || []).slice(), texts: arr.slice() });
    p.strokes = [];
    arr.length = 0;
    inkTidy();
    saveNow();
    inkRedraw(root);
    txtRedraw(root);
    closeAnyModal();
    toast('이 페이지 필기를 지웠어요 · 되돌리기로 되살릴 수 있어요');
  }

  /* ---------- PDF.js ---------- */
  var libP = null;
  function loadLib() {
    if (global.pdfjsLib) return Promise.resolve(global.pdfjsLib);
    if (libP) return libP;
    libP = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = CDN + 'pdf.min.js';
      s.async = true;
      s.onload = function () {
        if (!global.pdfjsLib) { libP = null; rej(new Error('PDF 라이브러리를 읽지 못했습니다')); return; }
        try { global.pdfjsLib.GlobalWorkerOptions.workerSrc = CDN + 'pdf.worker.min.js'; } catch (e) { }
        res(global.pdfjsLib);
      };
      s.onerror = function () { libP = null; rej(new Error('PDF.js(CDN)를 불러오지 못했습니다 · 네트워크를 확인해 주세요')); };
      document.head.appendChild(s);
    });
    return libP;
  }
  function getDoc(b) {
    if (view.docs[b.id]) return Promise.resolve(view.docs[b.id]);
    if (view.docP[b.id]) return view.docP[b.id];
    view.docP[b.id] = loadLib().then(function (lib) {
      return lib.getDocument({
        url: b.file,
        cMapUrl: CDN + 'cmaps/',
        cMapPacked: true,
        standardFontDataUrl: CDN + 'standard_fonts/'
      }).promise;
    }).then(function (doc) {
      view.docs[b.id] = doc;
      view.docP[b.id] = null;
      return doc;
    }).catch(function (e) {
      view.docP[b.id] = null;
      throw e;
    });
    return view.docP[b.id];
  }
  function getPageText(b, n) {
    var key = b.id + ':' + n;
    if (view.texts[key] !== undefined) return Promise.resolve(view.texts[key]);
    return getDoc(b).then(function (doc) { return doc.getPage(n); }).then(function (p) {
      return p.getTextContent();
    }).then(function (tc) {
      var out = '';
      (tc.items || []).forEach(function (it) {
        if (typeof it.str !== 'string') return;
        out += it.str;
        out += it.hasEOL ? '\n' : ' ';
      });
      out = out.replace(/[ \t]+\n/g, '\n').replace(/[ \t]{2,}/g, ' ');
      out = out.split('\n').map(function (ln) { return ln.trim(); })
        .filter(function (ln) { return ln && !/^[\u2022\u00b7\u25aa\u25e6\u2023\u2219\u22c5\-\u2013\u2014\u2026\u3001\uFF65\s|]+$/.test(ln); })
        .join('\n')
        .replace(/\n{3,}/g, '\n\n').trim();
      view.texts[key] = out;
      return out;
    }).catch(function () { view.texts[key] = ''; return ''; });
  }

  /* ---------- 화면 뼈대 ---------- */
  function html() {
    syncFromHome();
    var b = bookOf(view.book);
    var h = home() || blank();
    var notesN = (h.notes || []).length;
    var qaN = (h.qa || []).length;
    var bookPages = view.docs[b.id] ? view.docs[b.id].numPages : b.pages;

    var tabs = BOOKS.map(function (x) {
      var on = x.id === view.book;
      var pg = clamp(num(h.pages[x.id]) || 1, 1, x.pages);
      var total = view.docs[x.id] ? view.docs[x.id].numPages : x.pages;
      return '<button class="wu-book' + (on ? ' on' : '') + '" data-wu="book" data-book="' + x.id + '">'
        + '<span class="wu-book-tag ' + tagClass(x.tag) + '">' + esc(x.tag) + '</span>'
        + '<span class="wu-book-main"><b>' + esc(x.short) + '</b>'
        + '<small>' + pg + ' / ' + total + '쪽</small></span></button>';
    }).join('');

    return '<section class="section wu" id="wu-section">'
      + '<div class="sec-head"><div>'
      + '<div class="sec-title">' + ic('i-book') + '코라드 교재·계획 PDF &amp; 공부 메모 · AI 질문</div>'
      + '<div class="sec-desc">코라드 필기 심화교재 1~5권과 만점 세분화 계획·과목별 세분화 v2를 앱에서 바로 넘겨 보고, 페이지마다 메모·질문을 남깁니다 (기관 선택 전에도 열립니다)</div>'
      + '</div><div class="sec-actions">'
      + BOOKS.reduce(function (acc, x) {
        var isPlan = x.tag === '계획';
        var g = acc.filter(function (k) { return k.plan === isPlan; })[0];
        if (!g) { g = { plan: isPlan, n: 0, pages: 0 }; acc.push(g); }
        g.n += 1; g.pages += (x.pages || 0);
        return acc;
      }, []).map(function (g) {
        return '<span class="chip ' + (g.plan ? 'green' : 'blue') + '">' + (g.plan ? '계획 PDF ' : '심화교재 ') + g.n + '종 · ' + g.pages + '쪽</span>';
      }).join('')
      + '</div></div>'

      + '<div class="card wu-card">'
      + '<div class="wu-books">' + tabs + '</div>'
      + '<div class="wu-tools">'
      + '<button class="btn sm" data-wu="prev" id="wu-prev">‹ 이전</button>'
      + '<span class="wu-pagebox"><input type="number" id="wu-pagein" inputmode="numeric" min="1" max="' + bookPages + '" value="' + view.page + '" aria-label="페이지 번호"><span class="wu-of">/ <b id="wu-total">' + bookPages + '</b></span></span>'
      + '<button class="btn sm" data-wu="next" id="wu-next">다음 ›</button>'
      + '<span class="wu-tool-sep"></span>'
      + '<button class="btn sm" data-wu="zoom-out" aria-label="축소">−</button>'
      + '<button class="btn sm" data-wu="zoom-in" aria-label="확대">＋</button>'
      + '<button class="btn sm" data-wu="fit" id="wu-fit">폭 맞춤</button>'
      + '<span class="wu-zoom" id="wu-zoom"></span>'
      + '<span class="wu-tool-sep"></span>'
      + '<a class="btn sm" href="' + b.file + '" target="_blank" rel="noopener">' + ic('i-external') + '원본 열기</a>'
      + '<a class="btn sm" href="' + b.file + '" download>' + ic('i-download') + '다운로드</a>'
      + '</div>'

      /* 필기도구 */
      + '<div class="wu-annot" id="wu-annot">'
      + '<span class="wu-annot-l">' + ic('i-pencil') + '필기도구</span>'
      + '<span class="wu-seg">'
      + '<button class="wu-segbtn' + (ink.tool === 'view' ? ' on' : '') + '" data-wu="tool" data-tool="view">보기</button>'
      + '<button class="wu-segbtn' + (ink.tool === 'hl' ? ' on' : '') + '" data-wu="tool" data-tool="hl">형광펜</button>'
      + '<button class="wu-segbtn' + (ink.tool === 'pen' ? ' on' : '') + '" data-wu="tool" data-tool="pen">펜</button>'
      + '<button class="wu-segbtn' + (ink.tool === 'text' ? ' on' : '') + '" data-wu="tool" data-tool="text">텍스트</button>'
      + '<button class="wu-segbtn' + (ink.tool === 'eraser' ? ' on' : '') + '" data-wu="tool" data-tool="eraser">지우개</button>'
      + '</span>'
      + '<span class="wu-palette" id="wu-palette">' + inkPaletteHtml() + '</span>'
      + '<span class="wu-tool-sep"></span>'
      + '<button class="btn sm" data-wu="undo">' + ic('i-refresh') + '되돌리기</button>'
      + '<button class="btn sm ghost" data-wu="clear-page">이 페이지 지우기</button>'
      + '<span class="wu-annot-n" id="wu-annot-n"></span>'
      + '</div>'

      + '<div class="wu-stage" id="wu-stage"><div class="wu-loading" id="wu-loading">PDF 불러오는 중…</div>'
      + '<canvas id="wu-canvas" aria-label="' + esc(b.title) + ' ' + view.page + '쪽"></canvas>'
      + '<canvas id="wu-ink" aria-hidden="true"></canvas>'
      + '<div class="wu-txtlayer" id="wu-txtlayer"><div class="wu-txtitems" id="wu-txtitems"></div></div>'
      + '<div class="wu-erase-ring" id="wu-erase-ring" aria-hidden="true"></div></div>'
      + '<div class="wu-under"><span id="wu-status" class="wu-status">페이지 본문을 준비하고 있어요</span>'
      + '<span class="wu-progress" id="wu-progress"></span></div>'
      + '</div>'

      + '<div class="wu-grid">'
      /* 메모 */
      + '<div class="card wu-panel">'
      + '<div class="wu-panel-head">' + ic('i-pencil') + '<b id="wu-memo-title">' + esc(b.short) + ' · ' + view.page + '쪽 메모</b>'
      + '<span class="wu-save" id="wu-memo-status"></span></div>'
      + '<textarea id="wu-memo" class="wu-textarea" rows="5" placeholder="이 페이지에서 헷갈린 것, 외울 것, 내 말로 바꾼 예시…"></textarea>'
      + '<div class="wu-row"><button class="btn sm" data-wu="memo-save">메모 저장</button>'
      + '<button class="btn sm ghost" data-wu="note-list">전체 메모 <b class="num" id="wu-notes-n">' + notesN + '</b></button></div>'
      + '<div class="wu-list" id="wu-note-list" hidden></div>'
      + '</div>'

      /* 질문 */
      + '<div class="card wu-panel">'
      + '<div class="wu-panel-head">' + ic('i-star') + '<b>모르는 거 질문하기</b>'
      + '<button class="wu-keybtn" data-wu="toggle-key" id="wu-keybtn">🔑 Gemini API 키 설정</button></div>'
      + '<div class="wu-keybox" id="wu-keybox" hidden>'
      + '<div class="wu-keystate" id="wu-keystate"></div>'
      + '<div class="wu-row"><input type="password" id="wu-key-input" class="wu-input" placeholder="AIza… (Google AI Studio 키)" autocomplete="off" spellcheck="false">'
      + '<button class="btn sm" data-wu="key-save">키 저장</button>'
      + '<button class="btn sm ghost" data-wu="key-del">키 삭제</button></div>'
      + '<div class="wu-row"><select id="wu-model" class="wu-select">'
      + MODELS.map(function (m) { return '<option value="' + m.v + '"' + (m.v === h.model ? ' selected' : '') + '>' + esc(m.l) + '</option>'; }).join('')
      + '</select></div>'
      + '<label class="wu-check"><input type="checkbox" id="wu-include"' + (h.includePage ? ' checked' : '') + '><span>현재 페이지 내용 + 내 메모를 함께 보내기</span></label>'
      + '<div class="hintline">키는 이 기기 브라우저(localStorage)에만 저장되고, 깃허브 코드·서버로는 전송되지 않습니다. 키가 없어도 아래 복사 버튼으로 Gemini 웹이나 텔레그램 방에서 물어볼 수 있어요.</div>'
      + '</div>'
      + '<textarea id="wu-q" class="wu-textarea" rows="3" placeholder="예: 재평가모형이랑 원가모형 감가상각이 어떻게 다른지 표로 보여줘"></textarea>'
      + '<div class="wu-row wu-row-wrap">'
      + '<button class="btn primary" data-wu="ask" id="wu-ask">AI에게 바로 묻기</button>'
      + '<button class="btn" data-wu="copy-gemini">질문 복사 &amp; Gemini Pro 열기</button>'
      + '<button class="btn" data-wu="copy-tg">피클·뮤 방용 질문 복사</button>'
      + '</div>'
      + '<div class="wu-answer" id="wu-answer" hidden></div>'
      + '<div class="wu-panel-sub"><span>Q&amp;A 노트 <b class="num" id="wu-qa-n">' + qaN + '</b></span>'
      + '<button class="btn sm ghost" data-wu="qa-list">펼치기</button></div>'
      + '<div class="wu-list" id="wu-qa-list" hidden></div>'
      + '</div>'
      + '</div>'
      + '</section>';
  }

  /* ---------- 렌더 ---------- */
  function setStatus(root, txt) {
    var el = root.querySelector('#wu-status');
    if (el) el.textContent = txt;
  }
  function setLoading(root, on, msg) {
    var l = root.querySelector('#wu-loading');
    if (!l) return;
    if (on) { l.hidden = false; l.textContent = msg || 'PDF 불러오는 중…'; }
    else l.hidden = true;
  }

  function cancelRender() {
    var t = view.renderTask;
    view.renderTask = null;
    if (t) { try { t.cancel(); } catch (e) { } }
  }

  function showPage(root) {
    if (!root) return;
    /* 페이지를 넘기기 전에 열려 있는 글자 입력은 저장합니다 */
    if (txt.editing) {
      var chP = txtApplyEditor(root);
      txtCloseEditor(root);
      if (chP) txtSaveState();
    }
    var b = bookOf(view.book);
    var token = ++view.token;
    cancelRender();
    var canvas = root.querySelector('#wu-canvas');
    var stage = root.querySelector('#wu-stage');
    if (!canvas || !stage) return;
    setLoading(root, true, 'PDF 불러오는 중…');
    setStatus(root, '페이지 본문을 준비하고 있어요');

    getDoc(b).then(function (doc) {
      if (token !== view.token) return null;
      view.page = clamp(view.page, 1, doc.numPages);
      var tot = root.querySelector('#wu-total');
      if (tot) tot.textContent = doc.numPages;
      var pin = root.querySelector('#wu-pagein');
      if (pin) { pin.max = doc.numPages; }
      return doc.getPage(view.page).then(function (p) {
        if (token !== view.token) return null;
        var base = p.getViewport({ scale: 1 });
        var stageW = Math.max(240, (stage.clientWidth || 320) - 24);
        var fitScale = stageW / base.width;
        view.fitScale = fitScale;
        var scale = view.fit ? fitScale : view.scale;
        scale = clamp(scale, Math.min(fitScale, 0.25), 4);
        view.eff = scale;
        var vp = p.getViewport({ scale: scale });
        var dpr = Math.min(2.5, global.devicePixelRatio || 1);
        /* 앞선 render()가 캔버스를 놓은 뒤에 그립니다(pdf.js: 같은 캔버스 동시 render 오류 방지) */
        var prev = view.renderP || Promise.resolve();
        var run = prev.catch(function () { }).then(function () {
          if (token !== view.token) return null;
          canvas.width = Math.max(1, Math.floor(vp.width * dpr));
          canvas.height = Math.max(1, Math.floor(vp.height * dpr));
          canvas.style.width = Math.floor(vp.width) + 'px';
          canvas.style.height = Math.floor(vp.height) + 'px';
          var ctx = canvas.getContext('2d');
          var task = p.render({ canvasContext: ctx, viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null });
          view.renderTask = task;
          view.renderP = task.promise.then(function () {
            if (view.renderTask === task) view.renderTask = null;
          }, function (err) {
            if (view.renderTask === task) view.renderTask = null;
            var nm = err && err.name;
            if (nm === 'RenderingCancelledException' || /cancel/i.test(String((err && err.message) || ''))) return null;
            throw err;
          });
          return view.renderP;
        });
        return run;
      });
    }).then(function () {
      if (token !== view.token) return;
      setLoading(root, false);
      syncUI(root);
      inkRedraw(root);
      return getPageText(b, view.page).then(function (txt) {
        if (token !== view.token) return;
        setStatus(root, txt ? ('본문 ' + txt.length.toLocaleString('ko-KR') + '자 추출됨 · 질문에 함께 보낼 수 있어요')
          : '이 페이지는 본문 추출이 어려워요 (스캔 이미지일 수 있습니다)');
        var pr = root.querySelector('#wu-progress');
        if (pr) pr.textContent = '';
      });
    }).catch(function (e) {
      if (token !== view.token) return;
      setLoading(root, true, 'PDF를 열지 못했습니다');
      var msg = (e && e.message) || '알 수 없는 오류';
      setStatus(root, msg + ' · 아래 "원본 열기"로도 볼 수 있어요');
      setLoading(root, true, 'PDF를 열지 못했습니다 · ' + msg);
    });
  }

  /* 화면 안 숫자·버튼 상태·메모칸 맞추기 */
  function syncUI(root) {
    if (!root) return;
    var b = bookOf(view.book);
    var doc = view.docs[b.id];
    var total = doc ? doc.numPages : b.pages;
    var pin = root.querySelector('#wu-pagein');
    if (pin && document.activeElement !== pin) pin.value = view.page;
    var tot = root.querySelector('#wu-total');
    if (tot) tot.textContent = total;
    var prev = root.querySelector('#wu-prev');
    if (prev) prev.disabled = view.page <= 1;
    var next = root.querySelector('#wu-next');
    if (next) next.disabled = view.page >= total;
    var zoom = root.querySelector('#wu-zoom');
    if (zoom) zoom.textContent = view.fit ? '' : Math.round((view.eff / (view.fitScale || 1)) * 100) + '%';
    var fitBtn = root.querySelector('#wu-fit');
    if (fitBtn) fitBtn.classList.toggle('on', !!view.fit);
    root.querySelectorAll('[data-wu="book"]').forEach(function (el) {
      var on = el.getAttribute('data-book') === view.book;
      el.classList.toggle('on', on);
      var sm = el.querySelector('small');
      if (sm && on) sm.textContent = view.page + ' / ' + total + '쪽';
      else if (sm && !on) {
        var x = bookOf(el.getAttribute('data-book'));
        var xd = view.docs[x.id];
        sm.textContent = (num(home() && home().pages[x.id]) || 1) + ' / ' + (xd ? xd.numPages : x.pages) + '쪽';
      }
    });
    var mt = root.querySelector('#wu-memo-title');
    if (mt) mt.textContent = b.short + ' · ' + view.page + '쪽 메모';
    var canvas = root.querySelector('#wu-canvas');
    if (canvas) canvas.setAttribute('aria-label', b.title + ' ' + view.page + '쪽');
    var memo = root.querySelector('#wu-memo');
    if (memo && document.activeElement !== memo) {
      var n = noteFor(view.book, view.page);
      memo.value = n ? n.text : '';
      memo.placeholder = b.short + ' ' + view.page + '쪽 · 헷갈린 것, 외울 것, 내 말로 바꾼 예시…';
    }
    var st = root.querySelector('#wu-memo-status');
    if (st) {
      var nt = noteFor(view.book, view.page);
      st.textContent = nt ? ('이 페이지 메모 · ' + hhmm(nt.at) + ' 저장') : '';
    }
    var nn = root.querySelector('#wu-notes-n');
    if (nn) nn.textContent = (home() || { notes: [] }).notes.length;
    var qn = root.querySelector('#wu-qa-n');
    if (qn) qn.textContent = (home() || { qa: [] }).qa.length;
    var kb = root.querySelector('#wu-keybtn');
    if (kb) kb.textContent = getKey() ? '🔑 Gemini 키 · ' + shortModel() : '🔑 Gemini API 키 설정';
    var ks = root.querySelector('#wu-keystate');
    if (ks) {
      ks.innerHTML = getKey()
        ? '<span class="wu-ok">키가 저장되어 있습니다</span> · <b>' + esc(shortModel()) + '</b> — 이 기기에만 보관'
        : '<span class="wu-warn">아직 키가 없습니다</span> — 저장하면 앱 안에서 바로 답을 받을 수 있어요';
    }
    var ans = root.querySelector('#wu-answer');
    if (ans && !ans.hidden && view.lastAnswer) ans.innerHTML = view.lastAnswer;
  }

  /* ---------- Gemini ---------- */
  function getKey() {
    try { return localStorage.getItem(KEY_LS) || ''; } catch (e) { return ''; }
  }
  function setKey(v) {
    try {
      if (v) localStorage.setItem(KEY_LS, v); else localStorage.removeItem(KEY_LS);
      return true;
    } catch (e) { return false; }
  }
  function shortModel() {
    var m = (home() && home().model) || MODELS[0].v;
    return m.replace('gemini-', '');
  }
  function currentModel() {
    var m = (home() && home().model) || MODELS[0].v;
    return MODELS.some(function (x) { return x.v === m; }) ? m : MODELS[0].v;
  }

  function pageTextNow() {
    return view.texts[view.book + ':' + view.page] || '';
  }
  function memoNow() {
    var n = noteFor(view.book, view.page);
    return n ? n.text : '';
  }

  function buildPrompt(question, opt) {
    opt = opt || {};
    var b = bookOf(view.book);
    var include = opt.includePage;
    var q = String(question || '').trim();
    var L = [];
    if (opt.forChat) L.push('[피클·뮤에게 질문]', '');
    L.push('교재: ' + b.title + ' (' + b.file + ')');
    L.push('페이지: ' + view.page + ' / ' + (view.docs[b.id] ? view.docs[b.id].numPages : b.pages));
    var txt = include ? pageTextNow() : '';
    var memo = include ? memoNow() : '';
    if (txt) { L.push('', '[페이지 본문]', txt.length > 4000 ? txt.slice(0, 4000) + ' …' : txt); }
    if (memo) { L.push('', '[내 메모]', memo); }
    L.push('', '[질문]', q || '(질문을 입력해 주세요)');
    if (!opt.forChat) L.push('', '한국어로, 공기업 필기(NCS·전공) 학습자에게 바로 쓸 수 있게 정리해 줘. 표·목록을 쓰고, 확실하지 않은 내용은 그렇다고 밝혀 줘.');
    else L.push('', '이 페이지 내용 기준으로 설명해 줘. 모르면 모른다고 해도 돼.');
    return L.join('\n');
  }

  function fmtAnswer(text) {
    var s = esc(String(text || ''));
    s = s.replace(/```[a-z]*\n?/gi, '');
    s = s.replace(/^#{1,4}\s*(.+)$/gm, '<b class="wu-h">$1</b>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/(^|\n)[\s]*[-•*]\s+/g, '$1· ');
    s = s.replace(/\n{3,}/g, '\n\n');
    return s.replace(/\n/g, '<br>');
  }

  function askGemini(root, question) {
    var key = getKey();
    if (!key) {
      var box = root.querySelector('#wu-keybox');
      if (box) box.hidden = false;
      toast('먼저 Gemini API 키를 저장해 주세요');
      var ki = root.querySelector('#wu-key-input');
      if (ki) setTimeout(function () { try { ki.focus(); } catch (e) { } }, 60);
      return;
    }
    var model = currentModel();
    var include = !!(home() && home().includePage);
    var prompt = buildPrompt(question, { includePage: include });
    var out = root.querySelector('#wu-answer');
    var btn = root.querySelector('#wu-ask');
    if (out) {
      out.hidden = false;
      out.innerHTML = '<div class="wu-ans-head"><span class="chip blue">' + esc(model) + '</span>'
        + '<span class="wu-time">답변을 받는 중…</span></div><div class="wu-ans-body wu-wait">제미나이가 ' + (include ? '페이지 본문과 함께 ' : '') + '생각하고 있어요…</div>';
    }
    if (btn) { btn.disabled = true; btn.textContent = '답변 받는 중…'; }
    var ac = ('AbortController' in global) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ac) try { ac.abort(); } catch (e) { } }, 90000);
    var t0 = Date.now();
    fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{
            text: '너는 한국 공공기관(NCS·전공) 필기시험을 준비하는 학습자를 돕는 조교다. 주어진 교재 페이지 내용을 근거로 한국어로 간결하고 정확하게 설명한다. 페이지에 없는 내용은 일반 지식으로 보충하되 그 사실을 밝힌다. 확실하지 않으면 모른다고 말한다. 답은 3~8문장 또는 짧은 목록으로, 외워야 할 것은 굵게 표시한다.'
          }]
        },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.35, maxOutputTokens: 2048 }
      }),
      signal: ac ? ac.signal : undefined
    }).then(function (res) {
      return res.text().then(function (txt) {
        var data = null;
        try { data = JSON.parse(txt); } catch (e) { }
        if (res.ok) return data || {};
        var msg = '';
        if (data && data.error && data.error.message) msg = data.error.message;
        if (res.status === 400) throw new Error('요청 오류(400)' + (msg ? ' · ' + msg.slice(0, 120) : ' · 모델 이름을 확인해 주세요'));
        if (res.status === 401 || res.status === 403) throw new Error('API 키가 올바르지 않거나 사용할 수 없습니다 (' + res.status + ')');
        if (res.status === 404) throw new Error('모델을 찾을 수 없습니다(404) · 모델을 flash로 바꿔 보세요');
        if (res.status === 429) throw new Error('무료 사용 한도를 넘었어요(429) · 잠시 뒤 다시 시도해 주세요');
        throw new Error('답변을 받지 못했습니다 (' + res.status + ')' + (msg ? ' · ' + msg.slice(0, 120) : ''));
      });
    }).then(function (data) {
      clearTimeout(timer);
      var cand = (data.candidates || [])[0];
      var parts = (cand && cand.content && cand.content.parts) || [];
      var answer = parts.map(function (p) { return p.text || ''; }).join('\n').trim();
      if (!answer) {
        var blocked = (data.promptFeedback && data.promptFeedback.blockReason) || (cand && cand.finishReason);
        throw new Error(blocked ? ('답변이 비어 있습니다 (' + blocked + ')') : '답변이 비어 있습니다');
      }
      return { answer: answer, ms: Date.now() - t0 };
    }).then(function (r) {
      var secs = (r.ms / 1000).toFixed(1);
      var htmlAns = '<div class="wu-ans-head"><span class="chip blue">' + esc(model) + '</span>'
        + '<span class="wu-time">' + secs + '초 · ' + hhmm(Date.now()) + '</span>'
        + '<span class="wu-ans-acts"><button class="btn sm" data-wu="copy-answer">복사</button>'
        + '<button class="btn sm ghost" data-wu="close-answer">닫기</button></span></div>'
        + '<div class="wu-ans-body">' + fmtAnswer(r.answer) + '</div>';
      view.lastAnswer = htmlAns;
      if (out) out.innerHTML = htmlAns;
      /* Q&A 노트에 저장 */
      var h = home();
      if (h) {
        h.qa.unshift({
          id: uid('qa'), book: view.book, page: view.page, q: String(question || '').trim(),
          a: r.answer, model: model, at: Date.now()
        });
        if (h.qa.length > 200) h.qa = h.qa.slice(0, 200);
        saveNow();
      }
      var qn = root.querySelector('#wu-qa-n');
      if (qn) qn.textContent = (home() || { qa: [] }).qa.length;
      var lst = root.querySelector('#wu-qa-list');
      if (lst && !lst.hidden) lst.innerHTML = qaListHtml();
      toast('답변을 받아 Q&A 노트에 저장했어요');
    }).catch(function (e) {
      clearTimeout(timer);
      var m = (e && e.message) || '오류';
      if (ac && e && e.name === 'AbortError') m = '시간이 너무 오래 걸려 멈췄어요 · 다시 시도해 주세요';
      if (out) out.innerHTML = '<div class="wu-ans-head"><span class="chip line">오류</span></div>'
        + '<div class="wu-ans-body wu-err">' + esc(m) + '</div>';
      view.lastAnswer = null;
    }).then(function () {
      if (btn) { btn.disabled = false; btn.textContent = 'AI에게 바로 묻기'; }
    });
  }

  /* ---------- 복사 ---------- */
  function copyText(txt) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(txt).then(function () { return true; }).catch(function () { return fallbackCopy(txt); });
    }
    return Promise.resolve(fallbackCopy(txt));
  }
  function fallbackCopy(txt) {
    try {
      var ta = document.createElement('textarea');
      ta.value = txt;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, txt.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  function openPromptModal(title, txt) {
    var root = document.getElementById('modal-root');
    if (!root) { toast('복사하지 못했습니다'); return; }
    root.innerHTML = '<div class="scrim" data-wu="close-modal"></div>'
      + '<div class="modal"><div class="modal-head"><h3>' + esc(title) + '</h3>'
      + '<button class="iconbtn" data-wu="close-modal" aria-label="닫기">' + ic('i-x') + '</button></div>'
      + '<div class="modal-body"><div class="auth-note">자동 복사가 막혀 있어요. 아래 내용을 길게 눌러 복사한 뒤 붙여넣어 주세요.</div>'
      + '<textarea class="wu-textarea" rows="10" readonly>' + esc(txt) + '</textarea></div>'
      + '<div class="modal-foot"><button class="btn" data-wu="close-modal">닫기</button></div></div>';
    root.classList.add('on');
    document.body.style.overflow = 'hidden';
    var ta = root.querySelector('textarea');
    if (ta) setTimeout(function () { try { ta.focus(); ta.select(); } catch (e) { } }, 80);
  }
  function closeAnyModal() {
    var root = document.getElementById('modal-root');
    if (!root) return;
    root.classList.remove('on');
    root.innerHTML = '';
    document.body.style.overflow = '';
  }

  /* ---------- 목록 ---------- */
  function qaListHtml() {
    var h = home(); if (!h) return '';
    if (!h.qa.length) return '<div class="mini-empty" style="padding:12px 4px">아직 질문 기록이 없습니다 · 위에 질문을 적고 [AI에게 바로 묻기]를 눌러 보세요</div>';
    return h.qa.slice(0, 40).map(function (q) {
      var b = bookOf(q.book);
      return '<div class="wu-qaitem">'
        + '<div class="wu-item-head"><span class="chip line">' + esc(b.short) + ' · ' + num(q.page) + '쪽</span>'
        + '<span class="wu-time">' + esc(dayLabel(q.at)) + '</span>'
        + '<span class="wu-item-acts"><button class="btn sm ghost" data-wu="qa-go" data-book="' + esc(q.book) + '" data-page="' + num(q.page) + '">그 페이지로</button>'
        + '<button class="iconbtn" data-wu="qa-del" data-id="' + esc(q.id) + '" aria-label="삭제">' + ic('i-x') + '</button></span></div>'
        + '<div class="wu-qaitem-q">Q. ' + esc(q.q || '(질문 없음)') + '</div>'
        + '<details class="wu-qaitem-d"><summary>답변 보기</summary><div class="wu-ans-body">' + fmtAnswer(q.a) + '</div></details>'
        + '</div>';
    }).join('');
  }
  function noteListHtml() {
    var h = home(); if (!h) return '';
    if (!h.notes.length) return '<div class="mini-empty" style="padding:12px 4px">아직 메모가 없습니다 · 페이지를 보며 위 메모칸에 적어 보세요</div>';
    var list = h.notes.slice().sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
    return list.map(function (n) {
      var b = bookOf(n.book);
      var on = n.book === view.book && num(n.page) === view.page;
      return '<div class="wu-noteitem' + (on ? ' on' : '') + '">'
        + '<div class="wu-item-head"><button class="wu-jump" data-wu="note-go" data-book="' + esc(n.book) + '" data-page="' + num(n.page) + '">'
        + esc(b.short) + ' · ' + num(n.page) + '쪽</button>'
        + '<span class="wu-time">' + esc(dayLabel(n.at)) + '</span>'
        + '<button class="iconbtn" data-wu="note-del" data-id="' + esc(n.id) + '" aria-label="삭제">' + ic('i-x') + '</button></div>'
        + '<div class="wu-noteitem-t">' + esc(n.text).replace(/\n/g, '<br>') + '</div></div>';
    }).join('');
  }

  /* ---------- 이동 ---------- */
  function goTo(root, book, page) {
    if (book && bookOf(book).id !== view.book) {
      view.book = bookOf(book).id;
      var h = home();
      view.page = clamp(page || num(h && h.pages[view.book]) || 1, 1, bookOf(view.book).pages);
    } else if (page) {
      view.page = clamp(num(page), 1, 9999);
    }
    remember(); saveSoon();
    /* 교재가 바뀌면 원본 열기/다운로드 링크도 바꿔야 하므로 화면을 다시 그립니다 */
    if (root) {
      var b = bookOf(view.book);
      root.querySelectorAll('a[href][download], a[href][target="_blank"]').forEach(function (a) {
        var t = a.getAttribute('href');
        if (t && t.indexOf('docs/') === 0) a.setAttribute('href', b.file);
      });
    }
    showPage(root);
    var stage = root.querySelector('#wu-stage');
    if (stage) { try { stage.scrollTop = 0; } catch (e) { } }
  }

  /* ---------- 이벤트 ---------- */
  function bind(root) {
    var sec = root.querySelector('#wu-section');
    if (!sec || sec._wuBound) return;
    sec._wuBound = true;

    sec.addEventListener('click', function (e) {
      var el = e.target.closest('[data-wu]');
      if (!el || !sec.contains(el)) return;
      var act = el.getAttribute('data-wu');
      var h = home();

      if (act === 'close-modal') { e.preventDefault(); closeAnyModal(); return; }
      e.preventDefault();

      if (act === 'book') {
        var bk = el.getAttribute('data-book');
        goTo(root, bk, num(h && h.pages[bk]) || 1);
        return;
      }
      if (act === 'prev') { if (view.page > 1) goTo(root, null, view.page - 1); return; }
      if (act === 'next') {
        var doc = view.docs[view.book];
        var tot = doc ? doc.numPages : bookOf(view.book).pages;
        if (view.page < tot) goTo(root, null, view.page + 1);
        return;
      }
      if (act === 'zoom-in') { view.fit = false; view.scale = clamp(view.eff * 1.25, 0.3, 4); showPage(root); return; }
      if (act === 'zoom-out') { view.fit = false; view.scale = clamp(view.eff / 1.25, 0.3, 4); showPage(root); return; }
      if (act === 'fit') { view.fit = true; showPage(root); return; }

      /* 필기도구 */
      if (act === 'tool') { inkTool(root, el.getAttribute('data-tool')); return; }
      if (act === 'color') {
        var ct = el.getAttribute('data-tool');
        var cc2 = el.getAttribute('data-color');
        if (INK[ct]) {
          ink.color[ct] = cc2;
          ink.tool = ct;
          inkUI(root);
        }
        return;
      }
      if (act === 'undo') { inkUndo(root); return; }
      if (act === 'clear-page') { inkClearPage(root); return; }
      if (act === 'ink-clear-yes') { inkClearYes(root); return; }
      if (act === 'tcolor') {
        ink.textColor = el.getAttribute('data-color') || TEXT.colors[0];
        ink.tool = 'text';
        inkUI(root);
        if (txt.editing) { txt.editing.color = ink.textColor; }
        var edc = root.querySelector('#wu-txtedit');
        if (edc) edc.style.color = ink.textColor;
        return;
      }
      if (act === 'tfont') {
        ink.textF = parseFloat(el.getAttribute('data-f')) || TEXT.f;
        ink.tool = 'text';
        inkUI(root);
        if (txt.editing) { txt.editing.f = ink.textF; txtRedraw(root); }
        return;
      }
      if (act === 'txt-save') {
        var c1 = txtApplyEditor(root);
        txtCloseEditor(root);
        if (c1) txtSaveState();
        inkRedraw(root);
        txtRedraw(root);
        toast(c1 ? 'PDF 위에 글자를 저장했어요' : '바뀐 내용이 없어요');
        return;
      }
      if (act === 'txt-cancel') {
        txtCloseEditor(root);
        inkUI(root);
        txtRedraw(root);
        toast('입력을 취소했어요');
        return;
      }
      if (act === 'txt-del') { txtDeleteEditing(root); return; }

      if (act === 'memo-save') {
        var memoEl = root.querySelector('#wu-memo');
        noteSet(memoEl ? memoEl.value : '');
        saveNow();
        var st = root.querySelector('#wu-memo-status');
        if (st) st.textContent = noteFor(view.book, view.page) ? ('저장됨 · ' + hhmm(Date.now())) : '';
        var nn = root.querySelector('#wu-notes-n');
        if (nn) nn.textContent = (home() || { notes: [] }).notes.length;
        var nl = root.querySelector('#wu-note-list');
        if (nl && !nl.hidden) nl.innerHTML = noteListHtml();
        toast('메모를 저장했어요');
        return;
      }
      if (act === 'note-list') {
        var box = root.querySelector('#wu-note-list');
        if (!box) return;
        box.hidden = !box.hidden;
        el.textContent = box.hidden ? '전체 메모' : '메모 접기';
        if (!box.hidden) box.innerHTML = noteListHtml();
        return;
      }
      if (act === 'note-go') {
        var tbook = el.getAttribute('data-book');
        var tpage = num(el.getAttribute('data-page'));
        var nl2 = root.querySelector('#wu-note-list');
        if (nl2) { nl2.hidden = true; }
        goTo(root, tbook, tpage);
        var stage = root.querySelector('#wu-stage');
        if (stage) setTimeout(function () { try { stage.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (er) { } }, 120);
        return;
      }
      if (act === 'note-del') {
        var id = el.getAttribute('data-id');
        if (h) {
          h.notes = h.notes.filter(function (x) { return x.id !== id; });
          saveNow();
        }
        var box2 = root.querySelector('#wu-note-list');
        if (box2) box2.innerHTML = noteListHtml();
        var nn2 = root.querySelector('#wu-notes-n');
        if (nn2) nn2.textContent = (home() || { notes: [] }).notes.length;
        syncUI(root);
        toast('메모를 지웠어요');
        return;
      }
      if (act === 'qa-list') {
        var qb = root.querySelector('#wu-qa-list');
        if (!qb) return;
        qb.hidden = !qb.hidden;
        el.textContent = qb.hidden ? '펼치기' : '접기';
        if (!qb.hidden) qb.innerHTML = qaListHtml();
        return;
      }
      if (act === 'qa-go') {
        var qb2 = root.querySelector('#wu-qa-list');
        if (qb2) qb2.hidden = true;
        goTo(root, el.getAttribute('data-book'), num(el.getAttribute('data-page')));
        var st2 = root.querySelector('#wu-stage');
        if (st2) setTimeout(function () { try { st2.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (er) { } }, 120);
        return;
      }
      if (act === 'qa-del') {
        if (h) {
          h.qa = h.qa.filter(function (x) { return x.id !== el.getAttribute('data-id'); });
          saveNow();
        }
        var qb3 = root.querySelector('#wu-qa-list');
        if (qb3) qb3.innerHTML = qaListHtml();
        var qn = root.querySelector('#wu-qa-n');
        if (qn) qn.textContent = (home() || { qa: [] }).qa.length;
        return;
      }
      if (act === 'toggle-key') {
        var kb = root.querySelector('#wu-keybox');
        if (kb) kb.hidden = !kb.hidden;
        if (kb && !kb.hidden) { var ki = root.querySelector('#wu-key-input'); if (ki) setTimeout(function () { try { ki.focus(); } catch (er) { } }, 60); }
        return;
      }
      if (act === 'key-save') {
        var inp = root.querySelector('#wu-key-input');
        var v = inp ? inp.value.trim() : '';
        if (!v) { toast('API 키를 붙여넣어 주세요'); return; }
        if (v.length < 20) { toast('키가 짧아 보여요 · AIza… 로 시작하는 전체 키를 붙여넣어 주세요'); return; }
        if (!setKey(v)) { toast('이 브라우저에 키를 저장하지 못했습니다(저장 공간·시크릿 모드)'); return; }
        if (inp) inp.value = '';
        syncUI(root);
        toast('키를 이 기기에만 저장했어요');
        return;
      }
      if (act === 'key-del') {
        setKey('');
        var inp2 = root.querySelector('#wu-key-input');
        if (inp2) inp2.value = '';
        syncUI(root);
        toast('키를 지웠어요');
        return;
      }
      if (act === 'ask') {
        var qEl = root.querySelector('#wu-q');
        var q = qEl ? qEl.value.trim() : '';
        if (!q) { toast('질문을 먼저 적어 주세요'); if (qEl) try { qEl.focus(); } catch (er) { } return; }
        askGemini(root, q);
        return;
      }
      if (act === 'copy-gemini') {
        var q2 = (root.querySelector('#wu-q') || {}).value || '';
        var promptG = buildPrompt(q2, { includePage: !!(h && h.includePage) });
        copyText(promptG).then(function (ok) {
          if (!ok) { openPromptModal('질문 프롬프트', promptG); return; }
          toast('질문을 복사했어요 · Gemini 탭에 붙여넣으세요');
          try { global.open('https://gemini.google.com/app', '_blank', 'noopener'); } catch (er) { }
        });
        return;
      }
      if (act === 'copy-tg') {
        var q3 = (root.querySelector('#wu-q') || {}).value || '';
        var promptT = buildPrompt(q3, { includePage: true, forChat: true });
        copyText(promptT).then(function (ok) {
          if (!ok) { openPromptModal('텔레그램 방용 질문', promptT); return; }
          toast('텔레그램 방에 붙여넣어 물어보세요');
        });
        return;
      }
      if (act === 'copy-answer') {
        var qa = (home() && home().qa && home().qa[0]) || null;
        var text = qa ? qa.a : (view.lastAnswer ? view.lastAnswer.replace(/<[^>]+>/g, '') : '');
        copyText(text).then(function (ok) { toast(ok ? '답변을 복사했어요' : '복사하지 못했어요'); });
        return;
      }
      if (act === 'close-answer') {
        var an = root.querySelector('#wu-answer');
        if (an) { an.hidden = true; an.innerHTML = ''; }
        view.lastAnswer = null;
        return;
      }
    });

    /* 필기 오버레이 캔버스 — 마우스·손가락·펜 모두 pointer 이벤트로 */
    var inkCv = root.querySelector('#wu-ink');
    if (inkCv && !inkCv._wuInkBound) {
      inkCv._wuInkBound = true;
      inkCv.addEventListener('pointerdown', function (e) { inkDown(root, e); });
      inkCv.addEventListener('pointermove', function (e) { inkMove(root, e); });
      inkCv.addEventListener('pointerup', function () { inkUp(root); });
      inkCv.addEventListener('pointercancel', function () { inkUp(root); });
    }

    /* 폰에서 좌우로 밀어 페이지 넘기기 (폭 맞춤 상태에서만 · 필기 중에는 끔) */
    var tStart = null;
    sec.addEventListener('touchstart', function (e) {
      if (ink.tool !== 'view') { tStart = null; return; }
      if (e.touches.length !== 1 || !e.target.closest('#wu-stage')) { tStart = null; return; }
      tStart = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
    }, { passive: true });
    sec.addEventListener('touchend', function (e) {
      if (!tStart) return;
      var t = e.changedTouches && e.changedTouches[0];
      var s0 = tStart; tStart = null;
      if (!t || !view.fit) return;
      var dx = t.clientX - s0.x, dy = t.clientY - s0.y;
      if (Date.now() - s0.t > 800) return;
      if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
      var doc = view.docs[view.book];
      var tot = doc ? doc.numPages : bookOf(view.book).pages;
      if (dx < 0 && view.page < tot) goTo(root, null, view.page + 1);
      else if (dx > 0 && view.page > 1) goTo(root, null, view.page - 1);
    }, { passive: true });

    /* 페이지 번호 직접 입력 */
    sec.addEventListener('change', function (e) {
      var t = e.target;
      if (t && t.id === 'wu-pagein') {
        var doc = view.docs[view.book];
        var tot = doc ? doc.numPages : bookOf(view.book).pages;
        var n = clamp(num(t.value) || 1, 1, tot);
        goTo(root, null, n);
      }
      if (t && t.id === 'wu-model') {
        var h = home();
        if (h) { h.model = t.value; saveNow(); syncUI(root); toast('모델을 ' + t.value.replace('gemini-', '') + '(으)로 바꿨어요'); }
      }
      if (t && t.id === 'wu-include') {
        var h2 = home();
        if (h2) { h2.includePage = !!t.checked; saveNow(); }
      }
    });
    sec.addEventListener('keydown', function (e) {
      var t = e.target;
      if (t && t.id === 'wu-txt-in') {
        if (e.key === 'Escape') {
          e.preventDefault();
          txtCloseEditor(root);
          inkUI(root);
          txtRedraw(root);
          return;
        }
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          var ck = txtApplyEditor(root);
          txtCloseEditor(root);
          if (ck) txtSaveState();
          inkRedraw(root);
          txtRedraw(root);
          toast(ck ? 'PDF 위에 글자를 저장했어요' : '바뀐 내용이 없어요');
          return;
        }
      }
      if (t && t.id === 'wu-pagein' && e.key === 'Enter') {
        e.preventDefault();
        t.blur();
      }
      if (t && t.id === 'wu-key-input' && e.key === 'Enter') {
        e.preventDefault();
        var btn = sec.querySelector('[data-wu="key-save"]');
        if (btn) btn.click();
      }
    });
    sec.addEventListener('input', function (e) {
      var t = e.target;
      if (!t) return;
      if (t.id === 'wu-txt-in') { autosizeTa(t); return; }
      if (t.id === 'wu-memo') {
        noteSet(t.value);
        var st = sec.querySelector('#wu-memo-status');
        if (st) st.textContent = '저장 중…';
        clearTimeout(sec._memoT);
        sec._memoT = setTimeout(function () {
          saveNow();
          var s2 = sec.querySelector('#wu-memo-status');
          if (s2) s2.textContent = noteFor(view.book, view.page) ? ('저장됨 · ' + hhmm(Date.now())) : '이 페이지 메모를 지웠습니다';
          var nn = sec.querySelector('#wu-notes-n');
          if (nn) nn.textContent = (home() || { notes: [] }).notes.length;
        }, 700);
      }
    });
  }

  /* 모달(#modal-root) 안의 확인 버튼 — 화면 밖에 있어 섹션 리스너로는 닿지 않습니다 */
  if (!global._wuModalBound) {
    global._wuModalBound = true;
    document.addEventListener('click', function (e) {
      var el = e.target.closest('[data-wu]');
      if (!el) return;
      var mr = document.getElementById('modal-root');
      if (!mr || !mr.contains(el)) return;
      var act = el.getAttribute('data-wu');
      if (act === 'close-modal') { e.preventDefault(); closeAnyModal(); return; }
      if (act === 'ink-clear-yes') {
        e.preventDefault();
        inkClearYes(document.getElementById('screen-exam'));
        return;
      }
    });
  }

  /* ---------- mount ---------- */
  /* PDF 캔버스가 늦게 그려지거나 화면이 다시 그려져서 필기·글자 층이 비어 있으면 다시 맞춥니다 */
  function inkEnsure(root) {
    if (!root) return;
    var pdf = root.querySelector('#wu-canvas');
    var cv = root.querySelector('#wu-ink');
    if (!pdf || !cv) return;
    var pw = parseFloat(pdf.style.width) || pdf.clientWidth || 0;
    var ph = parseFloat(pdf.style.height) || pdf.clientHeight || 0;
    if (!pw || !ph) return;
    var cw = parseFloat(cv.style.width) || 0, ch = parseFloat(cv.style.height) || 0;
    if (Math.abs(cw - pw) > 1 || Math.abs(ch - ph) > 1) inkRedraw(root);
  }

  function mount(screenEl) {
    if (!screenEl) return;
    var root = screenEl.querySelector('#wu-section') ? screenEl : null;
    if (!root) return;
    syncFromHome();
    bind(root);
    syncUI(root);
    inkUI(root);
    showPage(root);
    /* PDF가 늦게 그려지는 경우·화면이 다시 그려지는 경우에도 필기 층이 PDF 캔버스와 같은 크기로 겹치게 */
    setTimeout(function () { inkEnsure(root); }, 400);
    setTimeout(function () { inkEnsure(root); }, 1400);
    try {
      if (root._wuRO) { root._wuRO.disconnect(); root._wuRO = null; }
      if (global.ResizeObserver) {
        var pdf = root.querySelector('#wu-canvas');
        if (pdf) {
          root._wuRO = new ResizeObserver(function () { inkEnsure(root); });
          root._wuRO.observe(pdf);
        }
      }
    } catch (e) { }
  }

  /* 창 크기가 바뀌면 폭 맞춤 페이지를 다시 그립니다 */
  var rzT = null;
  function onResize() {
    clearTimeout(rzT);
    rzT = setTimeout(function () {
      var sec = document.getElementById('wu-section');
      if (!sec || !sec.offsetParent) return;
      var screenEl = document.getElementById('screen-exam');
      if (view.fit && screenEl) showPage(screenEl);
    }, 260);
  }
  global.addEventListener('resize', onResize);
  global.addEventListener('orientationchange', onResize);

  global.CAREER_WARMUP = {
    html: html,
    mount: mount,
    openBook: openBook,
    books: BOOKS
  };
})(window);
