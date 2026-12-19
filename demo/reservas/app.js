/* =========================================================
   Demo · Reservas y citas online
   Negocio ficticio: Ondina · Fisioterapia & Pilates
   Sin servidor: los datos viven en localStorage del visitante.
   ========================================================= */
(() => {
  'use strict';

  /* ---------- Utilidades ---------- */
  const STORE_KEY = 'ondina-demo-v1';
  // Origen de la visita: viaja en los enlaces de vuelta a la web (sin cookies ni almacenamiento)
  const TRACK = (() => {
    const p = new URLSearchParams(location.search);
    const clean = v => (v || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40);
    let ref = '';
    try { const h = document.referrer ? new URL(document.referrer).hostname : ''; if (h && h !== location.hostname) ref = ['linkedin', 'instagram', 'facebook', 'whatsapp', 'google'].find(k => h.includes(k)) || clean(h.replace(/^www\./, '')); } catch (_) { /* sin referrer */ }
    const q = new URLSearchParams();
    q.set('origen', clean(p.get('origen') || p.get('utm_source')) || (p.has('gclid') ? 'google-ads' : p.has('fbclid') ? 'meta' : '') || ref || 'directo');
    const campana = clean(p.get('campana') || p.get('utm_campaign'));
    if (campana) q.set('campana', campana);
    const demos = new Set((p.get('demos') || '').split(',').map(clean).filter(Boolean));
    demos.add('reservas');
    q.set('demos', [...demos].join(','));
    return q.toString();
  })();
  const LANDING_URL = `../../index.html?${TRACK}`;
  const CONTACT_URL = `../../index.html?${TRACK}#contacto`;
  // WhatsApp directo desde la demo, con la demo y el origen en el mensaje inicial
  const WA_URL = (() => {
    const q = new URLSearchParams(TRACK), o = q.get('origen'), c = q.get('campana');
    const ref = o && o !== 'directo' ? ` [ref: ${o}${c ? '/' + c : ''}]` : '';
    return 'https://wa.me/34747026233?text=' + encodeURIComponent('Hola Ángel, he probado la demo de reservas y me interesa algo así para mi negocio.' + ref);
  })();
  const MIN = 6e4, HOUR = 36e5;
  const DAY_START = 540, DAY_END = 1230;      // 9:00 – 20:30
  const PX = 1.25;                            // píxeles por minuto en la agenda

  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const tm = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  const todayStr = () => iso(new Date());
  const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const absTime = (ds, m) => { const d = fromISO(ds); d.setMinutes(m); return d.getTime(); };
  const fmtDay = (ds, o) => fromISO(ds).toLocaleDateString('es-ES', o || { weekday: 'long', day: 'numeric', month: 'long' });
  const fmtShort = ds => fmtDay(ds, { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');
  const fmtStamp = t => { const d = new Date(t); return `${fmtShort(iso(d))} a las ${tm(d.getHours() * 60 + d.getMinutes())}`; };
  const euro = n => `${n} €`;
  const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const HOLIDAYS = ['01-01', '01-06', '05-01', '08-15', '10-12', '11-01', '12-06', '12-08', '12-25'];
  const isHoliday = d => HOLIDAYS.includes(`${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);

  const rng = str => {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  };

  /* ---------- Negocio ficticio ---------- */
  const PROS = [
    { id: 'p1', name: 'Alba Ruiz',   role: 'Fisioterapeuta',            color: '#4f7a63' },
    { id: 'p2', name: 'Hugo Ferrer', role: 'Fisioterapeuta deportivo',  color: '#c8643b' },
    { id: 'p3', name: 'Nerea Sanz',  role: 'Pilates y masaje',          color: '#7c6aa6' },
  ];
  const PR = Object.fromEntries(PROS.map(p => [p.id, p]));
  const SERVICES = [
    { id: 's1', name: 'Sesión de fisioterapia',   dur: 45, price: 45, pros: ['p1', 'p2'], color: '#4f7a63', desc: 'Dolor de espalda, cervicales, lesiones y recuperación.' },
    { id: 's2', name: 'Primera valoración',       dur: 60, price: 55, pros: ['p1', 'p2'], color: '#c8643b', desc: 'Exploración completa y plan de tratamiento personalizado.' },
    { id: 's3', name: 'Punción seca',             dur: 30, price: 35, pros: ['p2'],       color: '#b7862a', desc: 'Para puntos gatillo y contracturas persistentes.' },
    { id: 's4', name: 'Masaje descontracturante', dur: 50, price: 50, pros: ['p3', 'p1'], color: '#7c6aa6', desc: 'Libera tensión muscular acumulada.' },
    { id: 's5', name: 'Pilates terapéutico',      dur: 55, price: 40, pros: ['p3'],       color: '#3f7f8c', desc: 'Sesión individual con máquina, adaptada a ti.' },
  ];
  const SV = Object.fromEntries(SERVICES.map(s => [s.id, s]));

  function proHours(pro, d) {
    const wd = d.getDay();
    if (wd === 0 || isHoliday(d)) return [];
    if (wd === 6) return pro === 'p2' ? [] : [[600, 840]];
    if (pro === 'p3') return [[600, 840], [960, 1230]];
    if (pro === 'p2') return [[540, 840], [960, 1200]];
    return [[540, 840], [960, 1230]];
  }
  const isOpen = d => PROS.some(p => proHours(p.id, d).length);

  const CLIENT_NAMES = [['Lucía', 'Gómez'], ['Pablo', 'Martínez'], ['Ana', 'Fernández'], ['Jorge', 'Sánchez'], ['María', 'Lorente'], ['Iván', 'Castillo'],
    ['Sara', 'Moreno'], ['Diego', 'Herrero'], ['Laura', 'Pascual'], ['Álvaro', 'Royo'], ['Cristina', 'Blasco'], ['Miguel', 'Lacasa'], ['Elena', 'Gracia'],
    ['Rubén', 'Aznar'], ['Beatriz', 'Lafuente'], ['Óscar', 'Tena'], ['Nuria', 'Bielsa'], ['Adrián', 'Cebrián'], ['Irene', 'Marco'], ['Víctor', 'Sancho'],
    ['Patricia', 'Abad'], ['Javier', 'Villa'], ['Raquel', 'Ibáñez'], ['Tomás', 'Garcés'], ['Marta', 'Ortiz'], ['Carlos', 'Esteban'],
    ['Silvia', 'Pardo'], ['Alberto', 'Gil'], ['Andrea', 'Montañés'], ['Hugo', 'Lázaro'], ['Paula', 'Serrano'], ['Enrique', 'Mainar'],
    ['Lorena', 'Cortés'], ['Daniel', 'Bueno'], ['Marina', 'Torres'], ['Sergio', 'Franco'], ['Alicia', 'Vera'], ['Fernando', 'Lahoz'],
    ['Noelia', 'Muñoz'], ['Gonzalo', 'Pina']];
  const CLIENTS = CLIENT_NAMES.map((n, i) => ({ name: n.join(' '), phone: `600 000 ${100 + i}`, email: `${slug(n[0])}.${slug(n[1])}@example.com` }));
  const DEFAULT_ME = { name: 'Carmen López', phone: '600 000 001', email: 'carmen.lopez@example.com' };
  const ME = { ...DEFAULT_ME };
  const NOTES = ['Dolor lumbar desde hace dos semanas', 'Viene derivada de su traumatólogo', 'Esguince de tobillo jugando a pádel', 'Prefiere que le llamen por la tarde', 'Molestias cervicales por trabajo de oficina', 'Revisión tras operación de rodilla'];

  /* ---------- Datos iniciales ---------- */
  function seed() {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const now = Date.now();
    const appts = [];
    let id = 1;
    for (let off = -12; off <= 14; off++) {
      const d = addDays(today, off), ds = iso(d);
      const usedToday = new Set();
      for (const p of PROS) for (const [a, b] of proHours(p.id, d)) {
        const r = rng(p.id + ds + a);
        const fill = off < 0 ? 0.8 : off <= 2 ? 0.74 : Math.max(0.22, 0.72 - off * 0.035);
        let t = a;
        while (t < b) {
          if (r() > fill) { t += 15 * (1 + Math.floor(r() * 3)); continue; }
          const opts = SERVICES.filter(s => s.pros.includes(p.id) && t + s.dur <= b);
          if (!opts.length) break;
          const s = opts[Math.floor(r() * opts.length)];
          let ci = Math.floor(r() * CLIENTS.length);
          while (usedToday.has(ci)) ci = (ci + 1) % CLIENTS.length;   // un cliente, una cita al día
          usedToday.add(ci);
          const c = CLIENTS[ci];
          const start = absTime(ds, t);
          const x = r(), y = r();
          let status = 'confirmed';
          if (start + s.dur * MIN < now) status = x < 0.06 ? 'noshow' : 'done';
          const source = y < 0.6 ? 'web' : y < 0.88 ? 'teléfono' : 'recepción';
          appts.push({
            id: 'a' + id++, pro: p.id, service: s.id, date: ds, start: t, dur: s.dur, client: { ...c }, status, source,
            note: r() < 0.25 ? NOTES[Math.floor(r() * NOTES.length)] : '',
            createdAt: start - (2 + Math.floor(r() * 9)) * 24 * HOUR, isNew: false,
          });
          t += Math.ceil(s.dur / 15) * 15;
        }
      }
    }
    // Algunas cancelaciones de clientes (liberan el hueco)
    appts.filter(a => a.status === 'confirmed' && a.date > iso(today)).forEach((a, i) => { if (i % 23 === 7) { a.status = 'cancelled'; a.cancelledBy = 'cliente'; } });
    // Carmen (el visitante) ya vino una vez
    const past = appts.find(a => a.status === 'done' && a.pro === 'p1' && a.service === 's2') || appts.find(a => a.status === 'done');
    if (past) { past.client = { ...ME }; past.note = 'Molestias cervicales por trabajo de oficina'; past.source = 'web'; }
    return {
      v: 1, day: iso(today), appts, nextId: id, role: null, notices: [],
      settings: { remEmail: true, remSms: false, confirmEmail: true, minNotice: true },
    };
  }

  /* ---------- Estado ---------- */
  let S;
  const ui = {
    cview: 'book', step: 1, bk: null, lastId: null, cancelAsk: null,
    view: 'agenda', date: null, drawer: null, filter: 'upcoming', search: '', confirmCancel: false, scrollAgenda: true,
  };
  const newBooking = (extra = {}) => ({ service: null, pro: 'any', date: null, start: null, chosenPro: null, name: ME.name, phone: ME.phone, email: ME.email, note: '', consent: true, ...extra });

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE_KEY));
      if (s && s.v === 1 && s.day === todayStr()) return s;
    } catch (_) { /* se regeneran */ }
    return null;
  }
  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (_) { /* modo privado */ } };

  /* ---------- Disponibilidad ---------- */
  const active = a => a.status !== 'cancelled';
  const dayAppts = (ds, pro) => S.appts.filter(a => a.date === ds && active(a) && (!pro || a.pro === pro)).sort((a, b) => a.start - b.start);

  function proFree(pro, ds, start, dur, ignoreId) {
    const blocks = proHours(pro, fromISO(ds));
    if (!blocks.some(([a, b]) => start >= a && start + dur <= b)) return false;
    return !S.appts.some(a => a.pro === pro && a.date === ds && active(a) && a.id !== ignoreId && start < a.start + a.dur && a.start < start + dur);
  }

  function slotsFor(serviceId, proSel, ds, ignoreId) {
    const svc = SV[serviceId];
    const T = todayStr();
    if (ds < T) return [];
    const min = ds === T ? nowMin() + (S.settings.minNotice ? 60 : 5) : 0;    // antelación mínima
    const pros = proSel === 'any' ? svc.pros : [proSel];
    const out = [];
    for (let t = DAY_START; t + svc.dur <= DAY_END; t += 15) {
      if (t < min) continue;
      const free = pros.filter(p => proFree(p, ds, t, svc.dur, ignoreId));
      if (!free.length) continue;
      // Si da igual el profesional, se reparte al que tenga menos carga ese día
      free.sort((a, b) => dayAppts(ds, a).length - dayAppts(ds, b).length);
      out.push({ t, pro: free[0] });
    }
    return out;
  }

  function bookingDays(n = 14) {
    const out = [];
    for (let d = new Date(); out.length < n; d = addDays(d, 1)) out.push(iso(d));
    return out;
  }

  function reminderInfo(a) {
    if (a.status !== 'confirmed') return null;
    const start = absTime(a.date, a.start);
    if (a.manualReminder) return { sent: true, text: `Recordatorio enviado manualmente el ${fmtStamp(a.manualReminder)}` };
    if (!S.settings.remEmail) return { sent: false, off: true, text: 'Recordatorios automáticos desactivados' };
    const at = start - 24 * HOUR;
    if (at <= Date.now()) return { sent: true, text: a.createdAt > at ? 'Reservada con menos de 24 h de antelación: no hace falta recordatorio' : `Recordatorio enviado el ${fmtStamp(at)}` };
    return { sent: false, text: `Recordatorio programado para el ${fmtStamp(at)}` };
  }

  function clientStats(email) {
    const list = S.appts.filter(a => a.client.email === email);
    const T = todayStr();
    const visits = list.filter(a => a.status === 'done').length;
    const noshow = list.filter(a => a.status === 'noshow').length;
    const next = list.filter(a => a.status === 'confirmed' && (a.date > T || (a.date === T && a.start >= nowMin()))).sort((a, b) => (a.date + tm(a.start)).localeCompare(b.date + tm(b.start)))[0];
    const last = list.filter(a => a.status === 'done').sort((a, b) => (b.date + tm(b.start)).localeCompare(a.date + tm(a.start)))[0];
    return { list, visits, noshow, next, last };
  }

  /* ---------- Iconos ---------- */
  const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const I = {
    cal: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M16 3v4M8 3v4M3.5 10h17"/>'),
    clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    pin: svg('<path d="M12 21s-6.5-5.7-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.3 12 21 12 21z"/><circle cx="12" cy="10" r="2.3"/>'),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    x: svg('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
    arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    back: svg('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
    chevL: svg('<path d="M15 6l-6 6 6 6"/>'),
    chevR: svg('<path d="M9 6l6 6-6 6"/>'),
    user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
    users: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>'),
    mail: svg('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/>'),
    phone: svg('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'),
    bell: svg('<path d="M6 9a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/>'),
    list: svg('<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>'),
    gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    swap: svg('<path d="M7 7.5h13l-4-4M17 16.5H4l4 4"/>'),
    reset: svg('<path d="M20 11.5a8 8 0 1 0-2.4 5.7"/><path d="M20.5 4.5v7h-7"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    download: svg('<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>'),
    copy: svg('<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.5 8.5V5.5a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>'),
    search: svg('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>'),
    spark: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>'),
    globe: svg('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17"/>'),
    leaf: svg('<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19l7-7"/>'),
  };
  const LOGO = `<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="16" fill="#4f7a63"/><path d="M7 18.5c3-4 6-4 9 0s6 4 9 0" fill="none" stroke="#f6f1ea" stroke-width="2.6" stroke-linecap="round"/><path d="M7 12.5c3-4 6-4 9 0s6 4 9 0" fill="none" stroke="#f6f1ea" stroke-width="2.6" stroke-linecap="round" opacity=".55"/></svg>`;

  /* ---------- Piezas ---------- */
  const initials = n => n.split(' ').map(w => w[0]).slice(0, 2).join('');
  const proAvatar = (id, cls = '') => `<span class="pav ${cls}" style="--c:${PR[id].color}" aria-hidden="true">${initials(PR[id].name)}</span>`;
  const STATUS = {
    confirmed: ['Confirmada', 'st-ok'], done: ['Atendida', 'st-done'], noshow: ['No se presentó', 'st-bad'], cancelled: ['Cancelada', 'st-off'],
  };
  const statusTag = s => `<span class="tag ${STATUS[s][1]}">${STATUS[s][0]}</span>`;
  const SOURCE = { web: ['Online', 'src-web'], 'teléfono': ['Teléfono', 'src-tel'], 'recepción': ['Recepción', 'src-rec'] };
  const sourceTag = s => `<span class="tag ${SOURCE[s][1]}">${SOURCE[s][0]}</span>`;
  const svcDot = id => `<i class="dot" style="--c:${SV[id].color}"></i>`;
  const emptyBox = (icon, text) => `<div class="empty">${icon}<p>${text}</p></div>`;

  /* ---------- Render ---------- */
  const app = document.getElementById('app');
  document.body.insertAdjacentHTML('beforeend', `
    <a class="wa-fab" href="${WA_URL}" target="_blank" rel="noopener" data-evento="whatsapp-demo-reservas" aria-label="Escríbeme por WhatsApp">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>
      <span class="wa-fab-label">¿Te interesa? Escríbeme</span>
    </a>`);

  function demoBar() {
    const other = S.role === 'client' ? 'negocio' : S.role === 'business' ? 'cliente' : null;
    return `
    <div class="demo-bar" role="region" aria-label="Información de la demo">
      <a class="db-back" href="${LANDING_URL}">${I.back}<span class="hide-sm">Sisa Software</span></a>
      <span class="db-chip">Demo</span>
      <span class="db-text hide-sm">Negocio y datos ficticios. Todo se guarda solo en tu navegador.</span>
      <span class="db-actions">
        ${other ? `<button type="button" data-act="switch">${I.swap}<span class="hide-sm">Ver como ${other}</span><span class="show-sm">${cap(other)}</span></button>` : ''}
        <button type="button" data-act="reset" title="Volver a los datos iniciales">${I.reset}<span class="hide-sm">Reiniciar</span></button>
      </span>
      <a class="db-cta" href="${CONTACT_URL}" data-evento="hablemos-demo-reservas">¿Quieres una así?<span class="hide-sm"> Hablemos</span> ${I.arrow}</a>
    </div>`;
  }

  function render() {
    let html = demoBar();
    if (!S.role) html += entryView();
    else if (S.role === 'client') html += clientShell();
    else html += bizShell();
    app.innerHTML = html;
    afterRender();
  }

  function afterRender() {
    if (S.role === 'business' && ui.view === 'agenda' && ui.scrollAgenda) {
      const sc = document.querySelector('.ag-scroll');
      if (sc) {
        const target = ui.date === todayStr() ? (nowMin() - DAY_START - 60) * PX : 0;
        sc.scrollTop = Math.max(0, target);
      }
      ui.scrollAgenda = false;
    }
    updateNowLine();
  }

  /* ---------- Entrada ---------- */
  function entryView() {
    return `
    <main class="entry">
      <div class="entry-blob b1"></div><div class="entry-blob b2"></div>
      <div class="entry-inner">
        <div class="entry-brand">${LOGO}<span><strong>Ondina</strong><small>Fisioterapia &amp; Pilates</small></span></div>
        <h1>¿Desde qué lado quieres probarlo?</h1>
        <p class="entry-lead">Ondina es un centro ficticio con tres profesionales y su agenda llena de citas. Reserva como lo haría un cliente y después mira cómo le llega al negocio.</p>
        <div class="entry-cards">
          <button type="button" class="entry-card" data-act="enter" data-role="client">
            <span class="ec-ico ec-client">${I.cal}</span>
            <span class="ec-kicker">Soy cliente</span>
            <strong>Reservar una cita</strong>
            <span class="ec-text">Elige servicio, profesional y hora libre en tiempo real. Recibes la confirmación al momento.</span>
            <span class="ec-go">Empezar ${I.arrow}</span>
          </button>
          <button type="button" class="entry-card" data-act="enter" data-role="business">
            <span class="ec-ico ec-biz">${I.users}</span>
            <span class="ec-kicker">Soy el negocio</span>
            <strong>Gestionar la agenda</strong>
            <span class="ec-text">Agenda por profesional, reservas online y por teléfono, clientes y recordatorios automáticos.</span>
            <span class="ec-go">Abrir agenda ${I.arrow}</span>
          </button>
        </div>
        <p class="entry-foot">Sin comisiones por reserva · Funciona en el móvil · Desarrollado por <a href="${LANDING_URL}">Sisa Software</a></p>
      </div>
    </main>`;
  }

  function enter(role, quick) {
    const ov = document.createElement('div');
    ov.className = 'boot' + (quick ? ' quick' : '');
    ov.setAttribute('role', 'status');
    ov.innerHTML = `<div class="boot-inner">
      <svg class="boot-ring" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="34"/></svg>
      ${LOGO}
      <p class="boot-title">${role === 'client' ? 'Abriendo la página de reservas de Ondina…' : 'Cargando la agenda de Ondina…'}</p>
      <p class="boot-sub">${role === 'client' ? 'Consultando los huecos libres de 3 profesionales' : `${S.appts.filter(a => a.date === todayStr() && active(a)).length} citas hoy · recordatorios al día`}</p>
    </div>`;
    document.body.appendChild(ov);
    setTimeout(() => {
      S.role = role; save();
      if (role === 'client') { ui.cview = 'book'; if (!ui.bk || ui.step === 4) { ui.step = 1; ui.bk = newBooking(); } }
      else { ui.drawer = null; ui.scrollAgenda = true; if (!ui.date) ui.date = todayStr(); }
      const notices = role === 'business' ? S.notices.splice(0) : [];
      if (notices.length) { ui.view = 'agenda'; ui.date = notices[notices.length - 1].date; ui.scrollAgenda = true; }
      save();
      try { render(); window.scrollTo(0, 0); } finally { ov.classList.add('out'); setTimeout(() => ov.remove(), 450); }
      notices.forEach((n, i) => setTimeout(() => toast(n.text, n.kind || 'new', true), 500 + i * 450));
      if (role === 'business' && !notices.length && !quick) setTimeout(() => toast('Pulsa un hueco libre de la agenda para apuntar una cita por teléfono', 'info'), 700);
    }, reducedMotion ? 200 : quick ? 900 : 1500);
  }

  /* ---------- Cliente ---------- */
  function clientShell() {
    const mine = S.appts.filter(a => a.client.email === ME.email);
    const upcoming = mine.filter(a => a.status === 'confirmed' && a.date >= todayStr()).length;
    return `
    <header class="c-header">
      <div class="c-header-in">
        <div class="brand">${LOGO}<span><strong>Ondina</strong><small>Fisioterapia &amp; Pilates</small></span></div>
        <nav class="c-tabs" aria-label="Cliente">
          <button type="button" class="${ui.cview === 'book' ? 'on' : ''}" data-act="cview" data-v="book">Reservar cita</button>
          <button type="button" class="${ui.cview === 'mine' ? 'on' : ''}" data-act="cview" data-v="mine">Mis citas${upcoming ? `<span class="count">${upcoming}</span>` : ''}</button>
        </nav>
      </div>
    </header>
    <main class="c-main">${ui.cview === 'mine' ? clientMine() : clientBook()}</main>
    <footer class="c-foot">Ondina es un negocio ficticio creado para esta demo · Reservas desarrolladas por <a href="${LANDING_URL}">Sisa Software</a></footer>`;
  }

  function stepper() {
    const steps = ['Servicio', 'Día y hora', 'Tus datos', 'Confirmada'];
    return `<ol class="stepper">${steps.map((s, i) => `<li class="${i + 1 < ui.step ? 'done' : i + 1 === ui.step ? 'on' : ''}"><span>${i + 1 < ui.step ? I.check : i + 1}</span>${s}</li>`).join('')}</ol>`;
  }

  function summaryCard(showBtn) {
    const b = ui.bk;
    const s = b.service && SV[b.service];
    const pro = b.chosenPro || (b.pro !== 'any' ? b.pro : null);
    return `<aside class="c-card summary">
      <p class="sum-kicker">Tu reserva</p>
      ${s ? `<p class="sum-svc">${svcDot(s.id)}${s.name}</p><p class="muted">${s.dur} min · ${euro(s.price)}</p>` : '<p class="muted">Elige un servicio para empezar.</p>'}
      <ul class="sum-list">
        <li>${I.user}<span>${pro ? PR[pro].name : b.service ? 'Cualquier profesional' : '—'}</span></li>
        <li>${I.cal}<span>${b.date ? cap(fmtDay(b.date)) : '—'}</span></li>
        <li>${I.clock}<span>${b.start != null ? `${tm(b.start)} – ${tm(b.start + s.dur)}` : '—'}</span></li>
      </ul>
      ${b.rescheduling ? '<p class="sum-note">Estás cambiando una cita: la anterior se libera al confirmar.</p>' : ''}
      ${showBtn ? `<button type="button" class="btn btn-primary btn-block" data-act="to-step" data-step="3" ${b.start == null ? 'disabled' : ''}>Continuar ${I.arrow}</button>` : ''}
      <p class="sum-policy">${I.leaf}Pago en el centro. Cancelación gratuita hasta 24 h antes.</p>
    </aside>`;
  }

  function clientBook() {
    const b = ui.bk;
    if (ui.step === 1) {
      return `
      <section class="c-hero">
        <div>
          <p class="kicker">Reserva online</p>
          <h1>Reserva tu cita en menos de un minuto</h1>
          <ul class="hero-facts">
            <li>${I.pin}Centro ficticio en Zaragoza</li>
            <li>${I.clock}L–V 9:00–20:30 · S 10:00–14:00</li>
            <li>${I.leaf}Cancelación gratuita hasta 24 h antes</li>
          </ul>
        </div>
        <div class="hero-team">${PROS.map(p => `<span class="ht">${proAvatar(p.id, 'pav-lg')}<small>${p.name.split(' ')[0]}</small></span>`).join('')}</div>
      </section>
      ${stepper()}
      <h2 class="c-h2">¿Qué necesitas?</h2>
      <div class="svc-grid">${SERVICES.map(s => `
        <button type="button" class="svc ${b.service === s.id ? 'on' : ''}" data-act="pick-svc" data-id="${s.id}" style="--c:${s.color}">
          <span class="svc-top"><strong>${s.name}</strong><span class="svc-price">${euro(s.price)}</span></span>
          <span class="svc-desc">${s.desc}</span>
          <span class="svc-meta">${I.clock}${s.dur} min<span class="svc-pros">${s.pros.map(p => proAvatar(p, 'pav-xs')).join('')}</span></span>
        </button>`).join('')}</div>`;
    }
    if (ui.step === 2) {
      const s = SV[b.service];
      const days = bookingDays();
      if (!b.date) b.date = days.find(ds => slotsFor(s.id, b.pro, ds, b.rescheduling).length) || days[0];
      const slots = slotsFor(s.id, b.pro, b.date, b.rescheduling);
      const group = (label, list) => list.length ? `<div class="slot-group"><p class="slot-label">${label}</p><div class="slots">${list.map(x => `<button type="button" class="slot ${b.start === x.t ? 'on' : ''}" data-act="pick-slot" data-t="${x.t}" data-pro="${x.pro}">${tm(x.t)}</button>`).join('')}</div></div>` : '';
      return `
      <button type="button" class="back-link" data-act="to-step" data-step="1">${I.chevL}Cambiar servicio</button>
      ${stepper()}
      <div class="c-split">
        <section class="c-card">
          <h2 class="c-h2 tight">Elige día y hora</h2>
          <div class="pro-pick">
            <button type="button" class="chip ${b.pro === 'any' ? 'on' : ''}" data-act="pick-pro" data-pro="any">Me da igual</button>
            ${s.pros.map(p => `<button type="button" class="chip ${b.pro === p ? 'on' : ''}" data-act="pick-pro" data-pro="${p}">${proAvatar(p, 'pav-xs')}${PR[p].name}</button>`).join('')}
          </div>
          <div class="days" role="listbox" aria-label="Día">${days.map(ds => {
            const d = fromISO(ds), n = slotsFor(s.id, b.pro, ds, b.rescheduling).length;
            return `<button type="button" class="day ${b.date === ds ? 'on' : ''} ${n ? '' : 'full'}" data-act="pick-day" data-ds="${ds}" ${isOpen(d) ? '' : 'disabled'}>
              <small>${d.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '')}</small><strong>${d.getDate()}</strong>
              <em>${!isOpen(d) ? 'Cerrado' : n ? `${n} huecos` : 'Completo'}</em></button>`;
          }).join('')}</div>
          <p class="day-title">${cap(fmtDay(b.date))}</p>
          ${slots.length ? group('Mañana', slots.filter(x => x.t < 840)) + group('Tarde', slots.filter(x => x.t >= 840))
            : emptyBox(I.cal, isOpen(fromISO(b.date)) ? 'No quedan huecos este día. Prueba con otro día o con otro profesional.' : 'Ese día el centro está cerrado.')}
        </section>
        ${summaryCard(true)}
      </div>`;
    }
    if (ui.step === 3) {
      return `
      <button type="button" class="back-link" data-act="to-step" data-step="2">${I.chevL}Cambiar día u hora</button>
      ${stepper()}
      <div class="c-split">
        <form class="c-card c-form" id="bk-form" novalidate>
          <h2 class="c-h2 tight">Tus datos</h2>
          <p class="muted small">Los hemos rellenado con un cliente de ejemplo. Puedes cambiarlos.</p>
          <label>Nombre y apellidos<input name="name" value="${esc(b.name)}" required autocomplete="off"></label>
          <div class="row2">
            <label>Teléfono<input name="phone" value="${esc(b.phone)}" required autocomplete="off"></label>
            <label>Email<input name="email" type="email" value="${esc(b.email)}" required autocomplete="off"></label>
          </div>
          <label><span>¿Algo que debamos saber? <span class="opt">(opcional)</span></span><textarea name="note" rows="2" maxlength="200" placeholder="Por ejemplo: dolor en el hombro derecho">${esc(b.note)}</textarea></label>
          <label class="check"><input type="checkbox" name="consent" ${b.consent ? 'checked' : ''}><span>Acepto que Ondina use mis datos para gestionar la cita (demo).</span></label>
          <p class="form-err" id="bk-err" hidden></p>
          <button type="submit" class="btn btn-primary btn-lg">${b.rescheduling ? 'Confirmar el cambio' : 'Confirmar reserva'}</button>
        </form>
        ${summaryCard(false)}
      </div>`;
    }
    // Paso 4: confirmación
    const a = S.appts.find(x => x.id === ui.lastId);
    if (!a) { ui.step = 1; return clientBook(); }
    const s = SV[a.service];
    const rem = reminderInfo(a);
    return `
    ${stepper()}
    <section class="done-wrap">
      <div class="c-card done-card">
        <div class="done-check">${I.check}</div>
        <h1>${a.changed ? '¡Cita cambiada!' : '¡Cita confirmada!'}</h1>
        <p class="muted">Te esperamos, ${esc(a.client.name.split(' ')[0])}. Te hemos enviado los detalles a <strong>${esc(a.client.email)}</strong>.</p>
        <dl class="done-dl">
          <div><dt>Servicio</dt><dd>${svcDot(s.id)}${s.name}</dd></div>
          <div><dt>Profesional</dt><dd>${PR[a.pro].name}</dd></div>
          <div><dt>Cuándo</dt><dd>${cap(fmtDay(a.date))}, ${tm(a.start)}</dd></div>
          <div><dt>Precio</dt><dd>${euro(s.price)} · pago en el centro</dd></div>
        </dl>
        <p class="done-rem">${I.bell}${rem.text}</p>
        <div class="done-actions">
          <button type="button" class="btn btn-soft" data-act="ics" data-id="${a.id}">${I.download}Añadir a mi calendario</button>
          <button type="button" class="btn btn-ghost" data-act="cview" data-v="mine">Ver mis citas</button>
        </div>
      </div>
      <div class="done-side">
        <p class="kicker">Así le llega el email al cliente</p>
        ${emailPreview(a)}
        <div class="next-cta">
          <p><strong>¿Y en el negocio?</strong> La cita ya está en la agenda de ${PR[a.pro].name.split(' ')[0]}, marcada como reserva online.</p>
          <button type="button" class="btn btn-dark" data-act="switch">Ver cómo le llega al negocio ${I.arrow}</button>
        </div>
      </div>
    </section>`;
  }

  function emailPreview(a) {
    const s = SV[a.service];
    return `<div class="email">
      <div class="email-head">
        <p><span>De</span>Ondina Fisio &amp; Pilates &lt;citas@ondina.example&gt;</p>
        <p><span>Para</span>${esc(a.client.email)}</p>
        <p class="email-subj">Tu cita está confirmada: ${fmtDay(a.date, { weekday: 'long', day: 'numeric', month: 'long' })} a las ${tm(a.start)}</p>
      </div>
      <div class="email-body">
        <div class="email-logo">${LOGO}<strong>Ondina</strong></div>
        <p>Hola, ${esc(a.client.name.split(' ')[0])}:</p>
        <p>Tu cita de <strong>${s.name.toLowerCase()}</strong> con ${PR[a.pro].name} está confirmada.</p>
        <div class="email-box"><strong>${cap(fmtDay(a.date))}</strong><span>${tm(a.start)} – ${tm(a.start + s.dur)}</span></div>
        <p class="email-small">Te enviaremos un recordatorio 24 horas antes. Si no puedes venir, cámbiala o cancélala desde aquí:</p>
        <span class="email-btn">Gestionar mi cita</span>
      </div>
    </div>`;
  }

  function clientMine() {
    const T = todayStr();
    const mine = S.appts.filter(a => a.client.email === ME.email).sort((a, b) => (a.date + tm(a.start)).localeCompare(b.date + tm(b.start)));
    const isFuture = a => a.date > T || (a.date === T && a.start >= nowMin());
    const up = mine.filter(a => a.status === 'confirmed' && isFuture(a));
    const past = mine.filter(a => !up.includes(a)).reverse();
    const card = (a, future) => {
      const s = SV[a.service], d = fromISO(a.date);
      const asking = ui.cancelAsk === a.id;
      return `<article class="c-card appt ${future ? '' : 'past'}">
        <div class="appt-date"><small>${d.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '')}</small><strong>${d.getDate()}</strong><small>${d.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '')}</small></div>
        <div class="appt-main">
          <p class="appt-svc">${svcDot(s.id)}${s.name}</p>
          <p class="muted">${tm(a.start)} – ${tm(a.start + s.dur)} · ${PR[a.pro].name}</p>
          ${future ? `<p class="appt-rem">${I.bell}${reminderInfo(a).text}</p>` : `<p>${statusTag(a.status)}</p>`}
        </div>
        ${future ? (asking ? `
          <div class="appt-actions ask"><span>¿Cancelar esta cita?</span>
            <button type="button" class="btn btn-danger btn-sm" data-act="c-cancel" data-id="${a.id}">Sí, cancelar</button>
            <button type="button" class="btn btn-ghost btn-sm" data-act="c-cancel-ask" data-id="">No</button></div>` : `
          <div class="appt-actions">
            <button type="button" class="btn btn-soft btn-sm" data-act="c-move" data-id="${a.id}">Cambiar</button>
            <button type="button" class="btn btn-ghost btn-sm" data-act="c-cancel-ask" data-id="${a.id}">Cancelar</button>
            <button type="button" class="icon-btn" data-act="ics" data-id="${a.id}" title="Añadir a mi calendario" aria-label="Añadir a mi calendario">${I.download}</button>
          </div>`) : ''}
      </article>`;
    };
    return `
      <div class="mine-head">
        <div><p class="kicker">Hola, Carmen</p><h1 class="c-h1">Mis citas</h1></div>
        <button type="button" class="btn btn-primary" data-act="cview" data-v="book">${I.plus}Nueva cita</button>
      </div>
      <h2 class="c-h2">Próximas</h2>
      ${up.length ? `<div class="appt-list">${up.map(a => card(a, true)).join('')}</div>` : `<div class="c-card">${emptyBox(I.cal, 'No tienes citas próximas.')}</div>`}
      ${past.length ? `<h2 class="c-h2">Anteriores</h2><div class="appt-list">${past.map(a => card(a, false)).join('')}</div>` : ''}`;
  }

  /* ---------- Negocio ---------- */
  const BNAV = [
    { id: 'agenda', label: 'Agenda', icon: I.cal },
    { id: 'reservas', label: 'Reservas', icon: I.list },
    { id: 'clientes', label: 'Clientes', icon: I.users },
    { id: 'ajustes', label: 'Ajustes', icon: I.gear },
  ];

  function bizShell() {
    const newCount = S.appts.filter(a => a.isNew).length;
    return `
    <header class="b-header">
      <div class="b-header-in">
        <div class="brand">${LOGO}<span><strong>Ondina</strong><small>Panel del centro</small></span></div>
        <nav class="b-nav" aria-label="Secciones">${BNAV.map(n => `<button type="button" class="${ui.view === n.id ? 'on' : ''}" data-act="bview" data-v="${n.id}" ${ui.view === n.id ? 'aria-current="page"' : ''}>${n.icon}<span>${n.label}</span>${n.id === 'reservas' && newCount ? `<i class="nbadge">${newCount}</i>` : ''}</button>`).join('')}</nav>
        <div class="b-user"><span class="pav" style="--c:#2f3a32">RC</span><span class="hide-md"><strong>Recepción</strong><small>Ondina</small></span></div>
      </div>
    </header>
    <main class="b-main">${({ agenda: vAgenda, reservas: vReservas, clientes: vClientes, ajustes: vAjustes })[ui.view]()}</main>
    ${ui.drawer ? drawer() : ''}`;
  }

  function vAgenda() {
    if (!ui.date) ui.date = todayStr();
    const ds = ui.date, d = fromISO(ds), T = todayStr();
    const list = dayAppts(ds);
    const open = isOpen(d);
    // KPIs
    const capacity = PROS.reduce((acc, p) => acc + proHours(p.id, d).reduce((x, [a, b]) => x + b - a, 0), 0);
    const booked = list.reduce((x, a) => x + a.dur, 0);
    const income = list.filter(a => a.status !== 'noshow').reduce((x, a) => x + SV[a.service].price, 0);
    const online = list.filter(a => a.source === 'web').length;
    // Semana
    const monday = addDays(d, -((d.getDay() + 6) % 7));
    const week = [0, 1, 2, 3, 4, 5].map(i => { const x = addDays(monday, i), xs = iso(x); return { xs, x, n: dayAppts(xs).length, open: isOpen(x) }; });
    // Rejilla
    const hours = [];
    for (let m = DAY_START; m <= DAY_END; m += 30) hours.push(m);
    const cols = PROS.map(p => {
      const blocks = proHours(p.id, d);
      const off = [];
      let cur = DAY_START;
      for (const [a, b] of blocks) { if (a > cur) off.push([cur, a]); cur = b; }
      if (cur < DAY_END) off.push([cur, DAY_END]);
      const items = list.filter(a => a.pro === p.id).map(a => {
        const s = SV[a.service];
        const short = a.dur < 40;
        return `<button type="button" class="ag-appt st-${a.status} ${a.isNew ? 'is-new' : ''} ${short ? 'short' : ''}" data-act="open" data-id="${a.id}"
          style="top:${(a.start - DAY_START) * PX}px;height:${a.dur * PX - 3}px;--c:${s.color}">
          <span class="ag-time">${tm(a.start)}${a.isNew ? '<i class="new-pill">Nueva</i>' : ''}${a.source === 'web' ? `<i class="ag-web" title="Reserva online">${I.globe}</i>` : ''}</span>
          <strong>${esc(a.client.name)}</strong>
          ${short ? '' : `<span class="ag-svc">${s.name}</span>`}
          ${a.status === 'done' ? `<i class="ag-state">${I.check}</i>` : a.status === 'noshow' ? `<i class="ag-state bad">${I.x}</i>` : ''}
        </button>`;
      }).join('');
      return `<div class="ag-col" data-pro="${p.id}" style="height:${(DAY_END - DAY_START) * PX}px">
        ${off.map(([a, b]) => `<div class="ag-off" style="top:${(a - DAY_START) * PX}px;height:${(b - a) * PX}px"><span>${b - a >= 60 ? (blocks.length ? 'Fuera de horario' : 'No trabaja') : ''}</span></div>`).join('')}
        ${items}
      </div>`;
    }).join('');
    return `
    <div class="ag-top">
      <div class="ag-title">
        <h1 class="b-h1">${cap(fmtDay(ds))}</h1>
        <div class="ag-nav">
          <button type="button" class="icon-btn" data-act="day" data-delta="-1" aria-label="Día anterior">${I.chevL}</button>
          <button type="button" class="btn btn-ghost btn-sm" data-act="day" data-delta="0" ${ds === T ? 'disabled' : ''}>Hoy</button>
          <button type="button" class="icon-btn" data-act="day" data-delta="1" aria-label="Día siguiente">${I.chevR}</button>
        </div>
      </div>
      <div class="week">${week.map(w => `<button type="button" class="wk ${w.xs === ds ? 'on' : ''} ${w.xs === T ? 'today' : ''}" data-act="goto" data-ds="${w.xs}">
        <small>${w.x.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '')}</small><strong>${w.x.getDate()}</strong><em>${w.open ? `${w.n} citas` : 'Cerrado'}</em></button>`).join('')}</div>
    </div>
    <div class="kpis">
      <div class="kpi"><p>Citas</p><strong>${list.length}</strong><small>${list.filter(a => a.status === 'done').length} atendidas</small></div>
      <div class="kpi"><p>Ocupación</p><strong>${capacity ? Math.round(booked / capacity * 100) : 0}%</strong><span class="meter"><i style="width:${capacity ? Math.round(booked / capacity * 100) : 0}%"></i></span></div>
      <div class="kpi"><p>Ingresos previstos</p><strong>${euro(income)}</strong><small>sin comisiones de plataforma</small></div>
      <div class="kpi"><p>Reservadas online</p><strong>${online}</strong><small>${list.length ? Math.round(online / list.length * 100) : 0}% del día</small></div>
    </div>
    ${open ? `
    <section class="b-card agenda">
      <div class="ag-scroll"><div class="ag-inner">
      <div class="ag-head"><span class="ag-gutter"></span>${PROS.map(p => `<div class="ag-pro">${proAvatar(p.id)}<span><strong>${p.name}</strong><small>${list.filter(a => a.pro === p.id).length} citas · ${proHours(p.id, d).length ? proHours(p.id, d).map(([a, b]) => `${tm(a)}–${tm(b)}`).join(', ') : 'libra'}</small></span></div>`).join('')}</div>
        <div class="ag-grid">
          <div class="ag-hours" style="height:${(DAY_END - DAY_START) * PX}px">${hours.map(m => `<span style="top:${(m - DAY_START) * PX}px">${m % 60 ? '' : tm(m)}</span>`).join('')}</div>
          <div class="ag-cols" style="--rows:${(DAY_END - DAY_START) / 30};--row:${30 * PX}px">${cols}${ds === T ? '<div class="now-line" data-now><span></span></div>' : ''}</div>
        </div>
      </div></div>
      <p class="ag-hint">${I.plus}Pulsa un hueco libre para apuntar una cita por teléfono · Pulsa una cita para ver el detalle</p>
    </section>` : `<section class="b-card">${emptyBox(I.leaf, 'El centro está cerrado este día.')}</section>`}`;
  }

  function vReservas() {
    const T = todayStr(), nm = nowMin();
    const isFuture = a => a.date > T || (a.date === T && a.start + a.dur >= nm);
    const filters = {
      upcoming: ['Próximas', a => a.status === 'confirmed' && isFuture(a)],
      online: ['Online', a => a.source === 'web' && isFuture(a) && a.status === 'confirmed'],
      today: ['Hoy', a => a.date === T],
      cancelled: ['Canceladas y faltas', a => a.status === 'cancelled' || a.status === 'noshow'],
    };
    const f = filters[ui.filter];
    const rows = S.appts.filter(f[1]).sort((a, b) => (a.date + tm(a.start)).localeCompare(b.date + tm(b.start)));
    const shown = ui.filter === 'cancelled' ? rows.reverse().slice(0, 40) : rows.slice(0, 60);
    const newOnes = S.appts.filter(a => a.isNew);
    return `
    <div class="b-titlebar">
      <div><h1 class="b-h1">Reservas</h1><p class="muted">Todas las citas, vengan de la web, del teléfono o del mostrador.</p></div>
      <button type="button" class="btn btn-primary" data-act="new-appt">${I.plus}Nueva cita</button>
    </div>
    ${newOnes.length ? `<div class="banner-new">${I.spark}<span><strong>${newOnes.length} ${newOnes.length === 1 ? 'reserva nueva' : 'reservas nuevas'} desde la web</strong> desde la última vez que entraste. Están resaltadas en la agenda.</span><button type="button" class="btn btn-ghost btn-sm" data-act="mark-seen">Marcar como vistas</button></div>` : ''}
    <div class="seg">${Object.entries(filters).map(([k, [label, fn]]) => `<button type="button" class="${ui.filter === k ? 'on' : ''}" data-act="filter" data-f="${k}">${label}<span>${S.appts.filter(fn).length}</span></button>`).join('')}</div>
    <section class="b-card flush">
      <div class="table-wrap"><table class="tbl">
        <thead><tr><th>Cuándo</th><th>Cliente</th><th>Servicio</th><th>Profesional</th><th>Origen</th><th>Recordatorio</th><th>Estado</th></tr></thead>
        <tbody>${shown.map(a => {
          const rem = reminderInfo(a);
          return `<tr class="${a.isNew ? 'is-new' : ''}" data-act="open" data-id="${a.id}" tabindex="0">
            <td><strong>${cap(fmtShort(a.date))}</strong><small>${tm(a.start)}</small></td>
            <td><strong>${esc(a.client.name)}</strong><small>${esc(a.client.phone)}</small></td>
            <td>${svcDot(a.service)}${SV[a.service].name}</td>
            <td>${PR[a.pro].name}</td>
            <td>${sourceTag(a.source)}${a.isNew ? '<i class="new-pill">Nueva</i>' : ''}</td>
            <td class="small ${rem && rem.sent ? 'ok-text' : 'muted'}">${rem ? (rem.sent ? 'Enviado' : rem.off ? 'Desactivado' : 'Programado') : '—'}</td>
            <td>${statusTag(a.status)}</td></tr>`;
        }).join('') || `<tr><td colspan="7">${emptyBox(I.list, 'No hay reservas con este filtro.')}</td></tr>`}</tbody>
      </table></div>
    </section>`;
  }

  function clientRows() {
    const map = new Map();
    for (const a of S.appts) if (!map.has(a.client.email)) map.set(a.client.email, a.client);
    const q = slug(ui.search.trim());
    return [...map.values()].filter(c => !q || slug(c.name).includes(q) || c.phone.replace(/\s/g, '').includes(q.replace(/\s/g, '')))
      .map(c => ({ c, st: clientStats(c.email) })).sort((a, b) => a.c.name.localeCompare(b.c.name, 'es'));
  }
  const clientRowsHtml = () => {
    const rows = clientRows();
    return rows.map(({ c, st }) => `<tr>
      <td><span class="cl"><span class="cav">${initials(c.name)}</span><span><strong>${esc(c.name)}</strong><small>${esc(c.email)}</small></span></span></td>
      <td>${esc(c.phone)}</td>
      <td class="num">${st.visits}</td>
      <td>${st.last ? cap(fmtShort(st.last.date)) : '—'}</td>
      <td>${st.next ? `${cap(fmtShort(st.next.date))}, ${tm(st.next.start)}` : '<span class="muted">Sin cita</span>'}</td>
      <td>${st.noshow ? `<span class="tag st-bad">${st.noshow} ${st.noshow === 1 ? 'falta' : 'faltas'}</span>` : ''}${c.email === ME.email ? '<span class="tag src-web">Tú (demo)</span>' : ''}</td>
    </tr>`).join('') || `<tr><td colspan="6">${emptyBox(I.search, 'Ningún cliente coincide con la búsqueda.')}</td></tr>`;
  };

  function vClientes() {
    return `
    <div class="b-titlebar">
      <div><h1 class="b-h1">Clientes</h1><p class="muted">Se crean solos con cada reserva. Su historial, siempre a mano.</p></div>
      <label class="search">${I.search}<input type="search" id="cl-search" placeholder="Buscar por nombre o teléfono" value="${esc(ui.search)}" aria-label="Buscar cliente"></label>
    </div>
    <section class="b-card flush">
      <div class="table-wrap"><table class="tbl">
        <thead><tr><th>Cliente</th><th>Teléfono</th><th class="num">Visitas</th><th>Última visita</th><th>Próxima cita</th><th></th></tr></thead>
        <tbody id="cl-body">${clientRowsHtml()}</tbody>
      </table></div>
    </section>`;
  }

  function vAjustes() {
    const st = S.settings;
    const toggle = (key, title, text) => `<div class="setting"><span><strong>${title}</strong><small>${text}</small></span>
      <button type="button" class="switch ${st[key] ? 'on' : ''}" role="switch" aria-checked="${st[key]}" aria-label="${title}" data-act="toggle" data-key="${key}"><i></i></button></div>`;
    const days = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
    const sample = { client: ME, service: 's1', pro: 'p1', date: iso(addDays(new Date(), 2)), start: 630 };
    return `
    <div class="b-titlebar"><div><h1 class="b-h1">Ajustes</h1><p class="muted">Servicios, horarios y avisos. Todo configurable sin pagar módulos extra.</p></div></div>
    <div class="set-grid">
      <section class="b-card">
        <h2 class="b-h2">Servicios y precios</h2>
        <div class="table-wrap"><table class="tbl compact"><thead><tr><th>Servicio</th><th class="num">Duración</th><th class="num">Precio</th><th>Quién lo hace</th></tr></thead>
        <tbody>${SERVICES.map(s => `<tr><td>${svcDot(s.id)}${s.name}</td><td class="num">${s.dur} min</td><td class="num">${euro(s.price)}</td><td><span class="pros-inline">${s.pros.map(p => proAvatar(p, 'pav-xs')).join('')}</span></td></tr>`).join('')}</tbody></table></div>
      </section>
      <section class="b-card">
        <h2 class="b-h2">Horario del equipo</h2>
        <div class="table-wrap"><table class="tbl compact"><thead><tr><th></th>${PROS.map(p => `<th>${p.name.split(' ')[0]}</th>`).join('')}</tr></thead>
        <tbody>${days.map((dn, i) => { const d = new Date(2026, 0, 12 + i); return `<tr><td>${dn}</td>${PROS.map(p => { const h = proHours(p.id, d); return `<td class="small">${h.length ? h.map(([a, b]) => `${tm(a)}–${tm(b)}`).join('<br>') : '<span class="muted">Libra</span>'}</td>`; }).join('')}</tr>`; }).join('')}</tbody></table></div>
      </section>
      <section class="b-card">
        <h2 class="b-h2">Avisos a clientes</h2>
        ${toggle('confirmEmail', 'Email de confirmación', 'Se envía al momento de reservar, cambiar o cancelar.')}
        ${toggle('remEmail', 'Recordatorio 24 h antes', 'Reduce las citas a las que nadie se presenta.')}
        ${toggle('remSms', 'Recordatorio por SMS', 'Opcional. Coste del proveedor de SMS, sin margen.')}
        ${toggle('minNotice', 'Antelación mínima de 1 hora', 'Evita reservas online de última hora.')}
      </section>
      <section class="b-card">
        <h2 class="b-h2">Vista previa del email</h2>
        ${emailPreview(sample)}
      </section>
      <section class="b-card span2">
        <h2 class="b-h2">Pon el botón de reservar en tu web, Instagram o Google</h2>
        <p class="muted">Un enlace propio a tu página de reservas. Sin marcas de terceros ni comisiones por cita.</p>
        <div class="snippet"><code>&lt;a href="https://reservas.ondina.example" class="boton-reservar"&gt;Reservar cita&lt;/a&gt;</code>
          <button type="button" class="btn btn-soft btn-sm" data-act="copy">${I.copy}Copiar</button></div>
      </section>
    </div>`;
  }

  /* ---------- Panel lateral (detalle / nueva cita) ---------- */
  function drawer() {
    const dr = ui.drawer;
    let body = '';
    if (dr.type === 'appt') {
      const a = S.appts.find(x => x.id === dr.id);
      if (!a) { ui.drawer = null; return ''; }
      const s = SV[a.service], st = clientStats(a.client.email), rem = reminderInfo(a);
      const startAbs = absTime(a.date, a.start);
      const started = startAbs <= Date.now();
      let actions = '';
      if (a.status === 'confirmed') {
        if (ui.confirmCancel) {
          actions = `<div class="dr-ask"><p>¿Cancelar la cita de ${esc(a.client.name.split(' ')[0])}? Se le enviará un email y el hueco quedará libre.</p>
            <div class="row-btns"><button type="button" class="btn btn-danger" data-act="b-cancel" data-id="${a.id}">Sí, cancelar cita</button><button type="button" class="btn btn-ghost" data-act="b-cancel-ask" data-on="">Volver</button></div></div>`;
        } else {
          actions = `<div class="row-btns">
            ${started ? `<button type="button" class="btn btn-primary" data-act="set-status" data-id="${a.id}" data-st="done">${I.check}Marcar como atendida</button>
            <button type="button" class="btn btn-ghost" data-act="set-status" data-id="${a.id}" data-st="noshow">No se presentó</button>`
            : `<button type="button" class="btn btn-soft" data-act="remind" data-id="${a.id}">${I.bell}Enviar recordatorio ahora</button>`}
            <button type="button" class="btn btn-ghost danger-text" data-act="b-cancel-ask" data-on="1">Cancelar cita</button></div>`;
        }
      } else if (a.status === 'done' || a.status === 'noshow') {
        actions = `<div class="row-btns"><button type="button" class="btn btn-ghost" data-act="set-status" data-id="${a.id}" data-st="confirmed">Deshacer</button></div>`;
      }
      body = `
        <div class="dr-hero" style="--c:${s.color}">
          <p class="dr-kicker">${svcDot(s.id)}${s.name} · ${s.dur} min</p>
          <h2>${tm(a.start)} – ${tm(a.start + a.dur)}</h2>
          <p>${cap(fmtDay(a.date))} · ${PR[a.pro].name}</p>
          <p class="dr-tags">${statusTag(a.status)}${sourceTag(a.source)}${a.isNew ? '<i class="new-pill">Nueva</i>' : ''}</p>
        </div>
        <div class="dr-section">
          <p class="dr-label">Cliente</p>
          <p class="dr-client"><span class="cav lg">${initials(a.client.name)}</span><span><strong>${esc(a.client.name)}</strong><small>${st.visits} ${st.visits === 1 ? 'visita' : 'visitas'}${st.noshow ? ` · ${st.noshow} ${st.noshow === 1 ? 'falta' : 'faltas'}` : ''}</small></span></p>
          <p class="dr-line">${I.phone}${esc(a.client.phone)}</p>
          <p class="dr-line">${I.mail}${esc(a.client.email)}</p>
          ${a.note ? `<p class="dr-note">“${esc(a.note)}”</p>` : ''}
        </div>
        <div class="dr-section">
          <p class="dr-label">Detalles</p>
          <p class="dr-line">${I.globe}${a.source === 'web' ? `Reservada online el ${fmtStamp(a.createdAt)}` : `Apuntada por ${a.source} el ${fmtStamp(a.createdAt)}`}</p>
          ${rem ? `<p class="dr-line ${rem.sent ? 'ok-text' : ''}">${I.bell}${rem.text}</p>` : ''}
          <p class="dr-line">${I.spark}${euro(s.price)} · pago en el centro</p>
          ${a.cancelledBy ? `<p class="dr-line">${I.x}Cancelada por ${a.cancelledBy === 'cliente' ? 'el cliente' : 'el centro'}</p>` : ''}
        </div>
        ${actions ? `<div class="dr-actions">${actions}</div>` : ''}`;
    } else {
      const n = dr;
      const pro = n.pro;
      const svcs = SERVICES.filter(s => s.pros.includes(pro));
      if (!svcs.some(s => s.id === n.service)) n.service = svcs[0].id;
      const dur = SV[n.service].dur;
      const starts = [];
      for (let t = DAY_START; t + dur <= DAY_END; t += 15) if (proFree(pro, n.date, t, dur)) starts.push(t);
      if (!starts.includes(n.start)) n.start = starts.find(t => t >= (n.start || 0)) ?? starts[0] ?? null;
      body = `
        <div class="dr-hero plain"><p class="dr-kicker">${I.phone}Cita por teléfono o en recepción</p><h2>Nueva cita</h2><p>${cap(fmtDay(n.date))}</p></div>
        <form class="dr-form" id="new-form" novalidate>
          <label>Profesional<select name="pro" data-nf="pro">${PROS.filter(p => proHours(p.id, fromISO(n.date)).length).map(p => `<option value="${p.id}" ${p.id === pro ? 'selected' : ''}>${p.name}</option>`).join('')}</select></label>
          <label>Servicio<select name="service" data-nf="service">${svcs.map(s => `<option value="${s.id}" ${s.id === n.service ? 'selected' : ''}>${s.name} · ${s.dur} min · ${euro(s.price)}</option>`).join('')}</select></label>
          <label>Hora<select name="start" data-nf="start">${starts.length ? starts.map(t => `<option value="${t}" ${t === n.start ? 'selected' : ''}>${tm(t)} – ${tm(t + dur)}</option>`).join('') : '<option>No quedan huecos</option>'}</select></label>
          <label>Nombre del cliente<input name="name" value="${esc(n.name || '')}" placeholder="Por ejemplo: Marta Ortiz" autocomplete="off"></label>
          <div class="row2">
            <label>Teléfono<input name="phone" value="${esc(n.phone || '')}" placeholder="600 000 000" autocomplete="off"></label>
            <label>Origen<select name="source"><option value="teléfono">Teléfono</option><option value="recepción">Recepción</option></select></label>
          </div>
          <label><span>Nota <span class="opt">(opcional)</span></span><input name="note" value="${esc(n.note || '')}" autocomplete="off"></label>
          <p class="form-err" id="new-err" hidden></p>
          <button type="submit" class="btn btn-primary btn-block" ${starts.length ? '' : 'disabled'}>${I.check}Guardar cita</button>
          <p class="muted small">El cliente recibirá el email de confirmación si deja su correo más adelante.</p>
        </form>`;
    }
    return `<div class="dr-backdrop" data-act="close-drawer"></div>
      <aside class="drawer" role="dialog" aria-modal="true" aria-label="${dr.type === 'appt' ? 'Detalle de la cita' : 'Nueva cita'}">
        <button type="button" class="icon-btn dr-close" data-act="close-drawer" aria-label="Cerrar">${I.x}</button>
        ${body}
      </aside>`;
  }

  function readNewForm() {
    const f = document.getElementById('new-form');
    if (!f || !ui.drawer || ui.drawer.type !== 'new') return;
    Object.assign(ui.drawer, { name: f.name.value, phone: f.phone.value, note: f.note.value });
  }

  /* ---------- Acciones ---------- */
  function toast(msg, kind = 'info', long) {
    let box = document.querySelector('.toasts');
    if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const t = document.createElement('div');
    t.className = `toast t-${kind}`;
    t.innerHTML = `<span class="t-ico">${kind === 'new' ? I.spark : kind === 'ok' ? I.check : kind === 'warn' ? I.x : I.bell}</span><span>${esc(msg)}</span>`;
    box.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, long ? 6500 : 3800);
  }

  function downloadIcs(a) {
    const s = SV[a.service];
    const stamp = (ds, m) => `${ds.replace(/-/g, '')}T${pad(Math.floor(m / 60))}${pad(m % 60)}00`;
    const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ondina demo//ES', 'BEGIN:VEVENT', `UID:${a.id}-${Date.now()}@ondina.example`, `DTSTAMP:${now}`,
      `DTSTART:${stamp(a.date, a.start)}`, `DTEND:${stamp(a.date, a.start + a.dur)}`, `SUMMARY:${s.name} en Ondina`,
      `DESCRIPTION:Con ${PR[a.pro].name}. Cita de demostración (Sisa Software).`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const el = Object.assign(document.createElement('a'), { href: url, download: 'cita-ondina.ics' });
    document.body.appendChild(el); el.click(); el.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('Descargado cita-ondina.ics. Ábrelo para añadirla a tu calendario.', 'ok');
  }

  function notifyBusiness(text, date, kind) { S.notices.push({ text, date, kind }); }

  document.addEventListener('click', e => {
    // Hueco libre de la agenda
    const col = e.target.closest('.ag-col');
    if (col && !e.target.closest('.ag-appt')) {
      const rect = col.getBoundingClientRect();
      const m = DAY_START + Math.floor((e.clientY - rect.top) / PX / 15) * 15;
      const pro = col.dataset.pro;
      const d = fromISO(ui.date);
      if (!proHours(pro, d).some(([a, b]) => m >= a && m < b)) { toast(`${PR[pro].name.split(' ')[0]} no trabaja a esa hora`, 'info'); return; }
      if (ui.date < todayStr() || (ui.date === todayStr() && m < nowMin())) { toast('Esa hora ya ha pasado', 'info'); return; }
      ui.drawer = { type: 'new', pro, date: ui.date, start: m, service: null };
      ui.confirmCancel = false;
      render();
      return;
    }
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const id = t.dataset.id;
    const act = t.dataset.act;
    switch (act) {
      case 'enter': enter(t.dataset.role); break;
      case 'switch': enter(S.role === 'client' ? 'business' : 'client', true); break;
      case 'reset': {
        const role = S.role;
        S = seed(); S.role = role; Object.assign(ME, DEFAULT_ME);
        Object.assign(ui, { step: 1, bk: newBooking(), lastId: null, cancelAsk: null, drawer: null, date: todayStr(), filter: 'upcoming', search: '', scrollAgenda: true, cview: 'book' });
        save(); render(); toast('Demo reiniciada con los datos de ejemplo', 'info');
        break;
      }
      // Cliente
      case 'cview': ui.cview = t.dataset.v; ui.cancelAsk = null; if (ui.cview === 'book' && ui.step === 4) { ui.step = 1; ui.bk = newBooking(); } render(); window.scrollTo(0, 0); break;
      case 'pick-svc': ui.bk.service = id; ui.bk.date = null; ui.bk.start = null; ui.bk.chosenPro = null; if (!SV[id].pros.includes(ui.bk.pro)) ui.bk.pro = 'any'; ui.step = 2; render(); window.scrollTo(0, 0); break;
      case 'pick-pro': ui.bk.pro = t.dataset.pro; ui.bk.start = null; ui.bk.chosenPro = null; render(); break;
      case 'pick-day': ui.bk.date = t.dataset.ds; ui.bk.start = null; ui.bk.chosenPro = null; render(); break;
      case 'pick-slot': ui.bk.start = +t.dataset.t; ui.bk.chosenPro = t.dataset.pro; render(); if (innerWidth < 900) document.querySelector('.summary')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); break;
      case 'to-step': {
        const st = +t.dataset.step;
        if (st === 3 && ui.bk.start == null) return;
        ui.step = st; render(); window.scrollTo(0, 0); break;
      }
      case 'ics': { const a = S.appts.find(x => x.id === id); if (a) downloadIcs(a); break; }
      case 'c-cancel-ask': ui.cancelAsk = id || null; render(); break;
      case 'c-cancel': {
        const a = S.appts.find(x => x.id === id);
        a.status = 'cancelled'; a.cancelledBy = 'cliente'; a.isNew = false;
        notifyBusiness(`${a.client.name} ha cancelado su cita del ${fmtShort(a.date)} a las ${tm(a.start)}. El hueco vuelve a estar libre.`, a.date, 'warn');
        ui.cancelAsk = null; save(); render(); toast('Cita cancelada. Te hemos enviado un email de confirmación.', 'ok');
        break;
      }
      case 'c-move': {
        const a = S.appts.find(x => x.id === id);
        ui.bk = newBooking({ service: a.service, pro: a.pro, rescheduling: a.id, note: a.note });
        ui.step = 2; ui.cview = 'book'; render(); window.scrollTo(0, 0);
        break;
      }
      // Negocio
      case 'bview': ui.view = t.dataset.v; ui.drawer = null; if (ui.view === 'agenda') ui.scrollAgenda = true; render(); window.scrollTo(0, 0); break;
      case 'day': {
        ui.date = +t.dataset.delta === 0 ? todayStr() : iso(addDays(fromISO(ui.date), +t.dataset.delta));
        ui.scrollAgenda = true; render(); break;
      }
      case 'goto': ui.date = t.dataset.ds; ui.scrollAgenda = true; render(); break;
      case 'open': {
        const a = S.appts.find(x => x.id === id);
        ui.drawer = { type: 'appt', id }; ui.confirmCancel = false;
        if (a && a.isNew) { a.isNew = false; save(); }
        render(); break;
      }
      case 'close-drawer': ui.drawer = null; render(); break;
      case 'new-appt': {
        const T = todayStr();
        let ds = T;
        for (let i = 0; i < 14 && !isOpen(fromISO(ds)); i++) ds = iso(addDays(fromISO(ds), 1));
        const pro = PROS.find(p => proHours(p.id, fromISO(ds)).length).id;
        ui.drawer = { type: 'new', pro, date: ds, start: ds === T ? Math.ceil((nowMin() + 15) / 15) * 15 : DAY_START, service: null };
        render(); break;
      }
      case 'set-status': {
        const a = S.appts.find(x => x.id === id);
        a.status = t.dataset.st; save(); render();
        toast({ done: 'Cita marcada como atendida', noshow: 'Marcada como no presentada. Queda en su ficha.', confirmed: 'Cambio deshecho' }[a.status], a.status === 'noshow' ? 'warn' : 'ok');
        break;
      }
      case 'remind': {
        const a = S.appts.find(x => x.id === id);
        a.manualReminder = Date.now(); save(); render();
        toast(`Recordatorio enviado a ${a.client.email}`, 'ok');
        break;
      }
      case 'b-cancel-ask': ui.confirmCancel = !!t.dataset.on; render(); break;
      case 'b-cancel': {
        const a = S.appts.find(x => x.id === id);
        a.status = 'cancelled'; a.cancelledBy = 'centro'; a.isNew = false;
        ui.drawer = null; ui.confirmCancel = false; save(); render();
        toast(`Cita cancelada. ${a.client.name.split(' ')[0]} recibirá un email.`, 'warn');
        break;
      }
      case 'filter': ui.filter = t.dataset.f; render(); break;
      case 'mark-seen': S.appts.forEach(a => { a.isNew = false; }); save(); render(); break;
      case 'toggle': S.settings[t.dataset.key] = !S.settings[t.dataset.key]; save(); render(); break;
      case 'copy': {
        const text = '<a href="https://reservas.ondina.example" class="boton-reservar">Reservar cita</a>';
        (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast('Código copiado', 'ok'), () => toast('No se ha podido copiar', 'info'));
        break;
      }
    }
  });

  // Teclado en filas de tabla
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && ui.drawer) { ui.drawer = null; render(); }
    if (e.key === 'Enter' && e.target.matches('tr[data-act]')) e.target.click();
  });

  document.addEventListener('change', e => {
    const k = e.target.dataset && e.target.dataset.nf;
    if (k && ui.drawer && ui.drawer.type === 'new') {
      readNewForm();
      ui.drawer[k] = k === 'start' ? +e.target.value : e.target.value;
      render();
    }
  });

  document.addEventListener('input', e => {
    if (e.target.id === 'cl-search') {
      ui.search = e.target.value;
      document.getElementById('cl-body').innerHTML = clientRowsHtml();
    }
    if (e.target.closest('#bk-form')) {
      const f = e.target.form;
      Object.assign(ui.bk, { name: f.name.value, phone: f.phone.value, email: f.email.value, note: f.note.value, consent: f.consent.checked });
    }
  });

  document.addEventListener('submit', e => {
    e.preventDefault();
    if (e.target.id === 'bk-form') {
      const f = e.target, b = ui.bk, err = document.getElementById('bk-err');
      Object.assign(b, { name: f.name.value.trim(), phone: f.phone.value.trim(), email: f.email.value.trim(), note: f.note.value.trim(), consent: f.consent.checked });
      const problem = !b.name ? 'Escribe tu nombre.' : !b.phone ? 'Escribe un teléfono de contacto.' : !/^\S+@\S+\.\S+$/.test(b.email) ? 'Revisa el email.' : !b.consent ? 'Tienes que aceptar el uso de tus datos para reservar.' : '';
      if (problem) { err.textContent = problem; err.hidden = false; return; }
      const s = SV[b.service];
      if (!proFree(b.chosenPro, b.date, b.start, s.dur, b.rescheduling)) {
        err.textContent = 'Vaya, ese hueco acaba de ocuparse. Elige otra hora.'; err.hidden = false; return;
      }
      let a;
      if (b.rescheduling) {
        a = S.appts.find(x => x.id === b.rescheduling);
        const before = `${fmtShort(a.date)} ${tm(a.start)}`;
        Object.assign(a, { pro: b.chosenPro, date: b.date, start: b.start, dur: s.dur, note: b.note, isNew: true, changed: true, manualReminder: null });
        notifyBusiness(`${a.client.name} ha cambiado su cita del ${before} al ${fmtShort(a.date)} a las ${tm(a.start)}`, a.date, 'new');
      } else {
        a = { id: 'a' + S.nextId++, pro: b.chosenPro, service: s.id, date: b.date, start: b.start, dur: s.dur,
          client: { name: b.name, phone: b.phone, email: b.email }, status: 'confirmed', source: 'web', note: b.note, createdAt: Date.now(), isNew: true };
        S.appts.push(a);
        notifyBusiness(`Nueva reserva online: ${a.client.name} · ${s.name} · ${fmtShort(a.date)} a las ${tm(a.start)}`, a.date, 'new');
      }
      ui.lastId = a.id; ui.step = 4; ui.bk = newBooking();
      // Si el visitante cambia sus datos, "Mis citas" sigue funcionando
      if (a.client.email !== ME.email) { ME.name = a.client.name; ME.phone = a.client.phone; ME.email = a.client.email; S.me = { ...ME }; }
      save(); render(); window.scrollTo(0, 0);
      return;
    }
    if (e.target.id === 'new-form') {
      const f = e.target, n = ui.drawer, err = document.getElementById('new-err');
      readNewForm();
      const name = f.name.value.trim();
      if (!name) { err.textContent = 'Escribe el nombre del cliente.'; err.hidden = false; return; }
      const s = SV[n.service];
      if (n.start == null || !proFree(n.pro, n.date, n.start, s.dur)) { err.textContent = 'Esa hora ya no está libre.'; err.hidden = false; return; }
      const known = [...S.appts].reverse().find(a => slug(a.client.name) === slug(name));
      const client = known ? { ...known.client } : { name, phone: f.phone.value.trim() || '—', email: `${slug(name).replace(/[^a-z]+/g, '.')}@example.com` };
      S.appts.push({ id: 'a' + S.nextId++, pro: n.pro, service: s.id, date: n.date, start: n.start, dur: s.dur, client, status: 'confirmed',
        source: f.source.value, note: f.note.value.trim(), createdAt: Date.now(), isNew: false });
      ui.drawer = null; ui.date = n.date; save(); render();
      toast(`Cita guardada: ${name} a las ${tm(n.start)} con ${PR[n.pro].name.split(' ')[0]}`, 'ok');
    }
  });

  /* ---------- Línea de "ahora" ---------- */
  function updateNowLine() {
    const el = document.querySelector('[data-now]');
    if (!el) return;
    const m = nowMin();
    if (m < DAY_START || m > DAY_END) { el.hidden = true; return; }
    el.hidden = false;
    el.style.top = `${(m - DAY_START) * PX}px`;
  }

  /* ---------- Arranque ---------- */
  S = load() || seed();
  if (S.me) Object.assign(ME, S.me);
  ui.bk = newBooking();
  ui.date = todayStr();
  save();
  render();
  setInterval(updateNowLine, 30000);
})();
