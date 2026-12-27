const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');
const { findChromePath } = require('./chrome-path');
const { withServer } = require('./server-utils');

const root = path.join(__dirname, '..');
const reportsDir = path.join(root, 'reports');
const videoDir = path.join(reportsDir, 'video');

async function scrollToSection(page, selector, pause = 950) {
  await page.evaluate((target) => {
    const element = document.querySelector(target);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, selector);
  await page.waitForTimeout(pause);
}

async function main() {
  fs.mkdirSync(videoDir, { recursive: true });
  const chromePath = findChromePath();
  if (!chromePath) {
    throw new Error('Chrome or Chromium was not found. Set CHROME_PATH to the browser executable.');
  }

  await withServer(async (url) => {
    const browser = await chromium.launch({ executablePath: chromePath, headless: true });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      recordVideo: { dir: videoDir, size: { width: 1280, height: 720 } },
    });
    const page = await context.newPage();
    const video = page.video();

    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);

    for (const selector of [
      '#about',
      '#services',
      '#why',
      '#experience',
      '#skills',
      '#portfolio',
      '#education',
      '#languages',
      '#contact',
    ]) {
      await scrollToSection(page, selector);
    }

    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
    await page.waitForTimeout(900);

    await context.close();
    await browser.close();

    if (video) {
      const recordedPath = await video.path();
      const finalPath = path.join(reportsDir, 'animation.webm');
      fs.renameSync(recordedPath, finalPath);
      console.log(`Recording written to ${finalPath}`);
    }
  });

  console.log(`Screenshots and reports are written to ${reportsDir}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
