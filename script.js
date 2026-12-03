// Landing · Software a medida para pymes
(() => {
  'use strict';

  // ---------- Menú móvil ----------
  const toggle = document.querySelector('.nav-toggle');
  const nav = document.getElementById('nav');

  const closeNav = () => {
    nav.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Abrir menú');
  };

  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
  });
  nav.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeNav));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeNav(); });

  // ---------- Borde del header al hacer scroll ----------
  const header = document.querySelector('.site-header');
  const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ---------- Año del footer ----------
  document.getElementById('year').textContent = new Date().getFullYear();

  // ---------- Aparición suave de bloques ----------
  const revealTargets = document.querySelectorAll('.card, .step, .compare-col, .faq details, .savings-card');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    revealTargets.forEach((el) => { el.classList.add('reveal'); io.observe(el); });
  }

  // ---------- Formulario de contacto ----------
  const form = document.getElementById('contact-form');
  if (!form) return;

  const status = form.querySelector('.form-status');
  const submitBtn = form.querySelector('button[type="submit"]');

  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const phoneRe = /^\+?[\d\s().-]{9,}$/;

  const rules = {
    nombre: (v) => (v.trim().length >= 2 ? '' : 'Dime cómo te llamas.'),
    contacto: (v) => {
      const val = v.trim();
      if (!val) return 'Necesito un email o teléfono para responderte.';
      return emailRe.test(val) || phoneRe.test(val) ? '' : 'Revisa el email o el teléfono.';
    },
    mensaje: (v) => (v.trim().length >= 10 ? '' : 'Cuéntame un poco más (aunque sean dos líneas).'),
    privacidad: (_, el) => (el.checked ? '' : 'Necesitas aceptar la política de privacidad.'),
  };

  const validateField = (el) => {
    const rule = rules[el.name];
    if (!rule) return true;
    const msg = rule(el.value, el);
    const field = el.closest('.field');
    field.classList.toggle('invalid', Boolean(msg));
    el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    const err = field.querySelector('.field-error');
    if (err) err.textContent = msg;
    return !msg;
  };

  Object.keys(rules).forEach((name) => {
    const el = form.elements[name];
    if (!el) return;
    el.addEventListener('blur', () => validateField(el));
    el.addEventListener('input', () => {
      if (el.closest('.field').classList.contains('invalid')) validateField(el);
    });
    el.addEventListener('change', () => validateField(el));
  });

  const setStatus = (msg, type) => {
    status.textContent = msg;
    status.className = 'form-status' + (type ? ' ' + type : '');
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const fields = Object.keys(rules).map((n) => form.elements[n]).filter(Boolean);
    const results = fields.map(validateField);
    if (results.includes(false)) {
      const firstInvalid = fields[results.indexOf(false)];
      firstInvalid.focus();
      setStatus('Revisa los campos marcados.', 'error');
      return;
    }

    // Honeypot: si está relleno, es un bot. Simulamos éxito.
    if (form.elements._gotcha && form.elements._gotcha.value) {
      form.reset();
      setStatus('¡Gracias! Te respondo en menos de 24 horas laborables.', 'ok');
      return;
    }

    if (form.action.includes('[TU_ID]')) {
      setStatus('Formulario aún sin configurar: sustituye [TU_ID] en el atributo action.', 'error');
      return;
    }

    submitBtn.disabled = true;
    const originalLabel = submitBtn.textContent;
    submitBtn.textContent = 'Enviando…';
    setStatus('', '');

    try {
      const res = await fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      form.reset();
      setStatus('¡Gracias! He recibido tu mensaje y te respondo en menos de 24 horas laborables.', 'ok');
    } catch (err) {
      setStatus('No se ha podido enviar. Prueba de nuevo o escríbeme directamente por email.', 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = originalLabel;
    }
  });
})();
