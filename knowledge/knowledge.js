/* ============================================================================
   지식도감 모드 — career 앱(진로계획·인생계획)과 지식도감(인생 지식 도감 v4.1) 연결 다리
   - 지식도감 7탭(도감·용어·위인·명작·명언·교과과정·더보기)은 원본 스크립트가 그대로 처리
   - 여기서는 ① 최상단 🚨 응급 · 재난 매뉴얼 허브(🚨 영유아 응급 가이드 | 🛡️ 재난대비 행동 매뉴얼)
            ② career 사이드바/하단 탭과의 동기화 ③ career 상단바 높이(--lk-top) 전달만 담당합니다.
   - 두 가이드 본문은 index.html에 정적으로 들어 있어 오프라인에서도 바로 열립니다.
   - 지식도감 학습 기록(localStorage의 read_·bm_ 등)은 원본 life-knowledge 앱과 같은 키를 그대로 써서
     기존 기록·백업 JSON과 호환됩니다. 로드맵 데이터(career.state.v1 등)는 건드리지 않습니다.
   ========================================================================== */
(function () {
  'use strict';
  var ROOT = document.getElementById('lk-root');
  if (!ROOT) return;

  var VIEWS = ['notes-view', 'cards-view', 'people-view', 'arts-view', 'idioms-view', 'curriculum-view', 'more-view', 'lk-emergency-view'];
  var LK_TABS = ['notes', 'cards', 'people', 'arts', 'idioms', 'curriculum', 'more'];
  var GUIDES = ['emergency', 'disaster'];
  var hub = ROOT.querySelector('#lk-emergency-view');
  var emgPanel = ROOT.querySelector('#emg-panel');
  var dsmPanel = ROOT.querySelector('#dsm-panel');
  var hubTabs = Array.from(ROOT.querySelectorAll('.emg-hub-tab'));
  var bannerBtns = Array.from(ROOT.querySelectorAll('[data-guide-open]'));
  var onGuide = false;
  var activeGuide = 'emergency';

  function normalize(m) {
    m = String(m || '');
    if (m === 'quiz') return 'cards';
    if (m === 'emergency' || m === 'disaster' || m === 'guide') return 'emergency';
    return LK_TABS.indexOf(m) >= 0 ? m : 'notes';
  }

  var lastTab = normalize(sessionStorage.getItem('lk_mode') || 'notes');
  if (lastTab === 'emergency') lastTab = 'notes';

  function notify() {
    try { document.dispatchEvent(new CustomEvent('career-lk-tab', { detail: onGuide ? 'emergency' : lastTab })); } catch (e) { }
  }

  function showOnly(id) {
    VIEWS.forEach(function (v) {
      var el = ROOT.querySelector('#' + v);
      if (el) el.hidden = v !== id;
    });
  }

  function paintGuide() {
    if (emgPanel) emgPanel.hidden = activeGuide !== 'emergency';
    if (dsmPanel) dsmPanel.hidden = activeGuide !== 'disaster';
    hubTabs.forEach(function (t) {
      var on = t.getAttribute('data-guide') === activeGuide;
      t.classList.toggle('on', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    bannerBtns.forEach(function (b) {
      var on = b.getAttribute('data-guide-open') === activeGuide;
      b.classList.toggle('cur', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function resetBanner() {
    var bn = ROOT.querySelector('#lk-emg-banner');
    if (bn) bn.classList.remove('on');
    bannerBtns.forEach(function (b) { b.classList.remove('cur'); b.setAttribute('aria-pressed', 'false'); });
  }

  /* 가이드 허브 열기 — which: 'emergency' | 'disaster' */
  function openGuide(which) {
    if (!onGuide) {
      var cur = normalize(sessionStorage.getItem('lk_mode') || lastTab);
      lastTab = cur === 'emergency' ? 'notes' : cur;
    }
    onGuide = true;
    activeGuide = GUIDES.indexOf(which) >= 0 ? which : 'emergency';
    showOnly('lk-emergency-view');
    ROOT.querySelectorAll('.mode-btn').forEach(function (b) { b.classList.remove('active'); });
    var bn = ROOT.querySelector('#lk-emg-banner');
    if (bn) bn.classList.add('on');
    paintGuide();
    notify();
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
  }

  function closeGuide() {
    if (!onGuide) return;
    onGuide = false;
    resetBanner();
    var key = lastTab || 'notes';
    var btn = ROOT.querySelector('.mode-btn[data-mode="' + key + '"]') || ROOT.querySelector('.mode-btn[data-mode="notes"]');
    if (btn) btn.click();
    else { showOnly('notes-view'); notify(); }
  }

  /* 지식도감 7탭 버튼 — 원본 스크립트 리스너들이 모두 실행된 뒤에 같이 실행됨(로드 순서상 맨 마지막) */
  ROOT.querySelectorAll('.mode-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var m = normalize(btn.dataset.mode);
      onGuide = false;
      lastTab = m;
      resetBanner();
      if (hub) hub.hidden = true;
      notify();
    });
  });

  /* 상단 배너의 🚨 응급 / 🛡️ 재난 버튼 */
  bannerBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      var g = b.getAttribute('data-guide-open') || 'emergency';
      if (onGuide && activeGuide === g) { closeGuide(); return; }
      openGuide(g);
    });
  });

  /* 허브 상단 탭(🚨 영유아 응급 가이드 | 🛡️ 재난대비 행동 매뉴얼) */
  hubTabs.forEach(function (t) {
    t.addEventListener('click', function () {
      activeGuide = t.getAttribute('data-guide') === 'disaster' ? 'disaster' : 'emergency';
      paintGuide();
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
    });
  });

  ROOT.querySelectorAll('[data-emg-back]').forEach(function (b) { b.addEventListener('click', closeGuide); });

  /* 가이드 안의 바로 가기 버튼(스크롤) */
  function jumpTo(id) {
    var el = ROOT.querySelector('#' + id);
    if (!el) return;
    try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { el.scrollIntoView(); }
  }
  ROOT.querySelectorAll('[data-emg-jump]').forEach(function (b) {
    b.addEventListener('click', function () { jumpTo(b.getAttribute('data-emg-jump')); });
  });
  ROOT.querySelectorAll('[data-dsm-jump]').forEach(function (b) {
    b.addEventListener('click', function () { jumpTo(b.getAttribute('data-dsm-jump')); });
  });

  /* career 상단바(고정) 높이를 CSS 변수 --lk-top으로 전달 —
     데스크톱 고정 리더가 상단바에 겹치지 않게, 가이드 바로가기 착지 위치 보정 */
  function syncTop() {
    var tb = document.querySelector('.topbar');
    var h = tb ? Math.round(tb.getBoundingClientRect().height) : 0;
    ROOT.style.setProperty('--lk-top', (h || 0) + 'px');
  }
  if (window.ResizeObserver) {
    try {
      var ro = new ResizeObserver(function () { syncTop(); });
      var tb0 = document.querySelector('.topbar');
      if (tb0) ro.observe(tb0);
    } catch (e) { }
  }
  window.addEventListener('resize', syncTop);
  window.addEventListener('load', syncTop);

  window.CAREER_KNOWLEDGE = {
    setTab: function (key) {
      key = normalize(key);
      if (key === 'emergency') { openGuide('emergency'); return; }
      onGuide = false;
      var btn = ROOT.querySelector('.mode-btn[data-mode="' + key + '"]');
      if (btn) btn.click();
      else { lastTab = key; notify(); }
    },
    openGuide: openGuide,
    openEmergency: function () { openGuide('emergency'); },
    openDisasterManual: function () { openGuide('disaster'); },
    closeGuide: closeGuide,
    currentTab: function () { return onGuide ? 'emergency' : normalize(sessionStorage.getItem('lk_mode') || lastTab); },
    currentGuide: function () { return onGuide ? activeGuide : ''; },
    stats: function () { return window.CAREER_LK_STATS ? window.CAREER_LK_STATS() : { read: 0, total: 161, bm: 0, quiz: 0 }; },
    syncTop: syncTop,
    isEmergency: function () { return onGuide; }
  };
  paintGuide();
  syncTop();
})();
