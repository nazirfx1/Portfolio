/* Contact form: shared fx fields, service/project dropdowns, centred
   mobile modal, and submission to /api/contact (Resend). */
(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobileQuery = window.matchMedia('(max-width: 767px)');

  // Public Turnstile site key. Set window.CONTACT_TURNSTILE_SITE_KEY, or reuse
  // the CV widget key via window.CV_TURNSTILE_SITE_KEY.
  const TURNSTILE_SITE_KEY = window.CONTACT_TURNSTILE_SITE_KEY || window.CV_TURNSTILE_SITE_KEY || '';
  const TURNSTILE_API = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

  const modal = document.getElementById('contactModal');
  const modalScroll = document.getElementById('contactModalScroll');
  const modalFields = document.getElementById('contactModalFields');
  const form = document.getElementById('contactForm');
  const statusEl = document.getElementById('formStatus');
  const messageCount = document.getElementById('messageCount');
  const submitButton = form?.querySelector('.btn-submit');
  const submitText = form?.querySelector('.contact-submit-text');
  const turnstileBox = document.getElementById('contactTurnstile');
  const contactGrid = document.querySelector('.contact-grid');

  if (!form || !window.FormKit) {
    return;
  }

  let isOpen = false;
  let sending = false;
  let lastTrigger = null;
  let historyPushed = false;
  let turnstileWidgetId = null;
  let turnstileLoading = null;

  /* ---------- Options ---------- */

  function serviceOptions() {
    const options = [{ value: '', label: 'None', icon: 'icon-x' }];
    document.querySelectorAll('.service-card').forEach((card) => {
      const title = card.querySelector('h3')?.textContent.trim();
      const iconUse = card.querySelector('.service-icon use');
      if (title) {
        options.push({
          value: title,
          label: title,
          icon: iconUse ? iconUse.getAttribute('href').replace('#', '') : 'icon-layers',
        });
      }
    });
    return options;
  }

  function projectOptions() {
    const options = [{ value: '', label: 'None', icon: 'icon-x' }];
    const seen = new Set();
    document.querySelectorAll('.project-card[data-repo]').forEach((card) => {
      const repo = card.dataset.repo;
      const title = card.querySelector('.project-info h3')?.textContent.trim() || repo;
      if (repo && !seen.has(repo)) {
        seen.add(repo);
        options.push({ value: repo, label: title, icon: 'icon-code' });
      }
    });
    return options;
  }

  const serviceField = FormKit.fieldFor('service', form);
  const projectField = FormKit.fieldFor('project', form);
  if (serviceField) {
    FormKit.createSelect(serviceField, serviceOptions());
  }
  if (projectField) {
    FormKit.createSelect(projectField, projectOptions());
  }

  /* ---------- Validation ---------- */

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const PHONE_RE = /^\+[1-9]\d{6,14}$/;

  const validators = {
    name: (v) => (v.trim().length < 2 ? 'Please enter your full name.' : ''),
    company: () => '',
    title: (v) => (v.trim().length < 2 ? 'Please enter your job title.' : ''),
    email: (v) => (EMAIL_RE.test(v.trim()) ? '' : 'Please enter a valid email address.'),
    phone: (v) => {
      const digits = v.replace(/[\s\-().]/g, '');
      return PHONE_RE.test(digits) ? '' : 'Include the country code, e.g. +252 63 405 2826.';
    },
    service: () => '',
    project: () => '',
    message: (v) => {
      const len = v.trim().length;
      if (len < 10) {
        return 'Please enter a message with at least 10 characters.';
      }
      if (len > 1000) {
        return 'Message must be 1000 characters or fewer.';
      }
      return '';
    },
  };

  FormKit.enhanceFields(form, validators);

  function updateMessageCount() {
    const message = form.elements.namedItem('message');
    if (messageCount && message) {
      messageCount.textContent = `${message.value.length} / 1000`;
    }
  }
  form.elements.namedItem('message')?.addEventListener('input', updateMessageCount);
  updateMessageCount();

  /* ---------- Turnstile (same pattern as the CV form) ---------- */

  function loadTurnstile() {
    if (!TURNSTILE_SITE_KEY || !turnstileBox) {
      return Promise.resolve(false);
    }
    if (window.turnstile) {
      return Promise.resolve(true);
    }
    if (!turnstileLoading) {
      turnstileLoading = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = TURNSTILE_API;
        script.async = true;
        script.defer = true;
        script.onload = () => resolve(true);
        script.onerror = () => reject(new Error('turnstile load failed'));
        document.head.appendChild(script);
      });
    }
    return turnstileLoading;
  }

  function renderTurnstile() {
    if (!TURNSTILE_SITE_KEY || !turnstileBox || turnstileWidgetId !== null) {
      return;
    }
    if (!window.turnstile) {
      return;
    }
    turnstileWidgetId = window.turnstile.render(turnstileBox, {
      sitekey: TURNSTILE_SITE_KEY,
      theme: 'dark',
      appearance: 'interaction-only',
    });
  }

  function resetTurnstile() {
    if (turnstileWidgetId !== null && window.turnstile) {
      try {
        window.turnstile.reset(turnstileWidgetId);
      } catch {
        // widget may already be gone
      }
    }
  }

  function getTurnstileToken() {
    if (turnstileWidgetId === null || !window.turnstile) {
      return '';
    }
    try {
      return window.turnstile.getResponse(turnstileWidgetId) || '';
    } catch {
      return '';
    }
  }

  /* ---------- Mobile modal ---------- */

  function syncFormLocation() {
    if (!contactGrid || !modalFields) {
      return;
    }
    if (mobileQuery.matches) {
      form.classList.remove('reveal');
      if (form.parentElement !== modalFields) {
        modalFields.appendChild(form);
      }
    } else {
      if (form.parentElement !== contactGrid) {
        const info = contactGrid.querySelector('.contact-info');
        contactGrid.insertBefore(form, info ? info.nextSibling : null);
      }
      form.classList.add('reveal');
    }
    FormKit.syncFilled(form);
    updateMessageCount();
  }

  function modalFocusables() {
    if (!modal) {
      return [];
    }
    return [...modal.querySelectorAll('a[href], button:not([disabled]), input:not([type="hidden"]), textarea, select, [tabindex]:not([tabindex="-1"])')]
      .filter((el) => !el.classList.contains('cv-honeypot') && el.getClientRects().length > 0);
  }

  function setStatus(message, isError) {
    if (!statusEl) {
      return;
    }
    statusEl.textContent = message;
    statusEl.classList.toggle('is-error', Boolean(isError));
  }

  function lockScroll(locked) {
    document.documentElement.classList.toggle('cv-modal-locked', locked);
    document.body.classList.toggle('cv-modal-locked', locked);
  }

  function openModal(trigger) {
    if (!mobileQuery.matches || !modal || isOpen) {
      return;
    }
    isOpen = true;
    lastTrigger = trigger || document.activeElement;
    syncFormLocation();
    modal.hidden = false;
    requestAnimationFrame(() => {
      modal.classList.add('is-open');
      modal.querySelector('.contact-modal-card')?.classList.add('is-open');
    });
    document.body.classList.add('cv-modal-open');
    lockScroll(true);

    if (!historyPushed) {
      try {
        history.pushState({ contactModal: true }, '');
        historyPushed = true;
      } catch {
        // history may be unavailable
      }
    }

    loadTurnstile().then(renderTurnstile).catch(() => {});

    window.setTimeout(() => {
      const first = modal.querySelector('.fx-input, .fx-select-btn');
      (first || modalFocusables()[0])?.focus();
    }, reduceMotion ? 0 : 250);
  }

  function closeModal(restoreFocus = true) {
    if (!modal || !isOpen) {
      return;
    }
    // Close any open dropdown first
    [serviceField, projectField].forEach((f) => f?._fxSelect?.close());
    isOpen = false;
    modal.classList.remove('is-open');
    modal.querySelector('.contact-modal-card')?.classList.remove('is-open');
    window.setTimeout(() => {
      modal.hidden = true;
    }, reduceMotion ? 0 : 240);
    document.body.classList.remove('cv-modal-open');
    lockScroll(false);

    if (historyPushed) {
      historyPushed = false;
      try {
        history.back();
      } catch {
        // ignore
      }
    }

    if (restoreFocus && lastTrigger) {
      lastTrigger.focus?.();
    }
  }

  document.querySelectorAll('.contact-write').forEach((el) => {
    el.addEventListener('click', (event) => {
      event.preventDefault();
      openModal(el);
    });
  });

  modal?.addEventListener('click', (event) => {
    if (event.target.closest('[data-contact-close]')) {
      closeModal();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (!isOpen) {
      return;
    }
    if (event.key === 'Escape') {
      // An open dropdown stops propagation on its own Escape handler.
      event.preventDefault();
      closeModal();
      return;
    }
    if (event.key !== 'Tab') {
      return;
    }
    const items = modalFocusables();
    if (!items.length) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    } else if (!modal.contains(document.activeElement)) {
      event.preventDefault();
      first.focus();
    }
  });

  window.addEventListener('popstate', () => {
    if (!isOpen) {
      return;
    }
    // Back closes an open dropdown list before closing the modal itself.
    const openSelect = [serviceField, projectField].find((f) => f?._fxSelect?.isOpen());
    if (openSelect) {
      openSelect._fxSelect.close();
      try {
        history.pushState({ contactModal: true }, '');
      } catch {
        // history may be unavailable
      }
      return;
    }
    historyPushed = false;
    closeModal(false);
  });

  mobileQuery.addEventListener('change', syncFormLocation);

  /* ---------- Submit ---------- */

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (sending) {
      return;
    }

    FormKit.clearAll(form);
    const { values, errors, firstInvalid } = FormKit.validateAll(form, validators);
    if (Object.keys(errors).length) {
      setStatus('Please check the highlighted fields.', true);
      firstInvalid?.focus();
      return;
    }

    if (TURNSTILE_SITE_KEY && turnstileWidgetId === null) {
      setStatus('Verification is still loading. Please try again in a moment.', true);
      return;
    }
    const turnstileToken = getTurnstileToken();
    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setStatus('Please complete the verification check.', true);
      return;
    }

    sending = true;
    submitButton?.setAttribute('disabled', '');
    submitButton?.classList.add('is-loading');
    if (submitText) {
      submitText.textContent = 'Sending…';
    }
    setStatus('', false);

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: values.name,
          company: values.company || '',
          title: values.title,
          email: values.email,
          phone: values.phone.replace(/[\s\-().]/g, ''),
          service: values.service || '',
          project: values.project || '',
          message: values.message,
          turnstileToken,
          website: form.elements.namedItem('website')?.value || '',
        }),
      });
      const payload = await response.json().catch(() => ({}));

      if (response.ok && payload.ok) {
        form.reset();
        FormKit.clearAll(form);
        form.querySelectorAll('.fx-select').forEach((f) => f._fxSelect?.setValue('', { silent: true }));
        updateMessageCount();
        setStatus('Message sent. Thank you for reaching out.', false);
        resetTurnstile();
        if (isOpen) {
          window.setTimeout(() => closeModal(), 1800);
        }
        return;
      }

      if (payload.fields && typeof payload.fields === 'object') {
        Object.entries(payload.fields).forEach(([field, msg]) => {
          FormKit.setFieldError(form, field, msg);
        });
        setStatus('Please check the highlighted fields.', true);
      } else if (payload.error === 'rate') {
        setStatus('Too many requests. Please try again later.', true);
      } else if (payload.error === 'verification') {
        setStatus('Verification failed. Please try again.', true);
        resetTurnstile();
      } else {
        setStatus('Something went wrong sending your message. Please try again.', true);
      }
    } catch {
      setStatus('Network error. Please check your connection and try again.', true);
    } finally {
      sending = false;
      submitButton?.removeAttribute('disabled');
      submitButton?.classList.remove('is-loading');
      if (submitText) {
        submitText.textContent = 'Send Message';
      }
    }
  });

  syncFormLocation();

  // API used by main.js routing
  window.ContactModal = {
    open: openModal,
    close: closeModal,
    sync: syncFormLocation,
    isOpen: () => isOpen,
  };
})();
