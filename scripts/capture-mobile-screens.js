const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');
const { findChromePath } = require('./chrome-path');
const { withServer } = require('./server-utils');

const root = path.join(__dirname, '..');
const reportsDir = path.join(root, 'reports', 'mobile-ui');

const mobileViewports = [
  { name: '320', width: 320, height: 720 },
  { name: '390', width: 390, height: 844 },
  { name: '430', width: 430, height: 932 },
];

const routes = [
  { name: 'home', hash: '#home', wait: 500 },
  { name: 'about', hash: '#about', wait: 500 },
  { name: 'services', hash: '#services', wait: 500 },
  { name: 'skills', hash: '#skills', wait: 500 },
  { name: 'experience', hash: '#experience', wait: 500 },
  { name: 'projects', hash: '#portfolio', wait: 1800 },
  { name: 'contact', hash: '#contact', wait: 500 },
];

const failures = [];

function fail(message) {
  failures.push(message);
  console.error(`FAIL ${message}`);
}

async function checkMobilePage(page, viewportName, routeName) {
  const state = await page.evaluate(() => {
    const active = document.querySelector('main > section.is-active');
    const tabbar = document.querySelector('.mobile-dock');
    const topbar = document.querySelector('.mobile-header');
    const targets = [...document.querySelectorAll('.mobile-dock-item, .mobile-menu-btn, .m-btn, .mobile-header-brand, .mobile-footer-top, .contact-write, .contact-tile, .contact-copy-btn')]
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      })
      .map((element) => Math.round(element.getBoundingClientRect().height * 100) / 100);
    return {
      mobileUi: document.body.classList.contains('mobile-ui'),
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      activeScreen: active?.dataset.screen || active?.id || null,
      tabbarVisible: Boolean(tabbar && getComputedStyle(tabbar).display !== 'none'),
      topbarVisible: Boolean(topbar && getComputedStyle(topbar).display !== 'none'),
      minTarget: targets.length ? Math.min(...targets) : 0,
    };
  });

  if (!state.mobileUi) {
    fail(`${viewportName}/${routeName}: body.mobile-ui missing`);
  }
  if (state.scrollWidth > state.innerWidth + 1) {
    fail(`${viewportName}/${routeName}: horizontal overflow ${state.scrollWidth} > ${state.innerWidth}`);
  }
  if (!state.tabbarVisible || !state.topbarVisible) {
    fail(`${viewportName}/${routeName}: mobile chrome is not visible`);
  }
  if (state.minTarget && state.minTarget < 44) {
    fail(`${viewportName}/${routeName}: tap target height ${state.minTarget}px is below 44px`);
  }
}

async function captureMobile(browser, url) {
  for (const viewport of mobileViewports) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    const consoleErrors = [];
    page.on('console', (message) => {
      if (message.type() === 'error') {
        consoleErrors.push(message.text());
      }
    });
    page.on('pageerror', (error) => consoleErrors.push(error.message));

    await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
    await page.evaluate(() => document.fonts?.ready);
    await page.waitForTimeout(1200);

    for (const route of routes) {
      await page.evaluate((hash) => {
        window.location.hash = hash;
      }, route.hash);
      await page.waitForTimeout(route.wait);
      await checkMobilePage(page, viewport.name, route.name);
      await page.screenshot({
        path: path.join(reportsDir, `mobile-${viewport.name}-${route.name}.png`),
        timeout: 60000,
      });
    }

    await page.locator('#mobileMenuBtn').click();
    await page.waitForTimeout(600);
    await page.screenshot({
      path: path.join(reportsDir, `mobile-${viewport.name}-menu.png`),
      timeout: 60000,
    });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);

    await page.locator('#mobileDockMore').click();
    await page.waitForTimeout(500);
    await page.screenshot({
      path: path.join(reportsDir, `mobile-${viewport.name}-dock-sheet.png`),
      timeout: 60000,
    });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);

    await page.evaluate(() => {
      window.location.hash = '#contact';
    });
    await page.waitForTimeout(600);
    await page.locator('.contact-write').click();
    await page.waitForTimeout(600);
    await page.screenshot({
      path: path.join(reportsDir, `mobile-${viewport.name}-contact-sheet.png`),
      timeout: 60000,
    });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);

    if (consoleErrors.length) {
      console.log(`${viewport.name} console errors:`, consoleErrors);
      consoleErrors.forEach((error) => fail(`${viewport.name}: console error ${error}`));
    }
    await context.close();
  }
}

async function captureDesktop(browser, url) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
  await page.evaluate(() => document.fonts?.ready);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(reportsDir, 'desktop-1440-home.png'), timeout: 60000 });
  await page.evaluate(() => document.querySelector('#about')?.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(reportsDir, 'desktop-1440-about.png'), timeout: 60000 });
  const mobileUi = await page.evaluate(() => document.body.classList.contains('mobile-ui'));
  if (mobileUi) {
    fail('desktop-1440: body.mobile-ui should not be present');
  }
  await context.close();
}

async function main() {
  fs.mkdirSync(reportsDir, { recursive: true });
  const chromePath = findChromePath();
  if (!chromePath) {
    throw new Error('Chrome or Chromium was not found. Set CHROME_PATH to the browser executable.');
  }

  await withServer(async (url) => {
    const browser = await chromium.launch({ executablePath: chromePath, headless: true });
    try {
      await captureMobile(browser, url);
      await captureDesktop(browser, url);
    } finally {
      await browser.close();
    }
  });

  if (failures.length) {
    console.error(`\n${failures.length} mobile UI check(s) failed.`);
    process.exit(1);
  }
  console.log(`Mobile UI screenshots and checks written to ${reportsDir}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
