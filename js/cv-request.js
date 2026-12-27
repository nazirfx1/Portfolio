(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Cloudflare Turnstile site key (public by design). Set window.CV_TURNSTILE_SITE_KEY
  // or fill this in after creating the widget in the Cloudflare dashboard.
  const TURNSTILE_SITE_KEY = window.CV_TURNSTILE_SITE_KEY || '';
  const TURNSTILE_API = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

  const modal = document.getElementById('cvModal');
  const form = document.getElementById('cvRequestForm');
  const statusEl = document.getElementById('cvModalStatus');
  const submitButton = form?.querySelector('.cv-submit');
  const submitText = form?.querySelector('.cv-submit-text');
  const turnstileBox = document.getElementById('cvTurnstile');

  if (!modal || !form) {
    return;
  }

  let isOpen = false;
  let sending = false;
  let turnstileWidgetId = null;
  let turnstileLoading = null;
  let lastTrigger = null;
  let historyPushed = false;

  const FIELD_IDS = ['cvName', 'cvCompany', 'cvTitle', 'cvEmail', 'cvPhone'];

  const validators = {
    name: (v) => (v.trim().length < 2 ? 'Please enter your full name.' : ''),
    company: () => '',
    title: (v) => (v.trim().length < 2 ? 'Please enter the job title.' : ''),
    email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Please enter a valid email address.'),
    phone: (v) => {
      const digits = v.replace(/[\s\-().]/g, '');
      return /^\+[1-9]\d{6,14}$/.test(digits) ? '' : 'Include the country code, e.g. +252 63 405 2826.';
    },
  };

  if (window.FormKit) {
    FormKit.enhanceFields(form, validators);
  }

  function focusables() {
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

  function setFieldError(name, message) {
    if (window.FormKit) {
      FormKit.setFieldError(form, name, message);
      return;
    }
    const field = form.querySelector(`.fx-field[data-name="${name}"]`);
    const input = field?.querySelector('.fx-input') || form.elements.namedItem(name);
    const errorEl = field?.querySelector('.fx-error');
    if (input) {
      input.classList.toggle('has-error', Boolean(message));
      if (message) {
        input.setAttribute('aria-invalid', 'true');
      } else {
        input.removeAttribute('aria-invalid');
      }
    }
    if (errorEl) {
      errorEl.textContent = message || '';
    }
  }

  function clearErrors() {
    if (window.FormKit) {
      FormKit.clearAll(form);
    } else {
      ['name', 'company', 'title', 'email', 'phone'].forEach((n) => setFieldError(n, ''));
    }
    setStatus('', false);
  }

  function clientValidate() {
    if (window.FormKit) {
      const result = FormKit.validateAll(form, validators);
      return { values: result.values, errors: result.errors, firstInvalid: result.firstInvalid };
    }
    const values = {
      name: form.elements.namedItem('name')?.value.trim() || '',
      company: form.elements.namedItem('company')?.value.trim() || '',
      title: form.elements.namedItem('title')?.value.trim() || '',
      email: form.elements.namedItem('email')?.value.trim() || '',
      phone: form.elements.namedItem('phone')?.value.trim() || '',
    };
    const errors = {};
    if (values.name.length < 2) errors.name = 'Please enter your full name.';
    if (values.title.length < 2) errors.title = 'Please enter the job title.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email)) errors.email = 'Please enter a valid email address.';
    const phoneDigits = values.phone.replace(/[\s\-().]/g, '');
    if (!/^\+[1-9]\d{6,14}$/.test(phoneDigits)) errors.phone = 'Include the country code, e.g. +252 63 405 2826.';
    return { values, errors };
  }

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

  function lockScroll(locked) {
    document.documentElement.classList.toggle('cv-modal-locked', locked);
    document.body.classList.toggle('cv-modal-locked', locked);
  }

  function openModal(trigger) {
    if (isOpen) {
      return;
    }
    isOpen = true;
    lastTrigger = trigger || document.activeElement;
    modal.hidden = false;
    requestAnimationFrame(() => {
      modal.classList.add('is-open');
      modal.querySelector('.cv-modal-card')?.classList.add('is-open');
    });
    document.body.classList.add('cv-modal-open');
    lockScroll(true);

    if (!historyPushed) {
      try {
        history.pushState({ cvModal: true }, '');
        historyPushed = true;
      } catch {
        // history may be unavailable
      }
    }

    loadTurnstile()
      .then(renderTurnstile)
      .catch(() => {});

    window.setTimeout(() => {
      const first = modal.querySelector('#cvName');
      (first || focusables()[0])?.focus();
    }, reduceMotion ? 0 : 250);
  }

  function closeModal(restoreFocus = true) {
    if (!isOpen) {
      return;
    }
    isOpen = false;
    modal.classList.remove('is-open');
    modal.querySelector('.cv-modal-card')?.classList.remove('is-open');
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

  document.querySelectorAll('[data-cv-request]').forEach((el) => {
    el.addEventListener('click', (event) => {
      event.preventDefault();
      openModal(el);
    });
  });

  modal.addEventListener('click', (event) => {
    if (event.target.closest('[data-cv-close]')) {
      closeModal();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (!isOpen) {
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      closeModal();
      return;
    }
    if (event.key !== 'Tab') {
      return;
    }
    const items = focusables();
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
    if (isOpen) {
      historyPushed = false;
      closeModal(false);
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (sending) {
      return;
    }

    clearErrors();
    const { values, errors, firstInvalid } = clientValidate();
    if (Object.keys(errors).length) {
      Object.entries(errors).forEach(([name, msg]) => setFieldError(name, msg));
      const firstName = Object.keys(errors)[0];
      (firstInvalid || form.elements.namedItem(firstName))?.focus?.();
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
      const response = await fetch('/api/request-cv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: values.name,
          company: values.company,
          title: values.title,
          email: values.email,
          phone: values.phone.replace(/[\s\-().]/g, ''),
          turnstileToken,
          website: form.elements.namedItem('website')?.value || '',
        }),
      });
      const payload = await response.json().catch(() => ({}));

      if (response.ok && payload.ok) {
        form.reset();
        if (window.FormKit) {
          FormKit.clearAll(form);
        }
        setStatus('CV sent. Check your inbox and spam folder.', false);
        resetTurnstile();
        window.setTimeout(() => closeModal(), 2200);
        return;
      }

      if (payload.fields && typeof payload.fields === 'object') {
        Object.entries(payload.fields).forEach(([field, msg]) => {
          setFieldError(field, msg);
        });
        setStatus('Please check the highlighted fields.', true);
      } else if (payload.error === 'rate') {
        setStatus('Too many requests. Please try again later.', true);
      } else if (payload.error === 'verification') {
        setStatus('Verification failed. Please try again.', true);
        resetTurnstile();
      } else {
        setStatus('Something went wrong sending your request. Please try again.', true);
      }
    } catch {
      setStatus('Network error. Please check your connection and try again.', true);
    } finally {
      sending = false;
      submitButton?.removeAttribute('disabled');
      submitButton?.classList.remove('is-loading');
      if (submitText) {
        submitText.textContent = 'Send CV';
      }
    }
  });
})();
