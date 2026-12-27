const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { chromium } = require('playwright-core');
const { findChromePath } = require('./chrome-path');
const { withServer } = require('./server-utils');

const root = path.join(__dirname, '..');
const failures = [];

const viewports = [
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'desktop-1024', width: 1024, height: 768 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'mobile-360', width: 360, height: 740 },
];

const iconSelectors = [
  '.site-header .brand-mark svg',
  '.section-label svg',
  '.float-icon svg',
  '.service-icon svg',
  '.about-feature-icon svg',
  '.counter-icon svg',
  '.why-icon svg',
  '.education-icon svg',
  '.contact-icon svg',
];

const accentBright = 'rgb(62, 230, 138)';

function fail(message) {
  failures.push(message);
  console.error(`FAIL ${message}`);
}

async function greenPixelRatio(buffer) {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let green = 0;
  const total = info.width * info.height;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    if (a > 40 && g > r + 15 && g > b + 15 && g > 60) {
      green += 1;
    }
  }
  return green / total;
}

async function checkViewport(browser, url, viewport) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();

  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
    await page.evaluate(() => document.fonts?.ready);
    await page.waitForTimeout(400);

    const hero = await page.evaluate(() => {
      const title = document.querySelector('.hero-title');
      const lines = [...document.querySelectorAll('.hero-title-line')].map((element) => {
        const rect = element.getBoundingClientRect();
        const lineHeight = parseFloat(getComputedStyle(element).lineHeight) || rect.height;
        return {
          text: element.textContent.trim(),
          height: rect.height,
          lineHeight,
          renderedLines: Math.round(rect.height / lineHeight),
          overflows: element.scrollWidth > element.clientWidth + 1,
        };
      });
      return {
        fontSize: getComputedStyle(title).fontSize,
        titleHeight: title.getBoundingClientRect().height,
        isMobile: window.innerWidth < 768,
        lineCount: lines.length,
        lines,
        documentScrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      };
    });

    if (hero.lineCount !== 3) {
      fail(`${viewport.name}: hero title has ${hero.lineCount} lines, expected 3`);
    }
    if (hero.isMobile) {
      if (hero.titleHeight < 10) {
        fail(`${viewport.name}: hero title is not rendered`);
      }
    } else {
      hero.lines.forEach((line, index) => {
        if (line.renderedLines !== 1) {
          fail(`${viewport.name}: hero line ${index + 1} "${line.text}" renders ${line.renderedLines} lines`);
        }
        if (line.overflows) {
          fail(`${viewport.name}: hero line ${index + 1} "${line.text}" overflows its column`);
        }
      });
    }
    if (hero.documentScrollWidth > hero.innerWidth + 1) {
      fail(`${viewport.name}: horizontal overflow (${hero.documentScrollWidth} > ${hero.innerWidth})`);
    }

    if (viewport.width >= 768) {
      for (const selector of iconSelectors) {
        const locator = page.locator(selector).first();
        try {
          await locator.scrollIntoViewIfNeeded({ timeout: 5000 });
          await page.waitForTimeout(250);
          const color = await locator.evaluate((element) => getComputedStyle(element).color);
          if (color !== accentBright) {
            fail(`${viewport.name}: ${selector} computed color ${color}, expected ${accentBright}`);
          }
          const buffer = await locator.screenshot();
          const ratio = await greenPixelRatio(buffer);
          if (ratio < 0.03) {
            fail(`${viewport.name}: ${selector} rendered green pixel ratio ${ratio.toFixed(4)} is too low`);
          }
        } catch (error) {
          fail(`${viewport.name}: ${selector} check failed: ${error.message.split('\n')[0]}`);
        }
      }
    }
  } finally {
    await context.close();
  }
}

function checkStaticFiles() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const js = fs.readFileSync(path.join(root, 'js', 'main.js'), 'utf8');

  const symbolTags = html.match(/<symbol\b[^>]*>/g) || [];
  const useTags = html.match(/<use\b[^>]*>/g) || [];
  const badSymbols = symbolTags.filter((tag) => !tag.includes('stroke="currentColor"'));
  const badUses = useTags.filter((tag) => !tag.includes('stroke="currentColor"'));
  if (badSymbols.length) {
    fail(`index.html: ${badSymbols.length} SVG symbols missing stroke="currentColor"`);
  }
  if (badUses.length) {
    fail(`index.html: ${badUses.length} SVG uses missing stroke="currentColor"`);
  }

  if (/serviceWorker|caches\.open/.test(`${html}\n${js}`)) {
    fail('stale-cache check: service worker or CacheStorage usage found');
  }

  const vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
  for (const source of ['/css/(.*)', '/js/(.*)']) {
    const entry = vercel.headers?.find((item) => item.source === source);
    const cache = entry?.headers?.find((header) => header.key === 'Cache-Control')?.value || '';
    if (!/max-age=0|no-cache|must-revalidate/i.test(cache)) {
      fail(`vercel.json: ${source} is missing a no-cache/must-revalidate Cache-Control header`);
    }
  }
}

async function main() {
  checkStaticFiles();

  const chromePath = findChromePath();
  if (!chromePath) {
    throw new Error('Chrome or Chromium was not found. Set CHROME_PATH to the browser executable.');
  }

  await withServer(async (url) => {
    const browser = await chromium.launch({ executablePath: chromePath, headless: true });
    try {
      for (const viewport of viewports) {
        await checkViewport(browser, url, viewport);
      }
    } finally {
      await browser.close();
    }
  });

  if (failures.length) {
    console.error(`\n${failures.length} layout/icon check(s) failed.`);
    process.exit(1);
  }

  console.log('Layout and icon checks passed for 1440, 1024, 768 and 360px.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
