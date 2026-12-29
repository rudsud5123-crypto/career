/* ============================================================================
   아기 성장일기 — 인생계획 탭 안의 성장 앨범 (v20261229a · Option B 둥근 매거진 그리드)
   - 2025.07 ~ 2026.12 (18개월) · 달마다 계절 파스텔 깅엄 테마 + 계절 스티커
   - 4×6 = 24칸 둥근 사진 그리드 · 칸을 누르면 이 기기의 사진을 골라 넣기 / 바꾸기 / 날짜 / 이동 / 삭제
   - ★ 사진은 IndexedDB('roadmap_baby_diary' → photos)에만 저장됩니다.
     공개 GitHub 저장소·Supabase·클라우드에는 절대 올라가지 않습니다. (0장 커밋)
   - 날짜 배지·월별 메모(키·몸무게·좋아한 것·이달의 이슈)·아기 이름은 localStorage('roadmap_baby_diary_v1')
   - A4 PDF 저장: 이번 달 / 전체 18개월 — 캔버스에 앨범 한 장을 그려 JPEG로 담고,
     자체 PDF 작성기로 바로 .pdf 파일을 내려받습니다. (외부 라이브러리·인터넷 불필요 · 오프라인 OK)
   - 인쇄: 같은 앨범 그림을 A4 한 장으로 브라우저 인쇄창에 띄웁니다.
   - 기존 로드맵 저장(career.state.v1)·동기화·다른 탭은 전혀 건드리지 않습니다.
   ========================================================================== */
(function (global) {
  'use strict';

  var META_KEY = 'roadmap_baby_diary_v1';
  var DB_NAME = 'roadmap_baby_diary';
  var STORE = 'photos';
  var FONT_DIR = 'assets/fonts/';
  var STICKER_DIR = 'assets/diary/stickers/';
  var SLOTS = 24;
  var COLS = 4, ROWS = 6;

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function rgb(a, alpha) {
    if (alpha == null) return 'rgb(' + a[0] + ',' + a[1] + ',' + a[2] + ')';
    return 'rgba(' + a[0] + ',' + a[1] + ',' + a[2] + ',' + alpha + ')';
  }

  /* ---------- 18개월 & 계절 테마 ---------- */
  var MONTHS = [];
  (function () {
    for (var y = 2025; y <= 2026; y++) {
      var a = (y === 2025 ? 7 : 1);
      for (var m = a; m <= 12; m++) MONTHS.push(y + '-' + pad2(m));
    }
  })();

  var THEMES = {
    '2025-07': { bg: [235, 243, 249], delta: [11, 9, 5], line: [198, 218, 235], dot: [146, 192, 230], accent: [74, 114, 152], stickers: ['sun', 'palm'], mood: '탄생달 · 처음 만난 날' },
    '2025-08': { bg: [232, 246, 240], delta: [12, 6, 10], line: [192, 224, 210], dot: [132, 200, 172], accent: [64, 126, 104], stickers: ['watermelon', 'icecream'], mood: '생후 1개월 · 여름' },
    '2025-09': { bg: [249, 244, 228], delta: [5, 7, 13], line: [232, 220, 186], dot: [232, 198, 120], accent: [152, 118, 58], stickers: ['maple', 'acorn'], mood: '생후 2개월 · 가을 시작' },
    '2025-10': { bg: [251, 238, 229], delta: [4, 10, 12], line: [236, 206, 188], dot: [234, 168, 136], accent: [158, 96, 72], stickers: ['leaves', 'pumpkin'], mood: '생후 3개월 · 백일 무렵' },
    '2025-11': { bg: [242, 237, 249], delta: [9, 11, 5], line: [214, 202, 232], dot: [186, 160, 220], accent: [110, 86, 148], stickers: ['snowflake', 'mitten'], mood: '생후 4개월 · 초겨울' },
    '2025-12': { bg: [250, 235, 239], delta: [5, 12, 10], line: [236, 198, 208], dot: [232, 154, 172], accent: [162, 82, 104], stickers: ['tree', 'snowman'], mood: '생후 5개월 · 첫 크리스마스' },
    '2026-01': { bg: [231, 241, 250], delta: [10, 6, 3], line: [192, 214, 236], dot: [138, 186, 232], accent: [72, 116, 160], stickers: ['snowman', 'snowflake'], mood: '생후 6개월 · 새해' },
    '2026-02': { bg: [252, 241, 244], delta: [3, 8, 6], line: [238, 206, 216], dot: [236, 166, 186], accent: [164, 94, 116], stickers: ['mitten', 'bear'], mood: '생후 7개월 · 겨울 끝' },
    '2026-03': { bg: [250, 247, 230], delta: [5, 7, 12], line: [230, 224, 186], dot: [222, 206, 120], accent: [128, 112, 52], stickers: ['chick', 'bunny'], mood: '생후 8개월 · 봄이 와요' },
    '2026-04': { bg: [252, 240, 246], delta: [3, 9, 5], line: [238, 204, 220], dot: [236, 160, 190], accent: [162, 86, 120], stickers: ['strawberry', 'rainbow'], mood: '생후 9개월 · 꽃 피는 계절' },
    '2026-05': { bg: [235, 247, 238], delta: [5, 8, 12], line: [196, 226, 204], dot: [136, 202, 164], accent: [64, 124, 92], stickers: ['bunny', 'balloon'], mood: '생후 10개월 · 초록이 자라는' },
    '2026-06': { bg: [232, 246, 247], delta: [8, 6, 8], line: [190, 222, 224], dot: [128, 198, 202], accent: [56, 118, 128], stickers: ['watermelon', 'icecream'], mood: '생후 11개월 · 여름' },
    '2026-07': { bg: [235, 243, 249], delta: [11, 9, 5], line: [198, 218, 235], dot: [146, 192, 230], accent: [74, 114, 152], stickers: ['sun', 'palm'], mood: '돌 · 생후 12개월 · 여름' },
    '2026-08': { bg: [232, 246, 240], delta: [12, 6, 10], line: [192, 224, 210], dot: [132, 200, 172], accent: [64, 126, 104], stickers: ['watermelon', 'icecream'], mood: '생후 13개월 · 여름 끝' },
    '2026-09': { bg: [249, 244, 228], delta: [5, 7, 13], line: [232, 220, 186], dot: [232, 198, 120], accent: [152, 118, 58], stickers: ['maple', 'acorn'], mood: '생후 14개월 · 가을' },
    '2026-10': { bg: [251, 238, 229], delta: [4, 10, 12], line: [236, 206, 188], dot: [234, 168, 136], accent: [158, 96, 72], stickers: ['leaves', 'pumpkin'], mood: '생후 15개월 · 단풍' },
    '2026-11': { bg: [242, 237, 249], delta: [9, 11, 5], line: [214, 202, 232], dot: [186, 160, 220], accent: [110, 86, 148], stickers: ['snowflake', 'mitten'], mood: '생후 16개월 · 초겨울' },
    '2026-12': { bg: [250, 235, 239], delta: [5, 12, 10], line: [236, 198, 208], dot: [232, 154, 172], accent: [162, 82, 104], stickers: ['tree', 'snowman'], mood: '생후 17개월 · 두 번째 크리스마스' }
  };
  function themeOf(ym) { return THEMES[ym] || THEMES[MONTHS[0]]; }

  /* ---------- 메타(localStorage) ---------- */
  function emptyMeta() { return { version: 1, babyName: '', ym: MONTHS[0], months: {} }; }
  function readMeta() {
    var m = null;
    try { m = JSON.parse(localStorage.getItem(META_KEY) || 'null'); } catch (e) { m = null; }
    if (!m || typeof m !== 'object') m = emptyMeta();
    m.version = 1;
    m.babyName = String(m.babyName || '').slice(0, 16);
    if (MONTHS.indexOf(m.ym) < 0) m.ym = MONTHS[0];
    if (!m.months || typeof m.months !== 'object') m.months = {};
    return m;
  }
  var _meta = null;
  function meta() { if (!_meta) _meta = readMeta(); return _meta; }
  function saveMeta() {
    try { localStorage.setItem(META_KEY, JSON.stringify(meta())); } catch (e) { }
  }
  function monthMeta(ym) {
    var m = meta();
    if (!m.months[ym] || typeof m.months[ym] !== 'object') m.months[ym] = { dates: {}, memo: {} };
    var mm = m.months[ym];
    if (!mm.dates || typeof mm.dates !== 'object') mm.dates = {};
    if (!mm.memo || typeof mm.memo !== 'object') mm.memo = {};
    ['height', 'weight', 'likes', 'issues'].forEach(function (k) { if (mm.memo[k] == null) mm.memo[k] = ''; });
    return mm;
  }
  function curYm() { return meta().ym; }

  /* ---------- IndexedDB (이 기기 전용 사진 보관함) ---------- */
  var dbPromise = null;
  var memStore = {}; /* IndexedDB를 쓸 수 없을 때만 쓰는 이번 세션 임시 보관 */
  var idbFailed = false;

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!global.indexedDB) { reject(new Error('no-idb')); return; }
      var req;
      try { req = global.indexedDB.open(DB_NAME, 1); } catch (e) { reject(e); return; }
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          var st = db.createObjectStore(STORE, { keyPath: 'id' });
          st.createIndex('ym', 'ym', { unique: false });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('idb-error')); };
      req.onblocked = function () { reject(new Error('idb-blocked')); };
    });
    return dbPromise;
  }
  function recId(ym, slot) { return ym + ':' + slot; }

  function dbMonth(ym) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var out = {};
        var t = db.transaction(STORE, 'readonly');
        var st = t.objectStore(STORE);
        var rq;
        try {
          rq = st.index('ym').openCursor(IDBKeyRange.only(ym));
        } catch (e) {
          rq = st.openCursor();
        }
        rq.onsuccess = function () {
          var c = rq.result;
          if (c) {
            if (c.value && c.value.ym === ym) out[c.value.slot] = c.value;
            c.continue();
          }
        };
        t.oncomplete = function () { resolve(out); };
        t.onerror = function () { reject(t.error || new Error('idb-read')); };
      });
    });
  }
  function dbGet(id) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var t = db.transaction(STORE, 'readonly');
        var rq = t.objectStore(STORE).get(id);
        rq.onsuccess = function () { resolve(rq.result || null); };
        t.onerror = function () { reject(t.error); };
      });
    });
  }
  function dbPut(rec) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var t = db.transaction(STORE, 'readwrite');
        t.objectStore(STORE).put(rec);
        t.oncomplete = function () { resolve(true); };
        t.onerror = function () { reject(t.error); };
      });
    });
  }
  function dbDel(id) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var t = db.transaction(STORE, 'readwrite');
        t.objectStore(STORE).delete(id);
        t.oncomplete = function () { resolve(true); };
        t.onerror = function () { reject(t.error); };
      });
    });
  }
  function noteIdbFail() {
    if (idbFailed) return;
    idbFailed = true;
    var el = document.getElementById('bd-note');
    if (el) el.textContent = '⚠ 이 브라우저에서는 기기 보관함(IndexedDB)을 열 수 없어, 사진이 이번 화면에서만 임시로 보여요. 사생활 보호 모드가 아니라면 다시 열어 주세요.';
  }
  function getMonthSafe(ym) {
    return dbMonth(ym).catch(function () {
      noteIdbFail();
      var o = {};
      Object.keys(memStore).forEach(function (id) { var r = memStore[id]; if (r && r.ym === ym) o[r.slot] = r; });
      return o;
    });
  }
  function getSafe(id) {
    return dbGet(id).catch(function () { return memStore[id] || null; });
  }
  function putSafe(rec) {
    return dbPut(rec).catch(function (e) {
      if (e && /quota/i.test(String(e.name || '') + String(e.message || ''))) {
        diaryToast('기기 저장 공간이 부족해요 · 기기 공간을 비우거나 사진 수를 줄여 주세요');
      } else {
        noteIdbFail();
      }
      memStore[rec.id] = rec;
      return true;
    });
  }
  function delSafe(id) {
    delete memStore[id];
    return dbDel(id).catch(function () { return true; });
  }

  /* ---------- 사진 읽기·줄이기·EXIF 날짜 ---------- */
  function exifDate(buf) {
    try {
      var v = new DataView(buf);
      if (v.byteLength < 4 || v.getUint16(0) !== 0xFFD8) return '';
      var off = 2;
      while (off + 4 <= v.byteLength) {
        if (v.getUint8(off) !== 0xFF) break;
        var marker = v.getUint8(off + 1);
        if (marker === 0xDA) break;
        if (marker === 0xD8 || (marker >= 0xD0 && marker <= 0xD7)) { off += 2; continue; }
        if (marker === 0xE1) {
          var len = v.getUint16(off + 2);
          var s = off + 4;
          if (v.getUint32(s) === 0x45786966 && v.getUint16(s + 4) === 0) {
            var tiff = s + 6;
            var le = v.getUint16(tiff) === 0x4949;
            function u16(p) { return v.getUint16(p, le); }
            function u32(p) { return v.getUint32(p, le); }
            if (u16(tiff + 2) !== 42) return '';
            var ifd0 = tiff + u32(tiff + 4);
            var n = u16(ifd0), ptr = 0, i;
            for (i = 0; i < n; i++) {
              var e = ifd0 + 2 + i * 12;
              if (u16(e) === 0x8769) { ptr = tiff + u32(e + 8); break; }
            }
            if (!ptr) return '';
            var en = u16(ptr);
            for (i = 0; i < en; i++) {
              var e2 = ptr + 2 + i * 12;
              if (u16(e2) === 0x9003) {
                var count = u32(e2 + 4);
                var p = tiff + u32(e2 + 8);
                var str = '';
                for (var k = 0; k < count - 1 && p + k < v.byteLength; k++) {
                  var ch = v.getUint8(p + k);
                  if (!ch) break;
                  str += String.fromCharCode(ch);
                }
                var m = str.match(/^(\d{4}):(\d{2}):(\d{2})/);
                if (m) return m[1] + '-' + m[2] + '-' + m[3];
              }
            }
          }
          return '';
        }
        var l2 = v.getUint16(off + 2);
        if (!l2) break;
        off += 2 + l2;
      }
    } catch (e) { }
    return '';
  }

  function compressFile(file, cb) {
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      try {
        var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
        var max = 1100;
        var sc = Math.min(1, max / Math.max(w, h));
        var cw = Math.max(1, Math.round(w * sc)), ch = Math.max(1, Math.round(h * sc));
        var cv = document.createElement('canvas');
        cv.width = cw; cv.height = ch;
        var cx = cv.getContext('2d');
        cx.imageSmoothingQuality = 'high';
        cx.drawImage(img, 0, 0, cw, ch);
        var data = cv.toDataURL('image/jpeg', 0.84);
        URL.revokeObjectURL(url);
        cb(null, data);
      } catch (e) { URL.revokeObjectURL(url); cb(e); }
    };
    img.onerror = function () { URL.revokeObjectURL(url); cb(new Error('이 사진을 열지 못했어요 (JPG·PNG로 다시 골라 주세요)')); };
    img.src = url;
  }

  /* ---------- 표시 도우미 ---------- */
  function fmtYm(ym) { return String(ym || '').replace('-', '.'); }
  function badgeDate(d) {
    var m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return '';
    return "'" + m[1].slice(2) + '.' + m[2] + '.' + m[3];
  }
  function monthLabel(ym) {
    var y = ym.slice(0, 4), m = ym.slice(5, 7);
    return y + '.' + m;
  }
  function monthsSinceStart(ym) { return MONTHS.indexOf(ym); }
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function defaultDateFor(ym) {
    var t = todayStr();
    if (t.slice(0, 7) === ym) return t;
    return ym + '-01';
  }

  function diaryToast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(t._tm);
    t._tm = setTimeout(function () { t.classList.remove('on'); }, 2300);
  }
  function setStatus(msg) {
    var el = document.getElementById('bd-status');
    if (el) el.textContent = msg || '';
  }

  /* ---------- 화면 HTML ---------- */
  function slotHtml(i) {
    return '<button type="button" class="bd-slot" data-bd="slot" data-slot="' + i + '" aria-label="' + (i + 1) + '번째 칸 · 사진 넣기">'
      + '<span class="bd-slot-in"><span class="bd-plus" aria-hidden="true">＋</span></span>'
      + '</button>';
  }

  function inner() {
    var ym = curYm();
    var th = themeOf(ym);
    var mm = monthMeta(ym);
    var idx = monthsSinceStart(ym);
    var name = meta().babyName;
    var opts = MONTHS.map(function (m) {
      var t = themeOf(m);
      return '<option value="' + m + '"' + (m === ym ? ' selected' : '') + '>' + monthLabel(m) + ' · ' + esc(t.mood.split(' · ')[0]) + '</option>';
    }).join('');
    var slots = '';
    for (var i = 0; i < SLOTS; i++) slots += slotHtml(i);
    var memo = mm.memo;
    var stL = STICKER_DIR + th.stickers[0] + '.png';
    var stR = STICKER_DIR + th.stickers[1] + '.png';

    return ''
      + '<div class="bd-top">'
      + '  <div class="bd-headtxt"><div class="bd-kicker">BABY GROWTH DIARY</div>'
      + '    <h2 class="bd-h2">아기 성장일기</h2>'
      + '    <p class="bd-sub">2025.07 ~ 2026.12 · 18개월 · 24칸 둥근 매거진 그리드 · A4 PDF</p></div>'
      + '  <div class="bd-tools">'
      + '    <button type="button" class="btn sm bd-btn" data-bd="pdf-month">📄 이번 달 A4 PDF</button>'
      + '    <button type="button" class="btn sm bd-btn" data-bd="pdf-all">📚 전체 월 PDF</button>'
      + '    <button type="button" class="btn sm bd-btn" data-bd="print">🖨 인쇄</button>'
      + '  </div>'
      + '</div>'
      + '<div class="bd-bar">'
      + '  <div class="bd-monthnav" role="group" aria-label="달 선택">'
      + '    <button type="button" class="bd-arrow" data-bd="prev" aria-label="이전 달"' + (idx <= 0 ? ' disabled' : '') + '>◀</button>'
      + '    <select class="bd-select" data-bd="month" aria-label="월 선택">' + opts + '</select>'
      + '    <button type="button" class="bd-arrow" data-bd="next" aria-label="다음 달"' + (idx >= MONTHS.length - 1 ? ' disabled' : '') + '>▶</button>'
      + '  </div>'
      + '  <label class="bd-namefield"><span>이름</span>'
      + '    <input type="text" data-bd-name maxlength="12" value="' + esc(name) + '" placeholder="아기" autocomplete="off"></label>'
      + '</div>'
      + '<div class="bd-sheet" id="bd-sheet" style="--bd-bg:' + rgb(th.bg) + ';--bd-dot:' + rgb(th.dot) + ';--bd-accent:' + rgb(th.accent) + ';--bd-line:' + rgb(th.line) + '">'
      + '  <div class="bd-ribbon">'
      + '    <img class="bd-st bd-st-l" src="' + stL + '" alt="" draggable="false">'
      + '    <div class="bd-ribbon-txt">'
      + '      <div class="bd-ribbon-title"><b id="bd-ribbon-name">' + esc((name.trim() || '아기') + ' 성장일기') + '</b>'
      + '        <span class="bd-ribbon-dot" aria-hidden="true"></span><em id="bd-ribbon-ym">' + fmtYm(ym) + '</em></div>'
      + '      <div class="bd-ribbon-sub" id="bd-ribbon-sub">' + esc(th.mood + ' · 24 cuts') + '</div>'
      + '    </div>'
      + '    <img class="bd-st bd-st-r" src="' + stR + '" alt="" draggable="false">'
      + '  </div>'
      + '  <div class="bd-grid" id="bd-grid" data-ym="' + ym + '">' + slots + '</div>'
      + '  <div class="bd-memo">'
      + '    <div class="bd-memo-line">'
      + '      <label class="bd-mf bd-mf-sm"><span>키</span><input type="text" inputmode="decimal" data-bd-memo="height" value="' + esc(memo.height) + '" placeholder="60"><i>cm</i></label>'
      + '      <label class="bd-mf bd-mf-sm"><span>몸무게</span><input type="text" inputmode="decimal" data-bd-memo="weight" value="' + esc(memo.weight) + '" placeholder="5.2"><i>kg</i></label>'
      + '      <label class="bd-mf bd-mf-likes"><span>좋아한 것</span><input type="text" data-bd-memo="likes" value="' + esc(memo.likes) + '" placeholder="웃음, 바람, 꼬까신"></label>'
      + '    </div>'
      + '    <label class="bd-mf bd-mf-issues"><span>이달의 이슈</span><textarea rows="2" data-bd-memo="issues" placeholder="이달에 있었던 일, 새로 한 것, 기억하고 싶은 순간">' + esc(memo.issues) + '</textarea></label>'
      + '  </div>'
      + '  <div class="bd-foot">Page ' + (idx + 1) + ' / ' + MONTHS.length + ' · 아기 성장일기 (' + fmtYm(ym) + ') · A4 Print Ready</div>'
      + '</div>'
      + '<div class="bd-under">'
      + '  <div class="bd-note" id="bd-note">🔒 사진과 메모는 <b>이 기기에만</b> 저장돼요. 공개 저장소·클라우드에는 올라가지 않아요. (사진은 IndexedDB · 날짜·메모는 이 브라우저)</div>'
      + '  <div class="bd-status" id="bd-status" role="status" aria-live="polite"></div>'
      + '</div>'
      + '<input type="file" id="bd-file" accept="image/*" hidden>';
  }

  function html() {
    return '<section class="section bd-section" id="life-diary" aria-label="아기 성장일기">' + inner() + '</section>';
  }

  /* ---------- 사진 칸 채우기 ---------- */
  function paintSlot(el, rec, dateStr) {
    if (!el) return;
    if (rec && rec.data) {
      var bd = badgeDate(dateStr || rec.date || '');
      el.classList.add('has');
      el.innerHTML = '<img class="bd-photo" src="' + rec.data + '" alt="성장일기 사진" draggable="false">'
        + (bd ? '<span class="bd-badge">' + esc(bd) + '</span>' : '')
        + '<span class="bd-edit-hint" aria-hidden="true">✎</span>';
    } else {
      el.classList.remove('has');
      el.innerHTML = '<span class="bd-slot-in"><span class="bd-plus" aria-hidden="true">＋</span></span>';
    }
  }

  function loadPhotos() {
    var root = document.getElementById('life-diary');
    if (!root) return;
    var ym = curYm();
    getMonthSafe(ym).then(function (map) {
      var root2 = document.getElementById('life-diary');
      if (!root2) return;
      var grid = root2.querySelector('#bd-grid');
      if (!grid || grid.getAttribute('data-ym') !== ym) return;
      var mm = monthMeta(ym);
      var count = 0;
      Array.prototype.forEach.call(grid.querySelectorAll('.bd-slot'), function (el) {
        var s = parseInt(el.getAttribute('data-slot'), 10);
        var rec = map[s] || null;
        if (rec) count++;
        paintSlot(el, rec, mm.dates[s] || (rec && rec.date) || '');
      });
      var sub = root2.querySelector('#bd-ribbon-sub');
      if (sub) sub.textContent = themeOf(ym).mood + ' · ' + count + '/24 cuts';
    });
  }

  function refresh() {
    var root = document.getElementById('life-diary');
    if (!root) return;
    root.innerHTML = inner();
    loadPhotos();
  }

  /* ---------- 사진 넣기 / 시트 ---------- */
  var pendingSlot = -1;
  var sheetSlot = -1;

  function openFilePicker() {
    var inp = document.getElementById('bd-file');
    if (!inp) return;
    try { inp.value = ''; } catch (e) { }
    inp.click();
  }

  function closeSheet() {
    var w = document.getElementById('bd-sheetwrap');
    if (w) w.remove();
    sheetSlot = -1;
  }

  function openSheet(slot) {
    var ym = curYm();
    var id = recId(ym, slot);
    getSafe(id).then(function (rec) {
      var root = document.getElementById('life-diary');
      if (!root) return;
      var mm = monthMeta(ym);
      var d = mm.dates[slot] || (rec && rec.date) || defaultDateFor(ym);
      closeSheet();
      sheetSlot = slot;
      pendingSlot = slot;
      var wrap = document.createElement('div');
      wrap.className = 'bd-sheetwrap';
      wrap.id = 'bd-sheetwrap';
      wrap.innerHTML = ''
        + '<div class="bd-sheet-back" data-bd="sheet-close"></div>'
        + '<div class="bd-sheet-card" role="dialog" aria-modal="true" aria-label="사진 편집">'
        + '  <div class="bd-sheet-head"><b>사진 편집</b><span>' + (slot + 1) + '번째 칸</span>'
        + '    <button type="button" class="bd-sheet-x" data-bd="sheet-close" aria-label="닫기">✕</button></div>'
        + (rec && rec.data ? '  <div class="bd-sheet-prev"><img src="' + rec.data + '" alt="선택한 사진"></div>' : '  <div class="bd-sheet-prev bd-empty">사진이 없는 칸이에요</div>')
        + '  <label class="bd-sheet-date"><span>날짜 배지</span><input type="date" data-bd-date value="' + esc(d) + '"></label>'
        + '  <div class="bd-sheet-btns">'
        + '    <button type="button" class="bd-sbtn" data-bd="replace">🔄 사진 바꾸기</button>'
        + '    <button type="button" class="bd-sbtn" data-bd="left"' + (slot === 0 ? ' disabled' : '') + '>◀ 앞 칸으로</button>'
        + '    <button type="button" class="bd-sbtn" data-bd="right"' + (slot === SLOTS - 1 ? ' disabled' : '') + '>뒤 칸으로 ▶</button>'
        + '    <button type="button" class="bd-sbtn danger" data-bd="delete">🗑 삭제</button>'
        + '  </div>'
        + '  <button type="button" class="bd-sheet-close" data-bd="sheet-close">닫기</button>'
        + '</div>';
      document.body.appendChild(wrap);
    });
  }

  function handleFile(file) {
    if (!file || pendingSlot < 0) return;
    var ym = curYm();
    var slot = pendingSlot;
    var id = recId(ym, slot);
    setStatus('사진을 준비하는 중…');
    var bufP = (typeof file.arrayBuffer === 'function')
      ? file.arrayBuffer()
      : new Promise(function (res) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = function () { res(new ArrayBuffer(0)); }; fr.readAsArrayBuffer(file); });
    bufP.then(function (buf) {
      var ex = buf ? exifDate(buf) : '';
      compressFile(file, function (err, data) {
        if (err) { setStatus(''); diaryToast(err.message || '사진을 읽지 못했어요'); return; }
        var mm = monthMeta(ym);
        var d = ex || mm.dates[slot] || defaultDateFor(ym);
        var rec = { id: id, ym: ym, slot: slot, data: data, date: d, added: Date.now() };
        mm.dates[slot] = d;
        saveMeta();
        putSafe(rec).then(function () {
          setStatus('');
          loadPhotos();
          diaryToast('사진을 넣었어요 · 날짜·이동은 칸을 다시 눌러 주세요');
          closeSheet();
          setTimeout(function () { openSheet(slot); }, 60);
        });
      });
    }).catch(function () {
      compressFile(file, function (err, data) {
        if (err) { setStatus(''); diaryToast(err.message || '사진을 읽지 못했어요'); return; }
        var mm = monthMeta(ym);
        var d = mm.dates[slot] || defaultDateFor(ym);
        mm.dates[slot] = d; saveMeta();
        putSafe({ id: id, ym: ym, slot: slot, data: data, date: d, added: Date.now() }).then(function () {
          setStatus(''); loadPhotos(); closeSheet(); setTimeout(function () { openSheet(slot); }, 60);
        });
      });
    });
  }

  function swapSlots(a, b) {
    var ym = curYm();
    if (b < 0 || b >= SLOTS) return;
    var idA = recId(ym, a), idB = recId(ym, b);
    getSafe(idA).then(function (ra) {
      return getSafe(idB).then(function (rb) { return { ra: ra, rb: rb }; });
    }).then(function (x) {
      var mm = monthMeta(ym);
      var da = mm.dates[a], db2 = mm.dates[b];
      if (db2) mm.dates[a] = db2; else delete mm.dates[a];
      if (da) mm.dates[b] = da; else delete mm.dates[b];
      saveMeta();
      var chain = Promise.resolve();
      if (x.ra) chain = chain.then(function () { return putSafe({ id: idB, ym: ym, slot: b, data: x.ra.data, date: x.ra.date, added: x.ra.added }); });
      if (x.rb) chain = chain.then(function () { return putSafe({ id: idA, ym: ym, slot: a, data: x.rb.data, date: x.rb.date, added: x.rb.added }); });
      if (!x.ra) chain = chain.then(function () { return delSafe(idB); });
      if (!x.rb) chain = chain.then(function () { return delSafe(idA); });
      return chain.then(function () {
        closeSheet(); loadPhotos(); diaryToast('칸을 옮겼어요');
      });
    });
  }

  function deleteSlot(slot) {
    var ym = curYm();
    var mm = monthMeta(ym);
    delete mm.dates[slot];
    saveMeta();
    delSafe(recId(ym, slot)).then(function () {
      closeSheet(); loadPhotos(); diaryToast('사진을 지웠어요');
    });
  }

  /* ---------- A4 PDF · 인쇄 (캔버스 → JPEG → 자체 PDF) ---------- */
  var fontReady = null;
  function ensureFonts() {
    if (fontReady) return fontReady;
    fontReady = (function () {
      if (!document.fonts || !document.fonts.load) return Promise.resolve();
      return Promise.all([
        document.fonts.load('700 80px Gaegu'),
        document.fonts.load('400 30px Gaegu')
      ]).catch(function () { });
    })();
    return fontReady;
  }

  var imgCache = {};
  function loadImg(src) {
    if (imgCache[src]) return imgCache[src];
    imgCache[src] = new Promise(function (resolve, reject) {
      var im = new Image();
      im.onload = function () { resolve(im); };
      im.onerror = function () { reject(new Error('이미지를 열지 못했어요: ' + src)); };
      im.src = src;
    });
    return imgCache[src];
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function fillRound(ctx, x, y, w, h, r, fill, stroke, lw) {
    roundRectPath(ctx, x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
  }
  function dashedLine(ctx, x1, y, x2, color, dash, gap, lw) {
    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.setLineDash([dash, gap]);
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();
    ctx.restore();
  }
  function clipText(ctx, text, maxW) {
    text = String(text || '');
    if (!text) return '';
    if (ctx.measureText(text).width <= maxW) return text;
    var out = text;
    while (out.length > 1 && ctx.measureText(out + '…').width > maxW) out = out.slice(0, -1);
    return out + '…';
  }

  function drawSticker(ctx, im, cx, cy, h, angle) {
    var w = im.width * (h / im.height);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle * Math.PI / 180);
    ctx.drawImage(im, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  function drawCover(ctx, im, x, y, w, h, r, cyBias) {
    ctx.save();
    roundRectPath(ctx, x, y, w, h, r);
    ctx.clip();
    var iw = im.width, ih = im.height;
    var sc = Math.max(w / iw, h / ih);
    var sw = w / sc, sh = h / sc;
    var sx = (iw - sw) / 2;
    var sy = Math.max(0, Math.min(ih - sh, (ih - sh) * (cyBias == null ? 0.4 : cyBias)));
    ctx.drawImage(im, sx, sy, sw, sh, x, y, w, h);
    ctx.restore();
  }

  /* 앨범 한 달 = A4 한 장 (1240×1754 · 150dpi) */
  function renderMonthCanvas(ym, pageNo, totalPages, photos) {
    var W = 1240, H = 1754;
    var s = W / 1654;
    var th = themeOf(ym);
    var mm = monthMeta(ym);
    var name = (meta().babyName || '').trim() || '아기';
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');

    /* 1) 깅엄 배경 */
    var cell = Math.round(48 * s);
    var c0 = rgb(th.bg);
    var c1 = rgb([th.bg[0] - th.delta[0], th.bg[1] - th.delta[1], th.bg[2] - th.delta[2]]);
    var c2 = rgb([th.bg[0] - th.delta[0] * 2, th.bg[1] - th.delta[1] * 2, th.bg[2] - th.delta[2] * 2]);
    for (var gy = 0, iy = 0; gy < H; gy += cell, iy++) {
      for (var gx = 0, ix = 0; gx < W; gx += cell, ix++) {
        var odd = (ix % 2) + (iy % 2);
        ctx.fillStyle = odd === 0 ? c0 : (odd === 1 ? c1 : c2);
        ctx.fillRect(gx, gy, cell, cell);
      }
    }

    /* 2) 리본 헤더 */
    fillRound(ctx, 80 * s, 40 * s, W - 160 * s, 164 * s, 36 * s, 'rgba(255,252,245,0.96)', rgb(th.line), 4 * s);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    var fT = Math.round(88 * s);
    ctx.font = '700 ' + fT + 'px Gaegu, "NanumSquareRound", sans-serif';
    var leftTxt = name + ' 성장일기';
    var rightTxt = fmtYm(ym);
    var lw = ctx.measureText(leftTxt).width, rw = ctx.measureText(rightTxt).width;
    var gap = 46 * s;
    var x0 = W / 2 - (lw + gap + rw) / 2;
    var baseY = 104 * s;
    ctx.fillStyle = '#3A485C';
    ctx.fillText(leftTxt, x0, baseY);
    var dxc = x0 + lw + gap / 2;
    ctx.beginPath();
    ctx.fillStyle = rgb(th.dot);
    ctx.arc(dxc, baseY, 9 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgb(th.accent);
    ctx.fillText(rightTxt, x0 + lw + gap, baseY);

    ctx.textAlign = 'center';
    ctx.font = '700 ' + Math.round(35 * s) + 'px Gaegu, "NanumSquareRound", sans-serif';
    ctx.fillStyle = '#687A8E';
    ctx.fillText(th.mood + ' · 24 cuts', W / 2, 168 * s);

    /* 3) 계절 스티커 2개 */
    var stL = imgCache[STICKER_DIR + th.stickers[0] + '.png'];
    var stR = imgCache[STICKER_DIR + th.stickers[1] + '.png'];
    if (stL) drawSticker(ctx, stL, 180 * s, 122 * s, 124 * s, -6);
    if (stR) drawSticker(ctx, stR, W - 180 * s, 122 * s, 124 * s, 6);

    /* 4) 4×6 둥근 사진 그리드 */
    var mx = 80 * s, my = 230 * s, gapX = 22 * s, gapY = 22 * s;
    var tw = (W - mx * 2 - gapX * (COLS - 1)) / COLS;
    var thh = (2004 * s - my - gapY * (ROWS - 1)) / ROWS;
    for (var i = 0; i < SLOTS; i++) {
      var r = Math.floor(i / COLS), c = i % COLS;
      var x = mx + c * (tw + gapX), y = my + r * (thh + gapY);
      var rec = photos[i];
      if (rec && rec.data) {
        var img = imgCache[rec.data];
        if (img) {
          fillRound(ctx, x - 4 * s, y - 4 * s, tw + 8 * s, thh + 8 * s, 27 * s, '#FFFDFA');
          drawCover(ctx, img, x, y, tw, thh, 24 * s, 0.4);
        } else {
          fillRound(ctx, x, y, tw, thh, 24 * s, 'rgba(255,255,255,0.55)');
        }
        var dTxt = badgeDate(mm.dates[i] || rec.date || '');
        if (dTxt) {
          ctx.font = '700 ' + Math.round(22 * s) + 'px Gaegu, "NanumSquareRound", sans-serif';
          var pw = Math.max(104 * s, ctx.measureText(dTxt).width + 24 * s), ph = 30 * s;
          var px = x + tw - pw - 10 * s, py = y + thh - ph - 10 * s;
          fillRound(ctx, px, py, pw, ph, 15 * s, 'rgba(255,252,245,0.9)');
          ctx.fillStyle = '#4C5664';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(dTxt, px + pw / 2, py + ph / 2 + 1);
        }
      } else {
        fillRound(ctx, x, y, tw, thh, 24 * s, 'rgba(255,255,255,0.46)', 'rgba(255,255,255,0.95)', 3 * s);
        ctx.font = '700 ' + Math.round(30 * s) + 'px Gaegu, sans-serif';
        ctx.fillStyle = rgb(th.dot, 0.72);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('＋', x + tw / 2, y + thh / 2);
      }
    }

    /* 5) 아래 월별 메모 상자 */
    var bx0 = 80 * s, by0 = 2036 * s, bx1 = W - 80 * s, by1 = 2266 * s;
    fillRound(ctx, bx0, by0, bx1 - bx0, by1 - by0, 28 * s, 'rgba(255,252,245,0.96)', rgb(th.line), 4 * s);
    var fLbl = Math.round(28 * s), fSm = Math.round(25 * s);
    ctx.font = '700 ' + fLbl + 'px Gaegu, "NanumSquareRound", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    var lineY = by0 + 54 * s, yLbl = by0 + 38 * s;
    var curX = bx0 + 36 * s;
    function putLbl(t, col) {
      ctx.font = '700 ' + fLbl + 'px Gaegu, "NanumSquareRound", sans-serif';
      ctx.fillStyle = col || rgb(th.accent);
      ctx.fillText(t, curX, yLbl);
      curX += ctx.measureText(t).width;
    }
    function putUnder(val, width) {
      dashedLine(ctx, curX + 6 * s, lineY, curX + width, '#BAC4D0', 8 * s, 6 * s, 2 * s);
      if (val) {
        ctx.font = '700 ' + fLbl + 'px Gaegu, "NanumSquareRound", sans-serif';
        ctx.fillStyle = '#3A485C';
        ctx.save();
        ctx.beginPath();
        ctx.rect(curX + 4 * s, yLbl - 26 * s, width - 4 * s, 44 * s);
        ctx.clip();
        ctx.fillText(clipText(ctx, val, width - 12 * s), curX + 10 * s, yLbl);
        ctx.restore();
      }
      curX += width + 10 * s;
    }
    putLbl('이달의 기록 · 키 ');
    putUnder(mm.memo.height, 116 * s);
    putLbl('cm  /  몸무게 ');
    putUnder(mm.memo.weight, 116 * s);
    putLbl('kg  /  좋아한 것 ');
    putUnder(mm.memo.likes, Math.max(120 * s, bx1 - 36 * s - curX));

    ctx.font = '700 ' + fSm + 'px Gaegu, "NanumSquareRound", sans-serif';
    ctx.fillStyle = '#748090';
    ctx.fillText('이달의 이슈 :', bx0 + 36 * s, by0 + 116 * s);
    dashedLine(ctx, bx0 + 36 * s, by0 + 148 * s, bx1 - 36 * s, '#C4CCD6', 8 * s, 6 * s, 2 * s);
    dashedLine(ctx, bx0 + 36 * s, by0 + 204 * s, bx1 - 36 * s, '#C4CCD6', 8 * s, 6 * s, 2 * s);
    if (mm.memo.issues) {
      ctx.font = '700 ' + fSm + 'px Gaegu, "NanumSquareRound", sans-serif';
      ctx.fillStyle = '#3A485C';
      var maxW = bx1 - 60 * s - (bx0 + 196 * s);
      ctx.fillText(clipText(ctx, String(mm.memo.issues).replace(/\s+/g, ' '), maxW), bx0 + 196 * s, by0 + 138 * s);
    }

    /* 6) 꼬리말 */
    ctx.font = '400 ' + Math.round(24 * s) + 'px Gaegu, "NanumSquareRound", sans-serif';
    ctx.fillStyle = '#6C7C90';
    ctx.textAlign = 'center';
    ctx.fillText('Page ' + pageNo + ' / ' + totalPages + '  ·  아기 성장일기 (' + fmtYm(ym) + ')  ·  A4 Print Ready', W / 2, H - 36 * s);
    return cv;
  }

  function dataUrlBytes(dataUrl) {
    var b64 = dataUrl.split(',')[1];
    var bin = atob(b64);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  /* 최소 PDF 작성기 — 페이지마다 JPEG 한 장(150dpi A4)을 DCTDecode XObject로 담습니다 */
  function buildPdf(pages) {
    var enc = new TextEncoder();
    var parts = [];
    var pos = 0;
    var offsets = [];
    function push(u8) { parts.push(u8); pos += u8.length; }
    function pushStr(str) { var u8 = enc.encode(str); push(u8); }
    function addObj(num, body) { offsets[num] = pos; pushStr(num + ' 0 obj\n' + body + '\nendobj\n'); }
    function addStream(num, dict, bytes) {
      offsets[num] = pos;
      pushStr(num + ' 0 obj\n' + dict + '\nstream\n');
      push(bytes);
      pushStr('\nendstream\nendobj\n');
    }
    pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    addObj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    var kids = [];
    for (var i = 0; i < pages.length; i++) kids.push((3 + i * 3) + ' 0 R');
    addObj(2, '<< /Type /Pages /Count ' + pages.length + ' /Kids [' + kids.join(' ') + '] >>');
    for (var j = 0; j < pages.length; j++) {
      var pn = 3 + j * 3, cn = 4 + j * 3, imn = 5 + j * 3, pg = pages[j];
      addObj(pn, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ' + imn + ' 0 R >> >> /Contents ' + cn + ' 0 R >>');
      var content = 'q 595.28 0 0 841.89 0 0 cm /Im0 Do Q';
      addStream(cn, '<< /Length ' + content.length + ' >>', enc.encode(content));
      addStream(imn, '<< /Type /XObject /Subtype /Image /Width ' + pg.w + ' /Height ' + pg.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + pg.jpeg.length + ' >>', pg.jpeg);
    }
    var xrefPos = pos;
    var count = 2 + pages.length * 3;
    var xref = 'xref\n0 ' + (count + 1) + '\n0000000000 65535 f \n';
    for (var k = 1; k <= count; k++) {
      var off = String(offsets[k] || 0);
      while (off.length < 10) off = '0' + off;
      xref += off + ' 00000 n \n';
    }
    xref += 'trailer\n<< /Size ' + (count + 1) + ' /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF';
    pushStr(xref);
    var total = 0;
    parts.forEach(function (p) { total += p.length; });
    var out = new Uint8Array(total), at = 0;
    parts.forEach(function (p) { out.set(p, at); at += p.length; });
    return out;
  }

  function downloadBlob(bytes, filename) {
    var blob = new Blob([bytes], { type: 'application/pdf' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { try { a.remove(); URL.revokeObjectURL(url); } catch (e) { } }, 4000);
  }

  var exporting = false;
  function exportPdf(which) {
    if (exporting) { diaryToast('PDF를 만드는 중이에요…'); return; }
    var list = which === 'all' ? MONTHS.slice() : [curYm()];
    exporting = true;
    setStatus('A4 PDF 만드는 중… 0 / ' + list.length);
    ensureFonts().then(function () {
      /* 스티커 미리 불러오기 */
      var sts = {};
      list.forEach(function (m) { themeOf(m).stickers.forEach(function (n) { sts[n] = true; }); });
      return Promise.all(Object.keys(sts).map(function (n) { return loadImg(STICKER_DIR + n + '.png').catch(function () { return null; }).then(function (im) { if (im) imgCache[STICKER_DIR + n + '.png'] = im; }); }));
    }).then(function () {
      var pages = [];
      var idx = 0;
      function step() {
        if (idx >= list.length) return Promise.resolve();
        var ym = list[idx];
        return getMonthSafe(ym).then(function (photos) {
          setStatus('A4 PDF 만드는 중… ' + (idx + 1) + ' / ' + list.length + ' (' + fmtYm(ym) + ')');
          var srcs = [];
          Object.keys(photos).forEach(function (s) { if (photos[s] && photos[s].data) srcs.push(photos[s].data); });
          return Promise.all(srcs.map(function (d) { return loadImg(d).catch(function () { return null; }).then(function (im) { if (im) imgCache[d] = im; }); })).then(function () {
            var cv = renderMonthCanvas(ym, idx + 1, list.length, photos);
            pages.push({ jpeg: dataUrlBytes(cv.toDataURL('image/jpeg', 0.86)), w: cv.width, h: cv.height });
            srcs.forEach(function (d) { delete imgCache[d]; });
            idx++;
            return new Promise(function (res) { setTimeout(res, 20); }).then(step);
          });
        });
      }
      return step().then(function () {
        var pdf = buildPdf(pages);
        var fname = which === 'all'
          ? '아기성장일기_2025.07-2026.12_A4.pdf'
          : '아기성장일기_' + fmtYm(curYm()) + '_A4.pdf';
        downloadBlob(pdf, fname);
        exporting = false;
        setStatus('A4 PDF 저장 완료 · ' + list.length + '쪽 (' + Math.round(pdf.length / 1024) + 'KB)');
        diaryToast('A4 PDF를 내려받았어요');
      });
    }).catch(function (e) {
      exporting = false;
      setStatus('');
      diaryToast('PDF를 만들지 못했어요 · ' + (e && e.message ? e.message : '오류'));
    });
  }

  function printMonth() {
    var ym = curYm();
    setStatus('인쇄 화면 준비 중…');
    ensureFonts().then(function () {
      var th = themeOf(ym);
      return Promise.all(th.stickers.map(function (n) { return loadImg(STICKER_DIR + n + '.png').catch(function () { return null; }).then(function (im) { if (im) imgCache[STICKER_DIR + n + '.png'] = im; }); }))
        .then(function () { return getMonthSafe(ym); })
        .then(function (photos) {
          var srcs = [];
          Object.keys(photos).forEach(function (s) { if (photos[s] && photos[s].data) srcs.push(photos[s].data); });
          return Promise.all(srcs.map(function (d) { return loadImg(d).catch(function () { return null; }).then(function (im) { if (im) imgCache[d] = im; }); })).then(function () {
            var cv = renderMonthCanvas(ym, MONTHS.indexOf(ym) + 1, MONTHS.length, photos);
            srcs.forEach(function (d) { delete imgCache[d]; });
            var data = cv.toDataURL('image/jpeg', 0.92);
            var f = document.createElement('iframe');
            f.setAttribute('aria-hidden', 'true');
            f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none';
            document.body.appendChild(f);
            var doc = f.contentDocument;
            doc.open();
            doc.write('<!doctype html><html><head><meta charset="utf-8"><title>아기 성장일기 ' + fmtYm(ym) + '</title><style>@page{size:A4;margin:0}html,body{margin:0;padding:0}img{width:100%;display:block}</style></head><body><img src="' + data + '"></body></html>');
            doc.close();
            setStatus('');
            setTimeout(function () {
              try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { }
              setTimeout(function () { try { f.remove(); } catch (e) { } }, 90000);
            }, 350);
          });
        });
    }).catch(function () { setStatus(''); diaryToast('인쇄 화면을 열지 못했어요'); });
  }

  /* ---------- 전역 이벤트 (한 번만 등록) ---------- */
  function getSlotFromEvent(e) {
    var el = e.target.closest ? e.target.closest('[data-bd]') : null;
    if (!el) return null;
    return el;
  }

  document.addEventListener('click', function (e) {
    var el = getSlotFromEvent(e);
    if (!el) return;
    var act = el.getAttribute('data-bd');
    if (act === 'slot') {
      var slot = parseInt(el.getAttribute('data-slot'), 10);
      if (isNaN(slot)) return;
      e.preventDefault();
      if (el.classList.contains('has')) { openSheet(slot); }
      else { pendingSlot = slot; openFilePicker(); }
      return;
    }
    if (act === 'prev' || act === 'next') {
      var i = monthsSinceStart(curYm());
      var n = act === 'prev' ? i - 1 : i + 1;
      if (n < 0 || n >= MONTHS.length) return;
      meta().ym = MONTHS[n]; saveMeta(); refresh();
      return;
    }
    if (act === 'pdf-month') { e.preventDefault(); exportPdf('month'); return; }
    if (act === 'pdf-all') { e.preventDefault(); exportPdf('all'); return; }
    if (act === 'print') { e.preventDefault(); printMonth(); return; }
    if (act === 'sheet-close') { closeSheet(); return; }
    if (act === 'replace') { e.preventDefault(); pendingSlot = sheetSlot; closeSheet(); openFilePicker(); return; }
    if (act === 'left') { if (sheetSlot > 0) swapSlots(sheetSlot, sheetSlot - 1); return; }
    if (act === 'right') { if (sheetSlot >= 0 && sheetSlot < SLOTS - 1) swapSlots(sheetSlot, sheetSlot + 1); return; }
    if (act === 'delete') {
      if (sheetSlot < 0) return;
      if (el.getAttribute('data-armed') !== '1') {
        el.setAttribute('data-armed', '1');
        el.textContent = '⚠ 한 번 더 누르면 삭제';
        return;
      }
      deleteSlot(sheetSlot);
      return;
    }
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t) return;
    if (t.id === 'bd-file') {
      var f = t.files && t.files[0];
      if (f) handleFile(f);
      return;
    }
    if (t.matches && t.matches('select[data-bd="month"]')) {
      meta().ym = t.value; saveMeta(); refresh();
      return;
    }
    if (t.matches && t.matches('input[data-bd-date]')) {
      if (sheetSlot < 0) return;
      var ym = curYm();
      var mm = monthMeta(ym);
      var d = String(t.value || '');
      if (d) mm.dates[sheetSlot] = d; else delete mm.dates[sheetSlot];
      saveMeta();
      getSafe(recId(ym, sheetSlot)).then(function (rec) {
        if (rec) { rec.date = d; putSafe(rec); }
        loadPhotos();
        diaryToast('날짜를 바꿨어요');
      });
      return;
    }
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (!t) return;
    if (t.matches && t.matches('[data-bd-memo]')) {
      var ym = curYm();
      var mm = monthMeta(ym);
      mm.memo[t.getAttribute('data-bd-memo')] = t.value;
      saveMeta();
      return;
    }
    if (t.matches && t.matches('[data-bd-name]')) {
      meta().babyName = String(t.value || '').slice(0, 16);
      saveMeta();
      var rn = document.getElementById('bd-ribbon-name');
      if (rn) rn.textContent = (meta().babyName.trim() || '아기') + ' 성장일기';
      return;
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeSheet();
  });

  function mount() {
    var root = document.getElementById('life-diary');
    if (!root) return;
    if (!root.firstElementChild) root.innerHTML = inner();
    loadPhotos();
  }

  function stats() {
    return { months: MONTHS.length, start: MONTHS[0], end: MONTHS[MONTHS.length - 1] };
  }

  global.CAREER_BABYDIARY = {
    html: html,
    mount: mount,
    stats: stats,
    months: MONTHS.slice(),
    themes: THEMES,
    /* 점검용 */
    _exportPdf: exportPdf,
    _renderMonthCanvas: renderMonthCanvas,
    _openSheet: openSheet,
    _meta: meta
  };
})(window);
