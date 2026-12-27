const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');
const { findChromePath } = require('./chrome-path');
const { withServer } = require('./server-utils');

const root = path.join(__dirname, '..');
const reportsDir = path.join(root, 'reports');
const homeDir = path.join(reportsDir, 'mobile-fix');
const videoDir = path.join(reportsDir, 'video-mobile');

const homeViewports = [
  { name: '320', width: 320, height: 720 },
  { name: '369', width: 369, height: 740 },
  { name: '430', width: 430, height: 932 },
];

const failures = [];

function fail(message) {
  failures.push(message);
  console.error(`FAIL ${message}`);
}

async function captureHome(browser, url) {
  fs.mkdirSync(homeDir, { recursive: true });
  for (const viewport of homeViewports) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    await page.goto(`${url}#home`, { waitUntil: 'networkidle', timeout: 60000 });
    await page.evaluate(() => document.fonts?.ready);
    await page.waitForTimeout(1300);

    const state = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      picture: getComputedStyle(document.querySelector('.hero-mobile-picture')).display !== 'none',
      titleLines: [...document.querySelectorAll('.hero-title-line')].map((el) => el.getBoundingClientRect().height),
    }));
    if (state.scrollWidth > state.innerWidth + 1) {
      fail(`home-${viewport.name}: horizontal overflow ${state.scrollWidth} > ${state.innerWidth}`);
    }
    if (!state.picture) {
      fail(`home-${viewport.name}: mobile portrait is not visible`);
    }
    await page.screenshot({ path: path.join(homeDir, `home-${viewport.name}.png`), timeout: 60000 });
    await context.close();
  }
}

const contactViewports = [
  { name: '320', width: 320, height: 720 },
  { name: '390', width: 390, height: 844 },
];

async function captureContact(browser, url) {
  fs.mkdirSync(homeDir, { recursive: true });
  for (const viewport of contactViewports) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    await page.goto(`${url}#contact`, { waitUntil: 'networkidle', timeout: 60000 });
    await page.evaluate(() => document.fonts?.ready);
    await page.waitForTimeout(1200);

    const state = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    if (state.scrollWidth > state.innerWidth + 1) {
      fail(`contact-${viewport.name}: horizontal overflow ${state.scrollWidth} > ${state.innerWidth}`);
    }
    await page.screenshot({ path: path.join(homeDir, `contact-${viewport.name}.png`), timeout: 60000 });

    await page.locator('.contact-write').click();
    await page.waitForTimeout(550);
    await page.locator('#contactSheetBody #name').fill('Amina');
    await page.locator('#contactSheetBody #message').fill('Hello from the mobile contact sheet.');
    await page.waitForTimeout(400);
    const sheetState = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      open: document.getElementById('contactSheet')?.classList.contains('is-open'),
    }));
    if (!sheetState.open) {
      fail(`contact-${viewport.name}: sheet did not open`);
    }
    if (sheetState.scrollWidth > sheetState.innerWidth + 1) {
      fail(`contact-${viewport.name}: sheet horizontal overflow ${sheetState.scrollWidth} > ${sheetState.innerWidth}`);
    }
    await page.screenshot({ path: path.join(homeDir, `contact-sheet-${viewport.name}.png`), timeout: 60000 });
    await context.close();
  }
}

async function record(browser, url) {
  fs.mkdirSync(videoDir, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    recordVideo: { dir: videoDir, size: { width: 390, height: 844 } },
  });
  const page = await context.newPage();
  const video = page.video();

  await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
  await page.evaluate(() => document.fonts?.ready);
  await page.waitForTimeout(1400);

  await page.evaluate(() => { window.location.hash = '#about'; });
  await page.waitForTimeout(750);

  await page.evaluate(() => { window.location.hash = '#contact'; });
  await page.waitForTimeout(950);

  await page.locator('.contact-write').click();
  await page.waitForTimeout(700);
  await page.locator('#contactSheetBody #name').fill('Amina');
  await page.locator('#contactSheetBody #email').fill('amina@example.com');
  await page.locator('#contactSheetBody #message').fill('Hello from the recording.');
  await page.waitForTimeout(900);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);

  await page.evaluate(() => { window.location.hash = '#services'; });
  await page.waitForTimeout(550);
  await page.locator('.services-layout .service-card').nth(1).click();
  await page.waitForTimeout(650);

  await page.evaluate(() => { window.location.hash = '#skills'; });
  await page.waitForTimeout(550);
  await page.locator('.skills-grid .skill-card').nth(1).click();
  await page.waitForTimeout(550);

  await page.evaluate(() => { window.location.hash = '#portfolio'; });
  await page.waitForTimeout(1800);
  await page.locator('.filter-btn[data-filter="Go"]').click();
  await page.waitForTimeout(450);
  await page.locator('.filter-btn[data-filter="all"]').click();
  await page.waitForTimeout(500);

  await page.locator('#mobileMenuBtn').click();
  await page.waitForTimeout(900);

  await context.close();

  if (video) {
    const recordedPath = await video.path();
    const finalPath = path.join(reportsDir, 'mobile-animations.webm');
    fs.renameSync(recordedPath, finalPath);
    console.log(`Recording written to ${finalPath}`);
  }
}

async function main() {
  const chromePath = findChromePath();
  if (!chromePath) {
    throw new Error('Chrome or Chromium was not found. Set CHROME_PATH to the browser executable.');
  }

  await withServer(async (url) => {
    const browser = await chromium.launch({ executablePath: chromePath, headless: true });
    try {
      await captureHome(browser, url);
      await captureContact(browser, url);
      await record(browser, url);
    } finally {
      await browser.close();
    }
  });

  if (failures.length) {
    console.error(`\n${failures.length} mobile motion check(s) failed.`);
    process.exit(1);
  }
  console.log(`Mobile home screenshots written to ${homeDir}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
