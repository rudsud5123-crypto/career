# 진로계획 (Career Plan)

목표 기관 순위 · 스펙관리 · 장기 목표 · 31주 커리큘럼을 한 화면에서 보는 개인 대시보드.

- 주소: https://rudsud5123-crypto.github.io/Career/
- 폰: 하단 4탭 / PC: 좌측 사이드바
- 저장: 먼저 이 기기(localStorage)에 저장하고, 이메일 매직링크로 로그인하면 Supabase와 동기화

## 탭 구성

0. **기관 선택 바(상단)** — 처음에는 **선택 안 함** 상태로 시작합니다. 기관 칩이나 카드를 누르면 그 기관이 선택되고, 가점·스펙·커리큘럼·진도가 그 기관 기준으로 열립니다. 기관별 데이터는 서로 섞이지 않습니다.
1. **목표 기관** — 1순위 한국원자력환경공단(KORAD, 재무금융·일반직 5급) + 2·3순위 후보 슬롯(추가/수정/순위 이동)
   - 기본 정보(본사·통근·보수·근무조건·전형·필기·서류)
   - 기관별 **서류 가점**: 가점 기준(항목·배점·매칭 단어)을 두고 내 공통 스펙과 자동 매칭해 점수 계산
   - 서류 / 필기 / 면접 단계별 체크리스트(항목 추가·삭제) + 개인 메모(자동 저장)
2. **스펙관리** — 선택한 기관의 가점 현황, 권장 스펙, 목표 자격증 D-day, 필기 교재 진도. 공통 보유 스펙(컴활 1급·한국사 1급·경력 등)은 기관과 무관하게 유지
3. **장기 목표** — 코라드·부업·일본어·코레일 복직 카드(진행률·다음 액션)와 타임라인
4. **자료실 · 31주** — 선택한 기관의 2027년 1~8월 월별 로드맵, 31주 체크리스트, 완료 시 1주·1달 복습 자동 표시, 교재·링크

기관을 선택하지 않으면 가점·자격증·31주 진도는 안내 문구만 보이고 체크되지 않습니다.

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
