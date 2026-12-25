(() => {
  'use strict';

  const RTL_LANGS = new Set(['ar', 'he', 'fa', 'ur', 'ps', 'sd', 'ug', 'yi']);
  const ALLOWED_FONTS = new Set(['sans', 'serif', 'elegant', 'handwriting', 'display', 'mono']);
  const ALLOWED_INTROS = new Set(['envelope', 'gift', 'seal', 'none']);
  const ALLOWED_EFFECTS = new Set(['confetti', 'snow', 'fireworks', 'sparkles', 'petals', 'lanterns', 'hearts', 'none']);
  const GROUP_KINDS = new Set(['everyone', 'family', 'friends', 'colleagues', 'honoree']);
  const AMBIENT_EFFECTS = new Set(['snow', 'sparkles', 'petals', 'lanterns', 'hearts']);
  const prefs = window.GreetingPrefs;

  const FALLBACK_UI = {
    toLabel: 'To',
    fromLabel: 'Warmly,',
    forRecipient: 'A wish for',
    openCta: 'Open your wish',
    errorTitle: 'Festival not found',
    errorNotFound: 'Unable to load the requested greeting package.',
    createOwn: 'Create your own'
  };

  function shouldOpenBuilder(params) {
    if (params.get('mode')?.trim().toLowerCase() === 'create') return true;
    return !['f', 'to', 'from', 'msg', 'm'].some((key) => params.has(key));
  }

  // 1. Parsing sicuro dei parametri URL
  function getUrlConfig(params) {
    const rawFestival = (params.get('f') || 'birthday').trim().toLowerCase();
    const festivalId = /^[a-z0-9-]+$/.test(rawFestival) ? rawFestival : null;

    const rawMsgIndex = params.get('m');
    const parsedMsgIndex = rawMsgIndex !== null ? Number.parseInt(rawMsgIndex, 10) : 0;
    const messageIndex = Number.isInteger(parsedMsgIndex) && parsedMsgIndex >= 0 ? parsedMsgIndex : 0;

    const rawGroup = params.get('g')?.trim().toLowerCase();

    const rawYear = params.get('year')?.trim();
    const now = new Date();
    const autoYear = now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getFullYear();
    const year = rawYear && /^\d{4}$/.test(rawYear) ? rawYear : String(autoYear);

    return {
      festivalId,
      // Tipo di gruppo destinatario; null = biglietto per una persona
      group: GROUP_KINDS.has(rawGroup) ? rawGroup : null,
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
      year,
      preview: params.get('preview') === '1'
    };
  }

  function resolveAnimation(requestedAnim) {
    if (requestedAnim === '0' || requestedAnim === 'false') return false;
    if (requestedAnim === '1' || requestedAnim === 'true') return true;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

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

  function resolveStrings(festival, uiDict, requestedLang, groupKind) {
    const browserLangs = [prefs.lang, ...getBrowserLanguages()];
    const festLang = resolveLanguage([requestedLang, ...browserLangs], festival.translations);
    const uiLang = resolveLanguage([festLang, requestedLang, ...browserLangs], uiDict);

    const uiStrings = {
      ...FALLBACK_UI,
      ...(uiDict.en || {}),
      ...(uiDict[uiLang] || {})
    };

    const festEn = festival.translations?.en || {};
    const festT = festival.translations?.[festLang] || {};

    const groupMessages = groupKind ? uiStrings.group?.messages?.[groupKind] : null;
    const messages = groupMessages || (Array.isArray(festT.messages) && festT.messages.length
      ? festT.messages
      : (festT.defaultMessage
          ? [festT.defaultMessage]
          : (Array.isArray(festEn.messages) && festEn.messages.length
              ? festEn.messages
              : [festEn.defaultMessage || ''])));

    return {
      langCode: festLang,
      dir: festT.dir || uiStrings.dir || (RTL_LANGS.has(festLang.split('-')[0]) ? 'rtl' : 'ltr'),
      title: festT.title || festEn.title || '',
      messages,
      // Saluto collettivo quando il gruppo non ha un nome
      toAll: groupKind && groupKind !== 'honoree' ? uiStrings.group?.toAll || '' : '',
      toLabel: festT.toLabel ?? uiStrings.toLabel,
      fromLabel: festT.fromLabel ?? uiStrings.fromLabel,
      forRecipient: festT.forRecipient ?? uiStrings.forRecipient,
      openCta: festT.openCta ?? uiStrings.openCta,
      createOwn: uiStrings.createOwn || FALLBACK_UI.createOwn
    };
  }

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
    prefs.applyUiTheme(themeName);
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

  // Aggiorna in modo sicuro i testi dinamici (usato anche dal live preview)
  function updateDynamicTexts(strings, presetMessage, vars, fields) {
    const finalMessage = fields.msg || interpolate(presetMessage, vars);
    document.getElementById('card-message').textContent = finalMessage;

    const toEl = document.getElementById('card-to');
    const openerTo = document.getElementById('opener-to');
    if (fields.to) {
      toEl.textContent = strings.toLabel ? `${strings.toLabel} ${fields.to}` : fields.to;
      toEl.classList.remove('hidden');
      openerTo.textContent = strings.forRecipient ? `${strings.forRecipient} ${fields.to}` : fields.to;
      openerTo.classList.remove('hidden');
    } else {
      for (const target of [toEl, openerTo]) {
        target.textContent = strings.toAll;
        target.classList.toggle('hidden', !strings.toAll);
      }
    }

    const fromEl = document.getElementById('card-from');
    if (fields.from) {
      fromEl.textContent = strings.fromLabel ? `${strings.fromLabel} ${fields.from}` : `— ${fields.from}`;
      fromEl.classList.remove('hidden');
    } else {
      fromEl.textContent = '';
      fromEl.classList.add('hidden');
    }
  }

  function getPrefsLabels(uiDict, uiLang) {
    return { ...(uiDict.en?.builder || {}), ...(uiDict[uiLang]?.builder || {}) };
  }

  // Scrive tutti i testi del biglietto (anche al cambio manuale di lingua)
  function applyTexts(view) {
    const { festival, config, strings } = view;
    const vars = { year: config.year };
    const title = interpolate(strings.title, vars);
    const presetMessage = strings.messages[config.messageIndex] || strings.messages[0] || '';

    document.documentElement.lang = strings.langCode;
    document.documentElement.dir = strings.dir;
    document.title = title;
    document.getElementById('card-title').textContent = title;
    document.getElementById('opener-cta').textContent = strings.openCta;
    document.getElementById('create-own-label').textContent = strings.createOwn;
    document.getElementById('create-own-link').href = `?mode=create&f=${encodeURIComponent(festival.id)}${config.group ? `&g=${config.group}` : ''}`;
    updateDynamicTexts(strings, presetMessage, vars, config);
  }

  function startEffect(view) {
    if (!view.animEnabled || !window.GreetingEffects) return;
    view.effectRunning = true;
    window.GreetingEffects.start(view.visualState.effect, {
      theme: view.themeName,
      accent: view.visualState.accent
    });
  }

  // Toggle lingua/tema per chi riceve il biglietto
  function mountCardPrefs(view, uiDict) {
    const { festival, config } = view;
    const languages = Object.keys(festival.translations || {});
    const requested = (config.lang || '').split('-')[0];
    const shell = document.getElementById('viewer-shell');
    const labelsFor = () => getPrefsLabels(uiDict, resolveLanguage([view.strings.langCode], uiDict));

    shell.classList.add('has-prefs');
    const setLabels = prefs.mount({
      slot: shell,
      languages,
      lang: languages.includes(requested) ? requested : prefs.lang,
      theme: config.theme === 'auto' ? prefs.theme : config.theme,
      labels: labelsFor(),
      onLang(lang) {
        view.strings = resolveStrings(festival, uiDict, lang, config.group);
        applyTexts(view);
        setLabels(labelsFor());
      },
      onTheme(theme) {
        view.themeName = prefs.resolveTheme(theme);
        view.visualState = applyVisuals(festival, config, view.themeName, view.animEnabled);
        if (view.effectRunning) {
          // Riavvia per rigenerare le particelle con i nuovi colori
          window.GreetingEffects.stop();
          startEffect(view);
        }
      }
    });
  }

  function renderGreeting(view) {
    const { festival, config, animEnabled } = view;
    const cardStage = document.getElementById('card-stage');
    const introStage = document.getElementById('intro-stage');
    const openBtn = document.getElementById('open-trigger');
    const icon = festival.icon || '🎉';

    document.getElementById('card-icon').textContent = icon;
    applyTexts(view);

    // Tasto "Crea il tuo" visibile solo fuori dalla modalità anteprima
    if (!config.preview) {
      document.getElementById('create-own-link').classList.remove('hidden');
    } else {
      // Ascolta aggiornamenti testo live dal Builder (stessa origine)
      window.addEventListener('message', (event) => {
        if (event.origin !== window.location.origin) return;
        if (event.source !== window.parent) return;
        const data = event.data;
        if (!data || data.type !== 'preview-update') return;

        config.to = String(data.to || '').trim().slice(0, 120);
        config.from = String(data.from || '').trim().slice(0, 120);
        config.msg = String(data.msg || '').trim().slice(0, 500);
        applyTexts(view);
      });
      window.parent.postMessage({ type: 'preview-ready' }, window.location.origin);
    }

    const introType = ALLOWED_INTROS.has(config.intro)
      ? config.intro
      : (ALLOWED_INTROS.has(festival.defaults?.intro) ? festival.defaults.intro : 'envelope');

    // Senza apertura non c'è un clic: ogni effetto parte subito
    if (introType === 'none') {
      cardStage.classList.remove('hidden');
      startEffect(view);
      return;
    }

    document.querySelectorAll('.opener-dynamic-icon').forEach((el) => {
      el.textContent = icon;
    });
    const visualEl = introStage.querySelector(`.visual-${introType}`);
    if (visualEl) visualEl.classList.remove('hidden');
    introStage.classList.remove('hidden');

    if (AMBIENT_EFFECTS.has(view.visualState.effect)) startEffect(view);

    openBtn.addEventListener('click', () => {
      openBtn.disabled = true;

      if (!animEnabled) {
        introStage.classList.add('hidden');
        cardStage.classList.remove('hidden');
        return;
      }

      openBtn.classList.add('is-opening');

      setTimeout(() => {
        // Prima start (che azzera le particelle), poi l'esplosione iniziale
        startEffect(view);
        window.GreetingEffects?.burst(view.visualState.effect);
      }, 280);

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
    const uiLang = resolveLanguage([requestedLang, prefs.lang, ...getBrowserLanguages()], uiDict);
    const uiStrings = { ...FALLBACK_UI, ...(uiDict.en || {}), ...(uiDict[uiLang] || {}) };

    document.documentElement.lang = uiLang;
    document.documentElement.dir = uiStrings.dir || (RTL_LANGS.has(uiLang) ? 'rtl' : 'ltr');

    const titleEl = document.querySelector('#error-stage .card-title');
    if (titleEl) titleEl.textContent = uiStrings.errorTitle;

    document.getElementById('error-message').textContent = detail || uiStrings.errorNotFound;
    document.getElementById('error-stage').classList.remove('hidden');
    const fab = document.getElementById('create-own-link');
    const fabLabel = document.getElementById('create-own-label');
    if (fab && fabLabel) {
      fabLabel.textContent = uiStrings.createOwn || FALLBACK_UI.createOwn;
      fab.href = '?mode=create';
      fab.classList.remove('hidden');
    }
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

  function registerServiceWorker(isPreview) {
    if (isPreview || !('serviceWorker' in navigator)) return;
    if (!location.protocol.startsWith('http')) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {
        // Silenzioso se bloccato dalle impostazioni del browser
      });
    });
  }

  async function init() {
    const params = new URLSearchParams(window.location.search);
    registerServiceWorker(params.get('preview') === '1');
    const uiDict = await loadJsonSafe('i18n/ui.json', {});

    // Routing automatico: root o ?mode=create -> Builder
    if (shouldOpenBuilder(params) && window.GreetingBuilder) {
      document.getElementById('builder-shell').classList.remove('hidden');
      await window.GreetingBuilder.init(uiDict, {
        requestedLang: params.get('lang')?.trim().toLowerCase() || null,
        initialGroup: params.get('g')?.trim().toLowerCase() || null,
        initialFestivalId: params.get('f')?.trim().toLowerCase() || null
      });
      document.body.classList.remove('loading');
      return;
    }

    // Altrimenti -> Viewer (biglietto)
    document.getElementById('viewer-shell').classList.remove('hidden');
    const config = getUrlConfig(params);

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

    const themeName = prefs.resolveTheme(config.theme);
    const animEnabled = resolveAnimation(config.anim);
    const strings = resolveStrings(festival, uiDict, config.lang, config.group);
    const visualState = applyVisuals(festival, config, themeName, animEnabled);

    const view = { festival, config, strings, visualState, themeName, animEnabled, effectRunning: false };
    renderGreeting(view);
    if (!config.preview) mountCardPrefs(view, uiDict);
    document.body.classList.remove('loading');
  }

  init();
})();