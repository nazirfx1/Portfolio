// UI checks for the rebuilt contact form + mobile modal, and the CV modal fx fields.
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright-core');
const { findChromePath } = require('./chrome-path');
const { withServer } = require('./server-utils');

const SHOTS = path.join(__dirname, '..', 'reports', 'contact-modal');
fs.mkdirSync(SHOTS, { recursive: true });

let failures = 0;
function check(name, cond, detail = '') {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name} ${detail}`);
  if (!cond) failures++;
}

const VALID = {
  name: 'Amina Ali',
  company: 'Hargeisa HR',
  title: 'HR Manager',
  email: 'amina@example.com',
  phone: '+252 63 405 2826',
  message: 'Hello, I would like to discuss a project with you.',
};

async function fillValid(page, prefix) {
  await page.locator(`#${prefix}Name`).fill(VALID.name);
  await page.locator(`#${prefix}Company`).fill(VALID.company);
  await page.locator(`#${prefix}Title`).fill(VALID.title);
  await page.locator(`#${prefix}Email`).fill(VALID.email);
  await page.locator(`#${prefix}Phone`).fill(VALID.phone);
  await page.locator(`#${prefix}Message`).fill(VALID.message);
}

async function mobileChecks(page, width) {
  await page.setViewportSize({ width, height: 844 });
  await page.goto('/index.html#contact', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);

  await page.locator('.contact-write').click();
  await page.waitForTimeout(500);

  const state = await page.evaluate(() => {
    const modal = document.getElementById('contactModal');
    const card = modal?.querySelector('.contact-modal-card');
    const r = card?.getBoundingClientRect();
    const fields = [...document.querySelectorAll('#contactModalFields .fx-field')];
    const widths = fields.map((f) => Math.round(f.getBoundingClientRect().width));
    return {
      open: modal?.classList.contains('is-open'),
      hidden: modal?.hidden,
      formInside: Boolean(document.querySelector('#contactModalFields #contactForm')),
      cardW: r ? Math.round(r.width) : 0,
      cardH: r ? Math.round(r.height) : 0,
      vw: window.innerWidth,
      vh: window.innerHeight,
      fieldCount: fields.length,
      uniqueWidths: [...new Set(widths)],
      selects: document.querySelectorAll('#contactModalFields .fx-select').length,
      scrollLocked: document.documentElement.classList.contains('cv-modal-locked'),
    };
  });

  check(`${width} modal opens`, state.open && !state.hidden && state.formInside, JSON.stringify(state));
  check(`${width} card size spec`, state.cardW <= state.vw - 32 + 1 && state.cardW <= 400 && state.cardH <= state.vh * 0.8 + 1, `w=${state.cardW} h=${state.cardH} vw=${state.vw} vh=${state.vh}`);
  check(`${width} all 8 fields present`, state.fieldCount === 8, `got ${state.fieldCount}`);
  check(`${width} 2 selects`, state.selects === 2, `got ${state.selects}`);
  check(`${width} fields stacked`, state.uniqueWidths.length === 1, JSON.stringify(state.uniqueWidths));
  check(`${width} scroll locked`, state.scrollLocked);

  await page.screenshot({ path: path.join(SHOTS, `modal-${width}.png`) });

  // Service dropdown
  await page.locator('#contactModalFields .fx-field[data-name="service"] .fx-select-btn').click();
  await page.waitForTimeout(350);
  const svc = await page.evaluate(() => {
    const menu = document.querySelector('#contactModalFields .fx-field[data-name="service"] .fx-menu');
    return {
      visible: menu && !menu.hidden && menu.classList.contains('is-visible'),
      items: menu?.querySelectorAll('li[role="option"]').length || 0,
      expanded: document.querySelector('#contactModalFields [data-name="service"] .fx-select-btn')?.getAttribute('aria-expanded'),
    };
  });
  check(`${width} service menu opens`, svc.visible && svc.expanded === 'true', JSON.stringify(svc));
  check(`${width} service has None+6`, svc.items === 7, `got ${svc.items}`);
  await page.screenshot({ path: path.join(SHOTS, `dropdown-service-${width}.png`) });

  // Escape closes list, not modal
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const afterEsc = await page.evaluate(() => ({
    menuHidden: document.querySelector('#contactModalFields [data-name="service"] .fx-menu')?.hidden,
    modalOpen: document.getElementById('contactModal')?.classList.contains('is-open'),
  }));
  check(`${width} Escape closes list only`, afterEsc.menuHidden && afterEsc.modalOpen, JSON.stringify(afterEsc));

  // Project dropdown + selection
  await page.locator('#contactModalFields .fx-field[data-name="project"] .fx-select-btn').click();
  await page.waitForTimeout(350);
  const projItems = await page.evaluate(() =>
    [...document.querySelectorAll('#contactModalFields [data-name="project"] .fx-menu li')].map((li) => li.textContent.trim()));
  check(`${width} project options`, projItems.length === 5 && projItems.some((t) => t.includes('HAZARUS')), JSON.stringify(projItems));
  await page.screenshot({ path: path.join(SHOTS, `dropdown-project-${width}.png`) });
  await page.locator('#contactModalFields [data-name="project"] .fx-menu li[data-value="HAZARUS"]').click();
  await page.waitForTimeout(250);
  const projVal = await page.evaluate(() => ({
    hidden: document.querySelector('#contactModalFields [data-name="project"] input[type="hidden"]').value,
    text: document.querySelector('#contactModalFields [data-name="project"] .fx-select-text').textContent,
  }));
  check(`${width} project selected`, projVal.hidden === 'HAZARUS' && projVal.text === 'HAZARUS', JSON.stringify(projVal));

  // Service select via keyboard
  const svcBtn = page.locator('#contactModalFields [data-name="service"] .fx-select-btn');
  await svcBtn.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(250);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const svcVal = await page.evaluate(() => document.querySelector('#contactModalFields [data-name="service"] input[type="hidden"]').value);
  check(`${width} service keyboard select`, svcVal.length > 0, svcVal);

  // Empty submit -> validation errors + shake
  await page.locator('#contactModalFields .btn-submit').click();
  await page.waitForTimeout(300);
  const errs = await page.evaluate(() => ({
    count: document.querySelectorAll('#contactModalFields .fx-error:not(:empty)').length,
    invalid: document.querySelectorAll('#contactModalFields .fx-field.is-invalid').length,
    status: document.getElementById('formStatus')?.textContent || '',
  }));
  check(`${width} validation shows errors`, errs.count >= 4 && errs.invalid >= 4, JSON.stringify(errs));
  await page.screenshot({ path: path.join(SHOTS, `validation-${width}.png`) });

  // Mock API success
  await page.route('**/api/contact', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }));
  await fillValid(page, 'cf');
  await page.locator('#contactModalFields .btn-submit').click();
  await page.waitForTimeout(600);
  const sent = await page.evaluate(() => ({
    status: document.getElementById('formStatus')?.textContent || '',
    modalOpen: document.getElementById('contactModal')?.classList.contains('is-open'),
  }));
  check(`${width} submit success`, sent.status.includes('Message sent'), JSON.stringify(sent));

  await page.unroute('**/api/contact');
  await page.waitForTimeout(1600);
  check(`${width} modal auto-closes`, await page.evaluate(() => document.getElementById('contactModal').hidden));
}

async function desktopChecks(page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/index.html#contact', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);

  const d = await page.evaluate(() => {
    const form = document.getElementById('contactForm');
    const grid = document.querySelector('.contact-grid');
    const name = document.querySelector('.fx-field[data-name="name"]');
    const company = document.querySelector('.fx-field[data-name="company"]');
    const modal = document.getElementById('contactModal');
    return {
      inline: form?.parentElement === grid || grid?.contains(form),
      paired: name && company ? Math.abs(name.getBoundingClientRect().top - company.getBoundingClientRect().top) < 4 : false,
      modalHidden: modal?.hidden,
      fields: document.querySelectorAll('#contactForm .fx-field').length,
      selects: document.querySelectorAll('#contactForm .fx-select').length,
    };
  });
  check('desktop form inline', d.inline, JSON.stringify(d));
  check('desktop fields paired', d.paired);
  check('desktop modal stays hidden', d.modalHidden);
  check('desktop 8 fields + 2 selects', d.fields === 8 && d.selects === 2, JSON.stringify(d));

  // desktop dropdown + submit
  await page.locator('.contact-form [data-name="service"] .fx-select-btn').click();
  await page.waitForTimeout(300);
  check('desktop service menu', await page.evaluate(() => {
    const m = document.querySelector('.contact-form [data-name="service"] .fx-menu');
    return m && !m.hidden && m.classList.contains('is-visible');
  }));
  await page.locator('.contact-form [data-name="service"] .fx-menu li[data-value="Network Security & Infrastructure"]').click();
  await page.waitForTimeout(200);
  await page.route('**/api/contact', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }));
  await fillValid(page, 'cf');
  await page.locator('.contact-form .btn-submit').click();
  await page.waitForTimeout(700);
  const dSent = await page.evaluate(() => document.getElementById('formStatus')?.textContent || '');
  check('desktop submit success', dSent.includes('Message sent'), dSent);
  await page.unroute('**/api/contact');

  // CV modal fx fields
  await page.goto('/index.html#home', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.locator('[data-cv-request]').first().click();
  await page.waitForTimeout(400);
  const cv = await page.evaluate(() => ({
    open: document.getElementById('cvModal')?.classList.contains('is-open'),
    fields: document.querySelectorAll('#cvRequestForm .fx-field').length,
  }));
  check('cv modal opens with fx fields', cv.open && cv.fields === 5, JSON.stringify(cv));
  await page.locator('#cvRequestForm .btn-submit').click();
  await page.waitForTimeout(300);
  const cvErr = await page.evaluate(() => document.querySelectorAll('#cvRequestForm .fx-error:not(:empty)').length);
  check('cv validation errors', cvErr >= 3, `got ${cvErr}`);
  await page.screenshot({ path: path.join(SHOTS, 'cv-modal-fx-1440.png') });
}

(async () => {
  const chromePath = findChromePath();
  if (!chromePath) {
    throw new Error('Chrome not found');
  }
  await withServer(async (url) => {
    const browser = await chromium.launch({ executablePath: chromePath, headless: true });
    try {
      for (const w of [390, 320]) {
        const ctx = await browser.newContext({ baseURL: url, viewport: { width: w, height: 844 }, isMobile: true, hasTouch: true });
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(String(e)));
        page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
        await page.goto(url + '/index.html#contact', { waitUntil: 'networkidle' });
        await mobileChecks(page, w);
        check(`${w} no console errors`, errors.length === 0, errors.slice(0, 3).join(' | '));
        await ctx.close();
      }
      const dctx = await browser.newContext({ baseURL: url, viewport: { width: 1440, height: 900 } });
      const dpage = await dctx.newPage();
      const derrors = [];
      dpage.on('pageerror', (e) => derrors.push(String(e)));
      dpage.on('console', (m) => { if (m.type() === 'error') derrors.push(m.text()); });
      await dpage.goto(url + '/index.html#contact', { waitUntil: 'networkidle' });
      await desktopChecks(dpage);
      check('desktop no console errors', derrors.length === 0, derrors.slice(0, 3).join(' | '));
      await dctx.close();
    } finally {
      await browser.close();
    }
  });
  console.log(failures ? `\n${failures} FAILURES` : '\nAll UI checks passed.');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
