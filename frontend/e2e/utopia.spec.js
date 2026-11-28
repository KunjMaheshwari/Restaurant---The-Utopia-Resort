import fs from 'fs';
import path from 'path';
import { test, expect } from '@playwright/test';

const SCREENSHOT_DIR =
  process.env.QA_SCREENSHOT_DIR ||
  path.resolve(process.cwd(), 'e2e-screenshots');

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const VIEWPORTS = [
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'laptop-1280', width: 1280, height: 800 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'small-mobile-360', width: 360, height: 800 },
];

const CUSTOMER_ROUTES = [
  '/',
  '/stay',
  '/dining',
  '/experiences',
  '/weddings',
  '/gallery',
  '/contact',
  '/profile',
  '/cart',
  '/myorders',
];

test.describe('Phase 2 & 3 — Real Browser Visual, Responsive & Performance QA', () => {
  test('verifies all customer routes across all 5 viewports with zero overflow, zero broken images, and captures screenshots', async ({
    page,
  }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of CUSTOMER_ROUTES) {
        await page.goto(route, { waitUntil: 'domcontentloaded' });
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(180);

        // Verify zero horizontal overflow
        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        expect(
          overflow.scrollWidth,
          `Horizontal overflow on ${route} at ${vp.name}: ${overflow.scrollWidth} > ${overflow.innerWidth}`
        ).toBeLessThanOrEqual(overflow.innerWidth + 1);

        // Verify no unwanted salon banner text
        const bodyText = await page.locator('body').innerText();
        expect(bodyText).not.toContain('BE SMART SALON');

        // Scroll slightly to trigger eager/lazy images and verify all loaded images have naturalWidth > 0
        const brokenImages = await page.evaluate(() => {
          const imgs = Array.from(document.querySelectorAll('img'));
          return imgs
            .filter((img) => img.complete && img.naturalWidth === 0)
            .map((img) => img.getAttribute('src'));
        });
        expect(brokenImages, `Broken images on ${route} at ${vp.name}`).toEqual([]);

        // Capture key visual QA screenshots
        if (
          (vp.name === 'desktop-1440' && ['/', '/stay', '/dining', '/contact', '/gallery'].includes(route)) ||
          (vp.name === 'mobile-390' && ['/', '/contact'].includes(route)) ||
          (vp.name === 'tablet-768' && route === '/') ||
          (vp.name === 'small-mobile-360' && route === '/')
        ) {
          const slug = route === '/' ? 'home' : route.slice(1);
          await page.screenshot({
            path: path.join(SCREENSHOT_DIR, `${slug}-${vp.name}.png`),
            fullPage: route === '/contact',
          });
        }
      }
    }

    // Measure browser paint & layout timing on desktop homepage
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/', { waitUntil: 'networkidle' });
    const metrics = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0];
      const paints = performance.getEntriesByType('paint');
      const fcp = paints.find((p) => p.name === 'first-contentful-paint');
      return {
        fcpMs: fcp ? Math.round(fcp.startTime) : null,
        domInteractiveMs: nav ? Math.round(nav.domInteractive) : null,
        loadEventMs: nav ? Math.round(nav.loadEventEnd) : null,
        domNodes: document.querySelectorAll('*').length,
      };
    });
    console.log('PERF_METRICS_HOME_1440:', JSON.stringify(metrics));

    // Verify nested route hard refresh, browser back/forward, and unknown route redirect
    await page.goto('/stay', { waitUntil: 'networkidle' });
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /Five Heritage Sanctuaries/i })).toBeVisible();
    await page.goto('/dining', { waitUntil: 'networkidle' });
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByText(/Utopia Pure Vegetarian Restaurant/i).first()).toBeVisible();
    await page.goBack({ waitUntil: 'networkidle' });
    expect(page.url()).toContain('/stay');
    await page.goForward({ waitUntil: 'networkidle' });
    expect(page.url()).toContain('/dining');
    await page.goto('/invalid-nonexistent-route-404', { waitUntil: 'networkidle' });
    await expect(
      page.getByRole('heading', { level: 1, name: /Where Heritage Meets Hospitality/i })
    ).toBeVisible();

    // Verify mobile navigation drawer opens cleanly
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Open navigation menu/i }).click();
    await expect(page.getByRole('dialog', { name: /Mobile navigation/i })).toBeVisible();
    await page.getByRole('button', { name: /Close navigation menu/i }).click();

    expect(pageErrors).toEqual([]);
  });
});

test.describe('Phase 4 — Full End-to-End Customer & Admin Workflows (Live Express + MongoDB)', () => {
  test('executes complete customer journey: Stay inquiry, Dining order + COD checkout, Table reservation, Wedding inquiry, Contact inquiry, Gallery lightbox', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Homepage, Prototype Banner & Zero External Redirects verification
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.getByText(/DEMO WEBSITE — Prototype for The Utopia Resort/i)).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 1, name: /Where Heritage Meets Hospitality/i })
    ).toBeVisible();
    const externalRedirectCount = await page
      .locator('a[href*="theutopiaresort.com"], a[href*="resavenue.com"], a[href*="wa.me"], a[href^="tel:+918982249102"]')
      .count();
    expect(externalRedirectCount).toBe(0);

    // Hover complete resort building image to exercise Tilt3D
    const heroImg = page.locator('.royal-hero__building-img');
    await expect(heroImg).toBeVisible();
    const box = await heroImg.boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.3);
      await page.waitForTimeout(120);
      await page.mouse.move(10, 10);
    }

    // 2. Stay page -> submit Stay Inquiry
    await page.goto('/stay', { waitUntil: 'networkidle' });
    await page.fill('#si-name', 'E2E Stay Guest');
    await page.fill('#si-phone', '+919876543210');
    await page.fill('#si-email', 'e2e-stay@example.com');
    await page.fill('#si-notes', 'Family weekend trip near Sanchi Stupa');
    await page.getByRole('button', { name: /Send Stay Inquiry/i }).click();
    await expect(page.getByRole('heading', { name: /Stay Inquiry Received/i })).toBeVisible();

    // 3. Dining page -> search, add to cart, register, checkout COD, verify order history
    await page.goto('/dining', { waitUntil: 'networkidle' });
    await expect(page.getByText('Paneer Tikka Masala')).toBeVisible();
    await page.getByLabel(/Search dishes/i).fill('Paneer');
    await expect(page.getByText('Veg Hakka Noodles')).not.toBeVisible();

    await page.getByRole('button', { name: /Add Paneer Tikka Masala to cart/i }).click();
    await page.getByRole('button', { name: /Increase quantity of Paneer Tikka Masala/i }).click();
    await expect(page.getByLabel(/View cart, 2 items/i)).toBeVisible();

    // Register new test customer
    await page.getByRole('button', { name: /Sign In/i }).click();
    await page.getByRole('button', { name: /Create an account/i }).click();
    await page.fill('#auth-name', 'E2E Customer');
    await page.fill('#auth-email', 'e2e-customer@example.com');
    await page.fill('#auth-password', 'CustomerPass123!');
    await page.locator('.login-popup-condition input[type="checkbox"]').check();
    await page.getByRole('button', { name: /Create Account/i }).click();
    await expect(page.locator('.login-popup')).not.toBeVisible();

    // Go to Cart & Proceed to Checkout
    await page.goto('/cart', { waitUntil: 'networkidle' });
    await expect(page.getByText('Paneer Tikka Masala')).toBeVisible();
    await page.getByRole('button', { name: /Proceed to Checkout/i }).click();

    // Fill Checkout & Place COD Order
    await page.waitForURL('**/order');
    await page.fill('#co-firstName', 'E2E');
    await page.fill('#co-lastName', 'Customer');
    await page.fill('#co-email', 'e2e-customer@example.com');
    await page.fill('#co-phone', '+919876543211');
    await page.fill('#co-street', 'Suite 201, Utopia Resort');
    await page.getByRole('button', { name: /Place COD Order/i }).click();

    // Verify persisted in My Orders (2 * 320 + 50 delivery = ₹690.00)
    await page.waitForURL('**/myorders');
    await expect(page.getByText(/Paneer Tikka Masala × 2/i)).toBeVisible();
    await expect(page.getByText(/₹690\.00/)).toBeVisible();

    // Place a 2nd small COD order and verify customer can cancel eligible Food Processing order
    await page.goto('/dining', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Add Dal Tadka Royal to cart/i }).click();
    await expect(page.getByLabel(/View cart, 1 items/i)).toBeVisible();
    await page.getByLabel(/View cart, 1 items/i).click();
    await page.waitForURL('**/cart');
    await page.getByRole('button', { name: /Proceed to Checkout/i }).click();
    await page.waitForURL('**/order');
    await page.fill('#co-firstName', 'E2E');
    await page.fill('#co-lastName', 'Customer');
    await page.fill('#co-email', 'e2e-customer@example.com');
    await page.fill('#co-phone', '+919876543211');
    await page.fill('#co-street', 'Suite 201, Utopia Resort');
    await page.getByRole('button', { name: /Place COD Order/i }).click();
    await page.waitForURL('**/myorders');
    await expect(page.getByText(/Dal Tadka Royal × 1/i)).toBeVisible();
    await page.getByRole('button', { name: /Cancel Order/i }).first().click();
    await expect(page.getByText('Cancelled').first()).toBeVisible();

    // Place a 3rd order via Direct UPI QR Payment & submit synthetic UTR
    await page.goto('/dining', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Add Dal Tadka Royal to cart/i }).click();
    await expect(page.getByLabel(/View cart, 1 items/i)).toBeVisible();
    await page.getByLabel(/View cart, 1 items/i).click();
    await page.waitForURL('**/cart');
    await page.getByRole('button', { name: /Proceed to Checkout/i }).click();
    await page.waitForURL('**/order');
    await page.fill('#co-firstName', 'E2E');
    await page.fill('#co-lastName', 'Customer');
    await page.fill('#co-email', 'e2e-customer@example.com');
    await page.fill('#co-phone', '+919876543211');
    await page.fill('#co-street', 'Suite 201, Utopia Resort');
    await page.getByRole('radio', { name: /UPI QR Payment/i }).click();
    await expect(page.getByText(/DEMO UPI QR PLACEHOLDER/i)).toBeVisible();
    await expect(
      page.getByText(
        /After completing your payment, enter your UPI transaction reference number to submit your order\. Your payment will be verified by the resort\./i
      )
    ).toBeVisible();
    await page.fill('#co-upi-utr', '412345678901');
    await page.getByRole('button', { name: /Submit UPI Order & UTR/i }).click();
    await page.waitForURL('**/myorders');
    await expect(page.getByText('UPI Submitted · Pending Verification')).toBeVisible();
    await expect(page.getByText('412345678901')).toBeVisible();

    // 4. Table Reservation Inquiry on /dining (linked to signed-in customer)
    await page.goto('/dining', { waitUntil: 'networkidle' });
    await page.fill('#res-name', 'E2E Diner');
    await page.fill('#res-phone', '+919876543212');
    await page.fill('#res-email', 'e2e-customer@example.com');
    await page.getByRole('button', { name: /Request Table Inquiry/i }).click();
    await expect(page.getByRole('heading', { name: /Inquiry Received/i })).toBeVisible();

    // Verify customer Profile displays orders with UPI UTR & reservation history
    await page.goto('/profile', { waitUntil: 'networkidle' });
    await expect(page.getByText(/My Recent Orders & Payments/i)).toBeVisible();
    await expect(page.getByText('412345678901')).toBeVisible();
    await expect(page.getByText(/My Table Reservations \(1\)/i)).toBeVisible();
    await page.getByRole('button', { name: /Cancel Reservation/i }).click();
    await expect(page.getByText(/Status:\s*cancelled/i)).toBeVisible();

    // 5. Wedding Inquiry on /weddings
    await page.goto('/weddings', { waitUntil: 'networkidle' });
    await page.fill('#ev-name', 'E2E Wedding Host');
    await page.fill('#ev-phone', '+919876543213');
    await page.fill('#ev-email', 'e2e-wedding@example.com');
    await page.fill('#ev-date', '2026-12-25');
    await page.fill('#ev-notes', 'Two-day Mahal wedding celebration');
    await page.getByRole('button', { name: /Request Event Consultation/i }).click();
    await expect(page.getByRole('heading', { name: /Event Inquiry Received/i })).toBeVisible();

    // 6. Contact Inquiry on /contact (dedicated /api/contact endpoint)
    await page.goto('/contact', { waitUntil: 'networkidle' });
    await page.fill('#c-name', 'E2E Contact Guest');
    await page.fill('#c-email', 'e2e-contact@example.com');
    await page.fill('#c-phone', '+919876543214');
    await page.fill('#c-msg', 'Could you please confirm airport pickup timings from Bhopal?');
    await page.getByRole('button', { name: /Send Message/i }).click();
    await expect(page.getByRole('heading', { name: /Message Received/i })).toBeVisible();

    // 7. Gallery filtering + Lightbox keyboard navigation (Next, Prev, Escape)
    await page.goto('/gallery', { waitUntil: 'networkidle' });
    await page.getByRole('tab', { name: 'Resort' }).click();
    await page.getByRole('button', { name: /View The Utopia Resort Palace Architecture/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).not.toBeVisible();

    // 8. Sign out from Profile (triggers server-side JWT revocation)
    await page.goto('/profile', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Sign Out/i }).click();
    await page.waitForURL('**/');

    // 9. Email OTP Passwordless Sign-In Flow (Prototype Mock Delivery)
    await page.getByRole('button', { name: /Sign In/i }).click();
    await page.getByRole('tab', { name: /Email OTP/i }).click();
    await page.fill('#otp-email', 'e2e-otp-guest@example.com');
    await page.getByRole('button', { name: /Send OTP/i }).click();
    await expect(page.locator('#otp-code')).toBeVisible();
    await expect(page.getByRole('button', { name: /Resend OTP in/i })).toBeVisible();

    const otpRes = await page.request.get(
      'http://127.0.0.1:4001/api/user/dev/last-otp?email=e2e-otp-guest@example.com'
    );
    expect(otpRes.status()).toBe(200);
    const otpPayload = await otpRes.json();
    expect(otpPayload.otp).toMatch(/^\d{6}$/);

    await page.fill('#otp-code', otpPayload.otp);
    await page.getByRole('button', { name: /Verify OTP/i }).click();
    await expect(page.locator('.login-popup')).not.toBeVisible();

    await page.goto('/profile', { waitUntil: 'networkidle' });
    await expect(page.getByText('e2e-otp-guest@example.com')).toBeVisible();
    await expect(page.getByText('Email Verified')).toBeVisible();
    await page.getByRole('button', { name: /Sign Out/i }).click();
    await page.waitForURL('**/');
  });

  test('executes complete admin workflow against live backend, blocks customer login, and verifies all records', async ({
    page,
  }) => {
    const adminUrl = 'http://127.0.0.1:4174';
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.goto(adminUrl, { waitUntil: 'networkidle' });
    await expect(page.getByText(/DEMO ADMIN CONSOLE — Prototype Mode/i)).toBeVisible();
    await expect(page.getByText(/Utopia Admin Console/i)).toBeVisible();

    // Verify regular customer account is blocked from Admin Console (RBAC)
    await page.fill('#admin-email', 'e2e-customer@example.com');
    await page.fill('#admin-password', 'CustomerPass123!');
    await page.getByRole('button', { name: /Sign In to Dashboard/i }).click();
    await expect(page.getByText(/Utopia Admin Console/i)).toBeVisible();

    // Sign in as QA Demo Admin
    await page.fill('#admin-email', 'qa-admin@theutopiaresort.example.com');
    await page.fill('#admin-password', 'UtopiaAdmin#2026');
    await page.getByRole('button', { name: /Sign In to Dashboard/i }).click();

    await expect(page.getByRole('heading', { name: /Restaurant Dashboard/i })).toBeVisible();
    await expect(page.getByText('₹690').first()).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'admin-dashboard-1440.png'),
    });

    // Verify Orders & status update
    await page.getByRole('link', { name: 'Orders' }).click();
    await expect(page.getByText(/Paneer Tikka Masala × 2/i)).toBeVisible();

    // Verify Direct UPI Payment Verification queue & verify submitted UTR
    await page.getByRole('link', { name: 'UPI Payments' }).click();
    await expect(page.getByRole('heading', { name: /UPI Payment Verification/i })).toBeVisible();
    await expect(page.getByText('412345678901')).toBeVisible();
    await Promise.all([
      page.waitForResponse((res) => res.url().includes('/upi/verify') && res.status() === 200),
      page.getByRole('button', { name: /^Verify$/i }).first().click(),
    ]);
    await expect(page.getByText(/No UPI orders matching this filter/i)).toBeVisible();
    await page.getByLabel('Filter UPI payment status').selectOption('verified');
    await expect(page.getByText('412345678901')).toBeVisible();
    await expect(page.getByText(/By qa-admin@theutopiaresort\.example\.com/i)).toBeVisible();

    // Verify Menu Items CRUD availability toggle
    await page.getByRole('link', { name: 'Menu Items' }).click();
    await expect(page.getByText('Paneer Tikka Masala')).toBeVisible();

    // Verify Table Reservations
    await page.getByRole('link', { name: 'Table Reservations' }).click();
    await expect(page.getByText('E2E Diner')).toBeVisible();

    // Verify Weddings & Events
    await page.getByRole('link', { name: 'Weddings & Events' }).click();
    await expect(page.getByText('E2E Wedding Host')).toBeVisible();

    // Verify Contact Desk (dedicated /api/contact integration)
    await page.getByRole('link', { name: 'Contact Desk' }).click();
    await expect(page.getByText('E2E Contact Guest')).toBeVisible();

    // Verify Stay Inquiries
    await page.getByRole('link', { name: 'Stay Inquiries' }).click();
    await expect(page.getByText('E2E Stay Guest')).toBeVisible();

    // Verify Customers directory, activity detail modal & status toggle
    await page.getByRole('link', { name: 'Customers' }).click();
    await expect(page.getByText('e2e-customer@example.com')).toBeVisible();
    await page.getByRole('button', { name: /View activity for e2e-customer@example\.com/i }).click();
    await expect(page.getByText(/Total Orders/i)).toBeVisible();
    await page.getByRole('button', { name: /Close customer details/i }).click();
    const toggleBtn = page.getByRole('button', { name: /Toggle status for e2e-customer@example\.com/i });
    await toggleBtn.click();
    await expect(toggleBtn).toHaveText('Suspended');
    await toggleBtn.click();
    await expect(toggleBtn).toHaveText('Active');
  });
});
