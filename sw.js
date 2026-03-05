// ═══════════════════════════════════════════════
//  SuperMarché CM — Service Worker (PWA)
//  Permet l'installation sur téléphone + mode hors-ligne
// ═══════════════════════════════════════════════

var CACHE_NAME = 'supermarche-cm-v1';
var URLS_A_CACHER = [
  './',
  './boutique.html',
  './index.html',
  './boutique.js',
  './boutique.css',
  './script.js',
  './style.css',
  './config.js',
  './db.js',
  './paiement.js',
  './multi-users.js',
  './promotions.js',
  './fidelite.js',
  './livraisons.js',
  './retours.js',
  './stats-clients.js',
  './manifest.json'
];

// Installation : mise en cache des fichiers
self.addEventListener('install', function(event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      console.log('[SW] Mise en cache des fichiers');
      return cache.addAll(URLS_A_CACHER);
    }).catch(function(err) {
      console.warn('[SW] Erreur cache:', err);
    })
  );
  self.skipWaiting();
});

// Activation : nettoyage anciens caches
self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(cacheNames) {
      return Promise.all(
        cacheNames.filter(function(n){ return n !== CACHE_NAME; })
                  .map(function(n){ return caches.delete(n); })
      );
    })
  );
  self.clients.claim();
});

// Stratégie : Network First (réseau d'abord, cache en secours)
self.addEventListener('fetch', function(event) {
  // Ignorer les requêtes externes (Supabase, APIs, etc.)
  if (!event.request.url.startsWith(self.location.origin)) return;
  
  event.respondWith(
    fetch(event.request)
      .then(function(response) {
        // Mettre à jour le cache avec la nouvelle version
        if (response.status === 200) {
          var clone = response.clone();
          caches.open(CACHE_NAME).then(function(cache) {
            cache.put(event.request, clone);
          });
        }
        return response;
      })
      .catch(function() {
        // Hors ligne : servir depuis le cache
        return caches.match(event.request).then(function(cached) {
          if (cached) return cached;
          // Page de secours hors-ligne
          if (event.request.mode === 'navigate') {
            return caches.match('./boutique.html');
          }
        });
      })
  );
});

// Notifications push (pour futures intégrations)
self.addEventListener('push', function(event) {
  var data = event.data ? event.data.json() : {};
  var options = {
    body: data.body || 'Nouvelle notification SuperMarché CM',
    icon: 'https://images.unsplash.com/photo-1534723452862-4c874018d66d?w=192&h=192&fit=crop',
    badge: 'https://images.unsplash.com/photo-1534723452862-4c874018d66d?w=72&h=72&fit=crop',
    vibrate: [100, 50, 100],
    data: { url: data.url || './boutique.html' }
  };
  event.waitUntil(self.registration.showNotification(data.title || 'SuperMarché CM', options));
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  event.waitUntil(clients.openWindow(event.notification.data.url || './boutique.html'));
});
