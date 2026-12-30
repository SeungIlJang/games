/* 모두의 픽셀왕국2 — 서비스워커 (OTA + 오프라인)
 *
 *   앱은 게임을 담고 있지 않고 이 사이트를 읽어 온다. 그래서
 *     · 온라인이면 언제나 사이트의 최신 파일을 받는다(네트워크 우선) → 사이트만 고치면 앱이 바뀐다.
 *     · 받은 파일은 기기에 담아 둔다 → 한 번 열고 나면 인터넷이 없어도 열린다.
 *
 *   이 파일은 틀이다. tools/build-dist.js 가 배포본을 만들 때 아래 두 값을 채운다.
 *   개발 서버(http://localhost)에서는 등록하지 않는다(src/main.js).
 */
const BUILD = "042ccaf387";     // 배포본의 내용이 바뀌면 달라지는 꼬리표
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest?v=dcc9b1ffd6",
  "./icon-192.png?v=ae2e9e918c",
  "./styles.css?v=81a63c9b11",
  "./src/util.js?v=4254cea3b6",
  "./src/data-enemies.js?v=9603379ac2",
  "./src/data-towers.js?v=1cacbd7836",
  "./src/data-meta.js?v=38d58c8f6c",
  "./src/data-stages.js?v=67fc2b79ad",
  "./src/data-story.js?v=24eed900c8",
  "./src/data-tuning.js?v=478285ba7a",
  "./src/waves.js?v=4c64a5c3f5",
  "./src/engine.js?v=9b468f7ecf",
  "./src/audio.js?v=b533213f81",
  "./src/save.js?v=6a8ee2acf0",
  "./src/art.js?v=680c9fcec1",
  "./src/render.js?v=04a235917d",
  "./src/ui-core.js?v=a4fe7285c8",
  "./src/ui-story.js?v=cd5b604198",
  "./src/ui-stage.js?v=5da856d6ce",
  "./src/ui-meta.js?v=ad37367f60",
  "./src/main.js?v=8be31251d3",
  "./icon-192.png",
  "./icon-512.png"
]; // 배포본의 파일 주소(?v= 꼬리표까지 그대로)
const PREFIX = 'pixel-kingdom2-'; // 시즌 1과 같은 주소를 쓴다. 서로의 캐시를 지우지 않게 앞머리가 시즌 1과 겹치지 않아야 한다
const CACHE = PREFIX + BUILD;

self.addEventListener('install', (e) => {
  self.skipWaiting();
  // 목록을 통째로 담는다. 하나라도 못 받으면 이번 설치는 실패하고, 전에 담아 둔 것이 그대로 남는다
  // (새 파일과 옛 파일이 섞인 채로 오프라인이 되는 일을 막는다).
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  // 같은 주소(seungiljang.github.io)를 다른 게임들과 함께 쓴다 — 이 게임의 옛 캐시만 지운다.
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const page = req.mode === 'navigate' || req.destination === 'document';
  e.respondWith(
    // 문서는 브라우저 캐시를 건너뛰고 받는다. 나머지 파일은 주소에 내용 꼬리표가 붙어 있어 그럴 필요가 없다.
    fetch(req, page ? { cache: 'reload' } : undefined)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
        return res;
      })
      .catch(() =>
        caches.match(req)
          .then((hit) => hit || caches.match(req, { ignoreSearch: true }))
          .then((hit) => hit || (page ? caches.match('./index.html') : Response.error()))
      )
  );
});
