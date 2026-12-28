/* ============================================================================
   진로계획 · 인생계획 — 기본 데이터(시드) v9
   - 7개 메뉴: 목표기관 · 스펙관리(가점) · 자소서 · 필기(NCS/전공) · 면접 · 장기목표 · 자료실
   - 인생계획: 생애 타임라인(마일스톤) + 분야별 카드
   - ★ 이 파일은 공개 저장소에 올라갑니다. 개인을 특정할 수 있는 정보
     (실제 학교·직장·거주지·통근·가족·임신·복직 시점·재무 수치)는 넣지 않고,
     빈칸과 범용 예시만 둡니다. 사용자가 채운 값은 그 기기와 본인 계정에만 저장됩니다.
   - 기관 정보는 공개된 채용 안내 수준(전형·필기 구성·공시 보수)만 담았고,
     공고마다 달라지는 값은 "공고 확인"으로 표시했습니다.
   ========================================================================== */
(function (global) {
  'use strict';

  function emptyCurriculum() { return { done: {}, note: '' }; }
  function book(id, title, edition, subject, extra) {
    var b = { id: id, kind: '교재', title: title, edition: edition || '', subject: subject, progress: 0, rounds: 0, target: 3 };
    if (extra) Object.keys(extra).forEach(function (k) { b[k] = extra[k]; });
    return b;
  }

  var LETTER_TIP_LIMIT = '공고문의 글자수 제한을 [수정]에서 입력하면 진행률이 표시됩니다.';

  global.CAREER_SEED = {
    version: 9,
    updatedAt: 0,
    selectedOrgId: null,
    mode: 'career',
    lockHash: '',
    lockSalt: '',
    profile: { title: '내 진로 · 인생 계획' },
    common: {
      education: [
        {
          id: 'e1', school: '○○대학교', major: '○○학과', degree: '학사 졸업',
          region: '', regionTalent: '확인 필요', start: '', end: '', gpa: '',
          note: '학교·전공·재학기간·학점을 직접 채워 넣으세요 (예시 값입니다)'
        }
      ],
      /* 스펙은 예시입니다. 내 자격증으로 고치거나 지우고 쓰세요 */
      specs: [
        {
          id: 's1', cat: '자격증', name: '컴퓨터활용능력 1급', grade: '1급', issuer: '대한상공회의소',
          acquired: '', expire: '', number: '', current: false, note: '예시 · 공기업 서류 가점 배점은 공고마다 다릅니다'
        },
        {
          id: 's2', cat: '자격증', name: '한국사능력검정 1급', grade: '1급', issuer: '국사편찬위원회',
          acquired: '', expire: '', number: '', current: false, note: '예시 · 공고별 가점 확인'
        },
        {
          id: 's3', cat: '자격증', name: '물류관리사', grade: '', issuer: '한국산업인력공단',
          acquired: '', expire: '', number: '', current: false, note: '예시'
        },
        {
          id: 's4', cat: '어학', name: 'TOEIC', grade: '예: 800점', issuer: 'ETS',
          acquired: '', expire: '', number: '', current: false, note: '예시 · 어학 반영 여부는 공고 확인'
        },
        {
          id: 's5', cat: '경력', name: '○○ 근무 경력', grade: '직무 · 직급', issuer: '',
          acquired: '', expire: '', number: '', current: true, note: '예시 · 재직 중이면 현재 상태를 체크하세요'
        }
      ],
      /* 취득 목표 스펙 — 앞으로 딸 자격증·어학입니다. 예시이니 내 계획으로 고쳐 쓰세요.
         status: planned(준비 전) · studying(공부 중) · applied(접수 완료) · done(취득 완료) */
      targetSpecs: [
        {
          id: 'ts1', category: '자격증', name: '투자자산운용사', targetDate: '2027-06-20',
          roundOrTarget: '49회 (메인)', orgNote: '1순위 코라드 재무금융 권장', status: 'planned', memo: ''
        },
        {
          id: 'ts2', category: '자격증', name: '재경관리사', targetDate: '2027-07-31',
          roundOrTarget: '134회 (선택 옵션)', orgNote: '회계·세무 심화 (선택)', status: 'planned', memo: ''
        },
        {
          id: 'ts3', category: '어학', name: 'OPIc / 토익스피킹', targetDate: '2027-05-31',
          roundOrTarget: 'OPIc IM2+ / 토스', orgNote: '4순위 기회형(지역전문사원) 대비', status: 'planned', memo: ''
        },
        {
          id: 'ts4', category: '어학', name: 'JLPT N1 / N2', targetDate: '2027-07-04',
          roundOrTarget: '연 2회', orgNote: '일본어 공부 연계 · 가산 우대 기관 대비', status: 'studying', memo: ''
        }
      ],
      /* AI 시대 평생 자격증 지도 64 — 4사분면 × 16칸 = 64종.
         cat: q1(보유·인간 강점) · q2(2027 핵심) · q3(AI 통제·보안·자산) · q4(독점·대면돌봄·노후)
         status: '' 미시작 · 'doing' △ 준비 중 · 'done' ○ 보유·취득 · 'skip' ✕ 보류·제외
         note: 화면에서 적는 메모(목표일·응시회차·교재 등) · custom: 직접 추가한 항목
         ★ 공개 저장소용 기본 목록이라 개인 정보(이름·기관명·가족·일정) 없이 일반화한 표현만 둡니다.
         화면에서 고친 이름·설명·메모·상태는 이 기기와 본인 계정(career.state.v1 · Supabase)에만 저장됩니다. */
      certmap64: {
        version: 1,
        items: [
        /* 1사분면 · 보유·인간 강점 (16) — 이미 가진 자격·경험 · 기본 상태 ○ 보유·취득 */
        { id: "cm-hist", cat: "q1", ico: "史", name: "한국사능검 1급", hint: "보유·서류 5점", status: "done", note: "" },
        { id: "cm-pc", cat: "q1", ico: "PC", name: "컴활 1급", hint: "보유·서류 5점", status: "done", note: "" },
        { id: "cm-box", cat: "q1", ico: "물", name: "물류관리사", hint: "보유·전공 연계", status: "done", note: "" },
        { id: "cm-cart", cat: "q1", ico: "유", name: "유통관리사 2급", hint: "보유 완료", status: "done", note: "" },
        { id: "cm-rail", cat: "q1", ico: "철", name: "철도운송산업기사", hint: "보유·현장 안전", status: "done", note: "" },
        { id: "cm-car", cat: "q1", ico: "차", name: "1종 보통 면허", hint: "보유 완료", status: "done", note: "" },
        { id: "cm-opic", cat: "q1", ico: "SP", name: "OPIc IM2~3", hint: "말하기 이력", status: "done", note: "" },
        { id: "cm-deg", cat: "q1", ico: "學", name: "철도경영물류 학사", hint: "학사·전공 안전망", status: "done", note: "" },
        { id: "cm-work", cat: "q1", ico: "승", name: "승무·대면 대응", hint: "대면·위기대응", status: "done", note: "" },
        { id: "cm-kum", cat: "q1", ico: "구", name: "구몬 일본어", hint: "회화 기반 쌓기", status: "done", note: "" },
        { id: "cm-yt", cat: "q1", ico: "YT", name: "유튜브 기획·운영", hint: "콘텐츠 디렉팅", status: "done", note: "" },
        { id: "cm-blog", cat: "q1", ico: "B", name: "네이버 블로그", hint: "실경험 브랜딩", status: "done", note: "" },
        { id: "cm-ai", cat: "q1", ico: "AI", name: "AI·웹앱 활용", hint: "도구 조율·검수", status: "done", note: "" },
        { id: "cm-mem", cat: "q1", ico: "암", name: "초단기 암기·반복", hint: "자기 학습 강점", status: "done", note: "" },
        { id: "cm-knit", cat: "q1", ico: "뜨", name: "뜨개질·핸드메이드", hint: "아날로그 손감각", status: "done", note: "" },
        { id: "cm-safe", cat: "q1", ico: "안", name: "재난·생존 대비", hint: "안전 실행력", status: "done", note: "" },
        /* 2사분면 · 2027 핵심 (서명·필기) (16) */
        { id: "cm-tax", cat: "q2", ico: "회", name: "전산회계 1급", hint: "2027.01.30 권장", status: "", note: "" },
        { id: "cm-won", cat: "q2", ico: "₩", name: "재경관리사", hint: "2027.03 말 핵심", status: "", note: "" },
        { id: "cm-doc", cat: "q2", ico: "세", name: "전산세무 2급", hint: "2027.04 초 권장", status: "", note: "" },
        { id: "cm-cht", cat: "q2", ico: "투", name: "금융투자분석사", hint: "2027.05.09 권장", status: "", note: "" },
        { id: "cm-stat", cat: "q2", ico: "운", name: "투자자산운용사", hint: "2027.06.20 권장", status: "", note: "" },
        { id: "cm-shld", cat: "q2", ico: "위", name: "재무위험관리사", hint: "2027.08.08 권장", status: "", note: "" },
        { id: "cm-ncs", cat: "q2", ico: "NCS", name: "NCS·디지털능력", hint: "2028 필기 대비", status: "", note: "" },
        { id: "cm-fund", cat: "q2", ico: "기", name: "기금운용·면접토론", hint: "설득·판단·대면", status: "", note: "" },
        { id: "cm-eng", cat: "q2", ico: "700", name: "토익 700+", hint: "세무사 응시 필수", status: "", note: "" },
        { id: "cm-gtel", cat: "q2", ico: "GT", name: "지텔프 L2 65점", hint: "토익 대체 옵션", status: "", note: "" },
        { id: "cm-eng2", cat: "q2", ico: "850", name: "토익 850+", hint: "어학 고득점 목표", status: "", note: "" },
        { id: "cm-acct", cat: "q2", ico: "원", name: "회계원리·원가", hint: "심화교재 1~5권", status: "", note: "" },
        { id: "cm-fin", cat: "q2", ico: "재", name: "세법·재무관리", hint: "의사결정 핵심", status: "", note: "" },
        { id: "cm-writ", cat: "q2", ico: "논", name: "논술·비판적사고", hint: "면접·서술 강점", status: "", note: "" },
        { id: "cm-spk", cat: "q2", ico: "말", name: "발표·커뮤니케이션", hint: "AI가 못 하는 설득", status: "", note: "" },
        { id: "cm-eth", cat: "q2", ico: "윤", name: "회계·세무 윤리", hint: "법적 책임 판단", status: "", note: "" },
        /* 3사분면 · AI 통제·보안·자산 (16) */
        { id: "cm-aice", cat: "q3", ico: "AI", name: "AICE Associate", hint: "AI 활용 국가공인", status: "", note: "" },
        { id: "cm-bigd", cat: "q3", ico: "BD", name: "빅데이터분석기사", hint: "AI·데이터 상위", status: "", note: "" },
        { id: "cm-cppg", cat: "q3", ico: "보", name: "CPPG (개인정보)", hint: "AI 개인정보 보안", status: "", note: "" },
        { id: "cm-cisa", cat: "q3", ico: "감", name: "CISA (정보감사)", hint: "AI 시스템 감사", status: "", note: "" },
        { id: "cm-sec", cat: "q3", ico: "安", name: "정보보안기사", hint: "사이버 보안 필수", status: "", note: "" },
        { id: "cm-adsp", cat: "q3", ico: "AD", name: "ADsP", hint: "데이터 해석 입문", status: "", note: "" },
        { id: "cm-db", cat: "q3", ico: "SQL", name: "SQLD", hint: "데이터 추출 검증", status: "", note: "" },
        { id: "cm-gen", cat: "q3", ico: "G+", name: "생성형 AI·자동화", hint: "업무 설계·디렉팅", status: "", note: "" },
        { id: "cm-crdt", cat: "q3", ico: "신", name: "신용분석사", hint: "기업 리스크 판단", status: "", note: "" },
        { id: "cm-afpk", cat: "q3", ico: "FP", name: "AFPK · CFP", hint: "복합 자산설계", status: "", note: "" },
        { id: "cm-jlpt", cat: "q3", ico: "語", name: "JLPT N2 → N1", hint: "대면 소통·문화", status: "", note: "" },
        { id: "cm-bjt", cat: "q3", ico: "日", name: "BJT 비즈니스 일본", hint: "협상·실전 회화", status: "", note: "" },
        { id: "cm-trad", cat: "q3", ico: "무", name: "국제무역사 1급", hint: "통관·계약 리스크", status: "", note: "" },
        { id: "cm-soc", cat: "q3", ico: "통", name: "사회조사분석 2급", hint: "현장 조사·해석", status: "", note: "" },
        { id: "cm-inv", cat: "q3", ico: "ETF", name: "ETF·세금·부동산", hint: "장기 투자·절세", status: "", note: "" },
        { id: "cm-edit", cat: "q3", ico: "기", name: "콘텐츠 기획·연출", hint: "AI 못 넘는 취향", status: "", note: "" },
        /* 4사분면 · 독점·대면돌봄·노후 (16) — 마지막 항목은 기본 상태 ✕ 보류·제외 */
        { id: "cm-cta", cat: "q4", ico: "★", name: "세무사(CTA)", hint: "법정 독점·학점X", status: "", note: "" },
        { id: "cm-prac", cat: "q4", ico: "수", name: "실무수습", hint: "퇴직 후 기한X", status: "", note: "" },
        { id: "cm-open", cat: "q4", ico: "業", name: "개인 세무사무소", hint: "AI 쓰는 대표자", status: "", note: "" },
        { id: "cm-kids", cat: "q4", ico: "육", name: "보육교사 2급", hint: "대면 돌봄 핵심", status: "", note: "" },
        { id: "cm-wald", cat: "q4", ico: "발", name: "발도르프·그림책", hint: "아이 감성·놀이", status: "", note: "" },
        { id: "cm-mind", cat: "q4", ico: "심", name: "아동심리상담사", hint: "대면 마음 돌봄", status: "", note: "" },
        { id: "cm-clin", cat: "q4", ico: "상", name: "임상·청소년상담", hint: "국가자격 상담", status: "", note: "" },
        { id: "cm-kor2", cat: "q4", ico: "한", name: "한국어교원 2급", hint: "문화·대면 튜터", status: "", note: "" },
        { id: "cm-home", cat: "q4", ico: "집", name: "공인중개사", hint: "거래 책임·협상", status: "", note: "" },
        { id: "cm-hous", cat: "q4", ico: "주", name: "주택관리사", hint: "현장 시설·법정", status: "", note: "" },
        { id: "cm-boat", cat: "q4", ico: "손", name: "손해평가사", hint: "현장 실사·판단", status: "", note: "" },
        { id: "cm-care", cat: "q4", ico: "복", name: "사회복지사 2급", hint: "인간 돌봄·기관", status: "", note: "" },
        { id: "cm-talk", cat: "q4", ico: "진", name: "직업상담사 2급", hint: "인생·진로 코칭", status: "", note: "" },
        { id: "cm-mgmt", cat: "q4", ico: "경", name: "경영지도사", hint: "기업 전략 자문", status: "", note: "" },
        { id: "cm-labr", cat: "q4", ico: "노", name: "노무사 · 관세사", hint: "법정 독점 전문직", status: "", note: "" },
        { id: "cm-skip", cat: "q4", ico: "X", name: "AI 대체·제외 목록", hint: "단순 툴·중복·번역", status: "skip", note: "GTQ · FAT/TAT 중복 · 워드/ITQ/CS리더스 · 한국어교원 3급 · 단순 행정서식 · 단순 번역" }
        ],
        updatedAt: 0
      },
      goals: [
        { id: 'g1', title: '이직 준비', cat: '진로', status: '준비 중', progress: 0, next: '목표 기관 공고 확인 → 서류 → 필기 → 면접 순서로 정리', link: '' },
        { id: 'g2', title: '부업 수익화', cat: '수익', status: '운영 중', progress: 0, next: '콘텐츠 주 1회 발행 · 수익화 요건 확인', link: '' },
        { id: 'g3', title: '일본어 공부', cat: '공부', status: '진행 중', progress: 0, next: '교재 진도표를 정해 두고 주 3회', link: '' },
        { id: 'g4', title: '휴직 · 복직 관리', cat: '보험', status: '유지 중', progress: 0, next: '복직 시점과 조건은 개인 일정으로 정리', link: '' }
      ],
      links: [
        { label: '알리오 공공기관 경영정보', url: 'https://alio.go.kr/' },
        { label: 'NCS 공공기관 채용정보시스템', url: 'https://www.ncs.go.kr/' },
        { label: '사람인 채용공고', url: 'https://www.saramin.co.kr/' }
      ],
      /* 공통 경험·에피소드 은행 — 빈칸으로 두고 직접 채우는 소재 카드 */
      episodes: [
        { id: 'ep1', title: '돌발상황 대응 경험', tags: '문제해결/현장', body: '' },
        { id: 'ep2', title: '우선순위를 판단한 경험', tags: '책임/판단', body: '' },
        { id: 'ep3', title: '혼자 끝까지 해낸 일', tags: '실행력/자기개발', body: '' }
      ],
      library: {
        announcements: [],
        sites: [
          { id: 'st1', label: '알리오 공공기관 경영정보', url: 'https://alio.go.kr/', note: '기관 보수·정원·경영공시 확인' },
          { id: 'st2', label: 'NCS 공공기관 채용정보시스템', url: 'https://www.ncs.go.kr/', note: '공공기관 채용공고 모아보기' },
          { id: 'st3', label: '사람인 채용공고', url: 'https://www.saramin.co.kr/', note: '기관별 채용 페이지 검색' }
        ],
        materials: []
      }
    },
    /* 인생계획 — 범용 템플릿 (직접 채워 쓰는 빈 카드) */
    life: {
      /* 가족 100세 생애표 — 예시 구성원입니다. 이름·출생연도를 직접 고쳐 쓰세요.
         (공개 저장소이므로 실제 출생연도를 넣지 않았습니다) */
      people: [
        { id: 'pp1', name: '나', birth: 1990, planned: false },
        { id: 'pp2', name: '배우자', birth: 1990, planned: false }
      ],
      ageNotes: {},
      /* 저축 대시보드 — 기본은 빈 상태입니다. 실제 잔액·계좌번호 같은 정보는
         공개 코드에 넣지 않고, 화면에서 넣은 값만 이 기기·내 계정에 저장됩니다. */
      savings: {
        monthlyBudget: 0,
        items: [],
        checklist: [
          { id: 'sc1', text: '적립액·납입액 조정 (소득·물가 변화 반영)', done: false, memo: '' },
          { id: 'sc2', text: '만기·갱신 확인 (적금·청약·보험)', done: false, memo: '' },
          { id: 'sc3', text: '비상금 개월 수 점검 (생활비 3~6개월분)', done: false, memo: '' },
          { id: 'sc4', text: '목표 금액 다시 계산 (교육비·집값·물가)', done: false, memo: '' },
          { id: 'sc5', text: '금리·상품 비교 (예금·적금·연금저축)', done: false, memo: '' },
          { id: 'sc6', text: '세제 혜택 확인 (청약저축·연금저축·ISA 한도)', done: false, memo: '' }
        ],
        lastReview: ''
      },
      /* 아이 성장 대시보드 — 실제 이름·생년월일은 공개 코드에 넣지 않았습니다.
         화면에서 '첫째 아이'의 이름과 출생연월을 직접 고쳐 쓰세요. */
      child: {
        kids: [
          {
            id: 'kd1', name: '첫째 아이', birth: '',
            stages: {},
            profile: { likes: [], interests: [], strengths: [], cautions: [], rhythm: [] },
            logs: []
          }
        ],
        activeId: 'kd1',
        lastStage: ''
      },
      /* 2027 만다라트 (81칸) — 9개 블록 × 9칸, blocks[4]가 가운데 블록(8기둥 + 핵심 문장).
         각 블록의 4번째 칸(가운데)은 기둥 문구로, 가운데 블록의 같은 칸과 항상 같은 값입니다.
         status: '' 미시작 · 'doing' △ 진행 중 · 'done' ○ 완료 · 'hold' ✕ 보류
         ★ 공개 저장소용 기본 문구라 실제 이름 대신 '나·배우자·아이' 같은 일반 표현만 둡니다.
         화면에서 고친 문구·색은 이 기기와 본인 계정(career.state.v1 · Supabase)에만 저장됩니다. */
      mandalart: {
        version: 1,
        title: '2027년\n성장하는 나\nfor 행복',
        blocks: [
          /* 0 · 코라드·자격증 (rose) */
          ['전산회계 1급\n(1/30)', '재경관리사\n(3월 말)', '전산세무 2급\n(4월 초)',
            '금융투자분석\n(5/9)', '코라드\n자격증', '투자자산운용\n(6/20)',
            '재무위험관리\n(8/8)', '심화교재\n1~5권 완독', '출산 전\n80~90% 완성'],
          /* 1 · 둘째·건강한 몸 (mint) */
          ['임신 시도·준비', '엽산·철분\n영양제 챙기기', '산전·치과\n정기검진',
            '건강한 출산', '둘째 ·\n건강한 몸', '수면·체력\n무리 금지',
            '따뜻한 식단\n집밥 챙기기', '출산 후 회복\n가벼운 산책', '1일 1회\n긍정 문장 쓰기'],
          /* 2 · 돈·3단 엔진 (amber) */
          ['지출 줄이기\n가계부 기록', '투자·부동산\n기초 공부', '청년미래적금\n3차 신청',
            '청년문화패스\n혜택 챙기기', '돈 ·\n3단 엔진', '실손24\n미청구 확인',
            '내 집 마련\n저축 점검', '고정비·구독\n다이어트', '부업·수익화\n꾸준한 씨앗'],
          /* 3 · 일본어·어학 성장 (sky) */
          ['구몬 일본어\n밀림 방지', '회화 100상황\n지리 완독', '통합 단어장\n매일 10분',
            '봄 여행\n실전 회화', '일본어\n어학 성장', 'JLPT N2\n준비·응시',
            '애니·영상\n귀 트기 루틴', '영어 감 유지\n토익 준비', '주 1회\n누적 복습'],
          /* 4 · 가운데 블록 — 8가지 기둥 + 핵심 문장 */
          ['코라드\n자격증', '둘째 ·\n건강한 몸', '돈 ·\n3단 엔진',
            '일본어\n어학 성장', '2027년\n성장하는 나\nfor 행복', '현명한\n가족 생활',
            '좋은 습관\n교양·지식', '나에게\n행복 주는 것', '풋사과\n자기관리'],
          /* 5 · 현명한 가족 생활 (pink) */
          ['배우자와\n따뜻한 대화', '교대 근무\n서로 배려', '아이 놀이\n책·애착',
            '거실 TV 줄이기\n건강 환경', '현명한\n가족 생활', '아이 성장기록\n꾸준히',
            '양가·시부모님\n잘 챙기기', '둘째 맞이\n가족 준비', '집 정리\n미니멀 루틴'],
          /* 6 · 좋은 습관·교양·지식 (violet) */
          ['인생 지식 도감\n매일 보기', '신문·경제뉴스\n흐름 읽기', '한 달 1~2권\n독서하기',
            '필사·마음기록\n정리하기', '좋은 습관\n교양·지식', '아침 7시\n브리핑 루틴',
            '미디어 중독\n조금씩 줄이기', '완벽주의\n내려놓기', '작은 성취\n즉시 칭찬'],
          /* 7 · 나에게 행복 주는 것 (orange) */
          ['봄 여자 여행', '1월 콘서트\n마음껏 즐김', '애니·만화\n덕질 타임',
            '맛있는 한식\n떡볶이 데이', '나에게\n행복 주는 것', '뜨개질·만들기\n소소한 취미',
            '좋아하는 향수\n기분 전환', '소중한 친구\n다정한 모임', '나만의 조용한\n30분 사수'],
          /* 8 · 풋사과 자기관리 (emerald) */
          ['미야자키 아오이\n맑은 무드', '톤업선크림+\n쿨톤 립', '피부·머릿결\n눈썹 관리',
            '머리 길러서\n묶음머리', '풋사과\n자기관리', '155cm 단정\n코디 공식',
            '콤플렉스\n내려놓기', '천천히\n자연스럽게 예쁨', '거울 보며\n살짝 웃기']
        ],
        /* 칸별 상태 — 처음에는 모두 미시작('')입니다 */
        status: [
          ['', '', '', '', '', '', '', '', ''],
          ['', '', '', '', '', '', '', '', ''],
          ['', '', '', '', '', '', '', '', ''],
          ['', '', '', '', '', '', '', '', ''],
          ['', '', '', '', '', '', '', '', ''],
          ['', '', '', '', '', '', '', '', ''],
          ['', '', '', '', '', '', '', '', ''],
          ['', '', '', '', '', '', '', '', ''],
          ['', '', '', '', '', '', '', '', '']
        ],
        updatedAt: 0
      },
      /* 재난대비 물품 64 체크리스트 — 4갈래(생존가방 72시간 · 아기 & 임산부 전용 · 집에서 버티기 2주+ · 대피 / 문서 / 점검) × 16개.
         status: '' 미보유 · 'low' △ 부족·임박 · 'have' ○ 보유 완료 · 'na' ✕ 해당없음
         note: 화면에서 적는 위치·소비기한 메모(기본 빈칸) · custom: 직접 추가한 물품
         ★ 공개 저장소용 기본 목록이라 이름·주소·단지명 같은 개인 정보는 없습니다.
         화면에서 고친 이름·메모·상태는 이 기기와 본인 계정(career.state.v1 · Supabase)에만 저장됩니다. */
      disaster: {
        version: 1,
        items: [
        /* 생존가방 72시간 (16) */
        { id: "bag-h2o", cat: "bag", ico: "水", name: "생수 (1인 3L/일)", hint: "3일분 즉시 휴대", status: '', note: '' },
        { id: "bag-bar", cat: "bag", ico: "食", name: "전투식량·에너지바", hint: "조리 불필요 식량", status: '', note: '' },
        { id: "bag-med", cat: "bag", ico: "藥", name: "비상약·해열·지사", hint: "상비약 파우치", status: '', note: '' },
        { id: "bag-lamp", cat: "bag", ico: "燈", name: "손전등·헤드랜턴", hint: "양손 자유 확보", status: '', note: '' },
        { id: "bag-bat", cat: "bag", ico: "電", name: "건전지·보조배터리", hint: "충전 100% 유지", status: '', note: '' },
        { id: "bag-tool", cat: "bag", ico: "공", name: "멀티툴·가위·칼", hint: "다용도 공구", status: '', note: '' },
        { id: "bag-wstl", cat: "bag", ico: "호", name: "호루라기", hint: "매몰 구조 신호", status: '', note: '' },
        { id: "bag-foil", cat: "bag", ico: "보", name: "은박 보온담요", hint: "저체온증 방지", status: '', note: '' },
        { id: "bag-mask", cat: "bag", ico: "마", name: "KF94·방독마스크", hint: "연기·분진 차단", status: '', note: '' },
        { id: "bag-fire", cat: "bag", ico: "火", name: "라이터·방수성냥", hint: "점화 수단 예비", status: '', note: '' },
        { id: "bag-filt", cat: "bag", ico: "정", name: "간이 정수필터", hint: "비상 식수 확보", status: '', note: '' },
        { id: "bag-rain", cat: "bag", ico: "우", name: "우비·비상 판초", hint: "방풍·방수", status: '', note: '' },
        { id: "bag-wipe", cat: "bag", ico: "물", name: "물티슈·위생팩", hint: "단수 대비 세정", status: '', note: '' },
        { id: "bag-band", cat: "bag", ico: "응", name: "소독제·밴드·거즈", hint: "응급처치 키트", status: '', note: '' },
        { id: "bag-doc", cat: "bag", ico: "證", name: "신분증·가족사본", hint: "방수지퍼백 보관", status: '', note: '' },
        { id: "bag-cash", cat: "bag", ico: "₩", name: "비상 현금(소액)", hint: "천원·만원권 위주", status: '', note: '' },

        /* 아기 & 임산부 전용 (16) */
        { id: "baby-milk", cat: "baby", ico: "분", name: "스틱 분유·액상", hint: "무가열 수유 가능", status: '', note: '' },
        { id: "baby-botl", cat: "baby", ico: "젖", name: "일회용 젖병비닐", hint: "설거지 불가 대비", status: '', note: '' },
        { id: "baby-food", cat: "baby", ico: "이", name: "파우치 이유식", hint: "상온 보관 가능", status: '', note: '' },
        { id: "baby-tea", cat: "baby", ico: "차", name: "아기 물·보리차", hint: "소용량 팩", status: '', note: '' },
        { id: "baby-diap", cat: "baby", ico: "기", name: "기저귀 (3~5일분)", hint: "압축팩 보관", status: '', note: '' },
        { id: "baby-bwip", cat: "baby", ico: "티", name: "아기 전용 물티슈", hint: "넉넉히 예비", status: '', note: '' },
        { id: "baby-crm", cat: "baby", ico: "크", name: "발진크림·바셀린", hint: "피부 보호", status: '', note: '' },
        { id: "baby-bmed", cat: "baby", ico: "해", name: "아기 해열제 2종", hint: "교차 복용 대비", status: '', note: '' },
        { id: "baby-temp", cat: "baby", ico: "온", name: "체온계·흡입기", hint: "건강 즉시 체크", status: '', note: '' },
        { id: "baby-slng", cat: "baby", ico: "띠", name: "아기띠·슬링", hint: "양손 이동 필수", status: '', note: '' },
        { id: "baby-clth", cat: "baby", ico: "옷", name: "아기 여벌·담요", hint: "내의·양말·모자", status: '', note: '' },
        { id: "baby-bdoc", cat: "baby", ico: "첩", name: "아기수첩·접종사본", hint: "진료 기록 예비", status: '', note: '' },
        { id: "baby-toy", cat: "baby", ico: "인", name: "애착인형·작은책", hint: "대피소 안정감", status: '', note: '' },
        { id: "baby-pad", cat: "baby", ico: "산", name: "산모용 위생패드", hint: "임산부·비상 겸용", status: '', note: '' },
        { id: "baby-vit", cat: "baby", ico: "약", name: "엽산·처방약 여유", hint: "최소 2주치 확보", status: '', note: '' },
        { id: "baby-snk", cat: "baby", ico: "간", name: "아기 간식·과자", hint: "울음·긴장 완화", status: '', note: '' },

        /* 집에서 버티기 2주+ (16) */
        { id: "home-wbox", cat: "home", ico: "水+", name: "생수 2L 박스(다량)", hint: "2주~1개월 기준", status: '', note: '' },
        { id: "home-rice", cat: "home", ico: "米", name: "쌀·즉석밥·누룽지", hint: "장기 보관 주식", status: '', note: '' },
        { id: "home-can", cat: "home", ico: "캔", name: "통조림 (참치·콩)", hint: "단백질 비축", status: '', note: '' },
        { id: "home-nood", cat: "home", ico: "면", name: "라면·건면·파스타", hint: "고열량 비상식", status: '', note: '' },
        { id: "home-nuts", cat: "home", ico: "견", name: "오트밀·견과·초코", hint: "조리X 고영양", status: '', note: '' },
        { id: "home-salt", cat: "home", ico: "염", name: "소금·설탕·기름", hint: "기본 조미료", status: '', note: '' },
        { id: "home-brnr", cat: "home", ico: "버", name: "휴대버너·부탄가스", hint: "정전 취사 대비", status: '', note: '' },
        { id: "home-solr", cat: "home", ico: "太", name: "랜턴·태양광충전", hint: "장기 정전 대비", status: '', note: '' },
        { id: "home-pwr", cat: "home", ico: "PW", name: "파워뱅크 (인산철)", hint: "전력 백업", status: '', note: '' },
        { id: "home-rad", cat: "home", ico: "라", name: "자가발전 라디오", hint: "통신 두절 대비", status: '', note: '' },
        { id: "home-wc", cat: "home", ico: "WC", name: "간이화장실·응고제", hint: "단수 위생 필수", status: '', note: '' },
        { id: "home-tiss", cat: "home", ico: "휴", name: "두루마리·대용량", hint: "생활 위생 비축", status: '', note: '' },
        { id: "home-zip", cat: "home", ico: "지", name: "지퍼백·랩·호일", hint: "보관·차단 멀티", status: '', note: '' },
        { id: "home-bag", cat: "home", ico: "봉", name: "쓰레기봉투·장갑", hint: "위생·정리용", status: '', note: '' },
        { id: "home-ext", cat: "home", ico: "소", name: "소화기·방연마스크", hint: "화재 초동 대응", status: '', note: '' },
        { id: "home-hot", cat: "home", ico: "핫", name: "핫팩·보온 침낭", hint: "겨울 정전 난방", status: '', note: '' },

        /* 대피 / 문서 / 점검 (16) */
        { id: "info-map", cat: "info", ico: "地", name: "지하 대피소 동선", hint: "실제 1회 걸어보기", status: '', note: '' },
        { id: "info-app", cat: "info", ico: "앱", name: "안전디딤돌 앱", hint: "오프라인 지도 저장", status: '', note: '' },
        { id: "info-call", cat: "info", ico: "☎", name: "비상연락망 인쇄", hint: "가족 번호 수첩", status: '', note: '' },
        { id: "info-meet", cat: "info", ico: "만", name: "만남의 장소 2곳", hint: "동네·외곽 합의", status: '', note: '' },
        { id: "info-book", cat: "info", ico: "요", name: "국민행동요령 인쇄", hint: "지진·화재·민방위", status: '', note: '' },
        { id: "info-insr", cat: "info", ico: "보", name: "등본·보험증권", hint: "USB·종이 이중보관", status: '', note: '' },
        { id: "info-key", cat: "info", ico: "키", name: "차키·예비열쇠", hint: "가방 옆 고정 위치", status: '', note: '' },
        { id: "info-fuel", cat: "info", ico: "유", name: "차량 연료 절반↑", hint: "상시 주유 습관", status: '', note: '' },
        { id: "info-ckit", cat: "info", ico: "車", name: "차량용 비상키트", hint: "담요·물·삼각대", status: '', note: '' },
        { id: "info-ear", cat: "info", ico: "귀", name: "귀마개·수면안대", hint: "대피소 숙면 대비", status: '', note: '' },
        { id: "info-mat", cat: "info", ico: "매", name: "접이식 매트", hint: "냉기 차단 바닥재", status: '', note: '' },
        { id: "info-toil", cat: "info", ico: "세", name: "치약·칫솔·수건", hint: "대피소 위생키트", status: '', note: '' },
        { id: "info-chk1", cat: "info", ico: "3월", name: "상반기 소비기한", hint: "3월 전체 점검", status: '', note: '' },
        { id: "info-chk2", cat: "info", ico: "9월", name: "하반기 소비기한", hint: "9월 전체 점검", status: '', note: '' },
        { id: "info-sim", cat: "info", ico: "모", name: "가족 대피 리허설", hint: "연 1회 모의 이동", status: '', note: '' },
        { id: "info-gold", cat: "info", ico: "금", name: "비상금 분산 보관", hint: "소액권+계좌 분리", status: '', note: '' }
        ],
        updatedAt: 0
      },
      milestones: [
        { id: 'lm1', when: '2026', title: '올해 정리', note: '건강 검진 · 생활 리듬 점검', done: false },
        { id: 'lm2', when: '2027 상반기', title: '가족 계획', note: '둘째 계획 · 집안 준비', done: false },
        { id: 'lm3', when: '2027 하반기', title: '진로 준비', note: '지원 → 서류 → 필기 → 면접', done: false },
        { id: 'lm4', when: '2029', title: '복직 또는 이직', note: '일하는 방식 정리', done: false },
        { id: 'lm5', when: '2036', title: '10년 버킷리스트', note: '해외여행 · 장기 체류', done: false }
      ],
      areas: [
        {
          id: 'ar_family', name: '가족 · 육아', note: '미디어 환경 · 교육 방향',
          items: [
            { id: 'li1', title: '아이 미디어 습관 정하기', note: '하루 몇 분인지 정해 두기', progress: 0 },
            { id: 'li2', title: '놀이 환경 정리', note: '장난감·책 순환', progress: 0 },
            { id: 'li3', title: '가족 기록 남기기', note: '월 1회 사진·한 줄 일기', progress: 0 }
          ]
        },
        {
          id: 'ar_home', name: '주거 · 저축', note: '매매 · 저축 목표',
          items: [
            { id: 'li4', title: '주거 목표 정하기', note: '지역·평형·예산', progress: 0 },
            { id: 'li5', title: '저축 목표 점검', note: '월 저축액 확인', progress: 0 },
            { id: 'li6', title: '가계부 정리', note: '월 1회', progress: 0 }
          ]
        },
        {
          id: 'ar_side', name: '부업 · 수익화', note: '콘텐츠 · 블로그',
          items: [
            { id: 'li7', title: '콘텐츠 주 1회 발행', note: '채널·주제 정하기', progress: 0 },
            { id: 'li8', title: '수익화 요건 확인', note: '구독자·시청시간·광고 조건', progress: 0 }
          ]
        },
        {
          id: 'ar_travel', name: '여행 · 취미 · 버킷리스트', note: '여행 · 취미',
          items: [
            { id: 'li9', title: '국내 여행 1회', note: '가까운 곳부터', progress: 0 },
            { id: 'li10', title: '10년 버킷리스트 해외여행', note: '후보 도시 2~3곳', progress: 0 },
            { id: 'li11', title: '취미 작품 1개 완성', note: '뜨개질·그림 등', progress: 0 }
          ]
        }
      ]
    },
    orgs: [
      {
        id: 'korad',
        rankLabel: '1',
        name: '한국원자력환경공단',
        sub: 'KORAD',
        role: '재무·회계 · 일반직',
        placeholder: false,
        note: '본사 고정 근무 · 근무지·전형은 공고로 확인',
        next: '연간 채용계획 확인 → 공고 일정 정리',
        recruitUrl: 'https://korad.scout.co.kr/',
        recruitNote: '채용 홈페이지 · 공고·전형 일정 확인',
        focusNote: '필기 비중이 큰 기관 · NCS + 전공(재무·회계·세무) 구성',
        facts: [
          { k: '본사', v: '경북 경주시 충효천길 19' },
          { k: '전형', v: '서류 → 필기 → 면접 (공고별 확인)' },
          { k: '필기', v: 'NCS 직업기초능력(디지털능력 포함) + 전공(재무·회계·세무·기금운용)' },
          { k: '서류', v: '자격증 가점 방식 · 어학 반영 여부는 공고 확인' },
          { k: '보수', v: '공시 기준 평균보수·신입 초임은 알리오에서 확인' },
          { k: '근무조건', v: '가족친화인증 기관 · 육아휴직 제도 운영 (공고 확인)' }
        ],
        bonus: {
          note: '가점 항목·배점은 공고마다 다릅니다. 공고가 뜨면 [가점 기준 추가]로 배점을 넣으면 내 스펙과 자동 집계됩니다.',
          items: [
            { id: 'bo1', label: '컴퓨터활용능력 1급', points: 5, match: '컴퓨터활용능력' },
            { id: 'bo2', label: '한국사능력검정 1급', points: 5, match: '한국사' }
          ]
        },
        recSpecs: [
          { id: 'rs1', label: '투자자산운용사' },
          { id: 'rs2', label: '재경관리사' },
          { id: 'rs3', label: '전산회계/세무' }
        ],
        certs: [
          { id: 'c1', name: '투자자산운용사', round: '', exam: '', applyFrom: '', applyTo: '', role: 'main', status: '준비 중' },
          { id: 'c2', name: '재경관리사', round: '', exam: '', applyFrom: '', applyTo: '', role: 'option', status: '선택 옵션' }
        ],
        books: [
          book('b1', '회계원리 기본서', '', '회계원리'),
          book('b2', '회계학 기본서', '', '회계학'),
          book('b3', '재무관리 기본서', '', '재무관리'),
          book('b4', 'NCS 기본서', '', 'NCS 통합')
        ],
        exam: {
          note: '공고문의 문항 수를 그대로 옮겨 적으면 진도 관리가 쉬워집니다.',
          parts: [
            { id: 'kp1', kind: 'NCS', name: 'NCS 직업기초능력', q: 0, note: '디지털능력 포함 여부 확인' },
            { id: 'kp2', kind: '전공', name: '재무·회계·세무', q: 0, note: '공고별 문항 수 확인' }
          ]
        },
        roadmap: [
          { id: 'kr1', month: '2027-01', focus: '회계원리 1~2장 · NCS 이론 시작', done: false, note: '' },
          { id: 'kr2', month: '2027-02', focus: '회계원리 마무리 · 객관식 회전', done: false, note: '' },
          { id: 'kr3', month: '2027-03', focus: '회계학 심화 · 재무관리 시작', done: false, note: '' },
          { id: 'kr4', month: '2027-04', focus: '재무관리 핵심 · 기출 회전', done: false, note: '' },
          { id: 'kr5', month: '2027-05', focus: '전공 단원 정리 · 모의 1회', done: false, note: '' },
          { id: 'kr6', month: '2027-06', focus: 'NCS 속도 훈련 · 자격증 응시', done: false, note: '' },
          { id: 'kr7', month: '2027-07', focus: '오답 회전 · 취약 단원 보완', done: false, note: '' },
          { id: 'kr8', month: '2027-08', focus: '모의 2회 · 자소서 소재 완성', done: false, note: '' }
        ],
        letters: [
          { id: 'kl1', q: '지원동기와 입사 후 포부', limit: 0, draft: '', status: '미작성', tip: '기관의 사업과 지원 직무를 한 줄로 연결해 보세요. ' + LETTER_TIP_LIMIT },
          { id: 'kl2', q: '성격의 장점과 단점, 보완하려는 노력', limit: 0, draft: '', status: '미작성', tip: '이전 경험에서 나온 근거를 붙이면 설득력이 생깁니다.' },
          { id: 'kl3', q: '가장 힘들었던 경험과 극복 과정', limit: 0, draft: '', status: '미작성', tip: '상황 → 행동 → 결과가 보이게.' },
          { id: 'kl4', q: '협업 또는 갈등 해결 경험', limit: 0, draft: '', status: '미작성', tip: '내가 잘한 것보다 함께 만든 결과 중심으로.' },
          { id: 'kl5', q: '기관의 주요 사업을 이해하고 있는지, 지원 직무와 연결해 기술', limit: 0, draft: '', status: '미작성', tip: '공단 사업을 먼저 한 장으로 정리해 두고 쓰세요.' }
        ],
        interviews: [
          { id: 'ki1', name: '1차 면접', type: '직무·인성', note: '차수·방식은 공고로 확인' }
        ],
        questions: [
          { id: 'kq1', stage: '1차 면접', q: '이전 경험이 지원 직무에 어떻게 도움이 됩니까?', a: '', done: false },
          { id: 'kq2', stage: '1차 면접', q: '기관의 주요 사업을 아는 만큼 설명해 보세요.', a: '', done: false },
          { id: 'kq3', stage: '1차 면접', q: '가장 기억에 남는 민원 응대 사례와 배운 점은?', a: '', done: false }
        ],
        curriculum: emptyCurriculum(),
        stages: [
          {
            id: 'doc', label: '서류전형', items: [
              { id: 'd1', text: '공고문·직무기술서 확인', done: false },
              { id: 'd2', text: '가점 요건 확인 (자격증·어학·지역)', done: false },
              { id: 'd3', text: '자소서 소재 정리', done: false }
            ]
          },
          {
            id: 'test', label: '필기전형', items: [
              { id: 't1', text: 'NCS 직업기초능력 대비', done: false },
              { id: 't2', text: '전공 1회독', done: false },
              { id: 't3', text: '기출 3회분 풀이', done: false }
            ]
          },
          {
            id: 'interview', label: '면접전형', items: [
              { id: 'i1', text: '직무 경험 연결 정리', done: false },
              { id: 'i2', text: '지원동기·포부 초안', done: false }
            ]
          }
        ],
        memo: ''
      },
      {
        id: 'phsisul',
        name: '포항시시설관리공단',
        sub: '지방공기업',
        role: '사무직 · 행정',
        rankLabel: '2-1',
        placeholder: false,
        note: '지자체 산하 지방공기업 · 지역제한 여부는 공고에서 확인',
        next: '상반기 공채 공고 확인 · 거주 요건 확인',
        recruitUrl: 'https://www.phsisul.org/',
        recruitNote: '채용 홈페이지 · 공고·원서접수 확인',
        focusNote: '지방공기업 공채 · 필기는 NCS + 일반상식 중심',
        facts: [
          { k: '기관 성격', v: '지방자치단체 산하 지방공기업(시설관리공단)' },
          { k: '채용 직급', v: '사무직 (공고별 확인)' },
          { k: '근무지', v: '공영주차장·체육·수영시설 등 사업장' },
          { k: '지역제한', v: '공고에 따라 거주 요건이 붙습니다 (공고문 확인)' },
          { k: '전형', v: '서류 → 필기(NCS + 일반상식·직무) → 면접' },
          { k: '근무조건', v: '주5일 일근 · 전국 전보 없음' }
        ],
        bonus: {
          note: '지방공기업은 공고마다 가점표가 다릅니다. 공고가 뜨면 [가점 기준 추가]로 배점을 넣으세요.',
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
          book('fb1', 'NCS 기본서', '', 'NCS 통합'),
          book('fb2', '일반상식 기본서', '', '일반상식')
        ],
        exam: {
          note: '공고가 뜨면 필기 과목·문항 수를 그대로 옮겨 적어 두세요.',
          parts: [
            { id: 'fp1', kind: 'NCS', name: 'NCS 직업기초능력', q: 0, note: '공고별 문항 수 확인' },
            { id: 'fp2', kind: '전공', name: '일반상식·직무', q: 0, note: '지방공기업 상식 포함' }
          ]
        },
        roadmap: [],
        letters: [
          { id: 'fl1', q: '지원동기 — 왜 이 기관인가', limit: 0, draft: '', status: '미작성', tip: '지역·사업 이해·정착 의지를 한 줄로 연결. ' + LETTER_TIP_LIMIT },
          { id: 'fl2', q: '지역 인재로서의 각오 (지역제한 공고일 때)', limit: 0, draft: '', status: '미작성', tip: '' },
          { id: 'fl3', q: '공단 사업(주차·체육·수영시설)에 대한 이해', limit: 0, draft: '', status: '미작성', tip: '' },
          { id: 'fl4', q: '민원·현장 응대 경험', limit: 0, draft: '', status: '미작성', tip: '' },
          { id: 'fl5', q: '성격의 장단점', limit: 0, draft: '', status: '미작성', tip: '' }
        ],
        interviews: [
          { id: 'fi1', name: '1차 면접', type: '직무·인성', note: '공고 확인' }
        ],
        questions: [
          { id: 'fq1', stage: '1차 면접', q: '이 지역에서 계속 일할 수 있습니까?', a: '', done: false },
          { id: 'fq2', stage: '1차 면접', q: '공단의 어떤 사업이 가장 개선이 필요하다고 봅니까?', a: '', done: false },
          { id: 'fq3', stage: '1차 면접', q: '시설 이용자의 불만을 어떻게 처리하시겠습니까?', a: '', done: false }
        ],
        curriculum: emptyCurriculum(),
        stages: [
          {
            id: 'doc', label: '서류전형', items: [
              { id: 'fd1', text: '공고문·직무기술서 확인', done: false },
              { id: 'fd2', text: '거주 요건(거주기간) 확인', done: false },
              { id: 'fd3', text: '자소서 소재 정리', done: false }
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
              { id: 'fi9', text: '정착 의지·공단 사업 이해 답변', done: false }
            ]
          }
        ],
        memo: '시설관리·주차·체육시설 운영이라 현장 응대 경험이 강점으로 쓰입니다.'
      },
      {
        id: 'gbsinbo',
        name: '지역신용보증재단',
        sub: '지역신용보증재단',
        role: '일반직 · 보증·심사',
        rankLabel: '2-2',
        placeholder: false,
        note: '지역 출자 재단 · 전국 전보 없이 지역 내 순환',
        next: '공채 공고 확인 · 지점 근무 여부 확인',
        recruitUrl: '',
        recruitNote: '',
        focusNote: '지역신용보증재단 공채 · 재무·회계는 서류·면접 소재로, 필기는 NCS 비중',
        facts: [
          { k: '기관 성격', v: '지역 출자 신용보증재단 (지방공공기관)' },
          { k: '하는 일', v: '소상공인·소기업 신용보증 · 보증심사·사후관리' },
          { k: '근무지', v: '본점 + 지역 지점 순환 (전국 전보 없음)' },
          { k: '전형', v: '서류 → 필기(NCS·경제·경영 상식) → 면접' },
          { k: '우대', v: '신용보증·금융 관련 자격, 지역 인재 (공고별)' },
          { k: '근무조건', v: '주5일 일근' }
        ],
        bonus: {
          note: '채용공고의 가점 기준(자격증·지역인재)을 확인해 [가점 기준 추가]로 넣어 주세요.',
          items: []
        },
        recSpecs: [
          { id: 'g1', label: '신용상담사' },
          { id: 'g2', label: '재경관리사' },
          { id: 'g3', label: '컴퓨터활용능력 1급' }
        ],
        certs: [],
        books: [book('gb1', 'NCS 기본서', '', 'NCS 통합')],
        exam: {
          note: '보증심사 직무라 경제·경영·금융 상식 비중이 있습니다.',
          parts: [
            { id: 'gp1', kind: 'NCS', name: 'NCS 직업기초능력', q: 0, note: '' },
            { id: 'gp2', kind: '전공', name: '경제·경영·금융 상식', q: 0, note: '' }
          ]
        },
        roadmap: [],
        letters: [
          { id: 'gl1', q: '지원동기 — 왜 이 재단인가', limit: 0, draft: '', status: '미작성', tip: '지역 밀착 + 보증심사 직무 이해를 연결. ' + LETTER_TIP_LIMIT },
          { id: 'gl2', q: '보증 업무에 대한 이해', limit: 0, draft: '', status: '미작성', tip: '소상공인 지원이 왜 필요한지, 심사에서 무엇을 보는지.' },
          { id: 'gl3', q: '지역경제에 기여할 수 있는 방안', limit: 0, draft: '', status: '미작성', tip: '' },
          { id: 'gl4', q: '갈등 해결 또는 협업 경험', limit: 0, draft: '', status: '미작성', tip: '' }
        ],
        interviews: [
          { id: 'gi1', name: '1차 면접', type: '직무·인성', note: '공고 확인' }
        ],
        questions: [
          { id: 'gq1', stage: '1차 면접', q: '신용보증기금과 지역신용보증재단의 차이를 아십니까?', a: '', done: false },
          { id: 'gq2', stage: '1차 면접', q: '보증심사에서 가장 중요한 판단 기준은 무엇이라고 봅니까?', a: '', done: false }
        ],
        curriculum: emptyCurriculum(),
        stages: [
          {
            id: 'doc', label: '서류전형', items: [
              { id: 'gd1', text: '공고문·직무기술서 확인', done: false },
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
              { id: 'gi9', text: '보증 업무 이해·지역경제 답변 준비', done: false }
            ]
          }
        ],
        memo: '이름이 비슷한 신용보증기금(전국)과 다른 기관입니다. 지역 안에서만 순환하는 게 특징.'
      },
      {
        id: 'ptp',
        name: '지역테크노파크',
        sub: '지역 산업 지원기관',
        role: '행정·일반직',
        rankLabel: '2-3',
        placeholder: false,
        note: '지자체 출연기관 · 해당 지역 고정 근무',
        next: '채용 공고 확인 · 사업관리·기업지원 직무 확인',
        recruitUrl: '',
        recruitNote: '',
        focusNote: '출연기관 공채 · 공통 필기 + 사업관리·기업지원 경험 정리',
        facts: [
          { k: '기관 성격', v: '지방자치단체 출연기관 (산업·기업 지원)' },
          { k: '하는 일', v: '기업 지원·사업 관리·기술사업화 지원' },
          { k: '전형', v: '서류 → 필기(NCS·직무지식) → 면접 (공고별)' },
          { k: '우대', v: '사업관리·회계·행정 경력, 지역 인재 (공고별)' },
          { k: '근무조건', v: '주5일 일근' }
        ],
        bonus: {
          note: '출연기관은 공고별 가점 기준이 다릅니다. 공고가 뜨면 [가점 기준 추가]로 배점을 넣어 주세요.',
          items: []
        },
        recSpecs: [
          { id: 't1', label: '컴퓨터활용능력 1급' },
          { id: 't2', label: '한국사능력검정 1급' },
          { id: 't3', label: '사업관리·회계 실무' }
        ],
        certs: [],
        books: [book('tb1', 'NCS 기본서', '', 'NCS 통합')],
        exam: {
          note: '',
          parts: [
            { id: 'tp1', kind: 'NCS', name: 'NCS 직업기초능력', q: 0, note: '' },
            { id: 'tp2', kind: '전공', name: '직무지식(사업관리·회계)', q: 0, note: '공고별 확인' }
          ]
        },
        roadmap: [],
        letters: [
          { id: 'tl1', q: '지원동기 — 왜 이 기관인가', limit: 0, draft: '', status: '미작성', tip: '지역 산업과 기업지원 사업 이해를 연결. ' + LETTER_TIP_LIMIT },
          { id: 'tl2', q: '사업관리·기업지원 경험', limit: 0, draft: '', status: '미작성', tip: '예산 집행·보고서 작성 경험이 있으면 그대로.' },
          { id: 'tl3', q: '지역 산업 구조에 대한 이해', limit: 0, draft: '', status: '미작성', tip: '' }
        ],
        interviews: [
          { id: 'ti1', name: '1차 면접', type: '직무·인성', note: '공고 확인' }
        ],
        questions: [
          { id: 'tq1', stage: '1차 면접', q: '테크노파크의 기업지원 사업을 아는 만큼 설명해 보세요.', a: '', done: false },
          { id: 'tq2', stage: '1차 면접', q: '사업비 집행·정산 경험이 있습니까?', a: '', done: false }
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
              { id: 'tt2', text: '직무지식 범위 확인', done: false }
            ]
          },
          {
            id: 'interview', label: '면접전형', items: [
              { id: 'ti9', text: '지역 산업·기업지원 사업 이해 답변', done: false }
            ]
          }
        ],
        memo: '지역 밀착 사업이 많음. 사업비 집행·보고서 작성 경험을 강점으로 쓰기 좋습니다.'
      },
      {
        id: 'shinbokwi',
        rankLabel: '3',
        name: '신용회복위원회',
        sub: '신복위',
        role: '일반직 · 전공 경영 선택',
        placeholder: false,
        note: '어학·학력 제한 없음 · 서류 자소서 100% · 필기 NCS+전공+논술',
        next: '상반기 공고 확인 · 권역별 모집 TO 확인',
        recruitUrl: 'https://ccrs.saramin.co.kr/',
        recruitNote: '채용 홈페이지 · 권역별 모집 공고 확인',
        focusNote: '논술 비중이 큼 · 경영학원론 추가 · 재무관리·회계학은 그대로',
        facts: [
          { k: '하는 일', v: '개인 채무조정(워크아웃)·서민금융 지원' },
          { k: '근무지', v: '전국 지부 · 권역별 모집 TO 확인' },
          { k: '어학·학력', v: '제한 없음 (공고 확인)' },
          { k: '서류', v: '자기소개서 100% 정성평가 · 25배수 선발 · 과락 기준 있음' },
          { k: '서류 평가요소', v: '의사소통·자기개발·대인관계·조직이해·직업윤리 각 20점' },
          { k: '필기', v: 'NCS + 전공(경영 선택: 경영학원론·재무관리·회계학) + 논술' },
          { k: '면접', v: '인성검사 → 1차 면접 → 2차 면접' },
          { k: '우대', v: '신용상담사 · 전문자격 (공고별 배점 확인)' }
        ],
        bonus: {
          note: '자격 가점은 공고별로 다릅니다. 신용상담사·전문자격 위주로 확인하세요.',
          items: [
            { id: 'sb1', label: '신용상담사', points: 5, match: '신용상담사' },
            { id: 'sb2', label: '회계사·세무사 등 전문자격', points: 5, match: '회계사' }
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
          book('wb1', 'NCS 기본서', '', 'NCS 통합'),
          book('wb2', '경영학원론 기본서', '', '경영학원론'),
          book('wb3', '논술 기출·모범답안', '', '논술')
        ],
        exam: {
          note: '논술이 절반입니다. 논술 2문항은 주 1회 실전으로 써 두세요.',
          parts: [
            { id: 'wp1', kind: 'NCS', name: 'NCS 직업기초능력', q: 0, note: '' },
            { id: 'wp2', kind: '전공', name: '전공(경영) · 경영학원론·재무관리·회계학', q: 0, note: '' },
            { id: 'wp3', kind: '논술', name: '논술 2문항', q: 2, note: '공통 + 직무' }
          ]
        },
        roadmap: [],
        letters: [
          { id: 'wl1', q: '의사소통능력 — 요점을 파악해 핵심에 부합하게 전달한 경험', limit: 0, draft: '', status: '미작성', tip: '서류 5대 평가요소 각 20점 · 항목당 최소 글자수 기준이 있으니 공고 확인.' },
          { id: 'wl2', q: '자기개발능력 — 강약점을 파악하고 성장 목표를 세워 노력한 경험', limit: 0, draft: '', status: '미작성', tip: '막연한 포부보다 경험에 기반한 근거.' },
          { id: 'wl3', q: '대인관계능력 — 공동 목표를 위해 타인과 협력한 경험', limit: 0, draft: '', status: '미작성', tip: '내가 잘한 것보다 함께 만든 결과 중심.' },
          { id: 'wl4', q: '조직이해능력 — 기관의 주요 사업과 운영 원칙에 대한 이해', limit: 0, draft: '', status: '미작성', tip: '"왜 이 기관인가"를 사업과 연결해 구체적으로.' },
          { id: 'wl5', q: '직업윤리 — 공정·투명하게 업무를 수행한 경험', limit: 0, draft: '', status: '미작성', tip: '추상적 가치 나열보다 실제 사례.' }
        ],
        interviews: [
          { id: 'wi1', name: '1차 면접', type: '직무·인성', note: '2배수 선발' },
          { id: 'wi2', name: '2차 면접', type: '심층·PT', note: '1배수 선발 · 방식은 공고 확인' }
        ],
        questions: [
          { id: 'wq1', stage: '1차 면접', q: '채무조정 업무에서 가장 어려운 점은 무엇이라고 봅니까?', a: '', done: false },
          { id: 'wq2', stage: '1차 면접', q: '민원인이 화를 내며 찾아왔을 때 어떻게 응대하시겠습니까?', a: '', done: false },
          { id: 'wq3', stage: '2차 면접', q: '권역 근무(지방 지부)가 가능합니까?', a: '', done: false }
        ],
        curriculum: emptyCurriculum(),
        stages: [
          {
            id: 'doc', label: '서류전형 (자소서 100%)', items: [
              { id: 'wd1', text: '5대 평가요소별 소재 배분', done: false },
              { id: 'wd2', text: '자격 가점 요건 확인', done: false }
            ]
          },
          {
            id: 'test', label: '필기전형 (NCS + 전공 + 논술)', items: [
              { id: 'wt1', text: 'NCS 대비', done: false },
              { id: 'wt2', text: '경영학원론 추가 (경영 선택)', done: false },
              { id: 'wt3', text: '재무관리·회계학 대비', done: false },
              { id: 'wt4', text: '논술 2문항 주 1회 실전 연습', done: false }
            ]
          },
          {
            id: 'interview', label: '인성 · 1·2차 면접', items: [
              { id: 'wi9', text: '인성검사 예시 문항 풀기', done: false },
              { id: 'wi8', text: '채무조정 업무 이해·민원 응대 답변', done: false }
            ]
          }
        ],
        memo: '어학 없이 지원 가능한 게 장점. 다만 논술 비중이 커서 필기 준비 시간이 많이 필요합니다.'
      },
      {
        id: 'airport',
        rankLabel: '4',
        name: '한국공항공사',
        sub: '지역전문사원 · 기회형',
        role: '지역전문사원 / 일반 공채',
        placeholder: false,
        note: '기회형 카드 · 지역 TO가 뜬 해에만 검토',
        next: '분기 1회 지역 공항 채용 공고 확인',
        recruitUrl: 'https://www.airport.co.kr/',
        recruitNote: '채용 홈페이지 · 지역전문사원 공고 확인',
        focusNote: '기회형 카드 · 공고가 뜨면 어학·면접 위주로 전환',
        facts: [
          { k: '근무지', v: '지역전문사원은 해당 공항 고정 / 일반 공채는 전국 공항 순환' },
          { k: '일반 공채', v: '어학 성적 요건이 붙습니다 (공고 기준 확인)' },
          { k: '지역전문사원', v: '지역 요건은 공고별 확인 · 매년 열리지 않음' },
          { k: '어학 가점', v: '제2외국어 가점 (공고 확인)' },
          { k: '전형', v: '서류 → 필기·인성검사 → 1·2차 면접 (공고별)' }
        ],
        bonus: {
          note: '어학·제2외국어 가점 위주입니다. 지역전문사원은 공고별 기준을 확인하세요.',
          items: [
            { id: 'ab1', label: '토익 750점 이상', points: 4, match: 'TOEIC' },
            { id: 'ab2', label: 'JLPT N1 (제2외국어)', points: 5, match: 'JLPT' }
          ]
        },
        recSpecs: [
          { id: 'a1', label: 'TOEIC 750점 이상' },
          { id: 'a2', label: 'JLPT N2~N1' },
          { id: 'a3', label: '컴퓨터활용능력 1급' }
        ],
        certs: [],
        books: [],
        exam: {
          note: '공고가 뜨면 필기·인성검사 여부부터 확인하세요.',
          parts: [
            { id: 'ap1', kind: 'NCS', name: '필기(공고별)', q: 0, note: 'NCS 또는 직무 필기' },
            { id: 'ap2', kind: '인성', name: '인성검사', q: 0, note: '' }
          ]
        },
        roadmap: [],
        letters: [
          { id: 'al1', q: '지원동기 — 지역전문사원에 지원한 이유', limit: 0, draft: '', status: '미작성', tip: '지역 고정 근무와 서비스 경험을 연결. ' + LETTER_TIP_LIMIT },
          { id: 'al2', q: '공항 서비스·안전과 관련된 경험', limit: 0, draft: '', status: '미작성', tip: '' },
          { id: 'al3', q: '고객 응대 사례와 배운 점', limit: 0, draft: '', status: '미작성', tip: '' }
        ],
        interviews: [
          { id: 'ai1', name: '1차 면접', type: '직무·인성', note: '공고 확인' },
          { id: 'ai2', name: '2차 면접', type: '심층', note: '공고 확인' }
        ],
        questions: [
          { id: 'aq1', stage: '1차 면접', q: '지역 공항 이용객을 늘리려면 무엇이 필요할까요?', a: '', done: false },
          { id: 'aq2', stage: '1차 면접', q: '안전과 서비스가 충돌할 때 어떻게 판단하시겠습니까?', a: '', done: false }
        ],
        curriculum: emptyCurriculum(),
        stages: [
          {
            id: 'doc', label: '공고 확인 (기회형)', items: [
              { id: 'ad0', text: '지역 공항 채용 공고 분기마다 확인', done: false },
              { id: 'ad1', text: '지역 제한·자격요건 공고문 확인', done: false }
            ]
          },
          {
            id: 'test', label: '필기 · 인성', items: [
              { id: 'at1', text: '인성검사 예시 문항 풀기', done: false }
            ]
          },
          {
            id: 'interview', label: '면접전형', items: [
              { id: 'ai9', text: '공항 서비스·안전 경험 답변 준비', done: false }
            ]
          }
        ],
        memo: '지역 TO가 뜨면 그때 어학 요건부터 확인. 메인 준비는 1순위 기관 유지.'
      }
    ]
  };
})(window);
