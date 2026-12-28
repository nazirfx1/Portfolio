const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');
const { findChromePath } = require('./chrome-path');
const lib = require('../api/_lib');

const outDir = path.join(__dirname, '..', 'reports', 'email-templates');

const cvData = {
  name: 'Amina Farah',
  company: 'Hodan Technologies',
  title: 'Operations Manager',
  email: 'amina.farah@example.com',
  phone: '+252 63 555 1234',
};

const contactData = {
  ...cvData,
  service: 'Full-Stack & Backend Development',
  project: 'HazarusGPT',
  message: 'Hi Abdinasir,\n\nWe are looking for a developer to rebuild our booking platform. The current system is slow and the mobile experience needs work.\n\nCould we schedule a call next week to discuss scope and timeline?\n\nBest regards,\nAmina',
};

const ts = '2026-01-15T09:32:00.000Z';
const meta = { ip: '102.69.14.87', country: 'SO' };

const emails = {
  'cv-visitor': lib.visitorEmail(cvData, { filename: 'Abdinasir-Ismail-CV.pdf', size: 1802797 }),
  'cv-admin': lib.adminEmail(cvData, true, ts, meta),
  'contact-visitor': lib.contactVisitorEmail(contactData),
  'contact-admin': lib.contactAdminEmail(contactData, ts, meta),
};

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const chromePath = findChromePath();
  if (!chromePath) throw new Error('Chrome not found');

  const browser = await chromium.launch({ executablePath: chromePath, headless: true });
  try {
    for (const [name, email] of Object.entries(emails)) {
      const htmlPath = path.join(outDir, `${name}.html`);
      fs.writeFileSync(htmlPath, email.html);
      fs.writeFileSync(path.join(outDir, `${name}.txt`), email.text);

      for (const vp of [{ w: 700, tag: 'desktop' }, { w: 375, tag: 'mobile' }]) {
        const page = await browser.newPage({ viewport: { width: vp.w, height: 900 } });
        await page.goto('file:///' + htmlPath.replace(/\\/g, '/'));
        await page.waitForTimeout(400);
        await page.screenshot({
          path: path.join(outDir, `${name}-${vp.tag}.png`),
          fullPage: true,
        });
        await page.close();
      }
      console.log(`${name}: subject="${email.subject}"`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
