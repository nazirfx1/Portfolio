/* Shared form-field kit: floating labels, focus icon motion, validity
   checkmarks, shake-on-error and accessible dropdown lists.
   Used by the contact form (inline + mobile modal) and the CV request modal. */
(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function fieldFor(name, root = document) {
    return root.querySelector(`.fx-field[data-name="${name}"]`);
  }

  function errorElFor(field) {
    return field?.querySelector('.fx-error');
  }

  function inputFor(field) {
    return field?.querySelector('.fx-input, .fx-textarea, .fx-select-btn');
  }

  function syncFilled(field) {
    const control = field?.querySelector('.fx-input, .fx-textarea');
    const selectText = field?.querySelector('.fx-select-text');
    const hidden = field?.querySelector('input[type="hidden"]');
    let filled = false;
    if (control) {
      filled = control.value.trim().length > 0;
    } else if (selectText && hidden) {
      filled = hidden.value !== '';
    }
    field?.classList.toggle('is-filled', filled);
    if (selectText) {
      selectText.classList.toggle('is-empty', !filled);
    }
  }

  function shake(field) {
    if (reduceMotion) {
      return;
    }
    field.classList.remove('is-invalid');
    void field.offsetWidth;
    field.classList.add('is-invalid');
  }

  /* Show or clear a field error. message='' clears. */
  function setFieldError(root, name, message) {
    const field = fieldFor(name, root);
    if (!field) {
      return;
    }
    const errorEl = errorElFor(field);
    const control = inputFor(field);
    field.classList.toggle('is-invalid', Boolean(message));
    field.classList.toggle('is-valid', !message && isFieldFilled(field));
    if (control && control.hasAttribute('aria-invalid') !== undefined) {
      if (message) {
        control.setAttribute('aria-invalid', 'true');
      } else {
        control.removeAttribute('aria-invalid');
      }
    }
    if (errorEl) {
      errorEl.textContent = message || '';
    }
    if (message) {
      shake(field);
    }
  }

  function isFieldFilled(field) {
    const control = field?.querySelector('.fx-input, .fx-textarea');
    if (control) {
      return control.value.trim().length > 0;
    }
    const hidden = field?.querySelector('input[type="hidden"]');
    return Boolean(hidden && hidden.value !== '');
  }

  /*
   * Wire floating labels, checkmarks and per-field validation.
   * validators: { fieldName: (value) => errorMessage | '' }
   */
  function enhanceFields(root, validators = {}) {
    root.querySelectorAll('.fx-field').forEach((field) => {
      const name = field.dataset.name;
      const control = field.querySelector('.fx-input, .fx-textarea');
      syncFilled(field);
      if (!control) {
        return;
      }
      control.addEventListener('input', () => {
        syncFilled(field);
        const validate = validators[name];
        if (field.classList.contains('is-invalid') && validate) {
          const msg = validate(control.value);
          if (!msg) {
            setFieldError(root, name, '');
          }
        } else if (validate && control.value.trim()) {
          field.classList.toggle('is-valid', !validate(control.value));
        } else {
          field.classList.remove('is-valid');
        }
      });
      control.addEventListener('blur', () => {
        const validate = validators[name];
        if (!validate) {
          return;
        }
        const msg = validate(control.value);
        if (msg) {
          setFieldError(root, name, msg);
        } else {
          setFieldError(root, name, '');
          if (isFieldFilled(field)) {
            field.classList.add('is-valid');
          }
        }
      });
    });
  }

  /* Validate every field; returns { values, errors, firstInvalid }. */
  function validateAll(root, validators) {
    const values = {};
    const errors = {};
    let firstInvalid = null;
    root.querySelectorAll('.fx-field[data-name]').forEach((field) => {
      const name = field.dataset.name;
      const hidden = field.querySelector('input[type="hidden"]');
      const control = field.querySelector('.fx-input, .fx-textarea');
      const value = hidden ? hidden.value : (control ? control.value : '');
      values[name] = typeof value === 'string' ? value.trim() : value;
      const validate = validators[name];
      const msg = validate ? validate(value) : '';
      if (msg) {
        errors[name] = msg;
        setFieldError(root, name, msg);
        if (!firstInvalid) {
          firstInvalid = field.querySelector('.fx-input, .fx-textarea, .fx-select-btn') || field;
        }
      } else {
        setFieldError(root, name, '');
        field.classList.toggle('is-valid', isFieldFilled(field));
      }
    });
    return { values, errors, firstInvalid };
  }

  function clearAll(root) {
    root.querySelectorAll('.fx-field[data-name]').forEach((field) => {
      field.classList.remove('is-invalid', 'is-valid');
      const errorEl = errorElFor(field);
      if (errorEl) {
        errorEl.textContent = '';
      }
      const control = inputFor(field);
      control?.removeAttribute('aria-invalid');
      syncFilled(field);
    });
  }

  /* ---------- Dropdown ---------- */

  function iconSvg(id, cls = 'fx-option-icon') {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', cls);
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', `#${id}`);
    use.setAttribute('fill', 'none');
    use.setAttribute('stroke', 'currentColor');
    use.setAttribute('stroke-width', '1.8');
    use.setAttribute('stroke-linecap', 'square');
    use.setAttribute('stroke-linejoin', 'miter');
    svg.appendChild(use);
    return svg;
  }

  function checkSvg(cls = 'fx-option-check') {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', cls);
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#icon-check');
    use.setAttribute('fill', 'none');
    use.setAttribute('stroke', 'currentColor');
    use.setAttribute('stroke-width', '2');
    use.setAttribute('stroke-linecap', 'square');
    use.setAttribute('stroke-linejoin', 'miter');
    svg.appendChild(use);
    return svg;
  }

  /*
   * Turn a `.fx-field.fx-select[data-name]` element into an accessible
   * dropdown. options: [{ value, label, icon }]. The first option should be
   * the "None" entry ({ value: '', label: 'None', icon: 'icon-x' }).
   */
  function createSelect(field, options) {
    const name = field.dataset.name;
    const btn = field.querySelector('.fx-select-btn');
    const text = field.querySelector('.fx-select-text');
    const menu = field.querySelector('.fx-menu');
    const hidden = field.querySelector('input[type="hidden"]');
    if (!btn || !text || !menu || !hidden) {
      return;
    }

    menu.innerHTML = '';
    const items = options.map((opt, index) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'option');
      li.dataset.value = opt.value;
      li.dataset.index = String(index);
      li.setAttribute('aria-selected', opt.value === '' ? 'true' : 'false');
      li.appendChild(iconSvg(opt.icon || 'icon-code'));
      const label = document.createElement('span');
      label.className = 'fx-option-label';
      label.textContent = opt.label;
      li.appendChild(label);
      li.appendChild(checkSvg());
      menu.appendChild(li);
      return li;
    });

    let open = false;
    let activeIndex = -1;

    function selectedOption() {
      return options.find((opt) => opt.value === hidden.value) || options[0];
    }

    function setValue(value, { silent = false } = {}) {
      const opt = options.find((o) => o.value === value);
      if (!opt) {
        return;
      }
      hidden.value = opt.value;
      text.textContent = opt.label;
      text.classList.toggle('is-empty', opt.value === '');
      items.forEach((li) => {
        li.setAttribute('aria-selected', li.dataset.value === opt.value ? 'true' : 'false');
      });
      field.classList.toggle('is-filled', opt.value !== '');
      field.classList.remove('is-valid');
      if (!silent) {
        syncFilled(field);
      }
      closeMenu();
    }

    function openMenu() {
      if (open) {
        return;
      }
      open = true;
      field.classList.add('is-open');
      btn.setAttribute('aria-expanded', 'true');
      menu.hidden = false;
      requestAnimationFrame(() => menu.classList.add('is-visible'));
      const selectedIndex = items.findIndex((li) => li.dataset.value === hidden.value);
      setActive(selectedIndex >= 0 ? selectedIndex : 0);
      positionMenu();
    }

    function closeMenu() {
      if (!open) {
        return;
      }
      open = false;
      field.classList.remove('is-open');
      btn.setAttribute('aria-expanded', 'false');
      menu.classList.remove('is-visible');
      window.setTimeout(() => {
        if (!open) {
          menu.hidden = true;
        }
      }, reduceMotion ? 0 : 180);
      setActive(-1);
    }

    function isOpen() {
      return open;
    }

    function setActive(index) {
      activeIndex = index;
      items.forEach((li, i) => {
        li.classList.toggle('is-active', i === index);
      });
      btn.setAttribute('aria-activedescendant', index >= 0 ? `fxopt-${name}-${index}` : '');
      items.forEach((li, i) => {
        li.id = i === index ? `fxopt-${name}-${i}` : '';
      });
      items[activeIndex]?.scrollIntoView({ block: 'nearest' });
    }

    function positionMenu() {
      // Flip above the field when there is not enough room below.
      const rect = field.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      menu.classList.toggle('fx-menu--up', spaceBelow < 220 && rect.top > spaceBelow);
    }

    btn.addEventListener('click', () => {
      if (open) {
        closeMenu();
      } else {
        openMenu();
      }
    });

    btn.addEventListener('keydown', (event) => {
      if (!open) {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openMenu();
        }
        return;
      }
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActive((activeIndex + 1) % items.length);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActive((activeIndex - 1 + items.length) % items.length);
      } else if (event.key === 'Home') {
        event.preventDefault();
        setActive(0);
      } else if (event.key === 'End') {
        event.preventDefault();
        setActive(items.length - 1);
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (activeIndex >= 0) {
          setValue(items[activeIndex].dataset.value);
        }
      } else if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeMenu();
      } else if (event.key === 'Tab') {
        closeMenu();
      }
    });

    menu.addEventListener('click', (event) => {
      const li = event.target.closest('li[role="option"]');
      if (li) {
        setValue(li.dataset.value);
      }
    });

    menu.addEventListener('mousemove', (event) => {
      const li = event.target.closest('li[role="option"]');
      if (li) {
        setActive(Number(li.dataset.index));
      }
    });

    document.addEventListener('pointerdown', (event) => {
      if (open && !field.contains(event.target)) {
        closeMenu();
      }
    });

    window.addEventListener('resize', () => {
      if (open) {
        positionMenu();
      }
    });

    // Initial render
    const initial = options.find((o) => o.value === '') || options[0];
    hidden.value = '';
    text.textContent = initial.label;
    syncFilled(field);
    field._fxSelect = { setValue, close: closeMenu, isOpen };
  }

  window.FormKit = {
    enhanceFields,
    validateAll,
    clearAll,
    setFieldError,
    createSelect,
    fieldFor,
    syncFilled,
  };
})();
