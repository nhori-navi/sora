// TenMiru（旧 SoraMiru）サービスワーカー（ホーム画面アプリ用、v39 → v49：4秒で控え）
// 自分のファイル（/sora/ の中）は毎回ネットから取り、取れたら控えを残す。通信できないとき・4秒たっても返事がないときは控えを使う。
// 機体のデータ・地図・行き先など、ほかのサイトとの通信には手を出さない。
const CACHE = 'soramiru-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('soramiru-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith('/sora/')) return;
  // v49：電波が弱い所でも待たされないように、4秒で返事がなければスマホに残っている分で開く（新しい分は裏で取って、次に開いたときに使う）
  const net = fetch(req, { cache: 'no-cache' }).then(async res => {
    if (res.ok) { const c = await caches.open(CACHE); await c.put(req, res.clone()); }
    return res;
  });
  e.waitUntil(net.then(() => {}, () => {}));
  e.respondWith((async () => {
    try {
      return await Promise.race([net, new Promise((_, ng) => setTimeout(() => ng(new Error('slow')), 4000))]);
    } catch (err) {
      const hit = (await caches.match(req)) || (await caches.match(req, { ignoreSearch: true }));
      if (hit) return hit;
      try { return await net; } catch (e2) {}
      return new Response('<meta charset="utf-8"><p style="font-family:sans-serif;padding:20px">接続できません。通信できる場所で開き直してください。</p>',
        { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
  })());
});
