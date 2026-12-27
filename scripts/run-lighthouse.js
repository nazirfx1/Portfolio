const fs = require('fs');
const path = require('path');
const lighthouseModule = require('lighthouse');
const lighthouse = lighthouseModule.default || lighthouseModule;
const chromeLauncher = require('chrome-launcher');
const { findChromePath } = require('./chrome-path');
const { withServer } = require('./server-utils');

const root = path.join(__dirname, '..');
const reportsDir = path.join(root, 'reports');

function score(category) {
  return category?.score === null || category?.score === undefined
    ? 'n/a'
    : Math.round(category.score * 100);
}

async function main() {
  fs.mkdirSync(reportsDir, { recursive: true });
  const chromePath = findChromePath();
  if (!chromePath) {
    throw new Error('Chrome or Chromium was not found. Set CHROME_PATH to the browser executable.');
  }

  await withServer(async (url) => {
    const chrome = await chromeLauncher.launch({
      chromePath,
      chromeFlags: [
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        '--disable-dev-shm-usage',
      ],
    });

    try {
      const result = await lighthouse(url, {
        port: chrome.port,
        output: 'json',
        logLevel: 'error',
      });

      fs.writeFileSync(path.join(reportsDir, 'lighthouse.json'), JSON.stringify(result.lhr, null, 2));
      if (result.report) {
        fs.writeFileSync(path.join(reportsDir, 'lighthouse.html'), result.report);
      }

      const categories = result.lhr.categories || {};
      console.log('Lighthouse scores:');
      for (const [name, category] of Object.entries(categories)) {
        console.log(`- ${name}: ${score(category)}`);
      }
      console.log(`Report written to ${path.join(reportsDir, 'lighthouse.json')}`);
    } finally {
      await chrome.kill();
    }
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
