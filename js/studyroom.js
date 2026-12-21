/* ============================================================================
   공부방 — S펜 필기 노트 · PDF 주석 · AI 질문/메모 (v20261220a)
   - 왼쪽: AI 질문 · 메모 · Q&A 노트 (필기 탭 warmupStudy.qa · notes 와 같은 저장소를 공유)
   - 오른쪽: S펜 필기 캔버스(무지/모눈/줄노트) + PDF 주석 모드
   - Pointer Events(pointerType==='pen')의 압력(e.pressure)으로 선 굵기 변화
   - 팜리젝션: 기본 켜짐(손가락·손바닥 터치는 그리지 않고 스크롤), 끄면 손가락으로도 그리기
   - 저장: Store.state.common.studyRoom (기존 career.state.v1 · Supabase · JSON 백업에 함께 저장)
   - 좌표는 0~1 비율 → 화면 크기·기기가 달라도 같은 자리에 그려집니다
   - Gemini API 키는 이 기기 localStorage('career.gemini.key')에만 저장(코드·서버 전송 없음)
   ========================================================================== */
(function (global) {
  'use strict';

  var PDFJS_VER = '3.11.174';
  var CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/' + PDFJS_VER + '/';
  var KEY_LS = 'career.gemini.key';
  var SPLIT_LS = 'career.study.split';

  var FALLBACK_BOOKS = [
    { id: 'vol1', title: '코라드 심화교재 1권 · 재무회계', short: '1권 · 재무회계', tag: '전공', file: 'docs/korad-vol1-financial-accounting.pdf', pages: 35 },
    { id: 'vol2', title: '코라드 심화교재 2권 · 원가관리회계·세무', short: '2권 · 원가관리·세무', tag: '전공', file: 'docs/korad-vol2-cost-tax.pdf', pages: 32 },
    { id: 'vol3', title: '코라드 심화교재 3권 · 재무관리·투자', short: '3권 · 재무관리·투자', tag: '전공', file: 'docs/korad-vol3-finance-investment.pdf', pages: 35 },
    { id: 'vol4', title: '코라드 심화교재 4권 · NCS 완성편', short: '4권 · NCS 완성편', tag: 'NCS', file: 'docs/korad-vol4-ncs-complete.pdf', pages: 106 },
    { id: 'vol5', title: '코라드 심화교재 5권 · 기출함정 만점체크북', short: '5권 · 기출함정 체크북', tag: '점검', file: 'docs/korad-vol5-exam-traps-checkbook.pdf', pages: 72 },
    { id: 'plan', title: '코라드 재무금융 만점 세분화 계획 (2026-12-20)', short: '계획 · 만점 세분화', tag: '계획', file: 'docs/korad-perfect-score-plan.pdf', pages: 7 },
    { id: 'breakdown', title: '코라드 재무금융 필기 과목별 세분화 v2', short: '계획 · 과목별 세분화 v2', tag: '계획', file: 'docs/korad-study-breakdown-v2.pdf', pages: 4 }
  ];
  var MODELS = [
    { v: 'gemini-2.5-flash', l: 'flash · 빠른 답변' },
    { v: 'gemini-2.5-pro', l: 'pro · 정밀 답변' }
  ];
  var PEN_COLORS = ['#1F2A44', '#C0392B', '#2B6CD4', '#1F8A5B'];
  var HL_COLORS = ['#FFD54A', '#FF9EC4', '#8FE3C0', '#9CC8FF'];
  var WIDTHS = { thin: { pen: 0.0032, hl: 0.018 }, med: { pen: 0.0052, hl: 0.028 }, thick: { pen: 0.0085, hl: 0.042 } };
  var SPLIT_DEFAULT = 42;

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function icon(id) { return '<svg class="ic" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function uid(p) { return (p || 'sr') + Math.random().toString(36).slice(2, 9); }
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function round3(v) { return Math.round(v * 1000) / 1000; }
  function bgLabel(k) { return k === 'plain' ? '무지' : (k === 'lined' ? '줄노트' : '모눈'); }

  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(t._srTm);
    t._srTm = setTimeout(function () { t.classList.remove('on'); }, 2400);
  }

  /* ---------- 모듈 상태 ---------- */
  var view = {
    pane: 'write', tool: 'pen', color: PEN_COLORS[0], hlColor: HL_COLORS[0], size: 'med', palm: true,
    q: '', lastAnswer: '', lastNoteId: '', drawing: null, activePenId: null,
    undo: {}, docs: {}, docP: {}, textP: {}, textCache: {}, token: 0, busy: false,
    paperW: 0, paperH: 0, dpr: 1, roTm: null, memoTm: null, dragPct: 0, pdfTask: null, pdfP: null, migrated: false
  };

  function books() {
    var b = global.CAREER_WARMUP && global.CAREER_WARMUP.books;
    return (b && b.length) ? b : FALLBACK_BOOKS;
  }
  function bookOf(id) { return books().filter(function (b) { return b.id === id; })[0] || books()[0]; }

  function getKey() { try { return localStorage.getItem(KEY_LS) || ''; } catch (e) { return ''; } }
  function setKey(k) { try { localStorage.setItem(KEY_LS, k); } catch (e) { } }
  function delKey() { try { localStorage.removeItem(KEY_LS); } catch (e) { } }

  /* ---------- 저장소 ---------- */
  function home() { return (global.Store && global.Store.state && global.Store.state.common) || null; }
  function warm() {
    var c = home();
    if (!c) return { book: books()[0].id, pages: {}, notes: [], qa: [], draws: {}, texts: {} };
    if (!c.warmupStudy || typeof c.warmupStudy !== 'object') c.warmupStudy = { book: books()[0].id, pages: {}, notes: [], qa: [], draws: {}, texts: {} };
    var w = c.warmupStudy;
    if (!Array.isArray(w.notes)) w.notes = [];
    if (!Array.isArray(w.qa)) w.qa = [];
    return w;
  }
  function sr() {
    var c = home();
    if (!c) return { notes: [], activeId: '' };
    if (!c.studyRoom || typeof c.studyRoom !== 'object') c.studyRoom = { notes: [], activeId: '' };
    var s = c.studyRoom;
    if (!Array.isArray(s.notes)) s.notes = [];
    s.notes.forEach(normNote);
    if (!s.notes.length) { var n0 = newNote(); s.notes.push(n0); s.activeId = n0.id; }
    if (!s.notes.some(function (x) { return x.id === s.activeId; })) s.activeId = s.notes[0].id;
    return s;
  }
  function normNote(n) {
    if (!n.id) n.id = uid('sr');
    if (!n.date) n.date = ymd();
    if (typeof n.unit !== 'string') n.unit = '';
    if (n.mode !== 'pdf' && n.mode !== 'note') n.mode = 'pdf';
    if (['plain', 'grid', 'lined'].indexOf(n.bg) < 0) n.bg = 'grid';
    if (typeof n.memo !== 'string') n.memo = '';
    if (!Array.isArray(n.pages) || !n.pages.length) n.pages = [{ id: uid('pg'), strokes: [] }];
    n.pages.forEach(function (pg) { if (!pg.id) pg.id = uid('pg'); if (!Array.isArray(pg.strokes)) pg.strokes = []; });
    n.cur = clamp(Math.round(num(n.cur) || 0), 0, n.pages.length - 1);
    if (!n.pdf || typeof n.pdf !== 'object') n.pdf = { book: books()[0].id, page: 1, marks: {} };
    if (!bookOf(n.pdf.book)) n.pdf.book = books()[0].id;
    n.pdf.page = Math.max(1, Math.round(num(n.pdf.page) || 1));
    if (!n.pdf.marks || typeof n.pdf.marks !== 'object') n.pdf.marks = {};
    return n;
  }
  function newNote() {
    return {
      id: uid('sr'), date: ymd(), unit: '', bg: 'grid', mode: 'pdf', memo: '', cur: 0,
      pages: [{ id: uid('pg'), strokes: [] }], pdf: { book: books()[0].id, page: 1, marks: {} }, updatedAt: Date.now()
    };
  }
  function activeNote() {
    var s = sr();
    return s.notes.filter(function (n) { return n.id === s.activeId; })[0] || s.notes[0];
  }
  function save() { if (global.Store) global.Store.save(); }
  function noteCount() { return sr().notes.length; }

  function strokesRef(note, create) {
    if (note.mode === 'pdf') {
      var b = note.pdf.book || books()[0].id, p = Math.max(1, Math.round(num(note.pdf.page) || 1));
      note.pdf.marks = note.pdf.marks || {};
      if (!note.pdf.marks[b]) { if (!create) return null; note.pdf.marks[b] = {}; }
      if (!note.pdf.marks[b][p]) { if (!create) return null; note.pdf.marks[b][p] = []; }
      return note.pdf.marks[b][p];
    }
    var pg = note.pages[note.cur] || note.pages[0];
    if (!Array.isArray(pg.strokes)) { if (!create) return null; pg.strokes = []; }
    return pg.strokes;
  }
  function undoKey(note) {
    return note.id + '|' + (note.mode === 'pdf' ? ('pdf:' + note.pdf.book + ':' + (num(note.pdf.page) || 1)) : ('note:' + note.cur));
  }
  function pushUndo(key, strokes) {
    var st = view.undo[key] || (view.undo[key] = []);
    st.push(JSON.stringify(strokes));
    if (st.length > 30) st.shift();
  }
  function doUndo(key) {
    var st = view.undo[key];
    if (!st || !st.length) return false;
    var prev = st.pop();
    var arr = strokesRef(activeNote(), true);
    var data = JSON.parse(prev);
    arr.length = 0;
    for (var i = 0; i < data.length; i++) arr.push(data[i]);
    return true;
  }

  function splitPct() {
    try { var v = parseFloat(localStorage.getItem(SPLIT_LS)); if (isFinite(v)) return clamp(Math.round(v), 26, 70); } catch (e) { }
    return SPLIT_DEFAULT;
  }

  /* ---------- PDF.js ---------- */
  function loadPdfLib() {
    if (global.pdfjsLib) return Promise.resolve(global.pdfjsLib);
    if (view.libP) return view.libP;
    view.libP = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = CDN + 'pdf.min.js';
      s.onload = function () {
        if (!global.pdfjsLib) { view.libP = null; rej(new Error('PDF 라이브러리를 읽지 못했습니다')); return; }
        try { global.pdfjsLib.GlobalWorkerOptions.workerSrc = CDN + 'pdf.worker.min.js'; } catch (e) { }
        res(global.pdfjsLib);
      };
      s.onerror = function () { view.libP = null; rej(new Error('PDF.js(CDN)를 불러오지 못했습니다 · 네트워크를 확인해 주세요')); };
      document.head.appendChild(s);
    });
    return view.libP;
  }
  function loadDoc(b) {
    if (view.docs[b.id]) return Promise.resolve(view.docs[b.id]);
    if (view.docP[b.id]) return view.docP[b.id];
    view.docP[b.id] = loadPdfLib().then(function (lib) {
      return lib.getDocument({ url: b.file, cMapUrl: CDN + 'cmaps/', cMapPacked: true }).promise;
    }).then(function (doc) {
      view.docs[b.id] = doc;
      return doc;
    }).catch(function (e) { delete view.docP[b.id]; throw e; });
    return view.docP[b.id];
  }
  function totalOf(b) { return view.docs[b.id] ? view.docs[b.id].numPages : b.pages; }
  function getPageText(b, page) {
    var key = b.id + ':' + page;
    if (view.textCache[key] !== undefined) return Promise.resolve(view.textCache[key]);
    if (view.textP[key]) return view.textP[key];
    view.textP[key] = loadDoc(b).then(function (doc) {
      var p = Math.max(1, Math.min(page, doc.numPages));
      return doc.getPage(p);
    }).then(function (pg) { return pg.getTextContent(); }).then(function (tc) {
      var out = '';
      (tc.items || []).forEach(function (it) {
        out += (it.str || '') + (it.hasEOL ? '\n' : '');
      });
      out = out.split('\n').map(function (ln) { return ln.trim(); }).filter(Boolean).join('\n');
      view.textCache[key] = out;
      return out;
    }).catch(function () { view.textCache[key] = ''; return ''; });
    return view.textP[key];
  }
  function preloadText(b, page) { getPageText(b, page); }

  /* ---------- HTML ---------- */
  function metaHtml(s, n) {
    var opts = s.notes.slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    }).map(function (x) {
      return '<option value="' + esc(x.id) + '"' + (x.id === n.id ? ' selected' : '') + '>'
        + esc(String(x.date).replace(/-/g, '.')) + ' · ' + esc(x.unit || '단원 미입력') + ' · ' + (x.mode === 'pdf' ? 'PDF 주석' : '노트 필기') + '</option>';
    }).join('');
    var sp = splitPct();
    return '<div class="sr-meta-row">'
      + '<label class="sr-f"><span>노트</span><select data-sr="note-select" id="sr-note-select">' + opts + '</select></label>'
      + '<button class="btn sm primary" data-sr="note-new">' + icon('i-plus') + '새 노트</button>'
      + '<button class="btn sm" data-sr="note-del" id="sr-note-del">삭제</button>'
      + '<label class="sr-f"><span>날짜</span><input type="date" data-sr="meta-date" id="sr-meta-date" value="' + esc(n.date) + '"></label>'
      + '<label class="sr-f sr-f-grow"><span>단원 · 제목</span><input type="text" data-sr="meta-unit" id="sr-meta-unit" value="' + esc(n.unit) + '" placeholder="예: 1단원 · 회계의 기초" autocomplete="off"></label>'
      + '<span class="sr-ratio" id="sr-ratio" title="좌우 화면 비율">'
        + '<button class="sr-ratio-b' + (sp <= 36 ? ' on' : '') + '" data-sr="ratio" data-v="30">필기 넓게</button>'
        + '<button class="sr-ratio-b' + (sp > 36 && sp < 49 ? ' on' : '') + '" data-sr="ratio" data-v="42">반반</button>'
        + '<button class="sr-ratio-b' + (sp >= 49 ? ' on' : '') + '" data-sr="ratio" data-v="56">질문 넓게</button>'
      + '</span>'
      + '<span class="sr-save" id="sr-save-state"></span>'
      + '</div>';
  }

  function ctxHtml(n) {
    var chips = [];
    chips.push('<span class="chip blue">' + (n.unit ? esc(n.unit) : '단원 미입력') + '</span>');
    chips.push('<span class="chip">' + esc(String(n.date).replace(/-/g, '.')) + '</span>');
    if (n.mode === 'pdf') {
      var b = bookOf(n.pdf.book);
      chips.push('<span class="chip violet">PDF · ' + esc(b.short) + ' ' + (num(n.pdf.page) || 1) + '/' + totalOf(b) + '쪽</span>');
    } else {
      chips.push('<span class="chip green">노트 ' + (n.cur + 1) + '/' + n.pages.length + '쪽 · ' + bgLabel(n.bg) + '</span>');
    }
    return chips.join('');
  }

  function swatchHtml() {
    var hl = view.tool === 'hl';
    var cols = hl ? HL_COLORS : PEN_COLORS;
    var cur = (hl ? view.hlColor : view.color).toLowerCase();
    return cols.map(function (c) {
      return '<button type="button" class="sr-swatch' + (cur === c.toLowerCase() ? ' on' : '') + '" data-sr="color" data-c="' + c + '" style="--sw:' + c + '" aria-label="색 ' + c + '"></button>';
    }).join('');
  }

  function leftInner(n) {
    var w = warm();
    var keyOn = !!getKey();
    var model = w.model || 'gemini-2.5-flash';
    return '<div class="sr-pane-head"><div class="sr-pane-title">' + icon('i-star') + '<b>AI 질문 · 대화</b></div>'
      + '<span class="sr-ctx" id="sr-ctx">' + ctxHtml(n) + '</span></div>'
      + '<div class="sr-block">'
        + '<label class="sr-lab" for="sr-memo">이 단원 메모 <span>질문·복사에 함께 담겨요</span></label>'
        + '<textarea id="sr-memo" class="sr-textarea" rows="3" data-sr="memo" placeholder="외울 것, 헷갈린 것, 내 말로 바꾼 예시…">' + esc(n.memo || '') + '</textarea>'
        + '<div class="sr-minirow"><button type="button" class="btn sm ghost" data-sr="load-pagememo" id="sr-load-pm">' + icon('i-download') + '필기 탭 이 페이지 메모 불러오기</button>'
        + '<span class="sr-hint" id="sr-pm-state"></span></div>'
      + '</div>'
      + '<div class="sr-block">'
        + '<label class="sr-lab" for="sr-q">질문</label>'
        + '<textarea id="sr-q" class="sr-textarea" rows="3" data-sr="q" placeholder="예: 재평가모형이랑 원가모형 감가상각이 어떻게 다른지 표로 정리해 줘">' + esc(view.q || '') + '</textarea>'
        + '<div class="sr-btns">'
          + '<button type="button" class="btn primary" data-sr="ask" id="sr-ask">' + icon('i-star') + 'AI에게 바로 묻기</button>'
          + '<button type="button" class="btn" data-sr="copy-gemini">질문 복사 &amp; Gemini 열기</button>'
          + '<button type="button" class="btn" data-sr="copy-tg">피클·뮤 방용 질문 복사</button>'
        + '</div>'
        + '<div class="sr-minirow">'
          + '<button type="button" class="btn sm ghost" data-sr="q-save">' + icon('i-plus') + '질문 노트에 저장</button>'
          + '<select id="sr-model" class="sr-select" data-sr="model" aria-label="AI 모델">'
            + MODELS.map(function (m) { return '<option value="' + m.v + '"' + (m.v === model ? ' selected' : '') + '>' + esc(m.l) + '</option>'; }).join('') + '</select>'
          + '<button type="button" class="btn sm ghost" data-sr="key-toggle" id="sr-keybtn">🔑 ' + (keyOn ? 'Gemini 키 변경' : 'Gemini API 키') + '</button>'
        + '</div>'
        + '<div class="sr-keybox" id="sr-keybox" hidden>'
          + '<div class="sr-keystate" id="sr-keystate"></div>'
          + '<div class="sr-minirow"><input type="password" id="sr-key-input" class="sr-input" placeholder="AIza… (Google AI Studio 키)" autocomplete="off" spellcheck="false">'
          + '<button type="button" class="btn sm" data-sr="key-save">키 저장</button><button type="button" class="btn sm ghost" data-sr="key-del">키 삭제</button></div>'
          + '<div class="hintline">키는 이 기기 브라우저(localStorage)에만 저장되고, 공개 코드·서버로 전송되지 않아요. 키가 없어도 아래 복사 버튼으로 Gemini 웹·텔레그램 방에서 물어볼 수 있어요.</div>'
        + '</div>'
      + '</div>'
      + '<div class="sr-answer" id="sr-answer"' + (view.lastAnswer ? '' : ' hidden') + '>' + (view.lastAnswer || '') + '</div>'
      + '<div class="sr-qa">'
        + '<div class="sr-qa-head"><b>Q&amp;A 노트</b><span class="sr-hint">필기 탭과 같은 노트예요</span>'
        + '<span class="sr-qa-n"><b class="num" id="sr-qa-count">' + w.qa.length + '</b>개</span>'
        + '<button type="button" class="btn sm ghost" data-sr="qa-toggle" id="sr-qa-toggle">펼치기</button></div>'
        + '<div class="sr-qa-list" id="sr-qa-list" hidden></div>'
      + '</div>';
  }

  function toolBtn(k, label) {
    return '<button type="button" class="sr-toolb' + (view.tool === k ? ' on' : '') + '" data-sr="tool" data-tool="' + k + '">' + label + '</button>';
  }
  function sizeBtn(k, label) {
    return '<button type="button" class="sr-sizeb' + (view.size === k ? ' on' : '') + '" data-sr="size" data-v="' + k + '">' + label + '</button>';
  }
  function bgBtn(n, k) {
    return '<button type="button" class="sr-sizeb sr-bgb' + (n.bg === k ? ' on' : '') + '" data-sr="bg" data-v="' + k + '">' + bgLabel(k) + '</button>';
  }

  function rightInner(n) {
    var isPdf = n.mode === 'pdf';
    var b = bookOf(n.pdf.book);
    var tot = totalOf(b);
    var bookOpts = books().map(function (x) {
      return '<option value="' + x.id + '"' + (x.id === n.pdf.book ? ' selected' : '') + '>' + esc(x.short) + '</option>';
    }).join('');

    var ctxTools = isPdf
      ? '<span class="sr-tsep"></span><select class="sr-select" data-sr="pdf-book" aria-label="PDF 교재">' + bookOpts + '</select>'
        + '<span class="sr-pager"><button type="button" class="sr-pgb" data-sr="pdf-prev" aria-label="이전 페이지">‹</button>'
        + '<input type="number" id="sr-pdf-pagein" data-sr="pdf-pagein" class="sr-pagein" value="' + (num(n.pdf.page) || 1) + '" min="1" max="' + tot + '" inputmode="numeric" aria-label="PDF 페이지">'
        + '<span class="sr-of">/ <b id="sr-pdf-total">' + tot + '</b></span>'
        + '<button type="button" class="sr-pgb" data-sr="pdf-next" aria-label="다음 페이지">›</button></span>'
      : '<span class="sr-tsep"></span><span class="sr-bgset">배경 ' + bgBtn(n, 'plain') + bgBtn(n, 'grid') + bgBtn(n, 'lined') + '</span>';

    var pager = isPdf ? ''
      : '<span class="sr-pager"><button type="button" class="sr-pgb" data-sr="pg-prev" aria-label="이전 노트 페이지">‹</button>'
        + '<b id="sr-pg-ind">' + (n.cur + 1) + ' / ' + n.pages.length + '</b>'
        + '<button type="button" class="sr-pgb" data-sr="pg-next" aria-label="다음 노트 페이지">›</button></span>'
        + '<button type="button" class="btn sm" data-sr="pg-add">' + icon('i-plus') + '페이지 추가</button>';

    return '<div class="sr-pane-head"><div class="sr-pane-title">' + icon('i-pencil') + '<b>S펜 필기</b>'
      + '<span class="sr-modechip' + (isPdf ? ' pdf' : '') + '">' + (isPdf ? 'PDF 주석' : '백지 노트') + '</span></div>'
      + '<span class="sr-hint sr-modehint">' + (isPdf ? '지금 ' + esc(b.short) + ' · ' + (num(n.pdf.page) || 1) + '/' + tot + '쪽' : '노트 ' + (n.cur + 1) + '/' + n.pages.length + '쪽 · ' + bgLabel(n.bg)) + '</span></div>'
      + '<div class="sr-modeswitch sr-modeswitch-lg" role="group" aria-label="공부방 모드 전환">'
        + '<button type="button" class="sr-modeb sr-modeb-pdf' + (isPdf ? ' on' : '') + '" data-sr="mode" data-mode="pdf" aria-pressed="' + (isPdf ? 'true' : 'false') + '">📖 교재 PDF</button>'
        + '<button type="button" class="sr-modeb sr-modeb-note' + (!isPdf ? ' on' : '') + '" data-sr="mode" data-mode="note" aria-pressed="' + (!isPdf ? 'true' : 'false') + '">📝 노트(백지·모눈·줄)</button>'
      + '</div>'
      + '<div class="sr-tools">'
        + '<div class="sr-trow">'
          + '<span class="sr-seg">' + toolBtn('pen', '펜') + toolBtn('hl', '형광펜') + toolBtn('eraser', '지우개') + '</span>'
          + '<span class="sr-swatches" id="sr-swatches">' + swatchHtml() + '</span>'
          + '<span class="sr-sizes">' + sizeBtn('thin', '얇게') + sizeBtn('med', '보통') + sizeBtn('thick', '굵게') + '</span>'
          + ctxTools
        + '</div>'
        + '<div class="sr-trow sr-trow2">'
          + '<button type="button" class="btn sm" data-sr="undo">' + icon('i-refresh') + '되돌리기</button>'
          + '<button type="button" class="btn sm ghost" data-sr="clear">이 페이지 지우기</button>'
          + pager
          + '<label class="sr-palm" title="켜면 펜으로만 그리고 손가락 터치는 스크롤로 씁니다"><input type="checkbox" data-sr="palm" id="sr-palm"' + (view.palm ? ' checked' : '') + '><span>손바닥 터치 무시</span></label>'
          + '<span class="sr-stroke-n" id="sr-stroke-n"></span>'
        + '</div>'
      + '</div>'
      + '<div class="sr-paper-wrap" id="sr-paper-wrap">'
        + '<div class="sr-paper" id="sr-paper" data-bg="' + (isPdf ? 'plain' : n.bg) + '">'
          + '<canvas id="sr-pdf-canvas" class="sr-pdf-canvas" style="display:none"></canvas>'
          + '<canvas id="sr-ink" class="sr-ink" aria-label="S펜 필기 캔버스"></canvas>'
          + '<div class="sr-paper-msg" id="sr-paper-msg" hidden></div>'
        + '</div>'
      + '</div>'
      + '<div class="sr-paper-foot"><span id="sr-paper-info"></span><span class="sr-hint">S펜 필압 지원 · 손가락으로 그리려면 ‘손바닥 터치 무시’를 끄세요</span></div>';
  }

  function html() {
    migrateDefaultPdf();
    var s = sr();
    var n = activeNote();
    return '<div class="studyroom" id="sr-root" data-pane="' + view.pane + '">'
      + '<div class="card sr-meta" id="sr-meta">' + metaHtml(s, n) + '</div>'
      + '<div class="sr-paneswitch" role="tablist" aria-label="공부방 화면 전환">'
        + '<button type="button" class="sr-paneb' + (view.pane === 'ask' ? ' on' : '') + '" data-sr="pane" data-pane="ask">' + icon('i-star') + 'AI 질문</button>'
        + '<button type="button" class="sr-paneb' + (view.pane === 'write' ? ' on' : '') + '" data-sr="pane" data-pane="write">' + icon('i-pencil') + 'S펜 필기</button>'
      + '</div>'
      + '<div class="sr-split" id="sr-split" style="--sr-left:' + splitPct() + '%">'
        + '<section class="card sr-pane sr-left" id="sr-left-pane" aria-label="AI 질문과 메모">' + leftInner(n) + '</section>'
        + '<div class="sr-div" id="sr-div" role="separator" aria-orientation="vertical" title="드래그해서 좌우 비율 조절 (더블클릭: 처음 비율)"><span class="sr-div-grip"></span></div>'
        + '<section class="card sr-pane sr-right" id="sr-right-pane" aria-label="S펜 필기">' + rightInner(n) + '</section>'
      + '</div></div>';
  }

  /* ---------- 부분 다시 그리기 ---------- */
  function renderMeta(root) {
    var el = $('#sr-meta', root);
    if (el) el.innerHTML = metaHtml(sr(), activeNote());
  }
  function renderCtx(root) {
    var el = $('#sr-ctx', root);
    if (el) el.innerHTML = ctxHtml(activeNote());
  }
  function renderLeft(root) {
    var el = $('#sr-left-pane', root);
    if (!el) return;
    el.innerHTML = leftInner(activeNote());
    setupKeyState(root);
    renderQa(root);
  }
  function renderRight(root) {
    var el = $('#sr-right-pane', root);
    if (!el) return;
    el.innerHTML = rightInner(activeNote());
    setupPaper(root);
    updateRatioUI(root);
    flashSaved(root, '');
  }
  function renderQa(root) {
    var w = warm();
    var cnt = $('#sr-qa-count', root);
    if (cnt) cnt.textContent = w.qa.length;
    var list = $('#sr-qa-list', root);
    if (list) list.innerHTML = qaListHtml();
  }
  function updateRatioUI(root) {
    var sp = splitPct();
    var split = $('#sr-split', root);
    if (split) {
      var v = split.style.getPropertyValue('--sr-left');
      var pv = parseFloat(v);
      if (isFinite(pv) && pv) sp = pv;
    }
    $$('.sr-ratio-b', root).forEach(function (b) {
      var v = num(b.getAttribute('data-v'));
      b.classList.toggle('on', Math.abs(v - sp) <= 5);
    });
  }
  function updateStrokeN(root) {
    var note = activeNote();
    var n = (strokesRef(note, false) || []).length;
    var el = $('#sr-stroke-n', root);
    if (el) el.textContent = '획 ' + n + '개';
    var info = $('#sr-paper-info', root);
    if (info) {
      if (note.mode === 'pdf') {
        var b = bookOf(note.pdf.book);
        info.textContent = 'PDF 주석 · ' + b.short + ' ' + (num(note.pdf.page) || 1) + ' / ' + totalOf(b) + '쪽 · 획 ' + n + '개';
      } else {
        info.textContent = '노트 필기 · ' + (note.cur + 1) + ' / ' + note.pages.length + '쪽 · ' + bgLabel(note.bg) + ' · 획 ' + n + '개';
      }
    }
  }
  function flashSaved(root, txt) {
    var el = $('#sr-save-state', root);
    if (!el) return;
    el.textContent = txt === '' ? '' : (txt || '자동 저장됨');
    if (txt !== '') {
      clearTimeout(view.saveTm);
      view.saveTm = setTimeout(function () { var e2 = document.getElementById('sr-save-state'); if (e2) e2.textContent = ''; }, 1800);
    }
  }
  function updateToolUI(root) {
    var el = $('#sr-right-pane', root);
    if (!el) return;
    $$('[data-sr="tool"]', el).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tool') === view.tool); });
    $$('[data-sr="size"]', el).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-v') === view.size); });
    var sw = $('#sr-swatches', el);
    if (sw) sw.innerHTML = swatchHtml();
    var ink = $('#sr-ink', el);
    if (ink) {
      ink.style.touchAction = view.palm ? 'pan-y' : 'none';
      ink.style.cursor = view.tool === 'eraser' ? 'cell' : (view.palm ? 'default' : 'crosshair');
    }
  }
  function setupKeyState(root) {
    var st = $('#sr-keystate', root);
    var on = !!getKey();
    if (st) st.innerHTML = on ? '<span class="sr-ok">키가 저장되어 있어요</span> · 이 기기에만 보관' : '<span class="sr-warn">아직 키가 없어요</span> · 복사 버튼으로도 물어볼 수 있어요';
    var kb = $('#sr-keybtn', root);
    if (kb) kb.textContent = '🔑 ' + (on ? 'Gemini 키 변경' : 'Gemini API 키');
  }
  function qaListHtml() {
    var w = warm();
    var list = (w.qa || []).slice(0, 30);
    if (!list.length) {
      return '<div class="mini-empty" style="padding:12px 4px">아직 질문 기록이 없어요 · 질문을 적고 [AI에게 바로 묻기]로 답을 받으면 여기와 필기 탭 Q&amp;A 노트에 함께 저장돼요</div>';
    }
    return list.map(function (q) {
      var b = bookOf(q.book);
      var a = String(q.a || '').replace(/\s+/g, ' ').trim();
      return '<div class="sr-qaitem">'
        + '<div class="sr-qaitem-top"><span class="chip">' + esc(b ? b.short : (q.book || '')) + (q.page ? ' · ' + esc(q.page) + '쪽' : '') + '</span>'
        + (q.unit ? '<span class="chip blue">' + esc(q.unit) + '</span>' : '')
        + '<span class="sr-qa-date">' + esc(q.at ? ymd(new Date(q.at)).replace(/-/g, '.') : '') + '</span></div>'
        + '<div class="sr-qaq">' + esc(q.q || '') + '</div>'
        + (a ? '<details class="sr-qad"><summary>답변 보기</summary><div class="sr-qaa">' + esc(a.slice(0, 1400)) + (a.length > 1400 ? ' …' : '') + '</div></details>' : '')
        + '<div class="sr-qaitem-acts"><button type="button" class="btn sm ghost" data-sr="qa-use" data-id="' + esc(q.id) + '">질문 넣기</button>'
        + (q.a ? '<button type="button" class="btn sm ghost" data-sr="qa-copy" data-id="' + esc(q.id) + '">답변 복사</button>' : '')
        + '</div></div>';
    }).join('');
  }

  /* ---------- 캔버스 크기·그리기 ---------- */
  function sizeInk(root, cssW, cssH) {
    var paper = $('#sr-paper', root), ink = $('#sr-ink', root);
    if (!paper || !ink) return false;
    var w = cssW || paper.clientWidth, h = cssH || paper.clientHeight;
    if (!w || !h) return false;
    var dpr = Math.min(global.devicePixelRatio || 1, 2.5);
    var bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (ink.width !== bw) ink.width = bw;
    if (ink.height !== bh) ink.height = bh;
    ink.style.width = w + 'px';
    ink.style.height = h + 'px';
    ink.style.touchAction = view.palm ? 'pan-y' : 'none';
    ink.style.cursor = view.tool === 'eraser' ? 'cell' : (view.palm ? 'default' : 'crosshair');
    view.paperW = w; view.paperH = h; view.dpr = dpr;
    return true;
  }
  function inkCtx(root) {
    var ink = $('#sr-ink', root);
    if (!ink) return null;
    var ctx = ink.getContext('2d');
    var dpr = view.dpr || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }
  function strokeLineWidth(s, W, pr) {
    var base = (s.w || 0.0052) * W;
    if (s.t === 'hl') return Math.max(4, base);
    return Math.max(0.6, base * (0.45 + 0.95 * clamp(pr, 0, 1)));
  }
  function drawSeg(ctx, W, H, s, a, b) {
    var pr = (((a[2] == null ? 0.5 : a[2]) + (b[2] == null ? 0.5 : b[2])) / 2);
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = s.c || '#1F2A44';
    ctx.globalAlpha = s.t === 'hl' ? 0.32 : 1;
    ctx.lineWidth = strokeLineWidth(s, W, pr);
    ctx.beginPath(); ctx.moveTo(a[0] * W, a[1] * H); ctx.lineTo(b[0] * W, b[1] * H); ctx.stroke();
    ctx.restore();
  }
  function drawDot(ctx, W, H, s, p) {
    var r = Math.max(0.7, strokeLineWidth(s, W, p[2] == null ? 0.5 : p[2]) / 2);
    ctx.save();
    ctx.fillStyle = s.c || '#1F2A44';
    ctx.globalAlpha = s.t === 'hl' ? 0.32 : 1;
    ctx.beginPath(); ctx.arc(p[0] * W, p[1] * H, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawStroke(ctx, W, H, s) {
    var pts = s.p || [];
    if (!pts.length) return;
    if (pts.length === 1) { drawDot(ctx, W, H, s, pts[0]); return; }
    /* 형광펜은 한 번에 한 경로로 그려 겹치는 부분이 진해지지 않게 합니다 */
    if (s.t === 'hl') {
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = s.c || '#FFD54A';
      ctx.globalAlpha = 0.32;
      ctx.lineWidth = strokeLineWidth(s, W, 0.5);
      ctx.beginPath();
      ctx.moveTo(pts[0][0] * W, pts[0][1] * H);
      for (var k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0] * W, pts[k][1] * H);
      ctx.stroke();
      ctx.restore();
      return;
    }
    for (var i = 1; i < pts.length; i++) drawSeg(ctx, W, H, s, pts[i - 1], pts[i]);
  }
  function redraw(root) {
    var ink = $('#sr-ink', root);
    if (!ink) return;
    var ctx = ink.getContext('2d');
    var W = view.paperW || ink.clientWidth || 1, H = view.paperH || ink.clientHeight || 1;
    var dpr = view.dpr || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var arr = strokesRef(activeNote(), false) || [];
    for (var i = 0; i < arr.length; i++) drawStroke(ctx, W, H, arr[i]);
  }

  function ptOf(e, rect) {
    var x = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    var y = clamp((e.clientY - rect.top) / rect.height, 0, 1);
    var pr = (e.pointerType === 'pen') ? (e.pressure > 0 ? e.pressure : 0.5) : 0.5;
    return [round3(x), round3(y), round3(clamp(pr, 0, 1))];
  }

  function bindInk(root) {
    var ink = $('#sr-ink', root);
    if (!ink) return;
    ink.onpointerdown = function (e) { srDown(root, e); };
    ink.onpointermove = function (e) { srMove(root, e); };
    ink.onpointerup = function (e) { srUp(root, e); };
    ink.onpointercancel = function (e) { srUp(root, e); };
    ink.oncontextmenu = function (e) { e.preventDefault(); };
  }

  function srDown(root, e) {
    var note = activeNote();
    var type = e.pointerType || 'mouse';
    if (type === 'touch') {
      /* 팜리젝션: 손바닥·손가락 터치는 그리지 않습니다(스크롤은 그대로) */
      if (view.palm) return;
      if (view.activePenId !== null) return; /* 펜으로 쓰는 중 손 터치 무시 */
    }
    if (type === 'mouse' && e.button !== 0) return;
    if (type !== 'pen' && e.isPrimary === false) return;
    e.preventDefault();
    if (type === 'pen') view.activePenId = e.pointerId;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { }
    var rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    var p = ptOf(e, rect);
    var arr = strokesRef(note, true);
    var key = undoKey(note);
    pushUndo(key, arr);
    view.drawing = { id: e.pointerId, type: type, key: key, noteId: note.id, erase: view.tool === 'eraser' };
    if (view.tool === 'eraser') {
      eraseAt(arr, p, rect, root);
    } else {
      var isHl = view.tool === 'hl';
      var st = {
        t: isHl ? 'hl' : 'pen',
        c: isHl ? view.hlColor : view.color,
        w: (WIDTHS[view.size] || WIDTHS.med)[isHl ? 'hl' : 'pen'],
        p: [[p[0], p[1], p[2]]]
      };
      arr.push(st);
      view.drawing.stroke = st;
      view.drawing.last = p;
      redraw(root);
      updateStrokeN(root);
    }
  }

  function srMove(root, e) {
    var d = view.drawing;
    if (!d || e.pointerId !== d.id) return;
    var note = activeNote();
    if (d.noteId !== note.id) { view.drawing = null; return; }
    e.preventDefault();
    var rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    var arr = strokesRef(note, false) || [];
    if (d.erase) {
      var p0 = ptOf(e, rect);
      eraseAt(arr, p0, rect, root);
      return;
    }
    var ctx = inkCtx(root);
    if (!ctx) return;
    var evs = (e.getCoalescedEvents && e.getCoalescedEvents()) || [];
    if (!evs.length) evs = [e];
    var W = rect.width, H = rect.height;
    var startLen = d.stroke.p.length;
    for (var i = 0; i < evs.length; i++) {
      var p = ptOf(evs[i], rect);
      var prev = d.last;
      if (Math.abs(p[0] - prev[0]) < 0.0006 && Math.abs(p[1] - prev[1]) < 0.0006) continue;
      d.stroke.p.push([p[0], p[1], p[2]]);
      if (d.stroke.p.length > 6000) d.stroke.p.shift();
      d.last = p;
    }
    /* 펜은 새 조각만 바로 그려 반응을 빠르게, 형광펜은 겹침 없는 한 경로로 다시 그립니다 */
    if (d.stroke.t === 'hl') redraw(root);
    else {
      var pts = d.stroke.p;
      for (var j = Math.max(1, startLen); j < pts.length; j++) drawSeg(ctx, W, H, d.stroke, pts[j - 1], pts[j]);
    }
  }

  function srUp(root, e) {
    var d = view.drawing;
    if (!d || e.pointerId !== d.id) return;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch (err) { }
    if (d.type === 'pen') view.activePenId = null;
    view.drawing = null;
    updateStrokeN(root);
    flashSaved(root, '자동 저장됨');
    save();
  }

  function eraseAt(arr, p, rect, root) {
    if (!arr.length) return false;
    var cx = p[0] * rect.width, cy = p[1] * rect.height;
    var R = Math.max(14, Math.min(rect.width, rect.height) * 0.034);
    var removed = false;
    for (var i = arr.length - 1; i >= 0; i--) {
      var pts = arr[i].p || [];
      for (var j = 0; j < pts.length; j++) {
        var dx = pts[j][0] * rect.width - cx, dy = pts[j][1] * rect.height - cy;
        if (dx * dx + dy * dy <= R * R) { arr.splice(i, 1); removed = true; break; }
      }
    }
    if (removed) { redraw(root); updateStrokeN(root); }
    return removed;
  }

  /* ---------- PDF·노트 종이 그리기 ---------- */
  function setupPaper(root) {
    var note = activeNote();
    var paper = $('#sr-paper', root), ink = $('#sr-ink', root);
    if (!paper || !ink) return;
    var isPdf = note.mode === 'pdf';
    paper.classList.toggle('pdf', isPdf);
    paper.setAttribute('data-bg', isPdf ? 'plain' : note.bg);
    bindInk(root);
    var msg = $('#sr-paper-msg', root);
    var pm = $('#sr-pdf-canvas', root);

    if (!isPdf) {
      if (pm) pm.style.display = 'none';
      paper.style.width = ''; paper.style.height = '';
      if (msg) msg.hidden = true;
      if (sizeInk(root)) { redraw(root); updateStrokeN(root); }
      return;
    }

    var wrap = $('#sr-paper-wrap', root);
    var cssW = clamp(Math.round(wrap.clientWidth || 620), 220, 900);
    var b = bookOf(note.pdf.book);
    if (msg) { msg.hidden = false; msg.textContent = 'PDF 불러오는 중…'; }
    var token = ++view.token;
    if (view.pdfTask) { try { view.pdfTask.cancel(); } catch (e) { } view.pdfTask = null; }
    loadDoc(b).then(function (doc) {
      if (token !== view.token) return null;
      var page = clamp(Math.round(num(note.pdf.page) || 1), 1, doc.numPages);
      if (page !== num(note.pdf.page)) note.pdf.page = page;
      var tot = $('#sr-pdf-total', root);
      if (tot) tot.textContent = doc.numPages;
      var pin = $('#sr-pdf-pagein', root);
      if (pin) { pin.max = doc.numPages; pin.value = page; }
      return doc.getPage(page).then(function (pg) {
        if (token !== view.token) return null;
        var dpr = Math.min(global.devicePixelRatio || 1, 2.5);
        var vp1 = pg.getViewport({ scale: 1 });
        var scale = cssW / vp1.width;
        var vp = pg.getViewport({ scale: scale * dpr });
        if (pm) {
          /* 앞선 render()가 캔버스를 놓은 뒤에 그립니다(pdf.js: 같은 캔버스 동시 render 오류 방지) */
          var prev = view.pdfP || Promise.resolve();
          return prev.catch(function () { }).then(function () {
            if (token !== view.token) return null;
            pm.style.display = 'block';
            pm.width = Math.round(vp.width);
            pm.height = Math.round(vp.height);
            pm.style.width = cssW + 'px';
            pm.style.height = Math.round(vp.height / dpr) + 'px';
            var pctx = pm.getContext('2d');
            var task = pg.render({ canvasContext: pctx, viewport: vp });
            view.pdfTask = task;
            view.pdfP = task.promise.then(function () {
              if (view.pdfTask === task) view.pdfTask = null;
            }, function (err) {
              if (view.pdfTask === task) view.pdfTask = null;
              var nm = err && err.name;
              if (nm === 'RenderingCancelledException' || /cancel/i.test(String((err && err.message) || ''))) return null;
              throw err;
            });
            return view.pdfP.then(function () { return { h: Math.round(vp.height / dpr), w: cssW }; });
          });
        }
        return { h: Math.round(vp.height / dpr), w: cssW };
      });
    }).then(function (sz) {
      if (token !== view.token || !sz) return;
      paper.style.width = sz.w + 'px';
      paper.style.height = sz.h + 'px';
      if (sizeInk(root, sz.w, sz.h)) { redraw(root); updateStrokeN(root); }
      if (msg) msg.hidden = true;
      preloadText(b, note.pdf.page);
    }).catch(function (e) {
      if (msg) { msg.hidden = false; msg.textContent = (e && e.message) || 'PDF를 불러오지 못했어요'; }
    });
  }

  function layoutAfterResize(root) {
    if (!root) return;
    var note = activeNote();
    if (note.mode === 'pdf') { setupPaper(root); return; }
    if (sizeInk(root)) { redraw(root); updateStrokeN(root); }
  }
  function scheduleLayout() {
    clearTimeout(view.roTm);
    view.roTm = setTimeout(function () {
      var sec = document.getElementById('screen-studyroom');
      if (!sec || !sec.offsetParent) return;
      var root = sec.querySelector('#sr-root');
      if (root) layoutAfterResize(root);
    }, 220);
  }

  /* ---------- 질문 맥락 · 복사 ---------- */
  function curMemo(root) {
    var n = activeNote();
    var el = root ? $('#sr-memo', root) : null;
    return el ? String(el.value || '') : (n.memo || '');
  }
  function promptFor(root, question, forChat) {
    var note = activeNote();
    var q = String(question || '').trim();
    var memo = curMemo(root).trim();
    var strokes = (strokesRef(note, false) || []).length;
    function build(pageText) {
      var L = [];
      if (forChat) L.push('[피클·뮤에게 질문]', '');
      L.push('날짜: ' + note.date);
      L.push('단원: ' + (note.unit || '(미입력)'));
      if (note.mode === 'pdf') {
        var b = bookOf(note.pdf.book);
        L.push('모드: PDF 주석 · 교재 ' + b.title + ' (' + b.file + ') · ' + (num(note.pdf.page) || 1) + ' / ' + totalOf(b) + '쪽');
        var wm = warmupNote(note.pdf.book, note.pdf.page);
        if (wm) L.push('필기 탭 페이지 메모: ' + wm);
        if (pageText) L.push('', '[PDF 페이지 본문]', pageText.length > 4000 ? pageText.slice(0, 4000) + ' …' : pageText);
      } else {
        L.push('모드: 백지 노트 필기 · ' + (note.cur + 1) + ' / ' + note.pages.length + '쪽 · ' + bgLabel(note.bg));
      }
      L.push('이 쪽 필기: 획 ' + strokes + '개');
      if (memo) L.push('', '[작성 중인 메모]', memo);
      L.push('', '[질문]', q || '(질문을 입력해 주세요)');
      if (!forChat) L.push('', '한국어로, 공기업 필기(NCS·전공) 학습자에게 바로 쓸 수 있게 정리해 줘. 표·목록을 쓰고, 확실하지 않은 내용은 그렇다고 밝혀 줘.');
      else L.push('', '위 맥락(단원·PDF 페이지·메모)을 바탕으로 설명해 줘. 모르면 모른다고 해도 돼.');
      return L.join('\n');
    }
    if (note.mode === 'pdf') {
      var b2 = bookOf(note.pdf.book);
      var key = b2.id + ':' + (num(note.pdf.page) || 1);
      if (view.textCache[key] !== undefined) return Promise.resolve(build(view.textCache[key]));
      return getPageText(b2, note.pdf.page).then(function (t) { return build(t || ''); });
    }
    return Promise.resolve(build(''));
  }
  function warmupNote(book, page) {
    var w = warm();
    for (var i = 0; i < w.notes.length; i++) {
      if (w.notes[i].book === book && num(w.notes[i].page) === num(page)) return String(w.notes[i].text || '');
    }
    return '';
  }

  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(t).then(function () { return true; }).catch(function () { return fallbackCopy(t); });
    }
    return Promise.resolve(fallbackCopy(t));
  }
  function fallbackCopy(t) {
    try {
      var ta = document.createElement('textarea');
      ta.value = t; ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.focus(); ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  function showPromptFallback(root, title, text) {
    var box = $('#sr-answer', root);
    if (!box) return;
    box.hidden = false;
    box.innerHTML = '<div class="wu-ans-head"><span class="chip line">' + esc(title) + '</span>'
      + '<span class="wu-ans-acts"><button type="button" class="btn sm ghost" data-sr="answer-close">닫기</button></span></div>'
      + '<textarea class="sr-textarea" rows="8" readonly>' + esc(text) + '</textarea>';
    view.lastAnswer = box.innerHTML;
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

  function askAI(root) {
    var key = getKey();
    if (!key) {
      var kb = $('#sr-keybox', root);
      if (kb) kb.hidden = false;
      setupKeyState(root);
      toast('먼저 Gemini API 키를 저장해 주세요');
      var ki = $('#sr-key-input', root);
      if (ki) setTimeout(function () { try { ki.focus(); } catch (e) { } }, 60);
      return;
    }
    var qEl = $('#sr-q', root);
    var q = qEl ? String(qEl.value || '').trim() : '';
    if (!q) { toast('질문을 먼저 적어 주세요'); if (qEl) try { qEl.focus(); } catch (e) { } return; }
    if (view.busy) return;
    view.busy = true;
    var w = warm();
    var model = w.model || 'gemini-2.5-flash';
    var out = $('#sr-answer', root);
    var btn = $('#sr-ask', root);
    if (out) {
      out.hidden = false;
      out.innerHTML = '<div class="wu-ans-head"><span class="chip blue">' + esc(model) + '</span><span class="wu-time">답변을 받는 중…</span></div>'
        + '<div class="wu-ans-body wu-wait">제미나이가 단원·페이지·메모를 보고 생각하고 있어요…</div>';
    }
    if (btn) { btn.disabled = true; btn.textContent = '답변 받는 중…'; }
    var t0 = Date.now();
    var ac = ('AbortController' in global) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ac) try { ac.abort(); } catch (e) { } }, 90000);

    promptFor(root, q, false).then(function (prompt) {
      return fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: '너는 한국 공공기관(NCS·전공) 필기시험을 준비하는 학습자를 돕는 조교다. 주어진 단원·페이지 내용과 학습자 메모를 근거로 한국어로 간결하고 정확하게 설명한다. 맥락에 없는 내용은 일반 지식으로 보충하되 그 사실을 밝힌다. 확실하지 않으면 모른다고 말한다. 답은 3~8문장 또는 짧은 목록으로, 외워야 할 것은 굵게 표시한다.'
            }]
          },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.35, maxOutputTokens: 2048 }
        }),
        signal: ac ? ac.signal : undefined
      });
    }).then(function (res) {
      return res.text().then(function (txt) {
        var data = null;
        try { data = JSON.parse(txt); } catch (e) { }
        if (!res.ok) {
          var msg = (data && data.error && data.error.message) || ('요청에 실패했습니다 (' + res.status + ')');
          throw new Error(msg);
        }
        if (!data) throw new Error('응답을 이해하지 못했습니다');
        var cand = (data.candidates || [])[0];
        var parts = (cand && cand.content && cand.content.parts) || [];
        var answer = parts.map(function (p) { return p.text || ''; }).join('\n').trim();
        if (!answer) {
          var blocked = (data.promptFeedback && data.promptFeedback.blockReason) || (cand && cand.finishReason);
          throw new Error(blocked ? ('답변이 비어 있습니다 (' + blocked + ')') : '답변이 비어 있습니다');
        }
        return { answer: answer, ms: Date.now() - t0 };
      });
    }).then(function (r) {
      clearTimeout(timer);
      var secs = (r.ms / 1000).toFixed(1);
      var htmlAns = '<div class="wu-ans-head"><span class="chip blue">' + esc(model) + '</span>'
        + '<span class="wu-time">' + secs + '초</span>'
        + '<span class="wu-ans-acts"><button type="button" class="btn sm" data-sr="answer-copy">복사</button>'
        + '<button type="button" class="btn sm ghost" data-sr="answer-close">닫기</button></span></div>'
        + '<div class="wu-ans-body">' + fmtAnswer(r.answer) + '</div>';
      view.lastAnswer = htmlAns;
      var out2 = $('#sr-answer', root);
      if (out2) { out2.hidden = false; out2.innerHTML = htmlAns; }
      view.lastAnswerText = r.answer;
      /* Q&A 노트(필기 탭과 같은 저장소)에 저장 */
      var w2 = warm();
      var note = activeNote();
      w2.qa.unshift({
        id: uid('qa'),
        book: note.mode === 'pdf' ? note.pdf.book : (w2.book || books()[0].id),
        page: note.mode === 'pdf' ? (num(note.pdf.page) || 1) : (num((w2.pages || {})[w2.book || books()[0].id]) || 1),
        unit: note.unit || '',
        noteId: note.id,
        q: q, a: r.answer, model: model, at: Date.now()
      });
      if (w2.qa.length > 200) w2.qa = w2.qa.slice(0, 200);
      save();
      renderQa(root);
      flashSaved(root, 'Q&A 노트에 저장됨');
      toast('답변을 받아 Q&A 노트에 저장했어요');
    }).catch(function (e) {
      clearTimeout(timer);
      var m = (e && e.message) || '오류';
      if (ac && e && e.name === 'AbortError') m = '시간이 너무 오래 걸려 멈췄어요 · 다시 시도해 주세요';
      var out3 = $('#sr-answer', root);
      view.lastAnswer = '<div class="wu-ans-head"><span class="chip line">오류</span></div><div class="wu-ans-body wu-err">' + esc(m) + '</div>';
      if (out3) { out3.hidden = false; out3.innerHTML = view.lastAnswer; }
    }).then(function () {
      view.busy = false;
      var b2 = $('#sr-ask', root);
      if (b2) { b2.disabled = false; b2.innerHTML = icon('i-star') + 'AI에게 바로 묻기'; }
    });
  }

  /* ---------- 액션 ---------- */
  function onClick(e) {
    var el = e.target.closest ? e.target.closest('[data-sr]') : null;
    if (!el) return;
    var root = el.closest('.studyroom');
    if (!root) return;
    var act = el.getAttribute('data-sr');
    var s = sr();
    var note = activeNote();

    if (act === 'pane') {
      view.pane = el.getAttribute('data-pane') === 'ask' ? 'ask' : 'write';
      root.setAttribute('data-pane', view.pane);
      $$('.sr-paneb', root).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-pane') === view.pane); });
      if (view.pane === 'write') setTimeout(function () { setupPaper(root); }, 40);
      return;
    }
    if (act === 'ratio') {
      var v = clamp(num(el.getAttribute('data-v')), 26, 70);
      var split = $('#sr-split', root);
      if (split) split.style.setProperty('--sr-left', v + '%');
      try { localStorage.setItem(SPLIT_LS, String(v)); } catch (er) { }
      updateRatioUI(root);
      setTimeout(function () { layoutAfterResize(root); }, 60);
      return;
    }
    if (act === 'note-new') {
      var nn = newNote();
      s.notes.push(nn);
      s.activeId = nn.id;
      save();
      renderAllParts(root);
      var u = $('#sr-meta-unit', root);
      if (u) setTimeout(function () { try { u.focus(); } catch (er) { } }, 40);
      toast('새 노트를 열었어요 · 단원을 적어 보세요');
      return;
    }
    if (act === 'note-del') {
      if (el.getAttribute('data-armed') !== '1') {
        el.setAttribute('data-armed', '1');
        el.classList.add('danger');
        el.textContent = '한 번 더 누르면 삭제';
        clearTimeout(view.delTm);
        view.delTm = setTimeout(function () { var b = document.getElementById('sr-note-del'); if (b) { b.removeAttribute('data-armed'); b.classList.remove('danger'); b.textContent = '삭제'; } }, 3200);
        return;
      }
      clearTimeout(view.delTm);
      var idx = s.notes.indexOf(note);
      if (s.notes.length <= 1) {
        var fresh = newNote();
        s.notes[0] = fresh;
        s.activeId = fresh.id;
      } else {
        s.notes.splice(idx, 1);
        s.activeId = s.notes[Math.max(0, idx - 1)].id;
      }
      save();
      renderAllParts(root);
      toast('노트를 삭제했어요');
      return;
    }
    if (act === 'mode') {
      var m = el.getAttribute('data-mode') === 'pdf' ? 'pdf' : 'note';
      if (note.mode === m) return;
      note.mode = m;
      save();
      renderAllParts(root);
      return;
    }
    if (act === 'tool') { view.tool = el.getAttribute('data-tool') || 'pen'; updateToolUI(root); return; }
    if (act === 'color') {
      var c = el.getAttribute('data-c');
      if (view.tool === 'hl') view.hlColor = c; else view.color = c;
      updateToolUI(root);
      return;
    }
    if (act === 'size') { view.size = el.getAttribute('data-v') || 'med'; updateToolUI(root); return; }
    if (act === 'bg') { note.bg = el.getAttribute('data-v') || 'grid'; save(); renderRight(root); renderCtx(root); return; }
    if (act === 'undo') {
      if (doUndo(undoKey(note))) { redraw(root); updateStrokeN(root); save(); flashSaved(root, '되돌렸어요'); }
      else toast('되돌릴 내용이 없어요');
      return;
    }
    if (act === 'clear') {
      var arr = strokesRef(note, true);
      if (!arr.length) { toast('이 페이지는 비어 있어요'); return; }
      pushUndo(undoKey(note), arr);
      arr.length = 0;
      redraw(root); updateStrokeN(root); save(); flashSaved(root, '지웠어요');
      toast('이 페이지를 지웠어요 · 되돌리기로 복구할 수 있어요');
      return;
    }
    if (act === 'pg-prev' || act === 'pg-next') {
      if (note.mode !== 'note') return;
      var dir = act === 'pg-next' ? 1 : -1;
      note.cur = clamp(note.cur + dir, 0, note.pages.length - 1);
      save(); renderRight(root); renderCtx(root);
      return;
    }
    if (act === 'pg-add') {
      note.mode = 'note';
      note.pages.push({ id: uid('pg'), strokes: [] });
      note.cur = note.pages.length - 1;
      save(); renderAllParts(root);
      toast('새 페이지를 추가했어요');
      return;
    }
    if (act === 'pdf-prev' || act === 'pdf-next') {
      if (note.mode !== 'pdf') return;
      var b = bookOf(note.pdf.book);
      var tot = totalOf(b);
      applyPdfPage(root, clamp((num(note.pdf.page) || 1) + (act === 'pdf-next' ? 1 : -1), 1, tot));
      return;
    }
    if (act === 'ask') { askAI(root); return; }
    if (act === 'copy-gemini' || act === 'copy-tg') {
      var qEl = $('#sr-q', root);
      var q = qEl ? String(qEl.value || '') : '';
      var chat = act === 'copy-tg';
      promptFor(root, q, chat).then(function (p) {
        return copyText(p).then(function (ok) {
          if (!ok) { showPromptFallback(root, chat ? '텔레그램 방용 질문' : '질문 프롬프트', p); return; }
          toast(chat ? '단원·페이지·메모 맥락까지 담아 복사했어요 · 텔레그램 방에 붙여넣으세요' : '질문을 복사했어요 · Gemini 탭에 붙여넣으세요');
          if (!chat) { try { global.open('https://gemini.google.com/app', '_blank', 'noopener'); } catch (er) { } }
        });
      });
      return;
    }
    if (act === 'q-save') {
      var qEl2 = $('#sr-q', root);
      var q2 = qEl2 ? String(qEl2.value || '').trim() : '';
      if (!q2) { toast('질문을 먼저 적어 주세요'); if (qEl2) try { qEl2.focus(); } catch (er) { } return; }
      var w = warm();
      w.qa.unshift({
        id: uid('qa'),
        book: note.mode === 'pdf' ? note.pdf.book : (w.book || books()[0].id),
        page: note.mode === 'pdf' ? (num(note.pdf.page) || 1) : (num((w.pages || {})[w.book || books()[0].id]) || 1),
        unit: note.unit || '', noteId: note.id, q: q2, a: '', at: Date.now()
      });
      if (w.qa.length > 200) w.qa = w.qa.slice(0, 200);
      save(); renderQa(root); flashSaved(root, '질문을 저장했어요');
      toast('질문을 Q&A 노트에 저장했어요');
      return;
    }
    if (act === 'key-toggle') { var kb = $('#sr-keybox', root); if (kb) kb.hidden = !kb.hidden; setupKeyState(root); return; }
    if (act === 'key-save') {
      var ki = $('#sr-key-input', root);
      var k = ki ? String(ki.value || '').trim() : '';
      if (k.length < 20) { toast('키를 확인해 주세요 (AIza… 로 시작하는 긴 키)'); return; }
      setKey(k);
      if (ki) ki.value = '';
      setupKeyState(root); toast('Gemini 키를 이 기기에 저장했어요');
      return;
    }
    if (act === 'key-del') { delKey(); setupKeyState(root); toast('이 기기에 저장된 키를 지웠어요'); return; }
    if (act === 'qa-toggle') {
      var l = $('#sr-qa-list', root);
      if (!l) return;
      l.hidden = !l.hidden;
      el.textContent = l.hidden ? '펼치기' : '접기';
      if (!l.hidden) renderQa(root);
      return;
    }
    if (act === 'qa-use') {
      var id = el.getAttribute('data-id');
      var item = (warm().qa || []).filter(function (x) { return x.id === id; })[0];
      if (!item) return;
      var qb = $('#sr-q', root);
      if (qb) { qb.value = item.q || ''; view.q = qb.value; try { qb.focus(); } catch (er) { } }
      toast('질문을 입력창에 넣었어요');
      return;
    }
    if (act === 'qa-copy') {
      var id2 = el.getAttribute('data-id');
      var item2 = (warm().qa || []).filter(function (x) { return x.id === id2; })[0];
      if (!item2 || !item2.a) return;
      copyText(item2.a).then(function (ok) { toast(ok ? '답변을 복사했어요' : '복사하지 못했어요'); });
      return;
    }
    if (act === 'answer-copy') {
      var ans = (warm().qa || [])[0];
      var txt = view.lastAnswerText || (ans ? ans.a : '');
      copyText(txt).then(function (ok) { toast(ok ? '답변을 복사했어요' : '복사하지 못했어요'); });
      return;
    }
    if (act === 'answer-close') {
      var an = $('#sr-answer', root);
      if (an) { an.hidden = true; an.innerHTML = ''; }
      view.lastAnswer = '';
      return;
    }
    if (act === 'load-pagememo') {
      if (note.mode !== 'pdf') { toast('PDF 주석 모드에서 그 페이지의 필기 탭 메모를 불러올 수 있어요'); return; }
      var wm = warmupNote(note.pdf.book, note.pdf.page);
      if (!wm) { toast('필기 탭에 이 페이지 메모가 없어요'); return; }
      var memoEl = $('#sr-memo', root);
      var cur = memoEl ? String(memoEl.value || '') : (note.memo || '');
      var next = cur.trim() ? (cur.replace(/\s+$/, '') + '\n\n' + wm) : wm;
      if (memoEl) memoEl.value = next;
      note.memo = next;
      save(); flashSaved(root, '불러왔어요');
      toast('필기 탭의 이 페이지 메모를 불러왔어요');
      return;
    }
  }

  function onChange(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var root = t.closest('.studyroom');
    if (!root) return;
    var note = activeNote();
    if (t.matches('[data-sr="note-select"]')) {
      var s = sr();
      s.activeId = t.value;
      save();
      view.lastNoteId = s.activeId;
      renderAllParts(root);
      return;
    }
    if (t.matches('[data-sr="meta-date"]')) {
      note.date = t.value || ymd();
      save(); syncNoteOption(root, note); renderCtx(root);
      flashSaved(root, '저장됨');
      return;
    }
    if (t.matches('[data-sr="meta-unit"]')) {
      note.unit = String(t.value || '').trim();
      save(); syncNoteOption(root, note); renderCtx(root);
      flashSaved(root, '저장됨');
      return;
    }
    if (t.matches('[data-sr="pdf-book"]')) {
      note.pdf.book = t.value || books()[0].id;
      note.pdf.page = 1;
      save(); renderAllParts(root);
      return;
    }
    if (t.matches('[data-sr="pdf-pagein"]')) {
      var b = bookOf(note.pdf.book);
      applyPdfPage(root, clamp(Math.round(num(t.value) || 1), 1, totalOf(b)));
      return;
    }
    if (t.matches('[data-sr="model"]')) {
      var w = warm();
      w.model = t.value || 'gemini-2.5-flash';
      save();
      return;
    }
    if (t.matches('[data-sr="palm"]')) {
      view.palm = !!t.checked;
      updateToolUI(root);
      toast(view.palm ? '팜리젝션 켜짐 · 펜으로만 그려요(손가락은 스크롤)' : '팜리젝션 꺼짐 · 손가락으로도 그려져요');
      return;
    }
  }

  function onInput(e) {
    var t = e.target;
    if (!t || !t.matches) return;
    var root = t.closest ? t.closest('.studyroom') : null;
    if (!root) return;
    if (t.matches('#sr-memo')) {
      var note = activeNote();
      note.memo = String(t.value || '');
      clearTimeout(view.memoTm);
      view.memoTm = setTimeout(function () { save(); flashSaved(root, '메모 저장됨'); }, 650);
      return;
    }
    if (t.matches('#sr-q')) { view.q = String(t.value || ''); return; }
  }

  function renderAllParts(root) {
    renderMeta(root); renderLeft(root); renderCtx(root); renderRight(root);
  }
  function syncNoteOption(root, note) {
    var sel = $('#sr-note-select', root);
    if (!sel) return;
    var opt = sel.querySelector('option[value="' + note.id + '"]');
    if (opt) opt.textContent = String(note.date).replace(/-/g, '.') + ' · ' + (note.unit || '단원 미입력') + ' · ' + (note.mode === 'pdf' ? 'PDF 주석' : '노트 필기');
  }
  function applyPdfPage(root, page) {
    var note = activeNote();
    note.pdf.page = page;
    save();
    var pin = $('#sr-pdf-pagein', root);
    if (pin) pin.value = page;
    setupPaper(root);
    renderCtx(root);
    flashSaved(root, '');
  }

  /* ---------- 좌우 비율 드래그 ---------- */
  function bindDiv(root) {
    var div = $('#sr-div', root), split = $('#sr-split', root);
    if (!div || !split) return;
    div.onpointerdown = function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      try { div.setPointerCapture(e.pointerId); } catch (er) { }
      div.classList.add('drag');
      view.dragPct = 0;
      var rect = split.getBoundingClientRect();
      function move(ev) {
        var pct = clamp((ev.clientX - rect.left) / rect.width * 100, 26, 70);
        split.style.setProperty('--sr-left', pct.toFixed(1) + '%');
        view.dragPct = pct;
      }
      function up() {
        div.removeEventListener('pointermove', move);
        div.removeEventListener('pointerup', up);
        div.removeEventListener('pointercancel', up);
        div.classList.remove('drag');
        try { div.releasePointerCapture(e.pointerId); } catch (er) { }
        if (view.dragPct) {
          try { localStorage.setItem(SPLIT_LS, String(Math.round(view.dragPct))); } catch (er) { }
          updateRatioUI(root);
          layoutAfterResize(root);
        }
      }
      div.addEventListener('pointermove', move);
      div.addEventListener('pointerup', up);
      div.addEventListener('pointercancel', up);
    };
    div.ondblclick = function () {
      split.style.setProperty('--sr-left', SPLIT_DEFAULT + '%');
      try { localStorage.setItem(SPLIT_LS, String(SPLIT_DEFAULT)); } catch (er) { }
      updateRatioUI(root);
      setTimeout(function () { layoutAfterResize(root); }, 40);
    };
  }

  function bindOnce(screenEl) {
    screenEl.addEventListener('click', onClick);
    screenEl.addEventListener('change', onChange);
    screenEl.addEventListener('input', onInput);
    global.addEventListener('resize', scheduleLayout);
    global.addEventListener('orientationchange', scheduleLayout);
  }

  /* v20261220d: 공부방 기본 모드를 '백지 노트' → 'PDF 교재(주석)'로 바꿉니다.
     - 한 번만 실행(studyRoom.defaultMode === 'pdf')
     - 사용자가 실제로 쓴 적 있는 노트 모드 메모(획·메모·단원 있음)는 그대로 둡니다
     - 손대지 않은 빈 '노트'만 PDF 교재 모드(1권 1쪽)로 전환합니다 */
  function noteUntouched(n) {
    if (!n || n.mode !== 'note') return false;
    if (String(n.memo || '').trim()) return false;
    if (String(n.unit || '').trim()) return false;
    var pages = Array.isArray(n.pages) ? n.pages : [];
    for (var i = 0; i < pages.length; i++) {
      if (pages[i] && Array.isArray(pages[i].strokes) && pages[i].strokes.length) return false;
    }
    var marks = (n.pdf && n.pdf.marks) || {};
    var keys = Object.keys(marks);
    for (var k = 0; k < keys.length; k++) {
      var byPage = marks[keys[k]] || {};
      var pk = Object.keys(byPage);
      for (var j = 0; j < pk.length; j++) if (Array.isArray(byPage[pk[j]]) && byPage[pk[j]].length) return false;
    }
    return true;
  }
  function migrateDefaultPdf() {
    var c = home(); if (!c) return false;
    var s = c.studyRoom; if (!s || typeof s !== 'object') return false;
    if (s.defaultMode === 'pdf') return false;
    s.defaultMode = 'pdf';
    if (Array.isArray(s.notes)) {
      s.notes.forEach(function (n) {
        if (noteUntouched(n)) { n.mode = 'pdf'; if (n.pdf && !n.pdf.book) n.pdf.book = books()[0].id; }
      });
    }
    view.migrated = true;
    return true;
  }

  /* ---------- mount ---------- */
  function mount(screenEl) {
    if (!screenEl) return;
    var root = screenEl.querySelector('#sr-root');
    if (!root) return;
    if (!screenEl._srBound) { screenEl._srBound = true; bindOnce(screenEl); }
    var pre = home();
    var existed = !!(pre && pre.studyRoom && Array.isArray(pre.studyRoom.notes) && pre.studyRoom.notes.length);
    migrateDefaultPdf();
    sr();
    var n = activeNote();
    view.lastNoteId = n.id;
    if (!existed || view.migrated) { view.migrated = false; save(); }
    setupKeyState(root);
    bindDiv(root);
    setupPaper(root);
    renderQa(root);
    updateRatioUI(root);
    /* 좁은 화면에서 '질문' 탭으로 시작해 캔버스가 숨겨져 있었다면, 폭이 생길 때 다시 맞춤 */
    if (view.pane === 'write') setTimeout(function () { if (root.offsetParent) layoutAfterResize(root); }, 120);
  }

  global.CAREER_STUDYROOM = {
    html: html,
    mount: mount,
    _view: view
  };
})(window);
