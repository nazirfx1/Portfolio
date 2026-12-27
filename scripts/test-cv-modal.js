const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright-core');
const { findChromePath } = require('./chrome-path');
const { withServer } = require('./server-utils');

const outDir = path.join(__dirname, '..', 'reports', 'cv-modal');
let failures = 0;
const check = (n, ok, d = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${n} ${d}`); if (!ok) failures++; };

async function run(browser, url, vp, scenario) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 2, isMobile: vp.w < 500, hasTouch: vp.w < 500 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));

  await page.route('**/api/request-cv', (route) => {
    if (scenario === 'success') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
    }
    if (scenario === 'validation') {
      return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'validation', fields: { email: 'Please enter a valid email address.' } }) });
    }
    if (scenario === 'rate') {
      return route.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'rate' }) });
    }
    return route.fulfill({ status: 502, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'send' }) });
  });

  await page.goto(`${url}#home`, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(1200);

  await page.locator('[data-cv-request]').first().click();
  await page.waitForTimeout(600);
  const open = await page.evaluate(() => ({
    visible: !document.getElementById('cvModal').hidden && document.getElementById('cvModal').classList.contains('is-open'),
    locked: document.documentElement.classList.contains('cv-modal-locked'),
  }));
  check(`${vp.w} modal opens`, open.visible && open.locked, JSON.stringify(open));
  await page.screenshot({ path: path.join(outDir, `modal-open-${vp.w}.png`) });

  // client validation: submit empty
  await page.locator('#cvRequestForm .cv-submit').click();
  await page.waitForTimeout(300);
  const valErr = await page.evaluate(() => document.querySelectorAll('#cvRequestForm .field-error:not(:empty)').length);
  check(`${vp.w} client validation shows errors`, valErr >= 4, `errors=${valErr}`);

  if (scenario === 'success') {
    await page.locator('#cvName').fill('Amina Ali');
    await page.locator('#cvTitle').fill('HR Manager');
    await page.locator('#cvEmail').fill('amina@example.com');
    await page.locator('#cvPhone').fill('+252634052826');
    await page.locator('#cvRequestForm .cv-submit').click();
    await page.waitForTimeout(800);
    const success = await page.evaluate(() => document.getElementById('cvModalStatus').textContent);
    check(`${vp.w} success message`, success.includes('CV sent'), success);
    await page.screenshot({ path: path.join(outDir, `modal-success-${vp.w}.png`) });
    await page.waitForTimeout(2200);
    const closed = await page.evaluate(() => document.getElementById('cvModal').hidden);
    check(`${vp.w} auto-closes after success`, closed);
  } else {
    await page.locator('#cvName').fill('Test Person');
    await page.locator('#cvTitle').fill('Engineer');
    await page.locator('#cvEmail').fill('test@example.com');
    await page.locator('#cvPhone').fill('+252700000000');
    await page.locator('#cvRequestForm .cv-submit').click();
    await page.waitForTimeout(700);
    const errState = await page.evaluate(() => ({
      status: document.getElementById('cvModalStatus').textContent,
      isErr: document.getElementById('cvModalStatus').classList.contains('is-error'),
      name: document.getElementById('cvName').value,
    }));
    check(`${vp.w} error state + values kept`, errState.isErr && errState.name === 'Test Person', JSON.stringify(errState));
    await page.screenshot({ path: path.join(outDir, `modal-error-${vp.w}-${scenario}.png`) });
  }

  // Escape closes (reopen first if auto-closed)
  if (await page.evaluate(() => document.getElementById('cvModal').hidden)) {
    await page.locator('[data-cv-request]').first().click();
    await page.waitForTimeout(400);
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  check(`${vp.w} escape closes`, await page.evaluate(() => document.getElementById('cvModal').hidden));

  if (vp.w < 500) {
    await page.locator('#mobileMenuBtn').click();
    await page.waitForTimeout(600);
    await page.locator('.mobile-drawer-actions [data-cv-request]').click();
    await page.waitForTimeout(500);
    check(`${vp.w} drawer CV opens modal`, await page.evaluate(() => !document.getElementById('cvModal').hidden));
    await page.screenshot({ path: path.join(outDir, `modal-from-drawer-${vp.w}.png`) });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  }

  if (errs.length) check(`${vp.w} no pageerrors`, false, errs.join(';'));
  await ctx.close();
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const chromePath = findChromePath();
  await withServer(async (url) => {
    const browser = await chromium.launch({ executablePath: chromePath, headless: true });
    try {
      await run(browser, url, { w: 1440, h: 900 }, 'success');
      await run(browser, url, { w: 390, h: 844 }, 'success');
      await run(browser, url, { w: 320, h: 720 }, 'error');
      await run(browser, url, { w: 390, h: 844 }, 'validation');
      await run(browser, url, { w: 390, h: 844 }, 'rate');
    } finally {
      await browser.close();
    }
  });
  console.log(failures ? `\n${failures} FAILURES` : '\nAll UI checks passed.');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
