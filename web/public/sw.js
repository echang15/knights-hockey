// Makes the site installable ("Add to Home Screen"). It deliberately caches nothing: every request goes to the
// network as usual, so the app always shows the live schedule and stats.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => { /* network as normal */ });
