/* ============================================================================
   장기 목표 상단 — 2026 연말 자기정리 · 2027 통합 전략 (참고 카드)
   - 객관 분석 + 사주 흐름(참고용) + 2027 우선순위 2가지 + 1~12월 포인트
   - ★ 이 파일은 공개 저장소에 올라갑니다. 개인을 특정할 수 있는 정보
     (학교·회사·가족 일정·사주 명식 등)는 넣지 않고 일반화한 표현만 둡니다.
   - 접기/펼치기 상태는 이 기기의 localStorage('career.strategy.open')에만 저장
     (계정 동기화·기존 저장 키와 무관)
   ========================================================================== */
(function (global) {
  'use strict';

  var LS_KEY = 'career.strategy.open';

  /* 1) 객관 분석 핵심 */
  var FACTS = [
    { k: '실제 보유 자산', v: '관련 전공 학사 · 실무 2년+ · 공기업 합격(휴직 중) · 관련 자격증 5종 · AI 활용·자동화 실행력' },
    { k: '강점', v: '구조화 능력 · 법령·수치 검증 습관 · 빠른 착수력 · 가족·모임 기획력' },
    { k: '병목(주의 패턴)', v: '병렬 과부하(동시 진행 과제 과다) · 실제 대비 과소평가(\'제로 베이스\' 인식) · 높은 완벽주의 피로 · 외부 기준 의존(타인 시선·외모 비교·운세 확인 반복)' },
    { k: '핵심 진단', v: '능력 부족이 아니라 <b>한정된 시간·에너지 대비 동시 진행 과제가 너무 많은 상태</b>' }
  ];

  /* 2) 사주 흐름 · 2027 정미년 (참고용) */
  var FLOW = [
    { y: '2026', t: '버티기' },
    { y: '2027', t: '단련·내실', on: true },
    { y: '2028', t: '숨통·진로 도약' },
    { y: '2029~2032', t: '상승기' }
  ];

  /* 3) 2027년 2가지 집중 전략 */
  var PRIORITIES = [
    { no: '1순위', cls: 'p1', t: '가정·건강', d: '가정에 집중하고 위장·수면·관절을 챙기는 한 해' },
    { no: '2순위', cls: 'p2', t: '자격증·기초 내실', d: '1~8월 자격증과 기초를 다지기 · 이직 본게임은 2028년 하반기' }
  ];
  var DROPS = [
    '\'다 잘해야 한다\'는 압박',
    '부업 3채널 동시 확장',
    '타인·외모 비교',
    '가까운 관계와의 사소한 기싸움'
  ];

  /* 4) 2027년 월별 참고 포인트 — tone: good(실속·안정) · warn(무리·조심) · ''(중립) */
  var MONTHS = [
    { m: 1, tone: '', t: '내면 정리 · 관계 속도 조절' },
    { m: 2, tone: 'warn', t: '새 판 짜기 · 가까운 관계 마찰 주의' },
    { m: 3, tone: 'warn', t: '가정 내 새 소식 기대 · 마음 방어(거절 연습)' },
    { m: 4, tone: 'warn', t: '자존심 충돌 · 일터 변수 주의' },
    { m: 5, tone: 'good', t: '내실 · 실속 사수' },
    { m: 6, tone: 'warn', t: '위장·수면·속열 관리(완전한 쉼)' },
    { m: 7, tone: 'warn', t: '연중 과부하 주의 · 큰 결정 보류' },
    { m: 8, tone: 'warn', t: '거리 두기 · 언행 조심' },
    { m: 9, tone: 'good', t: '퍼즐 맞춰짐 · 자산·실속 정리' },
    { m: 10, tone: 'warn', t: '욕심 덜기 · 체력 보충' },
    { m: 11, tone: 'good', t: '기분 전환 이동 · 환기' },
    { m: 12, tone: 'good', t: '차분한 매듭 · 안착' }
  ];

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function ic(id) { return '<svg class="ic" aria-hidden="true"><use href="#' + id + '"/></svg>'; }

  function isOpen() {
    try {
      var v = global.localStorage.getItem(LS_KEY);
      return v === null ? true : v !== '0';
    } catch (e) { return true; }
  }
  function toggle() {
    var next = !isOpen();
    try { global.localStorage.setItem(LS_KEY, next ? '1' : '0'); } catch (e) { }
    return next;
  }

  function factsHTML() {
    var rows = FACTS.map(function (r) {
      return '<div class="stg-row"><div class="stg-k">' + esc(r.k) + '</div><div class="stg-v">' + r.v + '</div></div>';
    }).join('');
    return '<article class="stg-card">'
      + '<div class="stg-head"><span class="stg-ico">' + ic('i-chart') + '</span><span class="stg-title">객관 분석 핵심</span><span class="stg-tag">Fact · 강점 · 병목</span></div>'
      + '<div class="stg-rows">' + rows + '</div>'
      + '</article>';
  }

  function flowHTML() {
    var steps = FLOW.map(function (s, i) {
      return '<span class="stg-fitem">'
        + (i ? '<span class="stg-arrow" aria-hidden="true">→</span>' : '')
        + '<span class="stg-step' + (s.on ? ' on' : '') + '"><b class="num">' + esc(s.y) + '</b><span>' + esc(s.t) + '</span></span>'
        + '</span>';
    }).join('');
    return '<article class="stg-card">'
      + '<div class="stg-head"><span class="stg-ico">' + ic('i-star') + '</span><span class="stg-title">사주 흐름 · 2027 정미년</span><span class="stg-tag">참고용</span></div>'
      + '<div class="stg-rows">'
      + '<div class="stg-row"><div class="stg-k">기본 성향</div><div class="stg-v"><b>강점</b> 끈기·독립성·전문성·모으는 힘 &nbsp;/&nbsp; <b>주의</b> 생각 과다·혼자 끙끙 앓는 성향</div></div>'
      + '<div class="stg-row"><div class="stg-k">대운 흐름</div><div class="stg-v"><div class="stg-flow">' + steps + '</div></div></div>'
      + '<div class="stg-row"><div class="stg-k">한 줄</div><div class="stg-v"><b>가정은 품에 안고, 이직은 멀리 보고</b> — 확장보다 내실·실속·체력 방어</div></div>'
      + '</div>'
      + '<div class="stg-note">재미와 참고용으로만 보고, 판단 기준은 실제 조건과 숫자에 둡니다.</div>'
      + '</article>';
  }

  function priorityHTML() {
    var cards = PRIORITIES.map(function (p) {
      return '<div class="stg-pcard ' + p.cls + '">'
        + '<span class="stg-pnum">' + esc(p.no) + '</span>'
        + '<div class="stg-pt">' + esc(p.t) + '</div>'
        + '<div class="stg-pd">' + esc(p.d) + '</div>'
        + '</div>';
    }).join('');
    var drops = DROPS.map(function (d) { return '<span class="chip">' + esc(d) + '</span>'; }).join('');
    return '<article class="stg-card wide">'
      + '<div class="stg-head"><span class="stg-ico">' + ic('i-flag') + '</span><span class="stg-title">2027년 2가지 집중 전략</span><span class="stg-tag">확장보다 내실</span></div>'
      + '<div class="stg-pri">' + cards + '</div>'
      + '<div class="stg-drop"><div class="stg-drop-k">내려놓을 것</div><div class="stg-chips">' + drops + '</div></div>'
      + '</article>';
  }

  function monthsHTML() {
    var cells = MONTHS.map(function (x) {
      return '<div class="stg-month' + (x.tone ? ' ' + x.tone : '') + '">'
        + '<span class="stg-m num">' + x.m + '월</span>'
        + '<span class="stg-mt">' + esc(x.t) + '</span>'
        + '</div>';
    }).join('');
    return '<article class="stg-card wide">'
      + '<div class="stg-head"><span class="stg-ico">' + ic('i-clock') + '</span><span class="stg-title">2027년 월별 참고 포인트</span><span class="stg-tag">1~12월</span>'
      + '<span class="stg-legend"><span class="stg-lg"><i class="good"></i>실속·안정</span><span class="stg-lg"><i class="warn"></i>무리·조심</span></span></div>'
      + '<div class="stg-months">' + cells + '</div>'
      + '</article>';
  }

  function html() {
    var open = isOpen();
    return '<section class="section" id="goals-strategy" aria-labelledby="stg-title">'
      + '<div class="sec-head"><div>'
      + '<div class="sec-title" id="stg-title"><span class="tgt-emoji" aria-hidden="true">🧭</span>2026 연말 자기정리 · 2027 통합 전략</div>'
      + '<div class="sec-desc">객관 분석과 사주 흐름(참고용)을 한데 묶은 연말 정리 · 결과 예측이 아니라 방향 잡기용</div>'
      + '</div>'
      + '<div class="sec-actions"><button type="button" class="btn sm" data-action="toggle-strategy" aria-expanded="' + (open ? 'true' : 'false') + '" aria-controls="stg-body">'
      + (open ? '접기' + ic('i-up') : '펼치기' + ic('i-down')) + '</button></div></div>'
      + '<div class="stg-hero">'
      + '<div class="stg-hero-k">2027 정미년 · 통합 전략</div>'
      + '<div class="stg-hero-t">가정은 품에 안고, 이직은 멀리 보고</div>'
      + '<div class="stg-hero-s">확장보다 내실·실속·체력 방어</div>'
      + '<div class="stg-pills"><span class="stg-pill"><b>1순위</b> 가정·건강</span><span class="stg-pill"><b>2순위</b> 자격증·기초 내실</span><span class="stg-pill"><b>내려놓기</b> 4가지</span></div>'
      + '</div>'
      + '<div class="stg-body"' + (open ? '' : ' hidden') + ' id="stg-body">'
      + '<div class="stg-grid">' + factsHTML() + flowHTML() + priorityHTML() + monthsHTML() + '</div>'
      + '</div>'
      + '</section>';
  }

  global.CAREER_STRATEGY = {
    html: html,
    toggle: toggle,
    isOpen: isOpen
  };
})(window);
