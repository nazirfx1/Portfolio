const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');
const { findChromePath } = require('./chrome-path');
const { withServer } = require('./server-utils');

const root = path.join(__dirname, '..');
const reportsDir = path.join(root, 'reports');

const viewports = [
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'mobile-360', width: 360, height: 740 },
  { name: 'desktop-1024', width: 1024, height: 768 },
];

async function revealAll(page) {
  for (const selector of ['#about', '#services', '#why', '#experience', '#skills', '#portfolio', '#education', '#languages', '#contact']) {
    await page.evaluate((target) => {
      document.querySelector(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, selector);
    await page.waitForTimeout(750);
  }
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = 'auto';
    window.scrollTo(0, 0);
    document.documentElement.style.scrollBehavior = '';
  });
  await page.waitForTimeout(700);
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
      for (const viewport of viewports) {
        const context = await browser.newContext({
          viewport: { width: viewport.width, height: viewport.height },
          deviceScaleFactor: viewport.width < 500 ? 2 : 1,
        });
        const page = await context.newPage();
        const consoleErrors = [];
        page.on('console', (message) => {
          if (message.type() === 'error') {
            consoleErrors.push(message.text());
          }
        });
        page.on('pageerror', (error) => consoleErrors.push(error.message));

        await page.goto(url, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts?.ready);
        await page.waitForTimeout(1100);
        await page.screenshot({ path: path.join(reportsDir, `${viewport.name}-hero.png`), timeout: 60000 });

        await revealAll(page);
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(reportsDir, `${viewport.name}-full.png`), fullPage: true, timeout: 60000 });

        if (consoleErrors.length) {
          console.log(`${viewport.name} console errors:`, consoleErrors);
        }
        await context.close();
      }
    } finally {
      await browser.close();
    }
  });

  console.log(`Screenshots written to ${reportsDir}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
