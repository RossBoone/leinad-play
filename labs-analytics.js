// Raw Spoon Arcade, GA4. Each game has one reporting path, including Atlas destinations.
(() => {
  'use strict';
  const id = 'G-X4027QCGPY';
  const routes = [["rossboone.github.io", "/arcade/play/summerwood/", "Summerwood"], ["rossboone.github.io", "/arcade/play/atlanta/", "Georgia Tech"], ["rossboone.github.io", "/arcade/play/jackson/", "Jackson State"], ["rossboone.github.io", "/arcade/play/houston/", "Leinad Drive"]];
  const loc = new URL(location.href);
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1' || window.doNotTrack === '1' ||
      loc.searchParams.has('key') || loc.searchParams.has('token') || window.__labsArcade) return;
  const atlas = loc.hostname === 'rossboone.github.io';
  const pathname = loc.pathname.replace(/index\.html$/, '');
  const find = slug => routes.find(([host, path]) => host === loc.hostname && path === '/arcade/play/' + slug + '/');
  const initial = find(atlas ? (loc.hash === '#hampton-green' ? 'summerwood' : loc.hash.slice(1)) : pathname.split('/')[1]);
  if (atlas ? pathname !== '/leinad-play/' : (!initial || pathname !== '/' + initial[1].split('/')[3] + '/')) return;
  window.__labsArcade = true;
  let referrer = '';
  try { if (document.referrer) referrer = new URL(document.referrer).origin; } catch (_) {}
  const campaign = new URLSearchParams();
  for (const key of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_id']) {
    const value = loc.searchParams.get(key);
    if (value && /^[A-Za-z0-9 _.-]{1,100}$/.test(value)) campaign.set(key,value);
  }
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  const hasTag = !!document.querySelector('script[src*="googletagmanager.com/gtag/js"]');
  if (!hasTag) {
    const tag = document.createElement('script');
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    tag.async = true;
    window.gtag('js', new Date());
    document.head.appendChild(tag);
  }
  let current, context, lastInput = null, creditedUntil = 0, timer = null, ready = !atlas;
  function send(event, extra = {}) {
    window.gtag('event',event,{...context,send_to:id,transport_type:'beacon',...extra});
  }
  function flush(stop = false) {
    if (lastInput === null) return;
    const now = performance.now();
    const elapsed = Math.floor(Math.min(now,lastInput + 30000) - creditedUntil);
    if (elapsed > 0) {
      send('game_play_time',{value:elapsed / 1000});
      creditedUntil += elapsed;
    }
    if (stop || now >= lastInput + 30000) {
      clearInterval(timer);
      timer = lastInput = null;
    }
  }
  function show(route) {
    if (context && current === route) return;
    flush(true);
    current = route;
    const url = new URL(route ? route[1] : pathname, loc.origin);
    if (!context) url.search = campaign.toString();
    context = {page_location:url.href, page_title:route ? route[2] : 'Neighborhood Atlas', page_referrer:referrer};
    window.gtag('config',id,{...context, groups:'labs',send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false});
    send('page_view');
  }
  show(initial);
  // Never log keys, coordinates, free text or form values.
  function activity() {
    if (!ready || !current || document.hidden || !document.hasFocus()) return;
    const now = performance.now();
    if (lastInput !== null && now >= lastInput + 30000) flush(true);
    if (lastInput === null) {
      send('labs_interaction',{action_type:'game_input'});
      creditedUntil = now;
      timer = setInterval(() => flush(document.hidden || !document.hasFocus()),15000);
    }
    lastInput = now;
  }
  if (atlas) {
    window.addEventListener('arcade-destination',e=>{
      const route = find(e.detail.slug);
      if (!route) return;
      if (!e.detail.ready) flush(true);
      show(route);
      ready = e.detail.ready;
      if (ready) activity();
    });
    document.addEventListener('click', e=>{
      if (!current && e.isTrusted && e.target.closest?.('nav button')) send('labs_interaction',{action_type:'control_click'});
    },true);
  }
  window.addEventListener('blur',()=>flush(true));
  window.addEventListener('pagehide',()=>flush(true));
  document.addEventListener('visibilitychange',()=>{if (document.hidden) flush(true);});
  document.addEventListener('keydown',e=>{
    if (!e.isTrusted || e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.('input,textarea,select,[contenteditable]')) return;
    if (/^(Arrow(Left|Right|Up|Down)|Key[A-Z]|Digit[1-9]|Space|Enter|ShiftLeft|ShiftRight)$/.test(e.code)) activity();
  },true);
  document.addEventListener('pointerdown',e=>{
    if (e.isTrusted && e.target.closest?.('canvas,button:enabled,[role="button"],.character-card,.dpad-zone,.move-card,.denom-card,.persona-card,#pad')) activity();
  },true);
})();
