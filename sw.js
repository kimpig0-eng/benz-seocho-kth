/* 한성자동차 서초 김태훈 부장 상담 페이지 — 홈 화면 실행/오프라인용 서비스워커 */
const CACHE = 'kth-2027-01-01-promo0101b';
const SHELL = ['./', './index.html', './manifest.webmanifest', './assets/icon-192.png', './assets/favicon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put('./index.html', copy));
        return res;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }

  // 동영상·범위 요청은 캐시에 넣지 않고 네트워크로 바로 넘긴다(부분 응답 206은 캐시 불가)
  if (req.destination === 'video' || req.headers.get('range')) {
    e.respondWith(fetch(req).catch(() => caches.match(req)));
    return;
  }

  // 최신 파일 우선(가격·재고 갱신이 바로 보이도록), 오프라인일 때만 캐시 사용
  e.respondWith(
    fetch(req).then((res) => {
      if (res.status === 200) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    }).catch(() => caches.match(req))
  );
});
