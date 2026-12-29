'use strict';

const CACHE_ATUAL = 'forja-5e-pwa-v12';
const PREFIXO_CACHE = 'forja-5e-pwa-';
const ARQUIVOS_ESSENCIAIS = [
  './',
  './index.html',
  './style.css',
  './app-shell.css',
  './manifest.webmanifest',
  './favicon.svg',
  './favicon.ico',
  './icon-192.png',
  './icon-512.png',
  './icon.svg',
  './app.js',
  './banco_phb.js',
  './talentos_phb.js',
  './dados/opcoes.js',
  './dados/aventura.js',
  './dados/classes.js',
  './dados/auxiliares.js',
  './dados/kits.js',
  './dados/magias-origem.js',
  './dados/magias-1.js',
  './dados/magias-2.js',
  './dados/magias-3.js',
  './dados/magias-4.js',
  './dados/magias-5.js',
  './dados/magias-6.js',
  './dados/custom-catalogo.js',
  './js/catalogo.js',
  './js/regras.js',
  './js/campanha.js',
  './js/sessao.js',
  './js/criaturas.js',
  './js/estado.js',
  './js/colecao.js',
  './js/notificacoes.js',
  './js/criacao-regras.js',
  './js/seletores.js',
  './js/transicoes.js',
  './js/criacao.js',
  './js/midia.js',
  './js/historia.js',
  './js/vitais.js',
  './js/persistencia-ux.js',
  './js/ajuda.js',
  './js/hub-ux.js',
  './js/catalogo-ux.js',
  './js/historico-sessao.js',
  './js/modo-sessao.js',
  './js/inventario-ux.js',
  './js/magias-ux.js',
  './js/evolucao-ux.js',
  './js/interface.js',
];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_ATUAL).then(cache => cache.addAll(ARQUIVOS_ESSENCIAIS)).catch(() => undefined)
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(chaves =>
      Promise.all(chaves.filter(k => k.startsWith(PREFIXO_CACHE) && k !== CACHE_ATUAL).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const ehNavegacao = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  const requisicao = ehNavegacao ? new Request(req, { cache: 'no-cache' }) : req;
  event.respondWith(
    fetch(requisicao)
      .then(res => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_ATUAL).then(cache => cache.put(req, clone)).catch(() => undefined);
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => {
        if (r) return r;
        if (ehNavegacao) return caches.match('./index.html');
        return new Response('', { status: 503, statusText: 'Offline' });
      }))
  );
});
