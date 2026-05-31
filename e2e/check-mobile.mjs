import { chromium } from 'playwright';

const BASE = 'http://localhost:3001';
const API = 'http://localhost:3000/api';

// All mobile pages to check (from Phase 1-4 nav)
const pages = [
  { path: '/', label: 'Dashboard' },
  { path: '/devices', label: 'Devices' },
  { path: '/servers', label: 'Servers' },
  { path: '/cctv', label: 'CCTV' },
  { path: '/locations', label: 'Locations' },
  { path: '/channels', label: 'Channels' },
  { path: '/users', label: 'Users' },
  { path: '/settings', label: 'Settings' },
];

const iPhone14Pro = {
  viewport: { width: 393, height: 660 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
};

async function main() {
  // Step 1: Get tokens via test-login API (Node-side, not browser)
  console.log('Authenticating via test-login...');
  const authResp = await fetch(`${API}/auth/test-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'e2e-admin@test.local' }),
  });
  const authData = await authResp.json();

  if (!authData.success) {
    console.error('Auth failed:', authData);
    process.exit(1);
  }

  const { accessToken, refreshToken } = authData.data;
  console.log('Got tokens. Setting localStorage...');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    ...iPhone14Pro,
    baseURL: BASE,
  });

  const page = await context.newPage();

  // Step 2: Set tokens in localStorage
  await page.goto(BASE + '/');
  await page.evaluate(({ access, refresh }) => {
    localStorage.setItem('accessToken', access);
    localStorage.setItem('refreshToken', refresh);
  }, { access: accessToken, refresh: refreshToken });

  // Step 3: Check each page
  let pass = 0;
  let fail = 0;
  const results = [];

  for (const { path, label } of pages) {
    console.log(`\nChecking: ${label} (${path})...`);
    try {
      await page.goto(BASE + path, { waitUntil: 'load', timeout: 15000 });

      // Check page title
      const title = await page.title();
      console.log(`  Title: "${title}"`);

      // Check for horizontal overflow
      const overflow = await page.evaluate(() => {
        const doc = document.documentElement;
        return {
          scrollWidth: doc.scrollWidth,
          clientWidth: doc.clientWidth,
          overflows: doc.scrollWidth > doc.clientWidth + 1,
        };
      });

      if (overflow.overflows) {
        console.log(`  ⚠️ HORIZONTAL OVERFLOW: scroll=${overflow.scrollWidth} > client=${overflow.clientWidth}`);
      } else {
        console.log(`  ✓ No horizontal overflow`);
      }

      // Check for visible error text
      const bodyText = await page.evaluate(() => document.body.innerText.substring(0, 300));
      const hasError = /error|failed|not found/i.test(bodyText);
      if (hasError) {
        console.log(`  ⚠️ Error text found: "${bodyText.substring(0, 100)}..."`);
      } else {
        console.log(`  ✓ No error text visible`);
      }

      // Check page content visibility
      const contentCheck = await page.evaluate(() => {
        const main = document.querySelector('main, [role="main"], .MuiContainer-root');
        return main ? main.innerText.substring(0, 100) : 'no main element';
      });
      console.log(`  Content preview: "${contentCheck}"`);

      results.push({ label, path, overflow: overflow.overflows, hasError, title, content: contentCheck });
      if (!overflow.overflows && !hasError) {
        pass++;
      } else {
        fail++;
      }
    } catch (err) {
      console.log(`  ❌ FAILED: ${err.message}`);
      results.push({ label, path, overflow: null, hasError: true, title: 'ERROR', content: err.message });
      fail++;
    }
  }

  // Summary
  console.log('\n========================================');
  console.log(`RESULTS: ${pass} pass, ${fail} fail, ${results.length} total`);
  console.log('========================================');
  for (const r of results) {
    const status = r.overflow || r.hasError ? '⚠️' : '✓';
    console.log(`${status} ${r.label.padEnd(15)} ${r.path.padEnd(20)} ${r.title}`);
  }

  await browser.close();
  process.exit(fail > 0 ? 1 : 0);
}

main();
