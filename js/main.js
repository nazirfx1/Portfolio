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
  const heroSection = document.getElementById('home');
  const timeline = document.getElementById('timeline');
  const timelineLine = document.querySelector('.timeline-line');
  const contactForm = document.getElementById('contactForm');
  const formStatus = document.getElementById('formStatus');
  const year = document.getElementById('year');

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
          heroGrid.classList.toggle('is-paused', !entry.isIntersecting);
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
    input.addEventListener('input', () => setFieldError(input));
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

    if (!FORMSPREE_ENDPOINT) {
      const subject = encodeURIComponent(`Portfolio message from ${name}`);
      const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\n${message}`);
      window.location.href = `mailto:nazirfxone@gmail.com?subject=${subject}&body=${body}`;
      formStatus.textContent = 'Opening your email client with your message.';
      formStatus.classList.remove('is-error');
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
      formStatus.textContent = 'Message sent. Thank you for reaching out.';
      formStatus.classList.remove('is-error');
    } catch (error) {
      formStatus.textContent = 'Message could not be sent. Please email nazirfxone@gmail.com directly.';
      formStatus.classList.add('is-error');
    }
  });
})();
