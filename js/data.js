/* ============================================================================
   진로계획 — 기본 데이터(시드) v3
   - 내 학력 · 자격증/어학/경력/수상 스펙을 항목별 상세 필드로 관리
   - 기관별로 가점·자격증·교재·31주 진도·전형 체크리스트를 따로 가집니다
   - 공통(내 학력·스펙·장기 목표·링크)은 기관과 무관하게 유지됩니다
   - 공개 저장소이므로 실명·생년월일·연락처·자격번호 같은 개인식별정보는 넣지 않습니다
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
    version: 4,
    updatedAt: 0,
    selectedOrgId: null,
    profile: { title: '2027 경험 응시 · 2028 합격 목표' },
    common: {
      education: [
        {
          id: 'e1', school: '한국교통대학교', major: '철도경영물류학과', degree: '학사 졸업',
          region: '충북', regionTalent: '확인 필요', start: '', end: '', gpa: '',
          note: '철도·물류 전공 — 코레일 승무 경력과 이어지는 전공'
        }
      ],
      specs: [
        {
          id: 's1', cat: '자격증', name: '컴퓨터활용능력 1급', grade: '1급', issuer: '대한상공회의소',
          acquired: '', expire: '', number: '', current: false, note: '공기업 서류 자격증 가점 5점 (코라드 기준)'
        },
        {
          id: 's2', cat: '자격증', name: '한국사능력검정 1급', grade: '1급', issuer: '국사편찬위원회',
          acquired: '', expire: '', number: '', current: false, note: '공기업 서류 자격증 가점 5점 (코라드 기준)'
        },
        {
          id: 's3', cat: '자격증', name: '물류관리사', grade: '', issuer: '한국산업인력공단',
          acquired: '', expire: '', number: '', current: false, note: '물류·유통·철도 직무 지원 시 활용'
        },
        {
          id: 's4', cat: '자격증', name: '유통관리사 2급', grade: '2급', issuer: '대한상공회의소',
          acquired: '', expire: '', number: '', current: false, note: '유통·영업·물류 직무 지원 시 활용'
        },
        {
          id: 's5', cat: '자격증', name: '철도운송산업기사', grade: '산업기사', issuer: '한국산업인력공단',
          acquired: '', expire: '', number: '', current: false, note: '코레일 승무 경력과 연결되는 전공 자격'
        },
        {
          id: 's6', cat: '경력', name: '한국철도공사(코레일) 열차승무', grade: '여객전무', issuer: '한국철도공사',
          acquired: '2026-05', expire: '', number: '', current: true, note: '육아휴직 중 · 복직 2029년 예정'
        }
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
        rankLabel: '1',
        name: '한국원자력환경공단',
        sub: 'KORAD · Korea Radioactive Waste Agency',
        role: '재무금융 · 일반직 5급',
        placeholder: false,
        note: '경주 본사 고정 근무 · 포항 흥해 자택에서 자차 35~40분',
        next: '2027-01-25 연간 채용계획 확인',
        recruitUrl: 'https://korad.scout.co.kr/',
        recruitNote: '코라드 채용 홈페이지 (scout) · 공고·전형 일정 확인',
        focusNote: '코라드 재무금융 기준 31주입니다 · 필기 NCS 48문항 + 전공 55문항(재무·회계·세무·기금운용)',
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
        id: 'phsisul',
        name: '포항시시설관리공단',
        sub: 'Pohang Facilities Management Corporation',
        role: '사무7급 · 행정·경영 (포항시 지역제한)',
        rankLabel: '2-1',
        placeholder: false,
        note: '포항시내 고정 근무 · 포항시 거주자 지역제한 · 어학 성적 요건 없음',
        next: '2027년 상반기 공채 공고 확인 · 포항시 거주 요건 확인',
        recruitUrl: 'https://www.phsisul.org/',
        recruitNote: '포항시시설관리공단 채용 홈페이지 · 공고·원서접수 확인',
        focusNote: '지방공기업 공채로 뽑습니다 · 아래 31주는 NCS·일반상식 공통 필기로만 쓰고, 공고가 뜨면 그 전형에 맞춰 체크하세요',
        facts: [
          { k: '기관 성격', v: '포항시 산하 지방공기업(시설관리공단)' },
          { k: '채용 직급', v: '사무7급 (일반직)' },
          { k: '근무지', v: '포항시내 사업장 고정 (공영주차장·체육·수영시설 등)' },
          { k: '지역제한', v: '포항시 거주자 대상 공고 있음 · 공고문에서 거주기간 확인' },
          { k: '어학', v: '요건 없음 (공고별 확인)' },
          { k: '전형', v: '서류 → 필기(NCS 직업기초능력 + 일반상식·직무) → 면접' },
          { k: '근무조건', v: '주5일 일근 · 전국 전보 없음' },
          { k: '강점', v: '포항 고정 · 육아 병행에 가장 유리 · 코레일 대체 근무지로 바로 연결' }
        ],
        bonus: {
          note: '지방공기업은 공고마다 가점표가 다릅니다. 공고가 뜨면 [가점 기준 추가]로 그 배점을 넣으면 내 스펙과 자동 집계됩니다.',
          items: []
        },
        recSpecs: [
          { id: 'f1', label: '컴퓨터활용능력 1급' },
          { id: 'f2', label: '한국사능력검정 1급' },
          { id: 'f3', label: 'NCS 의사소통·수리·문제해결' },
          { id: 'f4', label: '일반상식' }
        ],
        certs: [],
        books: [
          { id: 'fb1', title: '2027 독끝 NCS', edition: '', subject: 'NCS 통합', progress: 0 },
          { id: 'fb2', title: '일반상식 기본서', edition: '', subject: '일반상식', progress: 0 }
        ],
        curriculum: emptyCurriculum(),
        stages: [
          {
            id: 'doc', label: '서류전형', items: [
              { id: 'fd1', text: '공고문·직무기술서 확인', done: false },
              { id: 'fd2', text: '포항시 거주 요건(거주기간) 확인', done: false },
              { id: 'fd3', text: '자소서 소재 정리 (코레일 안전·민원 응대)', done: false }
            ]
          },
          {
            id: 'test', label: '필기전형', items: [
              { id: 'ft1', text: 'NCS 직업기초능력 정리', done: false },
              { id: 'ft2', text: '일반상식·지방공기업 상식 정리', done: false }
            ]
          },
          {
            id: 'interview', label: '면접전형', items: [
              { id: 'fi1', text: '포항 정착 의지·공단 사업 이해 답변', done: false }
            ]
          }
        ],
        memo: '포항시 거주 요건이 붙는 대표적인 곳. 시설관리·주차·체육시설 운영이라 현장 응대 경험이 강점으로 쓰인다.'
      },
      {
        id: 'gbsinbo',
        name: '경북신용보증재단',
        sub: 'Gyeongbuk Credit Guarantee Foundation',
        role: '일반직 · 보증·심사 (경북 내 순환)',
        rankLabel: '2-2',
        placeholder: false,
        note: '구미 본점 + 포항지점 등 경북 내 순환 · 전국 전보 없음 · 어학 요건 없음',
        next: '2027년 공채 공고 확인 · 포항지점 근무 여부 확인',
        recruitUrl: 'https://www.gbsinbo.co.kr/',
        recruitNote: '경북신용보증재단 채용 홈페이지 · 일반직 공채 공고 확인',
        focusNote: '지역신용보증재단 공채입니다 · 아래 31주 중 재무·회계는 서류·면접 소재로 쓰고, 필기는 NCS 비중으로 준비하세요',
        facts: [
          { k: '기관 성격', v: '경상북도 출자 지역신용보증재단 (지방공공기관)' },
          { k: '하는 일', v: '경북 소상공인·소기업 신용보증 · 보증심사·사후관리' },
          { k: '근무지', v: '구미 본점 + 포항지점 등 경북 내 순환 (전국 전보 없음)' },
          { k: '어학', v: '요건 없음 (공고별 확인)' },
          { k: '전형', v: '서류 → 필기(NCS·경제·경영 상식) → 면접' },
          { k: '우대', v: '신용보증·금융 관련 자격, 경북 지역 인재 (공고별)' },
          { k: '근무조건', v: '주5일 일근 · 경북 안에서만 순환' },
          { k: '강점', v: '전국 전보 없음 · 재무·회계 공부가 보증심사 업무와 연결' }
        ],
        bonus: {
          note: '채용공고의 가점 기준(자격증·지역인재)을 확인해 [가점 기준 추가]로 넣어 주세요.',
          items: []
        },
        recSpecs: [
          { id: 'g1', label: '신용상담사' },
          { id: 'g2', label: '재경관리사' },
          { id: 'g3', label: '컴퓨터활용능력 1급' },
          { id: 'g4', label: 'NCS 의사소통·수리' }
        ],
        certs: [],
        books: [
          { id: 'gb1', title: '2027 독끝 NCS', edition: '', subject: 'NCS 통합', progress: 0 }
        ],
        curriculum: emptyCurriculum(),
        stages: [
          {
            id: 'doc', label: '서류전형', items: [
              { id: 'gd1', text: '공고문·직무기술서 확인 (포항지점 TO)', done: false },
              { id: 'gd2', text: '지역인재·자격 가점 요건 확인', done: false }
            ]
          },
          {
            id: 'test', label: '필기전형', items: [
              { id: 'gt1', text: 'NCS 직업기초능력 정리', done: false },
              { id: 'gt2', text: '경제·경영·금융 상식 정리', done: false }
            ]
          },
          {
            id: 'interview', label: '면접전형', items: [
              { id: 'gi1', text: '보증 업무 이해·지역경제 답변 준비', done: false }
            ]
          }
        ],
        memo: '이름이 비슷한 신용보증기금(전국·대구 본사)과 다른 기관. 경북 안에서만 순환하는 게 핵심 장점.'
      },
      {
        id: 'ptp',
        name: '포항테크노파크',
        sub: 'Pohang Technopark · PTP',
        role: '행정·일반직 (포항 고정)',
        rankLabel: '2-3',
        placeholder: false,
        note: '포항 고정 근무 · 포항시 출연기관 · 어학 요건 없음',
        next: '2027년 채용 공고 확인 · 사업관리·기업지원 직무 확인',
        recruitUrl: 'https://www.ptp.or.kr/',
        recruitNote: '포항테크노파크 채용 홈페이지 · 공고·입사지원 확인',
        focusNote: '출연기관 공채입니다 · 아래 31주는 공통 필기로 쓰고, 사업관리·기업지원 경험 정리를 따로 챙기세요',
        facts: [
          { k: '기관 성격', v: '포항시 출연기관 (산업·기업 지원)' },
          { k: '하는 일', v: '기업 지원·사업 관리·기술사업화 지원 사업 운영' },
          { k: '근무지', v: '포항 남구 (포항테크노파크 본원) 고정' },
          { k: '어학', v: '요건 없음 (공고별 확인)' },
          { k: '전형', v: '서류 → 필기(NCS·직무지식) → 면접 (공고별)' },
          { k: '우대', v: '사업관리·회계·행정 경력, 지역 인재 (공고별)' },
          { k: '근무조건', v: '주5일 일근 · 포항 고정' },
          { k: '강점', v: '포항 고정 · 사업관리 경험을 살리기 좋음 · 코레일 조직 경험 활용' }
        ],
        bonus: {
          note: '출연기관은 공고별 가점 기준이 다릅니다. 공고가 뜨면 [가점 기준 추가]로 배점을 넣어 주세요.',
          items: []
        },
        recSpecs: [
          { id: 't1', label: '컴퓨터활용능력 1급' },
          { id: 't2', label: '한국사능력검정 1급' },
          { id: 't3', label: 'NCS 의사소통·수리·문제해결' },
          { id: 't4', label: '사업관리·회계 실무' }
        ],
        certs: [],
        books: [
          { id: 'tb1', title: '2027 독끝 NCS', edition: '', subject: 'NCS 통합', progress: 0 }
        ],
        curriculum: emptyCurriculum(),
        stages: [
          {
            id: 'doc', label: '서류전형', items: [
              { id: 'td1', text: '공고문·채용 직무 확인', done: false },
              { id: 'td2', text: '사업관리·기업지원 경험 정리', done: false }
            ]
          },
          {
            id: 'test', label: '필기전형', items: [
              { id: 'tt1', text: 'NCS 직업기초능력 정리', done: false },
              { id: 'tt2', text: '직무지식(사업관리·회계) 범위 확인', done: false }
            ]
          },
          {
            id: 'interview', label: '면접전형', items: [
              { id: 'ti1', text: '포항 산업·기업지원 사업 이해 답변', done: false }
            ]
          }
        ],
        memo: '포항시 출연기관이라 지역 밀착 사업이 많음. 사업비 집행·보고서 작성 경험을 강점으로 쓰기 좋다.'
      },
      {
        id: 'shinbokwi',
        rankLabel: '3',
        name: '신용회복위원회',
        sub: '신복위 · Credit Counseling & Recovery Service',
        role: '일반직(J직급) · 전공 경영 선택',
        placeholder: false,
        note: '어학·학력 제한 없음(무스펙 지원 가능) · 서류 자소서 100% · 필기 NCS+전공 25점 + 논술 50점',
        next: '2027 상반기 공고 확인 · 포항/대구 서민금융통합지원센터 TO 확인',
        recruitUrl: 'https://ccrs.saramin.co.kr/',
        recruitNote: '신복위 채용 홈페이지 (사람인) · 권역별 모집 공고 확인',
        focusNote: '논술 50% · 경영학원론이 추가됩니다 · 아래 31주의 재무관리·회계학은 그대로 쓰고 논술·경영학원론은 따로 챙기세요',
        facts: [
          { k: '하는 일', v: '개인 채무조정(워크아웃)·서민금융 지원' },
          { k: '근무지', v: '전국 지부 (포항·대구 서민금융통합지원센터 등) · 권역별 모집 TO 확인' },
          { k: '어학·학력', v: '제한 없음 · 무스펙으로도 지원 가능 (토익 불필요)' },
          { k: '서류', v: '자기소개서 100% 정성평가 · 25배수 선발' },
          { k: '필기 1', v: 'NCS 50문항 25점' },
          { k: '필기 2', v: '전공(경영 선택) 50문항 25점 · 경영학원론·재무관리·회계학(K-IFRS)' },
          { k: '필기 3', v: '논술 2문항 50점 (공통 + 직무) · 필기 전체 5배수' },
          { k: '면접', v: '인성검사 → 1차 면접 → 2차 면접' },
          { k: '우대 가점', v: '신용상담사 서류 5% · 변호사·회계사·세무사 등 서류·필기 각 5%' },
          { k: '보수·근무', v: '일반직(J직급) 월 387만 원 수준 (복지포인트·제수당 별도) · 주5일 09~18시' }
        ],
        bonus: {
          note: '컴활·한국사 자격 가점은 없습니다. 신용상담사(서류 5%)와 전문자격(변호사·회계사·세무사)만 우대합니다.',
          items: [
            { id: 'sb1', label: '신용상담사 (서류 5%)', points: 5, match: '신용상담사' },
            { id: 'sb2', label: '회계사·세무사 등 전문자격 (5%)', points: 5, match: '회계사' }
          ]
        },
        recSpecs: [
          { id: 'w1', label: '신용상담사' },
          { id: 'w2', label: '재경관리사' },
          { id: 'w3', label: '논술 · 금융·시사 상식' }
        ],
        certs: [
          { id: 'sc1', name: '신용상담사', round: '', exam: '', applyFrom: '', applyTo: '', role: 'option', status: '선택 옵션' }
        ],
        books: [
          { id: 'wb1', title: '2027 독끝 NCS', edition: '', subject: 'NCS 통합', progress: 0 },
          { id: 'wb2', title: '경영학원론 기본서', edition: '', subject: '경영학원론', progress: 0 },
          { id: 'wb3', title: '논술 기출·모범답안', edition: '', subject: '논술', progress: 0 }
        ],
        curriculum: emptyCurriculum(),
        stages: [
          {
            id: 'doc', label: '서류전형 (자소서 100%)', items: [
              { id: 'wd1', text: '자소서 스토리 4개 만들기 (경력·성과·지원동기·포부)', done: false },
              { id: 'wd2', text: '신용상담사 취득 검토 (서류 5%)', done: false }
            ]
          },
          {
            id: 'test', label: '필기전형 (NCS 25 + 전공 25 + 논술 50)', items: [
              { id: 'wt1', text: 'NCS 50문항 25점 대비', done: false },
              { id: 'wt2', text: '경영학원론 추가 (경영 선택)', done: false },
              { id: 'wt3', text: '재무관리·회계학(K-IFRS) 50문항 대비', done: false },
              { id: 'wt4', text: '논술 2문항 주 1회 실전 연습', done: false }
            ]
          },
          {
            id: 'interview', label: '인성 · 1·2차 면접', items: [
              { id: 'wi1', text: '인성검사 예시 문항 풀기', done: false },
              { id: 'wi2', text: '채무조정 업무 이해·민원 응대 답변', done: false }
            ]
          }
        ],
        memo: '어학 없이 지원 가능한 게 가장 큰 장점. 다만 논술이 절반이라 필기 비중이 크고, 포항·대구 센터 TO가 매번 열리지는 않음.'
      },
      {
        id: 'airport',
        rankLabel: '4',
        name: '한국공항공사',
        sub: '포항경주공항 지역전문사원 · 기회형',
        role: '지역전문사원 (포항 TO 공고 시) · 일반 공채 5급갑 행정',
        placeholder: false,
        note: '기회형 카드 · 포항 TO가 뜬 해에만 검토 · 일반 공채는 전국 14개 공항 순환 + 토익 750 이상',
        next: '분기 1회 포항경주공항 지역전문사원 공고 확인 · 한전 경북 지역전문사원도 함께 보기',
        recruitUrl: 'https://www.airport.co.kr/',
        recruitNote: '한국공항공사 채용 홈페이지 · 지역전문사원 공고 확인',
        focusNote: '기회형 카드입니다 · 공고가 뜨기 전에는 아래 31주를 메인으로 두고, 공고가 뜨면 어학·면접 위주로 전환하세요',
        facts: [
          { k: '근무지', v: '포항경주공항 고정 (지역전문사원 선발 시) / 일반 공채는 전국 14개 공항 순환' },
          { k: '일반 공채', v: '5급갑 행정 · TOEIC 750점 이상 필수 (공고 기준)' },
          { k: '지역전문사원', v: '포항 고정 근무 · 지역 요건은 공고별 확인 · TO가 매년 열리지 않음' },
          { k: '어학 가점', v: 'JLPT N1 등 제2외국어 +5점 · 토익 구간별 가점' },
          { k: '전형', v: '서류 → 필기·인성검사 → 1·2차 면접 (공고별)' },
          { k: '보수', v: '초봉 3,400만 원 수준 (2025 공고 기준)' },
          { k: '참고', v: '한전 경북 지역전문사원도 어학 요건을 충족하면 같은 방식으로 검토' }
        ],
        bonus: {
          note: '어학·제2외국어 가점 위주입니다. 지역전문사원은 공고별 기준을 확인하세요.',
          items: [
            { id: 'ab1', label: '토익 750점 이상', points: 4, match: '토익' },
            { id: 'ab2', label: 'JLPT N1 (제2외국어)', points: 5, match: 'JLPT' }
          ]
        },
        recSpecs: [
          { id: 'a1', label: '토익 750점 이상' },
          { id: 'a2', label: 'JLPT N2~N1' },
          { id: 'a3', label: '컴퓨터활용능력 1급' },
          { id: 'a4', label: '한국사능력검정 1급' }
        ],
        certs: [],
        books: [],
        curriculum: emptyCurriculum(),
        stages: [
          {
            id: 'doc', label: '공고 확인 (기회형)', items: [
              { id: 'ad0', text: '포항경주공항 지역전문사원 공고 분기마다 확인', done: false },
              { id: 'ad1', text: '지역 제한·자격요건 공고문 확인', done: false },
              { id: 'ad2', text: '한전 경북 지역전문사원 공고도 함께 확인', done: false }
            ]
          },
          {
            id: 'test', label: '필기 · 인성', items: [
              { id: 'at1', text: '인성검사 예시 문항 풀기', done: false }
            ]
          },
          {
            id: 'interview', label: '면접전형', items: [
              { id: 'ai1', text: '공항 서비스·안전 경험 답변 준비', done: false }
            ]
          }
        ],
        memo: '포항 TO가 뜨면 그때 토익 750 요건부터 확인. 지금은 기회형으로만 두고 메인 준비는 코라드 유지. 한전 경북 지역전문사원도 같은 조건이면 후보.'
      }
    ]
  };

  global.CAREER_META = { weeks: weeks(), months: MONTHS, week1: WEEK1 };
})(window);
