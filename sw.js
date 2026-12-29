/* ============================================================================
   나의 로드맵 — 오프라인 PWA 서비스 워커 (v20261229b)
   - 목표: 비행기 모드·정전·통신 두절·지하 대피소에서도 앱 전체가 열리고
           localStorage 저장(만다라트 · 재난대비 64 · 모든 기존 탭)이 그대로 동작
   - 화면(HTML, mode:navigate): 네트워크 우선 → 실패하면 캐시된 index.html
   - 같은 출처 정적 자산(JS/CSS/manifest/아이콘): 캐시 우선 + 뒤에서 새 버전으로 갱신(SWR)
   - ★ Supabase API(cacwwljcavdkcwxptezh.supabase.co)·CDN 등 다른 출처는 절대 가로채거나 캐시하지 않음
   - ★ docs/ PDF, Range 요청, GET 이외의 요청도 가로채지 않음(브라우저 기본 동작)
   - 배포할 때마다 아래 VERSION을 올리면 새 캐시 이름으로 설치되고 이전 캐시는 지워집니다
   ========================================================================== */
'use strict';

var VERSION = '20261229b';
var CACHE_NAME = 'career-roadmap-v' + VERSION;
var CACHE_PREFIX = 'career-roadmap-';

/* 앱 셸 — index.html이 실제로 불러오는 주소(?v= 포함)와 똑같이 맞춥니다 */
var SHELL = [
  './',
  'index.html',
  'manifest.webmanifest?v=' + VERSION,
  'css/app.css?v=' + VERSION,
  'js/config.js?v=' + VERSION,
  'js/data.js?v=' + VERSION,
  'js/supabase.js?v=' + VERSION,
  'js/store.js?v=' + VERSION,
  'js/warmup.js?v=' + VERSION,
  'js/studyroom.js?v=' + VERSION,
  'js/strategy.js?v=' + VERSION,
  'js/mandalart.js?v=' + VERSION,
  'js/disaster.js?v=' + VERSION,
  'js/certmap64.js?v=' + VERSION,
  /* 지식도감 모드 — 인생 지식 도감 v4.1 데이터·기능 + 영유아 응급 가이드 · 재난대비 행동 매뉴얼 허브 */
  'knowledge/knowledge.css?v=' + VERSION,
  'knowledge/data-part1.js?v=' + VERSION,
  'knowledge/data-part2.js?v=' + VERSION,
  'knowledge/data-part3.js?v=' + VERSION,
  'knowledge/data-part4.js?v=' + VERSION,
  'knowledge/data-part5.js?v=' + VERSION,
  'knowledge/data-part6.js?v=' + VERSION,
  'knowledge/data-part7.js?v=' + VERSION,
  'knowledge/data-part8.js?v=' + VERSION,
  'knowledge/data-part9.js?v=' + VERSION,
  'knowledge/data-terms.js?v=' + VERSION,
  'knowledge/data-people.js?v=' + VERSION,
  'knowledge/data-arts.js?v=' + VERSION,
  'knowledge/data-idioms.js?v=' + VERSION,
  'knowledge/data-curriculum.js?v=' + VERSION,
  'knowledge/data-v4-a.js?v=' + VERSION,
  'knowledge/data-v4-b.js?v=' + VERSION,
  'knowledge/lk-app.js?v=' + VERSION,
  'knowledge/lk-terms.js?v=' + VERSION,
  'knowledge/lk-culture.js?v=' + VERSION,
  'knowledge/lk-v4.js?v=' + VERSION,
  'knowledge/knowledge.js?v=' + VERSION,
  'js/babydiary.js?v=' + VERSION,
  'css/babydiary.css?v=' + VERSION,
  'js/app.js?v=' + VERSION,
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/icon-maskable-512.png',
  'assets/apple-touch-icon.png',
  'assets/favicon-32.png',
  'assets/favicon-64.png',
  'assets/fonts/Gaegu-Regular.woff2',
  'assets/fonts/Gaegu-Bold.woff2',
  'assets/diary/stickers/sun.png',
  'assets/diary/stickers/palm.png',
  'assets/diary/stickers/watermelon.png',
  'assets/diary/stickers/icecream.png',
  'assets/diary/stickers/maple.png',
  'assets/diary/stickers/acorn.png',
  'assets/diary/stickers/leaves.png',
  'assets/diary/stickers/pumpkin.png',
  'assets/diary/stickers/snowflake.png',
  'assets/diary/stickers/mitten.png',
  'assets/diary/stickers/tree.png',
  'assets/diary/stickers/snowman.png',
  'assets/diary/stickers/chick.png',
  'assets/diary/stickers/bunny.png',
  'assets/diary/stickers/strawberry.png',
  'assets/diary/stickers/rainbow.png',
  'assets/diary/stickers/balloon.png',
  'assets/diary/stickers/bear.png'
];

function scopeUrl(path) {
  return new URL(path, self.registration.scope).href;
}

/* ---------- install: 앱 셸 미리 받아 두기 ---------- */
self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(SHELL.map(function (url) {
        var req = new Request(scopeUrl(url), { cache: 'reload' });
        return fetch(req).then(function (res) {
          if (!res || !res.ok) throw new Error('precache failed: ' + url + ' (' + (res ? res.status : 'no response') + ')');
          return cache.put(req, res);
        });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

/* ---------- activate: 이전 버전 캐시 정리 + 바로 제어 ---------- */
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE_NAME;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

/* ---------- 화면 이동: 네트워크 우선, 오프라인이면 캐시된 앱 셸 ---------- */
function networkFirstNav(req) {
  var rootUrl = scopeUrl('./');
  var indexUrl = scopeUrl('index.html');
  return caches.open(CACHE_NAME).then(function (cache) {
    return fetch(req).then(function (res) {
      if (res && res.ok) {
        try { cache.put(rootUrl, res.clone()); } catch (e) { }
      }
      return res;
    }).catch(function () {
      return cache.match(rootUrl).then(function (hit) {
        if (hit) return hit;
        return cache.match(indexUrl).then(function (hit2) {
          if (hit2) return hit2;
          return new Response(
            '<!doctype html><meta charset="utf-8"><title>오프라인</title><p>오프라인 상태이고 이 기기에 저장된 화면이 없습니다. 한 번이라도 온라인에서 열어 두면 다음부터 열립니다.</p>',
            { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          );
        });
      });
    });
  });
}

/* ---------- 같은 출처 정적 자산: 캐시 우선 + 뒤에서 갱신 ---------- */
function assetWork(req) {
  var revalidate = fetch(req).then(function (res) {
    if (res && res.ok) {
      return caches.open(CACHE_NAME).then(function (cache) {
        return cache.put(req, res.clone());
      }).then(function () { return res; }).catch(function () { return res; });
    }
    return res;
  }).catch(function () { return null; });

  var response = caches.open(CACHE_NAME).then(function (cache) {
    return cache.match(req);
  }).then(function (cached) {
    if (cached) return cached;
    return revalidate.then(function (res) {
      return res || new Response('', { status: 504, statusText: 'Offline' });
    });
  });

  return { response: response, revalidate: revalidate.catch(function () { }) };
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }

  /* 다른 출처(Supabase · PDF.js CDN · 외부 링크)는 절대 가로채지도, 캐시하지도 않음 */
  if (url.origin !== self.location.origin) return;
  if (url.href.indexOf(self.registration.scope) !== 0) return;

  /* sw.js 자체는 항상 네트워크로 */
  if (url.pathname === new URL('sw.js', self.registration.scope).pathname) return;

  /* PDF 문서·Range 요청은 브라우저 기본 처리(큰 파일을 캐시에 쌓지 않음) */
  if (url.pathname.indexOf('/docs/') >= 0) return;
  if (req.headers.get('range')) return;

  if (req.mode === 'navigate') {
    event.respondWith(networkFirstNav(req));
    return;
  }

  var work = assetWork(req);
  event.respondWith(work.response);
  event.waitUntil(work.revalidate);
});
