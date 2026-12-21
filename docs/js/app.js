(() => {
  'use strict';

  const RTL_LANGS = new Set(['ar', 'he', 'fa', 'ur', 'ps', 'sd', 'ug', 'yi']);
  const ALLOWED_FONTS = new Set(['sans', 'serif', 'elegant', 'handwriting', 'display', 'mono']);
  const ALLOWED_INTROS = new Set(['envelope', 'gift', 'seal', 'none']);
  const ALLOWED_EFFECTS = new Set(['confetti', 'snow', 'fireworks', 'sparkles', 'none']);

  const FALLBACK_UI = {
    toLabel: 'To',
    fromLabel: 'Warmly,',
    forRecipient: 'A wish for',
    openCta: 'Open your wish',
    errorTitle: 'Festival not found',
    errorNotFound: 'Unable to load the requested greeting package.'
  };

  // 1. Parsing sicuro dei parametri URL
  function getUrlConfig() {
    const params = new URLSearchParams(window.location.search);

    const rawFestival = (params.get('f') || 'birthday').trim().toLowerCase();
    const festivalId = /^[a-z0-9-]+$/.test(rawFestival) ? rawFestival : null;

    const rawMsgIndex = params.get('m');
    const parsedMsgIndex = rawMsgIndex !== null ? Number.parseInt(rawMsgIndex, 10) : 0;
    const messageIndex = Number.isInteger(parsedMsgIndex) && parsedMsgIndex >= 0 ? parsedMsgIndex : 0;

    const rawYear = params.get('year')?.trim();
    const now = new Date();
    const autoYear = now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getFullYear();
    const year = rawYear && /^\d{4}$/.test(rawYear) ? rawYear : String(autoYear);

    return {
      festivalId,
      lang: params.get('lang')?.trim().toLowerCase() || null,
      theme: params.get('theme')?.trim().toLowerCase() || 'auto',
      bg: params.get('bg')?.trim().toLowerCase() || null,
      intro: params.get('intro')?.trim().toLowerCase() || null,
      effect: params.get('effect')?.trim().toLowerCase() || null,
      anim: params.get('anim')?.trim().toLowerCase() || null,
      font: params.get('font')?.trim().toLowerCase() || null,
      to: params.get('to')?.trim().slice(0, 120) || '',
      from: params.get('from')?.trim().slice(0, 120) || '',
      msg: params.get('msg')?.trim().slice(0, 500) || '',
      messageIndex,
      year
    };
  }

  // 2. Risoluzione tema e animazioni
  function resolveTheme(requestedTheme) {
    if (requestedTheme === 'light' || requestedTheme === 'dark') {
      return requestedTheme;
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function resolveAnimation(requestedAnim) {
    if (requestedAnim === '0' || requestedAnim === 'false') return false;
    if (requestedAnim === '1' || requestedAnim === 'true') return true;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  // 3. Risoluzione lingua con fallback ordinato
  function resolveLanguage(preferredList, dictionary) {
    const available = Object.keys(dictionary || {});
    if (!available.length) return 'en';

    const candidates = [];
    for (const entry of preferredList) {
      if (!entry) continue;
      const normalized = entry.toLowerCase();
      candidates.push(normalized, normalized.split('-')[0]);
    }
    candidates.push('en');

    for (const candidate of candidates) {
      if (available.includes(candidate)) return candidate;
    }
    return available[0];
  }

  function getBrowserLanguages() {
    return navigator.languages?.length
      ? Array.from(navigator.languages)
      : [navigator.language || 'en'];
  }

  function interpolate(text, vars) {
    if (!text) return '';
    return String(text).replaceAll('{year}', vars.year);
  }

  // 4. Fusione stringhe UI globali + pacchetto festa
  function resolveStrings(festival, uiDict, requestedLang) {
    const browserLangs = getBrowserLanguages();
    const festLang = resolveLanguage([requestedLang, ...browserLangs], festival.translations);
    const uiLang = resolveLanguage([festLang, requestedLang, ...browserLangs], uiDict);

    const uiStrings = {
      ...FALLBACK_UI,
      ...(uiDict.en || {}),
      ...(uiDict[uiLang] || {})
    };

    const festEn = festival.translations?.en || {};
    const festT = festival.translations?.[festLang] || {};

    const messages = Array.isArray(festT.messages) && festT.messages.length
      ? festT.messages
      : (festT.defaultMessage
          ? [festT.defaultMessage]
          : (Array.isArray(festEn.messages) && festEn.messages.length
              ? festEn.messages
              : [festEn.defaultMessage || '']));

    return {
      langCode: festLang,
      dir: festT.dir || uiStrings.dir || (RTL_LANGS.has(festLang.split('-')[0]) ? 'rtl' : 'ltr'),
      title: festT.title || festEn.title || '',
      messages,
      toLabel: festT.toLabel ?? uiStrings.toLabel,
      fromLabel: festT.fromLabel ?? uiStrings.fromLabel,
      forRecipient: festT.forRecipient ?? uiStrings.forRecipient,
      openCta: festT.openCta ?? uiStrings.openCta
    };
  }

  // 5. Applicazione tema, sfondo, font e configurazione effetti
  function applyVisuals(festival, config, themeName, animEnabled) {
    const themeData = festival.themes?.[themeName] || festival.themes?.light;
    if (!themeData) return { accent: '#e53e3e', effect: 'none' };

    const backgrounds = themeData.backgrounds || {};
    const bgKey = config.bg || festival.defaults?.bg || 'default';
    const selectedBg = backgrounds[bgKey] || backgrounds.default || Object.values(backgrounds)[0];

    const root = document.documentElement;
    if (selectedBg) root.style.setProperty('--bg-page', selectedBg);
    if (themeData.cardBg) root.style.setProperty('--bg-card', themeData.cardBg);
    if (themeData.textPrimary) root.style.setProperty('--text-primary', themeData.textPrimary);
    if (themeData.textSecondary) root.style.setProperty('--text-secondary', themeData.textSecondary);
    if (themeData.accent) root.style.setProperty('--accent', themeData.accent);
    if (themeData.cardBorder) root.style.setProperty('--card-border', themeData.cardBorder);

    const chosenFont = ALLOWED_FONTS.has(config.font)
      ? config.font
      : (ALLOWED_FONTS.has(festival.defaults?.font) ? festival.defaults.font : 'sans');

    const chosenEffect = ALLOWED_EFFECTS.has(config.effect)
      ? config.effect
      : (ALLOWED_EFFECTS.has(festival.defaults?.effect) ? festival.defaults.effect : 'none');

    document.body.classList.add(`font-${chosenFont}`);
    document.body.dataset.theme = themeName;
    document.body.dataset.festival = festival.id;
    document.body.dataset.effect = chosenEffect;

    if (!animEnabled) {
      document.body.classList.add('no-anim');
    }

    return {
      accent: themeData.accent || '#e53e3e',
      effect: chosenEffect
    };
  }

  // 6. Popolamento sicuro del DOM + orchestrazione apertura animata
  function renderGreeting(festival, config, strings, visualState, themeName, animEnabled) {
    const vars = { year: config.year };
    const effects = window.GreetingEffects;
    const effectOpts = { theme: themeName, accent: visualState.accent };

    document.documentElement.lang = strings.langCode;
    document.documentElement.dir = strings.dir;

    const renderedTitle = interpolate(strings.title, vars);
    document.title = renderedTitle;

    const cardStage = document.getElementById('card-stage');
    const introStage = document.getElementById('intro-stage');
    const openBtn = document.getElementById('open-trigger');

    const presetMessage = strings.messages[config.messageIndex] || strings.messages[0] || '';
    const finalMessage = config.msg || interpolate(presetMessage, vars);
    const icon = festival.icon || '🎉';

    document.getElementById('card-icon').textContent = icon;
    document.getElementById('card-title').textContent = renderedTitle;
    document.getElementById('card-message').textContent = finalMessage;

    const toEl = document.getElementById('card-to');
    if (config.to) {
      toEl.textContent = strings.toLabel ? `${strings.toLabel} ${config.to}` : config.to;
      toEl.classList.remove('hidden');
    }

    const fromEl = document.getElementById('card-from');
    if (config.from) {
      fromEl.textContent = strings.fromLabel ? `${strings.fromLabel} ${config.from}` : `— ${config.from}`;
      fromEl.classList.remove('hidden');
    }

    const introType = ALLOWED_INTROS.has(config.intro)
      ? config.intro
      : (ALLOWED_INTROS.has(festival.defaults?.intro) ? festival.defaults.intro : 'envelope');

    // Caso senza schermata di apertura
    if (introType === 'none') {
      cardStage.classList.remove('hidden');
      if (animEnabled && effects) {
        effects.start(visualState.effect, effectOpts);
        effects.burst(visualState.effect, effectOpts);
      }
      return;
    }

    // Attiva la grafica corretta tra envelope, gift, seal
    document.querySelectorAll('.opener-dynamic-icon').forEach((el) => {
      el.textContent = icon;
    });
    const visualEl = introStage.querySelector(`.visual-${introType}`);
    if (visualEl) visualEl.classList.remove('hidden');

    document.getElementById('opener-cta').textContent = strings.openCta;
    if (config.to) {
      const openerTo = document.getElementById('opener-to');
      openerTo.textContent = strings.forRecipient ? `${strings.forRecipient} ${config.to}` : config.to;
      openerTo.classList.remove('hidden');
    }

    introStage.classList.remove('hidden');

    // Effetti d'atmosfera leggeri (neve / scintille) partono subito sullo sfondo
    if (animEnabled && effects && (visualState.effect === 'snow' || visualState.effect === 'sparkles')) {
      effects.start(visualState.effect, effectOpts);
    }

    openBtn.addEventListener('click', () => {
      openBtn.disabled = true;

      if (!animEnabled) {
        introStage.classList.add('hidden');
        cardStage.classList.remove('hidden');
        return;
      }

      // Fase 1: animazione fisica dell'apertura (aletta / coperchio / sigillo)
      openBtn.classList.add('is-opening');

      // Fase 2: scoppio particelle sincronizzato con l'apertura
      setTimeout(() => {
        if (effects) {
          effects.burst(visualState.effect, effectOpts);
          effects.start(visualState.effect, effectOpts);
        }
      }, 280);

      // Fase 3: dissolvenza intro e svelamento biglietto
      setTimeout(() => {
        introStage.classList.add('is-leaving');
      }, 560);

      setTimeout(() => {
        introStage.classList.add('hidden');
        cardStage.classList.remove('hidden');
      }, 920);
    }, { once: true });
  }

  function showError(uiDict, requestedLang, detail) {
    const uiLang = resolveLanguage([requestedLang, ...getBrowserLanguages()], uiDict);
    const uiStrings = { ...FALLBACK_UI, ...(uiDict.en || {}), ...(uiDict[uiLang] || {}) };

    document.documentElement.lang = uiLang;
    document.documentElement.dir = uiStrings.dir || (RTL_LANGS.has(uiLang) ? 'rtl' : 'ltr');

    const titleEl = document.querySelector('#error-stage .card-title');
    if (titleEl) titleEl.textContent = uiStrings.errorTitle;

    document.getElementById('error-message').textContent = detail || uiStrings.errorNotFound;
    document.getElementById('error-stage').classList.remove('hidden');
  }

  async function loadJsonSafe(url, fallback = null) {
    try {
      const res = await fetch(url);
      if (!res.ok) return fallback;
      return await res.json();
    } catch {
      return fallback;
    }
  }

  async function init() {
    const config = getUrlConfig();
    const uiDict = await loadJsonSafe('i18n/ui.json', {});

    if (!config.festivalId) {
      showError(uiDict, config.lang);
      document.body.classList.remove('loading');
      return;
    }

    const festival = await loadJsonSafe(`festivals/${config.festivalId}.json`);
    if (!festival) {
      showError(uiDict, config.lang);
      document.body.classList.remove('loading');
      return;
    }

    const themeName = resolveTheme(config.theme);
    const animEnabled = resolveAnimation(config.anim);
    const strings = resolveStrings(festival, uiDict, config.lang);
    const visualState = applyVisuals(festival, config, themeName, animEnabled);

    renderGreeting(festival, config, strings, visualState, themeName, animEnabled);
    document.body.classList.remove('loading');
  }

  init();
})();