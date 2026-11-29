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

async function setExplicitTheme(page, targetTheme) {
  await page.evaluate((nextTheme) => {
    localStorage.setItem('utopia-theme', nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
    document.documentElement.style.colorScheme = nextTheme;
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: 'utopia-theme',
        newValue: nextTheme,
      })
    );
  }, targetTheme);
  // Allow the 200ms smooth theme transition on body/controls to settle completely
  await page.waitForTimeout(250);
}

async function auditViewportGeometryTypographyAndTheme(page, contextLabel, expectedTheme) {
  const report = await page.evaluate((themeExpected) => {
    const scrollWidth = document.documentElement.scrollWidth;
    const innerWidth = window.innerWidth;
    const activeTheme = document.documentElement.getAttribute('data-theme');
    const bodyStyle = window.getComputedStyle(document.body);
    const bodyBg = bodyStyle.backgroundColor;
    const bodyColor = bodyStyle.color;

    const themeIssues = [];
    if (activeTheme !== themeExpected) {
      themeIssues.push(`Expected data-theme="${themeExpected}", got "${activeTheme}"`);
    }
    if (themeExpected === 'dark') {
      if (bodyBg !== 'rgb(23, 21, 19)') {
        themeIssues.push(`Dark mode body background expected rgb(23, 21, 19), got ${bodyBg}`);
      }
      if (bodyColor !== 'rgb(245, 240, 230)') {
        themeIssues.push(`Dark mode body text expected rgb(245, 240, 230), got ${bodyColor}`);
      }
    } else if (themeExpected === 'light') {
      if (bodyBg !== 'rgb(245, 240, 230)') {
        themeIssues.push(`Light mode body background expected rgb(245, 240, 230), got ${bodyBg}`);
      }
      if (bodyColor !== 'rgb(33, 28, 25)') {
        themeIssues.push(`Light mode body text expected rgb(33, 28, 25), got ${bodyColor}`);
      }
    }

    // Verify visible header ThemeToggle fits cleanly inside viewport
    const toggleButtons = Array.from(
      document.querySelectorAll('.theme-toggle-btn, .admin-theme-btn')
    ).filter((el) => {
      const cs = window.getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0;
    });
    if (toggleButtons.length === 0) {
      themeIssues.push('No visible ThemeToggle button found in header/topbar');
    } else {
      const r = toggleButtons[0].getBoundingClientRect();
      if (r.left < 0 || r.right > innerWidth + 1) {
        themeIssues.push(`ThemeToggle overflows viewport: [${Math.round(r.left)}, ${Math.round(r.right)}] in ${innerWidth}px`);
      }
    }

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

      // Dark mode input surface & foreground text contrast check
      if (themeExpected === 'dark') {
        const bgTarget = el.closest('.admin-search, .food-sort') || el;
        const bgColor = window.getComputedStyle(bgTarget).backgroundColor;
        if (bgColor === 'rgb(255, 255, 255)' || bgColor === 'rgb(255, 254, 251)') {
          controlIssues.push(`Control "${id}" still has white background (${bgColor}) in dark mode`);
        }
        if (cs.color === 'rgb(33, 28, 25)') {
          controlIssues.push(`Control "${id}" has dark text (${cs.color}) in dark mode`);
        }
      }
    }

    // Dark mode modal & card background check
    if (themeExpected === 'dark') {
      for (const modal of Array.from(document.querySelectorAll('.login-popup-container, .heritage-modal, .admin-modal'))) {
        const cs = window.getComputedStyle(modal);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        if (cs.backgroundColor === 'rgb(255, 255, 255)' || cs.backgroundColor === 'rgb(251, 248, 242)') {
          themeIssues.push(`Modal has light background (${cs.backgroundColor}) in dark mode`);
        }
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
      themeIssues,
      fontIssues,
      controlIssues,
      buttonOverflow,
      brokenImages,
    };
  }, expectedTheme);

  expect(
    report.scrollWidth,
    `Horizontal overflow on ${contextLabel}: ${report.scrollWidth} > ${report.innerWidth}`
  ).toBeLessThanOrEqual(report.innerWidth + 1);
  expect(report.themeIssues, `Theme issues on ${contextLabel}`).toEqual([]);
  expect(report.fontIssues, `Font issues on ${contextLabel}`).toEqual([]);
  expect(report.controlIssues, `Form control issues on ${contextLabel}`).toEqual([]);
  expect(report.buttonOverflow, `Button overflow on ${contextLabel}`).toEqual([]);
  expect(report.brokenImages, `Broken images on ${contextLabel}`).toEqual([]);
}

test.describe('9-Viewport Light & Dark Mode, Typography, Form & Responsive QA Suite', () => {
  test('verifies anti-FOUC pre-render script, prefers-color-scheme default, manual toggle, and persistence across navigation & refresh', async ({
    browser,
  }) => {
    // 1. Fresh context with OS prefers-color-scheme: dark and empty localStorage -> must initialize dark before paint
    const darkOsContext = await browser.newContext({
      colorScheme: 'dark',
      viewport: { width: 390, height: 844 },
    });
    const darkPage = await darkOsContext.newPage();

    let preHydrationTheme = null;
    await darkPage.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        window.__preHydrationTheme = document.documentElement.getAttribute('data-theme');
      });
    });

    await darkPage.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
    preHydrationTheme = await darkPage.evaluate(() => window.__preHydrationTheme);
    expect(preHydrationTheme).toBe('dark');
    await expect(darkPage.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Toggle manually to light mode -> saves 'light' and overrides OS dark mode across navigation & reload
    await darkPage.getByRole('button', { name: /Switch to light mode/i }).click();
    await expect(darkPage.locator('html')).toHaveAttribute('data-theme', 'light');
    expect(await darkPage.evaluate(() => localStorage.getItem('utopia-theme'))).toBe('light');

    await darkPage.goto('http://127.0.0.1:4173/stay', { waitUntil: 'domcontentloaded' });
    await expect(darkPage.locator('html')).toHaveAttribute('data-theme', 'light');

    await darkPage.reload({ waitUntil: 'domcontentloaded' });
    expect(await darkPage.evaluate(() => window.__preHydrationTheme)).toBe('light');
    await expect(darkPage.locator('html')).toHaveAttribute('data-theme', 'light');

    // Toggle back to dark via mobile navigation drawer
    await darkPage.getByRole('button', { name: /Open navigation menu/i }).click();
    await darkPage.locator('.theme-toggle-drawer').click();
    await expect(darkPage.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await darkPage.evaluate(() => localStorage.getItem('utopia-theme'))).toBe('dark');

    await darkOsContext.close();
  });

  test('audits all 12 customer routes + auth modal + populated cart/checkout/profile across all 9 viewports in BOTH Light and Dark mode', async ({
    page,
  }) => {
    test.setTimeout(300000);
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // 1. Audit all 8 public customer routes across all 9 exact viewports in Light & Dark modes
    for (const route of PUBLIC_CUSTOMER_ROUTES) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await page.waitForLoadState('load');
      await page.waitForTimeout(100);

      for (const mode of ['light', 'dark']) {
        await setExplicitTheme(page, mode);

        for (const vp of NINE_VIEWPORTS) {
          await page.setViewportSize({ width: vp.width, height: vp.height });
          await page.waitForTimeout(35);
          await auditViewportGeometryTypographyAndTheme(
            page,
            `Customer ${route} [${mode}] @ ${vp.name}`,
            mode
          );

          if (vp.name === '360x800' && route === '/') {
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, `theme-${mode}-home-mobile-360.png`) });
          }

          if (vp.name === '390x844') {
            if (route === '/') {
              await page.screenshot({ path: path.join(SCREENSHOT_DIR, `theme-${mode}-home-mobile-390.png`) });
            } else if (route === '/stay') {
              await page.locator('#stay-inquiry').scrollIntoViewIfNeeded();
              await page.waitForTimeout(80);
              await page.screenshot({ path: path.join(SCREENSHOT_DIR, `theme-${mode}-stay-inquiry-mobile-390.png`) });
              await page.evaluate(() => window.scrollTo(0, 0));
            } else if (route === '/dining') {
              await page.screenshot({ path: path.join(SCREENSHOT_DIR, `theme-${mode}-dining-mobile-390.png`) });
            } else if (route === '/contact') {
              await page.screenshot({ path: path.join(SCREENSHOT_DIR, `theme-${mode}-contact-mobile-390.png`), fullPage: true });
            }
          }

          if (vp.name === '1440x900') {
            if (route === '/') {
              await page.screenshot({ path: path.join(SCREENSHOT_DIR, `theme-${mode}-home-desktop-1440.png`) });
            } else if (route === '/stay') {
              await page.locator('#stay-inquiry').scrollIntoViewIfNeeded();
              await page.waitForTimeout(80);
              await page.screenshot({ path: path.join(SCREENSHOT_DIR, `theme-${mode}-stay-inquiry-desktop-1440.png`) });
              await page.evaluate(() => window.scrollTo(0, 0));
            } else if (route === '/dining') {
              await page.screenshot({ path: path.join(SCREENSHOT_DIR, `theme-${mode}-dining-desktop-1440.png`) });
            } else if (route === '/contact') {
              await page.screenshot({ path: path.join(SCREENSHOT_DIR, `theme-${mode}-contact-desktop-1440.png`) });
            }
          }
        }
      }
    }

    // 2. Audit Login Modal in both Light and Dark mode + sign in + populate cart
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/dining', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Paneer Tikka Masala')).toBeVisible();
    await page.locator('.royal-nav__signin').click();
    await expect(page.locator('.login-popup-container')).toBeVisible();

    for (const mode of ['light', 'dark']) {
      await setExplicitTheme(page, mode);
      for (const vp of [NINE_VIEWPORTS[0], NINE_VIEWPORTS[2], NINE_VIEWPORTS[8]]) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.waitForTimeout(35);
        await auditViewportGeometryTypographyAndTheme(page, `Login Modal [${mode}] @ ${vp.name}`, mode);
        if (vp.name === '390x844') {
          await page.screenshot({ path: path.join(SCREENSHOT_DIR, `theme-${mode}-login-modal-mobile-390.png`) });
        }
      }
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.fill('#auth-email', 'e2e-customer@example.com');
    await page.fill('#auth-password', 'CustomerPass123!');
    await page.locator('.login-popup-form button[type="submit"]').click();
    await expect(page.locator('.login-popup')).not.toBeVisible();

    await page.getByRole('button', { name: /Add Paneer Tikka Masala to cart/i }).click();
    await page.getByRole('button', { name: /Add Dal Tadka Royal to cart/i }).click();
    await expect(page.getByLabel(/View cart, 2 items/i)).toBeVisible();

    // 3. Audit populated /cart, /order (including UPI QR), /profile, /myorders across all 9 viewports in Light & Dark modes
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

      for (const mode of ['light', 'dark']) {
        await setExplicitTheme(page, mode);

        for (const vp of NINE_VIEWPORTS) {
          await page.setViewportSize({ width: vp.width, height: vp.height });
          await page.waitForTimeout(35);
          await auditViewportGeometryTypographyAndTheme(
            page,
            `Authenticated Customer ${route} [${mode}] @ ${vp.name}`,
            mode
          );

          if (route === '/order') {
            await page.getByRole('radio', { name: /UPI QR Payment/i }).click();
            await auditViewportGeometryTypographyAndTheme(
              page,
              `Customer /order UPI QR [${mode}] @ ${vp.name}`,
              mode
            );
            if (vp.name === '390x844') {
              await page.screenshot({ path: path.join(SCREENSHOT_DIR, `theme-${mode}-checkout-mobile-390.png`), fullPage: true });
            } else if (vp.name === '1440x900') {
              await page.screenshot({ path: path.join(SCREENSHOT_DIR, `theme-${mode}-checkout-desktop-1440.png`) });
            }
          } else if (route === '/cart') {
            if (vp.name === '390x844') {
              await page.screenshot({ path: path.join(SCREENSHOT_DIR, `theme-${mode}-cart-mobile-390.png`), fullPage: true });
            } else if (vp.name === '1440x900') {
              await page.screenshot({ path: path.join(SCREENSHOT_DIR, `theme-${mode}-cart-desktop-1440.png`) });
            }
          } else if (route === '/profile') {
            if (vp.name === '390x844') {
              await page.screenshot({ path: path.join(SCREENSHOT_DIR, `theme-${mode}-profile-mobile-390.png`), fullPage: true });
            } else if (vp.name === '1440x900') {
              await page.screenshot({ path: path.join(SCREENSHOT_DIR, `theme-${mode}-profile-desktop-1440.png`) });
            }
          }
        }
      }
    }

    expect(pageErrors).toEqual([]);
  });

  test('audits Admin Login + all 10 Admin routes + mobile drawer across all 9 viewports in BOTH Light and Dark mode', async ({
    page,
  }) => {
    test.setTimeout(300000);
    const adminBase = 'http://127.0.0.1:4174';
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // 1. Audit Admin Login across all 9 exact viewports in Light & Dark modes
    await page.goto(adminBase, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('button', { name: /Sign In to Dashboard/i })).toBeVisible();
    for (const mode of ['light', 'dark']) {
      await setExplicitTheme(page, mode);
      for (const vp of NINE_VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.waitForTimeout(35);
        await auditViewportGeometryTypographyAndTheme(page, `Admin Login [${mode}] @ ${vp.name}`, mode);
      }
    }

    // Sign in as QA Admin in Dark Mode on mobile viewport (390x844) and verify persistence across login & reload
    await page.setViewportSize({ width: 390, height: 844 });
    await setExplicitTheme(page, 'dark');
    await page.fill('#admin-email', 'qa-admin@theutopiaresort.example.com');
    await page.fill('#admin-password', 'UtopiaAdmin#2026');
    await page.getByRole('button', { name: /Sign In to Dashboard/i }).click();
    await expect(page.getByRole('heading', { name: /Restaurant Dashboard/i })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Verify collapsible mobile navigation drawer & drawer theme toggle
    const menuBtn = page.getByRole('button', { name: /Open navigation menu/i });
    await expect(menuBtn).toBeVisible();
    await menuBtn.click();
    await expect(page.locator('.admin-sidebar.is-open')).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'theme-dark-admin-drawer-mobile-390.png') });
    await page.locator('.admin-theme-drawer-btn').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.locator('.admin-theme-drawer-btn').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: /Close navigation drawer/i }).click();
    await expect(page.locator('.admin-sidebar.is-open')).not.toBeVisible();

    // 2. Audit all 10 Admin routes across all 9 exact viewports in BOTH Light and Dark modes
    for (const route of ADMIN_ROUTES) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`${adminBase}${route}`, { waitUntil: 'domcontentloaded' });
      await page.waitForLoadState('load');
      await page.waitForTimeout(110);

      for (const mode of ['light', 'dark']) {
        await setExplicitTheme(page, mode);

        for (const vp of NINE_VIEWPORTS) {
          await page.setViewportSize({ width: vp.width, height: vp.height });
          await page.waitForTimeout(35);
          await auditViewportGeometryTypographyAndTheme(
            page,
            `Admin ${route} [${mode}] @ ${vp.name}`,
            mode
          );

          if (vp.name === '390x844') {
            if (route === '/') {
              await page.screenshot({ path: path.join(SCREENSHOT_DIR, `theme-${mode}-admin-dashboard-mobile-390.png`), fullPage: true });
            } else if (route === '/orders') {
              await page.screenshot({ path: path.join(SCREENSHOT_DIR, `theme-${mode}-admin-orders-mobile-390.png`), fullPage: true });
            } else if (route === '/add') {
              await page.screenshot({ path: path.join(SCREENSHOT_DIR, `theme-${mode}-admin-add-mobile-390.png`), fullPage: true });
            }
          }

          if (vp.name === '1440x900') {
            if (route === '/') {
              await page.screenshot({ path: path.join(SCREENSHOT_DIR, `theme-${mode}-admin-dashboard-desktop-1440.png`) });
            } else if (route === '/orders') {
              await page.screenshot({ path: path.join(SCREENSHOT_DIR, `theme-${mode}-admin-orders-desktop-1440.png`) });
            } else if (route === '/add') {
              await page.screenshot({ path: path.join(SCREENSHOT_DIR, `theme-${mode}-admin-add-desktop-1440.png`) });
            }
          }
        }
      }
    }

    expect(pageErrors).toEqual([]);
  });
});
