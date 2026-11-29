import fs from 'fs';
import path from 'path';
import { test, expect } from '@playwright/test';

const SCREENSHOT_DIR =
  process.env.QA_SCREENSHOT_DIR ||
  path.resolve(process.cwd(), 'e2e-screenshots');

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const NINE_VIEWPORTS = [
  { name: '360x800', width: 360, height: 800 },
  { name: '375x812', width: 375, height: 812 },
  { name: '390x844', width: 390, height: 844 },
  { name: '414x896', width: 414, height: 896 },
  { name: '430x932', width: 430, height: 932 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1024x768', width: 1024, height: 768 },
  { name: '1280x800', width: 1280, height: 800 },
  { name: '1440x900', width: 1440, height: 900 },
];

const PUBLIC_CUSTOMER_ROUTES = [
  '/',
  '/stay',
  '/dining',
  '/experiences',
  '/weddings',
  '/gallery',
  '/contact',
  '/verify?success=false&orderId=demo',
];

const AUTH_CUSTOMER_ROUTES = ['/cart', '/order', '/profile', '/myorders'];

const ADMIN_ROUTES = [
  '/',
  '/orders',
  '/payments',
  '/list',
  '/add',
  '/reservations',
  '/events',
  '/stays',
  '/contacts',
  '/customers',
];

async function auditViewportGeometryAndTypography(page, contextLabel) {
  const report = await page.evaluate(() => {
    const scrollWidth = document.documentElement.scrollWidth;
    const innerWidth = window.innerWidth;

    const fontIssues = [];
    const sampleSelectors = ['body', 'h1', 'h2', 'h3', 'button', 'input', 'select', 'textarea', 'label'];
    for (const sel of sampleSelectors) {
      const els = Array.from(document.querySelectorAll(sel));
      for (const el of els) {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        const cs = window.getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
        const ff = cs.fontFamily || '';
        if (!ff.toLowerCase().includes('manrope')) {
          fontIssues.push(`${sel} missing Manrope: ${ff}`);
          break;
        }
        if (/cormorant|georgia|times|monospace/i.test(ff)) {
          fontIssues.push(`${sel} uses legacy font: ${ff}`);
          break;
        }
      }
    }

    const controlIssues = [];
    const controls = Array.from(
      document.querySelectorAll(
        'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]), select, textarea'
      )
    );
    for (const el of controls) {
      if (el.getAttribute('aria-hidden') === 'true') continue;
      const cs = window.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;

      const id = el.id || el.name || el.getAttribute('aria-label') || el.tagName;
      if (rect.left < -1.5 || rect.right > innerWidth + 1.5) {
        controlIssues.push(
          `Control "${id}" overflows viewport: [${Math.round(rect.left)}, ${Math.round(rect.right)}] in ${innerWidth}px`
        );
      }
      const fontSize = parseFloat(cs.fontSize);
      if (fontSize < 15.9) {
        controlIssues.push(`Control "${id}" font-size ${fontSize}px < 16px (causes mobile zoom)`);
      }
      if (el.tagName !== 'TEXTAREA' && rect.height < 42 && !el.closest('.food-sort')) {
        controlIssues.push(`Control "${id}" height ${Math.round(rect.height)}px < 44px`);
      }
    }

    const buttonOverflow = [];
    for (const btn of Array.from(document.querySelectorAll('button, a.h-btn, a.admin-btn'))) {
      const cs = window.getComputedStyle(btn);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
      const rect = btn.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (btn.closest('.explore-menu__pills')) continue;
      if (rect.left < -1.5 || rect.right > innerWidth + 1.5) {
        const label = (btn.textContent || btn.getAttribute('aria-label') || 'button').trim().slice(0, 30);
        buttonOverflow.push(
          `Button "${label}" overflows viewport: [${Math.round(rect.left)}, ${Math.round(rect.right)}] in ${innerWidth}px`
        );
      }
    }

    const brokenImages = Array.from(document.querySelectorAll('img'))
      .filter((img) => img.complete && img.naturalWidth === 0)
      .map((img) => img.getAttribute('src'));

    return {
      scrollWidth,
      innerWidth,
      fontIssues,
      controlIssues,
      buttonOverflow,
      brokenImages,
    };
  });

  expect(
    report.scrollWidth,
    `Horizontal overflow on ${contextLabel}: ${report.scrollWidth} > ${report.innerWidth}`
  ).toBeLessThanOrEqual(report.innerWidth + 1);
  expect(report.fontIssues, `Font issues on ${contextLabel}`).toEqual([]);
  expect(report.controlIssues, `Form control issues on ${contextLabel}`).toEqual([]);
  expect(report.buttonOverflow, `Button overflow on ${contextLabel}`).toEqual([]);
  expect(report.brokenImages, `Broken images on ${contextLabel}`).toEqual([]);
}

test.describe('9-Viewport Mobile-First Typography, Form & Responsive QA Suite', () => {
  test('audits all 12 customer routes + auth modal + populated cart/checkout/profile across all 9 viewports', async ({
    page,
  }) => {
    test.setTimeout(240000);
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // 1. Audit all 8 public customer routes across all 9 exact viewports
    for (const route of PUBLIC_CUSTOMER_ROUTES) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await page.waitForLoadState('load');
      await page.waitForTimeout(120);

      for (const vp of NINE_VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.waitForTimeout(70);
        await auditViewportGeometryAndTypography(page, `Customer ${route} @ ${vp.name}`);

        if (vp.name === '360x800' && route === '/') {
          await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-home-mobile-360.png') });
        }

        if (vp.name === '390x844') {
          if (route === '/') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-home-mobile-390.png') });
          } else if (route === '/stay') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-stay-mobile-390.png') });
            await page.locator('#stay-inquiry').scrollIntoViewIfNeeded();
            await page.waitForTimeout(120);
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-stay-inquiry-mobile-390.png') });
            await page.evaluate(() => window.scrollTo(0, 0));
          } else if (route === '/dining') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-dining-mobile-390.png') });
            await page.locator('#reservations').scrollIntoViewIfNeeded();
            await page.waitForTimeout(120);
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-dining-reservation-mobile-390.png') });
            await page.evaluate(() => window.scrollTo(0, 0));
          } else if (route === '/contact') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-contact-mobile-390.png'), fullPage: true });
          }
        }

        if (vp.name === '1440x900') {
          if (route === '/') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-home-desktop-1440.png') });
          } else if (route === '/stay') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-stay-desktop-1440.png') });
          } else if (route === '/dining') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-dining-desktop-1440.png') });
          } else if (route === '/contact') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-contact-desktop-1440.png') });
          }
        }
      }
    }

    // 2. Verify Sign In button is visible & usable directly on 360x800 and 390x844 mobile screens, and sign in + populate cart
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/dining', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Paneer Tikka Masala')).toBeVisible();
    await page.locator('.royal-nav__signin').click();
    await expect(page.locator('.login-popup-container')).toBeVisible();
    for (const vp of [NINE_VIEWPORTS[0], NINE_VIEWPORTS[2], NINE_VIEWPORTS[8]]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(50);
      await auditViewportGeometryAndTypography(page, `Login Modal @ ${vp.name}`);
      if (vp.name === '390x844') {
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-login-modal-mobile-390.png') });
      }
    }

    // Sign in as e2e-customer@example.com (created in Phase 4 with real orders & reservations!) so Profile & MyOrders show populated records!
    await page.setViewportSize({ width: 390, height: 844 });
    await page.fill('#auth-email', 'e2e-customer@example.com');
    await page.fill('#auth-password', 'CustomerPass123!');
    await page.locator('.login-popup-form button[type="submit"]').click();
    await expect(page.locator('.login-popup')).not.toBeVisible();
    console.log('[RESP] Customer signed in on mobile 390x844');

    // Add 2 dishes to cart so /cart and /order render full populated UI
    await page.getByRole('button', { name: /Add Paneer Tikka Masala to cart/i }).click();
    await page.getByRole('button', { name: /Add Dal Tadka Royal to cart/i }).click();
    await expect(page.getByLabel(/View cart, 2 items/i)).toBeVisible();

    // 3. Audit populated /cart, /order (including UPI QR panel), /profile, /myorders across all 9 exact viewports
    for (const route of AUTH_CUSTOMER_ROUTES) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      if (route === '/order') {
        await expect(page.getByRole('radio', { name: /UPI QR Payment/i })).toBeVisible();
      } else if (route === '/cart') {
        await expect(page.getByRole('heading', { name: /Your Dining Cart/i })).toBeVisible();
      } else if (route === '/profile') {
        await expect(page.getByText(/My Recent Orders & Payments/i)).toBeVisible();
      } else if (route === '/myorders') {
        await expect(page.getByRole('heading', { name: /My Dining Orders/i })).toBeVisible();
      }
      console.log(`[RESP] Auditing authenticated route ${route} across 9 viewports`);

      for (const vp of NINE_VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.waitForTimeout(70);
        await auditViewportGeometryAndTypography(page, `Authenticated Customer ${route} @ ${vp.name}`);

        if (route === '/order') {
          await page.getByRole('radio', { name: /UPI QR Payment/i }).click();
          await auditViewportGeometryAndTypography(page, `Customer /order UPI QR @ ${vp.name}`);
          if (vp.name === '390x844') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-checkout-upi-mobile-390.png'), fullPage: true });
          }
          await page.getByRole('radio', { name: /Cash on Delivery/i }).click();
          if (vp.name === '390x844') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-checkout-mobile-390.png'), fullPage: true });
          } else if (vp.name === '1440x900') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-checkout-desktop-1440.png') });
          }
        }

        if (route === '/cart') {
          if (vp.name === '390x844') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-cart-mobile-390.png'), fullPage: true });
          } else if (vp.name === '1440x900') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-cart-desktop-1440.png') });
          }
        }

        if (route === '/profile') {
          if (vp.name === '390x844') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-profile-mobile-390.png'), fullPage: true });
          } else if (vp.name === '1440x900') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-profile-desktop-1440.png') });
          }
        }

        if (route === '/myorders' && vp.name === '390x844') {
          await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-myorders-mobile-390.png'), fullPage: true });
        }
      }
    }

    expect(pageErrors).toEqual([]);
  });

  test('audits Admin Login + all 10 Admin routes + collapsible mobile drawer across all 9 viewports', async ({
    page,
  }) => {
    test.setTimeout(240000);
    const adminBase = 'http://127.0.0.1:4174';
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // 1. Audit Admin Login across all 9 exact viewports
    await page.goto(adminBase, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('button', { name: /Sign In to Dashboard/i })).toBeVisible();
    for (const vp of NINE_VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(50);
      await auditViewportGeometryAndTypography(page, `Admin Login @ ${vp.name}`);
    }

    // Sign in as QA Admin on mobile viewport (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.fill('#admin-email', 'qa-admin@theutopiaresort.example.com');
    await page.fill('#admin-password', 'UtopiaAdmin#2026');
    await page.getByRole('button', { name: /Sign In to Dashboard/i }).click();
    await expect(page.getByRole('heading', { name: /Restaurant Dashboard/i })).toBeVisible();

    // Verify collapsible mobile navigation drawer opens, renders cleanly, and closes
    const menuBtn = page.getByRole('button', { name: /Open navigation menu/i });
    await expect(menuBtn).toBeVisible();
    await menuBtn.click();
    await expect(page.locator('.admin-sidebar.is-open')).toBeVisible();
    await page.waitForTimeout(280);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-admin-drawer-mobile-390.png') });
    await page.getByRole('button', { name: /Close navigation drawer/i }).click();
    await expect(page.locator('.admin-sidebar.is-open')).not.toBeVisible();

    // 2. Audit all 10 Admin routes across all 9 exact viewports
    for (const route of ADMIN_ROUTES) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`${adminBase}${route}`, { waitUntil: 'domcontentloaded' });
      await page.waitForLoadState('load');
      await page.waitForTimeout(150);
      console.log(`[RESP] Auditing Admin route ${route} across 9 viewports`);

      for (const vp of NINE_VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.waitForTimeout(70);
        await auditViewportGeometryAndTypography(page, `Admin ${route} @ ${vp.name}`);

        if (vp.name === '390x844') {
          if (route === '/') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-admin-dashboard-mobile-390.png'), fullPage: true });
          } else if (route === '/orders') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-admin-orders-mobile-390.png'), fullPage: true });
          } else if (route === '/list') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-admin-list-mobile-390.png') });
          } else if (route === '/add') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-admin-add-mobile-390.png'), fullPage: true });
          }
        }

        if (vp.name === '1440x900') {
          if (route === '/') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-admin-dashboard-desktop-1440.png') });
          } else if (route === '/orders') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-admin-orders-desktop-1440.png') });
          } else if (route === '/add') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'redesign-admin-add-desktop-1440.png') });
          }
        }
      }
    }

    expect(pageErrors).toEqual([]);
  });
});
