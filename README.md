# 진로계획 (Career Plan)

목표 기관 순위 · 스펙관리 · 장기 목표 · 31주 커리큘럼을 한 화면에서 보는 개인 대시보드.

- 주소: https://rudsud5123-crypto.github.io/Career/
- 폰: 하단 4탭 / PC: 좌측 사이드바
- 저장: 먼저 이 기기(localStorage)에 저장하고, 이메일 매직링크로 로그인하면 Supabase와 동기화

## 탭 구성

1. **목표 기관** — 1순위 한국원자력환경공단(KORAD, 재무금융·일반직 5급) 상세 + 2·3순위 후보 슬롯(추가/수정/순위 이동)
   - 기본 정보(본사·통근·보수·근무조건·전형·필기·서류)
   - 서류 / 필기 / 면접 단계별 체크리스트(항목 추가·삭제) + 개인 메모(자동 저장)
2. **스펙관리** — 서류 점수(10/10), 보유 스펙, 목표 자격증 D-day와 상태, 필기 교재 5권 진도
3. **장기 목표** — 코라드·부업·일본어·코레일 복직 카드(진행률·다음 액션)와 타임라인
4. **자료실 · 31주** — 2027년 1~8월 월별 로드맵, 31주 체크리스트, 완료 시 1주·1달 복습 자동 표시, 교재·링크

## 기술

- 정적 HTML/CSS/JS (빌드 없음). GitHub Pages `main` / root 배포.
- Supabase 프로젝트 `cacwwljcavdkcwxptezh`의 `public.career_state` 테이블에 사용자별 JSON 한 줄로 저장.
  - RLS: 본인 행만 select/insert/update/delete (`auth.uid() = user_id`), `anon` 권한 회수.
  - 스키마: `supabase-schema-career.sql`
- 로그인은 이메일 매직링크(GoTrue REST 직접 호출). Supabase Authentication → URL Configuration의 Redirect URLs에
  `https://rudsud5123-crypto.github.io/Career/`, `https://rudsud5123-crypto.github.io/Career/**`가 등록되어 있어야 합니다.

## 로컬에서 보기

```bash
cd career-repo
python3 -m http.server 8899
# http://127.0.0.1:8899/
```

로그인 없이도 모든 화면이 데모 데이터로 열리고, 수정 내용은 그 브라우저에 저장됩니다.
