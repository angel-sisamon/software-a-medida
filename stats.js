/* =========================================================
   Estadísticas de visitas con GoatCounter
   Sin cookies y sin guardar nada en el dispositivo del visitante.
   Solo cuenta páginas vistas y clics marcados con data-evento.
   ========================================================= */
(() => {
  'use strict';
  const GC_CODE = 'sisasoftware';  // código de la cuenta en goatcounter.com

  const q = new URLSearchParams(location.search);
  const clean = (v) => (v || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40);
  const origen = clean(q.get('origen') || q.get('utm_source'));
  const campana = clean(q.get('campana') || q.get('utm_campaign'));

  window.goatcounter = {
    endpoint: `https://${GC_CODE}.goatcounter.com/count`,
    // Ruta sin parámetros, para que /demo/reservas/?origen=meta cuente como /demo/reservas/
    path: (p) => p.split('?')[0].split('#')[0],
    // Procedencia: el origen del enlace (p. ej. "meta/reservas") o, si no hay, la web de procedencia
    referrer: () => (origen && origen !== 'directo' ? origen + (campana ? '/' + campana : '') : document.referrer),
  };

  // Registra un evento (clic en WhatsApp, formulario enviado…). Si el contador no ha cargado, no hace nada.
  window.sisaEvento = (name) => {
    try {
      if (window.goatcounter && typeof window.goatcounter.count === 'function') {
        window.goatcounter.count({ path: name, title: name, event: true });
      }
    } catch (_) { /* sin estadísticas */ }
  };

  // Cualquier enlace con data-evento="nombre" se cuenta al pulsarlo (también los que pinta la demo después)
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('[data-evento]');
    if (a) window.sisaEvento(a.dataset.evento);
  }, true);

  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.dataset.goatcounter = window.goatcounter.endpoint;
  document.head.appendChild(s);
})();
