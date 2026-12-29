-- ============================================================================
-- 아기 성장일기 — 비공개 사진함 (Supabase Storage) 스키마
-- 프로젝트: cacwwljcavdkcwxptezh (나의 로드맵 · 일본어 웹앱과 같은 프로젝트)
--
-- · 버킷  baby-diary-photos  →  public = false (비공개) · 파일당 5MB 제한 · JPEG/PNG/WebP 만
-- · 경로  {user_id}/{YYYY-MM}/{00..23}.jpg
-- · 정책  로그인한 본인 폴더(auth.uid() = 경로 첫 칸)만 select / insert / update / delete
--         → 비로그인(anon)과 다른 로그인 사용자는 목록·다운로드·업로드·삭제 모두 불가
-- · 사진 메타(이름·날짜·메모·사진 목록)는 기존 career_state.payload.babyDiary 에 함께 저장됩니다.
-- · 여러 번 실행해도 안전합니다(idempotent). Supabase 대시보드 → SQL Editor 에 붙여넣고 Run 한 번!
-- ============================================================================

-- 1) 비공개 버킷 만들기 (이미 있으면 설정만 다시 맞춤)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'baby-diary-photos',
  'baby-diary-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- 2) storage.objects 행 수준 보안(RLS) — Supabase 는 기본으로 켜져 있습니다(아래는 안전 확인용)
do $$
begin
  alter table storage.objects enable row level security;
exception when insufficient_privilege then
  raise notice 'storage.objects RLS 는 이미 켜져 있습니다 (권한 부족으로 건너뜀)';
end $$;

-- 3) 정책 — 내 폴더만 (로그인한 사용자 전용, anon 은 정책 없음 → 전부 차단)

-- 3-1) 목록·다운로드
drop policy if exists "baby_diary_photos_select_own" on storage.objects;
create policy "baby_diary_photos_select_own" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'baby-diary-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 3-2) 새 사진 올리기
drop policy if exists "baby_diary_photos_insert_own" on storage.objects;
create policy "baby_diary_photos_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'baby-diary-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 3-3) 사진 바꾸기·칸 옮기기 (같은 경로 덮어쓰기)
drop policy if exists "baby_diary_photos_update_own" on storage.objects;
create policy "baby_diary_photos_update_own" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'baby-diary-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'baby-diary-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 3-4) 사진 삭제
drop policy if exists "baby_diary_photos_delete_own" on storage.objects;
create policy "baby_diary_photos_delete_own" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'baby-diary-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 4) 확인용 (결과 창에 버킷 1줄 · 정책 4줄이 보이면 성공!)
select id, public, file_size_limit, allowed_mime_types
  from storage.buckets
 where id = 'baby-diary-photos';

select policyname, cmd, roles
  from pg_policies
 where schemaname = 'storage' and tablename = 'objects'
   and policyname like 'baby_diary_photos_%'
 order by policyname;
