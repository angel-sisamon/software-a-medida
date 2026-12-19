/* =========================================================
   Demo · Registro horario, permisos y vacaciones
   Empresa ficticia: Norvalia Logística
   Sin servidor: los datos viven en localStorage del visitante.
   ========================================================= */
(() => {
  'use strict';

  /* ---------- Constantes y utilidades ---------- */
  const STORE_KEY = 'norvalia-demo-v1';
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
    demos.add('registro-horario');
    q.set('demos', [...demos].join(','));
    return q.toString();
  })();
  const LANDING_URL = `../../index.html?${TRACK}`;
  const CONTACT_URL = `../../index.html?${TRACK}#contacto`;
  // WhatsApp directo desde la demo, con la demo y el origen en el mensaje inicial
  const WA_URL = (() => {
    const q = new URLSearchParams(TRACK), o = q.get('origen'), c = q.get('campana');
    const ref = o && o !== 'directo' ? ` [ref: ${o}${c ? '/' + c : ''}]` : '';
    return 'https://wa.me/34747026233?text=' + encodeURIComponent('Hola Ángel, he probado la demo de registro horario y me interesa algo así para mi negocio.' + ref);
  })();
  const MIN = 6e4, HOUR = 36e5, WORK_DAY = 8 * HOUR;
  const VACATION_DAYS = 22, OWN_DAYS = 2;
  const ME = 'e1', MANAGER = 'e2';

  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const hm = t => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const dur = ms => { const m = Math.max(0, Math.floor(ms / MIN)); return `${Math.floor(m / 60)} h ${pad(m % 60)} min`; };
  const hhmm = ms => { const neg = ms < 0; const m = Math.floor(Math.abs(ms) / MIN); return `${neg ? '−' : ''}${Math.floor(m / 60)}:${pad(m % 60)}`; };
  const hms = ms => { const t = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(t / 3600)}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)}`; };
  const hoursDec = ms => (ms / HOUR).toFixed(2).replace('.', ',');
  const fmt = (s, o) => fromISO(s).toLocaleDateString('es-ES', o || { day: 'numeric', month: 'short' });
  const fmtLong = s => fmt(s, { weekday: 'short', day: 'numeric', month: 'short' });
  const monthLabel = ym => { const [y, m] = ym.split('-').map(Number); return cap(new Date(y, m - 1, 1).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })); };
  const todayStr = () => iso(new Date());
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Festivos nacionales de fecha fija (suficiente para la demo)
  const HOLIDAYS = ['01-01', '01-06', '05-01', '08-15', '10-12', '11-01', '12-06', '12-08', '12-25'];
  const isHoliday = d => HOLIDAYS.includes(`${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
  const isWorkday = d => d.getDay() % 6 !== 0 && !isHoliday(d);
  const workdaysBetween = (a, b) => { let n = 0; for (let d = fromISO(a); iso(d) <= b; d = addDays(d, 1)) if (isWorkday(d)) n++; return n; };
  const shiftWorkdays = (d, n) => { let r = new Date(d); const step = n < 0 ? -1 : 1; let left = Math.abs(n); while (left) { r = addDays(r, step); if (isWorkday(r)) left--; } return r; };

  // Generador pseudoaleatorio determinista (mismos datos para el mismo día)
  const rng = str => {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  };

  /* ---------- Datos ficticios ---------- */
  const EMPLOYEES = [
    { id: 'e1', name: 'Lucía Martín',  role: 'Técnica de almacén',         start: [8, 0],  color: '#4f46e5' },
    { id: 'e2', name: 'Javier Ortega', role: 'Responsable de operaciones', start: [8, 30], color: '#0f766e' },
    { id: 'e3', name: 'Marta Gil',     role: 'Administración',             start: [9, 0],  color: '#be185d' },
    { id: 'e4', name: 'Sergio Lahoz',  role: 'Conductor',                  start: [7, 0],  color: '#b45309', mobile: true, weekend: true },
    { id: 'e5', name: 'Paula Romero',  role: 'Atención al cliente',        start: [9, 0],  color: '#7c3aed' },
    { id: 'e6', name: 'Daniel Pérez',  role: 'Mozo de almacén',            start: [7, 30], color: '#0369a1', mobile: true, weekend: true },
    { id: 'e7', name: 'Elena Serrano', role: 'Compras',                    start: [8, 30], color: '#15803d' },
    { id: 'e8', name: 'Raúl Navarro',  role: 'Conductor',                  start: [6, 30], color: '#c2410c', mobile: true, weekend: true },
  ];
  const EMP = Object.fromEntries(EMPLOYEES.map(e => [e.id, e]));
  const firstName = id => EMP[id].name.split(' ')[0];

  const TYPES = {
    vacaciones: { label: 'Vacaciones',      short: 'Vac.',   cls: 't-vac' },
    asuntos:    { label: 'Asuntos propios', short: 'A. p.',  cls: 't-own' },
    medico:     { label: 'Cita médica',     short: 'Médico', cls: 't-med' },
    mudanza:    { label: 'Mudanza',         short: 'Mud.',   cls: 't-oth' },
    familiar:   { label: 'Enfermedad o fallecimiento de familiar', short: 'Fam.', cls: 't-oth' },
    otro:       { label: 'Otro permiso',    short: 'Otro',   cls: 't-oth' },
  };
  const STATUS = {
    pending:  { label: 'Pendiente', cls: 'st-pending' },
    approved: { label: 'Aprobada',  cls: 'st-approved' },
    rejected: { label: 'Rechazada', cls: 'st-rejected' },
  };

  function dayPlan(emp, ds) {
    const r = rng(emp.id + ds);
    const base = fromISO(ds);
    const at = (h, m) => { const d = new Date(base); d.setHours(h, m, 0, 0); return d.getTime(); };
    const inT = at(emp.start[0], emp.start[1]) + Math.round(r() * 22 - 10) * MIN;
    const pauseT = inT + (4 * 60 + Math.round(r() * 40 - 20)) * MIN;
    const pauseLen = (20 + Math.round(r() * 20)) * MIN;
    const outT = inT + WORK_DAY + pauseLen + Math.round(r() * 25 - 5) * MIN;
    return [{ type: 'in', t: inT }, { type: 'pause', t: pauseT }, { type: 'resume', t: pauseT + pauseLen }, { type: 'out', t: outT }];
  }

  function seed() {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const T = iso(today);
    const wd = n => shiftWorkdays(today, n);
    const requests = [];
    let rid = 1;
    const mk = (emp, type, from, to, status, note, daysAgo, reply) => {
      const f = iso(from), t = iso(to);
      requests.push({
        id: 'r' + rid++, emp, type, from: f, to: t, days: workdaysBetween(f, t), note: note || '', status,
        createdAt: addDays(today, -daysAgo).getTime() + 10 * HOUR,
        decidedAt: status === 'pending' ? null : addDays(today, -daysAgo + 1).getTime() + 9 * HOUR,
        reply: reply || '',
      });
    };
    mk('e1', 'vacaciones', wd(-95), wd(-86), 'approved', 'Vacaciones de verano', 120);
    mk('e1', 'vacaciones', wd(-24), wd(-22), 'approved', '', 40);
    mk('e7', 'medico', wd(-6), wd(-6), 'approved', 'Revisión anual', 12);
    mk('e4', 'asuntos', wd(-3), wd(-3), 'rejected', 'Gestiones en el banco', 8, 'Ese día no tenemos conductor de reserva. ¿Te viene bien el lunes siguiente?');
    mk('e3', 'vacaciones', wd(-2), wd(3), 'approved', 'Viaje familiar', 30);
    mk('e8', 'vacaciones', wd(12), wd(16), 'approved', '', 9);
    mk('e5', 'vacaciones', wd(8), wd(12), 'pending', 'Puente con la familia', 2);
    mk('e6', 'mudanza', wd(5), wd(5), 'pending', 'Me cambio de piso', 1);
    mk('e7', 'asuntos', wd(9), wd(9), 'pending', '', 0);

    const approvedOn = (emp, ds) => requests.some(r => r.emp === emp && r.status === 'approved' && r.from <= ds && ds <= r.to);
    const events = [];
    const now = Date.now();
    const start = new Date(today.getFullYear(), today.getMonth() - 2, 1);
    for (let d = new Date(start); d <= today; d = addDays(d, 1)) {
      const ds = iso(d), isToday = ds === T;
      for (const e of EMPLOYEES) {
        if (approvedOn(e.id, ds)) continue;
        if (isToday && e.id === ME) continue;            // Lucía ficha hoy en directo
        if (!(isWorkday(d) || (isToday && e.weekend))) continue;
        const src = e.mobile || rng('src' + e.id + ds)() < 0.55 ? 'el móvil' : 'el ordenador';
        for (const ev of dayPlan(e, ds)) if (!isToday || ev.t <= now) events.push({ emp: e.id, date: ds, type: ev.type, t: ev.t, src });
      }
    }
    const seen = Object.fromEntries(requests.filter(r => r.status !== 'pending').map(r => [r.id, true]));
    return { v: 1, day: T, events, requests, role: null, seen, nextId: rid };
  }

  /* ---------- Estado ---------- */
  let S;
  const ui = { view: null, calMonth: null, repMonth: null, repEmp: 'all', reqTab: 'pending', rejecting: null, regMonth: null };

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE_KEY));
      if (s && s.v === 1 && s.day === todayStr()) return s;
    } catch (_) { /* datos corruptos: se regeneran */ }
    return null;
  }
  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (_) { /* modo privado */ } };

  /* ---------- Cálculos ---------- */
  const evOf = (emp, ds) => S.events.filter(e => e.emp === emp && e.date === ds).sort((a, b) => a.t - b.t);

  function summarize(evs, live) {
    let worked = 0, paused = 0, open = null, pauseStart = null;
    for (const e of evs) {
      if (e.type === 'in' || e.type === 'resume') {
        if (pauseStart != null) { paused += e.t - pauseStart; pauseStart = null; }
        open = e.t;
      } else if (e.type === 'pause') {
        if (open != null) worked += e.t - open;
        open = null; pauseStart = e.t;
      } else if (e.type === 'out') {
        if (open != null) worked += e.t - open;
        open = null; pauseStart = null;
      }
    }
    if (live) {
      const now = Date.now();
      if (open != null) worked += now - open;
      if (pauseStart != null) paused += now - pauseStart;
    }
    const last = evs[evs.length - 1];
    const first = evs.find(e => e.type === 'in');
    const status = !last ? 'off' : last.type === 'out' ? 'done' : last.type === 'pause' ? 'paused' : 'working';
    return { worked, paused, status, last, first: first ? first.t : null, out: status === 'done' ? last.t : null };
  }

  const absenceOn = (emp, ds, sts = ['approved']) => S.requests.find(r => r.emp === emp && sts.includes(r.status) && r.from <= ds && ds <= r.to);

  function statusOf(emp) {
    const T = todayStr();
    const s = summarize(evOf(emp, T), true);
    const abs = absenceOn(emp, T);
    if (abs && s.status === 'off') return { ...s, status: 'absent', absence: abs };
    return s;
  }

  function balance(emp) {
    const sum = (types, st) => S.requests.filter(r => r.emp === emp && types.includes(r.type) && r.status === st).reduce((a, r) => a + r.days, 0);
    const vacUsed = sum(['vacaciones'], 'approved'), vacPending = sum(['vacaciones'], 'pending');
    const ownUsed = sum(['asuntos'], 'approved') + sum(['asuntos'], 'pending');
    return { vacUsed, vacPending, vacLeft: VACATION_DAYS - vacUsed - vacPending, ownLeft: OWN_DAYS - ownUsed };
  }

  function weekDays(emp) {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const T = iso(today);
    const monday = addDays(today, -((today.getDay() + 6) % 7));
    return [0, 1, 2, 3, 4].map(i => {
      const d = addDays(monday, i), ds = iso(d);
      const future = ds > T;
      return {
        ds, d, future, isToday: ds === T, holiday: isHoliday(d),
        worked: future ? 0 : summarize(evOf(emp, ds), ds === T).worked,
        abs: absenceOn(emp, ds),
      };
    });
  }

  function monthDays(ym) {
    const [y, m] = ym.split('-').map(Number);
    const T = todayStr(), out = [];
    for (let d = new Date(y, m - 1, 1); d.getMonth() === m - 1; d = addDays(d, 1)) { if (iso(d) > T) break; out.push(d); }
    return out;
  }

  function monthRows(emp, ym) {
    const T = todayStr();
    return monthDays(ym).map(d => {
      const ds = iso(d), evs = evOf(emp, ds);
      return { ds, d, evs, s: summarize(evs, ds === T), abs: absenceOn(emp, ds), workday: isWorkday(d), isToday: ds === T };
    }).filter(r => r.workday || r.evs.length);
  }

  function monthSummary(emp, ym) {
    const rows = monthRows(emp, ym);
    const worked = rows.reduce((a, r) => a + r.s.worked, 0);
    const days = rows.filter(r => r.evs.length).length;
    const absDays = rows.filter(r => r.workday && r.abs).length;
    const planned = rows.filter(r => r.workday && !r.abs).length * WORK_DAY;
    return { rows, worked, days, absDays, planned, diff: worked - planned };
  }

  function monthOptions(n = 3) {
    const d = new Date(), out = [];
    for (let i = 0; i < n; i++) { const m = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push(`${m.getFullYear()}-${pad(m.getMonth() + 1)}`); }
    return out;
  }
  const currentMonth = () => monthOptions(1)[0];

  const unseenDecisions = () => S.requests.filter(r => r.emp === ME && r.status !== 'pending' && !S.seen[r.id]);
  const pendingCount = () => S.requests.filter(r => r.status === 'pending').length;

  /* ---------- Iconos ---------- */
  const svg = (p, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${p}</svg>`;
  const I = {
    clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    list: svg('<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>'),
    sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    grid: svg('<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>'),
    inbox: svg('<path d="M21.5 12.5h-5.5l-2 3h-4l-2-3H2.5"/><path d="M5.5 5h13l3 7.5V18a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2v-5.5z"/>'),
    calendar: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M16 3v4M8 3v4M3.5 10h17"/>'),
    file: svg('<path d="M14 3H6.5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8.5z"/><path d="M14 3v5.5h5.5M8.5 13h7M8.5 17h4.5"/>'),
    play: svg('<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>'),
    pause: svg('<path d="M9 6v12M15 6v12" stroke-width="3"/>'),
    stop: svg('<rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor" stroke="none"/>'),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    x: svg('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
    download: svg('<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>'),
    print: svg('<path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><path d="M7 14h10v6.5H7z"/>'),
    reset: svg('<path d="M20 11.5a8 8 0 1 0-2.4 5.7"/><path d="M20.5 4.5v7h-7"/>'),
    swap: svg('<path d="M7 7.5h13l-4-4M17 16.5H4l4 4"/>'),
    logout: svg('<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"/>'),
    arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    back: svg('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
    chevL: svg('<path d="M15 6l-6 6 6 6"/>'),
    chevR: svg('<path d="M9 6l6 6-6 6"/>'),
    users: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>'),
    shield: svg('<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-4.5"/>'),
    phone: svg('<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18h2"/>'),
    info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5h.01"/>'),
  };
  const LOGO = `<svg class="logo-mark" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#4338ca"/><path d="M10 22.5V9.5l12 13v-13" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  /* ---------- Piezas de interfaz ---------- */
  const initials = id => EMP[id].name.split(' ').map(w => w[0]).slice(0, 2).join('');
  const avatar = (id, size = '') => `<span class="avatar ${size}" style="--c:${EMP[id].color}" aria-hidden="true">${initials(id)}</span>`;
  const person = (id, sub = true) => `<span class="person">${avatar(id)}<span><strong>${EMP[id].name}</strong>${sub ? `<small>${EMP[id].role}</small>` : ''}</span></span>`;
  const typeChip = type => `<span class="chip ${TYPES[type].cls}">${TYPES[type].label}</span>`;
  const statusChip = st => `<span class="chip ${STATUS[st].cls}">${STATUS[st].label}</span>`;
  const range = r => r.from === r.to ? fmtLong(r.from) : `${fmtLong(r.from)} → ${fmtLong(r.to)}`;
  const daysTxt = n => `${n} ${n === 1 ? 'día laborable' : 'días laborables'}`;

  const PILL = {
    off:     ['Sin fichar', 'pill-off'],
    working: ['Trabajando', 'pill-working'],
    paused:  ['En pausa', 'pill-paused'],
    done:    ['Jornada terminada', 'pill-done'],
    absent:  ['Ausente', 'pill-absent'],
  };
  const pill = st => `<span class="pill ${PILL[st][1]}">${PILL[st][0]}</span>`;
  const EV = { in: 'Entrada', pause: 'Inicio de pausa', resume: 'Fin de pausa', out: 'Salida' };

  const empty = (icon, text) => `<div class="empty">${icon}<p>${text}</p></div>`;

  /* ---------- Navegación ---------- */
  const NAV = {
    employee: [
      { id: 'fichar', label: 'Fichar', icon: I.clock, title: 'Fichar', sub: 'Registra tu entrada, tus pausas y tu salida.' },
      { id: 'registros', label: 'Mis registros', short: 'Registros', icon: I.list, title: 'Mis registros', sub: 'Tu historial de jornada, día a día.' },
      { id: 'ausencias', label: 'Vacaciones y permisos', short: 'Ausencias', icon: I.sun, title: 'Vacaciones y permisos', sub: 'Consulta tus días y envía solicitudes a tu responsable.', badge: () => unseenDecisions().length },
    ],
    manager: [
      { id: 'panel', label: 'Equipo hoy', short: 'Equipo', icon: I.grid, title: 'Equipo hoy', sub: 'Quién está trabajando ahora mismo y quién falta.' },
      { id: 'solicitudes', label: 'Solicitudes', icon: I.inbox, title: 'Solicitudes', sub: 'Aprueba o rechaza las vacaciones y permisos del equipo.', badge: pendingCount },
      { id: 'calendario', label: 'Calendario', icon: I.calendar, title: 'Calendario de ausencias', sub: 'Las vacaciones y permisos de todo el equipo, de un vistazo.' },
      { id: 'informes', label: 'Informes', icon: I.file, title: 'Informes de jornada', sub: 'Horas por persona y registro diario listo para la Inspección de Trabajo.' },
    ],
  };
  const currentUser = () => S.role === 'manager' ? MANAGER : ME;

  /* ---------- Render principal ---------- */
  const app = document.getElementById('app');
  document.body.insertAdjacentHTML('beforeend', `
    <a class="wa-fab" href="${WA_URL}" target="_blank" rel="noopener" data-evento="whatsapp-demo-registro" aria-label="Escríbeme por WhatsApp">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>
      <span class="wa-fab-label">¿Te interesa? Escríbeme</span>
    </a>`);

  function demoBar() {
    const other = S.role === 'employee' ? 'el responsable (Javier)' : S.role === 'manager' ? 'la empleada (Lucía)' : null;
    return `
    <div class="demo-bar" role="region" aria-label="Información de la demo">
      <a class="demo-back" href="${LANDING_URL}">${I.back}<span class="hide-sm">Sisa Software</span></a>
      <span class="demo-pill">Demo</span>
      <span class="demo-text"><span class="hide-sm">Datos ficticios. Lo que hagas se guarda solo en tu navegador.</span><span class="show-sm">Datos ficticios</span></span>
      <span class="demo-actions">
        ${other ? `<button type="button" data-act="switch">${I.swap}<span>Ver como <span class="hide-sm">${other}</span><span class="show-sm">${S.role === 'employee' ? 'Javier' : 'Lucía'}</span></span></button>` : ''}
        <button type="button" data-act="reset" title="Volver a los datos iniciales">${I.reset}<span class="hide-sm">Reiniciar</span></button>
      </span>
      <a class="demo-cta" href="${CONTACT_URL}" data-evento="hablemos-demo-registro">¿Quieres una así?<span class="hide-sm"> Hablemos</span> ${I.arrow}</a>
    </div>`;
  }

  function render() {
    if (!S.role) { app.innerHTML = demoBar() + loginView(); return; }
    const nav = NAV[S.role];
    if (!nav.some(n => n.id === ui.view)) ui.view = nav[0].id;
    const cur = nav.find(n => n.id === ui.view);
    const uid = currentUser();
    const navBtn = (n, cls) => {
      const b = n.badge ? n.badge() : 0;
      return `<button type="button" class="${cls} ${n.id === ui.view ? 'is-active' : ''}" data-view="${n.id}" ${n.id === ui.view ? 'aria-current="page"' : ''}>${n.icon}<span>${cls === 'tab' ? (n.short || n.label) : n.label}</span>${b ? `<span class="badge">${b}</span>` : ''}</button>`;
    };
    app.innerHTML = `
      ${demoBar()}
      <div class="shell">
        <aside class="side">
          <div class="side-brand">${LOGO}<span><strong>Norvalia</strong><small>Logística</small></span></div>
          <p class="side-label">${S.role === 'manager' ? 'Responsable' : 'Empleado'}</p>
          <nav class="side-nav" aria-label="Secciones">${nav.map(n => navBtn(n, 'side-link')).join('')}</nav>
          <div class="side-foot">
            <p>Herramienta propia de Norvalia: sin cuotas por usuario.</p>
            <a href="${LANDING_URL}">Desarrollado por <strong>Sisa Software</strong></a>
          </div>
        </aside>
        <div class="main">
          <header class="top">
            <div>
              <h1>${cur.title}</h1>
              <p class="top-sub">${cur.sub}</p>
            </div>
            <div class="me">
              ${avatar(uid, 'avatar-lg')}
              <span class="me-text"><strong>${EMP[uid].name}</strong><small>${EMP[uid].role}</small></span>
              <button type="button" class="icon-btn" data-act="logout" title="Cerrar sesión" aria-label="Cerrar sesión">${I.logout}</button>
            </div>
          </header>
          <main class="content" id="view">${VIEWS[ui.view]()}</main>
        </div>
      </div>
      <nav class="tabbar" aria-label="Secciones">${nav.map(n => navBtn(n, 'tab')).join('')}</nav>`;
    if (ui.view === 'ausencias' && S.role === 'employee') { markSeen(); }
    updateLive();
    updateReqInfo();
  }

  function markSeen() {
    let changed = false;
    for (const r of unseenDecisions()) { S.seen[r.id] = true; changed = true; }
    if (changed) save();
  }

  /* ---------- Pantalla de acceso ---------- */
  function loginView() {
    const roleBtn = (role, id, text) => `
      <button type="button" class="role" data-login="${role}">
        ${avatar(id, 'avatar-lg')}
        <span class="role-text"><strong>${EMP[id].name}</strong><small>${EMP[id].role}</small><span>${text}</span></span>
        <span class="role-go">${I.arrow}</span>
      </button>`;
    return `
    <div class="login">
      <section class="login-main">
        <div class="login-card">
          <div class="login-brand">${LOGO}<span><strong>Norvalia</strong><small>Portal del empleado</small></span></div>
          <h1>Te damos la bienvenida</h1>
          <p class="muted">Elige con qué perfil quieres entrar. Es una demo, así que no hace falta usuario ni contraseña.</p>
          <div class="role-list">
            ${roleBtn('employee', ME, 'Ficha, consulta tus horas y pide vacaciones')}
            ${roleBtn('manager', MANAGER, 'Mira quién trabaja, aprueba solicitudes y saca informes')}
          </div>
          <p class="login-foot">Norvalia Logística es una empresa ficticia. Desarrollado por <a href="${LANDING_URL}">Sisa Software</a>.</p>
        </div>
      </section>
      <aside class="login-side" aria-hidden="true">
        <div class="login-side-inner">
          <p class="eyebrow">Registro horario a medida</p>
          <h2>La jornada, las vacaciones y los permisos de tu equipo en un solo sitio</h2>
          <ul class="login-points">
            <li>${I.phone}<span>Fichaje desde el móvil o el ordenador, en un toque</span></li>
            <li>${I.inbox}<span>Solicitudes de vacaciones con aprobación del responsable</span></li>
            <li>${I.shield}<span>Registro diario conforme al art. 34.9 del Estatuto de los Trabajadores</span></li>
          </ul>
          <div class="login-mock">
            <div class="mock-card"><small>Trabajando ahora</small><strong>6</strong></div>
            <div class="mock-card"><small>Solicitudes</small><strong>3</strong></div>
            <div class="mock-card mock-wide"><small>Horas este mes</small><div class="mock-bars"><i style="--h:70%"></i><i style="--h:85%"></i><i style="--h:60%"></i><i style="--h:92%"></i><i style="--h:78%"></i><i style="--h:88%"></i><i style="--h:66%"></i></div></div>
          </div>
        </div>
      </aside>
    </div>`;
  }

  function boot(role, quick) {
    const uid = role === 'manager' ? MANAGER : ME;
    const ov = document.createElement('div');
    ov.className = 'boot' + (quick ? ' boot-quick' : '');
    ov.setAttribute('role', 'status');
    const steps = quick
      ? [`Cerrando la sesión actual`, `Entrando como ${EMP[uid].name}`]
      : ['Cargando el entorno de Norvalia Logística', 'Preparando 8 empleados y sus fichajes', `Entrando como ${EMP[uid].name}`];
    ov.innerHTML = `
      <div class="boot-inner">
        ${LOGO}
        <p class="boot-title">${quick ? 'Cambiando de perfil…' : 'Preparando tu demo…'}</p>
        <ul class="boot-steps">${steps.map((s, i) => `<li style="--i:${i}">${I.check}<span>${s}</span></li>`).join('')}</ul>
        <div class="boot-bar"><span></span></div>
      </div>`;
    document.body.appendChild(ov);
    const wait = reducedMotion ? 250 : quick ? 900 : 1900;
    setTimeout(() => {
      S.role = role; ui.view = null; ui.rejecting = null; save();
      try { render(); window.scrollTo(0, 0); } finally {
        ov.classList.add('is-out');
        setTimeout(() => ov.remove(), 400);
      }
      if (role === 'employee') {
        const news = unseenDecisions();
        news.forEach((r, i) => setTimeout(() => toast(`${firstName(MANAGER)} ha ${r.status === 'approved' ? 'aprobado' : 'rechazado'} tu solicitud de ${TYPES[r.type].label.toLowerCase()} (${range(r)})`, r.status === 'approved' ? 'ok' : 'warn', true), 500 + i * 400));
      } else if (!quick) {
        setTimeout(() => toast(`Tienes ${pendingCount()} solicitudes pendientes de revisar`, 'info'), 600);
      }
    }, wait);
  }

  /* ---------- Vistas: empleado ---------- */
  function timeline(evs) {
    if (!evs.length) return empty(I.clock, 'Todavía no has fichado hoy.');
    return `<ol class="timeline">${evs.map(e => `
      <li class="tl tl-${e.type}"><span class="tl-dot"></span>
        <span class="tl-text"><strong>${EV[e.type]}</strong><small>desde ${esc(e.src)}</small></span>
        <time>${hm(e.t)}</time></li>`).join('')}</ol>`;
  }

  function vFichar() {
    const T = todayStr();
    const evs = evOf(ME, T);
    const s = summarize(evs, true);
    const b = balance(ME);
    const me = EMP[ME];
    const actions = {
      off: `<button type="button" class="btn btn-primary btn-xl" data-act="clock" data-type="in">${I.play}Fichar entrada</button>`,
      working: `<button type="button" class="btn btn-soft btn-xl" data-act="clock" data-type="pause">${I.pause}Hacer una pausa</button>
                <button type="button" class="btn btn-danger btn-xl" data-act="clock" data-type="out">${I.stop}Fichar salida</button>`,
      paused: `<button type="button" class="btn btn-primary btn-xl" data-act="clock" data-type="resume">${I.play}Volver al trabajo</button>`,
      done: `<button type="button" class="btn btn-soft btn-xl" data-act="clock" data-type="in">${I.play}Nueva entrada</button>`,
    }[s.status];
    const hint = {
      off: () => `Tu horario habitual empieza a las ${pad(me.start[0])}:${pad(me.start[1])}.`,
      working: () => `Has empezado a las ${hm(s.first)}.`,
      paused: () => `En pausa desde las ${hm(s.last.t)}.`,
      done: () => `Has terminado a las ${hm(s.out)}. ¡Hasta mañana!`,
    }[s.status]();
    const week = weekDays(ME);
    const weekTotal = week.reduce((a, d) => a + d.worked, 0);
    const scale = 10 * HOUR;
    const bars = week.map(d => {
      const label = d.abs ? TYPES[d.abs.type].short : d.holiday ? 'Festivo' : d.future ? '' : d.worked ? hhmm(d.worked) : '—';
      const pct = d.abs || d.holiday ? 100 : Math.min(100, d.worked / scale * 100);
      return `<div class="wbar ${d.isToday ? 'is-today' : ''} ${d.abs ? 'is-abs' : ''} ${d.holiday ? 'is-hol' : ''}">
        <span class="wbar-val" ${d.isToday ? 'data-live="me-today-short"' : ''}>${label}</span>
        <span class="wbar-track"><span class="wbar-fill" style="height:${pct}%" ${d.isToday ? 'data-live="me-today-bar"' : ''}></span></span>
        <span class="wbar-day">${cap(d.d.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', ''))}</span>
      </div>`;
    }).join('');
    return `
    <div class="grid split">
      <section class="card clock-card">
        <p class="clock-date">${cap(new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
        <p class="clock" data-live="clock">${new Date().toLocaleTimeString('es-ES')}</p>
        ${pill(s.status)}
        <div class="clock-actions">${actions}</div>
        <p class="clock-hint">${hint}</p>
      </section>
      <section class="card">
        <h2>Fichajes de hoy</h2>
        ${timeline(evs)}
      </section>
    </div>
    <div class="grid cols-3">
      <section class="card stat">
        <p class="stat-label">Trabajado hoy</p>
        <p class="stat-value" data-live="me-today">${hms(s.worked)}</p>
        <p class="stat-sub">Pausas: <span data-live="me-paused">${dur(s.paused)}</span></p>
      </section>
      <section class="card stat">
        <p class="stat-label">Esta semana</p>
        <p class="stat-value"><span data-live="me-week">${hhmm(weekTotal)}</span><small> / 40 h</small></p>
        <div class="progress"><span data-live="me-week-bar" style="width:${Math.min(100, weekTotal / (40 * HOUR) * 100)}%"></span></div>
      </section>
      <section class="card stat">
        <p class="stat-label">Vacaciones disponibles</p>
        <p class="stat-value">${b.vacLeft}<small> de ${VACATION_DAYS} días</small></p>
        <p class="stat-sub">${b.vacPending ? `${b.vacPending} pendientes de aprobar · ` : ''}<button type="button" class="link" data-view="ausencias">Pedir días</button></p>
      </section>
    </div>
    <section class="card">
      <div class="card-head"><h2>Tu semana</h2><span class="muted small">Objetivo: 8 h al día</span></div>
      <div class="wbars">${bars}</div>
    </section>`;
  }

  function vRegistros() {
    const months = monthOptions();
    if (!months.includes(ui.regMonth)) ui.regMonth = months[0];
    const m = monthSummary(ME, ui.regMonth);
    const rows = [...m.rows].reverse().map(r => {
      let note = '';
      if (r.abs) note = typeChip(r.abs.type);
      else if (r.isToday && r.s.status !== 'done') note = r.evs.length ? '<span class="chip st-live">En curso</span>' : '<span class="chip st-pending">Pendiente</span>';
      else if (!r.workday) note = '<span class="chip">Día no laborable</span>';
      else if (!r.evs.length) note = '<span class="chip st-rejected">Sin fichajes</span>';
      return `<tr class="${r.isToday ? 'is-today' : ''}">
        <td>${cap(fmtLong(r.ds))}</td>
        <td>${r.s.first ? hm(r.s.first) : '—'}</td>
        <td>${r.s.out ? hm(r.s.out) : '—'}</td>
        <td>${r.evs.length ? hhmm(r.s.paused) : '—'}</td>
        <td class="num"><strong>${r.evs.length ? hhmm(r.s.worked) : '—'}</strong></td>
        <td>${note}</td></tr>`;
    }).join('');
    return `
    <div class="toolbar">
      <label class="select-label">Mes
        <select data-bind="regMonth">${months.map(o => `<option value="${o}" ${o === ui.regMonth ? 'selected' : ''}>${monthLabel(o)}</option>`).join('')}</select>
      </label>
    </div>
    <div class="grid cols-3">
      <section class="card stat"><p class="stat-label">Horas trabajadas</p><p class="stat-value">${hhmm(m.worked)}<small> h</small></p><p class="stat-sub">Previstas: ${hhmm(m.planned)} h</p></section>
      <section class="card stat"><p class="stat-label">Días trabajados</p><p class="stat-value">${m.days}</p><p class="stat-sub">${m.absDays ? `${m.absDays} de ausencia justificada` : 'Sin ausencias este mes'}</p></section>
      <section class="card stat"><p class="stat-label">Media por día</p><p class="stat-value">${m.days ? hhmm(m.worked / m.days) : '—'}<small> h</small></p><p class="stat-sub">Saldo del mes: <strong class="${m.diff < 0 ? 'neg' : 'pos'}">${hhmm(m.diff)} h</strong></p></section>
    </div>
    <section class="card card-flush">
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Día</th><th>Entrada</th><th>Salida</th><th>Pausas</th><th class="num">Total</th><th></th></tr></thead>
          <tbody>${rows || `<tr><td colspan="6">${empty(I.list, 'No hay registros este mes.')}</td></tr>`}</tbody>
        </table>
      </div>
    </section>`;
  }

  function vAusencias() {
    const b = balance(ME);
    const T = todayStr();
    const mine = S.requests.filter(r => r.emp === ME).sort((a, b2) => b2.createdAt - a.createdAt);
    const list = mine.map(r => `
      <li class="req-row">
        <div class="req-row-main">
          <p>${typeChip(r.type)} ${statusChip(r.status)}</p>
          <p class="req-row-dates"><strong>${range(r)}</strong> · ${daysTxt(r.days)}</p>
          ${r.note ? `<p class="muted small">“${esc(r.note)}”</p>` : ''}
          ${r.status !== 'pending' ? `<p class="req-reply">${avatar(MANAGER, 'avatar-xs')}<span><strong>${firstName(MANAGER)}</strong> la ${r.status === 'approved' ? 'aprobó' : 'rechazó'} el ${fmt(iso(new Date(r.decidedAt)))}${r.reply ? `: “${esc(r.reply)}”` : '.'}</span></p>` : `<p class="muted small">Enviada el ${fmt(iso(new Date(r.createdAt)))}. Esperando respuesta de ${firstName(MANAGER)}.</p>`}
        </div>
        ${r.status === 'pending' ? `<button type="button" class="btn btn-ghost btn-sm" data-act="cancel-req" data-id="${r.id}">Retirar</button>` : ''}
      </li>`).join('');
    return `
    <div class="grid cols-4">
      <section class="card stat"><p class="stat-label">Vacaciones disponibles</p><p class="stat-value">${b.vacLeft}<small> días</small></p><div class="progress"><span style="width:${(VACATION_DAYS - b.vacLeft) / VACATION_DAYS * 100}%"></span></div></section>
      <section class="card stat"><p class="stat-label">Ya disfrutadas</p><p class="stat-value">${b.vacUsed}<small> días</small></p></section>
      <section class="card stat"><p class="stat-label">Pendientes de aprobar</p><p class="stat-value">${b.vacPending}<small> días</small></p></section>
      <section class="card stat"><p class="stat-label">Asuntos propios</p><p class="stat-value">${b.ownLeft}<small> de ${OWN_DAYS}</small></p></section>
    </div>
    <div class="grid split-r">
      <form class="card form" id="req-form" novalidate>
        <h2>Nueva solicitud</h2>
        <label>Tipo
          <select name="type">${Object.entries(TYPES).map(([k, t]) => `<option value="${k}">${t.label}</option>`).join('')}</select>
        </label>
        <div class="row2">
          <label>Desde <input type="date" name="from" min="${T}" value="${T}" required></label>
          <label>Hasta <input type="date" name="to" min="${T}" value="${T}" required></label>
        </div>
        <label><span>Comentario <span class="optional">(opcional)</span></span>
          <textarea name="note" rows="2" maxlength="200" placeholder="Por ejemplo: viaje familiar"></textarea>
        </label>
        <p class="form-info" id="req-info"></p>
        <button type="submit" class="btn btn-primary">Enviar a ${firstName(MANAGER)}</button>
      </form>
      <section class="card">
        <h2>Mis solicitudes</h2>
        ${list ? `<ul class="req-list">${list}</ul>` : empty(I.sun, 'Todavía no has pedido ningún día.')}
      </section>
    </div>`;
  }

  function validateRequest(f) {
    const type = f.type.value, from = f.from.value, to = f.to.value, T = todayStr();
    if (!from || !to) return { err: 'Elige las fechas de inicio y fin.' };
    if (from < T) return { err: 'No puedes pedir días que ya han pasado.' };
    if (to < from) return { err: 'La fecha de fin no puede ser anterior a la de inicio.' };
    const days = workdaysBetween(from, to);
    if (!days) return { err: 'Esas fechas no incluyen ningún día laborable.' };
    const clash = S.requests.find(r => r.emp === ME && r.status !== 'rejected' && r.from <= to && r.to >= from);
    if (clash) return { err: `Ya tienes una solicitud para esas fechas (${range(clash)}).` };
    const b = balance(ME);
    if (type === 'vacaciones' && days > b.vacLeft) return { err: `Son ${days} días y solo te quedan ${b.vacLeft} de vacaciones.` };
    if (type === 'asuntos' && days > b.ownLeft) return { err: `Solo te quedan ${b.ownLeft} días de asuntos propios.` };
    const others = S.requests.filter(r => r.emp !== ME && r.status !== 'rejected' && r.from <= to && r.to >= from).map(r => firstName(r.emp));
    let msg = `${cap(daysTxt(days))}.`;
    if (type === 'vacaciones') msg += ` Te quedarían ${b.vacLeft - days} días de vacaciones.`;
    if (others.length) msg += ` Esos días también falta: ${[...new Set(others)].join(', ')}.`;
    return { ok: msg, days, type, from, to, note: f.note.value.trim() };
  }

  function updateReqInfo() {
    const f = document.getElementById('req-form');
    if (!f) return;
    const v = validateRequest(f);
    const el = document.getElementById('req-info');
    el.className = 'form-info ' + (v.err ? 'is-err' : 'is-ok');
    el.textContent = v.err || v.ok;
  }

  /* ---------- Vistas: responsable ---------- */
  function vPanel() {
    const T = todayStr();
    const st = EMPLOYEES.map(e => ({ e, s: statusOf(e.id) }));
    const count = k => st.filter(x => x.s.status === k).length;
    const pend = pendingCount();
    const upcoming = S.requests.filter(r => r.status === 'approved' && r.to >= T).sort((a, b) => a.from.localeCompare(b.from)).slice(0, 5);
    const order = { working: 0, paused: 1, done: 2, off: 3, absent: 4 };
    const rows = st.sort((a, b) => order[a.s.status] - order[b.s.status]).map(({ e, s }) => {
      const src = s.last ? s.last.src : '';
      return `<tr>
        <td>${person(e.id)}</td>
        <td>${pill(s.status)}${s.status === 'absent' ? `<small class="cell-sub">${TYPES[s.absence.type].label} hasta el ${fmt(s.absence.to)}</small>` : ''}</td>
        <td>${s.first ? hm(s.first) : '—'}${src ? `<small class="cell-sub">desde ${esc(src)}</small>` : ''}</td>
        <td>${s.out ? hm(s.out) : '—'}</td>
        <td class="num"><strong data-live-emp="${e.id}">${s.status === 'absent' || s.status === 'off' ? '—' : hhmm(s.worked)}</strong></td>
      </tr>`;
    }).join('');
    return `
    <div class="grid cols-4">
      <section class="card stat kpi kpi-ok"><p class="stat-label">Trabajando ahora</p><p class="stat-value" data-live="k-working">${count('working')}</p><p class="stat-sub">de ${EMPLOYEES.length} personas</p></section>
      <section class="card stat kpi kpi-warn"><p class="stat-label">En pausa</p><p class="stat-value" data-live="k-paused">${count('paused')}</p><p class="stat-sub">${count('done')} ya han terminado</p></section>
      <section class="card stat kpi kpi-abs"><p class="stat-label">Ausentes hoy</p><p class="stat-value">${count('absent')}</p><p class="stat-sub">Vacaciones y permisos</p></section>
      <button type="button" class="card stat kpi kpi-brand" data-view="solicitudes"><p class="stat-label">Solicitudes pendientes</p><p class="stat-value">${pend}</p><p class="stat-sub">${pend ? 'Revisar ahora →' : 'Todo al día'}</p></button>
    </div>
    <div class="grid split-side">
      <section class="card card-flush">
        <div class="card-head pad"><h2>Equipo hoy</h2><span class="muted small">Se actualiza en tiempo real</span></div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Persona</th><th>Estado</th><th>Entrada</th><th>Salida</th><th class="num">Horas hoy</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </section>
      <section class="card">
        <h2>Próximas ausencias</h2>
        ${upcoming.length ? `<ul class="mini-list">${upcoming.map(r => `<li>${avatar(r.emp, 'avatar-sm')}<span><strong>${EMP[r.emp].name}</strong><small>${TYPES[r.type].label} · ${range(r)}</small></span></li>`).join('')}</ul>` : empty(I.calendar, 'No hay ausencias previstas.')}
        <button type="button" class="btn btn-ghost btn-sm btn-block" data-view="calendario">${I.calendar}Ver calendario</button>
      </section>
    </div>`;
  }

  function vSolicitudes() {
    const pending = S.requests.filter(r => r.status === 'pending').sort((a, b) => a.from.localeCompare(b.from));
    const history = S.requests.filter(r => r.status !== 'pending').sort((a, b) => b.decidedAt - a.decidedAt);
    const tabs = `<div class="tabs" role="tablist">
      <button type="button" role="tab" class="${ui.reqTab === 'pending' ? 'is-active' : ''}" aria-selected="${ui.reqTab === 'pending'}" data-act="req-tab" data-tab="pending">Pendientes <span class="badge">${pending.length}</span></button>
      <button type="button" role="tab" class="${ui.reqTab === 'history' ? 'is-active' : ''}" aria-selected="${ui.reqTab === 'history'}" data-act="req-tab" data-tab="history">Historial</button>
    </div>`;
    if (ui.reqTab === 'history') {
      return tabs + `<section class="card card-flush"><div class="table-wrap"><table class="table">
        <thead><tr><th>Persona</th><th>Tipo</th><th>Fechas</th><th class="num">Días</th><th>Estado</th></tr></thead>
        <tbody>${history.map(r => `<tr><td>${person(r.emp, false)}</td><td>${typeChip(r.type)}</td><td>${range(r)}</td><td class="num">${r.days}</td><td>${statusChip(r.status)}</td></tr>`).join('')}</tbody>
      </table></div></section>`;
    }
    if (!pending.length) return tabs + `<section class="card">${empty(I.check, 'No hay solicitudes pendientes. ¡Todo al día!')}</section>`;
    const cards = pending.map(r => {
      const b = balance(r.emp);
      const others = S.requests.filter(o => o.id !== r.id && o.emp !== r.emp && o.status === 'approved' && o.from <= r.to && o.to >= r.from);
      const facts = [];
      if (r.type === 'vacaciones') facts.push(`${I.sun}<span>Después de esta solicitud le quedarán <strong>${b.vacLeft} días</strong> de vacaciones.</span>`);
      if (r.type === 'asuntos') facts.push(`${I.sun}<span>Le quedarán <strong>${b.ownLeft}</strong> días de asuntos propios.</span>`);
      facts.push(others.length
        ? `${I.users}<span class="warn-text">Esos días también falta: ${others.map(o => `<strong>${EMP[o.emp].name}</strong> (${TYPES[o.type].label.toLowerCase()})`).join(', ')}.</span>`
        : `${I.users}<span>Nadie más del equipo falta esos días.</span>`);
      const rejecting = ui.rejecting === r.id;
      return `<article class="card req-card">
        <header class="req-head">${person(r.emp)}${typeChip(r.type)}</header>
        <p class="req-dates">${range(r)} <span>· ${daysTxt(r.days)}</span></p>
        ${r.note ? `<p class="req-note">“${esc(r.note)}”</p>` : ''}
        <ul class="req-facts">${facts.map(f => `<li>${f}</li>`).join('')}</ul>
        ${rejecting ? `
          <div class="reject-box">
            <label><span>Motivo del rechazo <span class="optional">(lo verá ${firstName(r.emp)})</span></span>
              <textarea id="reject-reason" rows="2" maxlength="200" placeholder="Por ejemplo: ese día no hay nadie más en el almacén"></textarea>
            </label>
            <div class="req-actions">
              <button type="button" class="btn btn-danger btn-sm" data-act="reject-confirm" data-id="${r.id}">${I.x}Rechazar solicitud</button>
              <button type="button" class="btn btn-ghost btn-sm" data-act="reject-cancel">Cancelar</button>
            </div>
          </div>` : `
          <div class="req-actions">
            <button type="button" class="btn btn-success btn-sm" data-act="approve" data-id="${r.id}">${I.check}Aprobar</button>
            <button type="button" class="btn btn-ghost btn-sm" data-act="reject-open" data-id="${r.id}">${I.x}Rechazar</button>
          </div>`}
        <p class="req-meta">Recibida el ${fmt(iso(new Date(r.createdAt)))}</p>
      </article>`;
    }).join('');
    return tabs + `<div class="req-grid">${cards}</div>`;
  }

  function vCalendario() {
    if (!ui.calMonth) ui.calMonth = currentMonth();
    const [y, m] = ui.calMonth.split('-').map(Number);
    const days = [];
    for (let d = new Date(y, m - 1, 1); d.getMonth() === m - 1; d = addDays(d, 1)) days.push(d);
    const T = todayStr();
    const head = days.map(d => {
      const ds = iso(d), off = !isWorkday(d);
      return `<th class="${off ? 'is-off' : ''} ${ds === T ? 'is-today' : ''}" scope="col"><span>${d.toLocaleDateString('es-ES', { weekday: 'narrow' })}</span>${d.getDate()}</th>`;
    }).join('');
    const body = EMPLOYEES.map(e => `<tr><th scope="row">${person(e.id, false)}</th>${days.map(d => {
      const ds = iso(d), off = !isWorkday(d);
      const r = absenceOn(e.id, ds, ['approved', 'pending']);
      const cell = r && !off ? `<span class="cal-abs ${TYPES[r.type].cls} ${r.status === 'pending' ? 'is-pending' : ''}" title="${esc(`${EMP[e.id].name}: ${TYPES[r.type].label}${r.status === 'pending' ? ' (pendiente)' : ''}`)}"></span>` : '';
      return `<td class="${off ? 'is-off' : ''} ${ds === T ? 'is-today' : ''}">${cell}</td>`;
    }).join('')}</tr>`).join('');
    const monthStart = `${ui.calMonth}-01`, monthEnd = iso(new Date(y, m, 0));
    const inMonth = S.requests.filter(r => r.status === 'approved' && r.from <= monthEnd && r.to >= monthStart);
    const absDays = inMonth.reduce((a, r) => a + workdaysBetween(r.from < monthStart ? monthStart : r.from, r.to > monthEnd ? monthEnd : r.to), 0);
    const pend = S.requests.filter(r => r.status === 'pending' && r.from <= monthEnd && r.to >= monthStart).length;
    return `
    <div class="toolbar">
      <div class="month-nav">
        <button type="button" class="icon-btn" data-act="cal-prev" aria-label="Mes anterior">${I.chevL}</button>
        <strong>${monthLabel(ui.calMonth)}</strong>
        <button type="button" class="icon-btn" data-act="cal-next" aria-label="Mes siguiente">${I.chevR}</button>
      </div>
      <p class="muted small">${absDays} días de ausencia aprobados${pend ? ` · ${pend} ${pend === 1 ? 'solicitud pendiente' : 'solicitudes pendientes'}` : ''}</p>
    </div>
    <section class="card card-flush">
      <div class="cal-wrap"><table class="cal"><thead><tr><th class="cal-corner" scope="col">Persona</th>${head}</tr></thead><tbody>${body}</tbody></table></div>
      <div class="legend">
        <span><i class="t-vac"></i>Vacaciones</span><span><i class="t-own"></i>Asuntos propios</span><span><i class="t-med"></i>Cita médica</span><span><i class="t-oth"></i>Otros permisos</span><span><i class="t-vac is-pending"></i>Pendiente de aprobar</span><span><i class="is-off-sample"></i>Fin de semana o festivo</span>
      </div>
    </section>`;
  }

  function vInformes() {
    const months = monthOptions();
    if (!months.includes(ui.repMonth)) ui.repMonth = months[0];
    const emps = ui.repEmp === 'all' ? EMPLOYEES : [EMP[ui.repEmp]];
    const data = emps.map(e => ({ e, m: monthSummary(e.id, ui.repMonth) }));
    const tot = data.reduce((a, { m }) => ({ worked: a.worked + m.worked, planned: a.planned + m.planned, days: a.days + m.days, abs: a.abs + m.absDays }), { worked: 0, planned: 0, days: 0, abs: 0 });
    const isCurrent = ui.repMonth === currentMonth();
    const summary = data.map(({ e, m }) => `<tr>
      <td>${person(e.id)}</td><td class="num">${m.days}</td><td class="num">${hhmm(m.worked)}</td><td class="num">${hhmm(m.planned)}</td>
      <td class="num"><strong class="${m.diff < 0 ? 'neg' : 'pos'}">${hhmm(m.diff)}</strong></td><td class="num">${m.absDays}</td></tr>`).join('');
    let detail = '';
    if (ui.repEmp !== 'all') {
      const m = data[0].m;
      detail = `<section class="card card-flush">
        <div class="card-head pad"><h2>Registro diario · ${EMP[ui.repEmp].name}</h2><span class="muted small">${monthLabel(ui.repMonth)}</span></div>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Día</th><th>Inicio</th><th>Fin</th><th>Pausas</th><th class="num">Horas</th><th>Observaciones</th></tr></thead>
          <tbody>${m.rows.map(r => `<tr><td>${cap(fmtLong(r.ds))}</td><td>${r.s.first ? hm(r.s.first) : '—'}</td><td>${r.s.out ? hm(r.s.out) : '—'}</td><td>${r.evs.length ? hhmm(r.s.paused) : '—'}</td><td class="num">${r.evs.length ? hhmm(r.s.worked) : '—'}</td><td>${r.abs ? TYPES[r.abs.type].label : r.isToday && r.s.status !== 'done' ? 'Jornada en curso' : ''}</td></tr>`).join('')}</tbody>
        </table></div></section>`;
    }
    return `
    <div class="print-head"><strong>Norvalia Logística</strong> · Informe de jornada · ${monthLabel(ui.repMonth)}${ui.repEmp !== 'all' ? ` · ${EMP[ui.repEmp].name}` : ''}</div>
    <div class="toolbar">
      <label class="select-label">Mes
        <select data-bind="repMonth">${months.map(o => `<option value="${o}" ${o === ui.repMonth ? 'selected' : ''}>${monthLabel(o)}</option>`).join('')}</select>
      </label>
      <label class="select-label">Persona
        <select data-bind="repEmp"><option value="all">Todo el equipo</option>${EMPLOYEES.map(e => `<option value="${e.id}" ${e.id === ui.repEmp ? 'selected' : ''}>${e.name}</option>`).join('')}</select>
      </label>
      <div class="toolbar-actions">
        <button type="button" class="btn btn-primary btn-sm" data-act="csv-daily">${I.download}Registro diario (Excel)</button>
        <button type="button" class="btn btn-ghost btn-sm" data-act="csv-summary">${I.download}Resumen</button>
        <button type="button" class="btn btn-ghost btn-sm" data-act="print">${I.print}Imprimir o PDF</button>
      </div>
    </div>
    <div class="grid cols-4">
      <section class="card stat"><p class="stat-label">Horas trabajadas</p><p class="stat-value">${hhmm(tot.worked)}<small> h</small></p></section>
      <section class="card stat"><p class="stat-label">Horas previstas</p><p class="stat-value">${hhmm(tot.planned)}<small> h</small></p></section>
      <section class="card stat"><p class="stat-label">Saldo</p><p class="stat-value ${tot.worked - tot.planned < 0 ? 'neg' : 'pos'}">${hhmm(tot.worked - tot.planned)}<small> h</small></p></section>
      <section class="card stat"><p class="stat-label">Días de ausencia</p><p class="stat-value">${tot.abs}</p></section>
    </div>
    <section class="card card-flush">
      <div class="card-head pad"><h2>Resumen por persona</h2>${isCurrent ? '<span class="muted small">Mes en curso, hasta hoy</span>' : ''}</div>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>Persona</th><th class="num">Días</th><th class="num">Trabajadas</th><th class="num">Previstas</th><th class="num">Saldo</th><th class="num">Ausencias</th></tr></thead>
        <tbody>${summary}</tbody>
      </table></div>
    </section>
    ${detail}
    <p class="legal-note">${I.shield}<span>El registro diario incluye la hora de inicio y de fin de cada jornada, como exige el <strong>art. 34.9 del Estatuto de los Trabajadores</strong>. Los registros se conservan 4 años y están disponibles para la plantilla, sus representantes y la Inspección de Trabajo.</span></p>`;
  }

  const VIEWS = { fichar: vFichar, registros: vRegistros, ausencias: vAusencias, panel: vPanel, solicitudes: vSolicitudes, calendario: vCalendario, informes: vInformes };

  /* ---------- Exportación ---------- */
  function download(name, rows) {
    const cell = c => { const s = String(c ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const csv = '﻿' + rows.map(r => r.map(cell).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast(`Descargado ${name}. Se abre directamente con Excel.`, 'ok');
  }

  function exportDaily() {
    const emps = ui.repEmp === 'all' ? EMPLOYEES : [EMP[ui.repEmp]];
    const rows = [['Empresa', 'Persona', 'Puesto', 'Fecha', 'Hora de inicio', 'Hora de fin', 'Pausas (h)', 'Horas trabajadas', 'Observaciones']];
    for (const e of emps) for (const r of monthSummary(e.id, ui.repMonth).rows) {
      rows.push(['Norvalia Logística', e.name, e.role, r.ds.split('-').reverse().join('/'), r.s.first ? hm(r.s.first) : '', r.s.out ? hm(r.s.out) : '',
        r.evs.length ? hoursDec(r.s.paused) : '', r.evs.length ? hoursDec(r.s.worked) : '', r.abs ? TYPES[r.abs.type].label : r.isToday && r.s.status !== 'done' ? 'Jornada en curso' : '']);
    }
    download(`registro-jornada-${ui.repMonth}${ui.repEmp === 'all' ? '' : '-' + ui.repEmp}.csv`, rows);
  }

  function exportSummary() {
    const emps = ui.repEmp === 'all' ? EMPLOYEES : [EMP[ui.repEmp]];
    const rows = [['Persona', 'Puesto', 'Mes', 'Días trabajados', 'Horas trabajadas', 'Horas previstas', 'Saldo (h)', 'Días de ausencia']];
    for (const e of emps) { const m = monthSummary(e.id, ui.repMonth); rows.push([e.name, e.role, monthLabel(ui.repMonth), m.days, hoursDec(m.worked), hoursDec(m.planned), hoursDec(m.diff), m.absDays]); }
    download(`resumen-jornada-${ui.repMonth}.csv`, rows);
  }

  /* ---------- Avisos ---------- */
  function toast(msg, kind = 'info', persist) {
    let box = document.querySelector('.toasts');
    if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const t = document.createElement('div');
    t.className = `toast toast-${kind}`;
    t.innerHTML = `${kind === 'ok' ? I.check : kind === 'warn' ? I.info : I.info}<span>${esc(msg)}</span>`;
    box.appendChild(t);
    setTimeout(() => { t.classList.add('is-out'); setTimeout(() => t.remove(), 300); }, persist ? 6000 : 3800);
  }

  /* ---------- Actualización en vivo ---------- */
  function updateLive() {
    const set = (k, v) => { const el = document.querySelector(`[data-live="${k}"]`); if (el && el.textContent !== v) el.textContent = v; };
    set('clock', new Date().toLocaleTimeString('es-ES'));
    if (S.role === 'employee' && ui.view === 'fichar') {
      const s = summarize(evOf(ME, todayStr()), true);
      set('me-today', hms(s.worked));
      set('me-paused', dur(s.paused));
      if (s.worked) set('me-today-short', hhmm(s.worked));
      const bar = document.querySelector('[data-live="me-today-bar"]');
      if (bar) bar.style.height = Math.min(100, s.worked / (10 * HOUR) * 100) + '%';
      const wk = weekDays(ME).reduce((a, d) => a + d.worked, 0);
      set('me-week', hhmm(wk));
      const wb = document.querySelector('[data-live="me-week-bar"]');
      if (wb) wb.style.width = Math.min(100, wk / (40 * HOUR) * 100) + '%';
    }
    if (S.role === 'manager' && ui.view === 'panel') {
      document.querySelectorAll('[data-live-emp]').forEach(el => {
        const s = statusOf(el.dataset.liveEmp);
        if (s.status === 'working') el.textContent = hhmm(s.worked);
      });
    }
  }

  /* ---------- Eventos ---------- */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-login],[data-view],[data-act]');
    if (!t) return;
    if (t.dataset.login) { boot(t.dataset.login); return; }
    if (t.dataset.view) { ui.view = t.dataset.view; ui.rejecting = null; render(); window.scrollTo({ top: 0 }); return; }
    const id = t.dataset.id;
    switch (t.dataset.act) {
      case 'clock': {
        const now = Date.now();
        S.events.push({ emp: ME, date: todayStr(), type: t.dataset.type, t: now, src: 'este navegador' });
        save(); render();
        const msg = { in: 'Entrada registrada', pause: 'Pausa iniciada', resume: 'Has vuelto al trabajo', out: 'Salida registrada' }[t.dataset.type];
        toast(`${msg} a las ${hm(now)}`, 'ok');
        break;
      }
      case 'switch': boot(S.role === 'employee' ? 'manager' : 'employee', true); break;
      case 'logout': S.role = null; save(); render(); window.scrollTo({ top: 0 }); break;
      case 'reset': {
        const role = S.role;
        S = seed(); S.role = role; ui.view = null; ui.rejecting = null; ui.calMonth = null;
        save(); render(); toast('Demo reiniciada con los datos de ejemplo', 'info');
        break;
      }
      case 'req-tab': ui.reqTab = t.dataset.tab; render(); break;
      case 'approve': {
        const r = S.requests.find(x => x.id === id);
        r.status = 'approved'; r.decidedAt = Date.now();
        save(); render();
        toast(`Solicitud de ${firstName(r.emp)} aprobada. Le llega el aviso al momento.`, 'ok');
        break;
      }
      case 'reject-open': ui.rejecting = id; render(); document.getElementById('reject-reason')?.focus(); break;
      case 'reject-cancel': ui.rejecting = null; render(); break;
      case 'reject-confirm': {
        const r = S.requests.find(x => x.id === id);
        r.status = 'rejected'; r.decidedAt = Date.now(); r.reply = (document.getElementById('reject-reason')?.value || '').trim();
        ui.rejecting = null; save(); render();
        toast(`Solicitud de ${firstName(r.emp)} rechazada`, 'warn');
        break;
      }
      case 'cancel-req': {
        S.requests = S.requests.filter(x => x.id !== id);
        save(); render(); toast('Solicitud retirada', 'info');
        break;
      }
      case 'cal-prev': case 'cal-next': {
        const [y, m] = ui.calMonth.split('-').map(Number);
        const d = new Date(y, m - 1 + (t.dataset.act === 'cal-next' ? 1 : -1), 1);
        ui.calMonth = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
        render();
        break;
      }
      case 'csv-daily': exportDaily(); break;
      case 'csv-summary': exportSummary(); break;
      case 'print': window.print(); break;
    }
  });

  document.addEventListener('change', e => {
    const k = e.target.dataset && e.target.dataset.bind;
    if (k) { ui[k] = e.target.value; render(); }
  });

  document.addEventListener('input', e => { if (e.target.closest('#req-form')) updateReqInfo(); });

  document.addEventListener('submit', e => {
    if (e.target.id !== 'req-form') return;
    e.preventDefault();
    const v = validateRequest(e.target);
    if (v.err) { updateReqInfo(); return; }
    S.requests.push({ id: 'r' + S.nextId++, emp: ME, type: v.type, from: v.from, to: v.to, days: v.days, note: v.note, status: 'pending', createdAt: Date.now(), decidedAt: null, reply: '' });
    save(); render();
    toast(`Solicitud enviada a ${EMP[MANAGER].name}. Cambia a su perfil para aprobarla.`, 'ok', true);
  });

  /* ---------- Arranque ---------- */
  S = load() || seed();
  save();
  render();
  setInterval(updateLive, 1000);
})();
