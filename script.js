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

  // ---------- Origen de la visita (sin cookies ni almacenamiento) ----------
  // Se lee del enlace (?origen=linkedin, utm_source, gclid, fbclid) o de la web de procedencia,
  // y viaja en los enlaces hacia las demos y de vuelta. Nada se guarda en el navegador.
  const params = new URLSearchParams(location.search);
  const clean = (v) => (v || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40);
  const fromReferrer = () => {
    let host = '';
    try { host = document.referrer ? new URL(document.referrer).hostname : ''; } catch (_) { /* sin referrer */ }
    if (!host || host === location.hostname) return '';
    const known = [['linkedin', 'linkedin'], ['lnkd.in', 'linkedin'], ['instagram', 'instagram'], ['facebook', 'facebook'],
      ['fb.', 'facebook'], ['whatsapp', 'whatsapp'], ['t.co', 'x'], ['twitter', 'x'], ['google', 'google'], ['bing', 'bing']];
    const hit = known.find(([k]) => host.includes(k));
    return hit ? hit[1] : clean(host.replace(/^www\./, ''));
  };
  const origen = clean(params.get('origen') || params.get('utm_source'))
    || (params.has('gclid') ? 'google-ads' : params.has('fbclid') ? 'meta' : '')
    || fromReferrer() || 'directo';
  const campana = clean(params.get('campana') || params.get('utm_campaign'));
  const demosVistas = (params.get('demos') || '').split(',').map(clean).filter(Boolean);

  // Lleva el origen a los enlaces de las demos
  const carry = new URLSearchParams({ origen });
  if (campana) carry.set('campana', campana);
  if (demosVistas.length) carry.set('demos', demosVistas.join(','));
  document.querySelectorAll('a[href^="demo/"]').forEach((a) => {
    a.setAttribute('href', a.getAttribute('href').split('?')[0] + '?' + carry.toString());
  });

  // Incluye el origen en el mensaje de WhatsApp para saber de dónde viene
  if (origen !== 'directo') {
    document.querySelectorAll('a[href^="https://wa.me/"]').forEach((a) => {
      const [base, query] = a.href.split('?');
      const text = new URLSearchParams(query || '').get('text');
      if (text) a.href = `${base}?text=${encodeURIComponent(`${text} [ref: ${origen}${campana ? '/' + campana : ''}]`)}`;
    });
  }

  // ---------- Formulario de contacto ----------
  const form = document.getElementById('contact-form');
  if (!form) return;

  // Campos ocultos con el origen: llegan en el email de Formspree
  const addHidden = (name, value) => {
    const input = document.createElement('input');
    input.type = 'hidden'; input.name = name; input.value = value;
    form.appendChild(input);
    return input;
  };
  addHidden('origen', origen);
  if (campana) addHidden('campana', campana);
  addHidden('demos_vistas', demosVistas.length ? demosVistas.join(', ') : 'ninguna');

  const status = form.querySelector('.form-status');
  const submitBtn = form.querySelector('button[type="submit"]');

  // ---------- Email ----------
  // Parte local: letras, números y . _ % + - (sin puntos al inicio/fin ni dobles).
  // Dominio: etiquetas válidas separadas por puntos y extensión de 2+ letras.
  const emailRe = /^(?!\.)(?!.*\.\.)(?!.*\.@)[A-Za-z0-9._%+-]{1,64}@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,24}$/;

  // Erratas habituales en dominios de correo → sugerencia "¿Querías decir…?"
  const domainTypos = {
    'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gamil.com': 'gmail.com',
    'gmail.co': 'gmail.com', 'gmail.con': 'gmail.com', 'gmail.es': 'gmail.com', 'gmail.cm': 'gmail.com',
    'hotmial.com': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'hotmal.com': 'hotmail.com',
    'hotmail.con': 'hotmail.com', 'hotmail.co': 'hotmail.com', 'hotmial.es': 'hotmail.es',
    'outlok.com': 'outlook.com', 'outlook.con': 'outlook.com', 'outllok.com': 'outlook.com',
    'yaho.com': 'yahoo.com', 'yahoo.con': 'yahoo.com', 'yahoo.e': 'yahoo.es',
    'icloud.con': 'icloud.com', 'iclod.com': 'icloud.com', 'telefonica.ne': 'telefonica.net',
  };

  const checkEmail = (raw) => {
    const v = raw.trim();
    if (!v) return 'Necesito tu email para poder responderte.';
    if (/\s/.test(v)) return 'El email no puede contener espacios.';
    if (!v.includes('@')) return 'Al email le falta la @.';
    if (v.split('@').length > 2) return 'El email solo puede tener una @.';
    if (v.length > 254 || !emailRe.test(v)) return 'Ese email no parece válido. Revisa que esté bien escrito.';
    return '';
  };

  const emailSuggestion = (raw) => {
    const v = raw.trim().toLowerCase();
    const at = v.lastIndexOf('@');
    if (at < 1) return '';
    const fix = domainTypos[v.slice(at + 1)];
    return fix ? v.slice(0, at + 1) + fix : '';
  };

  // ---------- Teléfono ----------
  // Acepta: 612345678 · 612 34 56 78 · +34 612 345 678 · 0034612345678 · (+34) 976-123-456
  // y números internacionales en formato +código (8 a 15 dígitos, estándar E.164).
  const phoneAllowed = /^[\d\s()+.-]*$/;

  const parsePhone = (raw) => {
    let digits = raw.replace(/[\s().-]/g, '');
    if (digits.startsWith('00')) digits = '+' + digits.slice(2);
    const intl = digits.startsWith('+');
    if (intl) digits = digits.slice(1);
    if (!/^\d+$/.test(digits)) return null;
    if (intl && digits.startsWith('34')) return { es: true, national: digits.slice(2) };
    if (intl) return { es: false, digits };
    return { es: true, national: digits };
  };

  const checkPhone = (raw) => {
    const v = raw.trim();
    if (!v) return ''; // opcional
    if (!phoneAllowed.test(v)) return 'El teléfono solo puede llevar números, espacios, guiones y el prefijo +.';
    if ((v.match(/\+/g) || []).length > 1 || (v.includes('+') && !/^\(?\+/.test(v))) {
      return 'El + solo puede ir al principio, delante del prefijo.';
    }
    const p = parsePhone(v);
    if (!p) return 'Revisa el teléfono.';
    if (p.es) {
      if (p.national.length !== 9) return 'Un teléfono español tiene 9 cifras.';
      if (!/^[6789]/.test(p.national)) return 'Un teléfono español empieza por 6, 7, 8 o 9.';
      if (/^(\d)\1{8}$/.test(p.national)) return 'Ese teléfono no parece real.';
      return '';
    }
    if (p.digits.length < 8 || p.digits.length > 15) return 'Revisa el número y el prefijo internacional.';
    return '';
  };

  // Da formato legible a los números españoles: +34 612 345 678
  const formatPhone = (raw) => {
    const p = parsePhone(raw.trim());
    if (!p || !p.es || p.national.length !== 9) return raw.trim();
    const n = p.national;
    const prefix = /^\s*\(?\s*(\+|00)/.test(raw) ? '+34 ' : '';
    return prefix + n.slice(0, 3) + ' ' + n.slice(3, 6) + ' ' + n.slice(6);
  };

  const rules = {
    nombre: (v) => (v.trim().length >= 2 ? '' : 'Dime cómo te llamas.'),
    email: checkEmail,
    telefono: checkPhone,
    mensaje: (v) => (v.trim().length >= 10 ? '' : 'Cuéntame un poco más (aunque sean dos líneas).'),
    privacidad: (_, el) => (el.checked ? '' : 'Necesitas aceptar la política de privacidad.'),
  };

  // Sugerencia de corrección del email (no bloquea el envío)
  const emailInput = form.elements.email;
  const emailHint = document.createElement('p');
  emailHint.className = 'field-hint';
  emailHint.hidden = true;
  emailInput.closest('.field').appendChild(emailHint);

  const updateEmailHint = () => {
    const fix = checkEmail(emailInput.value) ? '' : emailSuggestion(emailInput.value);
    emailHint.hidden = !fix;
    emailHint.textContent = '';
    if (!fix) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = fix;
    btn.addEventListener('click', () => {
      emailInput.value = fix;
      emailHint.hidden = true;
      emailInput.focus();
    });
    emailHint.append('¿Querías decir ', btn, '?');
  };
  emailInput.addEventListener('blur', updateEmailHint);

  // Teléfono: bloquea letras al escribir y da formato al salir del campo
  const phoneInput = form.elements.telefono;
  phoneInput.addEventListener('input', () => {
    const clean = phoneInput.value.replace(/[^\d\s()+.-]/g, '');
    if (clean !== phoneInput.value) phoneInput.value = clean;
  });
  phoneInput.addEventListener('blur', () => {
    if (!checkPhone(phoneInput.value)) phoneInput.value = formatPhone(phoneInput.value);
  });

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
      if (window.sisaEvento) window.sisaEvento('formulario-enviado');
      setStatus('¡Gracias! He recibido tu mensaje y te respondo en menos de 24 horas laborables.', 'ok');
    } catch (err) {
      setStatus('No se ha podido enviar. Prueba de nuevo o escríbeme directamente por email.', 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = originalLabel;
    }
  });
})();
