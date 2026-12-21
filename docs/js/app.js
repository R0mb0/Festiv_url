(() => {
  'use strict';

  const RTL_LANGS = new Set(['ar', 'he', 'fa', 'ur', 'ps', 'sd', 'ug', 'yi']);
  const ALLOWED_FONTS = new Set(['sans', 'serif', 'handwriting', 'display', 'mono']);
  const INTRO_ICONS = {
    envelope: '✉️',
    gift: '🎁',
    none: ''
  };

  // 1. Parsing sicuro dei parametri URL
  function getUrlConfig() {
    const params = new URLSearchParams(window.location.search);

    const rawFestival = (params.get('f') || 'birthday').trim().toLowerCase();
    // Previene path traversal (accetta solo lettere, numeri e trattini)
    const festivalId = /^[a-z0-9-]+$/.test(rawFestival) ? rawFestival : null;

    return {
      festivalId,
      lang: params.get('lang')?.trim().toLowerCase() || null,
      theme: params.get('theme')?.trim().toLowerCase() || 'auto',
      bg: params.get('bg')?.trim().toLowerCase() || 'default',
      intro: params.get('intro')?.trim().toLowerCase() || null,
      anim: params.get('anim')?.trim().toLowerCase() || null,
      font: params.get('font')?.trim().toLowerCase() || null,
      to: params.get('to')?.trim().slice(0, 120) || '',
      from: params.get('from')?.trim().slice(0, 120) || '',
      msg: params.get('msg')?.trim().slice(0, 500) || ''
    };
  }

  // 2. Risoluzione tema (URL -> preferenza browser -> light)
  function resolveTheme(requestedTheme) {
    if (requestedTheme === 'light' || requestedTheme === 'dark') {
      return requestedTheme;
    }
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    return prefersDark ? 'dark' : 'light';
  }

  // 3. Risoluzione animazioni (URL -> preferenza accessibilità browser)
  function resolveAnimation(requestedAnim) {
    if (requestedAnim === '0' || requestedAnim === 'false') return false;
    if (requestedAnim === '1' || requestedAnim === 'true') return true;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  // 4. Risoluzione lingua (URL -> lingue browser -> fallback inglese)
  function resolveLanguage(requestedLang, translations) {
    const available = Object.keys(translations);
    const candidates = [];

    if (requestedLang) {
      candidates.push(requestedLang, requestedLang.split('-')[0]);
    }

    const browserLangs = navigator.languages?.length
      ? navigator.languages
      : [navigator.language || 'en'];

    for (const lang of browserLangs) {
      const normalized = lang.toLowerCase();
      candidates.push(normalized, normalized.split('-')[0]);
    }

    candidates.push('en');

    for (const candidate of candidates) {
      if (available.includes(candidate)) {
        return candidate;
      }
    }
    return available[0];
  }

  // 5. Applicazione tema, sfondo e font
  function applyVisuals(festival, config, themeName) {
    const themeData = festival.themes?.[themeName] || festival.themes?.light;
    if (!themeData) return;

    const backgrounds = themeData.backgrounds || {};
    const selectedBg = backgrounds[config.bg] || backgrounds.default || Object.values(backgrounds)[0];

    const root = document.documentElement;
    if (selectedBg) root.style.setProperty('--bg-page', selectedBg);
    if (themeData.cardBg) root.style.setProperty('--bg-card', themeData.cardBg);
    if (themeData.textPrimary) root.style.setProperty('--text-primary', themeData.textPrimary);
    if (themeData.textSecondary) root.style.setProperty('--text-secondary', themeData.textSecondary);
    if (themeData.accent) root.style.setProperty('--accent', themeData.accent);
    if (themeData.cardBorder) root.style.setProperty('--card-border', themeData.cardBorder);

    // Font: priorità URL -> default pacchetto -> sans
    const chosenFont = ALLOWED_FONTS.has(config.font)
      ? config.font
      : (ALLOWED_FONTS.has(festival.defaults?.font) ? festival.defaults.font : 'sans');

    document.body.classList.add(`font-${chosenFont}`);

    // Animazioni
    if (!resolveAnimation(config.anim)) {
      document.body.classList.add('no-anim');
    }
  }

  // 6. Popolamento sicuro del DOM (solo textContent: zero rischi XSS)
  function renderGreeting(festival, config, langCode) {
    const t = festival.translations[langCode];
    const dir = t.dir || (RTL_LANGS.has(langCode.split('-')[0]) ? 'rtl' : 'ltr');

    document.documentElement.lang = langCode;
    document.documentElement.dir = dir;
    document.title = t.title;

    // Elementi Card
    const cardStage = document.getElementById('card-stage');
    const introStage = document.getElementById('intro-stage');

    document.getElementById('card-icon').textContent = festival.icon || '🎉';
    document.getElementById('card-title').textContent = t.title;
    document.getElementById('card-message').textContent = config.msg || t.defaultMessage;

    const toEl = document.getElementById('card-to');
    if (config.to) {
      toEl.textContent = t.toLabel ? `${t.toLabel} ${config.to}` : config.to;
      toEl.classList.remove('hidden');
    }

    const fromEl = document.getElementById('card-from');
    if (config.from) {
      fromEl.textContent = t.fromLabel ? `${t.fromLabel} ${config.from}` : `— ${config.from}`;
      fromEl.classList.remove('hidden');
    }

    // Gestione apertura (Intro)
    const introType = (config.intro && config.intro in INTRO_ICONS)
      ? config.intro
      : (festival.defaults?.intro || 'envelope');

    if (introType === 'none') {
      cardStage.classList.remove('hidden');
      return;
    }

    // Configura schermata di apertura
    document.getElementById('opener-icon').textContent = INTRO_ICONS[introType];
    document.getElementById('opener-cta').textContent = t.openCta || 'Open';

    if (config.to) {
      const openerTo = document.getElementById('opener-to');
      openerTo.textContent = t.forRecipient ? `${t.forRecipient} ${config.to}` : config.to;
      openerTo.classList.remove('hidden');
    }

    introStage.classList.remove('hidden');

    document.getElementById('open-trigger').addEventListener('click', () => {
      introStage.classList.add('hidden');
      cardStage.classList.remove('hidden');
    }, { once: true });
  }

  function showError(message) {
    document.getElementById('error-message').textContent = message;
    document.getElementById('error-stage').classList.remove('hidden');
  }

  // Avvio applicazione
  async function init() {
    const config = getUrlConfig();

    if (!config.festivalId) {
      showError('Invalid festival parameter in URL.');
      return;
    }

    try {
      const response = await fetch(`festivals/${config.festivalId}.json`);
      if (!response.ok) {
        throw new Error(`Package "${config.festivalId}" not found.`);
      }

      const festival = await response.json();
      const themeName = resolveTheme(config.theme);
      const langCode = resolveLanguage(config.lang, festival.translations);

      applyVisuals(festival, config, themeName);
      renderGreeting(festival, config, langCode);
    } catch (err) {
      showError(err.message || 'Unable to load the greeting package.');
    } finally {
      document.body.classList.remove('loading');
    }
  }

  init();
})();