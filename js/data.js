/* ============================================================================
   진로계획 — 기본 데이터(시드) v2
   - 기관별로 가점·자격증·교재·31주 진도·전형 체크리스트를 따로 가집니다
   - 공통(내 스펙·장기 목표·링크)은 기관과 무관하게 유지됩니다
   ========================================================================== */
(function (global) {
  'use strict';

  var WEEK1 = '2027-01-04';

  var WEEKS = [
    '회계원리 1~2장 · 재무제표와 회계순환',
    '회계원리 3~4장 · 계정과목과 분개',
    '회계원리 5~6장 · 결산과 재무제표 작성',
    '회계원리 1회독 마무리 + 코라드 연간 채용계획 확인',
    '회계학 기본서 1~2장 · 재무회계 개념',
    '회계학 기본서 3~4장 · 자산',
    '회계학 기본서 5~6장 · 부채와 자본',
    '객관식 1회전 + NCS 디지털능력 정리',
    '회계학 기본서 7~8장 · 수익과 비용',
    '회계학 마무리 + 원가관리회계 입문',
    '원가관리회계 전 단원',
    '재무관리 1~2장 · 화폐의 시간가치',
    '세무 입문 · 부가세·법인세 원리',
    '재무관리 3~4장 · 위험과 수익률',
    '재무관리 5~6장 · 자본예산',
    '세무회계 집중 + 재경관리사 기출 회전',
    '재무관리 1회독 마무리',
    '투자론 1~2장 · 증권시장',
    '투자론 3~4장 · 채권',
    '투자론 5~6장 · 주식',
    '투자론 7~8장 · 포트폴리오',
    '투자론 마무리 + 투운사 기출 1회',
    '투운사 기출 2회 + 금융상품',
    '투운사 기출 3회 + 법규·직무윤리 정리',
    '투운사 시험 후 오답 정리 + NCS 복귀',
    '전 단원 오답 1회전',
    'NCS 속도 훈련 (+ 재경 선택 시 기출)',
    '오답 2회전 + 취약 단원 보완',
    '실전 모의 1회 · NCS 48 + 전공 55',
    '실전 모의 2회 + 오답 마감',
    '오답 마감 · 자소서 소재 완성'
  ];

  var MONTHS = [
    { m: '2027-01', title: '1월', focus: '회계원리 전반 + NCS 모듈 이론 시작' },
    { m: '2027-02', title: '2월', focus: '회계원리 후반→심화, 객관식 회전, 디지털능력 정리' },
    { m: '2027-03', title: '3월', focus: '회계 심화 마무리 + 원가 전 단원, 재무관리 시작, 세무 입문' },
    { m: '2027-04', title: '4월', focus: '재무관리 핵심 + 세무회계 집중, 재경 기출 회전' },
    { m: '2027-05', title: '5월', focus: '투자론 본격 (6/20 투자자산운용사 대비)' },
    { m: '2027-06', title: '6월', focus: '투자 단원 마무리 + 투운사 응시' },
    { m: '2027-07', title: '7월', focus: '전 단원 오답 회전 + NCS 속도 훈련' },
    { m: '2027-08', title: '8월', focus: '오답 마감, 자소서 소재 완성, 응시 준비' }
  ];

  function ymd(d) {
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function weeks() {
    var out = [];
    var base = new Date(WEEK1 + 'T00:00:00');
    for (var i = 0; i < WEEKS.length; i++) {
      var start = new Date(base.getTime());
      start.setDate(start.getDate() + i * 7);
      var end = new Date(start.getTime());
      end.setDate(end.getDate() + 6);
      out.push({ no: i + 1, start: ymd(start), end: ymd(end), month: ymd(start).slice(0, 7), focus: WEEKS[i] });
    }
    return out;
  }

  function emptyCurriculum() {
    return { done: {}, note: '' };
  }

  global.CAREER_SEED = {
    version: 2,
    updatedAt: 0,
    selectedOrgId: null,
    profile: { name: '경녕', title: '2027 경험 응시 · 2028 합격 목표' },
    common: {
      owned: [
        { id: 's1', label: '컴퓨터활용능력 1급', value: '보유', note: '공기업 서류 자격증 가점 5점' },
        { id: 's2', label: '한국사능력검정 1급', value: '보유', note: '공기업 서류 자격증 가점 5점' },
        { id: 's3', label: '코레일 열차승무 (여객전무)', value: '경력', note: '2026-05 입사 · 육아휴직 중 · 복직 2029년 예정' },
        { id: 's4', label: '학력 · 전공', value: '직접 입력', note: '지원 시 학위·전공 기재' }
      ],
      goals: [
        { id: 'g1', title: '코라드 재무금융 이직', cat: '진로', status: '준비 중', progress: 15, next: '2027-01-25 연간 채용계획 확인 → 2027년 경험 응시', link: '' },
        { id: 'g2', title: '부업 수익화', cat: '수익', status: '운영 중', progress: 40, next: 'Yoru Lofi air · 디노콩 키즈 · 블로그(y-_-gn) 주 1편 이상 유지', link: '' },
        { id: 'g3', title: '일본어 공부', cat: '공부', status: '진행 중', progress: 55, next: '구몬 밀린 분량부터 · 교재 8권 복습', link: 'https://rudsud5123-crypto.github.io/Japanese/' },
        { id: 'g4', title: '코레일 복직 보험', cat: '보험', status: '휴직 유지', progress: 100, next: '2029년 복직 예정 · 육아휴직 유지', link: '' }
      ],
      links: [
        { label: '코라드 채용게시판', url: 'https://www.korad.or.kr/korad/board/index.do?manage_idx=26&menu_idx=438' },
        { label: '일본어 단어장 앱', url: 'https://rudsud5123-crypto.github.io/Japanese/' },
        { label: '알리오 공공기관 경영정보', url: 'https://alio.go.kr/' }
      ]
    },
    orgs: [
      {
        id: 'korad',
        name: '한국원자력환경공단',
        sub: 'KORAD · Korea Radioactive Waste Agency',
        role: '재무금융 · 일반직 5급',
        placeholder: false,
        note: '경주 본사 고정 근무 · 포항 흥해 자택에서 자차 35~40분',
        next: '2027-01-25 연간 채용계획 확인',
        facts: [
          { k: '본사', v: '경북 경주시 충효천길 19' },
          { k: '통근 (흥해 자택 기준)', v: '자차 35~40분 · KTX 15분 + 10분' },
          { k: '보수', v: '평균보수 8,512만 원(2025 결산) · 신입 초임 4,581만 원' },
          { k: '근무조건', v: '11년 연속 가족친화인증 · 육아휴직 최대 3년 · 주5일 일근직' },
          { k: '전형', v: '서류 → 필기 → 면접 (일반직 5급)' },
          { k: '필기', v: 'NCS 직업기초능력 48문항(디지털능력 포함) + 전공 55문항(재무·회계·세무·기금운용)' },
          { k: '서류', v: '컴활 1급 + 한국사 1급 = 10점 만점 (어학 미반영)' }
        ],
        bonus: {
          note: '어학 점수는 반영되지 않습니다. 자격증 추가 취득으로 점수가 늘지 않습니다.',
          items: [
            { id: 'bo1', label: '컴퓨터활용능력 1급', points: 5, match: '컴퓨터활용능력' },
            { id: 'bo2', label: '한국사능력검정 1급', points: 5, match: '한국사' }
          ]
        },
        recSpecs: [
          { id: 'rs1', label: '투자자산운용사' },
          { id: 'rs2', label: '금융투자분석사' },
          { id: 'rs3', label: '재무위험관리사' },
          { id: 'rs4', label: '전산회계/세무' }
        ],
        certs: [
          { id: 'c1', name: '투자자산운용사', round: '제49회', exam: '2027-06-20', applyFrom: '2027-05-10', applyTo: '2027-05-14', role: 'main', status: '준비 중' },
          { id: 'c2', name: '재경관리사', round: '제134회', exam: '2027-07-31', applyFrom: '2027-07-06', applyTo: '2027-07-13', role: 'option', status: '선택 옵션' }
        ],
        books: [
          { id: 'b1', title: '황윤하 회계원리', edition: '제3판', subject: '회계원리', progress: 0 },
          { id: 'b2', title: '황윤하 회계학 기본서', edition: '제3판', subject: '회계학', progress: 0 },
          { id: 'b3', title: '원종인 공기업 재무관리 기본서', edition: '', subject: '재무관리', progress: 0 },
          { id: 'b4', title: '이재하·한덕희 투자론', edition: '제3판', subject: '투자론', progress: 0 },
          { id: 'b5', title: '2027 독끝 NCS', edition: '', subject: 'NCS 통합', progress: 0 }
        ],
        curriculum: emptyCurriculum(),
        stages: [
          {
            id: 'doc', label: '서류전형', items: [
              { id: 'd1', text: '컴활 1급 5점 확보', done: true },
              { id: 'd2', text: '한국사 1급 5점 확보', done: true },
              { id: 'd3', text: '어학 미반영 확인', done: true },
              { id: 'd4', text: '자소서 소재 정리 (경력·성과)', done: false }
            ]
          },
          {
            id: 'test', label: '필기전형', items: [
              { id: 't1', text: 'NCS 직업기초능력 48문항 대비', done: false },
              { id: 't2', text: '디지털능력 파트 정리', done: false },
              { id: 't3', text: '전공 55문항 1회독', done: false },
              { id: 't4', text: '기출 3회분 풀이', done: false }
            ]
          },
          {
            id: 'interview', label: '면접전형', items: [
              { id: 'i1', text: '코레일 여객전무 경험 연결 정리', done: false },
              { id: 'i2', text: '지원동기·포부 초안', done: false },
              { id: 'i3', text: '예상질문 20개 답변', done: false }
            ]
          }
        ],
        memo: ''
      },
      {
        id: 'slot2', name: '후보 탐색 중', sub: '2순위 슬롯 · 추가 가능', role: '기관명·직무를 입력해 주세요',
        placeholder: true, note: '', next: '', facts: [],
        bonus: { note: '', items: [] }, recSpecs: [], certs: [], books: [], curriculum: emptyCurriculum(),
        stages: [], memo: ''
      },
      {
        id: 'slot3', name: '후보 탐색 중', sub: '3순위 슬롯 · 추가 가능', role: '기관명·직무를 입력해 주세요',
        placeholder: true, note: '', next: '', facts: [],
        bonus: { note: '', items: [] }, recSpecs: [], certs: [], books: [], curriculum: emptyCurriculum(),
        stages: [], memo: ''
      }
    ]
  };

  global.CAREER_META = { weeks: weeks(), months: MONTHS, week1: WEEK1 };
})(window);
