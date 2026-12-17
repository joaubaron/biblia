// Service Worker
// A versão abaixo é trocada sozinha a cada deploy (veja o deploy.yml)
const CACHE_VERSION = '17.12.2026-0951';
const CACHE_NAME = `biblia-${CACHE_VERSION}`;
// Os arquivos grandes da Bíblia ficam num cache fixo, para não baixar tudo de novo a cada deploy
const CACHE_DADOS = 'biblia-dados';

const BASE = ['./', './index.html'];
const DADOS = ['./acf.json', './nvi.json', './aa.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const app = await caches.open(CACHE_NAME);
      await app.addAll(BASE);
      // Só baixa o que ainda não está guardado; se algum falhar, não trava a instalação
      const dados = await caches.open(CACHE_DADOS);
      await Promise.allSettled(
        DADOS.map(async (u) => {
          if (!(await dados.match(u))) await dados.add(u);
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(
        nomes
          .filter((n) => n.startsWith('biblia-') && n !== CACHE_NAME && n !== CACHE_DADOS)
          .map((n) => caches.delete(n))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;

  // Arquivos da Bíblia: usa o que está guardado
  if (url.pathname.endsWith('.json')) {
    e.respondWith(
      caches.open(CACHE_DADOS).then((c) =>
        c.match(e.request).then((guardado) => {
          if (guardado) return guardado;
          return fetch(e.request).then((resp) => {
            if (resp.ok) c.put(e.request, resp.clone());
            return resp;
          });
        })
      )
    );
    return;
  }

  // Páginas e código: tenta a internet primeiro; sem internet, usa o guardado
  e.respondWith(
    fetch(e.request)
      .then((resp) => {
        if (resp.ok) {
          const copia = resp.clone();
          caches.open(CACHE_NAME).then((c) => c.put(e.request, copia));
        }
        return resp;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html')))
  );
});
