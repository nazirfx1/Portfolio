const path = require('path');
const { chromium } = require('playwright-core');
const { findChromePath } = require('./chrome-path');
const { withServer } = require('./server-utils');

const failures = [];

function fail(message) {
  failures.push(message);
  console.error(`FAIL ${message}`);
}

const expected = {
  home: { screens: ['home'], tab: 'home' },
  about: { screens: ['about', 'about', 'about'], tab: 'about' },
  services: { screens: ['services'], tab: 'services' },
  skills: { screens: ['skills'], tab: 'about' },
  experience: { screens: ['experience', 'experience'], tab: 'about' },
  projects: { screens: ['projects'], tab: 'projects' },
  contact: { screens: ['contact', 'contact'], tab: 'contact' },
  menu: { screens: ['menu'], tab: '' },
};

const hashes = {
  home: '#home',
  about: '#about',
  services: '#services',
  skills: '#skills',
  experience: '#experience',
  projects: '#portfolio',
  contact: '#contact',
  menu: '#menu',
};

async function routeState(page) {
  return page.evaluate(() => {
    const activeSections = [...document.querySelectorAll('main > section.is-active')]
      .map((section) => section.dataset.screen || section.id);
    const activeTab = document.querySelector('.mobile-tabbar a.is-active')?.dataset.tab || '';
    const accordions = [...document.querySelectorAll('.service-card, .skill-card, .timeline-item')]
      .filter((card) => card.closest('main > section.is-active'))
      .map((card) => ({
        type: card.classList.contains('service-card') ? 'service' : card.classList.contains('skill-card') ? 'skill' : 'timeline',
        open: card.classList.contains('is-open'),
      }));
    const tabbar = document.querySelector('.mobile-tabbar');
    const tabTop = tabbar?.getBoundingClientRect().top ?? 0;
    const sectionBottom = Math.max(0, ...[...document.querySelectorAll('main > section.is-active')]
      .map((section) => section.getBoundingClientRect().bottom));
    return { activeSections, activeTab, accordions, tabTop, sectionBottom };
  });
}

async function checkRoute(page, name) {
  await page.evaluate((hash) => {
    window.location.hash = hash;
  }, hashes[name]);
  await page.waitForTimeout(name === 'projects' ? 1800 : 550);

  const state = await routeState(page);
  const want = expected[name];
  const screens = [...state.activeSections].sort();
  const wantScreens = [...want.screens].sort();
  if (JSON.stringify(screens) !== JSON.stringify(wantScreens)) {
    fail(`${name}: active screens ${screens.join(',')} expected ${wantScreens.join(',')}`);
  }
  if (state.activeTab !== want.tab) {
    fail(`${name}: active tab "${state.activeTab}" expected "${want.tab}"`);
  }

  if (['services', 'skills', 'experience'].includes(name)) {
    const visible = state.accordions;
    if (!visible.length) {
      fail(`${name}: no accordion cards found`);
    } else if (!visible[0].open) {
      fail(`${name}: first accordion is not open`);
    }
    const second = await page.locator(state.accordions.length > 1 ? '.is-active .service-card, .is-active .skill-card, .is-active .timeline-item' : 'body').nth(1);
    if (visible.length > 1) {
      await second.click({ timeout: 5000 });
      await page.waitForTimeout(120);
      const after = await routeState(page);
      const secondState = after.accordions[1];
      if (!secondState?.open) {
        fail(`${name}: second accordion did not open on tap`);
      }
    }
  }

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(120);
  const bottom = await routeState(page);
  if (bottom.sectionBottom > bottom.tabTop + 1) {
    fail(`${name}: bottom tab bar overlaps content (${bottom.sectionBottom} > ${bottom.tabTop})`);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
}

async function checkProjects(page) {
  await page.evaluate(() => {
    window.location.hash = '#portfolio';
  });
  await page.waitForTimeout(1800);

  const data = await page.evaluate(() => ({
    cards: document.querySelectorAll('.project-card').length,
    visibleCards: [...document.querySelectorAll('.project-card')].filter((card) => !card.classList.contains('is-filtered-out')).length,
    stars: [...document.querySelectorAll('.project-stars')].map((el) => el.textContent.trim()),
    dates: [...document.querySelectorAll('.project-meta time')].map((el) => el.textContent.trim()),
    repoLinks: [...document.querySelectorAll('.project-mobile-links a[data-link="repo"]')].map((el) => el.getAttribute('href')),
    homeLinks: [...document.querySelectorAll('.project-mobile-links a[data-link="home"]')].map((el) => ({ href: el.getAttribute('href'), hidden: el.hidden })),
    status: document.getElementById('portfolioStatus')?.textContent || '',
  }));

  if (data.cards !== 4 || data.visibleCards !== 4) {
    fail(`projects: expected 4 visible cards, got ${data.visibleCards}/${data.cards}`);
  }
  if (data.stars.some((star) => !star.includes('★'))) {
    fail('projects: star counts missing');
  }
  if (data.dates.some((date) => !date.toLowerCase().includes('updated'))) {
    fail('projects: updated dates missing');
  }
  if (data.repoLinks.length !== 4 || data.repoLinks.some((href) => !href.includes('github.com/nazirfx1/'))) {
    fail('projects: mobile repository links missing or incorrect');
  }
  if (data.homeLinks.filter((link) => !link.hidden).length !== 2) {
    fail('projects: expected 2 visible live-site links');
  }

  await page.locator('.filter-btn[data-filter="Go"]').click();
  await page.waitForTimeout(150);
  const goCount = await page.evaluate(() => [...document.querySelectorAll('.project-card')].filter((card) => !card.classList.contains('is-filtered-out')).length);
  if (goCount !== 1) {
    fail(`projects: Go filter shows ${goCount} cards, expected 1`);
  }
  await page.locator('.filter-btn[data-filter="all"]').click();
  await page.waitForTimeout(150);
}

async function checkContact(page) {
  await page.evaluate(() => {
    window.location.hash = '#contact';
  });
  await page.waitForTimeout(550);
  const data = await page.evaluate(() => ({
    call: document.querySelector('.contact-quick a[href^="tel:"]')?.getAttribute('href') || '',
    email: document.querySelector('.contact-quick a[href^="mailto:"]')?.getAttribute('href') || '',
    bars: document.querySelectorAll('.language-bars .language-bar').length,
    metersHidden: getComputedStyle(document.querySelector('.languages-grid')).display === 'none',
    fields: ['name', 'email', 'message'].every((id) => document.getElementById(id)),
  }));
  if (data.call !== 'tel:+252634052826') {
    fail(`contact: Call href ${data.call}`);
  }
  if (data.email !== 'mailto:nazirfxone@gmail.com') {
    fail(`contact: Email href ${data.email}`);
  }
  if (data.bars !== 4 || !data.metersHidden) {
    fail('contact: language bars/meters mobile state incorrect');
  }
  if (!data.fields) {
    fail('contact: form fields missing');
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
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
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

      for (const name of Object.keys(expected)) {
        await checkRoute(page, name);
      }
      await checkProjects(page);
      await checkContact(page);

      const home = await page.evaluate(() => ({
        picture: getComputedStyle(document.querySelector('.hero-mobile-picture')).display !== 'none',
        frameHidden: getComputedStyle(document.querySelector('.photo-frame')).display === 'none',
        actions: document.querySelectorAll('.hero-actions .btn').length,
        chips: document.querySelectorAll('.hero-points li').length,
      }));
      await page.evaluate(() => { window.location.hash = '#home'; });
      await page.waitForTimeout(400);
      const homeState = await page.evaluate(() => ({
        picture: getComputedStyle(document.querySelector('.hero-mobile-picture')).display !== 'none',
        frameHidden: getComputedStyle(document.querySelector('.photo-frame')).display === 'none',
        actions: document.querySelectorAll('.hero-actions .btn').length,
        chips: document.querySelectorAll('.hero-points li').length,
      }));
      if (!homeState.picture || !homeState.frameHidden || homeState.actions !== 2 || homeState.chips !== 3) {
        fail(`home: mobile hero state incorrect ${JSON.stringify(homeState)}`);
      }

      await page.evaluate(() => { window.location.hash = '#menu'; });
      await page.waitForTimeout(400);
      const menuCount = await page.locator('.mobile-menu-card').count();
      if (menuCount !== 7) {
        fail(`menu: expected 7 cards, got ${menuCount}`);
      }

      if (consoleErrors.length) {
        consoleErrors.forEach((error) => fail(`console: ${error}`));
      }
      await context.close();
    } finally {
      await browser.close();
    }
  });

  if (failures.length) {
    console.error(`\n${failures.length} mobile audit check(s) failed.`);
    process.exit(1);
  }
  console.log('Mobile UI audit passed.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
