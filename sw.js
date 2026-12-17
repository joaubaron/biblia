const CACHE = 'biblia-v2';
const BASE = ['./', './index.html', './acf.json'];
const EXTRAS = ['./arc.json', './nvi.json', './aa.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then(async (c) => {
      await c.addAll(BASE);
      // As outras versões entram também; se alguma falhar, não trava a instalação
      await Promise.allSettled(EXTRAS.map((u) => c.add(u)));
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;

  // Arquivos da Bíblia: usa o que está guardado (são grandes e não mudam)
  if (url.pathname.endsWith('.json')) {
    e.respondWith(
      caches.match(e.request).then((guardado) => {
        if (guardado) return guardado;
        return fetch(e.request).then((resp) => {
          if (resp.ok) {
            const copia = resp.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copia));
          }
          return resp;
        });
      })
    );
    return;
  }

  // Páginas e código: tenta a internet primeiro (pega atualização); sem internet, usa o guardado
  e.respondWith(
    fetch(e.request)
      .then((resp) => {
        if (resp.ok) {
          const copia = resp.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copia));
        }
        return resp;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html')))
  );
});
