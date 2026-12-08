// Хранилище файлов игры в телефоне (этап 12.1): модели и звуки берутся из кэша, второй запуск — почти без скачивания.
// Сборка (tools/build.mjs) вписывает номер сборки и список файлов с отпечатками: изменился файл — новый отпечаток, старая копия удаляется.
// Страница — всегда с сети (иначе не придут обновления), без сети — последняя сохранённая. Музыка (по частям, Range) — мимо кэша.
const V = '__BUILD_ID__';
const FILES = __FILES__;
const CACHE = 'taksi-files';
const scope = () => new URL(self.registration.scope).pathname;
const rel = (u) => { const s = scope(); return u.pathname.startsWith(s) ? decodeURIComponent(u.pathname.slice(s.length)) : null; };

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  for (const req of await c.keys()) {
    const u = new URL(req.url), p = rel(u);
    if (p === 'index.html') continue;
    if (p === 'app.js' || p === 'fonts.css') { if (u.searchParams.get('v') !== V) await c.delete(req); continue; }
    if (!p || FILES[p] !== u.searchParams.get('h')) await c.delete(req);
  }
  for (const k of await caches.keys()) if (k !== CACHE && k.startsWith('taksi-')) await caches.delete(k);
  await self.clients.claim();
})()));

async function fromCache(req, key) {
  const c = await caches.open(CACHE), hit = await c.match(key);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.status === 200) { const copy = res.clone(); c.put(key, copy).catch(() => {}); }
  return res;
}
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || r.headers.has('range')) return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;
  const p = rel(u); if (p === null) return;
  if (r.mode === 'navigate' || p === '' || p === 'index.html') {
    const key = u.origin + scope() + 'index.html';
    e.respondWith(fetch(r).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)).catch(() => {}); } return res; })
      .catch(async () => (await caches.match(key)) || Response.error()));
    return;
  }
  if (p === 'app.js' || p === 'fonts.css') { if (u.searchParams.get('v') === V) e.respondWith(fromCache(r, u.href)); return; }
  const h = FILES[p]; if (!h) return;
  e.respondWith(fromCache(r, u.origin + scope() + p + '?h=' + h));
});
