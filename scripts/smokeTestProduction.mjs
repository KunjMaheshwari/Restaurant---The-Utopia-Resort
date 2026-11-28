#!/usr/bin/env node
/**
 * Non-destructive production smoke test for THE UTOPIA RESORT.
 * Usage:
 *   PROD_FRONTEND_URL=https://the-utopia-resort-restaurant.vercel.app \
 *   PROD_BACKEND_URL=https://<your-render-api>.onrender.com \
 *   PROD_ADMIN_URL=https://<your-admin>.vercel.app \
 *   node scripts/smokeTestProduction.mjs
 */

const FRONTEND = (process.env.PROD_FRONTEND_URL || '').replace(/\/$/, '');
const BACKEND = (process.env.PROD_BACKEND_URL || '').replace(/\/$/, '');
const ADMIN = (process.env.PROD_ADMIN_URL || '').replace(/\/$/, '');

let failures = 0;

const check = async (label, url, validate) => {
  try {
    const res = await fetch(url, { redirect: 'follow' });
    const ok = await validate(res);
    console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} -> HTTP ${res.status} (${url})`);
    if (!ok) failures += 1;
  } catch (err) {
    console.log(`FAIL | ${label} -> ${err.message} (${url})`);
    failures += 1;
  }
};

const main = async () => {
  if (FRONTEND) {
    for (const route of ['/', '/stay', '/dining', '/experiences', '/weddings', '/gallery', '/contact']) {
      await check(`Frontend ${route}`, `${FRONTEND}${route}`, (r) => r.status === 200);
    }
  } else {
    console.log('SKIP | PROD_FRONTEND_URL not set');
  }

  if (BACKEND) {
    await check('Backend /api/health', `${BACKEND}/api/health`, async (r) => {
      if (r.status !== 200) return false;
      const body = await r.json().catch(() => ({}));
      return body.status === 'ok' && body.database === 'connected';
    });
    await check('Backend /api/menu', `${BACKEND}/api/menu`, (r) => r.status === 200);
    await check('Backend /api/accommodation/rooms', `${BACKEND}/api/accommodation/rooms`, (r) => r.status === 200);
    await check('Backend /api/docs.json', `${BACKEND}/api/docs.json`, (r) => r.status === 200);
    await check('Backend RBAC guard /api/order/list (expect 401)', `${BACKEND}/api/order/list`, (r) => r.status === 401);
  } else {
    console.log('SKIP | PROD_BACKEND_URL not set');
  }

  if (ADMIN) {
    await check('Admin Console / (expect 200 + noindex)', `${ADMIN}/`, (r) => {
      const robots = r.headers.get('x-robots-tag') || '';
      return r.status === 200 && robots.toLowerCase().includes('noindex');
    });
  } else {
    console.log('SKIP | PROD_ADMIN_URL not set');
  }

  process.exit(failures > 0 ? 1 : 0);
};

main();
