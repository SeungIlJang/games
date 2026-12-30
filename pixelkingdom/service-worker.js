/* 모두의 픽셀왕국 — 서비스워커 (OTA + 오프라인)
 *
 *   앱은 게임을 담고 있지 않고 이 사이트를 읽어 온다. 그래서
 *     · 온라인이면 언제나 사이트의 최신 파일을 받는다(네트워크 우선) → 사이트만 고치면 앱이 바뀐다.
 *     · 받은 파일은 기기에 담아 둔다 → 한 번 열고 나면 인터넷이 없어도 열린다.
 *
 *   이 파일은 틀이다. tools/build-dist.js 가 배포본을 만들 때 아래 두 값을 채운다.
 *   개발 서버(http://localhost)에서는 등록하지 않는다(src/main.js).
 */
const BUILD = "f239ed100a";     // 배포본의 내용이 바뀌면 달라지는 꼬리표
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest?v=cd377de4a2",
  "./icon-192.png?v=19297ef015",
  "./styles.css?v=59bd615d5e",
  "./src/util.js?v=e204e731bf",
  "./src/data-enemies.js?v=c0f5bb1b01",
  "./src/data-towers.js?v=26eb57c7c0",
  "./src/data-meta.js?v=882dbf2262",
  "./src/data-stages.js?v=f4bdcfbc22",
  "./src/data-story.js?v=5ed32889e8",
  "./src/data-tuning.js?v=3e72c15e69",
  "./src/data-duel.js?v=f094f42926",
  "./src/waves.js?v=3192886276",
  "./src/skills.js?v=3490e5c0e3",
  "./src/engine.js?v=13b25b95c9",
  "./src/audio.js?v=30a4bdca91",
  "./src/save.js?v=2914f9769c",
  "./src/art.js?v=f954061376",
  "./src/render.js?v=279295563b",
  "./src/ui-core.js?v=a4fe7285c8",
  "./src/ui-story.js?v=985571cabd",
  "./src/ui-stage.js?v=2fdcb1b783",
  "./src/ui-duel.js?v=1b6c68c4ac",
  "./src/ui-meta.js?v=67f4131103",
  "./src/main.js?v=1155ac5003",
  "./icon-192.png",
  "./icon-512.png"
]; // 배포본의 파일 주소(?v= 꼬리표까지 그대로)
const PREFIX = 'pixel-kingdom-';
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
