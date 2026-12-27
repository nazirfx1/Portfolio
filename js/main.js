(() => {
  'use strict';

  const FORMSPREE_ENDPOINT = ''; // TODO: replace with your Formspree endpoint, for example https://formspree.io/f/your-form-id

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const documentElement = document.documentElement;
  documentElement.classList.add('js-anim');

  const header = document.getElementById('siteHeader');
  const backToTop = document.querySelector('.back-to-top');
  const navToggle = document.querySelector('.nav-toggle');
  const mainNav = document.getElementById('mainNav');
  const heroGrid = document.querySelector('.hero-grid');
  const heroVisual = document.querySelector('.hero-visual');
  const heroSection = document.getElementById('home');
  const timeline = document.getElementById('timeline');
  const timelineLine = document.querySelector('.timeline-line');
  const contactForm = document.getElementById('contactForm');
  const formStatus = document.getElementById('formStatus');
  const year = document.getElementById('year');
  const aboutReadMore = document.getElementById('aboutReadMore');
  const aboutBio = document.getElementById('aboutBio');
  const portfolioStatus = document.getElementById('portfolioStatus');
  const projectsGrid = document.getElementById('projectsGrid');
  const filterButtons = document.querySelectorAll('.filter-btn');
  const mobileHeader = document.querySelector('.mobile-header');
  const mobileScreenTitle = document.getElementById('mobileScreenTitle');
  const mobileScrollProgress = document.getElementById('mobileScrollProgress');
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const mobileDock = document.querySelector('.mobile-dock');
  const mobileDockIndicator = document.querySelector('.mobile-dock-indicator');
  const mobileDockMore = document.getElementById('mobileDockMore');
  const mobileDockSheet = document.getElementById('mobileDockSheet');
  const mobileDrawer = document.getElementById('mobileDrawer');
  const mobileDrawerPanel = document.querySelector('.mobile-drawer-panel');
  const contactSheetPanel = document.querySelector('.contact-sheet-panel');
  const contactGrid = document.querySelector('.contact-grid');
  const contactSheet = document.getElementById('contactSheet');
  const contactSheetBody = document.getElementById('contactSheetBody');
  const contactWriteButton = document.querySelector('.contact-write');
  const messageCount = document.getElementById('messageCount');
  const mobileQuery = window.matchMedia('(max-width: 767px)');
  let mobileChromeLastY = 0;
  let portfolioLoadStarted = false;

  document.querySelectorAll('.hero-anim').forEach((element, index) => {
    element.style.setProperty('--hero-delay', `${Math.min(index, 8) * 85}ms`);
  });

  document.querySelectorAll('[data-stagger]').forEach((group) => {
    group.querySelectorAll('.reveal').forEach((element, index) => {
      element.style.setProperty('--reveal-delay', `${Math.min(index, 8) * 70}ms`);
    });
  });

  if (year) {
    year.textContent = String(new Date().getFullYear());
  }
  document.querySelectorAll('[data-year]').forEach((el) => {
    el.textContent = String(new Date().getFullYear());
  });

  window.addEventListener('load', () => {
    const preloader = document.getElementById('preloader');
    if (preloader) {
      preloader.remove();
    }
  });

  window.setTimeout(() => {
    const preloader = document.getElementById('preloader');
    if (preloader) {
      preloader.remove();
    }
  }, 1100);

  function onScroll() {
    const scrolled = window.scrollY > 12;
    header?.classList.toggle('scrolled', scrolled);
    backToTop?.classList.toggle('is-visible', window.scrollY > 620);
    updateTimelineProgress();
    onMobileChromeScroll();
  }

  function updateTimelineProgress() {
    if (!timeline || !timelineLine || reduceMotion) {
      return;
    }

    const rect = timeline.getBoundingClientRect();
    const viewport = window.innerHeight;
    const progress = Math.min(1, Math.max(0, (viewport - rect.top) / (rect.height + viewport)));
    timelineLine.style.transform = `scaleY(${progress})`;
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  function setNavOpen(isOpen) {
    header?.classList.toggle('nav-open', isOpen);
    navToggle?.setAttribute('aria-expanded', String(isOpen));
    navToggle?.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
  }

  navToggle?.addEventListener('click', () => {
    setNavOpen(!header?.classList.contains('nav-open'));
  });

  mainNav?.addEventListener('click', (event) => {
    if (event.target.closest('a')) {
      setNavOpen(false);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      setNavOpen(false);
      closeMobileOverlays();
      closeContactSheet();
    }
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 920) {
      setNavOpen(false);
    }
  });

  if ('IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    document.querySelectorAll('.reveal').forEach((element) => revealObserver.observe(element));

    const counterObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) {
          return;
        }

        const counter = entry.target;
        counterObserver.unobserve(counter);
        animateCounter(counter);
      });
    }, { threshold: 0.5 });

    document.querySelectorAll('.counter-number').forEach((counter) => counterObserver.observe(counter));

    const meterObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) {
          return;
        }

        const circle = entry.target;
        meterObserver.unobserve(circle);
        animateMeter(circle);
        animateMeterPercent(circle);
      });
    }, { threshold: 0.55 });

    document.querySelectorAll('.meter-value').forEach((circle) => {
      const target = Number(circle.dataset.progress || 0);
      circle.style.strokeDashoffset = '302';
      if (reduceMotion) {
        circle.style.strokeDashoffset = String(302 * (1 - target));
      } else {
        meterObserver.observe(circle);
      }
    });

    const navObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) {
          return;
        }

        const id = entry.target.id;
        document.querySelectorAll('[data-nav]').forEach((link) => {
          link.classList.toggle('active', link.dataset.nav === id);
        });
      });
    }, { rootMargin: '-38% 0px -55% 0px', threshold: 0 });

    document.querySelectorAll('main section[id]').forEach((section) => {
      if (document.querySelector(`[data-nav="${section.id}"]`)) {
        navObserver.observe(section);
      }
    });

    if (heroGrid && heroSection) {
      const heroObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          heroGrid?.classList.toggle('is-paused', !entry.isIntersecting);
          heroVisual?.classList.toggle('is-paused', !entry.isIntersecting);
        });
      }, { threshold: 0 });
      heroObserver.observe(heroSection);
    }
  } else {
    document.querySelectorAll('.reveal').forEach((element) => element.classList.add('is-visible'));
    document.querySelectorAll('.counter-number').forEach((counter) => {
      counter.textContent = counter.dataset.count || counter.textContent;
    });
    document.querySelectorAll('.meter-value').forEach((circle) => {
      const target = Number(circle.dataset.progress || 0);
      circle.style.strokeDashoffset = String(302 * (1 - target));
    });
    if (timelineLine) {
      timelineLine.style.transform = 'none';
    }
  }

  function animateCounter(counter) {
    const target = Number(counter.dataset.count || 0);
    if (reduceMotion) {
      counter.textContent = String(target);
      return;
    }

    const duration = 1100;
    const start = performance.now();

    function tick(now) {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      counter.textContent = String(Math.round(target * eased));
      if (progress < 1) {
        requestAnimationFrame(tick);
      }
    }

    requestAnimationFrame(tick);
  }

  function animateMeter(circle) {
    const target = Number(circle.dataset.progress || 0);
    const startOffset = 302;
    const endOffset = 302 * (1 - target);

    if (reduceMotion) {
      circle.style.strokeDashoffset = String(endOffset);
      return;
    }

    const duration = 1000;
    const start = performance.now();

    function tick(now) {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      circle.style.strokeDashoffset = String(startOffset + ((endOffset - startOffset) * eased));
      if (progress < 1) {
        requestAnimationFrame(tick);
      }
    }

    requestAnimationFrame(tick);
  }

  function animateMeterPercent(circle) {
    const label = circle.closest('svg')?.querySelector('.meter-percent');
    if (!label) {
      return;
    }

    const target = Math.round(Number(circle.dataset.progress || 0) * 100);
    if (reduceMotion) {
      label.textContent = `${target}%`;
      return;
    }

    const duration = 1000;
    const start = performance.now();

    function tick(now) {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      label.textContent = `${Math.round(target * eased)}%`;
      if (progress < 1) {
        requestAnimationFrame(tick);
      }
    }

    requestAnimationFrame(tick);
  }

  function initAboutReadMore() {
    if (!aboutReadMore || !aboutBio) {
      return;
    }

    aboutBio.classList.add('is-collapsed');
    aboutReadMore.setAttribute('aria-expanded', 'false');

    aboutReadMore.addEventListener('click', () => {
      const collapsed = aboutBio.classList.toggle('is-collapsed');
      aboutBio.classList.toggle('is-open', !collapsed);
      aboutReadMore.setAttribute('aria-expanded', String(!collapsed));
      const label = aboutReadMore.querySelector('span');
      if (label) {
        label.textContent = collapsed ? 'Read more' : 'Read less';
      }
    });
  }

  function animateMobileProjectFilter(cards, beforeRects, beforeVisible) {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        cards.forEach((card) => {
          const visible = !card.classList.contains('is-filtered-out');
          const wasVisible = beforeVisible.get(card);
          if (visible && wasVisible) {
            const before = beforeRects.get(card);
            const after = card.getBoundingClientRect().top;
            const delta = before - after;
            if (Math.abs(delta) > 1) {
              card.style.transition = 'none';
              card.style.transform = `translateY(${delta}px)`;
              void card.offsetHeight;
              card.style.transition = 'transform 0.25s ease, opacity 0.25s ease';
              requestAnimationFrame(() => {
                card.style.transform = '';
              });
            }
          } else if (visible && !wasVisible) {
            card.classList.add('filter-enter');
            requestAnimationFrame(() => {
              card.classList.remove('filter-enter');
            });
          }
        });
      });
    });
  }

  function initPortfolioFilters() {
    filterButtons.forEach((button) => {
      button.addEventListener('click', () => {
        const filter = button.dataset.filter || 'all';
        filterButtons.forEach((item) => {
          const active = item === button;
          item.classList.toggle('is-active', active);
          item.setAttribute('aria-pressed', String(active));
        });

        const cards = [...document.querySelectorAll('.project-card')];
        const beforeRects = new Map(cards.map((card) => [card, card.getBoundingClientRect().top]));
        const beforeVisible = new Map(cards.map((card) => [card, !card.classList.contains('is-filtered-out')]));

        cards.forEach((card) => {
          const match = filter === 'all' || card.dataset.language === filter;
          card.classList.toggle('is-filtered-out', !match);
        });

        if (mobileQuery.matches && !reduceMotion) {
          animateMobileProjectFilter(cards, beforeRects, beforeVisible);
        }
      });
    });
  }

  function setPortfolioStatus(message) {
    if (portfolioStatus) {
      portfolioStatus.textContent = message;
    }
  }

  function readProjectCache(repo) {
    try {
      const raw = window.localStorage.getItem(`portfolio:github:${repo}`);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.data || !parsed.fetchedAt) {
        return null;
      }
      return parsed;
    } catch (error) {
      return null;
    }
  }

  function writeProjectCache(repo, payload) {
    try {
      window.localStorage.setItem(`portfolio:github:${repo}`, JSON.stringify(payload));
    } catch (error) {
      // Cache is optional; ignore storage failures.
    }
  }

  function normalizeRepoData(repo, apiRepo, fallback = null) {
    if (!apiRepo) {
      return fallback;
    }

    let description = fallback?.preferSavedDescription
      ? fallback.description
      : apiRepo.description || fallback?.description || '';
    if (!description || description.includes('�')) {
      description = fallback?.description || description;
    }

    const topics = Array.isArray(apiRepo.topics) && apiRepo.topics.length
      ? apiRepo.topics
      : fallback?.topics || [];

    let homepage = apiRepo.homepage || fallback?.homepage || null;
    if (homepage && !/^https?:\/\//i.test(homepage)) {
      homepage = `https://${homepage}`;
    }

    return {
      repo,
      title: fallback?.title || apiRepo.name || repo,
      description,
      language: apiRepo.language || fallback?.language || 'Other',
      topics,
      stars: typeof apiRepo.stargazers_count === 'number' ? apiRepo.stargazers_count : fallback?.stars ?? 0,
      updated_at: apiRepo.updated_at || fallback?.updated_at || null,
      html_url: apiRepo.html_url || fallback?.html_url || `https://github.com/nazirfx1/${repo}`,
      homepage,
      note: fallback?.note || null,
      license: apiRepo.license?.spdx_id || fallback?.license || null,
      fork: Boolean(apiRepo.fork ?? fallback?.fork),
    };
  }

  function formatUpdated(value) {
    if (!value) {
      return 'Updated recently';
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return 'Updated recently';
    }
    return `Updated ${date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`;
  }

  function applyProjectData(card, data) {
    if (!card || !data) {
      return;
    }

    const overlayDesc = card.querySelector('.project-overlay p');
    const infoDesc = card.querySelector('.project-desc');
    if (data.description) {
      if (overlayDesc) overlayDesc.textContent = data.description;
      if (infoDesc) infoDesc.textContent = data.description;
    }

    const tags = card.querySelector('.project-tags');
    if (tags) {
      const language = data.language || 'Other';
      const tagValues = [language, ...data.topics.filter((topic) => topic.toLowerCase() !== language.toLowerCase())].slice(0, 4);
      tags.innerHTML = '';
      tagValues.forEach((topic) => {
        const item = document.createElement('li');
        item.textContent = topic;
        tags.appendChild(item);
      });
    }

    const stars = card.querySelector('.project-stars');
    if (stars) {
      stars.textContent = `★ ${data.stars ?? 0}`;
      stars.setAttribute('aria-label', `${data.stars ?? 0} stars`);
    }

    const time = card.querySelector('.project-meta time');
    if (time) {
      time.dateTime = String(data.updated_at || '').slice(0, 10) || time.dateTime;
      time.textContent = formatUpdated(data.updated_at);
    }

    card.querySelectorAll('a[href*="github.com/nazirfx1/"]').forEach((link) => {
      link.href = data.html_url;
    });

    const liveLinks = [...card.querySelectorAll('.project-overlay-actions a')]
      .filter((link) => !link.href.includes('github.com'));
    liveLinks.forEach((link) => link.remove());

    if (data.homepage) {
      const actions = card.querySelector('.project-overlay-actions');
      if (actions && !actions.querySelector('a[href*="softlinksolution.org"], a[href*="nazirfx1.com"]')) {
        const link = document.createElement('a');
        link.href = data.homepage;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Live site';
        actions.appendChild(link);
      }
    }

    const mobileRepoLink = card.querySelector('.project-mobile-links a[data-link="repo"]');
    if (mobileRepoLink) {
      mobileRepoLink.href = data.html_url;
    }

    const mobileHomeLink = card.querySelector('.project-mobile-links a[data-link="home"]');
    if (mobileHomeLink) {
      if (data.homepage) {
        mobileHomeLink.href = data.homepage;
        mobileHomeLink.hidden = false;
      } else {
        mobileHomeLink.hidden = true;
      }
    }
  }

  async function fetchRepoDetails(repo) {
    const cacheKey = `portfolio:github:${repo}`;
    const cached = readProjectCache(repo);
    if (cached && Date.now() - cached.fetchedAt < 6 * 60 * 60 * 1000) {
      return { data: cached.data, fromCache: true };
    }

    try {
      const response = await fetch(`https://api.github.com/repos/nazirfx1/${encodeURIComponent(repo)}`, {
        headers: { Accept: 'application/vnd.github+json' },
      });

      if (response.status === 403 || response.status === 429) {
        return { data: cached?.data || null, fromCache: Boolean(cached), rateLimited: true };
      }

      if (!response.ok) {
        return { data: cached?.data || null, fromCache: Boolean(cached), status: response.status };
      }

      const data = await response.json();
      writeProjectCache(repo, { fetchedAt: Date.now(), data });
      return { data, fromCache: false };
    } catch (error) {
      return { data: cached?.data || null, fromCache: Boolean(cached), error: true };
    }
  }

  async function loadPortfolioProjects() {
    if (!projectsGrid) {
      return;
    }

    const cards = [...projectsGrid.querySelectorAll('.project-card')];
    if (!cards.length) {
      return;
    }

    setPortfolioStatus('Checking GitHub for latest project details…');

    let fallbackProjects = [];
    try {
      const response = await fetch('assets/data/projects.json');
      if (response.ok) {
        const payload = await response.json();
        fallbackProjects = payload.repos || [];
      }
    } catch (error) {
      fallbackProjects = [];
    }

    const fallbackByRepo = new Map(fallbackProjects.map((project) => [project.repo, project]));
    const repos = ['HazarusGPT', 'HAZARUS', 'AXI', 'Hargeisa-HR-Solution'];

    let rateLimited = false;
    try {
      const rateResponse = await fetch('https://api.github.com/rate_limit', {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (rateResponse.ok) {
        const rate = await rateResponse.json();
        const remaining = rate?.resources?.core?.remaining;
        rateLimited = typeof remaining === 'number' && remaining < repos.length;
      }
    } catch (error) {
      rateLimited = false;
    }

    if (rateLimited) {
      repos.forEach((repo) => {
        const card = cards.find((item) => item.dataset.repo === repo);
        const cached = readProjectCache(repo);
        const data = normalizeRepoData(repo, cached?.data || null, fallbackByRepo.get(repo));
        applyProjectData(card, data);
      });
      setPortfolioStatus('GitHub API rate limit reached; showing saved project details.');
      return;
    }

    const results = await Promise.all(repos.map(async (repo) => {
      const card = cards.find((item) => item.dataset.repo === repo);
      if (!card) {
        return { repo, missing: true };
      }
      const result = await fetchRepoDetails(repo);
      const data = normalizeRepoData(repo, result.data, fallbackByRepo.get(repo));
      applyProjectData(card, data);
      return { repo, result };
    }));

    const failed = results.filter((item) => item.missing || !item.result?.data);
    const repoRateLimited = results.some((item) => item.result?.rateLimited);

    if (!failed.length) {
      setPortfolioStatus(repoRateLimited ? 'GitHub rate limit reached; showing cached project details.' : 'Live project details loaded from GitHub.');
    } else if (repoRateLimited) {
      setPortfolioStatus('GitHub rate limit reached; showing saved project details.');
    } else {
      setPortfolioStatus('Some project details are unavailable; showing saved project details.');
    }
  }

  function requestPortfolioProjects() {
    if (portfolioLoadStarted) {
      return;
    }
    portfolioLoadStarted = true;
    loadPortfolioProjects();
  }

  function setFieldError(input, message = '') {
    const field = input.closest('.form-field');
    const error = field?.querySelector('.field-error');
    field?.classList.toggle('has-error', Boolean(message));
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    if (error) {
      error.textContent = message;
    }
  }

  function isValidEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function validateForm() {
    const fields = {
      name: contactForm?.elements.namedItem('name'),
      email: contactForm?.elements.namedItem('email'),
      message: contactForm?.elements.namedItem('message'),
    };
    let firstInvalid = null;

    if (!fields.name || !fields.email || !fields.message) {
      return null;
    }

    const name = fields.name.value.trim();
    const email = fields.email.value.trim();
    const message = fields.message.value.trim();

    if (name.length < 2) {
      setFieldError(fields.name, 'Please enter your name.');
      firstInvalid = firstInvalid || fields.name;
    } else {
      setFieldError(fields.name);
    }

    if (!isValidEmail(email)) {
      setFieldError(fields.email, 'Please enter a valid email address.');
      firstInvalid = firstInvalid || fields.email;
    } else {
      setFieldError(fields.email);
    }

    if (message.length < 10) {
      setFieldError(fields.message, 'Please enter a message with at least 10 characters.');
      firstInvalid = firstInvalid || fields.message;
    } else {
      setFieldError(fields.message);
    }

    return { fields, firstInvalid, values: { name, email, message } };
  }

  contactForm?.querySelectorAll('input, textarea').forEach((input) => {
    input.addEventListener('input', () => {
      setFieldError(input);
      input.closest('.form-field')?.classList.toggle('is-filled', input.value.trim().length > 0);
      if (input.name === 'message') {
        updateMessageCount();
      }
    });
  });

  contactForm?.addEventListener('submit', async (event) => {
    event.preventDefault();

    const result = validateForm();
    if (!result) {
      return;
    }

    if (result.firstInvalid) {
      result.firstInvalid.focus();
      return;
    }

    const { name, email, message } = result.values;
    const submitButton = contactForm.querySelector('.btn-submit');

    function setSubmitState(state) {
      if (!submitButton) {
        return;
      }
      submitButton.disabled = state !== 'idle';
      submitButton.classList.toggle('is-sending', state === 'sending');
      submitButton.classList.toggle('is-sent', state === 'sent');
      const icon = submitButton.querySelector('svg');
      const textNode = [...submitButton.childNodes].find((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
      if (state === 'sending') {
        submitButton.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span><span>Sending…</span>';
      } else if (state === 'sent') {
        submitButton.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><use fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" href="#icon-check"></use></svg><span>Message sent</span>';
      } else {
        submitButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><use fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" stroke-linejoin="miter" href="#icon-send"></use></svg> Send Message';
      }
    }

    setSubmitState('sending');

    if (!FORMSPREE_ENDPOINT) {
      const subject = encodeURIComponent(`Portfolio message from ${name}`);
      const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\n${message}`);
      window.location.href = `mailto:nazirfxone@gmail.com?subject=${subject}&body=${body}`;
      formStatus.textContent = 'Opening your email client with your message.';
      formStatus.classList.remove('is-error');
      setSubmitState('sent');
      window.setTimeout(() => setSubmitState('idle'), 2600);
      return;
    }

    formStatus.textContent = 'Sending message...';
    formStatus.classList.remove('is-error');

    try {
      const response = await fetch(FORMSPREE_ENDPOINT, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name, email, message }),
      });

      if (!response.ok) {
        throw new Error(`Formspree responded with ${response.status}`);
      }

      contactForm.reset();
      syncFloatingLabels();
      updateMessageCount();
      formStatus.textContent = 'Message sent. Thank you for reaching out.';
      formStatus.classList.remove('is-error');
      setSubmitState('sent');
      window.setTimeout(() => setSubmitState('idle'), 2600);
    } catch (error) {
      formStatus.textContent = 'Message could not be sent. Please email nazirfxone@gmail.com directly.';
      formStatus.classList.add('is-error');
      setSubmitState('idle');
    }
  });

  const mobileRouteMap = {
    home: 'home',
    about: 'about',
    counters: 'about',
    why: 'about',
    services: 'services',
    skills: 'skills',
    experience: 'experience',
    education: 'experience',
    portfolio: 'projects',
    languages: 'contact',
    contact: 'contact',
  };
  const accordionGroups = [
    '.services-layout .service-card',
    '.skills-grid .skill-card',
    '.experience-section .timeline-item',
  ];

  function mobileRouteFromHash() {
    const hash = decodeURIComponent(window.location.hash.replace(/^#\/?/, '').split('?')[0]);
    return mobileRouteMap[hash] || 'home';
  }

  const mobileScreenNames = {
    home: 'Home',
    about: 'About',
    services: 'Services',
    skills: 'Skills',
    experience: 'Experience',
    projects: 'Projects',
    contact: 'Contact',
  };
  const mobileDockOrder = ['home', 'about', 'more', 'projects', 'contact'];
  const mobileDockKeys = {
    home: 'home',
    about: 'about',
    services: 'more',
    skills: 'more',
    experience: 'more',
    projects: 'projects',
    contact: 'contact',
  };

  function mobileDockKeyForRoute(route) {
    return mobileDockKeys[route] || '';
  }

  function mobileDrawerKeyFromHash() {
    const hash = decodeURIComponent(window.location.hash.replace(/^#\/?/, '').split('?')[0]);
    if (hash === 'portfolio') {
      return 'projects';
    }
    return ['home', 'about', 'services', 'skills', 'experience', 'education', 'languages', 'contact'].includes(hash) ? hash : '';
  }

  function applyMobileDockState(route) {
    const dockKey = mobileDockKeyForRoute(route);

    document.querySelectorAll('.mobile-dock-item[data-dock]').forEach((item) => {
      item.classList.toggle('is-active', item.dataset.dock === dockKey);
    });
    mobileDockMore?.classList.toggle('is-active', dockKey === 'more');

    const dockIndex = mobileDockOrder.indexOf(dockKey);
    if (mobileDockIndicator) {
      mobileDockIndicator.classList.toggle('is-visible', dockIndex >= 0);
      if (dockIndex >= 0) {
        mobileDockIndicator.style.transform = `translateX(${dockIndex * 100}%)`;
      }
    }

    if (mobileScreenTitle) {
      mobileScreenTitle.textContent = mobileScreenNames[route] || 'Home';
    }

    const drawerKey = mobileDrawerKeyFromHash();
    document.querySelectorAll('[data-drawer-nav]').forEach((link) => {
      link.classList.toggle('is-active', link.dataset.drawerNav === drawerKey);
    });
  }

  function applyMobileRoute() {
    if (!mobileQuery.matches) {
      document.body.classList.remove('mobile-ui');
      closeMobileOverlays(false);
      closeContactSheet(false);
      syncMobileContactForm();
      return;
    }

    document.body.classList.add('mobile-ui');
    const route = mobileRouteFromHash();

    document.querySelectorAll('main > section').forEach((section) => {
      const screen = section.dataset.screen || mobileRouteMap[section.id] || section.id;
      section.classList.toggle('is-active', screen === route);
    });

    applyMobileDockState(route);

    closeMobileOverlays(false);
    if (route !== 'contact') {
      closeContactSheet(false);
    }
    syncMobileContactForm();

    window.scrollTo(0, 0);
    syncMobileAccordions();
    if (route === 'projects') {
      requestPortfolioProjects();
    }
  }

  function toggleMobileAccordion(event) {
    if (!mobileQuery.matches) {
      return;
    }
    if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') {
      return;
    }
    if (event.type === 'keydown') {
      event.preventDefault();
    }
    const card = event.currentTarget;
    card.classList.toggle('is-open');
    updateMobileAccordionState(card);
  }

  function mobileAccordionBody(card) {
    if (card.classList.contains('service-card')) {
      return card.querySelector(':scope > p');
    }
    if (card.classList.contains('skill-card')) {
      return card.querySelector(':scope > ul');
    }
    return card.querySelector('.timeline-card > ul');
  }

  function updateMobileAccordionState(card) {
    const open = card.classList.contains('is-open');
    const body = mobileAccordionBody(card);
    card.setAttribute('aria-expanded', String(open));
    if (mobileQuery.matches) {
      body?.setAttribute('aria-hidden', String(!open));
    } else {
      body?.removeAttribute('aria-hidden');
    }
  }

  function bindMobileAccordions() {
    accordionGroups.forEach((selector) => {
      document.querySelectorAll(selector).forEach((card) => {
        if (card.dataset.accordionBound) {
          return;
        }
        card.dataset.accordionBound = 'true';
        card.addEventListener('click', toggleMobileAccordion);
        card.addEventListener('keydown', toggleMobileAccordion);
      });
    });
  }

  function syncMobileAccordions() {
    const isMobile = mobileQuery.matches;
    accordionGroups.forEach((selector) => {
      const cards = [...document.querySelectorAll(selector)];
      cards.forEach((card) => {
        if (isMobile) {
          if (!card.classList.contains('mobile-accordion')) {
            card.classList.add('mobile-accordion');
            card.setAttribute('role', 'button');
            card.tabIndex = 0;
          }
        } else {
          card.classList.remove('mobile-accordion');
          card.removeAttribute('role');
          card.removeAttribute('tabindex');
        }
        updateMobileAccordionState(card);
      });
      if (isMobile && cards.length && !cards.some((card) => card.classList.contains('is-open'))) {
        cards[0].classList.add('is-open');
        updateMobileAccordionState(cards[0]);
      }
    });
  }

  function syncFloatingLabels() {
    contactForm?.querySelectorAll('.form-field').forEach((field) => {
      const input = field.querySelector('input, textarea');
      field.classList.toggle('is-filled', Boolean(input && input.value.trim().length));
    });
  }

  function updateMessageCount() {
    const message = contactForm?.elements.namedItem('message');
    if (messageCount && message) {
      messageCount.textContent = `${message.value.length} / ${message.maxLength > 0 ? message.maxLength : 1000}`;
    }
  }

  function syncMobileContactForm() {
    if (!contactForm || !contactGrid) {
      return;
    }

    const message = contactForm.elements.namedItem('message');

    if (mobileQuery.matches) {
      contactForm.classList.remove('reveal');
      contactForm.classList.add('contact-form-sheet');
      if (contactSheetBody && contactForm.parentElement !== contactSheetBody) {
        contactSheetBody.appendChild(contactForm);
      }
      if (message) {
        message.maxLength = 1000;
      }
    } else {
      if (contactForm.parentElement !== contactGrid) {
        const info = contactGrid.querySelector('.contact-info');
        contactGrid.insertBefore(contactForm, info ? info.nextSibling : null);
      }
      contactForm.classList.remove('contact-form-sheet');
      contactForm.classList.add('reveal');
      if (message) {
        message.removeAttribute('maxlength');
      }
    }

    syncFloatingLabels();
    updateMessageCount();
  }

  function contactSheetFocusables() {
    if (!contactSheet) {
      return [];
    }
    return [...contactSheet.querySelectorAll('a[href], button, input, textarea, select, [tabindex]')]
      .filter((element) => !element.disabled && element.getAttribute('tabindex') !== '-1' && element.getClientRects().length);
  }

  function openContactSheet() {
    if (!mobileQuery.matches || !contactSheet || !contactForm) {
      return;
    }

    syncMobileContactForm();
    contactSheet.hidden = false;
    requestAnimationFrame(() => {
      contactSheet.classList.add('is-open');
      requestAnimationFrame(() => {
        contactSheet.classList.add('is-shown');
        contactSheetPanel?.classList.add('is-shown');
      });
    });
    document.body.classList.add('contact-sheet-open');

    window.setTimeout(() => {
      const firstInput = contactSheet.querySelector('.form-field input, .form-field textarea');
      (firstInput || contactSheetFocusables()[0])?.focus();
    }, 320);
  }

  function closeContactSheet(restoreFocus = true) {
    if (!contactSheet || contactSheet.hidden) {
      return;
    }

    contactSheet.classList.remove('is-open');
    contactSheet.classList.remove('is-shown');
    contactSheetPanel?.classList.remove('is-shown');
    document.body.classList.remove('contact-sheet-open');
    window.setTimeout(() => {
      contactSheet.hidden = true;
    }, reduceMotion ? 0 : 310);

    if (restoreFocus) {
      contactWriteButton?.focus();
    }
  }

  function initContactSheet() {
    if (!contactSheet) {
      return;
    }

    contactWriteButton?.addEventListener('click', openContactSheet);

    contactSheet.addEventListener('click', (event) => {
      if (event.target.closest('[data-sheet-close]')) {
        closeContactSheet();
      }
    });

    contactSheet.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeContactSheet();
        return;
      }
      if (event.key !== 'Tab') {
        return;
      }
      const focusables = contactSheetFocusables();
      if (!focusables.length) {
        event.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!contactSheet.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    const dragHandle = contactSheet.querySelector('[data-sheet-drag]');
    let dragStartY = 0;
    dragHandle?.addEventListener('pointerdown', (event) => {
      dragStartY = event.clientY;
    });
    dragHandle?.addEventListener('pointerup', (event) => {
      if (event.clientY - dragStartY > 60) {
        closeContactSheet();
      }
    });
    dragHandle?.addEventListener('pointercancel', () => {
      dragStartY = 0;
    });
  }

  function initContactCopyButtons() {
    document.querySelectorAll('.contact-copy-btn').forEach((button) => {
      button.addEventListener('click', async () => {
        const text = button.dataset.copy || '';
        try {
          await navigator.clipboard.writeText(text);
        } catch (error) {
          const helper = document.createElement('textarea');
          helper.value = text;
          helper.setAttribute('readonly', '');
          helper.style.position = 'fixed';
          helper.style.opacity = '0';
          document.body.appendChild(helper);
          helper.select();
          document.execCommand('copy');
          helper.remove();
        }
        button.classList.add('is-copied');
        button.textContent = 'Copied';
        window.setTimeout(() => {
          button.classList.remove('is-copied');
          button.textContent = 'Copy';
        }, 1600);
      });
    });
  }

  function setMobileLock(locked) {
    document.body.classList.toggle('mobile-lock', locked);
    document.documentElement.classList.toggle('mobile-ui-locked', locked);
  }

  function openMobileDrawer() {
    if (!mobileQuery.matches || !mobileDrawer) {
      return;
    }
    mobileDrawer.classList.add('is-open');
    requestAnimationFrame(() => {
      mobileDrawer.classList.add('is-shown');
      mobileDrawerPanel?.classList.add('is-shown');
    });
    mobileMenuBtn?.classList.add('is-open');
    mobileMenuBtn?.setAttribute('aria-expanded', 'true');
    setMobileLock(true);
    window.setTimeout(() => mobileDrawerPanel?.querySelector('a')?.focus(), reduceMotion ? 0 : 320);
  }

  function closeMobileDrawer(restoreFocus = true) {
    if (!mobileDrawer || !mobileDrawer.classList.contains('is-open')) {
      return;
    }
    mobileDrawer.classList.remove('is-shown');
    mobileDrawerPanel?.classList.remove('is-shown');
    window.setTimeout(() => mobileDrawer.classList.remove('is-open'), reduceMotion ? 0 : 300);
    mobileMenuBtn?.classList.remove('is-open');
    mobileMenuBtn?.setAttribute('aria-expanded', 'false');
    if (!mobileDockSheet?.classList.contains('is-open')) {
      setMobileLock(false);
    }
    if (restoreFocus) {
      mobileMenuBtn?.focus();
    }
  }

  function openDockSheet() {
    if (!mobileQuery.matches || !mobileDockSheet) {
      return;
    }
    mobileDockSheet.classList.add('is-open');
    requestAnimationFrame(() => mobileDockSheet.classList.add('is-shown'));
    mobileDockSheet.querySelector('.mobile-dock-sheet-panel')?.classList.add('is-shown');
    mobileDockMore?.classList.add('is-open');
    mobileDockMore?.setAttribute('aria-expanded', 'true');
    setMobileLock(true);
  }

  function closeDockSheet(restoreFocus = true) {
    if (!mobileDockSheet || !mobileDockSheet.classList.contains('is-open')) {
      return;
    }
    mobileDockSheet.classList.remove('is-shown');
    mobileDockSheet.querySelector('.mobile-dock-sheet-panel')?.classList.remove('is-shown');
    window.setTimeout(() => mobileDockSheet.classList.remove('is-open'), reduceMotion ? 0 : 260);
    mobileDockMore?.classList.remove('is-open');
    mobileDockMore?.setAttribute('aria-expanded', 'false');
    if (!mobileDrawer?.classList.contains('is-open')) {
      setMobileLock(false);
    }
    if (restoreFocus) {
      mobileDockMore?.focus();
    }
  }

  function closeMobileOverlays(restoreFocus = true) {
    closeMobileDrawer(restoreFocus);
    closeDockSheet(restoreFocus);
  }

  function onMobileChromeScroll() {
    if (!mobileQuery.matches) {
      return;
    }
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (mobileScrollProgress) {
      mobileScrollProgress.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
    }
    mobileHeader?.classList.toggle('is-compact', y > 24);
    if (y > 160 && y > mobileChromeLastY + 4) {
      mobileHeader?.classList.add('is-hidden');
    } else if (y < mobileChromeLastY - 4 || y <= 160) {
      mobileHeader?.classList.remove('is-hidden');
    }
    mobileChromeLastY = y;
  }

  function initMobileChrome() {
    mobileMenuBtn?.addEventListener('click', () => {
      if (mobileDrawer?.classList.contains('is-open')) {
        closeMobileDrawer();
      } else {
        openMobileDrawer();
      }
    });

    mobileDockMore?.addEventListener('click', () => {
      if (mobileDockSheet?.classList.contains('is-open')) {
        closeDockSheet();
      } else {
        openDockSheet();
      }
    });

    document.querySelectorAll('[data-drawer-close]').forEach((element) => {
      element.addEventListener('click', () => closeMobileDrawer());
    });
    document.querySelectorAll('[data-dock-sheet-close]').forEach((element) => {
      element.addEventListener('click', () => closeDockSheet());
    });

    mobileDrawer?.querySelectorAll('.mobile-drawer-nav a').forEach((link) => {
      link.addEventListener('click', () => closeMobileDrawer(false));
    });
    mobileDockSheet?.querySelectorAll('.mobile-dock-sheet-panel a').forEach((link) => {
      link.addEventListener('click', () => closeDockSheet(false));
    });

    const shareButton = document.querySelector('[data-drawer-share]');
    shareButton?.addEventListener('click', async () => {
      const shareData = { title: document.title, url: window.location.href };
      try {
        if (navigator.share) {
          await navigator.share(shareData);
          return;
        }
        throw new Error('share unavailable');
      } catch (error) {
        try {
          await navigator.clipboard.writeText(window.location.href);
        } catch (clipboardError) {
          // sharing is best-effort on mobile
        }
      }
    });
  }

  /* ---------- Swipe to dismiss + overlay keys ---------- */

  function attachPanelSwipe(panel, { axis, threshold, transform, canStart, onClose }) {
    if (!panel) {
      return;
    }
    let startX = 0;
    let startY = 0;
    let delta = 0;
    let tracking = false;
    let activeAxis = null;

    panel.addEventListener('touchstart', (event) => {
      if (event.touches.length !== 1 || (canStart && !canStart(event))) {
        return;
      }
      const touch = event.touches[0];
      startX = touch.clientX;
      startY = touch.clientY;
      delta = 0;
      activeAxis = null;
      tracking = true;
    }, { passive: true });

    panel.addEventListener('touchmove', (event) => {
      if (!tracking) {
        return;
      }
      const touch = event.touches[0];
      const mx = touch.clientX - startX;
      const my = touch.clientY - startY;
      if (!activeAxis) {
        if (Math.abs(mx) < 8 && Math.abs(my) < 8) {
          return;
        }
        activeAxis = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
        if (activeAxis !== axis) {
          tracking = false;
          return;
        }
        panel.classList.add('is-dragging');
      }
      delta = axis === 'x' ? Math.max(0, mx) : Math.max(0, my);
      panel.style.transform = transform(delta);
    }, { passive: true });

    const finish = () => {
      if (!tracking) {
        return;
      }
      tracking = false;
      panel.classList.remove('is-dragging');
      panel.style.transform = '';
      if (delta > threshold) {
        onClose();
      }
    };
    panel.addEventListener('touchend', finish);
    panel.addEventListener('touchcancel', finish);
  }

  attachPanelSwipe(mobileDrawerPanel, {
    axis: 'x',
    threshold: 90,
    transform: (d) => `translateX(${d}px)`,
    onClose: () => closeMobileDrawer(),
  });

  attachPanelSwipe(mobileDockSheet?.querySelector('.mobile-dock-sheet-panel'), {
    axis: 'y',
    threshold: 80,
    transform: (d) => `translateX(-50%) translateY(${d}px)`,
    onClose: () => closeDockSheet(),
  });

  attachPanelSwipe(contactSheetPanel, {
    axis: 'y',
    threshold: 90,
    transform: (d) => `translateY(${d}px)`,
    canStart: (event) => {
      const fields = contactSheetBody?.querySelector('.sheet-fields');
      if (fields && fields.scrollTop > 0) {
        return false;
      }
      return !event.target.closest('input, textarea, select, button, a');
    },
    onClose: () => closeContactSheet(),
  });

  document.addEventListener('keydown', (event) => {
    const drawerIsOpen = mobileDrawer?.classList.contains('is-open');
    const dockSheetIsOpen = mobileDockSheet?.classList.contains('is-open');
    if (event.key === 'Escape') {
      if (drawerIsOpen) {
        event.preventDefault();
        closeMobileDrawer();
      } else if (dockSheetIsOpen) {
        event.preventDefault();
        closeDockSheet();
      }
      return;
    }
    if (event.key !== 'Tab') {
      return;
    }
    const panel = drawerIsOpen ? mobileDrawerPanel : dockSheetIsOpen ? mobileDockSheet?.querySelector('.mobile-dock-sheet-panel') : null;
    if (!panel) {
      return;
    }
    const focusables = [...panel.querySelectorAll('a[href], button:not([disabled]), input, textarea, select, [tabindex]:not([tabindex="-1"])')]
      .filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (!focusables.length) {
      event.preventDefault();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    } else if (!panel.contains(document.activeElement)) {
      event.preventDefault();
      first.focus();
    }
  });

  function initMobileUi() {
    bindMobileAccordions();
    initMobileChrome();
    initContactSheet();
    initContactCopyButtons();
    syncMobileContactForm();
    applyMobileRoute();
    onMobileChromeScroll();
  }

  mobileQuery.addEventListener('change', applyMobileRoute);
  window.addEventListener('hashchange', applyMobileRoute);
  window.addEventListener('resize', syncMobileAccordions);

  initAboutReadMore();
  initPortfolioFilters();
  initMobileUi();

  if (projectsGrid && 'IntersectionObserver' in window) {
    const portfolioSection = document.getElementById('portfolio') || projectsGrid;
    const portfolioObserver = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        requestPortfolioProjects();
        portfolioObserver.disconnect();
      }
    }, { rootMargin: '200px 0px' });
    portfolioObserver.observe(portfolioSection);
  } else {
    requestPortfolioProjects();
  }
})();
