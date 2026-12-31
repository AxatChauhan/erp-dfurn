// D'furn ERP Service Worker - Safe Pass-Through Shell
// Target mobile routes: /app, /app/delivery, /app/enquiries, /app/quotations, and all ERP modules
// Does NOT intercept or cache dynamic HTML requests to prevent SSR / HMR issues.

const CACHE_NAME = 'dfurn-app-v4';
const APP_SHELL_ROUTES = [
  '/app',
  '/app/delivery',
  '/app/enquiries',
  '/app/quotations',
  '/app/orders',
  '/app/jobs',
  '/app/clients',
  '/app/leads',
  '/app/inventory',
  '/app/products',
  '/app/hrm',
  '/app/d2c',
  '/app/users',
  '/app/more',
];

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(keys.map((key) => caches.delete(key)));
    }).then(() => self.clients.claim())
  );
});

// Pass-through all fetch requests directly to network to preserve SSR, PPR streaming, and auth cookies
self.addEventListener('fetch', () => {
  return;
});
